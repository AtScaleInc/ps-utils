/**
 * @atscale-ps/ps-utils — public library API
 *
 * Each exported function corresponds to one CLI operation.
 * Parameters use camelCase keys.  Fields with library defaults are optional.
 * Every file/directory parameter accepts a Node.js stream in place of a path:
 *   - input file  → Readable (raw file contents)
 *   - input dir   → Readable (ZIP archive of the directory)
 *   - output file → Writable (receives file contents)
 *   - output dir  → Writable (receives a ZIP archive)
 */

import { buildRegistry } from "./operations/index.js";
import { buildLogger } from "./logging.js";
import type { Operation } from "./operations/Operation.js";
import {
  resolveIO,
  type FileInput,
  type DirInput,
  type FileOutput,
  type DirOutput,
} from "./lib/streams.js";

export type { Logger, LoggerOptions } from "./logging.js";
export type { FileInput, DirInput, FileOutput, DirOutput } from "./lib/streams.js";

// ── Options ───────────────────────────────────────────────────────────────────

export interface LibraryOptions {
  logger?: import("./logging.js").Logger;
}

// ── Internals ─────────────────────────────────────────────────────────────────

function cc2kebab(obj: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    out[k.replace(/([A-Z])/g, m => `-${m.toLowerCase()}`)] = v;
  }
  return out;
}

async function run<T extends Record<string, unknown>>(
  name: string,
  params: T,
  options: LibraryOptions,
): Promise<void> {
  const logger = options.logger ?? buildLogger({});
  const registry = await buildRegistry(logger);
  const op = registry.get(name);
  if (!op) throw new Error(`Operation not found: ${name}`);
  await (op as Operation<T>).run(params);
}

// ── Model Extraction ──────────────────────────────────────────────────────────

export type ExtractModelFromAtScaleParams = {
  model: string;
  connectionFile: FileInput;
  connectionName: string;
  outputModelFile?: FileOutput;
};

export async function extractModelFromAtScale(p: ExtractModelFromAtScaleParams, o: LibraryOptions = {}) {
  const { params, flush, cleanup } = await resolveIO(p as Record<string, unknown>, {
    inputFiles: ["connectionFile"],
    outputFiles: ["outputModelFile"],
  });
  try {
    await run("extract-model-from-atscale", cc2kebab(params), o);
    await flush();
  } finally { cleanup(); }
}

export type ExtractModelFromSMLParams = {
  smlDir: DirInput;
  modelName?: string;
  connectionName?: string;
  outputModelFile?: FileOutput;
};

export async function extractModelFromSML(p: ExtractModelFromSMLParams, o: LibraryOptions = {}) {
  const { params, flush, cleanup } = await resolveIO(p as Record<string, unknown>, {
    inputDirs: ["smlDir"],
    outputFiles: ["outputModelFile"],
  });
  try {
    await run("extract-model-from-sml", cc2kebab(params), o);
    await flush();
  } finally { cleanup(); }
}

// ── SML Creation and Manipulation ─────────────────────────────────────────────

export type ExecuteSQLOnConnectionParams = {
  sqlFile: FileInput;
  connectionName: string;
  connectionFile?: FileInput;  // default: "connections.yaml"
  onError?: string;     // default: "stop"
  dryRun?: boolean;    // default: false
};

export async function executeSQLOnConnection(p: ExecuteSQLOnConnectionParams, o: LibraryOptions = {}) {
  const { params, flush, cleanup } = await resolveIO(p as Record<string, unknown>, {
    inputFiles: ["sqlFile", "connectionFile"],
  });
  try {
    await run("execute-sql-on-connection", Object.assign({
      "connection-file": "connections.yaml",
      "on-error": "stop",
      "dry-run": false,
    }, cc2kebab(params)), o);
    await flush();
  } finally { cleanup(); }
}

export type ExtractDDLFromConnectionParams = {
  connectionName: string;
  schema: string;
  connectionFile?: FileInput;  // default: "connections.yaml"
  tables?: string;
  outputFile?: FileOutput;
};

export async function extractDDLFromConnection(p: ExtractDDLFromConnectionParams, o: LibraryOptions = {}) {
  const { params, flush, cleanup } = await resolveIO(p as Record<string, unknown>, {
    inputFiles: ["connectionFile"],
    outputFiles: ["outputFile"],
  });
  try {
    await run("extract-ddl-from-connection", Object.assign({
      "connection-file": "connections.yaml",
    }, cc2kebab(params)), o);
    await flush();
  } finally { cleanup(); }
}

export type GenerateSMLFromConnectionParams = {
  connectionName: string;
  modelName: string;
  outputDir: DirOutput;
  connectionFile?: FileInput;   // default: "connections.yaml"
  smlConfigFile?: FileInput;   // default: "sml.style.yaml"
  schema?: string;
  catalogName?: string;
  piiSeverity?: string;
  modelMode?: "new" | "existing";
  sampleSize?: number;
  factTables?: string;
  camelCaseFiles?: boolean;
  camelCaseMeasures?: boolean;
  minHierarchiesPerDim?: number;
  maxHierarchiesPerDim?: number;
};

export async function generateSMLFromConnection(p: GenerateSMLFromConnectionParams, o: LibraryOptions = {}) {
  const { params, flush, cleanup } = await resolveIO(p as Record<string, unknown>, {
    inputFiles: ["connectionFile", "smlConfigFile"],
    outputDirs: ["outputDir"],
  });
  try {
    await run("generate-sml-from-connection", Object.assign({
      "connection-file": "connections.yaml",
      "sml-config-file": "sml.style.yaml",
    }, cc2kebab(params)), o);
    await flush();
  } finally { cleanup(); }
}

export type GenerateSMLFromDDLParams = {
  ddlFile: FileInput;
  outputDir: DirOutput;
  connectionName?: string;    // default: "my_connection"
  smlConfigFile?: FileInput; // default: "sml.style.yaml"
  modelName?: string;
  catalogName?: string;
  piiSeverity?: string;
  modelMode?: "new" | "existing";
  schema?: string;
  database?: string;
  dialect?: string;
  factTables?: string;
  camelCaseFiles?: boolean;
  camelCaseMeasures?: boolean;
  minHierarchiesPerDim?: number;
  maxHierarchiesPerDim?: number;
};

export async function generateSMLFromDDL(p: GenerateSMLFromDDLParams, o: LibraryOptions = {}) {
  const { params, flush, cleanup } = await resolveIO(p as Record<string, unknown>, {
    inputFiles: ["ddlFile", "smlConfigFile"],
    outputDirs: ["outputDir"],
  });
  try {
    await run("generate-sml-from-ddl", Object.assign({
      "connection-name": "my_connection",
      "sml-config-file": "sml.style.yaml",
    }, cc2kebab(params)), o);
    await flush();
  } finally { cleanup(); }
}

export type GenerateSMLFromXMLParams = {
  xmlFile: FileInput;
  outputDir: DirOutput;
  connectionName?: string;
  connectionType?: string;
  catalogName?: string;
  connectionDb?: string;
  connectionSchema?: string;
  modelMode?: "new" | "existing";
};

export async function generateSMLFromXML(p: GenerateSMLFromXMLParams, o: LibraryOptions = {}) {
  const { params, flush, cleanup } = await resolveIO(p as Record<string, unknown>, {
    inputFiles: ["xmlFile"],
    outputDirs: ["outputDir"],
  });
  try {
    await run("generate-sml-from-xml", cc2kebab(params), o);
    await flush();
  } finally { cleanup(); }
}

export type GenerateSMLFromBundleParams = {
  bundles: string[] | string;
  outputDir: DirOutput;
  force?: boolean;
  org?: string;
  connectionName?: string;
  connectionType?: string;
  connectionDb?: string;
  connectionSchema?: string;
  modelMode?: "new" | "existing";
};

export async function generateSMLFromBundle(p: GenerateSMLFromBundleParams, o: LibraryOptions = {}) {
  const normalized = { ...p, bundles: Array.isArray(p.bundles) ? p.bundles.join(",") : p.bundles };
  const { params, flush, cleanup } = await resolveIO(normalized as Record<string, unknown>, {
    outputDirs: ["outputDir"],
  });
  try {
    await run("generate-sml-from-bundle", cc2kebab(params), o);
    await flush();
  } finally { cleanup(); }
}

export type GenerateSMLFromTabularParams = {
  xmlaFile: FileInput;
  warehouse: "Snowflake" | "Databricks" | "BigQuery" | "Postgres";
  database: string;
  schema: string;
  modelName: string;
  outputDir: DirOutput;
  catalogName?: string;
  currency?: string;      // default: "USD"
  description?: string;
  modelMode?: "new" | "existing";
};

export async function generateSMLFromTabular(p: GenerateSMLFromTabularParams, o: LibraryOptions = {}) {
  const { params, flush, cleanup } = await resolveIO(p as Record<string, unknown>, {
    inputFiles: ["xmlaFile"],
    outputDirs: ["outputDir"],
  });
  try {
    await run("generate-sml-from-tabular", Object.assign({
      "currency": "USD",
    }, cc2kebab(params)), o);
    await flush();
  } finally { cleanup(); }
}

export type AnalyzePowerBIDaxGapsParams = {
  pbixFile: FileInput;
  outputDir: DirOutput;
};

export async function analyzePowerBIDaxGaps(p: AnalyzePowerBIDaxGapsParams, o: LibraryOptions = {}) {
  const { params, flush, cleanup } = await resolveIO(p as Record<string, unknown>, {
    inputFiles: ["pbixFile"],
    outputDirs: ["outputDir"],
  });
  try {
    await run("analyze-powerbi-dax-gaps", cc2kebab(params), o);
    await flush();
  } finally { cleanup(); }
}

export type RebindPowerBIToAtScaleParams = {
  pbixFile: FileInput;
  smlDir: DirInput;
  xmlaServer?: string;
  modelName?: string;
  catalog?: string;
  cube?: string;
  powerbiConnectionType?: string;
  sourceModelFile?: FileInput;
  overrideFile?: FileInput;
  measureEntity?: string;
  nameSource?: string;
  levelBinding?: string;
  outputFile?: string;
  mappingOutputFile?: string;
  reportOutputFile?: string;
};

export async function rebindPowerBIToAtScale(p: RebindPowerBIToAtScaleParams, o: LibraryOptions = {}) {
  const { params, flush, cleanup } = await resolveIO(p as Record<string, unknown>, {
    inputFiles: ["pbixFile", "sourceModelFile", "overrideFile"],
    inputDirs: ["smlDir"],
  });
  try {
    await run("rebind-powerbi-to-atscale", Object.assign({
      "measure-entity": "CubeMeasures",
      "name-source": "label",
      "powerbi-connection-type": "analysisServicesDatabaseLive",
    }, cc2kebab(params)), o);
    await flush();
  } finally { cleanup(); }
}

type CommonRebindLibraryParams = {
  smlDir: DirInput;
  xmlaServer?: string;
  modelName?: string;
  catalog?: string;
  cube?: string;
  /** One file, a comma-separated list or a folder of SSAS Tabular definitions (.bim / TMSL). */
  sourceModelFile?: string;
  overrideFile?: FileInput;
};

export type RebindExcelToAtScaleParams = CommonRebindLibraryParams & {
  excelFile: FileInput;
  nameSource?: string;
  outputFile?: string;
  mappingOutputFile?: string;
  reportOutputFile?: string;
};

export async function rebindExcelToAtScale(p: RebindExcelToAtScaleParams, o: LibraryOptions = {}) {
  const { params, flush, cleanup } = await resolveIO(p as Record<string, unknown>, {
    inputFiles: ["excelFile", "overrideFile"],
    inputDirs: ["smlDir"],
  });
  try {
    await run("rebind-excel-to-atscale", Object.assign({ "name-source": "unique_name" }, cc2kebab(params)), o);
    await flush();
  } finally { cleanup(); }
}

export type RebindTableauToAtScaleParams = CommonRebindLibraryParams & {
  tableauFile: FileInput;
  nameSource?: string;
  outputFile?: string;
  mappingOutputFile?: string;
  reportOutputFile?: string;
};

export async function rebindTableauToAtScale(p: RebindTableauToAtScaleParams, o: LibraryOptions = {}) {
  const { params, flush, cleanup } = await resolveIO(p as Record<string, unknown>, {
    inputFiles: ["tableauFile", "overrideFile"],
    inputDirs: ["smlDir"],
  });
  try {
    await run("rebind-tableau-to-atscale", Object.assign({ "name-source": "unique_name" }, cc2kebab(params)), o);
    await flush();
  } finally { cleanup(); }
}

export type RebindReportsToAtScaleParams = CommonRebindLibraryParams & {
  /** A folder of reports, one report, or a comma-separated list of paths. */
  reports: string;
  powerbiNameSource?: string;
  mdxNameSource?: string;
  outputDir?: string;
};

export async function rebindReportsToAtScale(p: RebindReportsToAtScaleParams, o: LibraryOptions = {}) {
  const { params, flush, cleanup } = await resolveIO(p as Record<string, unknown>, {
    inputFiles: ["overrideFile"],
    inputDirs: ["smlDir"],
  });
  try {
    await run("rebind-reports-to-atscale", Object.assign({ "powerbi-name-source": "label", "mdx-name-source": "unique_name" }, cc2kebab(params)), o);
    await flush();
  } finally { cleanup(); }
}

export type GenerateReportsFromSMLParams = {
  smlDir: DirInput;
  modelName?: string;
  outputDir?: DirOutput;        // default: "output/reports"
  tools?: string;               // default: "excel,powerbi,tableau"
  connectionFile?: FileInput;   // default: a placeholder pointing at atscale.example.com
  connectionName?: string;      // default: "atscale"
  tableauVersion?: string;      // default: "2025"
  maxSuggestions?: string;      // default: "25"
  minScore?: string;            // default: "0.5"
};

export async function generateReportsFromSML(p: GenerateReportsFromSMLParams, o: LibraryOptions = {}) {
  const { params, flush, cleanup } = await resolveIO(p as Record<string, unknown>, {
    inputFiles: ["connectionFile"],
    inputDirs: ["smlDir"],
    outputDirs: ["outputDir"],
  });
  try {
    await run("generate-reports-from-sml", Object.assign({
      "output-dir": "output/reports",
      tools: "excel,powerbi,tableau",
      "connection-name": "atscale",
      "tableau-version": "2025",
      "max-suggestions": "25",
      "min-score": "0.5",
    }, cc2kebab(params)), o);
    await flush();
  } finally { cleanup(); }
}

export type AnalyzeTableauHiveGapsParams = {
  /** A .twb/.twbx/.tds/.tdsx file, or a directory of them. */
  tableauPath: DirInput;
  outputDir: DirOutput;
  atscaleHost?: string;
  legacyPort?: string;
  pgwirePort?: string;
};

export async function analyzeTableauHiveGaps(p: AnalyzeTableauHiveGapsParams, o: LibraryOptions = {}) {
  const { params, flush, cleanup } = await resolveIO(p as Record<string, unknown>, {
    inputDirs: ["tableauPath"],
    outputDirs: ["outputDir"],
  });
  try {
    await run("analyze-tableau-hive-gaps", Object.assign({
      "legacy-port": "11111",
      "pgwire-port": "15432",
    }, cc2kebab(params)), o);
    await flush();
  } finally { cleanup(); }
}

export type GenerateSMLFromSsasMultidimensionalParams = {
  xmlaFile: FileInput;
  outputDir: DirOutput;
  catalogName?: string;
  connectionType?: string;
  connectionDb?: string;
  connectionSchema?: string;
  modelMode?: "new" | "existing";
};

export async function generateSMLFromSsasMultidimensional(p: GenerateSMLFromSsasMultidimensionalParams, o: LibraryOptions = {}) {
  const { params, flush, cleanup } = await resolveIO(p as Record<string, unknown>, {
    inputFiles: ["xmlaFile"],
    outputDirs: ["outputDir"],
  });
  try {
    await run("generate-sml-from-ssas-multidimensional", cc2kebab(params), o);
    await flush();
  } finally { cleanup(); }
}

export type GenerateReportFromXMLParams = {
  xmlFile:     FileInput;
  outputFile?: FileOutput;
  title?:      string;
};

export async function generateReportFromXML(p: GenerateReportFromXMLParams, o: LibraryOptions = {}) {
  const { params, flush, cleanup } = await resolveIO(p as Record<string, unknown>, {
    inputFiles: ["xmlFile"],
    outputFiles: ["outputFile"],
  });
  try {
    await run("generate-report-from-xml", cc2kebab(params), o);
    await flush();
  } finally { cleanup(); }
}

export type GenerateReportFromSMLParams = {
  smlDir:      DirInput;
  outputFile?: FileOutput;
  title?:      string;
};

export async function generateReportFromSML(p: GenerateReportFromSMLParams, o: LibraryOptions = {}) {
  const { params, flush, cleanup } = await resolveIO(p as Record<string, unknown>, {
    inputDirs: ["smlDir"],
    outputFiles: ["outputFile"],
  });
  try {
    await run("generate-report-from-sml", cc2kebab(params), o);
    await flush();
  } finally { cleanup(); }
}

export type GenerateDCCubeFromSMLParams = {
  smlDir:                   string;
  outputDir?:               string;   // default: smlDir (the cube deploys with the catalog it describes)
  connectionId?:            string;   // default: connection of the first catalogued fact dataset
  schema?:                  string;   // default: the connection's schema (for the SQL load script)
  datasetTable?:            string;   // default: none (rows embedded as an inline VALUES query)
  includeMappingDatasets?:  boolean;  // default: true
  csvOutputFile?:           string;   // default: "data_catalog/data_catalog_relationships.csv"
  mappingOutputDir?:        string;   // default: "data_catalog/mapping"
  sqlOutputFile?:           string;   // default: "data_catalog/data_catalog.sql"
};

export async function generateDCCubeFromSML(p: GenerateDCCubeFromSMLParams, o: LibraryOptions = {}) {
  await run("generate-dc-cube-from-sml", Object.assign({
    "include-mapping-datasets": true,
    "csv-output-file": "data_catalog/data_catalog_relationships.csv",
    "mapping-output-dir": "data_catalog/mapping",
    "sql-output-file": "data_catalog/data_catalog.sql",
  }, cc2kebab(p as Record<string, unknown>)), o);
}

export type GenerateSharedModelPlanParams = {
  /** Comma-separated paths, or a Readable ZIP whose top-level folders are the directories. */
  inputDirs: DirInput;
  outputDir: DirOutput;
  threshold?: number;  // default: 0.5
  maxPerSubject?: number;  // default: 3
};

export async function generateSharedModelPlan(p: GenerateSharedModelPlanParams, o: LibraryOptions = {}) {
  const { params, flush, cleanup } = await resolveIO(p as Record<string, unknown>, {
    inputDirLists: ["inputDirs"],
    outputDirs: ["outputDir"],
  });
  try {
    await run("generate-shared-model-plan", Object.assign({
      threshold: 0.5,
      "max-per-subject": 3,
    }, cc2kebab(params)), o);
    await flush();
  } finally { cleanup(); }
}

export type ApplyStyleToSMLParams = {
  smlDir:         string;   // rewritten in place, so a path rather than a stream
  smlConfigFile?: FileInput; // default: <smlDir>/sml.style.yaml
  labelStyle?:    "title-case" | "camel-case" | "none"; // default: from sml.style.yaml, else "title-case"
  catalogName?:   string;   // default: from sml.style.yaml
};

export async function applyStyleToSML(p: ApplyStyleToSMLParams, o: LibraryOptions = {}) {
  const { params, flush, cleanup } = await resolveIO(p as Record<string, unknown>, {
    inputFiles: ["smlConfigFile"],
  });
  try {
    await run("apply-style-to-sml", Object.assign({}, cc2kebab(params)), o);
    await flush();
  } finally { cleanup(); }
}

export type GenerateSMLDocsParams = {
  smlDir:       DirInput;
  outputFile?:  string;   // default: "README.md" (relative → written inside smlDir)
  title?:       string;
};

export async function generateSMLDocs(p: GenerateSMLDocsParams, o: LibraryOptions = {}) {
  const { params, flush, cleanup } = await resolveIO(p as Record<string, unknown>, {
    inputDirs: ["smlDir"],
  });
  try {
    await run("generate-sml-docs", Object.assign({
      "output-file": "README.md",
    }, cc2kebab(params)), o);
    await flush();
  } finally { cleanup(); }
}

export type CleanUnusedSMLObjectsParams = {
  smlDir:       DirInput;
  apply?:       boolean;      // default: false (preview-only report; nothing is deleted)
  outputFile?:  FileOutput;
  title?:       string;
};

export async function cleanUnusedSMLObjects(p: CleanUnusedSMLObjectsParams, o: LibraryOptions = {}) {
  const { params, flush, cleanup } = await resolveIO(p as Record<string, unknown>, {
    inputDirs: ["smlDir"],
    outputFiles: ["outputFile"],
  });
  try {
    await run("clean-unused-sml-objects", Object.assign({
      apply: false,
    }, cc2kebab(params)), o);
    await flush();
  } finally { cleanup(); }
}

export type ApplySharedModelPlanOptionParams = {
  planFile: FileInput;
  sharedDir: DirOutput;
  removeSources?: boolean;  // default: false
  dryRun?: boolean;  // default: false
};

export async function applySharedModelPlanOption(p: ApplySharedModelPlanOptionParams, o: LibraryOptions = {}) {
  const { params, flush, cleanup } = await resolveIO(p as Record<string, unknown>, {
    inputFiles: ["planFile"],
    outputDirs: ["sharedDir"],
  });
  try {
    await run("apply-shared-model-plan-option", Object.assign({
      "remove-sources": false,
      "dry-run": false,
    }, cc2kebab(params)), o);
    await flush();
  } finally { cleanup(); }
}

export type GenerateDDLFromAtScaleParams = {
  atscaleConnectionName: string;
  dataSourceName: string;
  database: string;
  schema: string;
  connectionFile?: FileInput;  // default: "connections.yaml"
  tables?: string;
  outputFile?: FileOutput;
  insecure?: boolean;
};

export async function generateDDLFromAtScale(p: GenerateDDLFromAtScaleParams, o: LibraryOptions = {}) {
  const { params, flush, cleanup } = await resolveIO(p as Record<string, unknown>, {
    inputFiles: ["connectionFile"],
    outputFiles: ["outputFile"],
  });
  try {
    await run("generate-ddl-from-atscale", Object.assign({
      "connection-file": "connections.yaml",
    }, cc2kebab(params)), o);
    await flush();
  } finally { cleanup(); }
}

export type GenerateMetricsFromModelParams = {
  modelFile: FileInput;
  smlConfigFile?: FileInput;  // default: "sml.style.yaml"
  format?: string;     // default: "text"
  modelName?: string;
  maxSuggestions?: number;
  minScore?: number;
  includeTuples?: boolean;
  outputFile?: FileOutput;
};

export async function generateMetricsFromModel(p: GenerateMetricsFromModelParams, o: LibraryOptions = {}) {
  const { params, flush, cleanup } = await resolveIO(p as Record<string, unknown>, {
    inputFiles: ["modelFile", "smlConfigFile"],
    outputFiles: ["outputFile"],
  });
  try {
    await run("generate-metrics-from-model", Object.assign({
      "sml-config-file": "sml.style.yaml",
      format: "text",
    }, cc2kebab(params)), o);
    await flush();
  } finally { cleanup(); }
}

export type EchoConnectionMetadataParams = {
  connectionName: string;
  connectionFile?: FileInput;  // default: "connections.yaml"
  schema?: string;
};

export async function echoConnectionMetadata(p: EchoConnectionMetadataParams, o: LibraryOptions = {}) {
  const { params, flush, cleanup } = await resolveIO(p as Record<string, unknown>, {
    inputFiles: ["connectionFile"],
  });
  try {
    await run("echo-connection-metadata", Object.assign({
      "connection-file": "connections.yaml",
    }, cc2kebab(params)), o);
    await flush();
  } finally { cleanup(); }
}

// ── Synthetic Data Generation ─────────────────────────────────────────────────

export type ExtractDataShapeFromConnectionParams = {
  connectionName: string;
  /** Path to SML output directory or model.yml, or a Readable ZIP of the directory. */
  smlPath: DirInput;
  connectionFile?: FileInput;  // default: "connections.yaml"
  outputFile?: FileOutput; // default: "data-shape.yaml"
  targetFactRows?: number;     // default: 100000
  targetColumnRows?: number;     // default: 10000
  tablesample?: boolean;    // default: true
  serial?: boolean;    // default: false
  preserveMetadata?: boolean;    // default: false
};

export async function extractDataShapeFromConnection(p: ExtractDataShapeFromConnectionParams, o: LibraryOptions = {}) {
  const { params, flush, cleanup } = await resolveIO(p as Record<string, unknown>, {
    inputFiles: ["connectionFile"],
    inputDirs: ["smlPath"],
    outputFiles: ["outputFile"],
  });
  try {
    await run("extract-data-shape-from-connection", Object.assign({
      "connection-file": "connections.yaml",
      "output-file": "data-shape.yaml",
      "target-fact-rows": 100_000,
      "target-column-rows": 10_000,
      tablesample: true,
      serial: false,
      "preserve-meta-data": false,
    }, cc2kebab(params)), o);
    await flush();
  } finally { cleanup(); }
}

export type GenerateDDLFromDataShapeParams = {
  inputFile?: FileInput;  // default: "data-shape.yaml"
  dialect?: string;     // default: "ansi"
  outputFile?: FileOutput;
  preserveMetadata?: boolean;    // default: false
};

export async function generateDDLFromDataShape(p: GenerateDDLFromDataShapeParams, o: LibraryOptions = {}) {
  const { params, flush, cleanup } = await resolveIO(p as Record<string, unknown>, {
    inputFiles: ["inputFile"],
    outputFiles: ["outputFile"],
  });
  try {
    await run("generate-ddl-from-data-shape", Object.assign({
      "input-file": "data-shape.yaml",
      dialect: "ansi",
      "preserve-meta-data": false,
    }, cc2kebab(params)), o);
    await flush();
  } finally { cleanup(); }
}

export type GenerateDataFromDataShapeParams = {
  inputFile?: FileInput;  // default: "data-shape.yaml"
  outputDir?: DirOutput;  // default: "data"
  scaleFactor?: number;     // default: 1.0
  seed?: number;
  preserveMetadata?: boolean;    // default: false
};

export async function generateDataFromDataShape(p: GenerateDataFromDataShapeParams, o: LibraryOptions = {}) {
  const { params, flush, cleanup } = await resolveIO(p as Record<string, unknown>, {
    inputFiles: ["inputFile"],
    outputDirs: ["outputDir"],
  });
  try {
    await run("generate-data-from-data-shape", Object.assign({
      "input-file": "data-shape.yaml",
      "output-dir": "data",
      "scale-factor": 1.0,
      "preserve-meta-data": false,
    }, cc2kebab(params)), o);
    await flush();
  } finally { cleanup(); }
}

export type GenerateDataFromDataShapeToConnectionParams = {
  connectionName: string;
  inputFile?: FileInput;  // default: "data-shape.yaml"
  connectionFile?: FileInput;  // default: "connections.yaml"
  scaleFactor?: number;     // default: 1.0
  createTables?: boolean;    // default: false
  dropIfExists?: boolean;    // default: false
  dialect?: string;     // auto-detected from connection config; falls back to "ansi"
  batchSize?: number;     // default: 500
  reportsDir?: string;     // default: "_reports"
  seed?: number;
  schema?: string;
  preserveMetadata?: boolean;   // default: false
};

export async function generateDataFromDataShapeToConnection(p: GenerateDataFromDataShapeToConnectionParams, o: LibraryOptions = {}) {
  const { params, flush, cleanup } = await resolveIO(p as Record<string, unknown>, {
    inputFiles: ["inputFile", "connectionFile"],
  });
  try {
    await run("generate-data-from-data-shape-to-connection", Object.assign({
      "input-file": "data-shape.yaml",
      "connection-file": "connections.yaml",
      "scale-factor": 1.0,
      "create-tables": false,
      "drop-if-exists": false,
      "batch-size": 500,
      "reports-dir": "_reports",
      "preserve-meta-data": false,
    }, cc2kebab(params)), o);
    await flush();
  } finally { cleanup(); }
}

// ── Visualization and Namespace Processing ────────────────────────────────────

export type GenerateNamespaceFromModelParams = {
  modelFile: FileInput;
  maxSuggestions?: string;    // default: "25"
  minScore?: string;    // default: "0.5"
  modelName?: string;
  title?: string;
  outputFile?: FileOutput;
};

export async function generateNamespaceFromModel(p: GenerateNamespaceFromModelParams, o: LibraryOptions = {}) {
  const { params, flush, cleanup } = await resolveIO(p as Record<string, unknown>, {
    inputFiles: ["modelFile"],
    outputFiles: ["outputFile"],
  });
  try {
    await run("generate-namespace-from-model", Object.assign({
      "max-suggestions": "25",
      "min-score": "0.5",
    }, cc2kebab(params)), o);
    await flush();
  } finally { cleanup(); }
}

export type GenerateTableauFromNamespaceParams = {
  namespaceFile?: FileInput;   // default: "analysis/namespace.yaml"
  connectionFile?: FileInput;   // default: "connections.yaml"
  modelFile?: FileInput;   // default: "model.yaml"
  targetFile?: FileOutput;  // default: "tableau.twb"
  tableauVersion?: string;      // default: "2025"
  connectionName?: string;      // default: "default"
  aliasesFile?: FileInput;
};

export async function generateTableauFromNamespace(p: GenerateTableauFromNamespaceParams, o: LibraryOptions = {}) {
  const { params, flush, cleanup } = await resolveIO(p as Record<string, unknown>, {
    inputFiles: ["namespaceFile", "connectionFile", "modelFile", "aliasesFile"],
    outputFiles: ["targetFile"],
  });
  try {
    await run("generate-tableau-from-namespace", Object.assign({
      "namespace-file": "analysis/namespace.yaml",
      "connection-file": "connections.yaml",
      "model-file": "model.yaml",
      "target-file": "tableau.twb",
      "tableau-version": "2025",
      "connection-name": "default",
    }, cc2kebab(params)), o);
    await flush();
  } finally { cleanup(); }
}

export type GenerateExcelFromNamespaceParams = {
  namespaceFile?: FileInput;   // default: "analysis/namespace.yaml"
  connectionFile?: FileInput;   // default: "connections.yaml"
  modelFile?: FileInput;   // default: "model.yaml"
  targetFile?: FileOutput;  // default: "analysis/workbook.xlsx"
  connectionName?: string;      // default: "default"
  aliasesFile?: FileInput;
};

export async function generateExcelFromNamespace(p: GenerateExcelFromNamespaceParams, o: LibraryOptions = {}) {
  const { params, flush, cleanup } = await resolveIO(p as Record<string, unknown>, {
    inputFiles: ["namespaceFile", "connectionFile", "modelFile", "aliasesFile"],
    outputFiles: ["targetFile"],
  });
  try {
    await run("generate-excel-from-namespace", Object.assign({
      "namespace-file": "analysis/namespace.yaml",
      "connection-file": "connections.yaml",
      "model-file": "model.yaml",
      "target-file": "analysis/workbook.xlsx",
      "connection-name": "default",
    }, cc2kebab(params)), o);
    await flush();
  } finally { cleanup(); }
}

export type GeneratePowerBIFromNamespaceParams = {
  namespaceFile?: FileInput;   // default: "analysis/namespace.yaml"
  connectionFile?: FileInput;   // default: "connections.yaml"
  modelFile?: FileInput;   // default: "model.yaml"
  targetFolder?: DirOutput;   // default: "powerbi"
  connectionName?: string;      // default: "default"
  aliasesFile?: FileInput;
};

export async function generatePowerBIFromNamespace(p: GeneratePowerBIFromNamespaceParams, o: LibraryOptions = {}) {
  const { params, flush, cleanup } = await resolveIO(p as Record<string, unknown>, {
    inputFiles: ["namespaceFile", "connectionFile", "modelFile", "aliasesFile"],
    outputDirs: ["targetFolder"],
  });
  try {
    await run("generate-powerbi-from-namespace", Object.assign({
      "namespace-file": "analysis/namespace.yaml",
      "connection-file": "connections.yaml",
      "model-file": "model.yaml",
      "target-folder": "powerbi",
      "connection-name": "default",
    }, cc2kebab(params)), o);
    await flush();
  } finally { cleanup(); }
}

export type GenerateNotebookFromConnectionParams = {
  namespaceFile?: FileInput;   // default: "analysis/namespace.yaml"
  connectionFile?: FileInput;   // default: "connections.yaml"
  modelFile?: FileInput;   // default: "model.yaml"
  targetFile?: FileOutput;  // default: "notebook.ipynb"
  connectionName?: string;      // default: "default"
  aliasesFile?: FileInput;
};

export async function generateNotebookFromConnection(p: GenerateNotebookFromConnectionParams, o: LibraryOptions = {}) {
  const { params, flush, cleanup } = await resolveIO(p as Record<string, unknown>, {
    inputFiles: ["namespaceFile", "connectionFile", "modelFile", "aliasesFile"],
    outputFiles: ["targetFile"],
  });
  try {
    await run("generate-notebook-from-connection", Object.assign({
      "namespace-file": "analysis/namespace.yaml",
      "connection-file": "connections.yaml",
      "model-file": "model.yaml",
      "target-file": "notebook.ipynb",
      "connection-name": "default",
    }, cc2kebab(params)), o);
    await flush();
  } finally { cleanup(); }
}

// ── Testing / Query Processing ────────────────────────────────────────────────

export type GenerateQueriesFromSMLParams = {
  smlDir: DirInput;
  xmlaOutputFile: FileOutput;
  sqlOutputFile: FileOutput;
  modelName?: string;
  cubeName?: string;
  metricsPerLevelQuery?: "all" | "each";
};

export async function generateQueriesFromSML(p: GenerateQueriesFromSMLParams, o: LibraryOptions = {}) {
  const { params, flush, cleanup } = await resolveIO(p as Record<string, unknown>, {
    inputDirs: ["smlDir"],
    outputFiles: ["xmlaOutputFile", "sqlOutputFile"],
  });
  try {
    await run("generate-queries-from-sml", cc2kebab(params), o);
    await flush();
  } finally { cleanup(); }
}

export type GenerateQueriesFromModelParams = {
  modelFile: FileInput;
  xmlaOutputFile: FileOutput;
  sqlOutputFile: FileOutput;
  modelName?: string;
  cubeName?: string;
  metricsPerLevelQuery?: "all" | "each";
};

export async function generateQueriesFromModel(p: GenerateQueriesFromModelParams, o: LibraryOptions = {}) {
  const { params, flush, cleanup } = await resolveIO(p as Record<string, unknown>, {
    inputFiles: ["modelFile"],
    outputFiles: ["xmlaOutputFile", "sqlOutputFile"],
  });
  try {
    await run("generate-queries-from-model", cc2kebab(params), o);
    await flush();
  } finally { cleanup(); }
}

export type ExtractQueryStatsFromAtScaleParams = {
  connectionFile: FileInput;
  connectionName: string;
  model: string;
  catalog?: string;
  outputDir?: DirOutput;  // default: "."
  windowDays?: string;     // default: "30"
  monthly?: string;     // default: "false"
  limit?: string;     // default: "100"
  querySource?: "user" | "system" | "all";  // default: "user"
  numQueries?: string;     // default: "10"
  startDate?: string;
  endDate?: string;
  monthlyYear?: string;
};

export async function extractQueryStatsFromAtScale(p: ExtractQueryStatsFromAtScaleParams, o: LibraryOptions = {}) {
  const { params, flush, cleanup } = await resolveIO(p as Record<string, unknown>, {
    inputFiles: ["connectionFile"],
    outputDirs: ["outputDir"],
  });
  try {
    await run("extract-query-stats-from-atscale", Object.assign({
      "output-dir": ".",
      "window-days": "30",
      monthly: "false",
      limit: "100",
      "num-queries": "10",
    }, cc2kebab(params)), o);
    await flush();
  } finally { cleanup(); }
}

export type ExtractQueriesFromAtScaleParams = {
  connectionFile: FileInput;
  connectionName?: string;    // default: "default"
  days?: string;    // default: "60"
  outputDir?: DirOutput; // default: "queries"
  protocol?: string;    // default: "all"
  minExecutions?: string;    // default: "1"
  dbSchema?: string;    // default: ""
  models?: string;
};

export async function extractQueriesFromAtScale(p: ExtractQueriesFromAtScaleParams, o: LibraryOptions = {}) {
  const { params, flush, cleanup } = await resolveIO(p as Record<string, unknown>, {
    inputFiles: ["connectionFile"],
    outputDirs: ["outputDir"],
  });
  try {
    await run("extract-queries-from-atscale", Object.assign({
      "connection-name": "default",
      days: "60",
      "output-dir": "queries",
      protocol: "all",
      "min-executions": "1",
      "db-schema": "",
    }, cc2kebab(params)), o);
    await flush();
  } finally { cleanup(); }
}

export type ExecuteAtScaleQueryHarnessParams = {
  connectionFile: FileInput;
  connectionName: string;
  protocol?: string;    // default: "xmla"
  concurrentUsers?: string;    // default: "1"
  throttleMs?: string;    // default: "5"
  outputDir?: DirOutput; // default: "run_results"
  redact?: string;    // default: "false"
  durationMinutes?: string;    // default: "0"
  annotateQueries?: string;    // default: "true"
  queryFile?: FileInput;
  ingestFile?: FileInput;
  taskFile?: FileInput;
  runId?: string;
};

export async function executeAtScaleQueryHarness(p: ExecuteAtScaleQueryHarnessParams, o: LibraryOptions = {}) {
  const { params, flush, cleanup } = await resolveIO(p as Record<string, unknown>, {
    inputFiles: ["connectionFile", "queryFile", "ingestFile", "taskFile"],
    outputDirs: ["outputDir"],
  });
  try {
    await run("execute-atscale-query-harness", Object.assign({
      protocol: "xmla",
      "concurrent-users": "1",
      "throttle-ms": "5",
      "output-dir": "run_results",
      redact: "false",
      "duration-minutes": "0",
      "annotate-queries": "true",
    }, cc2kebab(params)), o);
    await flush();
  } finally { cleanup(); }
}

export type ExecuteQueryOnConnectionParams = {
  connectionFile: FileInput;
  connectionName: string;
  queryFile: FileInput;
  queryName: string;
  outputFile: FileOutput;
  protocol?: string;  // default: "xmla"
};

export async function executeQueryOnConnection(p: ExecuteQueryOnConnectionParams, o: LibraryOptions = {}) {
  const { params, flush, cleanup } = await resolveIO(p as Record<string, unknown>, {
    inputFiles: ["connectionFile", "queryFile"],
    outputFiles: ["outputFile"],
  });
  try {
    await run("execute-query-on-connection", Object.assign({
      protocol: "xmla",
    }, cc2kebab(params)), o);
    await flush();
  } finally { cleanup(); }
}

export type GenerateEnhancedQueryResultsParams = {
  resultsFile: FileInput;
  connectionFile: FileInput;
  connectionName: string;
  dbSchema?: string;    // default: ""
  days?: string;    // default: "7"
  outputFile?: FileOutput;
  targetConnectionName?: string;
};

export async function generateEnhancedQueryResults(p: GenerateEnhancedQueryResultsParams, o: LibraryOptions = {}) {
  const { params, flush, cleanup } = await resolveIO(p as Record<string, unknown>, {
    inputFiles: ["resultsFile", "connectionFile"],
    outputFiles: ["outputFile"],
  });
  try {
    await run("generate-enhanced-query-results", Object.assign({
      "db-schema": "",
      days: "7",
    }, cc2kebab(params)), o);
    await flush();
  } finally { cleanup(); }
}

export type ExecuteRunAnalysisParams = {
  fileA: FileInput;
  fileB: FileInput;
  summaryFile: FileOutput;
  comparisonFile: FileOutput;
  outliersFile: FileOutput;
  joinKey?: string;  // default: "original_text_hash"
  durationVariancePct?: string;  // default: "20"
};

export async function executeRunAnalysis(p: ExecuteRunAnalysisParams, o: LibraryOptions = {}) {
  const { params, flush, cleanup } = await resolveIO(p as Record<string, unknown>, {
    inputFiles: ["fileA", "fileB"],
    outputFiles: ["summaryFile", "comparisonFile", "outliersFile"],
  });
  try {
    await run("execute-run-analysis", Object.assign({
      "join-key": "original_text_hash",
      "duration-variance-pct": "20",
    }, cc2kebab(params)), o);
    await flush();
  } finally { cleanup(); }
}

// ── AtScale Config ────────────────────────────────────────────────────────────

export type GenerateAtScaleInstallYamlParams = {
  hostname: string;
  outputFile?: FileOutput;  // default: "values.yaml"
  enableMcp?: boolean;     // default: false
  minimal?: boolean;     // default: false
  externalPostgres?: boolean;     // default: false
  gatekeeperCompliant?: boolean;     // default: false
  certFile?: FileInput;
  keyFile?: FileInput;
  licenseKey?: string;
};

export async function generateAtScaleInstallYaml(p: GenerateAtScaleInstallYamlParams, o: LibraryOptions = {}) {
  const { params, flush, cleanup } = await resolveIO(p as Record<string, unknown>, {
    inputFiles: ["certFile", "keyFile"],
    outputFiles: ["outputFile"],
  });
  try {
    await run("generate-atscale-install-yaml", Object.assign({
      "output-file": "values.yaml",
      "enable-mcp": false,
      minimal: false,
      "external-postgres": false,
      "gatekeeper-compliant": false,
    }, cc2kebab(params)), o);
    await flush();
  } finally { cleanup(); }
}

export type AtScaleListDataSourcesParams = {
  atscaleConnectionName: string;
  connectionFile?: FileInput;  // default: "connections.yaml"
  insecure?: boolean;
};

export async function atScaleListDataSources(p: AtScaleListDataSourcesParams, o: LibraryOptions = {}) {
  const { params, flush, cleanup } = await resolveIO(p as Record<string, unknown>, {
    inputFiles: ["connectionFile"],
  });
  try {
    await run("atscale-list-data-sources", Object.assign({
      "connection-file": "connections.yaml",
    }, cc2kebab(params)), o);
    await flush();
  } finally { cleanup(); }
}

export type AtScaleCreateDataSourceParams = {
  atscaleConnectionName: string;
  newConnectionName: string;
  aggregateSchema: string;
  connectionFile?: FileInput;  // default: "connections.yaml"
  accessUsers?: string;     // default: ""
  name?: string;
  connectionId?: string;
  aggregateProjectId?: string;
  insecure?: boolean;
};

export async function atScaleCreateDataSource(p: AtScaleCreateDataSourceParams, o: LibraryOptions = {}) {
  const { params, flush, cleanup } = await resolveIO(p as Record<string, unknown>, {
    inputFiles: ["connectionFile"],
  });
  try {
    await run("atscale-create-data-source", Object.assign({
      "connection-file": "connections.yaml",
      "access-users": "",
    }, cc2kebab(params)), o);
    await flush();
  } finally { cleanup(); }
}

export type AtScaleListReposParams = {
  atscaleConnectionName: string;
  connectionFile?: FileInput;  // default: "connections.yaml"
  insecure?: boolean;
};

export async function atScaleListRepos(p: AtScaleListReposParams, o: LibraryOptions = {}) {
  const { params, flush, cleanup } = await resolveIO(p as Record<string, unknown>, {
    inputFiles: ["connectionFile"],
  });
  try {
    await run("atscale-list-repos", Object.assign({
      "connection-file": "connections.yaml",
    }, cc2kebab(params)), o);
    await flush();
  } finally { cleanup(); }
}

export type AtScaleCreateRepoParams = {
  atscaleConnectionName: string;
  name: string;
  url: string;
  connectionFile?: FileInput;  // default: "connections.yaml"
  type?: string;     // default: "catalog"
  visibleBranchesPattern?: string;
  defaultBranch?: string;
  insecure?: boolean;
};

export async function atScaleCreateRepo(p: AtScaleCreateRepoParams, o: LibraryOptions = {}) {
  const { params, flush, cleanup } = await resolveIO(p as Record<string, unknown>, {
    inputFiles: ["connectionFile"],
  });
  try {
    await run("atscale-create-repo", Object.assign({
      "connection-file": "connections.yaml",
      type: "catalog",
    }, cc2kebab(params)), o);
    await flush();
  } finally { cleanup(); }
}

export type AtScaleListDeploymentsParams = {
  atscaleConnectionName: string;
  connectionFile?: FileInput;  // default: "connections.yaml"
  insecure?: boolean;
};

export async function atScaleListDeployments(p: AtScaleListDeploymentsParams, o: LibraryOptions = {}) {
  const { params, flush, cleanup } = await resolveIO(p as Record<string, unknown>, {
    inputFiles: ["connectionFile"],
  });
  try {
    await run("atscale-list-deployments", Object.assign({
      "connection-file": "connections.yaml",
    }, cc2kebab(params)), o);
    await flush();
  } finally { cleanup(); }
}

export type AtScaleDeployCatalogParams = {
  atscaleConnectionName: string;
  smlDir: DirInput;
  connectionFile?: FileInput;  // default: "connections.yaml"
  repoId?: string;
  repoName?: string;
  projectName?: string;
  tableauServers?: string;
  insecure?: boolean;
};

export async function atScaleDeployCatalog(p: AtScaleDeployCatalogParams, o: LibraryOptions = {}) {
  const { params, flush, cleanup } = await resolveIO(p as Record<string, unknown>, {
    inputFiles: ["connectionFile"],
    inputDirs: ["smlDir"],
  });
  try {
    await run("atscale-deploy-catalog", Object.assign({
      "connection-file": "connections.yaml",
    }, cc2kebab(params)), o);
    await flush();
  } finally { cleanup(); }
}

export type AtScaleListModelErrorsParams = {
  atscaleConnectionName: string;
  connectionFile?: FileInput;  // default: "connections.yaml"
  smlDir?: DirInput;
  repoName?: string;
  repoId?: string;
  branch?: string;
  modelName?: string;
  insecure?: boolean;
  skipEngineChecks?: boolean;
  skipStructuralChecks?: boolean;
  timeout?: number;
};

export async function atScaleListModelErrors(p: AtScaleListModelErrorsParams, o: LibraryOptions = {}) {
  const { params, flush, cleanup } = await resolveIO(p as Record<string, unknown>, {
    inputFiles: ["connectionFile"],
    inputDirs: ["smlDir"],
  });
  try {
    await run("atscale-list-model-errors", Object.assign({
      "connection-file": "connections.yaml",
      "timeout": 60,
    }, cc2kebab(params)), o);
    await flush();
  } finally { cleanup(); }
}

export type GetDsoCountParams = {
  connectionFile: FileInput;
  connectionName: string;
  catalog?: string;
  model?: string;
};

export async function getDsoCount(p: GetDsoCountParams, o: LibraryOptions = {}) {
  const { params, flush, cleanup } = await resolveIO(p as Record<string, unknown>, {
    inputFiles: ["connectionFile"],
  });
  try {
    await run("get-dso-count", Object.assign({
      "connection-file": "connections.yaml",
    }, cc2kebab(params)), o);
    await flush();
  } finally { cleanup(); }
}

// ── Aggregate Management ──────────────────────────────────────────────────────

export type AtScaleListAggregatesParams = {
  atscaleConnectionName: string;
  catalogId?: string;   // when omitted (with modelId), deployed catalogs/models are listed and picked interactively, or an error lists them non-interactively
  modelId?: string;
  connectionFile?: FileInput;  // default: "connections.yaml"
  limit?: number;              // default: 200
  outputFile?: FileOutput;
  insecure?: boolean;
};

export async function atScaleListAggregates(p: AtScaleListAggregatesParams, o: LibraryOptions = {}) {
  const { params, flush, cleanup } = await resolveIO(p as Record<string, unknown>, {
    inputFiles: ["connectionFile"],
    outputFiles: ["outputFile"],
  });
  try {
    await run("atscale-list-aggregates", Object.assign({
      "connection-file": "connections.yaml",
      "limit": 200,
    }, cc2kebab(params)), o);
    await flush();
  } finally { cleanup(); }
}

export type AtScaleRebuildAggregatesParams = {
  atscaleConnectionName: string;
  catalogId?: string;   // when omitted (with modelId), deployed catalogs/models are listed and picked interactively, or an error lists them non-interactively
  modelId?: string;
  connectionFile?: FileInput;  // default: "connections.yaml"
  fullBuild?: boolean;         // default: true
  insecure?: boolean;
};

export async function atScaleRebuildAggregates(p: AtScaleRebuildAggregatesParams, o: LibraryOptions = {}) {
  const { params, flush, cleanup } = await resolveIO(p as Record<string, unknown>, {
    inputFiles: ["connectionFile"],
  });
  try {
    await run("atscale-rebuild-aggregates", Object.assign({
      "connection-file": "connections.yaml",
      "full-build": true,
    }, cc2kebab(params)), o);
    await flush();
  } finally { cleanup(); }
}

export type AtScaleListAggregateBuildHistoryParams = {
  atscaleConnectionName: string;
  catalogId?: string;   // when omitted (with modelId), deployed catalogs/models are listed and picked interactively, or an error lists them non-interactively
  modelId?: string;
  connectionFile?: FileInput;  // default: "connections.yaml"
  limit?: number;              // default: 20
  insecure?: boolean;
};

export async function atScaleListAggregateBuildHistory(p: AtScaleListAggregateBuildHistoryParams, o: LibraryOptions = {}) {
  const { params, flush, cleanup } = await resolveIO(p as Record<string, unknown>, {
    inputFiles: ["connectionFile"],
  });
  try {
    await run("atscale-list-aggregate-build-history", Object.assign({
      "connection-file": "connections.yaml",
      "limit": 20,
    }, cc2kebab(params)), o);
    await flush();
  } finally { cleanup(); }
}

export type AtScaleExportAggregatesParams = {
  atscaleConnectionName: string;
  catalogId?: string;   // when omitted (with modelId), deployed catalogs/models are listed and picked interactively, or an error lists them non-interactively
  modelId?: string;
  connectionFile?: FileInput;  // default: "connections.yaml"
  outputFile?: FileOutput;     // default: aggregates-export-<catalog-id>-<model-id>.json
  insecure?: boolean;
};

export async function atScaleExportAggregates(p: AtScaleExportAggregatesParams, o: LibraryOptions = {}) {
  const { params, flush, cleanup } = await resolveIO(p as Record<string, unknown>, {
    inputFiles: ["connectionFile"],
    outputFiles: ["outputFile"],
  });
  try {
    await run("atscale-export-aggregates", Object.assign({
      "connection-file": "connections.yaml",
    }, cc2kebab(params)), o);
    await flush();
  } finally { cleanup(); }
}

export type AtScaleImportAggregatesParams = {
  atscaleConnectionName: string;
  inputFile: FileInput;
  catalogId?: string;   // when omitted (with modelId), deployed catalogs/models are listed and picked interactively, or an error lists them non-interactively
  modelId?: string;
  sourceAtscaleConnectionName?: string;  // source instance the export came from; only consulted when the input file has no embedded _psUtils.sourceObjectNames
  connectionFile?: FileInput;  // default: "connections.yaml"
  connectionRemap?: string;    // comma-separated originalConnId:newConnId pairs; manual override, connections are otherwise remapped automatically
  importDistributionKey?: boolean;  // default: true
  importPartitionKeys?: boolean;    // default: true
  importReplication?: boolean;      // default: true
  insecure?: boolean;
};

export async function atScaleImportAggregates(p: AtScaleImportAggregatesParams, o: LibraryOptions = {}) {
  const { params, flush, cleanup } = await resolveIO(p as Record<string, unknown>, {
    inputFiles: ["connectionFile", "inputFile"],
  });
  try {
    await run("atscale-import-aggregates", Object.assign({
      "connection-file": "connections.yaml",
      "import-distribution-key": true,
      "import-partition-keys": true,
      "import-replication": true,
    }, cc2kebab(params)), o);
    await flush();
  } finally { cleanup(); }
}

// ── Utilities ─────────────────────────────────────────────────────────────────

export type VersionParams = Record<string, never>;

export async function version(p: VersionParams = {} as VersionParams, o: LibraryOptions = {}) {
  await run("version", cc2kebab(p as Record<string, unknown>), o);
}

// ── Web Services ──────────────────────────────────────────────────────────────

export type ExecuteWebServicesParams = {
  port?: number;   // default: 4000
  host?: string;   // default: "localhost"
};

/**
 * Starts an HTTP server (GraphQL + REST) and returns a Promise that never
 * resolves under normal operation — the process must be killed to stop it.
 */
export async function executeWebServices(p: ExecuteWebServicesParams = {}, o: LibraryOptions = {}) {
  await run("execute-web-services", Object.assign({
    port: 4000,
    host: "localhost",
  }, cc2kebab(p as Record<string, unknown>)), o);
}
