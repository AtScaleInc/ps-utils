/**
 * RebindTableauToAtScale
 *
 * Moves a Tableau workbook whose data sources connect to SSAS (class msolap) onto an AtScale model:
 * it renames every MDX unique name in the data sources, shelves and filters from the SSAS table and
 * column to the AtScale dimension, hierarchy, level or measure that holds the same data, and points
 * the connection's server, database and cube at AtScale. .twb and packaged .twbx are both read;
 * the input file is never changed.
 *
 * Same resolver as rebind-powerbi-to-atscale and rebind-excel-to-atscale. Writes, beside the input:
 *   <name> (AtScale).twb[x]         the rebound workbook
 *   <name> - field mapping.csv      every field: before, after, status, reason (editable)
 *   <name> - rebinding report.md    summary, unresolved names, warnings
 *
 * Usage:
 *   atscale-utils rebind-tableau-to-atscale --tableau-file "Sales.twbx" --sml-dir ./sml \
 *     --xmla-server https://atscale.example.com/engine/xmla
 */
import { Operation } from "../Operation.js";
import { ParameterSet, StringParameter } from "../../Parameters.js";
import type { ServiceRegistry } from "../../services/registry.js";
import type { Logger } from "../../logging.js";
import { commonRebindParameters, mdxNameSourceParameter, smlDirParameter, type CommonRebindParams } from "../rebind-excel-to-atscale/rebind-parameters.js";
import { runMdxRebind } from "../rebind-excel-to-atscale/RebindExcelToAtScaleOperation.js";

class RebindTableauToAtScaleParamsSet extends ParameterSet {
  parameters = [
    new (class extends StringParameter {
      name = "tableau-file"; description = "Tableau workbook (.twb / .twbx) with SSAS (msolap) data sources to rebind; it is not changed"; required = true;
    })(),
    smlDirParameter(),
    ...commonRebindParameters(),
    mdxNameSourceParameter(),
    new (class extends StringParameter { name = "output-file"; description = "Rebound workbook to write (default: '<name> (AtScale).twb[x]' beside the input)"; required = false; })(),
    new (class extends StringParameter { name = "mapping-output-file"; description = "Field mapping CSV to write (default: '<name> - field mapping.csv' beside the output)"; required = false; })(),
    new (class extends StringParameter { name = "report-output-file"; description = "Markdown report to write (default: '<name> - rebinding report.md' beside the output)"; required = false; })(),
  ];
}

type Params = CommonRebindParams & {
  "tableau-file": string;
  "name-source"?: string;
  "output-file"?: string;
  "mapping-output-file"?: string;
  "report-output-file"?: string;
};
export type RebindTableauToAtScaleParams = Params;

export class RebindTableauToAtScaleOperation extends Operation<Params> {
  name = "rebind-tableau-to-atscale";
  description = "Rebind a Tableau workbook from SSAS (msolap) to an AtScale model: data sources, shelves, filters and the connection, with a field mapping and a report";
  parameters = new RebindTableauToAtScaleParamsSet();

  constructor(services: ServiceRegistry, logger: Logger) {
    super(services, logger);
  }

  async run(params: Params): Promise<void> {
    await runMdxRebind(this.logger, "RebindTableauToAtScale", params["tableau-file"], params);
  }
}
