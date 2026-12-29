/**
 * RebindReportsToAtScale
 *
 * Rebinds a whole set of existing SSAS reports to one AtScale model in one run: Power BI (.pbix),
 * Excel (.xlsx / .xlsm) and Tableau (.twb / .twbx), from a folder, a file or a comma-separated list.
 * Each report goes through its own operation's logic (rebind-powerbi-to-atscale,
 * rebind-excel-to-atscale, rebind-tableau-to-atscale), which share one field resolver. Workbooks
 * with no SSAS connection are skipped; a report that fails is reported and the run carries on.
 *
 * Writes into --output-dir (default: an "atscale" folder beside the first input):
 *   <report>/<name> (AtScale).<ext>, field mapping CSV, rebinding report   per report
 *   REBIND_SUMMARY.md       every report: fields rebound / already AtScale / unresolved / with warning
 *   override-template.csv   every unresolved field once, used-in list, blank targets: fill in, rerun
 *                           with --override-file (the same file works for all three report types)
 *   rebind-summary.json     the same, machine-readable
 *
 * Usage:
 *   atscale-utils rebind-reports-to-atscale --reports ./reports --sml-dir ./sml \
 *     --source-model-file ./ssas-exports --xmla-server https://atscale.example.com/engine/xmla
 */
import fs from "fs";
import path from "path";
import { Operation } from "../Operation.js";
import { ParameterSet, StringParameter } from "../../Parameters.js";
import type { ServiceRegistry } from "../../services/registry.js";
import type { Logger } from "../../logging.js";
import { commonRebindParameters, mdxNameSourceParameter, smlDirParameter, type CommonRebindParams } from "../rebind-excel-to-atscale/rebind-parameters.js";
import { loadRebindContext, rebindMdxReportFile, reportOutputs, summarizeMappingCsv, type ReportSummary } from "../rebind-excel-to-atscale/rebind-context.js";
import { rebindPbix, redactConnection, renderBeforeAfterMarkdown, renderMappingCsv } from "../rebind-powerbi-to-atscale/pbix-rebinder.js";

const REPORT_EXT = /\.(pbix|xlsx|xlsm|twb|twbx)$/i;

class RebindReportsToAtScaleParamsSet extends ParameterSet {
  parameters = [
    new (class extends StringParameter {
      name = "reports"; description = "Reports to rebind: a folder (its .pbix, .xlsx, .xlsm, .twb and .twbx files), a file, or a comma-separated list"; required = true;
    })(),
    smlDirParameter(),
    ...commonRebindParameters(),
    new (class extends StringParameter {
      name = "powerbi-name-source"; description = "SML name Power BI shows for dimensions, attributes and measures: label (default) or unique_name"; required = false;
    })(),
    mdxNameSourceParameter("mdx-name-source"),
    new (class extends StringParameter {
      name = "output-dir"; description = "Folder for the rebound reports and the summary (default: 'atscale' beside the first input)"; required = false;
    })(),
  ];
}

type Params = CommonRebindParams & {
  reports: string;
  "powerbi-name-source"?: string;
  "mdx-name-source"?: string;
  "output-dir"?: string;
};
export type RebindReportsToAtScaleParams = Params;

/** The report files named by --reports, sorted; "~$" lock files and earlier "(AtScale)" outputs are left out. */
export function reportFiles(value: string): string[] {
  const out: string[] = [];
  for (const part of value.split(",").map((s) => s.trim()).filter(Boolean)) {
    const p = path.resolve(part);
    if (!fs.existsSync(p)) throw new Error(`not found: ${part}`);
    if (fs.statSync(p).isDirectory()) {
      out.push(...fs.readdirSync(p).filter((n) => REPORT_EXT.test(n) && !n.startsWith("~$") && !n.includes("(AtScale)")).sort().map((n) => path.join(p, n)));
    } else out.push(p);
  }
  return out;
}

const md = (s: string): string => s.replace(/\|/g, "\\|");
const csvCell = (v: string): string => (/[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

export function renderRebindSummary(rows: ReportSummary[], conn: { server?: string; catalog?: string; cube?: string }): { markdown: string; overrideCsv: string } {
  const tot = (k: "fields" | "rebound" | "override" | "unchanged" | "unresolved" | "withWarning") => rows.reduce((a, r) => a + r[k], 0);
  const unresolved = new Map<string, { entity: string; kind: string; property: string; reason: string; reports: Set<string> }>();
  for (const r of rows) for (const u of r.unresolvedFields) {
    const k = `${u.entity}|${u.kind}|${u.property}`;
    const e = unresolved.get(k) ?? { ...u, reports: new Set<string>() };
    e.reports.add(r.file); unresolved.set(k, e);
  }
  const sorted = [...unresolved.values()].sort((a, b) => b.reports.size - a.reports.size || `${a.entity}${a.property}`.localeCompare(`${b.entity}${b.property}`));
  const L = ["# Report rebinding summary", "",
    `Connection: XMLA server ${redactConnection(conn.server ?? "(kept)")}, catalog ${conn.catalog ?? "(kept)"}, cube ${conn.cube ?? "(kept)"}.`, "",
    "| Report | Type | Result | Fields | Rebound | By override | Already AtScale | Unresolved | With warning |",
    "| --- | --- | --- | --- | --- | --- | --- | --- | --- |",
    ...rows.map((r) => `| ${md(r.file)} | ${r.kind} | ${r.result} | ${r.fields} | ${r.rebound} | ${r.override} | ${r.unchanged} | ${r.unresolved} | ${r.withWarning} |`),
    `| **Total** | | | ${tot("fields")} | ${tot("rebound")} | ${tot("override")} | ${tot("unchanged")} | ${tot("unresolved")} | ${tot("withWarning")} |`, ""];
  for (const r of rows) {
    if (r.reason) L.push(`- ${md(r.file)}: ${r.result}, ${md(r.reason)}`);
    for (const p of r.problems) L.push(`- ${md(r.file)}: ${md(p)}`);
  }
  if (sorted.length) {
    L.push("", `## Unresolved fields (${sorted.length} distinct)`, "",
      "Fill in target_entity / target_hierarchy / target_property in `override-template.csv`, or add the field to the model, then run again with `--override-file`.", "",
      "| Field | Kind | Reports | Why |", "| --- | --- | --- | --- |",
      ...sorted.map((u) => `| \`${md(u.entity)}[${md(u.property)}]\` | ${u.kind} | ${u.reports.size} | ${md(u.reason)} |`));
  }
  L.push("", "## Not checked", "", "- No rebound report has been opened in Power BI, Excel or Tableau, and no query ran against AtScale.", "");
  const csv = ["source_entity,kind,source_property,target_entity,target_hierarchy,target_property,reason,used_in",
    ...sorted.map((u) => [u.entity, u.kind, u.property, "", "", "", u.reason, [...u.reports].sort().join("; ")].map(csvCell).join(","))].join("\n") + "\n";
  return { markdown: L.join("\n"), overrideCsv: csv };
}

export class RebindReportsToAtScaleOperation extends Operation<Params> {
  name = "rebind-reports-to-atscale";
  description = "Rebind a folder of existing SSAS reports (Power BI, Excel, Tableau) to an AtScale model in one run, with a summary and one override template for every unresolved field";
  parameters = new RebindReportsToAtScaleParamsSet();

  constructor(services: ServiceRegistry, logger: Logger) {
    super(services, logger);
  }

  async run(params: Params): Promise<void> {
    const files = reportFiles(params.reports);
    if (!files.length) throw new Error(`no .pbix / .xlsx / .xlsm / .twb / .twbx reports in ${params.reports}`);
    const first = path.resolve(params.reports.split(",")[0].trim());
    const outDir = path.resolve(params["output-dir"] ?? path.join(fs.statSync(first).isDirectory() ? first : path.dirname(first), "atscale"));
    const common = { smlDir: params["sml-dir"], modelName: params["model-name"], sourceModelFile: params["source-model-file"], overrideFile: params["override-file"], catalog: params.catalog };
    const pbiCtx = loadRebindContext({ ...common, nameSource: params["powerbi-name-source"], defaultNameSource: "label" });
    const mdxCtx = loadRebindContext({ ...common, nameSource: params["mdx-name-source"], defaultNameSource: "unique_name" });
    const pointing = Boolean(params["xmla-server"]);
    const conn = {
      server: params["xmla-server"],
      catalog: pointing || params.catalog ? pbiCtx.catalog : undefined,
      cube: pointing || params.cube ? (params.cube ?? pbiCtx.model) : undefined,
    };
    this.logger.log(`[RebindReportsToAtScale] ${files.length} report(s) → model ${pbiCtx.model ?? "?"}; output in ${outDir}`);

    const rows: ReportSummary[] = [];
    for (const file of files) {
      const ext = path.extname(file).toLowerCase();
      const name = path.basename(file);
      const outs = reportOutputs(file, undefined, undefined, undefined, path.join(outDir, path.basename(file, path.extname(file))));
      const kind = ext === ".pbix" ? "powerbi" : ext === ".twb" || ext === ".twbx" ? "tableau" : "excel";
      try {
        if (kind === "powerbi") {
          const { output, result } = await rebindPbix(fs.readFileSync(file), pbiCtx.targets, pbiCtx.opts, {
            server: conn.server ?? "", catalog: conn.catalog ?? pbiCtx.catalog ?? "", cube: conn.cube ?? pbiCtx.model ?? "", connectionType: "analysisServicesDatabaseLive",
          }, pbiCtx.sourceColumns, pbiCtx.overrides);
          fs.mkdirSync(path.dirname(outs.output), { recursive: true });
          fs.writeFileSync(outs.output, output);
          const csv = renderMappingCsv(result);
          fs.writeFileSync(outs.mapping, csv, "utf8");
          fs.writeFileSync(outs.report, renderBeforeAfterMarkdown(file, outs.output, result), "utf8");
          rows.push({ file: name, kind, result: "rebound", outputs: outs, ...summarizeMappingCsv(csv), problems: result.validationErrors.map((e) => `unexpected reference after rebinding: ${e}`) });
        } else {
          rows.push(await rebindMdxReportFile(file, mdxCtx, conn, outs));
        }
      } catch (e) {
        const reason = e instanceof Error ? e.message : String(e);
        const skip = /embedded data model|not a report this operation can read/i.test(reason);
        rows.push({ file: name, kind, result: skip ? "skipped" : "failed", fields: 0, rebound: 0, override: 0, unchanged: 0, unresolved: 0, withWarning: 0, unresolvedFields: [], problems: [], reason });
      }
      const r = rows.at(-1)!;
      this.logger.log(`  ${r.result.padEnd(8)} ${name}${r.result === "rebound" ? `: ${r.fields} field(s), ${r.rebound + r.override} rebound, ${r.unchanged} already AtScale, ${r.unresolved} unresolved` : r.reason ? `: ${r.reason}` : ""}`);
    }

    const { markdown, overrideCsv } = renderRebindSummary(rows, conn);
    fs.mkdirSync(outDir, { recursive: true });
    fs.writeFileSync(path.join(outDir, "REBIND_SUMMARY.md"), markdown, "utf8");
    fs.writeFileSync(path.join(outDir, "override-template.csv"), overrideCsv, "utf8");
    fs.writeFileSync(path.join(outDir, "rebind-summary.json"), JSON.stringify(rows.map(({ outputs, ...r }) => ({ ...r, outputs: outputs && Object.fromEntries(Object.entries(outputs).map(([k, v]) => [k, path.relative(outDir, v)])) })), null, 1), "utf8");
    const sum = (k: "fields" | "rebound" | "override" | "unresolved") => rows.reduce((a, r) => a + r[k], 0);
    this.logger.log(`[RebindReportsToAtScale] ${rows.filter((r) => r.result === "rebound").length} rebound, ${rows.filter((r) => r.result === "skipped").length} skipped, ${rows.filter((r) => r.result === "failed").length} failed; ${sum("fields")} field(s): ${sum("rebound") + sum("override")} rebound, ${sum("unresolved")} unresolved`);
    this.logger.log(`  → ${path.join(outDir, "REBIND_SUMMARY.md")}`);
    this.logger.log(`  → ${path.join(outDir, "override-template.csv")}`);
  }
}
