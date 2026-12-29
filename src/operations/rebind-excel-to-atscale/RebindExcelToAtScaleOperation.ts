/**
 * RebindExcelToAtScale
 *
 * Moves an Excel workbook connected to SSAS (OLAP pivot tables, pivot charts, slicers, timelines,
 * CUBEVALUE / CUBEMEMBER formulas) onto an AtScale model: it renames every MDX unique name from the
 * SSAS table and column to the AtScale dimension, hierarchy, level or measure that holds the same
 * data, and points the MSOLAP connection at AtScale. The input file is never changed.
 *
 * Fields are matched exactly as rebind-powerbi-to-atscale matches them (same resolver), so a field
 * maps the same way in Power BI, Excel and Tableau. Writes, beside the input unless told otherwise:
 *   <name> (AtScale).xlsx           the rebound workbook
 *   <name> - field mapping.csv      every field: before, after, status, reason, where used (editable)
 *   <name> - rebinding report.md    summary, unresolved names, warnings
 *
 * Usage:
 *   atscale-utils rebind-excel-to-atscale --excel-file "Sales pivots.xlsx" --sml-dir ./sml \
 *     --xmla-server https://atscale.example.com/engine/xmla --source-model-file Model.bim
 */
import path from "path";
import { Operation } from "../Operation.js";
import { ParameterSet, StringParameter } from "../../Parameters.js";
import type { ServiceRegistry } from "../../services/registry.js";
import type { Logger } from "../../logging.js";
import { commonRebindParameters, mdxNameSourceParameter, smlDirParameter, type CommonRebindParams } from "./rebind-parameters.js";
import { loadRebindContext, rebindMdxReportFile, reportOutputs } from "./rebind-context.js";

class RebindExcelToAtScaleParamsSet extends ParameterSet {
  parameters = [
    new (class extends StringParameter {
      name = "excel-file"; description = "Excel workbook (.xlsx / .xlsm) connected to SSAS to rebind; it is not changed"; required = true;
    })(),
    smlDirParameter(),
    ...commonRebindParameters(),
    mdxNameSourceParameter(),
    new (class extends StringParameter { name = "output-file"; description = "Rebound workbook to write (default: '<name> (AtScale).xlsx' beside the input)"; required = false; })(),
    new (class extends StringParameter { name = "mapping-output-file"; description = "Field mapping CSV to write (default: '<name> - field mapping.csv' beside the output)"; required = false; })(),
    new (class extends StringParameter { name = "report-output-file"; description = "Markdown report to write (default: '<name> - rebinding report.md' beside the output)"; required = false; })(),
  ];
}

type Params = CommonRebindParams & {
  "excel-file": string;
  "name-source"?: string;
  "output-file"?: string;
  "mapping-output-file"?: string;
  "report-output-file"?: string;
};
export type RebindExcelToAtScaleParams = Params;

export class RebindExcelToAtScaleOperation extends Operation<Params> {
  name = "rebind-excel-to-atscale";
  description = "Rebind an Excel workbook from SSAS to an AtScale model: OLAP pivots, pivot charts, slicers, timelines, CUBE formulas and the connection, with a field mapping and a report";
  parameters = new RebindExcelToAtScaleParamsSet();

  constructor(services: ServiceRegistry, logger: Logger) {
    super(services, logger);
  }

  async run(params: Params): Promise<void> {
    await runMdxRebind(this.logger, "RebindExcelToAtScale", params["excel-file"], params);
  }
}

/** Shared by the Excel and Tableau operations. */
export async function runMdxRebind(logger: Logger, tag: string, file: string, params: Params | (CommonRebindParams & Record<string, string | undefined>)): Promise<void> {
  const input = path.resolve(file);
  const ctx = loadRebindContext({
    smlDir: params["sml-dir"], modelName: params["model-name"], nameSource: params["name-source"] as string | undefined,
    sourceModelFile: params["source-model-file"], overrideFile: params["override-file"], catalog: params.catalog, defaultNameSource: "unique_name",
  });
  const outs = reportOutputs(input, params["output-file"] as string | undefined, params["mapping-output-file"] as string | undefined, params["report-output-file"] as string | undefined);
  const conn = { server: params["xmla-server"], catalog: params["xmla-server"] || params.catalog ? ctx.catalog : params.catalog, cube: params["xmla-server"] || params.cube ? (params.cube ?? ctx.model) : undefined };
  logger.log(`[${tag}] ${path.basename(input)} → model ${ctx.model ?? "?"} (${ctx.targets.attributes.length} attributes, ${ctx.targets.measures.length} measures)`);
  const s = await rebindMdxReportFile(input, ctx, conn, outs);
  if (s.result === "skipped") { logger.log(`[${tag}] skipped: ${s.reason}`); return; }
  logger.log(`[${tag}] ${s.fields} field(s): ${s.rebound + s.override} rebound (${s.override} by override), ${s.unchanged} already AtScale, ${s.unresolved} unresolved; ${s.withWarning} with a warning`);
  for (const pr of s.problems) logger.log(`  ⚠  ${pr}`);
  logger.log(`  → ${outs.output}`);
  logger.log(`  → ${outs.mapping}`);
  logger.log(`  → ${outs.report}`);
}
