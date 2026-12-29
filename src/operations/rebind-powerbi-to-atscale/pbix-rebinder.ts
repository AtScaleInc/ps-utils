/**
 * Rebinds a live-connected Power BI report (.pbix) from an SSAS Tabular model to an AtScale model.
 *
 * A live-connected report holds no data: every visual, slicer and filter names its fields as
 * Entity (table) + Property (column or measure) of the model it was built on. When the same data
 * is served by AtScale under different names, those references break. This module:
 *
 *   1. reads every field reference in Report/Layout (resolving query aliases through each `From` list),
 *   2. resolves each SSAS field to its AtScale name, using the SML model (and, optionally, the SSAS
 *      model definition so a display name such as "Order Status" finds its source column
 *      ORDERSTATUS) plus an optional override file,
 *   3. rewrites the references: entity, property, the query aliases and From lists, and every
 *      "Entity.Property" queryRef string that names them,
 *   4. re-reads the result and checks every remaining reference is either an AtScale name or a
 *      field it reported as unresolved.
 *
 * Naming on the AtScale side follows generate-powerbi-from-namespace: measures live in one entity
 * (default `CubeMeasures`); a dimension attribute is a column of the entity named after its
 * dimension. Both names come from the SML label (or unique_name, with nameSource "unique_name").
 */

import fs from "fs";
import path from "path";
import yaml from "js-yaml";
import JSZip from "jszip";

// ── Types ───────────────────────────────────────────────────────────────────

export type FieldKind = "column" | "measure" | "hierarchy" | "level";

export type SourceField = { entity: string; kind: FieldKind; property: string };

/** An AtScale field: a measure, a plain column (secondary attribute), or a level inside a hierarchy. */
export type TargetField = { entity: string; kind: "column" | "measure" | "level"; property: string; hierarchy?: string };

/** rebound / override: renamed to AtScale; unchanged: already an AtScale name (a tab fixed by hand); unresolved: left as is. */
export type ResolutionStatus = "rebound" | "override" | "unchanged" | "unresolved";

export type Resolution = {
  source: SourceField;
  target?: TargetField;
  status: ResolutionStatus;
  /** How the target was found, or why none was. */
  reason: string;
  /** Rebound, but worth knowing: a hidden or inactive measure, an implicit aggregation. */
  warnings: string[];
};

export type RebindOptions = {
  /** Entity that holds every measure on the AtScale side. */
  measureEntity: string;
  /** How a level attribute appears in Power BI: inside its hierarchy (AtScale's XMLA default) or as a plain column. */
  levelBinding?: "hierarchy" | "column";
  /** Which SML name Power BI shows: the label (default) or the unique_name. */
  nameSource: "label" | "unique_name";
};

export const DEFAULT_REBIND_OPTIONS: RebindOptions = { measureEntity: "CubeMeasures", nameSource: "label", levelBinding: "hierarchy" };

type Attr = { dimension: string; name: string; dataset?: string; keyColumn?: string; nameColumn?: string; isLevel: boolean; hierarchy?: string; /** Every hierarchy the level sits in; `hierarchy` is the first. */ hierarchies?: string[] };
type Measure = { name: string; uniqueName: string; hidden: boolean; inactive: boolean; kind: "metric" | "calculation" };

export type AtScaleTargets = {
  attributes: Attr[];
  measures: Measure[];
  /** Lower-cased physical table or dataset name → dataset unique_name. */
  datasetByTable: Map<string, string>;
  /** Dataset → its column names. */
  datasetColumns: Map<string, Set<string>>;
  /** Dataset → computed column → the (normalised) view columns its SQL reads. */
  computedRefs: Map<string, Map<string, Set<string>>>;
  /** Dataset → computed columns that recode values (CASE, IF) rather than keep them (DATE, CAST, TRIM). */
  recodes: Map<string, Set<string>>;
  /** Every entity name the rebound report may use, for validation. */
  entities: Set<string>;
};

// ── Small helpers ───────────────────────────────────────────────────────────

const norm = (s: string): string => s.toLowerCase().replace(/[^0-9a-z]/g, "");
export const queryRefOf = (entity: string, property: string): string => `${entity}.${property}`;
const targetRef = (t: TargetField): string => (t.kind === "level" ? `${t.entity}.${t.hierarchy}.${t.property}` : `${t.entity}.${t.property}`);
const targetLabel = (t: TargetField): string => (t.kind === "level" ? `${t.entity}[${t.hierarchy} > ${t.property}]` : `${t.entity}[${t.property}]`);

/** Point a Column, Measure or HierarchyLevel node at its target, turning it into a Measure, Column or HierarchyLevel node. */
function retarget(node: any, kindKey: string, target: TargetField, sourceRef: Record<string, string>): void {
  delete node[kindKey];
  if (target.kind === "level") {
    node.HierarchyLevel = { Expression: { Hierarchy: { Expression: { SourceRef: sourceRef }, Hierarchy: target.hierarchy } }, Level: target.property };
  } else {
    node[target.kind === "measure" ? "Measure" : "Column"] = { Expression: { SourceRef: sourceRef }, Property: target.property };
  }
}
const keyOf = (f: SourceField): string => `${f.entity}|${f.kind}|${f.property}`;

/** Hide credentials and user names in a connection string or XMLA URL before it reaches a report or a log. */
export function redactConnection(cs: string): string {
  return cs
    .replace(/(\/engine\/xmla\/)[^;/?\s]+/gi, "$1<token>")
    .replace(/(\/xmla\/[^;/?\s]+\/)[^;/?\s]+/gi, "$1<token>")   // :10502/xmla/<organization>/<token>
    .replace(/((?:password|pwd|user ?id|uid|user ?name|user|(?:access|auth|bearer|identity)?[ _]?token|(?:client[ _]?)?secret|api[ _]?key)\s*=\s*)(?:"[^"]*"|'[^']*'|[^;]*)/gi, "$1<redacted>");
}

/** Read a .yml tree into SML objects grouped by object_type. Skips tests and dot-folders. */
export function readSml(dir: string): Map<string, any[]> {
  const out = new Map<string, any[]>();
  const walk = (d: string) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      if (e.name.startsWith(".") || e.name === "tests" || e.name === "node_modules") continue;
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (/\.ya?ml$/i.test(e.name)) {
        const doc = yaml.load(fs.readFileSync(p, "utf8")) as any;
        if (doc && typeof doc === "object" && doc.object_type) {
          out.set(doc.object_type, [...(out.get(doc.object_type) ?? []), doc]);
        }
      }
    }
  };
  walk(dir);
  return out;
}

const SQL_WORDS = new Set(("case when then else end and or not null is in like between as cast safe_cast date datetime timestamp " +
  "int64 float64 numeric string bool true false if ifnull coalesce concat upper lower trim extract from interval day week month " +
  "year hour minute second current_date current_timestamp timestamp_diff date_diff datetime_diff date_sub date_add distinct").split(" "));

/** Normalised column names a computed column's SQL reads: identifiers outside string literals that aren't SQL words or functions. */
export function sqlColumnRefs(sql: string): Set<string> {
  const bare = sql.replace(/'(?:[^'\\]|\\.)*'/g, " ").replace(/"(?:[^"\\]|\\.)*"/g, " ");
  const out = new Set<string>();
  for (const m of bare.matchAll(/`([^`]+)`|\b([A-Za-z_][A-Za-z0-9_]*)\b(\s*\()?/g)) {
    if (m[1]) { out.add(norm(m[1])); continue; }
    if (m[3] || SQL_WORDS.has(m[2].toLowerCase()) || /^\d/.test(m[2])) continue;
    out.add(norm(m[2]));
  }
  return out;
}

// ── Targets from the SML model ──────────────────────────────────────────────

export function loadAtScaleTargets(smlDir: string, modelName: string | undefined, opts: RebindOptions): AtScaleTargets {
  const sml = readSml(smlDir);
  const models = sml.get("model") ?? [];
  const model = modelName ? models.find((m) => m.unique_name === modelName) : models.length === 1 ? models[0] : undefined;
  if (!model) {
    throw new Error(modelName ? `Model ${modelName} not found in ${smlDir}` : `${models.length} models in ${smlDir}; pass --model-name`);
  }
  const shown = (o: any): string => (opts.nameSource === "label" ? String(o.label ?? o.unique_name) : String(o.unique_name));

  const dimsInModel = new Set<string>([
    ...((model.dimensions ?? []) as any[]).map((d) => (typeof d === "string" ? d : d.unique_name)),
    ...((model.relationships ?? []) as any[]).map((r) => r?.to?.dimension).filter(Boolean),
  ]);
  const attributes: Attr[] = [];
  const entities = new Set<string>([opts.measureEntity]);
  for (const d of sml.get("dimension") ?? []) {
    if (!dimsInModel.has(d.unique_name)) continue;
    const dim = shown(d);
    entities.add(dim);
    // A level attribute shows in Power BI inside its hierarchy; when it sits in several, the first one is used.
    const hierarchiesOf = new Map<string, string[]>();
    for (const h of d.hierarchies ?? []) {
      for (const lv of h.levels ?? []) hierarchiesOf.set(lv.unique_name, [...(hierarchiesOf.get(lv.unique_name) ?? []), shown(h)]);
    }
    for (const a of d.level_attributes ?? []) {
      attributes.push({ dimension: dim, name: shown(a), dataset: a.dataset, keyColumn: a.key_columns?.[0], nameColumn: a.name_column, isLevel: true, hierarchy: hierarchiesOf.get(a.unique_name)?.[0], hierarchies: hierarchiesOf.get(a.unique_name) });
    }
    for (const h of d.hierarchies ?? []) {
      for (const lv of h.levels ?? []) {
        for (const s of lv.secondary_attributes ?? []) {
          attributes.push({ dimension: dim, name: shown(s), dataset: s.dataset, keyColumn: s.key_columns?.[0], nameColumn: s.name_column, isLevel: false });
        }
      }
    }
  }

  const inModel = new Set<string>(((model.metrics ?? []) as any[]).map((m) => (typeof m === "string" ? m : m.unique_name)));
  const measures: Measure[] = [];
  for (const [type, kind] of [["metric", "metric"], ["metric_calc", "calculation"]] as const) {
    for (const m of sml.get(type) ?? []) {
      if (!inModel.has(m.unique_name)) continue;
      measures.push({
        name: shown(m), uniqueName: m.unique_name, kind, hidden: Boolean(m.is_hidden),
        inactive: kind === "calculation" && String(m.expression ?? "").trim().toUpperCase() === "NULL",
      });
    }
  }

  const datasetByTable = new Map<string, string>();
  const datasetColumns = new Map<string, Set<string>>();
  const computedRefs = new Map<string, Map<string, Set<string>>>();
  const recodes = new Map<string, Set<string>>();
  for (const ds of sml.get("dataset") ?? []) {
    datasetByTable.set(String(ds.unique_name).toLowerCase(), ds.unique_name);
    if (ds.table) datasetByTable.set(String(ds.table).toLowerCase(), ds.unique_name);
    datasetColumns.set(ds.unique_name, new Set(((ds.columns ?? []) as any[]).map((c) => c.name)));
    const refs = new Map<string, Set<string>>();
    const rec = new Set<string>();
    for (const c of (ds.columns ?? []) as any[]) {
      if (!c.sql) continue;
      refs.set(c.name, sqlColumnRefs(String(c.sql)));
      if (/\bCASE\b|\bIF\s*\(|\bIIF\s*\(/i.test(String(c.sql))) rec.add(c.name);
    }
    computedRefs.set(ds.unique_name, refs);
    recodes.set(ds.unique_name, rec);
  }
  return { attributes, measures, datasetByTable, datasetColumns, computedRefs, recodes, entities };
}

/** An SSAS column: its source column, or (calculated) its DAX. */
export type SsasColumn = {
  source?: string; expression?: string;
  /** Set on a hierarchy level's entry ("table|hierarchy|level"): the column the level shows, its position, and the top level's column. */
  levelColumn?: string; levelIndex?: number; topColumn?: string;
};

/** The model block of a Tabular definition: a bare .bim, or a TMSL `create` / `createOrReplace` export. */
export function tabularModelOf(raw: any): any {
  return raw?.model ?? raw?.create?.database?.model ?? raw?.createOrReplace?.database?.model ?? raw;
}

/**
 * The model files named by a --source-model-file value: one file, a comma-separated list, or a folder
 * (every .bim / .xmla / .json in it, sorted). With several, a table found in an earlier file wins.
 */
export function sourceModelFiles(value: string): string[] {
  const out: string[] = [];
  for (const part of value.split(",").map((s) => s.trim()).filter(Boolean)) {
    if (fs.existsSync(part) && fs.statSync(part).isDirectory()) {
      out.push(...fs.readdirSync(part).filter((n) => /\.(bim|xmla|json)$/i.test(n)).sort().map((n) => `${part}/${n}`));
    } else out.push(part);
  }
  return out;
}

/**
 * (table, display column) → source column or DAX, and (table, hierarchy|level) → the level's column,
 * from one or more SSAS Tabular model definitions (.bim or TMSL JSON; see sourceModelFiles).
 */
export function loadSourceColumns(bimFile: string): Map<string, SsasColumn> {
  const out = new Map<string, SsasColumn>();
  const seenTables = new Set<string>();
  for (const file of sourceModelFiles(bimFile)) {
    const model = tabularModelOf(JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/, "")));
    for (const t of model.tables ?? []) {
      if (seenTables.has(t.name)) continue;
      seenTables.add(t.name);
      for (const c of t.columns ?? []) {
        const expr = Array.isArray(c.expression) ? c.expression.join("\n") : c.expression;
        out.set(`${t.name}|${c.name}`, expr && !c.sourceColumn ? { expression: String(expr) } : { source: c.sourceColumn ?? c.name });
      }
      for (const h of t.hierarchies ?? []) {
        const levels = [...(h.levels ?? [])].sort((a: any, b: any) => (a.ordinal ?? 0) - (b.ordinal ?? 0));
        levels.forEach((l: any, i: number) => {
          out.set(`${t.name}|${h.name}|${l.name}`, { levelColumn: l.column ?? l.name, levelIndex: i + 1, topColumn: levels[0].column ?? levels[0].name });
        });
      }
    }
  }
  return out;
}

/** Table[Column] references in a DAX expression; a bare [Column] belongs to ownTable. */
function daxColumnRefs(expr: string, ownTable: string): { table: string; column: string }[] {
  const out: { table: string; column: string }[] = [];
  for (const m of expr.matchAll(/(?:'([^']+)'|([A-Za-z_][A-Za-z0-9_]*))?\[([^\]]+)\]/g)) {
    out.push({ table: (m[1] ?? m[2] ?? ownTable).trim() || ownTable, column: m[3] });
  }
  return out;
}

// ── Override file ───────────────────────────────────────────────────────────

/** Minimal CSV reader: commas, double-quoted fields with "" escapes, CRLF or LF. */
export function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [], cell = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') q = false;
      else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === ",") { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell); rows.push(row); row = []; cell = "";
    } else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const [head, ...body] = rows.filter((r) => r.some((c) => c !== ""));
  return (body ?? []).map((r) => Object.fromEntries((head ?? []).map((h, i) => [h.trim(), (r[i] ?? "").trim()])));
}

const csvCell = (v: string): string => (/[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

/**
 * Overrides keyed by source field: rows of the mapping CSV whose target_entity and target_property are filled in.
 * Excel and Tableau measures have no table ([Measures].[Name]), so a measure row may leave source_entity blank.
 */
export function loadOverrides(file: string): Map<string, TargetField> {
  const out = new Map<string, TargetField>();
  for (const r of parseCsv(fs.readFileSync(file, "utf8").replace(/^﻿/, ""))) {
    const kind = (r.kind || "column") as FieldKind;
    if ((!r.source_entity && kind !== "measure") || !r.source_property || !r.target_entity || !r.target_property) continue;
    out.set(keyOf({ entity: r.source_entity, kind, property: r.source_property }), r.target_hierarchy
      ? { entity: r.target_entity, property: r.target_property, kind: "level", hierarchy: r.target_hierarchy }
      : { entity: r.target_entity, property: r.target_property, kind: kind === "measure" ? "measure" : "column" });
  }
  return out;
}

// ── Resolution ──────────────────────────────────────────────────────────────

/** The override for a field; a measure row without a table applies to that measure in any table. */
const overrideFor = (f: SourceField, overrides?: Map<string, TargetField>): TargetField | undefined =>
  overrides?.get(keyOf(f)) ?? (f.kind === "measure" ? overrides?.get(keyOf({ ...f, entity: "" })) : undefined);

/** Whether a field, not just its entity, exists in the AtScale model under exactly this name. */
export function isTargetField(f: SourceField, t: AtScaleTargets, opts: RebindOptions): boolean {
  if (f.kind === "measure") return f.entity === opts.measureEntity && t.measures.some((m) => m.name === f.property);
  return t.attributes.some((a) => a.dimension === f.entity && (
    f.kind === "column" ? a.name === f.property
      : f.kind === "level" ? (a.hierarchies ?? []).some((h) => `${h}|${a.name}` === f.property)
      : (a.hierarchies ?? []).includes(f.property)));
}

export function resolveField(
  f: SourceField, t: AtScaleTargets, opts: RebindOptions,
  sourceColumns?: Map<string, SsasColumn>, overrides?: Map<string, TargetField>, depth = 0,
): Resolution {
  const over = overrideFor(f, overrides);
  if (over) return { source: f, target: over, status: "override", reason: "from the override file", warnings: [] };

  if (f.kind === "measure") {
    const exact = t.measures.find((m) => m.name.toLowerCase() === f.property.toLowerCase() || m.uniqueName.toLowerCase() === f.property.toLowerCase());
    const m = exact ?? t.measures.find((x) => norm(x.name) === norm(f.property) || norm(x.uniqueName) === norm(f.property));
    if (!m) return { source: f, status: "unresolved", reason: "no metric or calculation of that name in the model", warnings: [] };
    const warnings: string[] = [];
    if (m.inactive) warnings.push("inactive calculation (expression NULL): shows blank");
    if (m.hidden) warnings.push("hidden in the model: BI tools may not see it");
    return {
      source: f, target: { entity: opts.measureEntity, kind: "measure", property: m.name },
      status: "rebound", reason: exact ? `${m.kind} ${m.uniqueName}` : `${m.kind} ${m.uniqueName} (name differs)`, warnings,
    };
  }
  // A level of an SSAS user hierarchy ("Hierarchy|Level"): resolve the column the level shows.
  if (f.kind === "level" && depth < 3) {
    const lv = sourceColumns?.get(`${f.entity}|${f.property}`);
    if (lv?.levelColumn) {
      const [hier, level] = f.property.split("|");
      const r = resolveField({ entity: f.entity, kind: "column", property: lv.levelColumn }, t, opts, sourceColumns, overrides, depth + 1);
      if (!r.target) return { ...r, source: f, reason: `level ${level} of ${hier} shows ${lv.levelColumn}: ${r.reason}` };
      const warnings = [...r.warnings];
      // A drill path should stay in one hierarchy: compare with where the SSAS hierarchy's top level went.
      if (lv.levelIndex && lv.levelIndex > 1 && lv.topColumn) {
        const top = resolveField({ entity: f.entity, kind: "column", property: lv.topColumn }, t, opts, sourceColumns, overrides, depth + 1).target;
        const home = (x?: TargetField) => (x?.kind === "level" ? `${x.entity} > ${x.hierarchy}` : x ? `${x.entity} (not a hierarchy level)` : "nothing");
        if (home(top) !== home(r.target)) warnings.push(`the top level of ${hier} maps to ${home(top)} but this level to ${home(r.target)}: check drill paths`);
      }
      return { ...r, source: f, reason: `level ${level} of ${hier} (column ${lv.levelColumn}): ${r.reason}`, warnings };
    }
  }
  if (f.kind !== "column") {
    return { source: f, status: "unresolved", reason: "hierarchies are not rebound automatically; map them in the override file", warnings: [] };
  }

  const ssas = sourceColumns?.get(`${f.entity}|${f.property}`);
  if (sourceColumns && sourceColumns.size && ssas === undefined) {
    return { source: f, status: "unresolved", reason: `column ${f.entity}[${f.property}] is not in the SSAS model definition`, warnings: [] };
  }
  // A LOOKUPVALUE calculated column shows a column of another table: resolve that column instead.
  const lookup = ssas?.expression && /^\s*LOOKUPVALUE\s*\(\s*(?:'([^']+)'|([A-Za-z_][A-Za-z0-9_ ]*?))\[([^\]]+)\]/i.exec(ssas.expression);
  if (lookup && depth < 3) {
    const other = resolveField({ entity: (lookup[1] ?? lookup[2]).trim(), kind: "column", property: lookup[3] }, t, opts, sourceColumns, overrides, depth + 1);
    return other.target
      ? { ...other, source: f, reason: `LOOKUPVALUE of ${(lookup[1] ?? lookup[2]).trim()}[${lookup[3]}]: ${other.reason}` }
      : { source: f, status: "unresolved", reason: `LOOKUPVALUE of ${(lookup[1] ?? lookup[2]).trim()}[${lookup[3]}], which has no attribute: ${other.reason}`, warnings: [] };
  }

  const ds = t.datasetByTable.get(f.entity.toLowerCase()) ?? t.datasetByTable.get(f.entity.toLowerCase().replace(/[^0-9a-z]+/g, "_"));
  if (!ds) return { source: f, status: "unresolved", reason: `table ${f.entity} is not a dataset in the model`, warnings: [] };

  // The view columns this field shows: its source column, or the columns its DAX reads.
  let wanted: Set<string>;
  let derived = false;
  if (ssas?.expression) {
    derived = true;
    wanted = new Set(daxColumnRefs(ssas.expression, f.entity)
      .filter((r) => r.table.toLowerCase() === f.entity.toLowerCase())
      .map((r) => norm(sourceColumns?.get(`${f.entity}|${r.column}`)?.source ?? r.column)));
  } else {
    wanted = new Set([norm(f.property), norm(ssas?.source ?? f.property)]);
  }
  // Dataset columns holding that data: the column itself (not for a calculated column), or a computed column reading exactly those.
  const cols = t.datasetColumns.get(ds) ?? new Set<string>();
  const candidates = new Set<string>();
  if (!derived) for (const c of cols) if (wanted.has(norm(c))) candidates.add(c);
  // A plain column keeps its values, so it matches a computed column only if that keeps them too (DATE, CAST);
  // a calculated column may be a recode (SWITCH in DAX, CASE in SQL).
  const recodes = t.recodes.get(ds) ?? new Set<string>();
  for (const [c, refs] of t.computedRefs.get(ds) ?? []) {
    if (!derived && recodes.has(c)) continue;
    if (wanted.size && refs.size && [...refs].every((r) => wanted.has(r))) candidates.add(c);
  }
  const hits = t.attributes.filter((a) => a.dataset === ds && ((a.keyColumn && candidates.has(a.keyColumn)) || (a.nameColumn && candidates.has(a.nameColumn))));
  if (hits.length) {
    // An attribute that displays this column (its name column) first; then a level; then the shortest name.
    hits.sort((a, b) => Number(!(a.nameColumn && candidates.has(a.nameColumn))) - Number(!(b.nameColumn && candidates.has(b.nameColumn)))
      || Number(!a.isLevel) - Number(!b.isLevel) || a.name.length - b.name.length);
    const a = hits[0];
    const target: TargetField = a.isLevel && a.hierarchy && (opts.levelBinding ?? "hierarchy") === "hierarchy"
      ? { entity: a.dimension, kind: "level", hierarchy: a.hierarchy, property: a.name }
      : { entity: a.dimension, kind: "column", property: a.name };
    return { source: f, target, status: "rebound",
      reason: `attribute ${a.name} on ${ds}${derived ? " (from the calculated column's source columns)" : ""}`, warnings: [] };
  }
  const col = [...candidates][0];
  return {
    source: f, status: "unresolved",
    reason: col ? `column ${ds}.${col} exists but is not exposed as an attribute`
      : derived ? `calculated column; no attribute on ${ds} reads only ${[...wanted].join(", ") || "its columns"}`
      : `no attribute on ${ds} for ${ssas?.source ?? f.property}`,
    warnings: [],
  };
}

// ── Layout decoding: nested JSON strings become objects, and back ────────────

const EMBEDDED = "__embeddedJson";

function decodeTree(v: any): any {
  if (typeof v === "string") {
    const s = v.trim();
    if ((s.startsWith("{") && s.endsWith("}")) || (s.startsWith("[") && s.endsWith("]"))) {
      try { return { [EMBEDDED]: decodeTree(JSON.parse(s)) }; } catch { return v; }
    }
    return v;
  }
  if (Array.isArray(v)) return v.map(decodeTree);
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, decodeTree(x)]));
  return v;
}

function encodeTree(v: any): any {
  if (Array.isArray(v)) return v.map(encodeTree);
  if (v && typeof v === "object") {
    if (EMBEDDED in v && Object.keys(v).length === 1) return JSON.stringify(encodeTree(v[EMBEDDED]));
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, encodeTree(x)]));
  }
  return v;
}

export function decodeText(buf: Uint8Array): { text: string; utf16: boolean } {
  const b = Buffer.from(buf);
  if (b.length >= 2 && b[0] === 0xff && b[1] === 0xfe) return { text: b.subarray(2).toString("utf16le"), utf16: true };
  if (b.length >= 2 && b[1] === 0x00) return { text: b.toString("utf16le"), utf16: true };
  return { text: b.toString("utf8").replace(/^﻿/, ""), utf16: false };
}

// ── Field references ────────────────────────────────────────────────────────

const FIELD_KINDS: Record<string, FieldKind> = { Column: "column", Measure: "measure", Hierarchy: "hierarchy", HierarchyLevel: "level" };

/** `aggregated`: the visual aggregates the field itself (Sum of a column) instead of using a measure. */
export type FieldRef = SourceField & { page: string; visual: string; aggregated?: boolean };

/** Entity a field node names, directly or through its query's alias. */
function entityOf(expr: any, aliases: Map<string, string>): { entity?: string; alias?: string } {
  const ref = expr?.SourceRef ?? expr?.Hierarchy?.Expression?.SourceRef;
  if (!ref) return {};
  if (ref.Entity) return { entity: ref.Entity };
  if (ref.Source) return { entity: aliases.get(ref.Source), alias: ref.Source };
  return {};
}

function fieldOf(node: any, aliases: Map<string, string>): SourceField | undefined {
  for (const [k, kind] of Object.entries(FIELD_KINDS)) {
    const x = node?.[k];
    if (!x || typeof x !== "object" || Array.isArray(x)) continue;
    if (kind === "level") {
      const h = x.Expression?.Hierarchy;
      const { entity } = entityOf(h?.Expression, aliases);
      if (entity) return { entity, kind, property: `${h.Hierarchy}|${x.Level}` };
    } else {
      const { entity } = entityOf(x.Expression, aliases);
      const property = x.Property ?? x.Hierarchy;
      if (entity && property) return { entity, kind, property };
    }
  }
  return undefined;
}

function walkFields(v: any, aliases: Map<string, string>, visit: (node: any, f: SourceField, aggregated: boolean) => void, aggregated = false): void {
  if (Array.isArray(v)) { v.forEach((x) => walkFields(x, aliases, visit, aggregated)); return; }
  if (!v || typeof v !== "object") return;
  if (EMBEDDED in v) { walkFields(v[EMBEDDED], aliases, visit, aggregated); return; }
  let scope = aliases;
  if (Array.isArray(v.From)) {
    scope = new Map(aliases);
    for (const f of v.From) if (f?.Name && f?.Entity) scope.set(f.Name, f.Entity);
  }
  const f = fieldOf(v, scope);
  if (f) { visit(v, f, aggregated); return; }   // a field's own parts (a level's hierarchy) are not fields of their own
  for (const [k, x] of Object.entries(v)) walkFields(x, scope, visit, aggregated || k === "Aggregation");
}

/** The pages and visuals of a decoded layout, each with the parts that hold field references. */
function* containers(layout: any): Generator<{ page: string; visual: string; parts: any[] }> {
  yield { page: "(report)", visual: "(report)", parts: [layout.config, layout.filters] };
  for (const sec of layout.sections ?? []) {
    const page = String(sec.displayName ?? sec.name ?? "?");
    yield { page, visual: "(page)", parts: [sec.config, sec.filters] };
    for (const vc of sec.visualContainers ?? []) {
      const cfg = vc.config?.[EMBEDDED] ?? {};
      const sv = cfg.singleVisual ?? {};
      const title = sv.vcObjects?.title?.[0]?.properties?.text?.expr?.Literal?.Value;
      const label = `${sv.visualType ?? "visual"}${title ? ` ${String(title).replace(/^'|'$/g, "")}` : ""} [${cfg.name ?? "?"}]`;
      yield { page, visual: label, parts: [vc.config, vc.filters, vc.query, vc.dataTransforms] };
    }
  }
}

export function listFieldRefs(layout: any): FieldRef[] {
  const out: FieldRef[] = [];
  for (const c of containers(layout)) {
    for (const p of c.parts) walkFields(p, new Map(), (_n, f, aggregated) => out.push({ ...f, page: c.page, visual: c.visual, ...(aggregated && { aggregated }) }));
  }
  return out;
}

// ── Rewriting ───────────────────────────────────────────────────────────────

/** Field kinds that can be pointed at a new target: columns, measures and (through an override) SSAS hierarchy levels. */
const REBINDABLE = new Set(["Column", "Measure", "HierarchyLevel"]);
/** The SourceRef a field node names: a level's sits on its hierarchy. */
const sourceRefOf = (x: any, kindKey: string): Record<string, string> | undefined =>
  kindKey === "HierarchyLevel" ? x?.Expression?.Hierarchy?.Expression?.SourceRef : x?.Expression?.SourceRef;
/** The queryRef Power BI uses for a source field: "Entity.Property", or "Entity.Hierarchy.Level" for a level. */
const sourceQueryRef = (f: SourceField): string =>
  f.kind === "level" ? `${f.entity}.${f.property.replace("|", ".")}` : queryRefOf(f.entity, f.property);

/**
 * Rewrites every resolved field reference in a decoded layout, in place.
 * Returns the queryRef renames ("Old.Field" → "New.Field") it made.
 */
function rewriteFields(layout: any, resolutions: Map<string, Resolution>): Map<string, string> {
  const renames = new Map<string, string>();

  const visitScope = (v: any, aliases: Map<string, string>): void => {
    if (Array.isArray(v)) { v.forEach((x) => visitScope(x, aliases)); return; }
    if (!v || typeof v !== "object") return;
    if (EMBEDDED in v) { visitScope(v[EMBEDDED], aliases); return; }

    if (Array.isArray(v.From)) {
      // A query: its aliases are rebuilt from the target entities its fields use.
      const old = new Map<string, string>();
      for (const f of v.From) if (f?.Name && f?.Entity) old.set(f.Name, f.Entity);
      const scope = new Map([...aliases, ...old]);
      const used = new Map<string, string>();       // target entity → new alias
      const keptOld = new Set<string>();            // old aliases still referenced by unresolved fields
      const aliasFor = (entity: string): string => {
        // A dimension can share its SSAS table's name: reuse that source, since naming one entity twice would cross-join it.
        let a = used.get(entity) ?? [...old].find(([, e]) => e === entity)?.[0];
        if (a) used.set(entity, a);
        else {
          const base = (entity.match(/[A-Za-z]/)?.[0] ?? "t").toLowerCase();
          let i = 0; a = base;
          const taken = new Set([...used.values(), ...old.keys()]);
          while (taken.has(a)) a = `${base}${++i}`;
          used.set(entity, a);
        }
        return a;
      };
      const rewriteNode = (node: any): void => {
        if (Array.isArray(node)) { node.forEach(rewriteNode); return; }
        if (!node || typeof node !== "object") return;
        if (EMBEDDED in node) { rewriteNode(node[EMBEDDED]); return; }
        if (node !== v && Array.isArray(node.From)) { visitScope(node, scope); return; }   // a nested query keeps its own aliases
        const f = fieldOf(node, scope);
        if (f) {
          const r = resolutions.get(keyOf(f));
          const kindKey = Object.keys(FIELD_KINDS).find((k) => node[k] && typeof node[k] === "object")!;
          const ref = sourceRefOf(node[kindKey], kindKey);
          if (r?.target && ref && REBINDABLE.has(kindKey)) {
            retarget(node, kindKey, r.target, ref.Source !== undefined ? { Source: aliasFor(r.target.entity) } : { Entity: r.target.entity });
            renames.set(sourceQueryRef(f), targetRef(r.target));
          } else if (ref?.Source !== undefined) {
            keptOld.add(ref.Source);   // an unresolved field keeps its old alias
          }
          return;
        }
        for (const [k, x] of Object.entries(node)) if (k !== "From") rewriteNode(x);
      };
      rewriteNode(v);
      // A From entry without an Entity is a subquery (a Top N filter, for one): keep it, rewriting the query inside.
      for (const f of v.From) if (f && !f.Entity && f.Expression) visitScope(f.Expression, scope);
      v.From = [
        ...v.From.filter((f: any) => !f?.Entity || keptOld.has(f.Name) || used.get(f.Entity) === f.Name),
        ...[...used].filter(([, alias]) => !old.has(alias)).map(([entity, alias]) => ({ Name: alias, Entity: entity, Type: 0 })),
      ];
      return;
    }

    const f = fieldOf(v, aliases);
    if (f) {
      const r = resolutions.get(keyOf(f));
      const kindKey = Object.keys(FIELD_KINDS).find((k) => v[k] && typeof v[k] === "object")!;
      if (r?.target && sourceRefOf(v[kindKey], kindKey)?.Entity !== undefined && REBINDABLE.has(kindKey)) {
        retarget(v, kindKey, r.target, { Entity: r.target.entity });
        renames.set(sourceQueryRef(f), targetRef(r.target));
      }
      return;
    }
    for (const x of Object.values(v)) visitScope(x, aliases);
  };

  visitScope(layout, new Map());
  return renames;
}

/** Replace queryRef strings ("Entity.Property", "Sum(Entity.Property)") and object keys that name renamed fields. */
function rewriteQueryRefs(v: any, renames: Map<string, string>): any {
  if (!renames.size) return v;
  const swap = (s: string): string => {
    const direct = renames.get(s);
    if (direct) return direct;
    const m = /^([A-Za-z][A-Za-z0-9]*)\((.*)\)$/.exec(s);
    if (m && renames.has(m[2])) return `${m[1]}(${renames.get(m[2])})`;
    return s;
  };
  const go = (x: any): any => {
    if (typeof x === "string") return swap(x);
    if (Array.isArray(x)) return x.map(go);
    if (x && typeof x === "object") return Object.fromEntries(Object.entries(x).map(([k, y]) => [swap(k), go(y)]));
    return x;
  };
  return go(v);
}

/** Rename Table[Column] references in DAX; returns the references it could not place. */
export function rewriteDax(expr: string, target: (table: string, column: string) => TargetField | undefined): { expression: string; missing: string[] } {
  const missing: string[] = [];
  const expression = expr.replace(/(?:'([^']+)'|\b([A-Za-z_][A-Za-z0-9_]*))\[([^\]]+)\]/g, (all, quoted, bare, col) => {
    const table = quoted ?? bare;
    const t = target(table, col);
    if (!t) { missing.push(`${table}[${col}]`); return all; }
    return `'${t.entity}'[${t.property}]`;
  });
  return { expression, missing };
}

// ── Whole-file rebinding ────────────────────────────────────────────────────

export type RebindResult = {
  resolutions: Resolution[];
  refsBefore: FieldRef[];
  refsAfter: FieldRef[];
  connectionBefore: string;
  connectionAfter: string;
  /** References in the output that are neither AtScale names nor reported unresolved: should be empty. */
  validationErrors: string[];
  pages: string[];
};

export type ConnectionSettings = { server: string; catalog: string; cube: string; connectionType: string };

export async function rebindPbix(
  pbixBytes: Uint8Array, targets: AtScaleTargets, opts: RebindOptions, conn: ConnectionSettings,
  sourceColumns?: Map<string, SsasColumn>, overrides?: Map<string, TargetField>,
): Promise<{ output: Uint8Array; result: RebindResult }> {
  const zip = await JSZip.loadAsync(pbixBytes);
  const layoutFile = zip.file("Report/Layout");
  if (!layoutFile && zip.file(/^Report\/definition\/.+\.json$/).length) return rebindPbir(zip, targets, opts, conn, sourceColumns, overrides);
  if (!layoutFile) throw new Error("No Report/Layout or Report/definition in this .pbix: not a report this operation can read");
  if (zip.file("DataModel")) throw new Error("This .pbix has an embedded data model: only live-connected reports can be rebound");

  const { text, utf16 } = decodeText(await layoutFile.async("uint8array"));
  const layout = decodeTree(JSON.parse(text));
  const refsBefore = listFieldRefs(layout);

  const resolutions = new Map<string, Resolution>();
  for (const r of refsBefore) {
    const k = keyOf(r);
    if (!resolutions.has(k)) resolutions.set(k, resolveOrKeep(r, targets, opts, sourceColumns, overrides));
  }
  warnAggregated(refsBefore, resolutions);
  // Report-level measures (modelExtensions) are defined in the report on a model table. That table may not exist
  // on AtScale, so each moves to the measure entity, and its DAX column and measure references are renamed.
  for (const ext of layout.config?.[EMBEDDED]?.modelExtensions ?? []) {
    const moved: any[] = [];
    for (const ent of ext.entities ?? []) {
      for (const m of ent.measures ?? []) {
        const src: SourceField = { entity: ent.name, kind: "measure", property: m.name };
        const { expression, missing } = rewriteDax(String(m.expression ?? ""), (table, col) => {
          const r = resolutions.get(keyOf({ entity: table, kind: "column", property: col }))
            ?? resolveField({ entity: table, kind: "column", property: col }, targets, opts, sourceColumns, overrides);
          return r.target;
        });
        m.expression = expression;
        resolutions.set(keyOf(src), {
          source: src, target: { entity: opts.measureEntity, kind: "measure", property: m.name }, status: "rebound",
          reason: `report-level measure, moved to ${opts.measureEntity} with its DAX references renamed`,
          warnings: missing.length ? [`DAX still refers to ${missing.join(", ")}`] : [],
        });
        moved.push(m);
      }
    }
    if (moved.length) ext.entities = [{ name: opts.measureEntity, extends: opts.measureEntity, measures: moved }];
  }

  const renames = rewriteFields(layout, resolutions);
  const rewritten = rewriteQueryRefs(layout, renames);
  const refsAfter = listFieldRefs(rewritten);
  const encoded = JSON.stringify(encodeTree(rewritten));

  const validationErrors = unexpectedRefs(refsAfter, resolutions, targets, opts);

  zip.file("Report/Layout", utf16 ? Buffer.from(encoded, "utf16le") : Buffer.from(encoded, "utf8"), { createFolders: false });

  const { connectionBefore, connectionAfter } = await rewriteConnection(zip, conn);

  await dropSecurityBindings(zip);
  const output = await zip.generateAsync({ type: "uint8array", compression: "DEFLATE" });
  return {
    output,
    result: {
      resolutions: [...resolutions.values()], refsBefore, refsAfter, connectionBefore, connectionAfter, validationErrors,
      pages: (layout.sections ?? []).map((s: any) => String(s.displayName ?? s.name)),
    },
  };
}

/** Power BI refuses ("file is corrupted") a report whose contents no longer match its SecurityBindings; drop them. */
async function dropSecurityBindings(zip: JSZip): Promise<void> {
  if (!zip.file("SecurityBindings")) return;
  zip.remove("SecurityBindings");
  const ct = zip.file("[Content_Types].xml");
  if (ct) {
    const xml = decodeText(await ct.async("uint8array")).text.replace(/<Override PartName="\/SecurityBindings"[^>]*\/>/, "");
    zip.file("[Content_Types].xml", "\uFEFF" + xml, { createFolders: false });
  }
}

/** Point the report's connection at AtScale; with no server given, keep the connection as it is. */
async function rewriteConnection(zip: JSZip, conn: ConnectionSettings): Promise<{ connectionBefore: string; connectionAfter: string }> {
  const connFile = zip.file("Connections");
  const connRaw = connFile ? JSON.parse(decodeText(await connFile.async("uint8array")).text) : { Version: 1, Connections: [] };
  const connectionBefore = (connRaw.Connections ?? []).map((c: any) => redactConnection(String(c.ConnectionString ?? ""))).join(" | ");
  if (!conn.server) return { connectionBefore, connectionAfter: `${connectionBefore} (kept)` };
  const connectionAfter = `Data Source=${conn.server};Initial Catalog=${conn.catalog};Cube=${conn.cube}`;
  connRaw.Connections = [{ Name: "EntityDataSource", ConnectionString: connectionAfter, ConnectionType: conn.connectionType }];
  delete connRaw.RemoteArtifacts;   // the published dataset it named belongs to the old model
  zip.file("Connections", Buffer.from(JSON.stringify(connRaw), "utf8"), { createFolders: false });
  return { connectionBefore, connectionAfter: redactConnection(connectionAfter) };
}

/** A visual that aggregates a column itself has no AtScale equivalent: a dimension attribute cannot be summed. */
function warnAggregated(refs: FieldRef[], resolutions: Map<string, Resolution>): void {
  for (const k of new Set(refs.filter((r) => r.aggregated).map(keyOf))) {
    const r = resolutions.get(k);
    if (r && r.target?.kind !== "measure") r.warnings = [...r.warnings, "aggregated in a visual (implicit Sum, Count, ...): AtScale does not aggregate a dimension attribute; use a measure instead"];
  }
}

/** Validation: every reference left must be a field of the AtScale model, a field we mapped, or one reported as unresolved. */
function unexpectedRefs(refs: FieldRef[], resolutions: Map<string, Resolution>, targets: AtScaleTargets, opts: RebindOptions): string[] {
  const all = [...resolutions.values()];
  const unresolved = new Set(all.filter((r) => r.status === "unresolved").map((r) => keyOf(r.source)));
  const mapped = new Set(all.flatMap(({ target: t }) =>
    t && targets.entities.has(t.entity) ? [keyOf({ entity: t.entity, kind: t.kind, property: t.kind === "level" ? `${t.hierarchy}|${t.property}` : t.property })] : []));
  return [...new Set(refs
    .filter((r) => !isTargetField(r, targets, opts) && !mapped.has(keyOf(r)) && !unresolved.has(keyOf(r)))
    .map((r) => `${r.entity}[${r.property}] (${r.kind}) on ${r.page}`))];
}

/**
 * A field already in the AtScale model (a report partly rebound by hand) is kept; anything else is resolved.
 * Sharing an entity name proves nothing, since a dimension is often named after its SSAS table: the field itself must match.
 */
function resolveOrKeep(r: SourceField, targets: AtScaleTargets, opts: RebindOptions, sourceColumns?: Map<string, SsasColumn>, overrides?: Map<string, TargetField>): Resolution {
  const source: SourceField = { entity: r.entity, kind: r.kind, property: r.property };
  const unchanged: Resolution = { source, status: "unchanged", reason: "already an AtScale name", warnings: [] };
  const known = !overrideFor(source, overrides) && isTargetField(source, targets, opts);
  // A level attribute named as a plain column still has to move into its hierarchy.
  const flatLevel = r.kind === "column" && (opts.levelBinding ?? "hierarchy") === "hierarchy"
    && targets.attributes.some((a) => a.dimension === r.entity && a.name === r.property && a.isLevel && a.hierarchy);
  if (known && !flatLevel) return unchanged;
  const resolved = resolveField(source, targets, opts, sourceColumns, overrides);
  return known && !resolved.target ? unchanged : resolved;
}

/** The display name Power BI keeps beside a queryRef: the level's "<Hierarchy> <Level>", else the field name. */
const nativeRefOf = (t: TargetField): string => (t.kind === "level" ? `${t.hierarchy} ${t.property}` : t.property);

/**
 * The PBIR report format (Power BI's newer save format): one JSON file per page, visual and bookmark under
 * Report/definition/, plain UTF-8, no nested JSON strings. Same resolution and rewrite as the legacy layout, file by file.
 */
async function rebindPbir(
  zip: JSZip, targets: AtScaleTargets, opts: RebindOptions, conn: ConnectionSettings,
  sourceColumns?: Map<string, SsasColumn>, overrides?: Map<string, TargetField>,
): Promise<{ output: Uint8Array; result: RebindResult }> {
  const files = zip.file(/^Report\/definition\/.+\.json$/).map((f) => f.name).sort();
  const docs = new Map<string, any>();
  for (const f of files) docs.set(f, decodeTree(JSON.parse(decodeText(await zip.file(f)!.async("uint8array")).text)));
  const pageName = new Map<string, string>();
  for (const [f, d] of docs) {
    const m = /^Report\/definition\/pages\/([^/]+)\/page\.json$/.exec(f);
    if (m) pageName.set(m[1], String(d.displayName ?? m[1]));
  }
  const where = (f: string): { page: string; visual: string } => {
    const m = /^Report\/definition\/pages\/([^/]+)\/(?:visuals\/([^/]+)\/)?/.exec(f);
    if (!m) return { page: "(report)", visual: f.replace(/^Report\/definition\//, "") };
    const vt = m[2] ? docs.get(f)?.visual?.visualType ?? "visual" : "";
    return { page: pageName.get(m[1]) ?? m[1], visual: m[2] ? `${vt} [${m[2]}]` : "(page)" };
  };
  const refsOf = (): FieldRef[] => {
    const out: FieldRef[] = [];
    for (const [f, d] of docs) { const w = where(f); walkFields(d, new Map(), (_n, fld, aggregated) => out.push({ ...fld, ...w, ...(aggregated && { aggregated }) })); }
    return out;
  };
  const refsBefore = refsOf();
  const resolutions = new Map<string, Resolution>();
  for (const r of refsBefore) {
    const k = keyOf(r);
    if (resolutions.has(k)) continue;
    resolutions.set(k, resolveOrKeep(r, targets, opts, sourceColumns, overrides));
  }
  warnAggregated(refsBefore, resolutions);
  // Report-level measures live in reportExtensions.json: move them to the measure entity, rename their DAX.
  const ext = docs.get("Report/definition/reportExtensions.json");
  if (ext?.entities?.length) {
    const moved: any[] = [];
    for (const ent of ext.entities) {
      for (const m of ent.measures ?? []) {
        const src: SourceField = { entity: ent.name, kind: "measure", property: m.name };
        const { expression, missing } = rewriteDax(String(m.expression ?? ""), (table, col) =>
          (resolutions.get(keyOf({ entity: table, kind: "column", property: col })) ?? resolveField({ entity: table, kind: "column", property: col }, targets, opts, sourceColumns, overrides)).target);
        m.expression = expression;
        resolutions.set(keyOf(src), { source: src, target: { entity: opts.measureEntity, kind: "measure", property: m.name }, status: "rebound",
          reason: `report-level measure, moved to ${opts.measureEntity} with its DAX references renamed`, warnings: missing.length ? [`DAX still refers to ${missing.join(", ")}`] : [] });
        moved.push(m);
      }
    }
    ext.entities = [{ name: opts.measureEntity, measures: moved }];
  }
  const renames = new Map<string, string>();
  const native = new Map<string, string>();
  for (const r of resolutions.values()) if (r.target && r.status !== "unchanged") native.set(targetRef(r.target), nativeRefOf(r.target));
  for (const [f, d] of docs) for (const [a, b] of rewriteFields(d, resolutions)) renames.set(a, b);
  for (const [f, d] of docs) {
    const out = rewriteQueryRefs(d, renames);
    // A renamed projection shows the new field's name unless the report gave it a display name of its own.
    const fixNative = (o: any): void => {
      if (Array.isArray(o)) { o.forEach(fixNative); return; }
      if (!o || typeof o !== "object") return;
      if (typeof o.queryRef === "string" && typeof o.nativeQueryRef === "string" && native.has(o.queryRef) && !o.displayName) o.nativeQueryRef = native.get(o.queryRef);
      Object.values(o).forEach(fixNative);
    };
    fixNative(out);
    docs.set(f, out);
  }
  const refsAfter = refsOf();
  const validationErrors = unexpectedRefs(refsAfter, resolutions, targets, opts);
  // Only files whose content changed are rewritten, compact like Power BI's own; the rest keep their bytes.
  for (const [f, d] of docs) {
    const text = JSON.stringify(encodeTree(d));
    if (text !== JSON.stringify(JSON.parse(decodeText(await zip.file(f)!.async("uint8array")).text))) zip.file(f, Buffer.from(text, "utf8"), { createFolders: false });
  }
  const { connectionBefore, connectionAfter } = await rewriteConnection(zip, conn);
  await dropSecurityBindings(zip);
  const output = await zip.generateAsync({ type: "uint8array", compression: "DEFLATE" });
  const order = docs.get("Report/definition/pages/pages.json")?.pageOrder ?? [...pageName.keys()];
  return { output, result: { resolutions: [...resolutions.values()], refsBefore, refsAfter, connectionBefore, connectionAfter, validationErrors,
    pages: order.map((id: string) => pageName.get(id) ?? id) } };
}

// ── Reports ─────────────────────────────────────────────────────────────────

export function renderMappingCsv(res: RebindResult): string {
  const pagesOf = new Map<string, Set<string>>();
  for (const r of res.refsBefore) {
    const k = keyOf(r);
    pagesOf.set(k, new Set([...(pagesOf.get(k) ?? []), r.page]));
  }
  const head = ["source_entity", "kind", "source_property", "target_entity", "target_hierarchy", "target_property", "status", "reason", "warnings", "pages"];
  const rows = res.resolutions
    .slice()
    .sort((a, b) => a.status.localeCompare(b.status) || keyOf(a.source).localeCompare(keyOf(b.source)))
    .map((r) => [r.source.entity, r.source.kind, r.source.property, r.target?.entity ?? "", r.target?.hierarchy ?? "", r.target?.property ?? "", r.status, r.reason,
      r.warnings.join("; "), [...(pagesOf.get(keyOf(r.source)) ?? [])].sort().join("; ")]);
  return [head, ...rows].map((r) => r.map(csvCell).join(",")).join("\n") + "\n";
}

const md = (s: string): string => s.replace(/\|/g, "\\|");

export function renderBeforeAfterMarkdown(file: string, outFile: string, res: RebindResult): string {
  const byStatus = (s: ResolutionStatus) => res.resolutions.filter((r) => r.status === s);
  const fieldsTotal = res.resolutions.length;
  const warned = res.resolutions.filter((r) => r.warnings.length);
  const resMap = new Map(res.resolutions.map((r) => [keyOf(r.source), r]));

  // Group references per page and visual, before and after.
  type V = { page: string; visual: string; before: Set<string>; after: Set<string>; open: number };
  const vis = new Map<string, V>();
  const get = (page: string, visual: string): V => {
    const k = `${page}\u0000${visual}`;
    if (!vis.has(k)) vis.set(k, { page, visual, before: new Set(), after: new Set(), open: 0 });
    return vis.get(k)!;
  };
  for (const r of res.refsBefore) {
    const v = get(r.page, r.visual);
    v.before.add(`${r.entity}[${r.property}]`);
    if (resMap.get(keyOf(r))?.status === "unresolved") v.open++;
  }
  for (const r of res.refsAfter) get(r.page, r.visual).after.add(`${r.entity}[${r.property}]`);
  const visuals = [...vis.values()].filter((v) => v.before.size);
  const clean = visuals.filter((v) => v.open === 0).length;

  const L: string[] = [];
  L.push(`# Power BI rebinding: ${path.basename(file)}`, "");
  L.push(`Rebound copy: \`${path.basename(outFile)}\``, "");
  L.push("## Summary", "");
  L.push("| | Before | After |", "| --- | --- | --- |");
  L.push(`| Connection | \`${md(res.connectionBefore)}\` | \`${md(res.connectionAfter)}\` |`);
  L.push(`| Distinct fields | ${fieldsTotal} | ${byStatus("rebound").length + byStatus("override").length} rebound, ${byStatus("unchanged").length} already AtScale, ${byStatus("unresolved").length} unresolved |`);
  L.push(`| Field references | ${res.refsBefore.length} | ${res.refsAfter.length} |`);
  L.push(`| Visuals, slicers and filters using fields | ${visuals.length} | ${clean} fully rebound, ${visuals.length - clean} still use an unresolved field |`);
  L.push(`| Validation | | ${res.validationErrors.length === 0 ? "every reference is an AtScale name or a listed unresolved field" : `${res.validationErrors.length} unexpected references`} |`);
  L.push("");

  const un = byStatus("unresolved");
  if (un.length) {
    L.push("## Unresolved fields", "", "These keep their SSAS names, so the visuals that use them still fail. Add the field to the model, or map it in the override file and run again.", "");
    L.push("| Field | Kind | Why |", "| --- | --- | --- |");
    for (const r of un) L.push(`| \`${md(r.source.entity)}[${md(r.source.property)}]\` | ${r.source.kind} | ${md(r.reason)} |`);
    L.push("");
  }
  if (warned.length) {
    L.push("## Rebound with a warning", "", "| Field | Now | Warning |", "| --- | --- | --- |");
    for (const r of warned) L.push(`| \`${md(r.source.entity)}[${md(r.source.property)}]\` | \`${md(r.target ? targetLabel(r.target) : "")}\` | ${md(r.warnings.join("; "))} |`);
    L.push("");
  }
  L.push("## Field mapping", "", "| Before | After | How |", "| --- | --- | --- |");
  for (const r of res.resolutions.filter((x) => x.target).sort((a, b) => keyOf(a.source).localeCompare(keyOf(b.source)))) {
    L.push(`| \`${md(r.source.entity)}[${md(r.source.property)}]\` | \`${md(targetLabel(r.target!))}\` | ${md(r.reason)} |`);
  }
  L.push("");
  if (res.validationErrors.length) {
    L.push("## Validation errors", "", ...res.validationErrors.map((e) => `- ${md(e)}`), "");
  }
  L.push("## Before and after, page by page", "");
  for (const page of [...new Set(visuals.map((v) => v.page))]) {
    L.push(`### ${md(page)}`, "", "| Visual | Before | After | Status |", "| --- | --- | --- | --- |");
    for (const v of visuals.filter((x) => x.page === page)) {
      L.push(`| ${md(v.visual)} | ${md([...v.before].join(", "))} | ${md([...v.after].join(", "))} | ${v.open ? `${v.open} unresolved` : "rebound"} |`);
    }
    L.push("");
  }
  return L.join("\n");
}
