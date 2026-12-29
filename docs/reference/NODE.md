# @atscale-ps/ps-utils — Node.js Library API

Typed Node.js API that wraps every CLI operation as an `async` function. Install once, call from any TypeScript or JavaScript project.

## Installation

```bash
npm install @atscale-ps/ps-utils
```

## Quick Start

```typescript
import { generateSMLFromConnection } from "@atscale-ps/ps-utils";

await generateSMLFromConnection({
  connectionName: "snow_prod",
  modelName:      "Sales",
  outputDir:      "./sml-output",
  // connectionFile and smlConfigFile have library defaults — omit to use them
});
```

## LibraryOptions

Every function accepts an optional second argument:

```typescript
interface LibraryOptions {
  logger?: Logger;   // custom logger; defaults to the same console logger as the CLI
}
```

`Logger` and `LoggerOptions` are also exported if you need to construct a logger manually:

```typescript
import { buildLogger } from "@atscale-ps/ps-utils";
const logger = buildLogger({ verbose: true, logfile: "run.log" });
```

## Parameters

All parameters use **camelCase** keys. Fields marked **Optional** in the table below may be omitted; the library supplies the listed default at runtime.

## Stream Support

Every file and directory parameter accepts a Node.js stream in place of a path. Four type aliases are exported:

```typescript
import type { FileInput, DirInput, FileOutput, DirOutput } from "@atscale-ps/ps-utils";
```

| Type | Definition | Usage |
|---|---|---|
| `FileInput` | `string \| Readable` | Input file: pass a path **or** a `Readable` of the file's contents |
| `DirInput` | `string \| Readable` | Input directory: pass a path **or** a `Readable` of a ZIP archive |
| `FileOutput` | `string \| Writable` | Output file: pass a path **or** a `Writable` that receives the file's contents |
| `DirOutput` | `string \| Writable` | Output directory: pass a path **or** a `Writable` that receives a ZIP archive |

**Example — pipe SML output directly to a ZIP stream:**

```typescript
import { createWriteStream } from "node:fs";
import { generateSMLFromConnection } from "@atscale-ps/ps-utils";

const zip = createWriteStream("sml-output.zip");
await generateSMLFromConnection({
  connectionName: "snow_prod",
  modelName:      "Sales",
  outputDir:      zip,   // Writable → receives a ZIP of the generated SML directory
});
```

**`generateSharedModelPlan` — special ZIP input:**

The `inputDirs` parameter normally takes a comma-separated string of paths. When a `Readable` ZIP is passed instead, the top-level folders inside the archive become the directory list automatically.

---

## Table of Contents

- [Model Extraction](#model-extraction)
  - [`extractModelFromAtScale`](#extractmodelfromatscale)
  - [`extractModelFromSML`](#extractmodelfromsml)
- [SML Creation and Manipulation](#sml-creation-and-manipulation)
  - [`executeSQLOnConnection`](#executesqlonconnection)
  - [`extractDDLFromConnection`](#extractddlfromconnection)
  - [`generateSMLFromConnection`](#generatesmlfromconnection)
  - [`generateSMLFromDDL`](#generatesmlfromddl)
  - [`generateSMLFromXML`](#generatesmlfromxml)
  - [`generateSMLFromBundle`](#generatesmlfrombundle)
  - [`generateSMLFromTabular`](#generatesmlfromtabular)
  - [`analyzePowerBIDaxGaps`](#analyzepowerbidaxgaps)
  - [`rebindPowerBIToAtScale`](#rebindpowerbitoatscale)
  - [`rebindExcelToAtScale`](#rebindexceltoatscale)
  - [`rebindTableauToAtScale`](#rebindtableautoatscale)
  - [`rebindReportsToAtScale`](#rebindreportstoatscale)
  - [`analyzeTableauHiveGaps`](#analyzetableauhivegaps)
  - [`generateSMLFromSsasMultidimensional`](#generatesmlfromssasmultidimensional)
  - [`generateReportFromXML`](#generatereportfromxml)
  - [`generateReportFromSML`](#generatereportfromsml)
  - [`generateDCCubeFromSML`](#generatedccubefromsml)
  - [`generateSharedModelPlan`](#generatesharedmodelplan)
  - [`applySharedModelPlanOption`](#applysharedmodelplanoption)
  - [`applyStyleToSML`](#applystyletosml)
  - [`generateSMLDocs`](#generatesmldocs)
  - [`cleanUnusedSMLObjects`](#cleanunusedsmlobjects)
  - [`generateDDLFromAtScale`](#generateddlfromatscale)
  - [`generateMetricsFromModel`](#generatemetricsfrommodel)
  - [`echoConnectionMetadata`](#echoconnectionmetadata)
- [Synthetic Data Generation](#synthetic-data-generation)
  - [`extractDataShapeFromConnection`](#extractdatashapefromconnection)
  - [`generateDDLFromDataShape`](#generateddlfromdatashape)
  - [`generateDataFromDataShape`](#generatedatafromdatashape)
  - [`generateDataFromDataShapeToConnection`](#generatedatafromdatashapetoconnection)
- [Visualization and Namespace Processing](#visualization-and-namespace-processing)
  - [`generateNamespaceFromModel`](#generatenamespacefrommodel)
  - [`generateTableauFromNamespace`](#generatetableaufromnamespace)
  - [`generateExcelFromNamespace`](#generateexcelfromnamespace)
  - [`generatePowerBIFromNamespace`](#generatepowerbifromnamespace)
  - [`generateReportsFromSML`](#generatereportsfromsml)
  - [`generateNotebookFromConnection`](#generatenotebookfromconnection)
- [Testing / Query Processing](#testing--query-processing)
  - [`generateQueriesFromSML`](#generatequeriesfromsml)
  - [`generateQueriesFromModel`](#generatequeriesfrommodel)
  - [`extractQueryStatsFromAtScale`](#extractquerystatsfromatscale)
  - [`extractQueriesFromAtScale`](#extractqueriesfromatscale)
  - [`executeAtScaleQueryHarness`](#executeatscalequeryharness)
  - [`executeQueryOnConnection`](#executequeryonconnection)
  - [`generateEnhancedQueryResults`](#generateenhancedqueryresults)
  - [`executeRunAnalysis`](#executerunanalysis)
- [AtScale Config](#atscale-config)
  - [`generateAtScaleInstallYaml`](#generateatscaleinstallyaml)
  - [`atScaleListDataSources`](#atscalelistdatasources)
  - [`atScaleCreateDataSource`](#atscalecreatedatasource)
  - [`atScaleListRepos`](#atscalelistrepos)
  - [`atScaleCreateRepo`](#atscalecreaterepo)
  - [`atScaleListDeployments`](#atscalelistdeployments)
  - [`atScaleDeployCatalog`](#atscaledeploycatalog)
  - [`atScaleListModelErrors`](#atscalelistmodelerrors)
  - [`getDsoCount`](#getdsocount)
- [Aggregate Management](#aggregate-management)
  - [`atScaleListAggregates`](#atscalelistaggregates)
  - [`atScaleRebuildAggregates`](#atscalerebuildaggregates)
  - [`atScaleListAggregateBuildHistory`](#atscalelistaggregatebuildhistory)
  - [`atScaleExportAggregates`](#atscaleexportaggregates)
  - [`atScaleImportAggregates`](#atscaleimportaggregates)
- [Web Services](#web-services)
  - [`executeWebServices`](#executewebservices)
- [Utilities](#utilities)
  - [`version`](#version)

---

## Operations

#### Model Extraction

### `extractModelFromAtScale`

[↑ Table of Contents](#table-of-contents)

Connects to a live AtScale instance and extracts a model's metrics and dimension hierarchies into a `model.yaml` file.

```typescript
import { extractModelFromAtScale } from "@atscale-ps/ps-utils";

await extractModelFromAtScale({
  model:            "Sales",
  connectionFile:   "connections.yaml",
  connectionName:   "ats_prod",
  outputModelFile:  "./model.yaml",
});
```

```typescript
function extractModelFromAtScale(
  params: ExtractModelFromAtScaleParams,
  options?: LibraryOptions
): Promise<void>
```

| Key | Type | Required | Default | Description |
|---|---|---|---|---|
| `model` | `string` | Yes | | AtScale model/cube name |
| `connectionFile` | `FileInput` | Yes | | Path to connections file, or a `Readable` of its contents |
| `connectionName` | `string` | Yes | | Connection name in the file |
| `outputModelFile` | `FileOutput` | No | | Output path for model YAML, or a `Writable` to receive it (stdout if omitted) |

---

### `extractModelFromSML`

[↑ Table of Contents](#table-of-contents)

Reads a local SML directory and outputs a `model.yaml` in the same format as `extractModelFromAtScale`. Use when no live AtScale connection is available.

```typescript
import { extractModelFromSML } from "@atscale-ps/ps-utils";

await extractModelFromSML({
  smlDir:          "./sml-output",
  outputModelFile: "./model.yaml",
});
```

```typescript
function extractModelFromSML(
  params: ExtractModelFromSMLParams,
  options?: LibraryOptions
): Promise<void>
```

| Key | Type | Required | Default | Description |
|---|---|---|---|---|
| `smlDir` | `DirInput` | Yes | | Path to SML directory, or a `Readable` ZIP archive of it |
| `modelName` | `string` | No | | Model label or `unique_name` to extract (first found if omitted) |
| `connectionName` | `string` | No | | Override the `data_source` connection name |
| `outputModelFile` | `FileOutput` | No | | Output path for model YAML, or a `Writable` to receive it |

---

#### SML Creation and Manipulation

### `executeSQLOnConnection`

[↑ Table of Contents](#table-of-contents)

Reads a SQL file and executes each statement against a named database connection.

```typescript
import { executeSQLOnConnection } from "@atscale-ps/ps-utils";

await executeSQLOnConnection({
  sqlFile:        "./schema.sql",
  connectionName: "snow_prod",
});
```

```typescript
function executeSQLOnConnection(
  params: ExecuteSQLOnConnectionParams,
  options?: LibraryOptions
): Promise<void>
```

| Key | Type | Required | Default | Description |
|---|---|---|---|---|
| `sqlFile` | `FileInput` | Yes | | Path to SQL file, or a `Readable` of its contents |
| `connectionName` | `string` | Yes | | Connection name in the file |
| `connectionFile` | `FileInput` | No | `"connections.yaml"` | Path to connections file, or a `Readable` of its contents |
| `onError` | `string` | No | `"stop"` | `stop` halts on first failure; `continue` logs and proceeds |
| `dryRun` | `boolean` | No | `false` | Print statements without executing |

---

### `extractDDLFromConnection`

[↑ Table of Contents](#table-of-contents)

Connects to a live database and writes `CREATE TABLE` DDL statements for each table in the target schema.

```typescript
import { extractDDLFromConnection } from "@atscale-ps/ps-utils";

await extractDDLFromConnection({
  connectionName: "snow_prod",
  schema:         "PUBLIC",
  outputFile:     "./schema.ddl",
});
```

```typescript
function extractDDLFromConnection(
  params: ExtractDDLFromConnectionParams,
  options?: LibraryOptions
): Promise<void>
```

| Key | Type | Required | Default | Description |
|---|---|---|---|---|
| `connectionName` | `string` | Yes | | Connection name in the file |
| `schema` | `string` | Yes | | Database schema to introspect |
| `connectionFile` | `FileInput` | No | `"connections.yaml"` | Path to connections file, or a `Readable` of its contents |
| `tables` | `string` | No | | Comma-separated table names or wildcard patterns |
| `outputFile` | `FileOutput` | No | | Output path for DDL, or a `Writable` to receive it (stdout if omitted) |

---

### `generateSMLFromConnection`

[↑ Table of Contents](#table-of-contents)

Connects to a live database, introspects its schema, and writes a complete set of AtScale SML files.

```typescript
import { generateSMLFromConnection } from "@atscale-ps/ps-utils";

await generateSMLFromConnection({
  connectionName: "snow_prod",
  modelName:      "Sales",
  outputDir:      "./sml-output",
});
```

```typescript
function generateSMLFromConnection(
  params: GenerateSMLFromConnectionParams,
  options?: LibraryOptions
): Promise<void>
```

| Key | Type | Required | Default | Description |
|---|---|---|---|---|
| `connectionName` | `string` | Yes | | Connection name in the file |
| `modelName` | `string` | Yes | | Name for the generated semantic model |
| `outputDir` | `DirOutput` | Yes | | Directory where SML files will be written, or a `Writable` to receive a ZIP |
| `connectionFile` | `FileInput` | No | `"connections.yaml"` | Path to connections file, or a `Readable` of its contents |
| `smlConfigFile` | `FileInput` | No | `"sml.style.yaml"` | Path to SML style configuration file, or a `Readable` of its contents |
| `schema` | `string` | No | | Override schema name (overrides connection config) |
| `catalogName` | `string` | No | | Catalog display name (defaults to `modelName`) |
| `piiSeverity` | `string` | No | | PII exclusion level: `HIGH`, `MEDIUM`, `LOW`, or `none` |
| `modelMode` | `"new" \| "existing"` | No | | Compatibility policy used only when query-name collisions occur |
| `sampleSize` | `number` | No | | Max rows per table for type inference (default 250; 0 to disable) |
| `factTables` | `string` | No | | Comma-separated fact table names (overrides auto-classification) |
| `camelCaseFiles` | `boolean` | No | | Use camelCase for dataset/dimension filenames |
| `camelCaseMeasures` | `boolean` | No | | Use camelCase for metric labels (deprecated — use `labelStyle`) |
| `labelStyle` | `"title-case" \| "camel-case" \| "none"` | No | `"title-case"` | Label style for all SML object labels; overrides `camelCaseMeasures` |
| `minHierarchiesPerDim` | `number` | No | | Min hierarchies per dimension (default 1) |
| `maxHierarchiesPerDim` | `number` | No | | Max hierarchies per dimension (default 4) |

---

### `generateSMLFromDDL`

[↑ Table of Contents](#table-of-contents)

Parses a DDL file and generates a complete set of AtScale SML files without a live database connection.

```typescript
import { generateSMLFromDDL } from "@atscale-ps/ps-utils";

await generateSMLFromDDL({
  ddlFile:  "./schema.sql",
  outputDir: "./sml-output",
});
```

```typescript
function generateSMLFromDDL(
  params: GenerateSMLFromDDLParams,
  options?: LibraryOptions
): Promise<void>
```

| Key | Type | Required | Default | Description |
|---|---|---|---|---|
| `ddlFile` | `FileInput` | Yes | | Path to SQL DDL file, or a `Readable` of its contents |
| `outputDir` | `DirOutput` | Yes | | Directory where SML files will be written, or a `Writable` to receive a ZIP |
| `connectionName` | `string` | No | `"my_connection"` | Connection name embedded in generated SML |
| `smlConfigFile` | `FileInput` | No | `"sml.style.yaml"` | Path to SML style configuration file, or a `Readable` of its contents |
| `modelName` | `string` | No | | Model name (defaults to DDL filename stem) |
| `catalogName` | `string` | No | | Catalog display name |
| `piiSeverity` | `string` | No | | PII exclusion level |
| `modelMode` | `"new" \| "existing"` | No | | Compatibility policy used only when query-name collisions occur |
| `schema` | `string` | No | | Schema filter |
| `database` | `string` | No | | Database name to embed in connection file |
| `dialect` | `string` | No | | Database dialect (e.g. `snowflake`, `postgresql`) |
| `factTables` | `string` | No | | Comma-separated fact table names |
| `camelCaseFiles` | `boolean` | No | | Use camelCase for dataset/dimension filenames |
| `camelCaseMeasures` | `boolean` | No | | Use camelCase for metric labels (deprecated — use `labelStyle`) |
| `labelStyle` | `"title-case" \| "camel-case" \| "none"` | No | `"title-case"` | Label style for all SML object labels; overrides `camelCaseMeasures` |
| `minHierarchiesPerDim` | `number` | No | | Min hierarchies per dimension |
| `maxHierarchiesPerDim` | `number` | No | | Max hierarchies per dimension |

---

### `generateSMLFromXML`

[↑ Table of Contents](#table-of-contents)

Converts an AtScale XML project file to SML files.

```typescript
import { generateSMLFromXML } from "@atscale-ps/ps-utils";

await generateSMLFromXML({
  xmlFile:   "./project.xml",
  outputDir: "./sml-output",
});
```

```typescript
function generateSMLFromXML(
  params: GenerateSMLFromXMLParams,
  options?: LibraryOptions
): Promise<void>
```

| Key | Type | Required | Default | Description |
|---|---|---|---|---|
| `xmlFile` | `FileInput` | Yes | | Path to AtScale XML project file, or a `Readable` of its contents |
| `outputDir` | `DirOutput` | Yes | | Directory where SML files will be written, or a `Writable` to receive a ZIP |
| `connectionName` | `string` | No | | SML connection `unique_name` (auto-detected from XML if omitted) |
| `connectionType` | `string` | No | | Database dialect for the connection file |
| `catalogName` | `string` | No | | Override the catalog label |
| `connectionDb` | `string` | No | | Database name written into the connection file; when set, every dataset shares one connection instead of a separate connection per distinct database/schema pair found in the XML |
| `connectionSchema` | `string` | No | | Schema name written into the connection file; when set, every dataset shares one connection instead of a separate connection per distinct database/schema pair found in the XML |
| `modelMode` | `"new" \| "existing"` | No | | Compatibility policy used only when query-name collisions occur |

---

### `generateSMLFromBundle`

[↑ Table of Contents](#table-of-contents)

Converts every project inside one or more AtScale support bundles to SML, one repository per project, and writes `summary.csv` / `summary.md` in the output directory. Throws after attempting every project if any failed.

```typescript
import { generateSMLFromBundle } from "@atscale-ps/ps-utils";

await generateSMLFromBundle({
  bundles:   ["./customer-prod.zip", "./customer-dev"],
  outputDir: "./sml-out",
  modelMode: "new",
});
```

```typescript
function generateSMLFromBundle(
  params: GenerateSMLFromBundleParams,
  options?: LibraryOptions
): Promise<void>
```

| Key | Type | Required | Default | Description |
|---|---|---|---|---|
| `bundles` | `string[] \| string` | Yes | | Support bundle paths: the engine's support-bundle `.zip`, a directory containing `metadata/` or `metadata.zip`, or a zip of such a directory; an array or a comma-separated string |
| `outputDir` | `DirOutput` | Yes | | Directory for the per-project SML repositories and summary files, or a `Writable` to receive a ZIP |
| `force` | `boolean` | No | `false` | Re-convert projects whose output already exists |
| `org` | `string` | No | | Comma-separated organisation folders to include (installer bundles) |
| `connectionName` | `string` | No | | Connection `unique_name` to embed in generated files (auto-detected per XML if omitted) |
| `connectionType` | `string` | No | | Database dialect written to the connection files |
| `connectionDb` | `string` | No | | Database name written to the connection files |
| `connectionSchema` | `string` | No | | Schema name written to the connection files |
| `modelMode` | `"new" \| "existing"` | No | | Compatibility policy for query-name collisions; pass `new` for unattended runs |

---

### `generateSMLFromTabular`

[↑ Table of Contents](#table-of-contents)

Converts an SSAS Tabular model export (TMSL/XMLA `createOrReplace` JSON) to SML files, consolidating role-play dimension families and deferring complex DAX measures to `DEFERRED_MEASURES.md`.

Generated objects preserve their source `unique_name` wherever possible. Only a backing dataset whose source name conflicts with a dimension receives the technical suffix `<table>.dataset`; generated level, metric, and relationship references use the resolved dataset name without changing query-facing dimension identifiers.

```typescript
import { generateSMLFromTabular } from "@atscale-ps/ps-utils";

await generateSMLFromTabular({
  xmlaFile:  "./Model.xmla",
  warehouse: "Snowflake",
  database:  "MY_DB",
  schema:    "MY_SCHEMA",
  modelName: "my_model",
  outputDir: "./sml-output",
});
```

```typescript
function generateSMLFromTabular(
  params: GenerateSMLFromTabularParams,
  options?: LibraryOptions
): Promise<void>
```

| Key | Type | Required | Default | Description |
|---|---|---|---|---|
| `xmlaFile` | `FileInput` | Yes | | Path to the TMSL/XMLA export (`createOrReplace` / `create`) or `.bim`, or a `Readable` of its contents |
| `warehouse` | `"Snowflake" \| "Databricks" \| "BigQuery" \| "Postgres"` | Yes | | Target warehouse dialect |
| `database` | `string` | Yes | | Primary connection database/catalog name |
| `schema` | `string` | Yes | | Primary connection schema name |
| `modelName` | `string` | Yes | | SML `model_unique_name` |
| `outputDir` | `DirOutput` | Yes | | Directory where SML files will be written, or a `Writable` to receive a ZIP |
| `catalogName` | `string` | No | `{modelName}_catalog` | Override the catalog `unique_name` |
| `currency` | `string` | No | `"USD"` | Currency code used for currency-formatted metrics |
| `description` | `string` | No | | Optional catalog/model description override |
| `modelMode` | `"new" \| "existing"` | No | | Compatibility policy used only when query-name collisions occur |

---

### `analyzePowerBIDaxGaps`

[↑ Table of Contents](#table-of-contents)

Analyses a Power BI `.pbix` and reports which of its report-scoped DAX measures AtScale can evaluate, judging each against both the client-side and server-side DAX surfaces. No connection is required.

```typescript
import { analyzePowerBIDaxGaps } from "@atscale-ps/ps-utils";

await analyzePowerBIDaxGaps({
  pbixFile:  "./My Report.pbix",
  outputDir: "./gap-report",
});
```

```typescript
function analyzePowerBIDaxGaps(
  params: AnalyzePowerBIDaxGapsParams,
  options?: LibraryOptions
): Promise<void>
```

| Key | Type | Required | Default | Description |
|---|---|---|---|---|
| `pbixFile` | `FileInput` | Yes | | Path to the `.pbix` file, or a `Readable` of its contents |
| `outputDir` | `DirOutput` | Yes | | Directory where the gap report will be written, or a `Writable` to receive a ZIP |

---

### `rebindPowerBIToAtScale`

[↑ Table of Contents](#table-of-contents)

Moves a live-connected Power BI report from an SSAS Tabular model to an AtScale model: points the connection at AtScale and renames every field reference to the AtScale attribute or measure that holds the same data. Writes the rebound `.pbix`, a field mapping CSV and a before-vs-after report.

```typescript
import { rebindPowerBIToAtScale } from "@atscale-ps/ps-utils";

await rebindPowerBIToAtScale({
  pbixFile:        "./Sales Overview.pbix",
  smlDir:          "./sml",
  xmlaServer:      "https://atscale.example.com/engine/xmla",
  sourceModelFile: "./Sales.bim",
});
```

```typescript
function rebindPowerBIToAtScale(
  params: RebindPowerBIToAtScaleParams,
  options?: LibraryOptions
): Promise<void>
```

| Key | Type | Required | Default | Description |
|---|---|---|---|---|
| `pbixFile` | `FileInput` | Yes | | Live-connected `.pbix` to rebind |
| `smlDir` | `DirInput` | Yes | | SML repository of the target model |
| `xmlaServer` | `string` | No | | AtScale XMLA endpoint for the report's Data Source; omit to keep the report's connection |
| `modelName` | `string` | No | | Model `unique_name`, when the repository holds several |
| `catalog` | `string` | No | catalog `unique_name` | Initial Catalog |
| `cube` | `string` | No | model `unique_name` | Cube |
| `powerbiConnectionType` | `string` | No | `"analysisServicesDatabaseLive"` | Or `"atScaleDatabaseLive"` |
| `sourceModelFile` | `FileInput` | No | | SSAS model definition(s) the report was built on: a file, a comma-separated list or a folder of `.bim` / TMSL exports |
| `overrideFile` | `FileInput` | No | | Mapping CSV with hand-filled targets |
| `measureEntity` | `string` | No | `"CubeMeasures"` | Entity holding the measures |
| `nameSource` | `string` | No | `"label"` | `"label"` or `"unique_name"` |
| `levelBinding` | `string` | No | `"hierarchy"` | `"hierarchy"` or `"column"`: how Power BI shows level attributes |
| `outputFile` | `string` | No | `<name> (AtScale).pbix` | Rebound report |
| `mappingOutputFile` | `string` | No | `<name> - field mapping.csv` | Field mapping |
| `reportOutputFile` | `string` | No | `<name> - rebinding report.md` | Before-vs-after report |

---

### `rebindExcelToAtScale`

[↑ Table of Contents](#table-of-contents)

Moves an Excel workbook connected to SSAS onto an AtScale model: renames every MDX name in its PivotTables, slicers, timelines, cube formulas and charts to the AtScale dimension, hierarchy, level or measure that holds the same data, and points the connection at AtScale. Writes the rebound workbook, a field mapping CSV and a report.

```typescript
import { rebindExcelToAtScale } from "@atscale-ps/ps-utils";

await rebindExcelToAtScale({
  excelFile:       "./Sales Pivot.xlsx",
  smlDir:          "./sml",
  xmlaServer:      "https://atscale.example.com/engine/xmla",
  sourceModelFile: "./Sales.bim",
});
```

```typescript
function rebindExcelToAtScale(
  params: RebindExcelToAtScaleParams,
  options?: LibraryOptions
): Promise<void>
```

| Key | Type | Required | Default | Description |
|---|---|---|---|---|
| `excelFile` | `FileInput` | Yes | | Workbook (`.xlsx` / `.xlsm`) connected to SSAS |
| `smlDir` | `DirInput` | Yes | | SML repository of the target model |
| `xmlaServer` | `string` | No | | AtScale XMLA endpoint; omit to keep the connection |
| `modelName` | `string` | No | | Model `unique_name`, when the repository holds several |
| `catalog` | `string` | No | catalog `unique_name` | Initial Catalog |
| `cube` | `string` | No | model `unique_name` | Cube |
| `sourceModelFile` | `string` | No | | SSAS model definition(s): a file, a comma-separated list or a folder |
| `overrideFile` | `FileInput` | No | | Mapping CSV with hand-filled targets |
| `nameSource` | `string` | No | `"unique_name"` | SML name written into MDX names: `"unique_name"` or `"label"` |
| `outputFile` | `string` | No | `<name> (AtScale).<ext>` | Rebound workbook |
| `mappingOutputFile` | `string` | No | `<name> - field mapping.csv` | Field mapping |
| `reportOutputFile` | `string` | No | `<name> - rebinding report.md` | Report |

---

### `rebindTableauToAtScale`

[↑ Table of Contents](#table-of-contents)

Moves a Tableau workbook (`.twb` / `.twbx`) whose data sources connect to SSAS (`msolap`) onto an AtScale model: data sources, shelves and filters are renamed and the connection's server, database and cube point at AtScale.

```typescript
import { rebindTableauToAtScale } from "@atscale-ps/ps-utils";

await rebindTableauToAtScale({
  tableauFile: "./Sales.twbx",
  smlDir:      "./sml",
  xmlaServer:  "https://atscale.example.com/engine/xmla",
});
```

```typescript
function rebindTableauToAtScale(
  params: RebindTableauToAtScaleParams,
  options?: LibraryOptions
): Promise<void>
```

| Key | Type | Required | Default | Description |
|---|---|---|---|---|
| `tableauFile` | `FileInput` | Yes | | Workbook (`.twb` / `.twbx`) with SSAS data sources |
| `smlDir` | `DirInput` | Yes | | SML repository of the target model |
| `xmlaServer` | `string` | No | | AtScale XMLA endpoint; omit to keep the connection |
| `modelName` | `string` | No | | Model `unique_name`, when the repository holds several |
| `catalog` | `string` | No | catalog `unique_name` | Initial Catalog |
| `cube` | `string` | No | model `unique_name` | Cube |
| `sourceModelFile` | `string` | No | | SSAS model definition(s): a file, a comma-separated list or a folder |
| `overrideFile` | `FileInput` | No | | Mapping CSV with hand-filled targets |
| `nameSource` | `string` | No | `"unique_name"` | SML name written into MDX names: `"unique_name"` or `"label"` |
| `outputFile` | `string` | No | `<name> (AtScale).<ext>` | Rebound workbook |
| `mappingOutputFile` | `string` | No | `<name> - field mapping.csv` | Field mapping |
| `reportOutputFile` | `string` | No | `<name> - rebinding report.md` | Report |

---

### `rebindReportsToAtScale`

[↑ Table of Contents](#table-of-contents)

Rebinds every Power BI, Excel and Tableau report in a folder from SSAS to one AtScale model and writes `REBIND_SUMMARY.md`, `override-template.csv` and `rebind-summary.json` beside the rebound reports.

```typescript
import { rebindReportsToAtScale } from "@atscale-ps/ps-utils";

await rebindReportsToAtScale({
  reports:         "./reports",
  smlDir:          "./sml",
  sourceModelFile: "./source-models",
  outputDir:       "./output/rebound",
});
```

```typescript
function rebindReportsToAtScale(
  params: RebindReportsToAtScaleParams,
  options?: LibraryOptions
): Promise<void>
```

| Key | Type | Required | Default | Description |
|---|---|---|---|---|
| `reports` | `string` | Yes | | A folder, a file, or a comma-separated list of reports |
| `smlDir` | `DirInput` | Yes | | SML repository of the target model |
| `xmlaServer` | `string` | No | | AtScale XMLA endpoint; omit to keep the connection |
| `modelName` | `string` | No | | Model `unique_name`, when the repository holds several |
| `catalog` | `string` | No | catalog `unique_name` | Initial Catalog |
| `cube` | `string` | No | model `unique_name` | Cube |
| `sourceModelFile` | `string` | No | | SSAS model definition(s): a file, a comma-separated list or a folder |
| `overrideFile` | `FileInput` | No | | Mapping CSV with hand-filled targets |
| `powerbiNameSource` | `string` | No | `"label"` | SML name Power BI shows |
| `mdxNameSource` | `string` | No | `"unique_name"` | SML name written into Excel / Tableau MDX names |
| `outputDir` | `string` | No | `atscale` beside the first input | Folder for the results |

---

### `analyzeTableauHiveGaps`

[↑ Table of Contents](#table-of-contents)

Scans Tableau workbooks and data sources for the Hive thrift (port `11111`) → PGWire (port `15432`) switch and reports which files are affected, in validation-priority order, with the `RAWSQL_*`, custom SQL and Initial SQL that contains HiveQL. No connection is required.

```typescript
import { analyzeTableauHiveGaps } from "@atscale-ps/ps-utils";

await analyzeTableauHiveGaps({
  tableauPath: "./tableau-export",
  outputDir:   "./tableau-gap-report",
  atscaleHost: "atscale.example.com",
});
```

```typescript
function analyzeTableauHiveGaps(
  params: AnalyzeTableauHiveGapsParams,
  options?: LibraryOptions
): Promise<void>
```

| Key | Type | Required | Default | Description |
|---|---|---|---|---|
| `tableauPath` | `DirInput` | Yes | | A `.twb`/`.twbx`/`.tds`/`.tdsx` file or a directory of them |
| `outputDir` | `DirOutput` | Yes | | Directory where the gap report will be written, or a `Writable` to receive a ZIP |
| `atscaleHost` | `string` | No | | Only count connections whose server contains this text |
| `legacyPort` | `string` | No | `"11111"` | Legacy Hive thrift port |
| `pgwirePort` | `string` | No | `"15432"` | PGWire port, to recognise files already migrated |

---

### `generateSMLFromSsasMultidimensional`

[↑ Table of Contents](#table-of-contents)

Converts an SSAS Multidimensional (classic OLAP cube) XMLA export to SML files. Internally converts the XMLA to an AtScale project XML first, then reuses the same converter as `generateSMLFromXML`.

```typescript
import { generateSMLFromSsasMultidimensional } from "@atscale-ps/ps-utils";

await generateSMLFromSsasMultidimensional({
  xmlaFile:  "./Cube.xml",
  outputDir: "./sml-output",
});
```

```typescript
function generateSMLFromSsasMultidimensional(
  params: GenerateSMLFromSsasMultidimensionalParams,
  options?: LibraryOptions
): Promise<void>
```

| Key | Type | Required | Default | Description |
|---|---|---|---|---|
| `xmlaFile` | `FileInput` | Yes | | Path to the SSAS Multidimensional XMLA export, or a `Readable` of its contents |
| `outputDir` | `DirOutput` | Yes | | Directory where SML files will be written, or a `Writable` to receive a ZIP |
| `catalogName` | `string` | No | Derived from the XMLA file | Override the catalog label |
| `connectionType` | `string` | No | | Database dialect for the connection file |
| `connectionDb` | `string` | No | | Database name written into the connection file |
| `connectionSchema` | `string` | No | | Schema name written into the connection file |
| `modelMode` | `"new" \| "existing"` | No | | Compatibility policy used only when query-name collisions occur |

---

### `generateReportFromXML`

[↑ Table of Contents](#table-of-contents)

Reads an AtScale XML project file and writes a single, human-readable Markdown report describing every object found in the model as-is — connections, datasets, the fact-to-dimension join graph, the schema-level attribute library, dimensions (including every scope a name is defined in, to surface cross-cube naming collisions), cubes (measures, calculated members, User Defined Aggregates, named sets, KPIs, drillthrough), and the schema-level calculated-member formula library.

```typescript
import { generateReportFromXML } from "@atscale-ps/ps-utils";

await generateReportFromXML({
  xmlFile:    "./project.xml",
  outputFile: "./project-report.md",
});
```

```typescript
function generateReportFromXML(
  params: GenerateReportFromXMLParams,
  options?: LibraryOptions
): Promise<void>
```

| Key | Type | Required | Default | Description |
|---|---|---|---|---|
| `xmlFile` | `FileInput` | Yes | | Path to AtScale XML project file, or a `Readable` of its contents |
| `outputFile` | `FileOutput` | No | | Output path for the Markdown report, or a `Writable` to receive it (stdout if omitted) |
| `title` | `string` | No | | H1 title for the report (defaults to the XML schema name) |

---

### `generateReportFromSML`

[↑ Table of Contents](#table-of-contents)

Reads an SML directory and writes a single, human-readable Markdown report describing every object found in the model as-is — connections, datasets, the fact-to-dimension join graph, dimensions (hierarchies, levels, secondary attributes, snowflake/embedded joins), models (relationships, metrics used, calculations used, degenerate dimensions, perspectives, aggregates, overrides, drillthrough), the metrics library, the calculations library, and security — followed by a Model Mapping section (metrics, fact-to-dimension relationships, dimension attributes, metric coverage per model) and catalog-wide Issues and Recommendations. Mirrors `generateReportFromXML`'s report shape, sourced from an SML directory instead of an AtScale XML project file.

```typescript
import { generateReportFromSML } from "@atscale-ps/ps-utils";

await generateReportFromSML({
  smlDir:     "./sml-output",
  outputFile: "./sml-report.md",
});
```

```typescript
function generateReportFromSML(
  params: GenerateReportFromSMLParams,
  options?: LibraryOptions
): Promise<void>
```

| Key | Type | Required | Default | Description |
|---|---|---|---|---|
| `smlDir` | `DirInput` | Yes | | Path to the SML directory to report on, or a `Readable` ZIP of its contents |
| `outputFile` | `FileOutput` | No | | Output path for the Markdown report, or a `Writable` to receive it (stdout if omitted) |
| `title` | `string` | No | | H1 title for the report (defaults to the catalog label / `unique_name`) |

---

### `generateDCCubeFromSML`

[↑ Table of Contents](#table-of-contents)

Reads an SML directory and generates a **Data Catalog Cube**: a small AtScale model whose rows are every model / metric / fact join / dimension / attribute path in the directory. Deployed with the catalog, it lets BI users browse which metrics can be sliced by which attributes, and through which fact join keys, from Tableau, Excel or Power BI. Run it as the next step after `generateReportFromSML`.

```typescript
import { generateReportFromSML, generateDCCubeFromSML } from "@atscale-ps/ps-utils";

await generateReportFromSML({ smlDir: "./sml", outputFile: "./sml-report.md" });
await generateDCCubeFromSML({ smlDir: "./sml" });
```

```typescript
function generateDCCubeFromSML(
  params: GenerateDCCubeFromSMLParams,
  options?: LibraryOptions
): Promise<void>
```

| Key | Type | Required | Default | Description |
|---|---|---|---|---|
| `smlDir` | `string` | Yes | | Path to the SML directory to catalog |
| `outputDir` | `string` | No | `smlDir` | Directory the cube's SML files are written into |
| `connectionId` | `string` | No | first fact dataset's connection | SML connection `unique_name` for the catalog dataset |
| `datasetTable` | `string` | No | | Physical table for the catalog dataset. Omit to embed the rows as an inline `VALUES` query |
| `schema` | `string` | No | the connection's `schema` | Schema the SQL script creates its tables in |
| `includeMappingDatasets` | `boolean` | No | `true` | Also write the five mapping tables as SML query datasets |
| `csvOutputFile` | `string` | No | `"data_catalog/data_catalog_relationships.csv"` | Catalog rows as CSV; relative paths are written inside `outputDir` |
| `mappingOutputDir` | `string` | No | `"data_catalog/mapping"` | Directory for the mapping tables as CSV |
| `sqlOutputFile` | `string` | No | `"data_catalog/data_catalog.sql"` | SQL script that creates and loads all six tables |

---

### `generateSharedModelPlan`

[↑ Table of Contents](#table-of-contents)

Analyses two or more SML output directories and writes a `RECOMMENDATION.md` plus option YAML files describing how to consolidate shared dimensions, datasets, and models.

```typescript
import { generateSharedModelPlan } from "@atscale-ps/ps-utils";

await generateSharedModelPlan({
  inputDirs: "./project-a/sml,./project-b/sml",
  outputDir: "./shared-plan",
});
```

```typescript
function generateSharedModelPlan(
  params: GenerateSharedModelPlanParams,
  options?: LibraryOptions
): Promise<void>
```

| Key | Type | Required | Default | Description |
|---|---|---|---|---|
| `inputDirs` | `DirInput` | Yes | | Comma-separated SML directories to analyse, or a `Readable` ZIP whose top-level folders become the list |
| `outputDir` | `DirOutput` | Yes | | Output directory for `RECOMMENDATION.md` and option YAML files, or a `Writable` to receive a ZIP |
| `threshold` | `number` | No | `0.5` | Similarity threshold 0–1; lower surfaces more options |
| `maxPerSubject` | `number` | No | `3` | Maximum recommendations per subject entity (dataset, dimension, or model pair); prevents flooding output with near-duplicate options for the same entity |

---

### `applySharedModelPlanOption`

[↑ Table of Contents](#table-of-contents)

Applies a `generateSharedModelPlan` recommendation YAML to produce shared SML files.

```typescript
import { applySharedModelPlanOption } from "@atscale-ps/ps-utils";

await applySharedModelPlanOption({
  planFile:  "./shared-plan/option-1.yml",
  sharedDir: "./shared",
});
```

```typescript
function applySharedModelPlanOption(
  params: ApplySharedModelPlanOptionParams,
  options?: LibraryOptions
): Promise<void>
```

| Key | Type | Required | Default | Description |
|---|---|---|---|---|
| `planFile` | `FileInput` | Yes | | Path to option YAML produced by `generateSharedModelPlan`, or a `Readable` of its contents |
| `sharedDir` | `DirOutput` | Yes | | Base directory for shared output files, or a `Writable` to receive a ZIP |
| `removeSources` | `boolean` | No | `false` | Delete local source files after writing shared version |
| `dryRun` | `boolean` | No | `false` | Print all actions without writing or deleting files |

---

### `applyStyleToSML`

[↑ Table of Contents](#table-of-contents)

Re-applies display labels to an existing SML directory using a style config. Updates `label` fields in datasets, dimensions, and metrics YAML files in-place, and writes `STYLE.md` and `STYLE_CHANGES.md`.

```typescript
import { applyStyleToSML } from "@atscale-ps/ps-utils";

await applyStyleToSML({
  smlDir: "./sml-output",
});
```

```typescript
function applyStyleToSML(
  params: ApplyStyleToSMLParams,
  options?: LibraryOptions
): Promise<void>
```

| Key | Type | Required | Default | Description |
|---|---|---|---|---|
| `smlDir` | `string` | Yes | | Path to the SML directory to update. Files are rewritten in place, so a path is required rather than a stream |
| `smlConfigFile` | `FileInput` | No | `"<smlDir>/sml.style.yaml"` | Path to SML style configuration file, or a `Readable` of its contents |
| `labelStyle` | `"title-case" \| "camel-case" \| "none"` | No | `"title-case"` | Label style for all SML object labels; overrides `camelCaseMeasures` |
| `catalogName` | `string` | No | | Catalog display name for `STYLE.md` |

---

### `generateSMLDocs`

[↑ Table of Contents](#table-of-contents)

Reads an SML directory and generates a single Markdown reference of every SML object — catalog, connections, datasets (fact vs dimension), dimensions (hierarchies, levels, level attributes, secondary attributes, snowflake/embedded joins), models (fact→dimension relationships with a Mermaid diagram, metric references, degenerate dimensions, perspectives, aggregates, overrides, drillthrough), metrics, calculations, and any security objects.

```typescript
import { generateSMLDocs } from "@atscale/ps-utils";

await generateSMLDocs({
  smlDir: "./sml-output",
});
```

```typescript
function generateSMLDocs(
  params: GenerateSMLDocsParams,
  options?: LibraryOptions
): Promise<void>
```

| Key | Type | Required | Default | Description |
|---|---|---|---|---|
| `smlDir` | `DirInput` | Yes | | Path to the SML directory to document, or a `Readable` ZIP archive of it |
| `outputFile` | `string` | No | `"README.md"` | Output Markdown file. A relative path is written inside `smlDir`; an absolute path is used as-is. |
| `title` | `string` | No | | H1 title for the document. Defaults to the catalog label / `unique_name`. |

---

### `cleanUnusedSMLObjects`

[↑ Table of Contents](#table-of-contents)

Reads an SML directory and reports every connection, dataset, dimension, metric, and calculation that no model reaches — directly, or transitively through a dimension's own level attributes, secondary attributes, or snowflake relationships. A structural check (is the object wired into a model at all), not a usage audit (has it actually been queried against a live instance) — joining `extractQueryStatsFromAtScale`'s occurrence data against these `unique_name`s for a genuine usage-based pass is a natural next step, not implemented here. Defaults to a preview: nothing is deleted unless `apply` is `true`. Always review the report first — the analysis can't see `row_security` references or cross-references from an object type it doesn't recognize.

```typescript
import { cleanUnusedSMLObjects } from "@atscale-ps/ps-utils";

await cleanUnusedSMLObjects({
  smlDir: "./sml-output",
  apply: false,
});
```

```typescript
function cleanUnusedSMLObjects(
  params: CleanUnusedSMLObjectsParams,
  options?: LibraryOptions
): Promise<void>
```

| Key | Type | Required | Default | Description |
|---|---|---|---|---|
| `smlDir` | `DirInput` | Yes | | Path to the SML directory to clean, or a `Readable` ZIP archive of it |
| `apply` | `boolean` | No | `false` | Actually delete the unused files. Defaults to a preview-only report. |
| `outputFile` | `FileOutput` | No | | Output path for the Markdown report, or a `Writable` to receive it (stdout if omitted) |
| `title` | `string` | No | | H1 title for the report. Defaults to the catalog label / `unique_name`. |

---

### `generateDDLFromAtScale`

[↑ Table of Contents](#table-of-contents)

Generates `CREATE TABLE` DDL by reading table metadata from an AtScale data source via the REST API.

```typescript
import { generateDDLFromAtScale } from "@atscale-ps/ps-utils";

await generateDDLFromAtScale({
  atscaleConnectionName: "ats_prod",
  dataSourceName:        "snow_prod_ds",
  database:              "MY_DB",
  schema:                "PUBLIC",
});
```

```typescript
function generateDDLFromAtScale(
  params: GenerateDDLFromAtScaleParams,
  options?: LibraryOptions
): Promise<void>
```

| Key | Type | Required | Default | Description |
|---|---|---|---|---|
| `atscaleConnectionName` | `string` | Yes | | AtScale connection entry (must have an `atscale:` block) |
| `dataSourceName` | `string` | Yes | | Data source name as registered in AtScale |
| `database` | `string` | Yes | | Database (catalog) name |
| `schema` | `string` | Yes | | Schema name |
| `connectionFile` | `FileInput` | No | `"connections.yaml"` | Path to connections file, or a `Readable` of its contents |
| `tables` | `string` | No | | Comma-separated table names or wildcard patterns |
| `outputFile` | `FileOutput` | No | | Output path for DDL, or a `Writable` to receive it (stdout if omitted) |
| `insecure` | `boolean` | No | | Skip TLS certificate verification |

---

### `generateMetricsFromModel`

[↑ Table of Contents](#table-of-contents)

Runs the analysis-suggestions engine against a `model.yaml` and outputs ranked metric combinations.

```typescript
import { generateMetricsFromModel } from "@atscale-ps/ps-utils";

await generateMetricsFromModel({
  modelFile: "./model.yaml",
});
```

```typescript
function generateMetricsFromModel(
  params: GenerateMetricsFromModelParams,
  options?: LibraryOptions
): Promise<void>
```

| Key | Type | Required | Default | Description |
|---|---|---|---|---|
| `modelFile` | `FileInput` | Yes | | Path to `model.yaml`, or a `Readable` of its contents |
| `smlConfigFile` | `FileInput` | No | `"sml.style.yaml"` | Path to SML style configuration file, or a `Readable` of its contents |
| `format` | `string` | No | `"text"` | Output format: `text` or `yaml` |
| `modelName` | `string` | No | | Model name when `model.yaml` contains multiple models |
| `maxSuggestions` | `number` | No | | Max suggestions to generate (default 25) |
| `minScore` | `number` | No | | Min relevance score 0–1 (default 0.5) |
| `includeTuples` | `boolean` | No | | Include multi-dimension suggestions |
| `outputFile` | `FileOutput` | No | | Output path, or a `Writable` to receive it (stdout if omitted) |

---

### `echoConnectionMetadata`

[↑ Table of Contents](#table-of-contents)

Prints schemas, tables, columns, and foreign keys for a database connection. Useful for verifying connection config.

```typescript
import { echoConnectionMetadata } from "@atscale-ps/ps-utils";

await echoConnectionMetadata({
  connectionName: "snow_prod",
});
```

```typescript
function echoConnectionMetadata(
  params: EchoConnectionMetadataParams,
  options?: LibraryOptions
): Promise<void>
```

| Key | Type | Required | Default | Description |
|---|---|---|---|---|
| `connectionName` | `string` | Yes | | Connection name in the file |
| `connectionFile` | `FileInput` | No | `"connections.yaml"` | Path to connections file, or a `Readable` of its contents |
| `schema` | `string` | No | | Override schema name for metadata queries |

---

#### Synthetic Data Generation

### `extractDataShapeFromConnection`

[↑ Table of Contents](#table-of-contents)

Profiles an existing database and writes a statistical fingerprint to `data-shape.yaml`.

```typescript
import { extractDataShapeFromConnection } from "@atscale-ps/ps-utils";

await extractDataShapeFromConnection({
  connectionName: "snow_prod",
  smlPath:        "./sml-output",
});
```

```typescript
function extractDataShapeFromConnection(
  params: ExtractDataShapeFromConnectionParams,
  options?: LibraryOptions
): Promise<void>
```

| Key | Type | Required | Default | Description |
|---|---|---|---|---|
| `connectionName` | `string` | Yes | | Connection name in the file |
| `smlPath` | `DirInput` | Yes | | Path to SML output directory or `model.yml`, or a `Readable` ZIP of the directory |
| `connectionFile` | `FileInput` | No | `"connections.yaml"` | Path to connections file, or a `Readable` of its contents |
| `outputFile` | `FileOutput` | No | `"data-shape.yaml"` | Output path for fingerprint, or a `Writable` to receive it |
| `targetFactRows` | `number` | No | `100000` | Target row sample for fact tables |
| `targetColumnRows` | `number` | No | `10000` | Target row sample for dimension tables |
| `tablesample` | `boolean` | No | `true` | Use `TABLESAMPLE` for faster sampling |
| `serial` | `boolean` | No | `false` | Profile dimensions one at a time instead of in parallel |
| `preserveMetadata` | `boolean` | No | `false` | Store original table and column names in the fingerprint so data generation creates tables matching the SML model schema |

---

### `generateDDLFromDataShape`

[↑ Table of Contents](#table-of-contents)

Generates `CREATE TABLE` DDL from a `data-shape.yaml` fingerprint.

```typescript
import { generateDDLFromDataShape } from "@atscale-ps/ps-utils";

await generateDDLFromDataShape({});  // all params have defaults
```

```typescript
function generateDDLFromDataShape(
  params: GenerateDDLFromDataShapeParams,
  options?: LibraryOptions
): Promise<void>
```

| Key | Type | Required | Default | Description |
|---|---|---|---|---|
| `inputFile` | `FileInput` | No | `"data-shape.yaml"` | Path to `data-shape.yaml`, or a `Readable` of its contents |
| `dialect` | `string` | No | `"ansi"` | SQL dialect: `ansi`, `postgresql`, `snowflake`, `mysql`, `bigquery`, `databricks` |
| `outputFile` | `FileOutput` | No | | Output path for DDL, or a `Writable` to receive it (stdout if omitted) |
| `preserveMetadata` | `boolean` | No | `false` | Use original table and column names from the fingerprint metadata block |

---

### `generateDataFromDataShape`

[↑ Table of Contents](#table-of-contents)

Generates synthetic CSV data from a `data-shape.yaml` fingerprint.

```typescript
import { generateDataFromDataShape } from "@atscale-ps/ps-utils";

await generateDataFromDataShape({});  // all params have defaults
```

```typescript
function generateDataFromDataShape(
  params: GenerateDataFromDataShapeParams,
  options?: LibraryOptions
): Promise<void>
```

| Key | Type | Required | Default | Description |
|---|---|---|---|---|
| `inputFile` | `FileInput` | No | `"data-shape.yaml"` | Path to `data-shape.yaml`, or a `Readable` of its contents |
| `outputDir` | `DirOutput` | No | `"data"` | Output directory for CSV files, or a `Writable` to receive a ZIP |
| `scaleFactor` | `number` | No | `1.0` | Scale factor for row counts |
| `seed` | `number` | No | | Random seed for reproducible output |
| `preserveMetadata` | `boolean` | No | `false` | Use original table and column names from the fingerprint metadata block |

---

### `generateDataFromDataShapeToConnection`

[↑ Table of Contents](#table-of-contents)

Generates synthetic data from a fingerprint and loads it directly into a target database.

```typescript
import { generateDataFromDataShapeToConnection } from "@atscale-ps/ps-utils";

await generateDataFromDataShapeToConnection({
  connectionName: "snow_target",
});
```

```typescript
function generateDataFromDataShapeToConnection(
  params: GenerateDataFromDataShapeToConnectionParams,
  options?: LibraryOptions
): Promise<void>
```

| Key | Type | Required | Default | Description |
|---|---|---|---|---|
| `connectionName` | `string` | Yes | | Connection name in the file |
| `inputFile` | `FileInput` | No | `"data-shape.yaml"` | Path to `data-shape.yaml`, or a `Readable` of its contents |
| `connectionFile` | `FileInput` | No | `"connections.yaml"` | Path to connections file, or a `Readable` of its contents |
| `scaleFactor` | `number` | No | `1.0` | Scale factor for row counts |
| `createTables` | `boolean` | No | `false` | Create tables before inserting |
| `dropIfExists` | `boolean` | No | `false` | Drop existing tables before creating |
| `dialect` | `string` | No | auto / `"ansi"` | SQL dialect. When omitted, read from the connection config (`sql.dialect`); falls back to `"ansi"` |
| `batchSize` | `number` | No | `500` | Insert batch size |
| `reportsDir` | `string` | No | `"_reports"` | Directory for load reports |
| `seed` | `number` | No | | Random seed for reproducible output |
| `schema` | `string` | No | | Target schema to qualify table names (a dataset on BigQuery; defaults to the connection's `sql.schema` there) |
| `preserveMetadata` | `boolean` | No | `false` | Use original table and column names from the fingerprint metadata block |

---

#### Visualization and Namespace Processing

### `generateNamespaceFromModel`

[↑ Table of Contents](#table-of-contents)

Generates a namespace YAML from a `model.yaml` file, enriched with analysis suggestions.

```typescript
import { generateNamespaceFromModel } from "@atscale-ps/ps-utils";

await generateNamespaceFromModel({
  modelFile:   "./model.yaml",
  outputFile:  "./analysis/namespace.yaml",
});
```

```typescript
function generateNamespaceFromModel(
  params: GenerateNamespaceFromModelParams,
  options?: LibraryOptions
): Promise<void>
```

| Key | Type | Required | Default | Description |
|---|---|---|---|---|
| `modelFile` | `FileInput` | Yes | | Path to `model.yaml`, or a `Readable` of its contents |
| `maxSuggestions` | `string` | No | `"25"` | Maximum analysis suggestions to generate |
| `minScore` | `string` | No | `"0.5"` | Minimum relevance score 0–1 |
| `modelName` | `string` | No | | Model name when `model.yaml` contains multiple models |
| `title` | `string` | No | | Workbook title |
| `outputFile` | `FileOutput` | No | | Output path for namespace YAML, or a `Writable` to receive it (stdout if omitted) |

---

### `generateTableauFromNamespace`

[↑ Table of Contents](#table-of-contents)

Generates a ready-to-open Tableau workbook from a namespace YAML.

```typescript
import { generateTableauFromNamespace } from "@atscale-ps/ps-utils";

await generateTableauFromNamespace({
  // all params have defaults — omit any you want to keep as default
  targetFile: "./output/sales.twb",
});
```

```typescript
function generateTableauFromNamespace(
  params: GenerateTableauFromNamespaceParams,
  options?: LibraryOptions
): Promise<void>
```

| Key | Type | Required | Default | Description |
|---|---|---|---|---|
| `namespaceFile` | `FileInput` | No | `"analysis/namespace.yaml"` | Path to namespace YAML, or a `Readable` of its contents |
| `connectionFile` | `FileInput` | No | `"connections.yaml"` | Path to connections file, or a `Readable` of its contents |
| `modelFile` | `FileInput` | No | `"model.yaml"` | Path to `model.yaml`, or a `Readable` of its contents |
| `targetFile` | `FileOutput` | No | `"tableau.twb"` | Output path for the workbook, or a `Writable` to receive it |
| `tableauVersion` | `string` | No | `"2025"` | Target Tableau version |
| `connectionName` | `string` | No | `"default"` | Connection name |
| `aliasesFile` | `FileInput` | No | | Optional aliases YAML path, or a `Readable` of its contents |

---

### `generateExcelFromNamespace`

[↑ Table of Contents](#table-of-contents)

Generates an Excel workbook with OLAP pivot tables from a namespace YAML.

```typescript
import { generateExcelFromNamespace } from "@atscale-ps/ps-utils";

await generateExcelFromNamespace({
  targetFile: "./output/sales.xlsx",
});
```

```typescript
function generateExcelFromNamespace(
  params: GenerateExcelFromNamespaceParams,
  options?: LibraryOptions
): Promise<void>
```

| Key | Type | Required | Default | Description |
|---|---|---|---|---|
| `namespaceFile` | `FileInput` | No | `"analysis/namespace.yaml"` | Path to namespace YAML, or a `Readable` of its contents |
| `connectionFile` | `FileInput` | No | `"connections.yaml"` | Path to connections file, or a `Readable` of its contents |
| `modelFile` | `FileInput` | No | `"model.yaml"` | Path to `model.yaml`, or a `Readable` of its contents |
| `targetFile` | `FileOutput` | No | `"analysis/workbook.xlsx"` | Output path for the workbook, or a `Writable` to receive it |
| `connectionName` | `string` | No | `"default"` | Connection name |
| `aliasesFile` | `FileInput` | No | | Optional aliases YAML path, or a `Readable` of its contents |

---

### `generatePowerBIFromNamespace`

[↑ Table of Contents](#table-of-contents)

Generates a Power BI project folder (`.pbip`) from a namespace YAML and a model YAML. The output can be opened directly in Power BI Desktop.

```typescript
import { generatePowerBIFromNamespace } from "@atscale-ps/ps-utils";

await generatePowerBIFromNamespace({
  targetFolder: "./output/powerbi",
});
```

```typescript
function generatePowerBIFromNamespace(
  params: GeneratePowerBIFromNamespaceParams,
  options?: LibraryOptions
): Promise<void>
```

| Key | Type | Required | Default | Description |
|---|---|---|---|---|
| `namespaceFile` | `FileInput` | No | `"analysis/namespace.yaml"` | Path to namespace YAML, or a `Readable` of its contents |
| `connectionFile` | `FileInput` | No | `"connections.yaml"` | Path to connections file, or a `Readable` of its contents |
| `modelFile` | `FileInput` | No | `"model.yaml"` | Path to `model.yaml`, or a `Readable` of its contents |
| `targetFolder` | `DirOutput` | No | `"powerbi"` | Output folder for the Power BI project, or a `Writable` to receive it as a ZIP archive |
| `connectionName` | `string` | No | `"default"` | Connection name |
| `aliasesFile` | `FileInput` | No | | Optional aliases YAML path, or a `Readable` of its contents |

---

### `generateReportsFromSML`

[↑ Table of Contents](#table-of-contents)

Generates starter Excel, Power BI and Tableau reports and test queries from an SML model in one step, and checks every output offline. Writes `REPORTS_CHECK.md` and `reports-check.json` in the output folder; fails if a step or a check fails. Passwords in `connectionFile` are not written to the output.

```typescript
import { generateReportsFromSML } from "@atscale-ps/ps-utils";

await generateReportsFromSML({
  smlDir:    "./sml",
  outputDir: "./output/reports",
});
```

```typescript
function generateReportsFromSML(
  params: GenerateReportsFromSMLParams,
  options?: LibraryOptions
): Promise<void>
```

| Key | Type | Required | Default | Description |
|---|---|---|---|---|
| `smlDir` | `DirInput` | Yes | | SML folder |
| `modelName` | `string` | No | first model | Model label or `unique_name` |
| `outputDir` | `DirOutput` | No | `"output/reports"` | Folder for every output |
| `tools` | `string` | No | `"excel,powerbi,tableau"` | Report tools to generate |
| `connectionFile` | `FileInput` | No | placeholder | Connections YAML; without it the reports point at `atscale.example.com` |
| `connectionName` | `string` | No | `"atscale"` | Connection in the connections file |
| `tableauVersion` | `string` | No | `"2025"` | `"2025"` or `"2024"` |
| `maxSuggestions` | `string` | No | `"25"` | Most worksheets suggested |
| `minScore` | `string` | No | `"0.5"` | Lowest score of a suggested worksheet |

---

### `generateNotebookFromConnection`

[↑ Table of Contents](#table-of-contents)

Writes a starter Jupyter notebook for the `atscale` Python package from a connection's `mdx:` block: it installs the package, connects with the connection user's credentials, prompts for a project (Installer, `installer: true`) or a repo and catalog (Container) and a data model, and lists the model's folders, features, dimensions and hierarchies. The notebook contains the user's password in plain text.

```typescript
import { generateNotebookFromConnection } from "@atscale-ps/ps-utils";

await generateNotebookFromConnection({
  connectionName: "my_atscale",
  targetFile: "./atscale.ipynb",
});
```

```typescript
function generateNotebookFromConnection(
  params: GenerateNotebookFromConnectionParams,
  options?: LibraryOptions
): Promise<void>
```

| Key | Type | Required | Default | Description |
|---|---|---|---|---|
| `connectionFile` | `FileInput` | No | `"connections.yaml"` | Path to connections file, or a `Readable` of its contents |
| `connectionName` | `string` | No | `"default"` | Connection whose `mdx:` block (`url`, `user`, and `organization_id` on Installer) is used |
| `targetFile` | `FileOutput` | No | `"notebook.ipynb"` | Output path for the notebook (its folder must already exist), or a `Writable` to receive it |
| `namespaceFile` | `FileInput` | No | `"analysis/namespace.yaml"` | Accepted for consistency with the other template operations; not used |
| `modelFile` | `FileInput` | No | `"model.yaml"` | Accepted for consistency with the other template operations; not used |
| `aliasesFile` | `FileInput` | No | | Accepted for consistency with the other template operations; not used |

---

#### Testing / Query Processing

### `generateQueriesFromSML`

[↑ Table of Contents](#table-of-contents)

Reads an SML directory and generates XMLA (MDX) and SQL query JSON files for use with `executeAtScaleQueryHarness`.

```typescript
import { generateQueriesFromSML } from "@atscale-ps/ps-utils";

await generateQueriesFromSML({
  smlDir:         "./sml-output",
  xmlaOutputFile: "./queries/xmla.json",
  sqlOutputFile:  "./queries/sql.json",
});
```

```typescript
function generateQueriesFromSML(
  params: GenerateQueriesFromSMLParams,
  options?: LibraryOptions
): Promise<void>
```

| Key | Type | Required | Default | Description |
|---|---|---|---|---|
| `smlDir` | `DirInput` | Yes | | Path to SML directory, or a `Readable` ZIP archive of it |
| `xmlaOutputFile` | `FileOutput` | Yes | | Output path for XMLA query JSON, or a `Writable` to receive it |
| `sqlOutputFile` | `FileOutput` | Yes | | Output path for SQL query JSON, or a `Writable` to receive it |
| `modelName` | `string` | No | | Model name to use |
| `cubeName` | `string` | No | | Cube name to use |
| `metricsPerLevelQuery` | `"all" \| "each"` | No | `"all"` | `"all"`: one level-breakdown query per level selecting every metric. `"each"`: one query per (level, metric), so a metric not defined over a dimension fails only its own query |

---

### `generateQueriesFromModel`

[↑ Table of Contents](#table-of-contents)

Reads a `model.yaml` and generates XMLA (MDX) and SQL query JSON files.

```typescript
import { generateQueriesFromModel } from "@atscale-ps/ps-utils";

await generateQueriesFromModel({
  modelFile:      "./model.yaml",
  xmlaOutputFile: "./queries/xmla.json",
  sqlOutputFile:  "./queries/sql.json",
});
```

```typescript
function generateQueriesFromModel(
  params: GenerateQueriesFromModelParams,
  options?: LibraryOptions
): Promise<void>
```

| Key | Type | Required | Default | Description |
|---|---|---|---|---|
| `modelFile` | `FileInput` | Yes | | Path to `model.yaml`, or a `Readable` of its contents |
| `xmlaOutputFile` | `FileOutput` | Yes | | Output path for XMLA query JSON, or a `Writable` to receive it |
| `sqlOutputFile` | `FileOutput` | Yes | | Output path for SQL query JSON, or a `Writable` to receive it |
| `modelName` | `string` | No | | Model name to use |
| `cubeName` | `string` | No | | Cube name to use |
| `metricsPerLevelQuery` | `"all" \| "each"` | No | `"all"` | `"all"`: one level-breakdown query per level selecting every metric. `"each"`: one query per (level, metric), so a metric not defined over a dimension fails only its own query |

---

### `extractQueryStatsFromAtScale`

[↑ Table of Contents](#table-of-contents)

Paginates through AtScale's query history API and writes a CSV occurrence matrix showing attribute × measure query frequency.

```typescript
import { extractQueryStatsFromAtScale } from "@atscale-ps/ps-utils";

await extractQueryStatsFromAtScale({
  connectionFile: "connections.yaml",
  connectionName: "ats_prod",
  model:          "Sales",
});
```

```typescript
function extractQueryStatsFromAtScale(
  params: ExtractQueryStatsFromAtScaleParams,
  options?: LibraryOptions
): Promise<void>
```

| Key | Type | Required | Default | Description |
|---|---|---|---|---|
| `connectionFile` | `FileInput` | Yes | | Path to connections file, or a `Readable` of its contents |
| `connectionName` | `string` | Yes | | Connection name in the file |
| `model` | `string` | Yes | | AtScale model (cube) name to analyse |
| `catalog` | `string` | No | `mdx.catalog_name` | AtScale catalog (project) name containing the model. Defaults to `mdx.catalog_name`; required when the connection has no `mdx:` block (e.g. a container connection with only an `atscale:` entry). |
| `outputDir` | `DirOutput` | No | `"."` | Output directory for CSV files, or a `Writable` to receive a ZIP |
| `windowDays` | `string` | No | `"30"` | Look-back window in days |
| `monthly` | `string` | No | `"false"` | Generate monthly breakdown CSV (UTC calendar months; each query counted in the month it was received) |
| `limit` | `string` | No | `"100"` | Page size for the query history API. The engine serves at most 101 rows per page, so values above 100 are clamped to 100; every page is still fetched. |
| `querySource` | `"user" \| "system" \| "all"` | No | `"user"` | Which queries to read: `user` (queries sent by clients), `system` (engine-issued — aggregate builds, canaries, …) or `all` |
| `numQueries` | `string` | No | `"10"` | Max sample query IDs per attribute × measure pair |
| `startDate` | `string` | No | | Explicit window start (ISO-8601); overrides `windowDays` |
| `endDate` | `string` | No | | Explicit window end (ISO-8601) |
| `monthlyYear` | `string` | No | | Calendar year for monthly breakdown |

---

### `extractQueriesFromAtScale`

[↑ Table of Contents](#table-of-contents)

Extracts historical queries from AtScale's Postgres backend and writes them as JSON files for use with the query harness.

```typescript
import { extractQueriesFromAtScale } from "@atscale-ps/ps-utils";

await extractQueriesFromAtScale({
  connectionFile: "connections.yaml",
});
```

```typescript
function extractQueriesFromAtScale(
  params: ExtractQueriesFromAtScaleParams,
  options?: LibraryOptions
): Promise<void>
```

| Key | Type | Required | Default | Description |
|---|---|---|---|---|
| `connectionFile` | `FileInput` | Yes | | Path to connections file, or a `Readable` of its contents |
| `connectionName` | `string` | No | `"default"` | Connection name |
| `days` | `string` | No | `"60"` | Look-back window in days |
| `outputDir` | `DirOutput` | No | `"queries"` | Output directory for JSON files, or a `Writable` to receive a ZIP |
| `protocol` | `string` | No | `"all"` | Protocol to extract: `sql`, `xmla`, or `all` |
| `minExecutions` | `string` | No | `"1"` | Exclude queries seen fewer than N times |
| `dbSchema` | `string` | No | `""` | Schema filter |
| `models` | `string` | No | | Model names to filter |

---

### `executeAtScaleQueryHarness`

[↑ Table of Contents](#table-of-contents)

Replays queries against an AtScale instance with configurable concurrency and writes results to CSV.

```typescript
import { executeAtScaleQueryHarness } from "@atscale-ps/ps-utils";

await executeAtScaleQueryHarness({
  connectionFile: "connections.yaml",
  connectionName: "ats_prod",
  queryFile:      "./queries/xmla.json",
});
```

```typescript
function executeAtScaleQueryHarness(
  params: ExecuteAtScaleQueryHarnessParams,
  options?: LibraryOptions
): Promise<void>
```

| Key | Type | Required | Default | Description |
|---|---|---|---|---|
| `connectionFile` | `FileInput` | Yes | | Path to connections file, or a `Readable` of its contents |
| `connectionName` | `string` | Yes | | Connection name |
| `protocol` | `string` | No | `"xmla"` | Query protocol: `xmla` or `sql` |
| `concurrentUsers` | `string` | No | `"1"` | Number of concurrent users |
| `throttleMs` | `string` | No | `"5"` | Milliseconds between requests |
| `outputDir` | `DirOutput` | No | `"run_results"` | Output directory for result CSVs, or a `Writable` to receive a ZIP |
| `redact` | `string` | No | `"false"` | Redact sensitive data |
| `durationMinutes` | `string` | No | `"0"` | Max run duration in minutes (0 = no limit) |
| `annotateQueries` | `string` | No | `"true"` | Add metadata annotations to results |
| `queryFile` | `FileInput` | No | | Path to query JSON file, or a `Readable` of its contents |
| `ingestFile` | `FileInput` | No | | Path to ingest file, or a `Readable` of its contents |
| `taskFile` | `FileInput` | No | | Path to task file, or a `Readable` of its contents |
| `runId` | `string` | No | | Run identifier |

---

### `executeQueryOnConnection`

[↑ Table of Contents](#table-of-contents)

Executes a single named query from a query JSON file against a connection and writes the result.

```typescript
import { executeQueryOnConnection } from "@atscale-ps/ps-utils";

await executeQueryOnConnection({
  connectionFile: "connections.yaml",
  connectionName: "ats_prod",
  queryFile:      "./queries/xmla.json",
  queryName:      "TotalRevenue",
  outputFile:     "./results/revenue.json",
});
```

```typescript
function executeQueryOnConnection(
  params: ExecuteQueryOnConnectionParams,
  options?: LibraryOptions
): Promise<void>
```

| Key | Type | Required | Default | Description |
|---|---|---|---|---|
| `connectionFile` | `FileInput` | Yes | | Path to connections file, or a `Readable` of its contents |
| `connectionName` | `string` | Yes | | Connection name |
| `queryFile` | `FileInput` | Yes | | Path to query JSON file, or a `Readable` of its contents |
| `queryName` | `string` | Yes | | Name of the query to execute |
| `outputFile` | `FileOutput` | Yes | | Output path for results, or a `Writable` to receive them |
| `protocol` | `string` | No | `"xmla"` | Query protocol: `xmla` or `sql` |

---

### `generateEnhancedQueryResults`

[↑ Table of Contents](#table-of-contents)

Joins a harness results CSV with AtScale query history to add execution metadata and produce an `_enhanced.csv`.

```typescript
import { generateEnhancedQueryResults } from "@atscale-ps/ps-utils";

await generateEnhancedQueryResults({
  resultsFile:    "./run_results/run1.csv",
  connectionFile: "connections.yaml",
  connectionName: "ats_prod",
});
```

```typescript
function generateEnhancedQueryResults(
  params: GenerateEnhancedQueryResultsParams,
  options?: LibraryOptions
): Promise<void>
```

| Key | Type | Required | Default | Description |
|---|---|---|---|---|
| `resultsFile` | `FileInput` | Yes | | Path to harness results CSV, or a `Readable` of its contents |
| `connectionFile` | `FileInput` | Yes | | Path to connections file, or a `Readable` of its contents |
| `connectionName` | `string` | Yes | | Connection name |
| `dbSchema` | `string` | No | `""` | Schema filter |
| `days` | `string` | No | `"7"` | Look-back window in days |
| `outputFile` | `FileOutput` | No | | Output path for enhanced CSV, or a `Writable` to receive it |
| `targetConnectionName` | `string` | No | | Target connection name |

---

### `executeRunAnalysis`

[↑ Table of Contents](#table-of-contents)

Compares two harness run result CSVs and outputs a summary, row-by-row comparison, and outliers report.

```typescript
import { executeRunAnalysis } from "@atscale-ps/ps-utils";

await executeRunAnalysis({
  fileA:          "./run_results/run1.csv",
  fileB:          "./run_results/run2.csv",
  summaryFile:    "./analysis/summary.txt",
  comparisonFile: "./analysis/comparison.csv",
  outliersFile:   "./analysis/outliers.csv",
});
```

```typescript
function executeRunAnalysis(
  params: ExecuteRunAnalysisParams,
  options?: LibraryOptions
): Promise<void>
```

| Key | Type | Required | Default | Description |
|---|---|---|---|---|
| `fileA` | `FileInput` | Yes | | First run results CSV path, or a `Readable` of its contents |
| `fileB` | `FileInput` | Yes | | Second run results CSV path, or a `Readable` of its contents |
| `summaryFile` | `FileOutput` | Yes | | Output path for plain-text summary, or a `Writable` to receive it |
| `comparisonFile` | `FileOutput` | Yes | | Output path for row-by-row comparison CSV, or a `Writable` to receive it |
| `outliersFile` | `FileOutput` | Yes | | Output path for outliers CSV, or a `Writable` to receive it |
| `joinKey` | `string` | No | `"original_text_hash"` | Column used to join the two runs |
| `durationVariancePct` | `string` | No | `"20"` | Duration variance threshold % |

---

#### AtScale Config

### `generateAtScaleInstallYaml`

[↑ Table of Contents](#table-of-contents)

Generates a Helm `values.yaml` for installing AtScale on Kubernetes.

```typescript
import { generateAtScaleInstallYaml } from "@atscale-ps/ps-utils";

await generateAtScaleInstallYaml({
  hostname: "atscale.example.com",
});
```

```typescript
function generateAtScaleInstallYaml(
  params: GenerateAtScaleInstallYamlParams,
  options?: LibraryOptions
): Promise<void>
```

| Key | Type | Required | Default | Description |
|---|---|---|---|---|
| `hostname` | `string` | Yes | | AtScale hostname |
| `outputFile` | `FileOutput` | No | `"values.yaml"` | Output path for Helm values, or a `Writable` to receive it |
| `enableMcp` | `boolean` | No | `false` | Enable the MCP server |
| `minimal` | `boolean` | No | `false` | Generate minimal configuration |
| `externalPostgres` | `boolean` | No | `false` | Wire AtScale to an externally-managed PostgreSQL instance instead of the bundled `db` sub-chart: disables the in-cluster database (`global.atscale.db.enabled=false`, `db.enabled=false`) and sets each service's `externalDatabase` block to read from Kubernetes secrets. Credentials are not taken as inputs — stubbed secret manifests are emitted as a header comment for the operator to fill in and apply. Keycloak is pinned to a dedicated `keycloak` Postgres schema (`KC_DB_SCHEMA`) rather than `public`; the operator must create that schema before install (a `CREATE SCHEMA` statement is included in the emitted header comment). |
| `gatekeeperCompliant` | `boolean` | No | `false` | Emit values satisfying common OPA Gatekeeper constraints (`image.pullPolicy=Always`, `serviceAccount.create=true`, and resource requests/limits via `global.resourcesPreset` — `poc` with `minimal`, else `prod`). Residual constraints needing a namespace exemption are listed in a header comment in the output. |
| `certFile` | `FileInput` | No | | TLS certificate file path, or a `Readable` of its contents |
| `keyFile` | `FileInput` | No | | TLS key file path, or a `Readable` of its contents |
| `licenseKey` | `string` | No | | License key |

---

### `atScaleListDataSources`

[↑ Table of Contents](#table-of-contents)

Lists data sources (data warehouses) registered in an AtScale instance.

```typescript
import { atScaleListDataSources } from "@atscale-ps/ps-utils";

await atScaleListDataSources({
  atscaleConnectionName: "ats_prod",
});
```

```typescript
function atScaleListDataSources(
  params: AtScaleListDataSourcesParams,
  options?: LibraryOptions
): Promise<void>
```

| Key | Type | Required | Default | Description |
|---|---|---|---|---|
| `atscaleConnectionName` | `string` | Yes | | AtScale connection entry (must have an `atscale:` block) |
| `connectionFile` | `FileInput` | No | `"connections.yaml"` | Path to connections file, or a `Readable` of its contents |
| `insecure` | `boolean` | No | | Skip TLS certificate verification |

---

### `atScaleCreateDataSource`

[↑ Table of Contents](#table-of-contents)

Registers a SQL connection as a data source (data warehouse) in an AtScale instance.

```typescript
import { atScaleCreateDataSource } from "@atscale-ps/ps-utils";

await atScaleCreateDataSource({
  atscaleConnectionName: "ats_prod",
  newConnectionName:     "snow_prod",
  aggregateSchema:       "AGG_SCHEMA",
});
```

```typescript
function atScaleCreateDataSource(
  params: AtScaleCreateDataSourceParams,
  options?: LibraryOptions
): Promise<void>
```

| Key | Type | Required | Default | Description |
|---|---|---|---|---|
| `atscaleConnectionName` | `string` | Yes | | AtScale connection entry (must have an `atscale:` block) |
| `newConnectionName` | `string` | Yes | | SQL connection to register (must have a `sql:` block) |
| `aggregateSchema` | `string` | Yes | | Schema for aggregate table storage |
| `connectionFile` | `FileInput` | No | `"connections.yaml"` | Path to connections file, or a `Readable` of its contents |
| `accessUsers` | `string` | No | `""` | Comma-separated AtScale usernames; empty grants access to `everyone` |
| `name` | `string` | No | | Display name (defaults to `newConnectionName`) |
| `connectionId` | `string` | No | | Logical connection ID embedded in SML (defaults to `newConnectionName`) |
| `aggregateProjectId` | `string` | No | | BigQuery only: GCP project for aggregate storage |
| `insecure` | `boolean` | No | | Skip TLS certificate verification |

---

### `atScaleListRepos`

[↑ Table of Contents](#table-of-contents)

Lists git repositories registered in an AtScale instance.

```typescript
import { atScaleListRepos } from "@atscale-ps/ps-utils";

await atScaleListRepos({
  atscaleConnectionName: "ats_prod",
});
```

```typescript
function atScaleListRepos(
  params: AtScaleListReposParams,
  options?: LibraryOptions
): Promise<void>
```

| Key | Type | Required | Default | Description |
|---|---|---|---|---|
| `atscaleConnectionName` | `string` | Yes | | AtScale connection entry |
| `connectionFile` | `FileInput` | No | `"connections.yaml"` | Path to connections file, or a `Readable` of its contents |
| `insecure` | `boolean` | No | | Skip TLS certificate verification |

---

### `atScaleCreateRepo`

[↑ Table of Contents](#table-of-contents)

Registers a git repository in an AtScale instance.

```typescript
import { atScaleCreateRepo } from "@atscale-ps/ps-utils";

await atScaleCreateRepo({
  atscaleConnectionName: "ats_prod",
  name:                  "my-sml-repo",
  url:                   "https://github.com/org/repo.git",
});
```

```typescript
function atScaleCreateRepo(
  params: AtScaleCreateRepoParams,
  options?: LibraryOptions
): Promise<void>
```

| Key | Type | Required | Default | Description |
|---|---|---|---|---|
| `atscaleConnectionName` | `string` | Yes | | AtScale connection entry |
| `name` | `string` | Yes | | Repository display name |
| `url` | `string` | Yes | | Git remote URL (HTTPS or SSH) |
| `connectionFile` | `FileInput` | No | `"connections.yaml"` | Path to connections file, or a `Readable` of its contents |
| `type` | `string` | No | `"catalog"` | Repository type: `catalog` or `global_settings` |
| `visibleBranchesPattern` | `string` | No | | Glob pattern for visible branches |
| `defaultBranch` | `string` | No | | Default branch name |
| `insecure` | `boolean` | No | | Skip TLS certificate verification |

---

### `atScaleListDeployments`

[↑ Table of Contents](#table-of-contents)

Lists deployed catalogs (semantic models) in an AtScale instance.

```typescript
import { atScaleListDeployments } from "@atscale-ps/ps-utils";

await atScaleListDeployments({
  atscaleConnectionName: "ats_prod",
});
```

```typescript
function atScaleListDeployments(
  params: AtScaleListDeploymentsParams,
  options?: LibraryOptions
): Promise<void>
```

| Key | Type | Required | Default | Description |
|---|---|---|---|---|
| `atscaleConnectionName` | `string` | Yes | | AtScale connection entry |
| `connectionFile` | `FileInput` | No | `"connections.yaml"` | Path to connections file, or a `Readable` of its contents |
| `insecure` | `boolean` | No | | Skip TLS certificate verification |

---

### `atScaleDeployCatalog`

[↑ Table of Contents](#table-of-contents)

Deploys local SML files to an AtScale git repository and publishes the catalog.

```typescript
import { atScaleDeployCatalog } from "@atscale-ps/ps-utils";

await atScaleDeployCatalog({
  atscaleConnectionName: "ats_prod",
  smlDir:                "./sml-output",
  repoName:              "my-sml-repo",
});
```

```typescript
function atScaleDeployCatalog(
  params: AtScaleDeployCatalogParams,
  options?: LibraryOptions
): Promise<void>
```

| Key | Type | Required | Default | Description |
|---|---|---|---|---|
| `atscaleConnectionName` | `string` | Yes | | AtScale connection entry |
| `smlDir` | `DirInput` | Yes | | Path to directory containing SML files, or a `Readable` ZIP archive |
| `connectionFile` | `FileInput` | No | `"connections.yaml"` | Path to connections file, or a `Readable` of its contents |
| `repoId` | `string` | No | | Repository UUID (from `atScaleListRepos`); either this or `repoName` is required |
| `repoName` | `string` | No | | Repository name; used to look up `repoId` |
| `projectName` | `string` | No | | Catalog project name to deploy as |
| `tableauServers` | `string` | No | | JSON array of Tableau servers to publish to |
| `insecure` | `boolean` | No | | Skip TLS certificate verification |

---

### `atScaleListModelErrors`

[↑ Table of Contents](#table-of-contents)

Validates an SML model and lists structural and engine-level errors. Accepts a local SML directory or a connected git repository.

```typescript
import { atScaleListModelErrors } from "@atscale-ps/ps-utils";

await atScaleListModelErrors({
  atscaleConnectionName: "ats_prod",
  smlDir:                "./sml-output",
});

// Structural checks only — local, offline, and fast enough for a pre-commit hook.
await atScaleListModelErrors({
  atscaleConnectionName: "ats_prod",
  smlDir:                "./sml-output",
  skipEngineChecks:      true,
});
```

```typescript
function atScaleListModelErrors(
  params: AtScaleListModelErrorsParams,
  options?: LibraryOptions
): Promise<void>
```

| Key | Type | Required | Default | Description |
|---|---|---|---|---|
| `atscaleConnectionName` | `string` | Yes | | AtScale connection entry |
| `connectionFile` | `FileInput` | No | `"connections.yaml"` | Path to connections file, or a `Readable` of its contents |
| `smlDir` | `DirInput` | No | | Local SML directory path or `Readable` ZIP (mutually exclusive with `repoName`/`repoId`) |
| `repoName` | `string` | No | | Connected git repository name (mutually exclusive with `smlDir`) |
| `repoId` | `string` | No | | Connected git repository UUID |
| `branch` | `string` | No | | Branch to validate (defaults to repository default branch) |
| `modelName` | `string` | No | | Model to validate (defaults to first model found) |
| `insecure` | `boolean` | No | | Skip TLS certificate verification |
| `skipEngineChecks` | `boolean` | No | `false` | Run only the structural checks (phase 1). Local and offline — no AtScale instance needed |
| `skipStructuralChecks` | `boolean` | No | `false` | Run only the engine checks (phase 2), without first validating cross-references |
| `timeout` | `number` | No | `60` | Seconds to wait for any single AtScale request, authentication included. `0` waits indefinitely |

Validation runs in two phases. **Phase 1 (structural)** parses the SML and resolves cross-file
references — datasets, dimensions, level attributes, relationship join columns — entirely locally.
**Phase 2 (engine)** POSTs joinability and uniqueness checks to AtScale, which runs SQL against the
warehouse; it runs only when phase 1 passes, since checks built from dangling references produce
confusing failures rather than useful ones.

`skipEngineChecks` is what makes the operation suitable for a file watcher or a pre-commit hook:
phase 1 completes in about a second and needs no reachable instance, while phase 2 is bounded only
by how long the warehouse takes. Passing both skip flags is an error.

---

### `getDsoCount`

[↑ Table of Contents](#table-of-contents)

Gests the unique and total DSO count for the specified model or catalog or entire system if none specified.

```typescript
import { getDsoCount } from "@atscale-ps/ps-utils";

await getDsoCount({
  connectionFile:   "connections.yaml",
  connectionName:   "ats_prod",
  catalog:            "Sales",
  model:          "Sales",
});
```

```typescript
function getDsoCount(
  params: GetDsoCountParams,
  options?: LibraryOptions
): Promise<void>
```

| Key | Type | Required | Default | Description |
|---|---|---|---|---|
| `connectionName` | `string` | Yes | | AtScale connection entry |
| `connectionFile` | `FileInput` | No | `"connections.yaml"` | Path to connections file, or a `Readable` of its contents |
| `catalog` | No | all available catalogs | Count only models from the specified catalog |
| `model` | No | all available models | Count only the specified model |

---

#### Aggregate Management

### `atScaleListAggregates`

[↑ Table of Contents](#table-of-contents)

Lists aggregates for a catalog/model, with a computed summary and health check.

```typescript
import { atScaleListAggregates } from "@atscale-ps/ps-utils";

await atScaleListAggregates({
  atscaleConnectionName: "ats_prod",
  catalogId: "39e90725-98d4-5a17-aedd-02568e197062",
  modelId:   "e20faf8b-9939-5fb2-96ee-07cfec79dc35",
});
```

```typescript
function atScaleListAggregates(
  params: AtScaleListAggregatesParams,
  options?: LibraryOptions
): Promise<void>
```

| Key | Type | Required | Default | Description |
|---|---|---|---|---|
| `atscaleConnectionName` | `string` | Yes | | AtScale connection entry |
| `catalogId` | `string` | No | | Catalog (project) UUID, from `atScaleListDeployments`. When omitted (with `modelId`), deployed catalogs/models are listed and picked interactively, or an error lists them non-interactively |
| `modelId` | `string` | No | | Model (cube) UUID, from `atScaleListDeployments`. See `catalogId` for behavior when omitted |
| `connectionFile` | `FileInput` | No | `"connections.yaml"` | Path to connections file, or a `Readable` of its contents |
| `limit` | `number` | No | `200` | Maximum number of aggregates to fetch |
| `outputFile` | `FileOutput` | No | | When provided, also write a CSV export of the aggregates |
| `insecure` | `boolean` | No | | Skip TLS certificate verification |

---

### `atScaleRebuildAggregates`

[↑ Table of Contents](#table-of-contents)

Triggers a full (default) or incremental aggregate rebuild for a catalog/model.

```typescript
import { atScaleRebuildAggregates } from "@atscale-ps/ps-utils";

await atScaleRebuildAggregates({
  atscaleConnectionName: "ats_prod",
  catalogId: "39e90725-98d4-5a17-aedd-02568e197062",
  modelId:   "e20faf8b-9939-5fb2-96ee-07cfec79dc35",
});
```

```typescript
function atScaleRebuildAggregates(
  params: AtScaleRebuildAggregatesParams,
  options?: LibraryOptions
): Promise<void>
```

| Key | Type | Required | Default | Description |
|---|---|---|---|---|
| `atscaleConnectionName` | `string` | Yes | | AtScale connection entry |
| `catalogId` | `string` | No | | Catalog (project) UUID, from `atScaleListDeployments`. When omitted (with `modelId`), deployed catalogs/models are listed and picked interactively, or an error lists them non-interactively |
| `modelId` | `string` | No | | Model (cube) UUID, from `atScaleListDeployments`. See `catalogId` for behavior when omitted |
| `connectionFile` | `FileInput` | No | `"connections.yaml"` | Path to connections file, or a `Readable` of its contents |
| `fullBuild` | `boolean` | No | `true` | Trigger a full build when `true`, or an incremental build when `false` |
| `insecure` | `boolean` | No | | Skip TLS certificate verification |

---

### `atScaleListAggregateBuildHistory`

[↑ Table of Contents](#table-of-contents)

Lists recent aggregate build batches for a catalog/model, with parsed durations and a computed summary.

```typescript
import { atScaleListAggregateBuildHistory } from "@atscale-ps/ps-utils";

await atScaleListAggregateBuildHistory({
  atscaleConnectionName: "ats_prod",
  catalogId: "39e90725-98d4-5a17-aedd-02568e197062",
  modelId:   "e20faf8b-9939-5fb2-96ee-07cfec79dc35",
});
```

```typescript
function atScaleListAggregateBuildHistory(
  params: AtScaleListAggregateBuildHistoryParams,
  options?: LibraryOptions
): Promise<void>
```

| Key | Type | Required | Default | Description |
|---|---|---|---|---|
| `atscaleConnectionName` | `string` | Yes | | AtScale connection entry |
| `catalogId` | `string` | No | | Catalog (project) UUID, from `atScaleListDeployments`. When omitted (with `modelId`), deployed catalogs/models are listed and picked interactively, or an error lists them non-interactively |
| `modelId` | `string` | No | | Model (cube) UUID, from `atScaleListDeployments`. See `catalogId` for behavior when omitted |
| `connectionFile` | `FileInput` | No | `"connections.yaml"` | Path to connections file, or a `Readable` of its contents |
| `limit` | `number` | No | `20` | Maximum number of build batches to fetch |
| `insecure` | `boolean` | No | | Skip TLS certificate verification |

---

### `atScaleExportAggregates`

[↑ Table of Contents](#table-of-contents)

Exports a catalog/model's System-Defined aggregate definitions to a JSON file, via AtScale's Container API export endpoint. First half of the manual cross-environment aggregate promotion workflow (export from dev, hand-edit, then `atScaleImportAggregates` against prod). User-Defined Aggregates (UDAs) are not included — an AtScale API limitation.

Alongside the raw AtScale export fields, the written file carries a `_psUtils.sourceObjectNames` map (this catalog's key/role-play reference ids resolved to logical names) that `atScaleImportAggregates` uses to translate ids by name when the target catalog/model differs.

```typescript
import { atScaleExportAggregates } from "@atscale-ps/ps-utils";

await atScaleExportAggregates({
  atscaleConnectionName: "ats_dev",
  catalogId: "39e90725-98d4-5a17-aedd-02568e197062",
  modelId:   "e20faf8b-9939-5fb2-96ee-07cfec79dc35",
  outputFile: "aggregates-export.json",
});
```

```typescript
function atScaleExportAggregates(
  params: AtScaleExportAggregatesParams,
  options?: LibraryOptions
): Promise<void>
```

| Key | Type | Required | Default | Description |
|---|---|---|---|---|
| `atscaleConnectionName` | `string` | Yes | | AtScale connection entry for the source instance |
| `catalogId` | `string` | No | | Catalog (project) UUID to export from, from `atScaleListDeployments`. When omitted (with `modelId`), deployed catalogs/models are listed and picked interactively, or an error lists them non-interactively |
| `modelId` | `string` | No | | Model (cube) UUID to export from, from `atScaleListDeployments`. See `catalogId` for behavior when omitted |
| `connectionFile` | `FileInput` | No | `"connections.yaml"` | Path to connections file, or a `Readable` of its contents |
| `outputFile` | `FileOutput` | No | `aggregates-export-<catalog-id>-<model-id>.json` | Path to write the export JSON to, or a `Writable` |
| `insecure` | `boolean` | No | | Skip TLS certificate verification |

---

### `atScaleImportAggregates`

[↑ Table of Contents](#table-of-contents)

Imports aggregate definitions (typically produced by `atScaleExportAggregates`, then possibly hand-edited) into a target catalog/model, via AtScale's Container API import endpoint. The identical model must already exist in the target system.

Every id in an export is per-host, so importing into a different catalog/model than the file's `exportCatalogId`/`exportModelId` remaps catalog/model ids, key/role-play reference ids (by name — via the embedded `_psUtils.sourceObjectNames`, or `sourceAtscaleConnectionName` when that's absent), and connection ids, defaults null/missing required strings to `""`, and applies AtScale's promotion rules (skip an already-active duplicate on the target; reuse and reactivate a blocked counterpart's instance; never promote something blocked on the source). Duplicate/instance matching is best-effort and degrades gracefully if the target's catalog representation or aggregate list can't be read.

```typescript
import { atScaleImportAggregates } from "@atscale-ps/ps-utils";

await atScaleImportAggregates({
  atscaleConnectionName: "ats_prod",
  inputFile: "aggregates-export.json",
  catalogId: "8f2a1c3d-98d4-5a17-aedd-02568e197062",
  modelId:   "1b4e2f7a-9939-5fb2-96ee-07cfec79dc35",
});
```

```typescript
function atScaleImportAggregates(
  params: AtScaleImportAggregatesParams,
  options?: LibraryOptions
): Promise<void>
```

| Key | Type | Required | Default | Description |
|---|---|---|---|---|
| `atscaleConnectionName` | `string` | Yes | | AtScale connection entry for the target instance |
| `inputFile` | `FileInput` | Yes | | Path to the export JSON file to import, or a `Readable` of its contents |
| `catalogId` | `string` | No | | Target catalog (project) UUID to import into, from `atScaleListDeployments`. When omitted (with `modelId`), deployed catalogs/models are listed and picked interactively, or an error lists them non-interactively |
| `modelId` | `string` | No | | Target model (cube) UUID to import into, from `atScaleListDeployments`. See `catalogId` for behavior when omitted |
| `sourceAtscaleConnectionName` | `string` | No | | AtScale connection entry for the *source* instance the export came from. Only consulted when the input file has no embedded `_psUtils.sourceObjectNames` |
| `connectionFile` | `FileInput` | No | `"connections.yaml"` | Path to connections file, or a `Readable` of its contents |
| `connectionRemap` | `string` | No | | Comma-separated list of `originalConnId:newConnId` pairs to remap connections referenced by the imported aggregates. Manual override; connections are otherwise remapped automatically |
| `importDistributionKey` | `boolean` | No | `true` | Import distribution-key hints |
| `importPartitionKeys` | `boolean` | No | `true` | Import partition-key hints |
| `importReplication` | `boolean` | No | `true` | Import replication hints |
| `insecure` | `boolean` | No | | Skip TLS certificate verification |

**Output:** the raw import response (`numberOfDefinitionsImported`, `numberOfDefinitionsIgnored`, `aggregates.values[]`), plus `reactivated` (target definition ids unblocked because they were found already present but blocked) and `skipped` (`{id, reason}` for aggregates not sent to AtScale at all).

---

#### Web Services

### `executeWebServices`

[↑ Table of Contents](#table-of-contents)

Starts an HTTP server that exposes all operations as GraphQL mutations and REST endpoints. Returns a `Promise` that **never resolves** under normal operation — kill the process to stop.

```typescript
import { executeWebServices } from "@atscale-ps/ps-utils";

// This call does not return until the process is killed.
await executeWebServices({ port: 4000 });
```

```typescript
function executeWebServices(
  params?: ExecuteWebServicesParams,
  options?: LibraryOptions
): Promise<void>
```

| Key | Type | Required | Default | Description |
|---|---|---|---|---|
| `port` | `number` | No | `4000` | Port to listen on |
| `host` | `string` | No | `"localhost"` | Bind address |

---

#### Utilities

### `version`

[↑ Table of Contents](#table-of-contents)

Prints the installed package name and version to stdout.

```typescript
import { version } from "@atscale-ps/ps-utils";

await version();
```

```typescript
function version(
  params?: VersionParams,
  options?: LibraryOptions
): Promise<void>
```

This operation takes no parameters.
