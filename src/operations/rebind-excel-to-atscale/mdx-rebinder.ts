/**
 * Rebinds MDX-based reports (Excel OLAP workbooks, Tableau msolap workbooks) from an SSAS Tabular
 * model to an AtScale model.
 *
 * Both report types name their fields as MDX unique names: `[Measures].[Count WO]`,
 * `[Table].[Column]` (an attribute hierarchy), `[Table].[Hierarchy].[Level]`, and members such as
 * `[Table].[Column].&[5]`. Each name is parsed into the same SourceField the Power BI rebinder uses
 * and resolved with its resolver (resolveField), so a field maps the same way in all three report
 * types; the AtScale field is then written back as an AtScale MDX unique name.
 *
 * The rewrite is textual over the XML parts that hold names (pivot caches, pivot tables, slicers,
 * timelines, charts, worksheet formulas, Tableau's workbook XML): every name found is replaced
 * wherever it occurs, then each rewritten part is checked to still be well-formed XML.
 */
import JSZip from "jszip";
import { normalizePivotCache } from "./pivot-cache.js";
import { attr, escapeXml, setAttr, unescapeXml } from "./xml-text.js";
import {
  readSml,
  redactConnection,
  resolveField,
  type AtScaleTargets,
  type RebindOptions,
  type SourceField,
  type SsasColumn,
  type TargetField,
} from "../rebind-powerbi-to-atscale/pbix-rebinder.js";

// ── MDX names ────────────────────────────────────────────────────────────────

export type MdxPart = { amp: boolean; value: string };

/** `[A].&[b]` → parts, with `]]` unescaped. Anything that is not a bracketed name chain → []. */
export function parseMdxName(name: string): MdxPart[] {
  const parts: MdxPart[] = [];
  const re = /(&?)\[((?:[^\]]|\]\])*)\]/g;
  let m: RegExpExecArray | null;
  let at = 0;
  while ((m = re.exec(name))) {
    if (m.index !== at) return [];
    parts.push({ amp: m[1] === "&", value: m[2].replace(/\]\]/g, "]") });
    at = re.lastIndex;
    if (name[at] === ".") at++;
  }
  return at === name.length ? parts : [];
}

const bracket = (s: string): string => `[${s.replace(/\]/g, "]]")}]`;
export const mdxName = (...parts: string[]): string => parts.map(bracket).join(".");
const memberSuffix = (parts: MdxPart[]): string => parts.map((p) => `${p.amp ? "&" : ""}${bracket(p.value)}`).join(".");

/** How a name was used: a measure, an attribute hierarchy, a level, or a user hierarchy (each maybe with a member). */
export type MdxForm = "measure" | "attribute" | "level" | "hierarchy";

export type MdxResolution = {
  name: string;
  source: SourceField;
  form: MdxForm;
  status: "rebound" | "override" | "unchanged" | "unresolved";
  reason: string;
  warnings: string[];
  target?: TargetField | { entity: string; kind: "hierarchy"; hierarchy: string; property: string };
  /** The AtScale MDX unique name written in place of `name`. */
  targetName?: string;
};

/** SSAS user hierarchies from the source-model map: "table|hierarchy" → level names in order. */
function ssasHierarchies(sourceColumns?: Map<string, SsasColumn>): Map<string, string[]> {
  const out = new Map<string, { name: string; i: number }[]>();
  for (const [k, v] of sourceColumns ?? []) {
    if (!v.levelColumn) continue;
    const [t, h, l] = k.split("|");
    out.set(`${t}|${h}`, [...(out.get(`${t}|${h}`) ?? []), { name: l, i: v.levelIndex ?? 0 }]);
  }
  return new Map([...out].map(([k, v]) => [k, v.sort((a, b) => a.i - b.i).map((x) => x.name)]));
}

/** "dimension|hierarchy|level" (names as Power BI/MDX shows them) → level position and the hierarchy's top level. */
export function levelPositions(smlDir: string, opts: RebindOptions): Map<string, { index: number; first: string }> {
  const shown = (o: any): string => (opts.nameSource === "label" ? String(o.label ?? o.unique_name) : String(o.unique_name));
  const out = new Map<string, { index: number; first: string }>();
  for (const d of readSml(smlDir).get("dimension") ?? []) {
    const attrs = new Map<string, any>(((d.level_attributes ?? []) as any[]).map((a) => [a.unique_name, a]));
    for (const h of d.hierarchies ?? []) {
      const lv = ((h.levels ?? []) as any[]).map((l) => shown(attrs.get(l.unique_name) ?? l));
      lv.forEach((name, i) => out.set(`${shown(d)}|${shown(h)}|${name}`, { index: i + 1, first: lv[0] }));
    }
  }
  return out;
}

/** Parse, resolve and rename every name. Names that are not MDX unique names are left out. */
export function resolveMdxNames(
  names: Iterable<string>, targets: AtScaleTargets, opts: RebindOptions, levelPos: Map<string, { index: number; first: string }>,
  sourceColumns?: Map<string, SsasColumn>, overrides?: Map<string, TargetField>,
): Map<string, MdxResolution> {
  const hiers = ssasHierarchies(sourceColumns);
  const cols = sourceColumns?.size ? sourceColumns : undefined;
  const out = new Map<string, MdxResolution>();
  for (const name of names) {
    const p = parseMdxName(name);
    if (p.length < 2 || p[0].amp || p[1].amp) continue;
    // Classify: measure, attribute hierarchy, level, user hierarchy; the rest of the chain is a member.
    let source: SourceField, form: MdxForm, member: MdxPart[] = [];
    const [t, a] = [p[0].value, p[1].value];
    const levels = hiers.get(`${t}|${a}`);
    if (t === "Measures") { source = { entity: "", kind: "measure", property: a }; form = "measure"; member = p.slice(2); }
    else if (levels && p[2] && !p[2].amp && levels.includes(p[2].value)) { source = { entity: t, kind: "level", property: `${a}|${p[2].value}` }; form = "level"; member = p.slice(3); }
    else if (levels) { source = { entity: t, kind: "hierarchy", property: a }; form = "hierarchy"; member = p.slice(2); }
    else if (p[2] && !p[2].amp && p[2].value === a) { source = { entity: t, kind: "column", property: a }; form = "level"; member = p.slice(3); }
    else { source = { entity: t, kind: "column", property: a }; form = "attribute"; member = p.slice(2); }

    let r: MdxResolution = { ...resolveField(source, targets, opts, cols, overrides), name, source, form } as MdxResolution;
    // A whole SSAS hierarchy: map it to the AtScale hierarchy that holds its top level.
    if (form === "hierarchy" && !r.target && levels?.length) {
      const hits = levels.map((l) => resolveField({ entity: t, kind: "level", property: `${a}|${l}` }, targets, opts, cols, overrides));
      const home = (x: (typeof hits)[number]) => (x.target?.kind === "level" ? `${x.target.entity}|${x.target.hierarchy}` : "");
      if (home(hits[0])) {
        const [entity, hierarchy] = home(hits[0]).split("|");
        const outside = levels.filter((_, i) => home(hits[i]) !== home(hits[0]));
        r = { ...r, status: "rebound", reason: `${levels.length - outside.length} of ${levels.length} levels are in hierarchy ${hierarchy}`,
          warnings: outside.length ? [`SSAS level(s) ${outside.join(", ")} are not in ${hierarchy}`] : [],
          target: { entity, kind: "hierarchy", hierarchy, property: hierarchy } };
      } else {
        r = { ...r, reason: `its top level ${levels[0]} is not a level of an AtScale hierarchy; map it in the override file` };
      }
    }
    if (r.target) {
      const tg = r.target;
      let base: string;
      if (tg.kind === "measure") base = mdxName("Measures", tg.property);
      else if (tg.kind === "hierarchy") base = mdxName(tg.entity, tg.hierarchy!);
      else if (tg.kind === "column") base = form === "attribute" ? mdxName(tg.entity, tg.property) : mdxName(tg.entity, tg.property, tg.property);
      else {
        const pos = levelPos.get(`${tg.entity}|${tg.hierarchy}|${tg.property}`);
        if (form === "attribute" || form === "hierarchy") {
          base = mdxName(tg.entity, tg.hierarchy!);
          if (form === "attribute" && pos && pos.index > 1) r.warnings = [...r.warnings, `now the hierarchy ${tg.hierarchy}, which starts at level ${pos.first}; the report used level ${tg.property} (level ${pos.index}): pick that level in the field list`];
        } else base = mdxName(tg.entity, tg.hierarchy!, tg.property);
      }
      r.targetName = member.length ? `${base}.${memberSuffix(member)}` : base;
      if (member.some((m) => m.amp)) r.warnings = [...r.warnings, "member key (&[...]): AtScale keys can differ from SSAS keys; check the selection after refresh"];
      if (r.targetName === name) r.status = "unchanged";
    }
    out.set(name, r);
  }
  return out;
}

// ── XML text helpers ─────────────────────────────────────────────────────────

/** An MDX name chain as it appears in XML text (`&` may be `&amp;`). */
const PART = String.raw`(?:&amp;|&)?\[(?:[^\]\n]|\]\])*\]`;
const NAME_RE = new RegExp(`${PART}(?:\\.${PART})+`, "g");

/** Names in an XML text; with `prefixes`, a leading part naming a Tableau data source is split off. */
function namesIn(text: string, prefixes: Set<string>): { raw: string; prefix: string; name: string }[] {
  const out: { raw: string; prefix: string; name: string }[] = [];
  for (const m of text.matchAll(NAME_RE)) {
    const plain = unescapeXml(m[0]);
    let parts = parseMdxName(plain);
    let prefix = "";
    if (parts.length && prefixes.has(parts[0].value)) { prefix = `${bracket(parts[0].value)}.`; parts = parts.slice(1); }
    if (parts.length < 2) continue;
    out.push({ raw: m[0], prefix, name: memberSuffix(parts) });
  }
  return out;
}

function rewriteNames(text: string, renames: Map<string, string>, prefixes: Set<string>): string {
  return text.replace(NAME_RE, (raw) => {
    const plain = unescapeXml(raw);
    let parts = parseMdxName(plain);
    let prefix = "";
    if (parts.length && prefixes.has(parts[0].value)) { prefix = `${bracket(parts[0].value)}.`; parts = parts.slice(1); }
    const to = renames.get(memberSuffix(parts));
    return to ? escapeXml(prefix + to) : raw;
  });
}

/**
 * Well-formedness check of a rewritten part (no XML parser dependency): balanced tags, quoted
 * attributes, entity references. Enough to catch a rename that broke the markup.
 */
export function xmlErrors(text: string): string[] {
  const errors: string[] = [];
  const body = text.replace(/<!--[\s\S]*?-->/g, "").replace(/<!\[CDATA\[[\s\S]*?\]\]>/g, "").replace(/<\?[\s\S]*?\?>/g, "").replace(/<!DOCTYPE[^>]*>/gi, "");
  const stack: string[] = [];
  const tagRe = /<(\/?)([A-Za-z_][\w.:-]*)((?:\s+[\w.:-]+\s*=\s*(?:"[^"<]*"|'[^'<]*'))*)\s*(\/?)>/g;
  let at = 0, m: RegExpExecArray | null;
  const textBad = (t: string) => /<|&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);)/.test(t);
  while ((m = tagRe.exec(body))) {
    if (textBad(body.slice(at, m.index))) { errors.push(`bad character data before <${m[1]}${m[2]}>`); break; }
    if (/&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);)/.test(m[3])) { errors.push(`bad entity in attributes of <${m[2]}>`); break; }
    if (m[1]) { if (stack.pop() !== m[2]) { errors.push(`unexpected </${m[2]}>`); break; } }
    else if (!m[4]) stack.push(m[2]);
    at = tagRe.lastIndex;
  }
  if (!errors.length && textBad(body.slice(at))) errors.push("malformed markup");
  if (!errors.length && stack.length) errors.push(`unclosed <${stack.at(-1)}>`);
  return errors;
}

// ── Rebinding a workbook ─────────────────────────────────────────────────────

export type MdxConnectionSettings = { server?: string; catalog?: string; cube?: string };

export type MdxRebindResult = {
  kind: "excel" | "tableau";
  /** False when the workbook has no SSAS (MSOLAP) connection: nothing was rewritten. */
  olap: boolean;
  connectionsBefore: { name: string; connection: string; cube: string }[];
  resolutions: MdxResolution[];
  /** MDX name → the parts of the workbook it appears in (pivot cache, slicer, sheet formulas, workbook…). */
  usedIn: Map<string, Set<string>>;
  /** Mapped SSAS names still in the output (should be empty) and parts that are no longer well-formed XML. */
  leftover: string[];
  invalidXml: string[];
  /** Fields a pivot uses together that became one AtScale hierarchy: the pivot has to be rebuilt by hand. */
  conflicts: string[];
};

const EXCEL_PARTS = /^xl\/(workbook\.xml|pivotCache\/.+\.xml|pivotTables\/.+\.xml|slicerCaches\/.+\.xml|timelineCaches\/.+\.xml|worksheets\/sheet\d+\.xml|charts\/chart\d+\.xml)$/;

function excelPlace(part: string): string {
  const m = /^xl\/(\w+)\//.exec(part) ?? /^xl\/(\w+)\.xml$/.exec(part);
  return ({ pivotCache: "pivot cache", pivotTables: "pivot table", slicerCaches: "slicer", timelineCaches: "timeline", worksheets: "sheet formulas", charts: "chart", workbook: "workbook" } as Record<string, string>)[m?.[1] ?? ""] ?? part;
}

async function rewriteParts(
  parts: Map<string, string>, place: (part: string) => string, prefixes: Set<string>,
  targets: AtScaleTargets, opts: RebindOptions, levelPos: Map<string, { index: number; first: string }>,
  sourceColumns?: Map<string, SsasColumn>, overrides?: Map<string, TargetField>, skip?: Set<string>,
) {
  const usedIn = new Map<string, Set<string>>();
  for (const [part, text] of parts) {
    if (skip?.has(part)) continue;
    for (const n of namesIn(text, prefixes)) usedIn.set(n.name, (usedIn.get(n.name) ?? new Set()).add(place(part)));
  }
  const res = resolveMdxNames(usedIn.keys(), targets, opts, levelPos, sourceColumns, overrides);
  const renames = new Map([...res].filter(([, r]) => r.targetName && r.targetName !== r.name).map(([n, r]) => [n, r.targetName!]));
  const out = new Map<string, string>();
  for (const [part, text] of parts) out.set(part, skip?.has(part) ? text : rewriteNames(text, renames, prefixes));
  const leftover = new Set<string>();
  for (const [part, text] of out) {
    if (skip?.has(part)) continue;
    for (const n of namesIn(text, prefixes)) if (renames.has(n.name)) leftover.add(n.name);
  }
  return { out, usedIn, resolutions: [...res.values()], leftover: [...leftover] };
}

/** Rebind an Excel workbook (.xlsx / .xlsm): OLAP pivots, pivot charts, slicers, timelines, CUBE*() formulas and the connection. */
export async function rebindExcel(
  bytes: Uint8Array, targets: AtScaleTargets, opts: RebindOptions, conn: MdxConnectionSettings,
  sourceColumns?: Map<string, SsasColumn>, overrides?: Map<string, TargetField>, levelPos = new Map<string, { index: number; first: string }>(),
): Promise<{ output: Uint8Array; result: MdxRebindResult }> {
  const zip = await JSZip.loadAsync(bytes);
  const connFile = zip.file("xl/connections.xml");
  const connText = connFile ? await connFile.async("string") : "";
  const connectionsBefore = [...connText.matchAll(/<connection\b[^>]*>[\s\S]*?<\/connection>/g)].map((m) => {
    const db = /<dbPr\b[^>]*>/.exec(m[0])?.[0] ?? "";
    return { name: attr(m[0], "name") ?? "?", connection: attr(db, "connection") ?? "", cube: attr(db, "command") ?? "" };
  }).filter((c) => /msolap/i.test(c.connection));
  const empty: MdxRebindResult = { kind: "excel", olap: false, connectionsBefore, resolutions: [], usedIn: new Map(), leftover: [], invalidXml: [], conflicts: [] };
  if (!connectionsBefore.length) return { output: bytes, result: empty };

  const parts = new Map<string, string>();
  for (const f of Object.values(zip.files)) if (!f.dir && EXCEL_PARTS.test(f.name)) parts.set(f.name, await f.async("string"));
  const r = await rewriteParts(parts, excelPlace, new Set(), targets, opts, levelPos, sourceColumns, overrides);

  // Pivot caches refer to hierarchies by position: drop the repeats the renames made, in step with their pivot tables.
  const conflicts: string[] = [];
  const cacheOf = new Map<string, string>();
  for (const f of Object.values(zip.files)) {
    const m = /^xl\/pivotTables\/_rels\/(.+\.xml)\.rels$/.exec(f.name);
    const cache = m && /pivotCacheDefinition\d+\.xml/.exec(await f.async("string"))?.[0];
    if (m && cache) cacheOf.set(`xl/pivotTables/${m[1]}`, `xl/pivotCache/${cache}`);
  }
  for (const [part, before] of parts) {
    if (!/^xl\/pivotCache\/pivotCacheDefinition\d+\.xml$/.test(part)) continue;
    const pivots = new Map([...r.out].filter(([p]) => cacheOf.get(p) === part));
    const n = normalizePivotCache(before, r.out.get(part)!, pivots);
    r.out.set(part, n.cache);
    for (const [p, text] of n.pivots) r.out.set(p, text);
    const pivotNames = [...pivots.values()].map((t) => attr(/<pivotTableDefinition\b[^>]*>/.exec(t)?.[0] ?? "", "name")).filter(Boolean).join(", ");
    conflicts.push(...n.conflicts.map((c) => `${pivotNames || part}: ${c}`));
  }

  // Connection: Data Source / Initial Catalog in the MSOLAP string, the cube in dbPr's command.
  let newConn = connText.replace(/<dbPr\b[^>]*>/g, (tag) => {
    const cs = attr(tag, "connection") ?? "";
    if (!/msolap/i.test(cs)) return tag;
    let s = cs;
    if (conn.server) s = /Data Source=/i.test(s) ? s.replace(/(Data Source=)[^;]*/i, `$1${conn.server}`) : `${s};Data Source=${conn.server}`;
    if (conn.catalog) s = /Initial Catalog=/i.test(s) ? s.replace(/(Initial Catalog=)[^;]*/i, `$1${conn.catalog}`) : `${s};Initial Catalog=${conn.catalog}`;
    let t = setAttr(tag, "connection", s);
    if (conn.cube) t = setAttr(t, "command", conn.cube);
    return t;
  });
  if (connFile) r.out.set("xl/connections.xml", newConn);

  const invalidXml: string[] = [];
  for (const [part, text] of r.out) {
    if (text !== (parts.get(part) ?? connText)) for (const e of xmlErrors(text)) invalidXml.push(`${part}: ${e}`);
    zip.file(part, text);
  }
  const output = await zip.generateAsync({ type: "uint8array", compression: "DEFLATE" });
  return { output, result: { ...empty, olap: true, resolutions: r.resolutions, usedIn: r.usedIn, leftover: r.leftover, invalidXml, conflicts } };
}

/** Rebind a Tableau workbook (.twb text, or a .twbx package): msolap data sources, their fields and the connection. */
export async function rebindTableau(
  bytes: Uint8Array, packaged: boolean, targets: AtScaleTargets, opts: RebindOptions, conn: MdxConnectionSettings,
  sourceColumns?: Map<string, SsasColumn>, overrides?: Map<string, TargetField>, levelPos = new Map<string, { index: number; first: string }>(),
): Promise<{ output: Uint8Array; result: MdxRebindResult }> {
  const zip = packaged ? await JSZip.loadAsync(bytes) : undefined;
  const twbName = zip ? Object.keys(zip.files).find((n) => /\.twb$/i.test(n)) : "workbook.twb";
  if (!twbName) throw new Error("No .twb inside this .twbx");
  const text = zip ? await zip.file(twbName)!.async("string") : new TextDecoder().decode(bytes);

  const sources = new Set<string>();
  const connectionsBefore: MdxRebindResult["connectionsBefore"] = [];
  for (const m of text.matchAll(/<datasource\b[^>]*>[\s\S]*?<\/datasource>/g)) {
    const ds = /<datasource\b[^>]*>/.exec(m[0])![0];
    const c = /<connection\b[^>]*>/.exec(m[0])?.[0];
    if (!c || attr(c, "class") !== "msolap") continue;
    const name = attr(ds, "name");
    if (name) sources.add(name);
    connectionsBefore.push({ name: attr(ds, "caption") ?? name ?? "?", connection: `server=${attr(c, "server") ?? ""}; dbname=${attr(c, "dbname") ?? ""}`, cube: attr(c, "cube") ?? "" });
  }
  const empty: MdxRebindResult = { kind: "tableau", olap: false, connectionsBefore, resolutions: [], usedIn: new Map(), leftover: [], invalidXml: [], conflicts: [] };
  if (!connectionsBefore.length) return { output: bytes, result: empty };

  const r = await rewriteParts(new Map([[twbName, text]]), () => "workbook", sources, targets, opts, levelPos, sourceColumns, overrides);
  let out = r.out.get(twbName)!.replace(/<connection\b[^>]*>/g, (tag) => {
    if (attr(tag, "class") !== "msolap") return tag;
    let t = tag;
    if (conn.server) t = setAttr(t, "server", conn.server);
    if (conn.catalog) t = setAttr(t, "dbname", conn.catalog);
    if (conn.cube) t = setAttr(t, "cube", conn.cube);
    return t;
  });
  const invalidXml = xmlErrors(out).map((e) => `${twbName}: ${e}`);
  let output: Uint8Array;
  if (zip) { zip.file(twbName, out); output = await zip.generateAsync({ type: "uint8array", compression: "DEFLATE" }); }
  else output = new TextEncoder().encode(out);
  return { output, result: { ...empty, olap: true, resolutions: r.resolutions, usedIn: r.usedIn, leftover: r.leftover, invalidXml } };
}

// ── Outputs ──────────────────────────────────────────────────────────────────

const csvCell = (v: string): string => (/[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
const fieldKey = (s: SourceField): string => `${s.entity}|${s.kind}|${s.property}`;

/** One row per source field (several MDX names can be one field); the same columns as the Power BI mapping CSV, plus mdx_names. */
export function renderMdxMappingCsv(res: MdxRebindResult): string {
  const rank: Record<string, number> = { unresolved: 3, override: 1, rebound: 1, unchanged: 0 };
  const rows = new Map<string, { r: MdxResolution; names: string[]; warnings: Set<string>; places: Set<string> }>();
  for (const r of res.resolutions) {
    const k = fieldKey(r.source);
    const row = rows.get(k) ?? { r, names: [], warnings: new Set<string>(), places: new Set<string>() };
    if ((rank[r.status] ?? 0) > (rank[row.r.status] ?? 0)) row.r = r;
    row.names.push(r.name); r.warnings.forEach((w) => row.warnings.add(w)); res.usedIn.get(r.name)?.forEach((p) => row.places.add(p));
    rows.set(k, row);
  }
  const lines = ["source_entity,kind,source_property,target_entity,target_hierarchy,target_property,status,reason,warnings,pages,mdx_names"];
  for (const { r, names, warnings, places } of [...rows.values()].sort((a, b) => fieldKey(a.r.source).localeCompare(fieldKey(b.r.source)))) {
    const t: any = r.target ?? {};
    lines.push([r.source.entity, r.source.kind, r.source.property, t.entity ?? "", t.kind === "level" || t.kind === "hierarchy" ? t.hierarchy ?? "" : "", t.kind === "hierarchy" ? "" : t.property ?? "",
      r.status, r.reason, [...warnings].sort().join("; "), [...places].sort().join("; "), names.join(" | ")].map((v) => csvCell(String(v))).join(","));
  }
  return lines.join("\n") + "\n";
}

const md = (s: string): string => s.replace(/\|/g, "\\|");

export function renderMdxReportMarkdown(file: string, outFile: string, res: MdxRebindResult, conn: MdxConnectionSettings, nameSource: string): string {
  const what = res.kind === "excel" ? "Excel" : "Tableau";
  const L = [`# ${what} rebinding: ${file}`, ""];
  if (!res.olap) return [...L, "No SSAS (MSOLAP) connection in this workbook: nothing was rebound.", ""].join("\n");
  const n = (s: string) => res.resolutions.filter((r) => r.status === s).length;
  const renamed = res.resolutions.filter((r) => r.targetName && r.targetName !== r.name).length;
  L.push(`Rebound copy: \`${outFile}\``, "", "## Summary", "", "| | Before | After |", "| --- | --- | --- |");
  for (const c of res.connectionsBefore) {
    L.push(`| Connection ${md(c.name)} | \`${md(redactConnection(c.connection).slice(0, 120))}\`, cube \`${md(c.cube)}\` | server ${md(redactConnection(conn.server ?? "(kept)"))}, catalog ${md(conn.catalog ?? "(kept)")}, cube ${md(conn.cube ?? "(kept)")} |`);
  }
  L.push(`| MDX names | ${res.resolutions.length} | ${n("rebound") + n("override")} rebound (${n("override")} by override), ${n("unchanged")} already AtScale, ${n("unresolved")} unresolved |`,
    `| Renamed in the file | | ${renamed} |`,
    `| Validation | | ${res.invalidXml.length ? `INVALID XML: ${md(res.invalidXml.slice(0, 3).join("; "))}` : "every rewritten part is well-formed XML"}; ${res.leftover.length ? `${res.leftover.length} mapped names still present` : "no mapped SSAS name left"} |`, "");
  if (res.conflicts.length) L.push("## Pivots to rebuild", "", ...res.conflicts.map((c) => `- ${md(c)}`), "");
  const un = res.resolutions.filter((r) => r.status === "unresolved");
  if (un.length) {
    L.push("## Unresolved", "", "They keep their SSAS names, so whatever uses them fails after refresh. Add the field to the model, or map it in the override file and run again.", "",
      "| MDX name | Used in | Why |", "| --- | --- | --- |",
      ...un.map((r) => `| \`${md(r.name)}\` | ${md([...(res.usedIn.get(r.name) ?? [])].sort().join(", "))} | ${md(r.reason)} |`), "");
  }
  const wn = res.resolutions.filter((r) => r.warnings.length && r.targetName);
  if (wn.length) {
    L.push("## Rebound with a warning", "", "| Before | After | Warning |", "| --- | --- | --- |",
      ...wn.map((r) => `| \`${md(r.name)}\` | \`${md(r.targetName!)}\` | ${md(r.warnings.join("; "))} |`), "");
  }
  L.push("## Not checked", "", `- The workbook has not been opened or refreshed in ${what}, and no query ran against AtScale.`,
    `- AtScale MDX names are written from the SML ${nameSource}; check them against the field list AtScale shows.`, "");
  return L.join("\n");
}
