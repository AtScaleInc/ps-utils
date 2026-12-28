/**
 * RebindPowerBIToAtScale
 *
 * Moves a live-connected Power BI report (.pbix) from an SSAS Tabular model to an AtScale model: it
 * points the connection at AtScale and renames every field reference (visuals, slicers, page and
 * report filters) from its SSAS table and column to the AtScale dimension attribute or measure that
 * holds the same data. The input file is never changed.
 *
 * Fields are matched through the SML model: an SSAS column is found by its table's dataset and its
 * source column (read from the SSAS model definition when --source-model-file is given, so a display
 * name such as "Order Status" finds ORDERSTATUS), then the attribute built on that column;
 * a measure by name. Anything it can't place is reported, left unchanged, and can be mapped by hand
 * in the mapping CSV, which is fed back with --override-file.
 *
 * Writes, beside the input unless told otherwise:
 *   <name> (AtScale).pbix                the rebound report
 *   <name> - field mapping.csv           every field: before, after, status, reason, pages (editable)
 *   <name> - rebinding report.md         before vs after: summary, unresolved fields, page by page
 *
 * Usage:
 *   atscale-utils rebind-powerbi-to-atscale --pbix-file "Sales Overview.pbix" --sml-dir ./sml \
 *     --xmla-server https://atscale.example.com/engine/xmla --source-model-file Sales.bim
 */
import fs from "fs";
import path from "path";
import yaml from "js-yaml";
import { Operation } from "../Operation.js";
import { ParameterSet, StringParameter } from "../../Parameters.js";
import type { ServiceRegistry } from "../../services/registry.js";
import type { Logger } from "../../logging.js";
import {
  DEFAULT_REBIND_OPTIONS,
  loadAtScaleTargets,
  loadOverrides,
  loadSourceColumns,
  rebindPbix,
  renderBeforeAfterMarkdown,
  renderMappingCsv,
  type RebindOptions,
} from "./pbix-rebinder.js";

class RebindPowerBIToAtScaleParamsSet extends ParameterSet {
  parameters = [
    new (class extends StringParameter {
      name        = "pbix-file";
      description = "Live-connected Power BI report (.pbix) to rebind; it is not changed";
      required    = true;
    })(),
    new (class extends StringParameter {
      name        = "sml-dir";
      description = "SML repository of the AtScale model the report should use";
      required    = true;
    })(),
    new (class extends StringParameter {
      name        = "xmla-server";
      description = "AtScale XMLA endpoint written as the report's Data Source, e.g. https://<host>/engine/xmla; omit to keep the report's connection";
      required    = false;
    })(),
    new (class extends StringParameter {
      name        = "model-name";
      description = "unique_name of the AtScale model; needed only when --sml-dir holds several";
      required    = false;
    })(),
    new (class extends StringParameter {
      name        = "catalog";
      description = "Initial Catalog for the connection (default: the catalog's unique_name in --sml-dir)";
      required    = false;
    })(),
    new (class extends StringParameter {
      name        = "cube";
      description = "Cube for the connection (default: the model's unique_name)";
      required    = false;
    })(),
    new (class extends StringParameter {
      name         = "powerbi-connection-type";
      description  = "Power BI connection type: analysisServicesDatabaseLive (XMLA, default) or atScaleDatabaseLive";
      required     = false;
      defaultValue = "analysisServicesDatabaseLive";
    })(),
    new (class extends StringParameter {
      name        = "source-model-file";
      description = "SSAS Tabular model definition(s) the report was built on (.bim, or a TMSL create / createOrReplace export): a file, a comma-separated list or a folder; maps display columns and hierarchy levels to source columns";
      required    = false;
    })(),
    new (class extends StringParameter {
      name        = "override-file";
      description = "Mapping CSV with target_entity and target_property filled in for fields to map by hand (the mapping CSV this operation writes)";
      required    = false;
    })(),
    new (class extends StringParameter {
      name         = "measure-entity";
      description  = "Entity that holds every AtScale measure in Power BI";
      required     = false;
      defaultValue = DEFAULT_REBIND_OPTIONS.measureEntity;
    })(),
    new (class extends StringParameter {
      name         = "name-source";
      description  = "SML name Power BI shows for dimensions, attributes and measures: label or unique_name";
      required     = false;
      defaultValue = DEFAULT_REBIND_OPTIONS.nameSource;
    })(),
    new (class extends StringParameter {
      name         = "level-binding";
      description  = "How Power BI shows a dimension's level attributes: hierarchy (inside their hierarchy, AtScale's default) or column";
      required     = false;
      defaultValue = "hierarchy";
    })(),
    new (class extends StringParameter {
      name        = "output-file";
      description = "Rebound .pbix to write (default: '<name> (AtScale).pbix' beside the input)";
      required    = false;
    })(),
    new (class extends StringParameter {
      name        = "mapping-output-file";
      description = "Field mapping CSV to write (default: '<name> - field mapping.csv' beside the output)";
      required    = false;
    })(),
    new (class extends StringParameter {
      name        = "report-output-file";
      description = "Before-vs-after Markdown report to write (default: '<name> - rebinding report.md' beside the output)";
      required    = false;
    })(),
  ];
}

type Params = {
  "pbix-file":            string;
  "sml-dir":              string;
  "xmla-server"?:         string;
  "model-name"?:          string;
  catalog?:               string;
  cube?:                  string;
  "powerbi-connection-type"?: string;
  "source-model-file"?:   string;
  "override-file"?:       string;
  "measure-entity"?:      string;
  "name-source"?:         string;
  "level-binding"?:       string;
  "output-file"?:         string;
  "mapping-output-file"?: string;
  "report-output-file"?:  string;
};
export type RebindPowerBIToAtScaleParams = Params;

export class RebindPowerBIToAtScaleOperation extends Operation<Params> {
  name        = "rebind-powerbi-to-atscale";
  description = "Rebind a live-connected Power BI report from SSAS Tabular names to an AtScale model: connection, visuals, slicers and filters, with a before-vs-after report";
  parameters  = new RebindPowerBIToAtScaleParamsSet();

  constructor(services: ServiceRegistry, logger: Logger) {
    super(services, logger);
  }

  async run(params: Params): Promise<void> {
    const input = path.resolve(params["pbix-file"]);
    const smlDir = path.resolve(params["sml-dir"]);
    const nameSource = (params["name-source"] ?? DEFAULT_REBIND_OPTIONS.nameSource) as RebindOptions["nameSource"];
    if (nameSource !== "label" && nameSource !== "unique_name") throw new Error("--name-source must be label or unique_name");
    const levelBinding = (params["level-binding"] ?? "hierarchy") as RebindOptions["levelBinding"];
    if (levelBinding !== "hierarchy" && levelBinding !== "column") throw new Error("--level-binding must be hierarchy or column");
    const opts: RebindOptions = { measureEntity: params["measure-entity"] ?? DEFAULT_REBIND_OPTIONS.measureEntity, nameSource, levelBinding };

    const targets = loadAtScaleTargets(smlDir, params["model-name"], opts);
    const modelName = params["model-name"] ?? this.onlyName(smlDir, "model");
    const catalog = params.catalog ?? this.onlyName(smlDir, "catalog");
    const sourceColumns = params["source-model-file"] ? loadSourceColumns(params["source-model-file"]) : undefined;
    const overrides = params["override-file"] ? loadOverrides(path.resolve(params["override-file"])) : undefined;

    const base = path.basename(input).replace(/\.pbix$/i, "");
    const output = path.resolve(params["output-file"] ?? path.join(path.dirname(input), `${base} (AtScale).pbix`));
    if (output === input) throw new Error("--output-file must differ from --pbix-file: the input is never overwritten");
    const outDir = path.dirname(output);
    const mappingFile = path.resolve(params["mapping-output-file"] ?? path.join(outDir, `${base} - field mapping.csv`));
    const reportFile = path.resolve(params["report-output-file"] ?? path.join(outDir, `${base} - rebinding report.md`));

    this.logger.log(`[RebindPowerBIToAtScale] ${path.basename(input)} → model ${modelName ?? "?"} (${targets.attributes.length} attributes, ${targets.measures.length} measures)`);
    const { output: bytes, result } = await rebindPbix(fs.readFileSync(input), targets, opts, {
      server: params["xmla-server"] ?? "", catalog: catalog ?? "", cube: params.cube ?? modelName ?? "",
      connectionType: params["powerbi-connection-type"] ?? "analysisServicesDatabaseLive",
    }, sourceColumns, overrides);

    fs.mkdirSync(outDir, { recursive: true });
    fs.writeFileSync(output, bytes);
    fs.mkdirSync(path.dirname(mappingFile), { recursive: true });
    fs.writeFileSync(mappingFile, renderMappingCsv(result), "utf8");
    fs.mkdirSync(path.dirname(reportFile), { recursive: true });
    fs.writeFileSync(reportFile, renderBeforeAfterMarkdown(input, output, result), "utf8");

    const n = (s: string) => result.resolutions.filter((r) => r.status === s).length;
    this.logger.log(`[RebindPowerBIToAtScale] ${result.resolutions.length} field(s): ${n("rebound") + n("override")} rebound (${n("override")} by override), ${n("unchanged")} already AtScale, ${n("unresolved")} unresolved; ${result.resolutions.filter((r) => r.warnings.length).length} with a warning`);
    for (const e of result.validationErrors) this.logger.log(`  ⚠  unexpected reference after rebinding: ${e}`);
    this.logger.log(`  → ${output}`);
    this.logger.log(`  → ${mappingFile}`);
    this.logger.log(`  → ${reportFile}`);
  }

  /** unique_name of the single object of a type in an SML directory (catalog.yml for the catalog). */
  private onlyName(dir: string, type: "model" | "catalog"): string | undefined {
    if (type === "catalog") {
      const f = path.join(dir, "catalog.yml");
      return fs.existsSync(f) ? String((yaml.load(fs.readFileSync(f, "utf8")) as any)?.unique_name ?? "") || undefined : undefined;
    }
    const names: string[] = [];
    const walk = (d: string) => {
      for (const e of fs.readdirSync(d, { withFileTypes: true })) {
        if (e.name.startsWith(".") || e.name === "tests") continue;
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
}
