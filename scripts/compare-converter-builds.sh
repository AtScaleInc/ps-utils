#!/usr/bin/env bash
# Compare what two or more ps-utils builds write for the same Tabular models.
#
# Runs generate-sml-from-tabular with every build given, on every model given, with the same
# settings, then compares the SML each build wrote: object counts, files added / removed /
# changed, and the converter warnings. Use it to try a preview build before it is released, or
# to check that an upgrade does not change the SML for a customer's models.
#
# Usage:
#   scripts/compare-converter-builds.sh \
#     --build current=vscode-extension/cli/cli.cjs --build preview=/path/to/preview/cli.cjs \
#     --models model.xmla [--models folder-of-models] \
#     --warehouse Snowflake --database database_name --schema schema_name \
#     [--model-mode new|existing] [--model-name <name>] [--out output/compare-builds] \
#     [-- <extra converter args>]
#
# --build NAME=CLI   a bundled cli.cjs, a dist/cli.js, or "repo" (this checkout's dist/cli.js).
#                    Give it two or more times; the first build is the one the others are compared to.
# --models           a .xmla / .bim / .json file or a folder of them; may be given several times.
# --model-name       model name when one model is given (default: "<file name> Model", which
#                    cannot collide with a dimension named after the file).
# Arguments after -- go to every build unchanged (for example --currency USD). A build that does
# not know an argument fails on that model and the failure is reported.
#
# Output (default output/compare-builds, which git ignores): sml/<model>/<build>/ with each
# build's SML and log, and COMPARE.md with the summary. The output carries the model's table and
# column names: keep it out of the repository and out of shared channels.
set -uo pipefail

die() { echo "ERROR: $*" >&2; exit 1; }
BUILDS=() MODELS=() EXTRA=() OUT="output/compare-builds" MODE="new"
WAREHOUSE="" DATABASE="" SCHEMA="" MODEL_NAME=""
while [[ $# -gt 0 ]]; do
  case "$1" in
    --build) BUILDS+=("$2"); shift 2;;
    --models|--model) MODELS+=("$2"); shift 2;;
    --warehouse) WAREHOUSE="$2"; shift 2;;
    --database) DATABASE="$2"; shift 2;;
    --schema) SCHEMA="$2"; shift 2;;
    --model-mode) MODE="$2"; shift 2;;
    --model-name) MODEL_NAME="$2"; shift 2;;
    --out) OUT="$2"; shift 2;;
    --) shift; EXTRA=("$@"); break;;
    -h|--help) sed -n '2,27p' "$0"; exit 0;;
    *) die "unknown option $1";;
  esac
done
[[ ${#BUILDS[@]} -ge 2 ]] || die "give at least two --build NAME=CLI"
[[ ${#MODELS[@]} -ge 1 ]] || die "give at least one --models"
[[ -n "$WAREHOUSE" && -n "$DATABASE" && -n "$SCHEMA" ]] || die "--warehouse, --database and --schema are required"
command -v node >/dev/null || die "node is not on PATH"

REPO=$(cd "$(dirname "$0")/.." && pwd)
NAMES=() CLIS=()
for b in "${BUILDS[@]}"; do
  name=${b%%=*}; cli=${b#*=}
  [[ "$name" != "$b" && -n "$name" ]] || die "--build must be NAME=CLI, got: $b"
  [[ "$cli" == repo ]] && cli="$REPO/dist/cli.js"
  [[ -f "$cli" ]] || die "build $name: CLI not found: $cli"
  NAMES+=("$name"); CLIS+=("$(cd "$(dirname "$cli")" && pwd)/$(basename "$cli")")
done

FILES=()
for m in "${MODELS[@]}"; do
  if [[ -d "$m" ]]; then
    while IFS= read -r f; do
      # In a folder, a .json counts only if it looks like TMSL (scope files and the like do not).
      if [[ "$f" == *.[jJ][sS][oO][nN] ]] && ! grep -qE '"(createOrReplace|create|model|tables)"' "$f"; then continue; fi
      FILES+=("$f")
    done < <(find "$m" -maxdepth 1 -type f \( -iname '*.xmla' -o -iname '*.bim' -o -iname '*.json' \) | sort)
  elif [[ -f "$m" ]]; then FILES+=("$m")
  else die "model not found: $m"; fi
done
[[ ${#FILES[@]} -ge 1 ]] || die "no .xmla / .bim / .json models found"
[[ -z "$MODEL_NAME" || ${#FILES[@]} -eq 1 ]] || die "--model-name only applies when one model is given"

mkdir -p "$OUT"; OUT=$(cd "$OUT" && pwd)
REPORT="$OUT/COMPARE.md"
count() { [[ -d "$1/$2" ]] && find "$1/$2" -type f \( -name '*.yml' -o -name '*.yaml' \) | wc -l | tr -d ' ' || echo 0; }
warnings() { grep -viE 'DeprecationWarning|trace-deprecation' "$1" 2>/dev/null | grep -ciE 'warn|held back|skipp|unsupported|deferred'; }

{
  echo "# Converter build comparison"
  echo
  echo "Warehouse $WAREHOUSE, model mode $MODE. Baseline build: ${NAMES[0]}."
  echo
  for i in "${!NAMES[@]}"; do
    v=$(node "${CLIS[$i]}" version 2>/dev/null | tail -1)
    echo "- ${NAMES[$i]}: ${v:-version unknown}"
  done
  echo
} >"$REPORT"

for f in "${FILES[@]}"; do
  key=$(basename "$f"); key=${key%.*}
  echo "== $key"
  {
    echo "## $key"
    echo
    echo "| Build | Result | Metrics | Dimensions | Datasets | Models | Warning lines | Files differing from ${NAMES[0]} |"
    echo "| --- | --- | --- | --- | --- | --- | --- | --- |"
  } >>"$REPORT"
  base=""
  for i in "${!NAMES[@]}"; do
    n=${NAMES[$i]}; d="$OUT/sml/$key/$n"; rm -rf "$d"; mkdir -p "$d"
    if node "${CLIS[$i]}" generate-sml-from-tabular --xmla-file "$f" --warehouse "$WAREHOUSE" \
         --database "$DATABASE" --schema "$SCHEMA" --model-name "${MODEL_NAME:-$key Model}" --model-mode "$MODE" \
         --output-dir "$d/sml" ${EXTRA[@]+"${EXTRA[@]}"} >"$d/convert.log" 2>&1; then res=ok; else res=failed; fi
    s="$d/sml"
    if [[ $i -eq 0 ]]; then base="$s"; delta="-"
    elif [[ -d "$s" && -d "$base" ]]; then
      delta=$(diff -rq "$base" "$s" 2>/dev/null | wc -l | tr -d ' ')
      diff -ru "$base" "$s" >"$d/diff-from-${NAMES[0]}.patch" 2>/dev/null
    else delta="n/a"; fi
    echo "| $n | $res | $(count "$s" metrics) | $(count "$s" dimensions) | $(count "$s" datasets) | $(count "$s" models) | $(warnings "$d/convert.log") | $delta |" >>"$REPORT"
    echo "   $n: $res"
  done
  echo >>"$REPORT"
done

cat >>"$REPORT" <<EOF
Each build's SML and log are under sml/<model>/<build>/; diff-from-${NAMES[0]}.patch holds the
line-by-line differences. Generated ids or ordering can make files differ without a change in
meaning: read the patch before reporting a regression. This folder contains the models' table and
column names; do not commit or share it.
EOF
echo "Wrote $REPORT"
