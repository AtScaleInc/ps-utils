/** Parameters shared by rebind-excel-to-atscale, rebind-tableau-to-atscale and rebind-reports-to-atscale. */
import { StringParameter } from "../../Parameters.js";

const p = (name: string, description: string, required = false) =>
  new (class extends StringParameter { name = name; description = description; required = required; })();

export const smlDirParameter = () => p("sml-dir", "SML repository of the AtScale model the reports should use", true);

export const commonRebindParameters = () => [
  p("xmla-server", "AtScale XMLA endpoint to point the reports at, e.g. https://<host>/engine/xmla; omit to keep each report's connection"),
  p("model-name", "unique_name of the AtScale model; needed only when --sml-dir holds several"),
  p("catalog", "Catalog (Initial Catalog / Tableau database) for the connection (default: the catalog's unique_name in --sml-dir)"),
  p("cube", "Cube for the connection (default: the model's unique_name)"),
  p("source-model-file", "SSAS Tabular model definition(s) the reports were built on (.bim, or a TMSL create / createOrReplace export): a file, a comma-separated list or a folder; maps display columns and hierarchy levels to source columns"),
  p("override-file", "Mapping CSV with target_entity / target_hierarchy / target_property filled in for fields to map by hand (a field mapping CSV or override-template.csv this operation writes)"),
];

export type CommonRebindParams = {
  "sml-dir": string;
  "xmla-server"?: string;
  "model-name"?: string;
  catalog?: string;
  cube?: string;
  "source-model-file"?: string;
  "override-file"?: string;
};

export const mdxNameSourceParameter = (name = "name-source") =>
  p(name, "SML name written into Excel / Tableau MDX unique names: unique_name (default) or label");
