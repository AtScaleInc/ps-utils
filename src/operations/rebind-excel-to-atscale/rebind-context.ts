/**
 * What every rebind operation loads before it touches a report: the AtScale targets from the SML,
 * the SSAS source model, the override file, and the catalog / model names for the connection.
 */
import fs from "fs";
import path from "path";
import yaml from "js-yaml";
import {
  DEFAULT_REBIND_OPTIONS,
  loadAtScaleTargets,
  loadOverrides,
  loadSourceColumns,
  parseCsv,
  type AtScaleTargets,
  type RebindOptions,
  type SsasColumn,
  type TargetField,
} from "../rebind-powerbi-to-atscale/pbix-rebinder.js";
import { levelPositions, rebindExcel, rebindTableau, renderMdxMappingCsv, renderMdxReportMarkdown } from "./mdx-rebinder.js";

export type RebindContext = {
  smlDir: string;
  opts: RebindOptions;
  targets: AtScaleTargets;
  levelPos: Map<string, { index: number; first: string }>;
  sourceColumns?: Map<string, SsasColumn>;
  overrides?: Map<string, TargetField>;
  catalog?: string;
  model?: string;
};

/** unique_name of the single object of a type in an SML directory (catalog.yml for the catalog). */
export function onlySmlName(dir: string, type: "model" | "catalog"): string | undefined {
  if (type === "catalog") {
    const f = path.join(dir, "catalog.yml");
    return fs.existsSync(f) ? String((yaml.load(fs.readFileSync(f, "utf8")) as any)?.unique_name ?? "") || undefined : undefined;
  }
  const names: string[] = [];
  const walk = (d: string) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      if (e.name.startsWith(".") || e.name === "tests" || e.name === "node_modules") continue;
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (/\.ya?ml$/i.test(e.name)) {
        const doc = yaml.load(fs.readFileSync(p, "utf8")) as any;
        if (doc?.object_type === type) names.push(doc.unique_name);
      }
    }
  };
  walk(dir);
  return names.length === 1 ? names[0] : undefined;
}

export function loadRebindContext(p: {
  smlDir: string; modelName?: string; nameSource?: string; sourceModelFile?: string; overrideFile?: string; catalog?: string;
  defaultNameSource: RebindOptions["nameSource"];
}): RebindContext {
  const smlDir = path.resolve(p.smlDir);
  const nameSource = (p.nameSource ?? p.defaultNameSource) as RebindOptions["nameSource"];
  if (nameSource !== "label" && nameSource !== "unique_name") throw new Error("name source must be label or unique_name");
  const opts: RebindOptions = { ...DEFAULT_REBIND_OPTIONS, nameSource, levelBinding: "hierarchy" };
  return {
    smlDir, opts,
    targets: loadAtScaleTargets(smlDir, p.modelName, opts),
    levelPos: levelPositions(smlDir, opts),
    sourceColumns: p.sourceModelFile ? loadSourceColumns(p.sourceModelFile) : undefined,
    overrides: p.overrideFile ? loadOverrides(path.resolve(p.overrideFile)) : undefined,
    catalog: p.catalog ?? onlySmlName(smlDir, "catalog"),
    model: p.modelName ?? onlySmlName(smlDir, "model"),
  };
}

export type ReportOutputs = { output: string; mapping: string; report: string };

/** Default output names, beside the input: '<name> (AtScale).<ext>', '<name> - field mapping.csv', '<name> - rebinding report.md'. */
export function reportOutputs(input: string, outputFile?: string, mappingFile?: string, reportFile?: string, outDir?: string): ReportOutputs {
  const ext = path.extname(input);
  const base = path.basename(input, ext);
  const output = path.resolve(outputFile ?? path.join(outDir ?? path.dirname(input), `${base} (AtScale)${ext}`));
  if (output === path.resolve(input)) throw new Error("the output file must differ from the input: the input is never overwritten");
  const dir = path.dirname(output);
  return {
    output,
    mapping: path.resolve(mappingFile ?? path.join(dir, `${base} - field mapping.csv`)),
    report: path.resolve(reportFile ?? path.join(dir, `${base} - rebinding report.md`)),
  };
}

export type ReportSummary = {
  file: string; kind: "powerbi" | "excel" | "tableau"; result: "rebound" | "skipped" | "failed";
  fields: number; rebound: number; override: number; unchanged: number; unresolved: number; withWarning: number;
  unresolvedFields: { entity: string; kind: string; property: string; reason: string }[];
  problems: string[]; outputs?: ReportOutputs; reason?: string;
};

function write(file: string, data: string | Uint8Array): void {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, data);
}

/** Rebind one Excel or Tableau file and write its three outputs. */
export async function rebindMdxReportFile(
  input: string, ctx: RebindContext, conn: { server?: string; catalog?: string; cube?: string }, outs: ReportOutputs,
): Promise<ReportSummary> {
  const ext = path.extname(input).toLowerCase();
  const kind = ext === ".xlsx" || ext === ".xlsm" ? "excel" : ext === ".twb" || ext === ".twbx" ? "tableau" : undefined;
  if (!kind) throw new Error(`${path.basename(input)}: not an Excel (.xlsx/.xlsm) or Tableau (.twb/.twbx) workbook`);
  const bytes = fs.readFileSync(input);
  const { output, result } = kind === "excel"
    ? await rebindExcel(bytes, ctx.targets, ctx.opts, conn, ctx.sourceColumns, ctx.overrides, ctx.levelPos)
    : await rebindTableau(bytes, ext === ".twbx", ctx.targets, ctx.opts, conn, ctx.sourceColumns, ctx.overrides, ctx.levelPos);
  const base: ReportSummary = { file: path.basename(input), kind, result: "skipped", fields: 0, rebound: 0, override: 0, unchanged: 0, unresolved: 0, withWarning: 0, unresolvedFields: [], problems: [] };
  if (!result.olap) return { ...base, reason: "no SSAS (MSOLAP) connection: not a live SSAS workbook" };
  write(outs.output, output);
  const csv = renderMdxMappingCsv(result);
  write(outs.mapping, csv);
  write(outs.report, renderMdxReportMarkdown(path.basename(input), path.basename(outs.output), result, conn, ctx.opts.nameSource));
  return { ...base, result: "rebound", outputs: outs, ...summarizeMappingCsv(csv), problems: [...result.invalidXml.map((e) => `invalid XML: ${e}`), ...result.leftover.map((n) => `still in the output: ${n}`), ...result.conflicts] };
}

/** Counts from a mapping CSV (Power BI's or the MDX one: same leading columns). */
export function summarizeMappingCsv(csv: string): Pick<ReportSummary, "fields" | "rebound" | "override" | "unchanged" | "unresolved" | "withWarning" | "unresolvedFields"> {
  const rows = parseCsv(csv);
  const n = (s: string) => rows.filter((r) => r.status === s).length;
  return {
    fields: rows.length, rebound: n("rebound"), override: n("override"), unchanged: n("unchanged"), unresolved: n("unresolved"),
    withWarning: rows.filter((r) => r.warnings).length,
    unresolvedFields: rows.filter((r) => r.status === "unresolved").map((r) => ({ entity: r.source_entity, kind: r.kind, property: r.source_property, reason: r.reason })),
  };
}
