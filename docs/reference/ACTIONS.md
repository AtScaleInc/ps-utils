# GitHub Actions Guide

This document describes how to run every CLI operation as a GitHub Actions workflow via the **composite action** (`action.yml`) bundled in this repository.

### Model Extraction

Connect to a live AtScale instance or read local SML files to produce a portable `model.yaml` capturing all metrics and dimension hierarchies.

```mermaid
flowchart LR
    ATS["AtScale Instance"] --> A["extract-model-from-atscale"] --> MODEL["model.yaml"]
    SML["SML Files"] --> B["extract-model-from-sml"] --> MODEL
```

### SML Creation and Manipulation

Generate a complete AtScale SML semantic model from a live database connection or a DDL file, extract existing schema DDL for inspection, or run ad-hoc SQL against any registered connection.

```mermaid
flowchart LR
    DB[("Database")] --> A["extract-ddl-from-connection"] --> DDL["DDL (.sql)"]
    ATS["AtScale Instance"] --> B["generate-ddl-from-atscale"] --> DDL
    DDL --> C["generate-sml-from-ddl"] --> SML["SML Files"]
    DB --> D["generate-sml-from-connection"] --> SML
    XML["AtScale XML"] --> G["generate-sml-from-xml"] --> SML
    BUNDLE["Support bundles"] --> GB["generate-sml-from-bundle"] --> SMLB["SML repos + summary"]
    TMSL["TMSL/XMLA Export"] --> N["generate-sml-from-tabular"] --> SML
    SSASMD["SSAS Multidimensional XMLA"] --> O["generate-sml-from-ssas-multidimensional"] --> SML
    XML --> L["generate-report-from-xml"] --> RPT["Report (.md)"]
    SML --> M["generate-report-from-sml"] --> RPT
    SML --> P["generate-dc-cube-from-sml"] --> DCC["Data Catalog Cube (SML)"]
    SML2A["SML Dir A"] --> H["generate-shared-model-plan"] --> PLAN["RECOMMENDATION.md + option-N.yml"]
    SML2B["SML Dir B"] --> H
    PLAN --> I["apply-shared-model-plan-option"] --> SHARED["shared/dimensions, datasets, models"]
    DB --> E["execute-sql-on-connection"] --> OUT["Results (stdout)"]
    MODEL["model.yaml"] --> F["generate-metrics-from-model"] --> METRICS["metrics/*.yml"]
    SML --> J["apply-style-to-sml"] --> SML
    SML --> K["generate-sml-docs"] --> DOCS["README.md (docs)"]
    SML --> L["clean-unused-sml-objects"] --> SML
```

### Synthetic Data Generation

Profile an existing database's schema and value distributions, then generate matching synthetic DDL and CSV data — either written to local files or loaded directly into a target database.

```mermaid
flowchart LR
    DB[("Source Database")] --> A["extract-data-shape-from-connection"] --> SHAPE["data-shape.yaml"]
    SHAPE --> B["generate-ddl-from-data-shape"] --> DDL["DDL (.sql)"]
    SHAPE --> C["generate-data-from-data-shape"] --> CSV["Synthetic CSVs"]
    SHAPE --> D["generate-data-from-data-shape-to-connection"] --> TARGET[("Target Database")]
```

### Visualization and Namespace Processing

Generate a namespace definition from a model, then produce ready-to-open Tableau, Excel, and Power BI workbooks with optional field-label aliases.

```mermaid
flowchart LR
    MODEL["model.yaml"] --> A["generate-namespace-from-model"] --> NS["namespace.yaml"]
    NS --> B["generate-tableau-from-namespace"] --> TWB["tableau.twb"]
    NS --> C["generate-excel-from-namespace"] --> XLSX["workbook.xlsx"]
    NS --> D["generate-powerbi-from-namespace"] --> PBI["output/powerbi/"]
    CONN["connections.yaml"] --> B & C & D
    ALIASES["aliases.yaml (opt.)"] -.-> B & C & D
```

### Testing / Query Processing

Capture queries from AtScale's Postgres backend, replay them through a load harness, enrich results with execution metadata, and compare two runs side-by-side to detect regressions in row counts, duration, or error behavior.

```mermaid
flowchart TD
    SML["SML Files"] --> G["generate-queries-from-sml"] --> QJSON["queries/*.json"]
    MODEL["model.yaml"] --> H["generate-queries-from-model"] --> QJSON
    ATSDB[("AtScale Postgres")] --> A["extract-query-stats-from-atscale"] --> STATS["occurrences.csv"]
    ATSDB --> B["extract-queries-from-atscale"] --> QJSON
    QJSON --> C["execute-atscale-query-harness"] --> RUN["run_results/*.csv"]
    ATS["AtScale Instance"] --> C
    CONN["connections.yaml"] --> D["execute-query-on-connection"] --> QOUT["Query Output"]
    RUN --> E["generate-enhanced-query-results"] --> ECSV["*_enhanced.csv"]
    ATSDB --> E
    RUN --> F["execute-run-analysis"]
    ECSV --> F
    F --> SUMMARY["summary.txt"]
    F --> COMPARISON["comparison.csv"]
    F --> OUTLIERS["outliers.csv"]
```

### AtScale Config

Bootstrap and manage an AtScale instance — generate Helm install values, register data sources and SML repositories, deploy catalogs, inspect live configuration state, and provision a MicroK8s host.

```mermaid
flowchart LR
    HOSTNAME["Hostname"] --> A["generate-atscale-install-yaml"] --> VALUES["values.yaml (Helm)"]
    VALUES --> K["deploy-atscale-microk8s"] --> ATS["AtScale Instance"]
    CONN["connections.yaml"] --> B["atscale-create-data-source"] --> ATS
    CONN --> C["atscale-create-repo"] --> ATS
    CONN --> D["atscale-deploy-catalog"] --> ATS
    ATS --> E["atscale-list-data-sources"] --> INFO["AtScale Info (stdout)"]
    ATS --> F["atscale-list-repos"] --> INFO
    ATS --> G["atscale-list-deployments"] --> INFO
    ATS --> H["atscale-list-model-errors"] --> INFO
```

### Aggregate Management

List, analyze, rebuild, and inspect the build history of AtScale aggregates for a given catalog/model, and export/import aggregate definitions to promote them between environments (e.g. dev → prod).

Across every operation in this group, `catalog-id`/`model-id` are optional: when either is omitted, the deployed catalogs/models are listed and — since GitHub Actions runs non-interactively — an error is raised listing the available `catalog-id`/`model-id` pairs to choose from.

```mermaid
flowchart LR
    CONN["connections.yaml"] --> A["atscale-list-aggregates"] --> INFO["Aggregates + Summary + Health (stdout / CSV)"]
    CONN --> B["atscale-rebuild-aggregates"] --> ATS["AtScale Instance"]
    CONN --> C["atscale-list-aggregate-build-history"] --> HIST["Build History + Summary (stdout)"]
    CONN --> D["atscale-export-aggregates"] --> EXP["Export JSON File"]
    EXP -->|hand-edit for target model| IMPFILE["Export JSON File (edited)"]
    CONN --> E["atscale-import-aggregates"]
    IMPFILE --> E
    E --> ATS2["AtScale Instance (target)"]
```

### Web Services

Start an HTTP server that exposes every operation as both a GraphQL mutation and a REST endpoint.

```mermaid
flowchart LR
    OPS["All CLI Operations"] --> A["execute-web-services"] --> GQL["GraphQL /graphql"]
    A --> REST["REST /rest"]
```

## Table of Contents

- [Prerequisites](#prerequisites)
  - [Required secrets](#required-secrets)
  - [Using the composite action](#using-the-composite-action)
- [Operations](#operations)
  - Model Extraction
    - [`extract-model-from-atscale`](#extract-model-from-atscale)
    - [`extract-model-from-sml`](#extract-model-from-sml)
  - SML Creation and Manipulation
    - [`execute-sql-on-connection`](#execute-sql-on-connection)
    - [`extract-ddl-from-connection`](#extract-ddl-from-connection)
    - [`generate-sml-from-connection`](#generate-sml-from-connection)
    - [`generate-sml-from-ddl`](#generate-sml-from-ddl)
    - [`generate-sml-from-xml`](#generate-sml-from-xml)
    - [`generate-sml-from-bundle`](#generate-sml-from-bundle)
    - [`generate-sml-from-tabular`](#generate-sml-from-tabular)
    - [`analyze-powerbi-dax-gaps`](#analyze-powerbi-dax-gaps)
    - [`rebind-powerbi-to-atscale`](#rebind-powerbi-to-atscale)
    - [`rebind-excel-to-atscale`](#rebind-excel-to-atscale)
    - [`rebind-tableau-to-atscale`](#rebind-tableau-to-atscale)
    - [`rebind-reports-to-atscale`](#rebind-reports-to-atscale)
    - [`analyze-tableau-hive-gaps`](#analyze-tableau-hive-gaps)
    - [`generate-sml-from-ssas-multidimensional`](#generate-sml-from-ssas-multidimensional)
    - [`generate-report-from-xml`](#generate-report-from-xml)
    - [`generate-report-from-sml`](#generate-report-from-sml)
    - [`generate-dc-cube-from-sml`](#generate-dc-cube-from-sml)
    - [`generate-shared-model-plan`](#generate-shared-model-plan)
    - [`apply-shared-model-plan-option`](#apply-shared-model-plan-option)
    - [`apply-style-to-sml`](#apply-style-to-sml)
    - [`generate-sml-docs`](#generate-sml-docs)
    - [`clean-unused-sml-objects`](#clean-unused-sml-objects)
    - [`generate-ddl-from-atscale`](#generate-ddl-from-atscale)
    - [`generate-metrics-from-model`](#generate-metrics-from-model)
    - [`echo-connection-metadata`](#echo-connection-metadata)
  - Synthetic Data Generation
    - [`extract-data-shape-from-connection`](#extract-data-shape-from-connection)
    - [`generate-ddl-from-data-shape`](#generate-ddl-from-data-shape)
    - [`generate-data-from-data-shape`](#generate-data-from-data-shape)
    - [`generate-data-from-data-shape-to-connection`](#generate-data-from-data-shape-to-connection)
  - Visualization and Namespace Processing
    - [`generate-namespace-from-model`](#generate-namespace-from-model)
    - [`generate-tableau-from-namespace`](#generate-tableau-from-namespace)
    - [`generate-excel-from-namespace`](#generate-excel-from-namespace)
    - [`generate-powerbi-from-namespace`](#generate-powerbi-from-namespace)
    - [`generate-reports-from-sml`](#generate-reports-from-sml)
    - [`generate-notebook-from-connection`](#generate-notebook-from-connection)
  - Testing / Query Processing
    - [`generate-queries-from-sml`](#generate-queries-from-sml)
    - [`generate-queries-from-model`](#generate-queries-from-model)
    - [`extract-query-stats-from-atscale`](#extract-query-stats-from-atscale)
    - [`extract-queries-from-atscale`](#extract-queries-from-atscale)
    - [`execute-atscale-query-harness`](#execute-atscale-query-harness)
    - [`execute-query-on-connection`](#execute-query-on-connection)
    - [`generate-enhanced-query-results`](#generate-enhanced-query-results)
    - [`execute-run-analysis`](#execute-run-analysis)
  - AtScale Config
    - [`generate-atscale-install-yaml`](#generate-atscale-install-yaml)
    - [`atscale-list-data-sources`](#atscale-list-data-sources)
    - [`atscale-create-data-source`](#atscale-create-data-source)
    - [`atscale-list-repos`](#atscale-list-repos)
    - [`atscale-create-repo`](#atscale-create-repo)
    - [`atscale-list-deployments`](#atscale-list-deployments)
    - [`atscale-deploy-catalog`](#atscale-deploy-catalog)
    - [`atscale-list-model-errors`](#atscale-list-model-errors)
    - [`deploy-atscale-microk8s`](#deploy-atscale-microk8s)
    - [`get-dso-count`](#get-dso-count)
  - Aggregate Management
    - [`atscale-list-aggregates`](#atscale-list-aggregates)
    - [`atscale-rebuild-aggregates`](#atscale-rebuild-aggregates)
    - [`atscale-list-aggregate-build-history`](#atscale-list-aggregate-build-history)
    - [`atscale-export-aggregates`](#atscale-export-aggregates)
    - [`atscale-import-aggregates`](#atscale-import-aggregates)
  - Web Services
    - [`execute-web-services`](#execute-web-services)
  - Utilities
    - [`version`](#version)
- [End-to-end pipelines](#end-to-end-pipelines)
  - [DDL → Tableau (fully offline)](#ddl--tableau-fully-offline)
  - [Database → Tableau](#database--tableau)
  - [AtScale → Tableau](#atscale--tableau)
  - [AtScale → Excel](#atscale--excel)
  - [AtScale → Power BI](#atscale--power-bi)
  - [DDL → SML → AtScale → Tableau](#ddl--sml--atscale--tableau)
  - [SQL migration on every push](#sql-migration-on-every-push)

---

## Prerequisites

### Required secrets

Add secrets at **Settings → Secrets and variables → Actions → New repository secret**.

| Secret | Used by | Contents |
|---|---|---|
| `CONNECTIONS_FILE` | `extract-model-from-atscale`, `generate-sml-from-connection`, `generate-tableau-from-namespace`, `generate-excel-from-namespace`, `generate-powerbi-from-namespace`, `execute-sql-on-connection`, `extract-ddl-from-connection`, `extract-query-stats-from-atscale`, `extract-queries-from-atscale`, `execute-atscale-query-harness`, `atscale-list-data-sources`, `atscale-create-data-source`, `atscale-list-repos`, `atscale-create-repo`, `atscale-list-deployments`, `atscale-deploy-catalog`, `atscale-list-model-errors`, `atscale-list-aggregates`, `atscale-rebuild-aggregates`, `atscale-list-aggregate-build-history`, `atscale-export-aggregates`, `atscale-import-aggregates` | Full contents of your `connections.yaml` file (or a `systems.properties` file for the query harness operations) |
| `VM_ADMIN_PASSWORD` | `deploy-atscale-microk8s` | Password for the `atscale` OS user on the target VM |

A single `CONNECTIONS_FILE` secret can serve all operations because they all read from the same connections YAML format. See [Connection YAML](../../README.md#connection-yaml-connectionsyaml) for the full format reference.

> **Security:** Never commit `connections.yaml` to source control. Always supply it via a secret.

---

### Using the composite action

`action.yml` at the root of this repository is a GitHub [composite action](https://docs.github.com/en/actions/sharing-automations/creating-actions/creating-a-composite-action). It handles Node.js setup, dependency installation, build, and credential writing automatically.

```yaml
- uses: AtScaleInc/ps-utils@v1
  with:
    operation: extract-model-from-atscale
    connection-file: ${{ secrets.CONNECTIONS_FILE }}
    connection-name: my_connection
    model: MyModel
    output-model-file: model.yaml
```

The `operation` input is required. All other inputs are optional and operation-specific — see each operation section below for the full `with:` block.

---

## Operations

#### Model Extraction

### `extract-model-from-atscale`

[↑ Table of Contents](#table-of-contents)

Connects to a live AtScale instance via MDX and extracts a model's metrics and attributes into `model.yaml`.

**Requires:** `CONNECTIONS_FILE` secret whose named connection has either an `atscale:` entry (`url`, `username`, `password`; container hosts — pass `catalog-name`) or an `mdx:` block (`url`, `catalog_name`, `user`, and `organization_id` for installer connections).

#### Using the composite action

```yaml
- uses: AtScaleInc/ps-utils@v1
  with:
    operation: extract-model-from-atscale
    connection-file: ${{ secrets.CONNECTIONS_FILE }}
    connection-name: ats_connection
    model: Telemetry
    output-model-file: model.yaml
```

---

### `extract-model-from-sml`

[↑ Table of Contents](#table-of-contents)

Reads a local SML directory and outputs a `model.yaml` in the same format as `extract-model-from-atscale`. Use this when an SML directory is already present in the repository (e.g. committed or produced by a prior step) and no live AtScale connection is available.

**Requires:** No secrets if the SML directory is committed to the repo.

#### Using the composite action

```yaml
- uses: actions/checkout@v4

- uses: AtScaleInc/ps-utils@v1
  with:
    operation: extract-model-from-sml
    sml-dir: sml-output
    model-name: SalesModel        # optional — omit to use first model found
    output-model-file: model.yaml
```

---

#### SML Creation and Manipulation

### `execute-sql-on-connection`

[↑ Table of Contents](#table-of-contents)

Reads a SQL file, splits it into individual statements (handling string literals, quoted identifiers, and comments), and executes each one against a named database connection. Supports DDL, DML, and mixed files. Use `--dry-run true` to preview without executing, and `--on-error continue` to log failures and keep going.

**Requires:** `CONNECTIONS_FILE` secret with a `sql:` block in the named connection.

#### Using the composite action

```yaml
- uses: actions/checkout@v4

- uses: AtScaleInc/ps-utils@v1
  with:
    operation: execute-sql-on-connection
    connection-file: ${{ secrets.CONNECTIONS_FILE }}
    connection-name: snow_demo
    sql-file: migrations/001_init.sql
    on-error: stop
```

**Dry-run mode** (preview statements without executing):

```yaml
- uses: AtScaleInc/ps-utils@v1
  with:
    operation: execute-sql-on-connection
    connection-file: ${{ secrets.CONNECTIONS_FILE }}
    connection-name: snow_demo
    sql-file: migrations/001_init.sql
    dry-run: "true"
```

---

### `extract-ddl-from-connection`

[↑ Table of Contents](#table-of-contents)

Connects to a live database, reads schema metadata for each table in the target schema, and writes `CREATE TABLE` DDL statements to a file. Use `--tables` to limit extraction to specific tables or wildcard patterns.

**Requires:** `CONNECTIONS_FILE` secret with a `sql:` block in the named connection.

#### Using the composite action

```yaml
- uses: actions/checkout@v4

- uses: AtScaleInc/ps-utils@v1
  with:
    operation: extract-ddl-from-connection
    connection-file: ${{ secrets.CONNECTIONS_FILE }}
    connection-name: snow_demo
    schema: PUBLIC
    output-file: schema/extracted.ddl
```

With table filtering:

```yaml
- uses: AtScaleInc/ps-utils@v1
  with:
    operation: extract-ddl-from-connection
    connection-file: ${{ secrets.CONNECTIONS_FILE }}
    connection-name: snow_demo
    schema: PUBLIC
    tables: "Dim*,FactInternetSales"
    case-insensitive: "true"
    output-file: schema/extracted.ddl
```

---

### `generate-sml-from-connection`

[↑ Table of Contents](#table-of-contents)

Connects to a live database, introspects its schema, runs semantic model inference, and writes a complete SML directory.

**Inference highlights:** composite primary/foreign keys, FK graph-topology classification, bridge/junction table detection (classified as shared dimensions), naming convention patterns (`dim_*`, `fct_*`, `lkp_*`, `bridge_*`, `xref_*`, etc.), `information_schema` FK queries with driver-level fallback, one model relationship per hierarchy leaf level.

**Requires:** `CONNECTIONS_FILE` secret with a `sql:` block in the named connection.

Style parameters (`pii-severity`, `model-mode`, `fact-tables`, `catalog-name`, `camel-case-files`, `camel-case-measures`, `label-style`, `sample-size`, `min-hierarchies-per-dim`, `max-hierarchies-per-dim`) can also be set in `sml.style.yaml` (see [SML Style Config](../../README.md#sml-style-config-smlstyleyaml)). CLI inputs take priority over the file. Effective settings are always written to `<output-dir>/sml.style.yaml` regardless of the input config path.

#### Using the composite action

```yaml
- uses: AtScaleInc/ps-utils@v1
  with:
    operation: generate-sml-from-connection
    connection-file: ${{ secrets.CONNECTIONS_FILE }}
    connection-name: snow_demo
    model-name: SalesModel
    output-dir: sml-output
    sml-config-file: sml.style.yaml                   # optional — input settings file
    pii-severity: MEDIUM                              # optional
    model-mode: new                                  # optional; required in CI only when a collision occurs
    schema: PUBLIC                                    # optional
    fact-tables: "FactInternetSales,FactResellerSales" # optional — override auto-classification
    camel-case-files: "true"                          # optional — camelCase filenames
    camel-case-measures: "true"                       # optional — camelCase metric labels (deprecated)
    label-style: "title-case"                         # optional — label style (title-case/camel-case/none)
    min-hierarchies-per-dim: "1"                      # optional — drop dimensions with fewer hierarchies
    max-hierarchies-per-dim: "4"                      # optional — cap hierarchies per dimension
```

---

### `generate-sml-from-ddl`

[↑ Table of Contents](#table-of-contents)

Parses a SQL DDL file from the repository and generates SML files without a live database connection. No secrets required.

All inference capabilities from `generate-sml-from-connection` apply — composite keys, bridge detection, naming patterns, and one-relationship-per-hierarchy. FK constraints in the DDL (`FOREIGN KEY (…) REFERENCES …`) are parsed and used for relationship inference.

**Requires:** No secrets — the DDL file must be present in the repository.

Style parameters (`pii-severity`, `model-mode`, `fact-tables`, `catalog-name`, `camel-case-files`, `camel-case-measures`, `label-style`, `min-hierarchies-per-dim`, `max-hierarchies-per-dim`) can also be set in `sml.style.yaml` (see [SML Style Config](../../README.md#sml-style-config-smlstyleyaml)). CLI inputs take priority over the file. Effective settings are always written to `<output-dir>/sml.style.yaml` regardless of the input config path.

#### Using the composite action

```yaml
- uses: actions/checkout@v4

- uses: AtScaleInc/ps-utils@v1
  with:
    operation: generate-sml-from-ddl
    ddl-file: schema/sales.sql
    model-name: SalesModel        # optional
    output-dir: sml-output
    connection-name: snow_demo    # optional — embedded in SML files
    sml-config-file: sml.style.yaml  # optional — input settings file
    pii-severity: MEDIUM          # optional
    model-mode: new              # optional; required in CI only when a collision occurs
    fact-tables: "FactInternetSales,FactResellerSales" # optional — override auto-classification
    camel-case-files: "true"      # optional — camelCase filenames
    camel-case-measures: "true"   # optional — camelCase metric labels (deprecated)
    label-style: "title-case"     # optional — label style (title-case/camel-case/none)
    min-hierarchies-per-dim: "1"  # optional — drop dimensions with fewer hierarchies
    max-hierarchies-per-dim: "4"  # optional — cap hierarchies per dimension
```

---

### `generate-sml-from-xml`

[↑ Table of Contents](#table-of-contents)

Reads an AtScale XML project file (`project_2_0` format) and converts it to AtScale SML YAML files. No database connection or secrets required — the conversion runs entirely from the XML model definition.

When a cross-dimension level-attribute query-name collision occurs, set `model-mode: new` to rename every collision member deterministically. Set `model-mode: existing` to preserve established names and fail for explicit compatibility review. With no collision, the input is optional.

**Requires:** No secrets — the XML file must be present in the repository.

#### Using the composite action

```yaml
- uses: actions/checkout@v4

- uses: AtScaleInc/ps-utils@v1
  with:
    operation: generate-sml-from-xml
    xml-file: MyModel.xml
    output-dir: sml-output
    connection-name: my_bq_conn       # optional — auto-detected from XML if omitted
    connection-type: bigquery         # optional — written to connection file
    connection-db: my-project-id      # optional — database/project in connection file
    connection-schema: my_dataset     # optional — schema/dataset in connection file
    catalog-name: "My Catalog"        # optional — overrides the XML schema name
    model-mode: new                   # optional; required in CI only when a collision occurs
```

| Input | Required | Default | Description |
|---|---|---|---|
| `xml-file` | Yes | | Path to the AtScale XML project file |
| `output-dir` | Yes | | Directory to write SML files |
| `connection-name` | No | Auto-detected from XML | Connection `unique_name` to embed in generated files |
| `connection-type` | No | | Database dialect for the connection file (e.g. `snowflake`, `bigquery`) |
| `connection-db` | No | | Database/project name written to the connection file; when set, every dataset shares one connection instead of a separate connection per distinct database/schema pair found in the XML |
| `connection-schema` | No | | Schema/dataset name written to the connection file; when set, every dataset shares one connection instead of a separate connection per distinct database/schema pair found in the XML |
| `catalog-name` | No | XML schema name | Override the catalog label |
| `model-mode` | No | Collision-time decision | `new` renames all collision members; `existing` preserves names and reports a blocking conflict |

---

### `generate-sml-from-bundle`

[↑ Table of Contents](#table-of-contents)

Converts every project inside one or more AtScale support bundles to SML, one repository per project, and writes `summary.csv` / `summary.md`. Accepts the engine's own support-bundle zip (projects inside its `metadata.zip`), an unpacked tree with a `metadata/` directory, or a zip of such a tree. Uses the `generate-sml-from-xml` converter per project. Exits non-zero if any project failed, after attempting all of them. Pass `model-mode: new` so a query-name collision in one project cannot stall an unattended run.

**Requires:** No secrets — the bundles must be present in the workspace.

#### Using the composite action

```yaml
- uses: actions/checkout@v4

- uses: AtScaleInc/ps-utils@v1
  with:
    operation: generate-sml-from-bundle
    bundles: bundles/customer-prod.zip,bundles/customer-dev   # comma-separated
    output-dir: sml-out
    model-mode: new                   # recommended in CI
    org: default                      # optional — installer bundles only
    force: "false"                    # optional — re-convert existing output
    connection-type: snowflake        # optional — written to connection files
```

| Input | Required | Default | Description |
|---|---|---|---|
| `bundles` | Yes | | Comma-separated support bundle paths: the engine's support-bundle `.zip`, a directory containing `metadata/` or `metadata.zip`, or a zip of such a directory |
| `output-dir` | Yes | | Directory for the per-project SML repositories and the summary files |
| `force` | No | `false` | Re-convert projects whose output already exists |
| `org` | No | all | Comma-separated organisation folders to include |
| `connection-name` | No | Auto-detected | Connection `unique_name` to embed in generated files |
| `connection-type` | No | | Database dialect written to the connection files |
| `connection-db` | No | | Database name written to the connection files |
| `connection-schema` | No | | Schema name written to the connection files |
| `model-mode` | No | | `new` renames collision members; `existing` marks the project failed for review |

---

### `generate-sml-from-tabular`

[↑ Table of Contents](#table-of-contents)

Reads an SSAS Tabular model export (TMSL/XMLA `createOrReplace` JSON) and converts it to AtScale SML YAML files. No database connection or secrets required — the conversion runs entirely from the TMSL model definition, though every table's partition query is parsed to recover its real physical table/column names where possible.

Pass 1 structural migration: every fact, dimension, and relationship is built, plus metrics for mechanically-unambiguous measures. Complex DAX is left untranslated in `DEFERRED_MEASURES.md`. Dimension tables that share the same resolved physical source (Tabular's way of faking role-play, since it can't role-play a dimension) are consolidated into one SML dimension wired to facts via `role_play`.

When a cross-dimension level-attribute query-name collision occurs, set `model-mode: new` to rename every collision member deterministically. Set `model-mode: existing` to preserve established names and fail for explicit compatibility review. With no collision, the input is optional.

**Requires:** No secrets — the TMSL/XMLA file must be present in the repository.

**Getting the TMSL/XMLA export:** in SSMS, connect to the Analysis Services **Tabular** instance, right-click the database → **Script Database as** → **Create To** → **File...**. For a Tabular database (compatibility level 1200+) the saved file's contents are the TMSL `createOrReplace` JSON this operation expects, despite the `.xmla` extension. [Tabular Editor](https://tabulareditor.com/)'s Advanced Scripting (Create or Replace) produces the same script, and `Invoke-ASCmd`/the `Microsoft.AnalysisServices.Tabular` API can generate it non-interactively for a pipeline that needs to pull it fresh before conversion.

**What to expect:** a Pass 1 structural migration, not a deploy-ready model. After the step runs, pull the generated `README.md`, `DEFERRED_MEASURES.md` (untranslated DAX needing manual follow-up), and `CONVERSION_REPORT.md`/`.json` (issues by severity) as workflow artifacts so a human can review them — see the `generate-sml-from-tabular` section of the main README for the full checklist. The step fails, writing nothing, when no table in the model has a relationship.

#### Using the composite action

```yaml
- uses: actions/checkout@v4

- uses: AtScaleInc/ps-utils@v1
  with:
    operation: generate-sml-from-tabular
    xmla-file: Model.xmla
    warehouse: Snowflake
    database: MY_DB
    schema: MY_SCHEMA
    model-name: my_model
    output-dir: sml-output
    catalog-name: "My Catalog"        # optional — defaults to {model-name}_catalog
    currency: USD                     # optional — default USD
    model-mode: new                   # optional; required in CI only when a collision occurs
```

| Input | Required | Default | Description |
|---|---|---|---|
| `xmla-file` | Yes | | Path to the TMSL/XMLA export (`createOrReplace` JSON) |
| `warehouse` | Yes | | Target warehouse dialect: `Snowflake`, `Databricks`, `BigQuery`, or `Postgres` |
| `database` | Yes | | Primary connection database/catalog name |
| `schema` | Yes | | Primary connection schema name |
| `model-name` | Yes | | SML `model_unique_name` |
| `output-dir` | Yes | | Directory to write SML files |
| `catalog-name` | No | `{model-name}_catalog` | Override the catalog `unique_name` |
| `currency` | No | `USD` | Currency code used for currency-formatted metrics |
| `description` | No | | Optional catalog/model description override |
| `model-mode` | No | Collision-time decision | `new` renames all collision members; `existing` preserves names and reports a blocking conflict |

**Output:** `catalog.yml`, `connections/*.yml`, `datasets/*.yml`, `dimensions/*.yml`, `metrics/*.yml`, `models/<model-name>.yml`, `README.md`, `DEFERRED_MEASURES.md`, `CONVERSION_REPORT.md`/`.json`, and a `context/` folder (verbatim source copy + derived `ddl.sql`/`erd.mmd`/`use_case.md`/`build.yaml`).

---

### `analyze-powerbi-dax-gaps`

[↑ Table of Contents](#table-of-contents)

Analyses a Power BI `.pbix` and reports which of its report-scoped DAX measures AtScale can evaluate, judging each measure against both AtScale's client-side DAX support and the server-side DAX whitelist. No connection is required — everything is read from the file. See the [README section](../../README.md#analyze-powerbi-dax-gaps) for how the verdicts and recommendations are derived.

#### Using the composite action

```yaml
- uses: actions/checkout@v4

- uses: AtScaleInc/ps-utils@v1
  with:
    operation: analyze-powerbi-dax-gaps
    pbix-file: reports/sales.pbix
    output-dir: gap-report
```

| Input | Required | Default | Description |
|---|---|---|---|
| `pbix-file` | Yes | | Path to the Power BI `.pbix` file to analyse |
| `output-dir` | Yes | | Directory for the gap report |

**Output:** `PBIX_GAP_REPORT.md` (for people), plus `.json` and `.csv` versions for tooling, in `output-dir`.

---

### `rebind-powerbi-to-atscale`

[↑ Table of Contents](#table-of-contents)

Moves a live-connected Power BI report from an SSAS Tabular model to an AtScale model: points the connection at AtScale and renames every field reference to the AtScale attribute or measure that holds the same data. See the [README section](../../README.md#rebind-powerbi-to-atscale) for how fields are matched.

#### Using the composite action

```yaml
- uses: actions/checkout@v4

- uses: AtScaleInc/ps-utils@v1
  with:
    operation: rebind-powerbi-to-atscale
    pbix-file: reports/sales-overview.pbix
    sml-dir: sml
    xmla-server: https://atscale.example.com/engine/xmla
    source-model-file: ssas/Sales.bim
```

| Input | Required | Default | Description |
|---|---|---|---|
| `pbix-file` | Yes | | Live-connected `.pbix` to rebind |
| `sml-dir` | Yes | | SML repository of the target model |
| `xmla-server` | No | | AtScale XMLA endpoint for the report's Data Source; omit to keep the report's connection |
| `model-name` | No | | Model `unique_name`, when the repository holds several |
| `catalog` | No | catalog `unique_name` | Initial Catalog |
| `cube` | No | model `unique_name` | Cube |
| `powerbi-connection-type` | No | `analysisServicesDatabaseLive` | Or `atScaleDatabaseLive` |
| `source-model-file` | No | | SSAS model definition(s) the report was built on: a file, a comma-separated list or a folder |
| `override-file` | No | | Mapping CSV with hand-filled targets |
| `measure-entity` | No | `CubeMeasures` | Entity holding the measures |
| `name-source` | No | `label` | `label` or `unique_name` |
| `level-binding` | No | `hierarchy` | `hierarchy` or `column` |
| `output-file` | No | `<name> (AtScale).pbix` | Rebound report |
| `mapping-output-file` | No | `<name> - field mapping.csv` | Field mapping |
| `report-output-file` | No | `<name> - rebinding report.md` | Before-vs-after report |

**Output:** the rebound `.pbix`, the field mapping CSV and the before-vs-after Markdown report.

---

### `rebind-excel-to-atscale`

[↑ Table of Contents](#table-of-contents)

Moves an Excel workbook connected to SSAS (PivotTables, slicers, timelines, cube formulas) onto an AtScale model: renames every MDX name to the AtScale dimension, hierarchy, level or measure that holds the same data and points the connection at AtScale. See the [README section](../../README.md#rebind-excel-to-atscale).

#### Using the composite action

```yaml
- uses: actions/checkout@v4

- uses: AtScaleInc/ps-utils@v1
  with:
    operation: rebind-excel-to-atscale
    excel-file: reports/sales-pivot.xlsx
    sml-dir: sml
    xmla-server: https://atscale.example.com/engine/xmla
    source-model-file: ssas/Sales.bim
```

| Input | Required | Default | Description |
|---|---|---|---|
| `excel-file` | Yes | | Workbook (`.xlsx` / `.xlsm`) connected to SSAS |
| `sml-dir` | Yes | | SML repository of the target model |
| `xmla-server` | No | | AtScale XMLA endpoint; omit to keep the workbook's connection |
| `model-name` | No | | Model `unique_name`, when the repository holds several |
| `catalog` | No | catalog `unique_name` | Initial Catalog |
| `cube` | No | model `unique_name` | Cube |
| `source-model-file` | No | | SSAS model definition(s): a file, a comma-separated list or a folder |
| `override-file` | No | | Mapping CSV with hand-filled targets |
| `mdx-name-source` | No | `unique_name` | SML name written into MDX names: `unique_name` or `label` |
| `output-file` | No | `<name> (AtScale).xlsx` | Rebound workbook |
| `mapping-output-file` | No | `<name> - field mapping.csv` | Field mapping |
| `report-output-file` | No | `<name> - rebinding report.md` | Report |

**Output:** the rebound workbook, the field mapping CSV and the Markdown report.

---

### `rebind-tableau-to-atscale`

[↑ Table of Contents](#table-of-contents)

Moves a Tableau workbook whose data sources connect to SSAS (`msolap`) onto an AtScale model: data sources, shelves and filters are renamed and the connection's server, database and cube point at AtScale. See the [README section](../../README.md#rebind-tableau-to-atscale).

#### Using the composite action

```yaml
- uses: actions/checkout@v4

- uses: AtScaleInc/ps-utils@v1
  with:
    operation: rebind-tableau-to-atscale
    tableau-file: reports/sales.twbx
    sml-dir: sml
    xmla-server: https://atscale.example.com/engine/xmla
```

Inputs are those of [`rebind-excel-to-atscale`](#rebind-excel-to-atscale) with `tableau-file` (a `.twb` or `.twbx`) in place of `excel-file`.

**Output:** the rebound `.twb` / `.twbx`, the field mapping CSV and the Markdown report.

---

### `rebind-reports-to-atscale`

[↑ Table of Contents](#table-of-contents)

Rebinds every Power BI, Excel and Tableau report in a folder from SSAS to one AtScale model and summarizes the result. See the [README section](../../README.md#rebind-reports-to-atscale).

#### Using the composite action

```yaml
- uses: actions/checkout@v4

- uses: AtScaleInc/ps-utils@v1
  with:
    operation: rebind-reports-to-atscale
    reports: reports
    sml-dir: sml
    source-model-file: ssas
    xmla-server: https://atscale.example.com/engine/xmla
    output-dir: output/rebound
```

| Input | Required | Default | Description |
|---|---|---|---|
| `reports` | Yes | | A folder, a file, or a comma-separated list of reports |
| `sml-dir` | Yes | | SML repository of the target model |
| `xmla-server`, `model-name`, `catalog`, `cube`, `source-model-file`, `override-file` | No | | As in `rebind-excel-to-atscale`, applied to every report |
| `name-source` | No | `label` | SML name Power BI shows |
| `mdx-name-source` | No | `unique_name` | SML name written into Excel / Tableau MDX names |
| `output-dir` | No | `atscale` beside the first input | Folder for the results |

**Output:** a folder per report with its rebound file, field mapping and report; `REBIND_SUMMARY.md`; `override-template.csv` with each distinct unresolved field once; `rebind-summary.json`.

---

### `analyze-tableau-hive-gaps`

[↑ Table of Contents](#table-of-contents)

Scans Tableau workbooks and data sources for the Hive thrift (port `11111`) → PGWire (port `15432`) switch: which files connect to the legacy endpoint, in validation-priority order, and the `RAWSQL_*`, custom SQL and Initial SQL in them that contains HiveQL. No connection or secrets required. See the [README section](../../README.md#analyze-tableau-hive-gaps) for how findings and priorities are derived.

#### Using the composite action

```yaml
- uses: actions/checkout@v4

- uses: AtScaleInc/ps-utils@v1
  with:
    operation: analyze-tableau-hive-gaps
    tableau-path: tableau-export
    output-dir: tableau-gap-report
    atscale-host: atscale.example.com
```

| Input | Required | Default | Description |
|---|---|---|---|
| `tableau-path` | Yes | | A `.twb`, `.twbx`, `.tds` or `.tdsx` file, or a directory scanned recursively for them |
| `output-dir` | Yes | | Directory for the gap report |
| `atscale-host` | No | | Only count connections whose server contains this text |
| `legacy-port` | No | `11111` | Legacy Hive thrift port |
| `pgwire-port` | No | `15432` | PGWire port, to recognise files already migrated |

**Output:** `TABLEAU_GAP_REPORT.md`, `TABLEAU_GAP_REPORT.json`, `TABLEAU_GAP_FILES.csv` (one row per file) and `TABLEAU_GAP_FINDINGS.csv` (one row per finding), in `output-dir`.

---

### `generate-sml-from-ssas-multidimensional`

[↑ Table of Contents](#table-of-contents)

Reads an SSAS Multidimensional (classic OLAP cube) XMLA export and converts it to AtScale SML YAML files. No database connection or secrets required — the conversion runs entirely from the XMLA model definition, though each cube's DataSourceView is used to recover physical table/column names. Internally converts the XMLA to an AtScale project XML first, then reuses `generate-sml-from-xml`'s own converter.

Pass 1 structural migration: regular relationships, role-played dimensions, degenerate dimensions, synthesized hierarchies, and simple measures all convert. Many-to-many, reference (snowflaked), and parent-child dimensions are detected and reported, not converted.

When a cross-dimension level-attribute query-name collision occurs, set `model-mode: new` to rename every collision member deterministically. Set `model-mode: existing` to preserve established names and fail for explicit compatibility review. With no collision, the input is optional.

**Requires:** No secrets — the XMLA file must be present in the repository.

**Getting the XMLA export:** in SSMS, connect to the Analysis Services **Multidimensional** instance, right-click the database → **Script Database as** → **Create To** → **File...**. This produces the full `<Create><ObjectDefinition><Database>` XMLA script this operation expects.

**What to expect:** a Pass 1 structural migration, not a deploy-ready model. Pull the generated `README.md` as a workflow artifact — its "SSAS Multidimensional Import Notes" section lists every issue by severity, including every many-to-many/reference/parent-child dimension that was detected but deliberately not converted and needs a manual relationship design. See the `generate-sml-from-ssas-multidimensional` section of the main README for the full checklist.

#### Using the composite action

```yaml
- uses: actions/checkout@v4

- uses: AtScaleInc/ps-utils@v1
  with:
    operation: generate-sml-from-ssas-multidimensional
    xmla-file: Cube.xml
    output-dir: sml-output
    catalog-name: "My Catalog"        # optional — defaults to a name derived from the XMLA file
    model-mode: new                   # optional; required in CI only when a collision occurs
```

| Input | Required | Default | Description |
|---|---|---|---|
| `xmla-file` | Yes | | Path to the SSAS Multidimensional XMLA export |
| `output-dir` | Yes | | Directory to write SML files |
| `catalog-name` | No | Derived from the XMLA file | Override the catalog label |
| `connection-type` | No | | Database dialect for the connection file |
| `connection-db` | No | | Database name written to the connection file |
| `connection-schema` | No | | Schema name written to the connection file |
| `model-mode` | No | Collision-time decision | `new` renames all collision members; `existing` preserves names and reports a blocking conflict |

---

### `generate-report-from-xml`

[↑ Table of Contents](#table-of-contents)

Reads an AtScale XML project file (`project_2_0` format — the same source format `generate-sml-from-xml` converts) and writes a single, human-readable Markdown report describing every object found in the model as-is: connections, datasets (tables/queries/columns), the fact-to-dimension join graph, the schema-level attribute library, dimensions (hierarchies, levels, secondary attributes — including every scope a name is defined in, to surface cross-cube naming collisions), cubes (measures, calculated members, User Defined Aggregates, named sets, KPIs, drillthrough), and the schema-level calculated-member formula library. No database connection or secrets required.

**Requires:** No secrets — the XML file must be present in the repository.

#### Using the composite action

```yaml
- uses: actions/checkout@v4

- uses: AtScaleInc/ps-utils@v1
  with:
    operation: generate-report-from-xml
    xml-file: MyModel.xml
    output-file: MyModel-report.md   # optional — omit to print to stdout
    title: "My Model Report"         # optional — defaults to the XML schema name
```

| Input | Required | Default | Description |
|---|---|---|---|
| `xml-file` | Yes | | Path to the AtScale XML project file |
| `output-file` | No | stdout | Output Markdown file path |
| `title` | No | XML schema name | H1 title for the report |

---

### `generate-report-from-sml`

[↑ Table of Contents](#table-of-contents)

Reads an SML directory (`catalog.yml` plus `datasets/`, `dimensions/`, `metrics/`, `models/`, and optionally `connections/` and `calculations/`) and writes a single, human-readable Markdown report describing every object found in the model as-is: connections, datasets (tables/queries/columns), the fact-to-dimension join graph, dimensions (hierarchies, levels, secondary attributes, snowflake/embedded joins), models (relationships, metrics used, calculations used, degenerate dimensions, perspectives, aggregates, overrides, drillthrough), the metrics library, the calculations library, and security — followed by a Model Mapping section (per model: metrics, fact-to-dimension relationships, dimension attributes, metric coverage) and catalog-wide Issues and Recommendations with severity and a recommended fix. Mirrors `generate-report-from-xml`'s report shape and read-only intent, sourced from an SML directory instead of an AtScale XML project file. No database connection or secrets required.

**Requires:** No secrets — the SML directory must be present in the repository or workspace.

#### Using the composite action

```yaml
- uses: actions/checkout@v4

- uses: AtScaleInc/ps-utils@v1
  with:
    operation: generate-report-from-sml
    sml-dir: sml-output
    output-file: sml-report.md   # optional — omit to print to stdout
    title: "My Model Report"     # optional — defaults to the catalog label / unique_name
```

| Input | Required | Default | Description |
|---|---|---|---|
| `sml-dir` | Yes | | Path to the SML directory to report on |
| `output-file` | No | stdout | Output Markdown file path |
| `title` | No | catalog label / `unique_name` | H1 title for the report |

---

### `generate-dc-cube-from-sml`

[↑ Table of Contents](#table-of-contents)

Reads an SML directory and generates a **Data Catalog Cube**: a small AtScale model whose rows are every model / metric / fact join / dimension / attribute path in the directory. Deployed with the catalog, it lets BI users browse which metrics can be sliced by which attributes, and through which fact join keys, from Tableau, Excel or Power BI. Run it as the next step after `generate-report-from-sml`. Writes `datasets/data_catalog_relationships.yml`, four `dimensions/dc_*.yml`, five `metrics/m_dc_*.yml`, `models/data_catalog_cube.yml` and a CSV of the rows into the SML directory, ready to commit and deploy — plus the report's five model mapping tables as SML datasets and CSVs, and `data_catalog/data_catalog.sql` to create and load all six tables in the warehouse.

**Requires:** No secrets — the SML directory must be present in the repository or workspace.

#### Using the composite action

```yaml
- uses: actions/checkout@v4

- uses: AtScaleInc/ps-utils@v1
  with:
    operation: generate-report-from-sml
    sml-dir: .
    output-file: data_catalog/sml-report.md

- uses: AtScaleInc/ps-utils@v1
  with:
    operation: generate-dc-cube-from-sml
    sml-dir: .
    # connection-id: con_warehouse     # optional — defaults to the first fact dataset's connection
    # dataset-table: data_catalog      # optional — read a physical table instead of the inline query
```

| Input | Required | Default | Description |
|---|---|---|---|
| `sml-dir` | Yes | | Path to the SML directory to catalog |
| `output-dir` | No | `sml-dir` | Directory the cube's SML files are written into |
| `connection-id` | No | first fact dataset's connection | SML connection `unique_name` for the catalog dataset |
| `dataset-table` | No | | Physical table for the catalog dataset. Omit to embed the rows as an inline `VALUES` query |
| `schema` | No | the connection's `schema` | Schema the SQL script creates its tables in |
| `include-mapping-datasets` | No | `true` | Also write the five mapping tables as SML query datasets |
| `csv-output-file` | No | `data_catalog/data_catalog_relationships.csv` | Catalog rows as CSV; relative paths are written inside `output-dir` |
| `mapping-output-dir` | No | `data_catalog/mapping` | Directory for the mapping tables as CSV |
| `sql-output-file` | No | `data_catalog/data_catalog.sql` | SQL script that creates and loads all six tables |

---

### `generate-shared-model-plan`

[↑ Table of Contents](#table-of-contents)

Analyses one or more SML output directories for sharing opportunities and generates a refactoring recommendation plan.

**Requires:** No secrets — SML directories must be present in the repository or workspace.

#### Using the composite action

```yaml
- uses: actions/checkout@v4

- uses: AtScaleInc/ps-utils@v1
  with:
    operation: generate-shared-model-plan
    input-dirs: project-a,project-b   # comma-separated SML directories
    output-dir: plan-output
    threshold: "0.3"                  # optional — default 0.3
```

| Input | Required | Default | Description |
|---|---|---|---|
| `input-dirs` | Yes | | Comma-separated list of SML output directories to analyse |
| `output-dir` | Yes | | Directory where output files are written |
| `threshold` | No | `0.5` | Similarity threshold 0–1; lower values surface more options |
| `max-per-subject` | No | `3` | Maximum recommendations per subject entity; prevents flooding output with near-duplicate options |

---

### `apply-shared-model-plan-option`

[↑ Table of Contents](#table-of-contents)

Applies a `generate-shared-model-plan` recommendation YAML to create shared SML files.

**Requires:** No secrets — plan file and SML source directories must be present in the repository.

#### Using the composite action

```yaml
- uses: actions/checkout@v4

- uses: AtScaleInc/ps-utils@v1
  with:
    operation: apply-shared-model-plan-option
    plan-file: shared-plan/option-11-shared-dimension-library.yml
    shared-dir: shared
    remove-sources: "false"   # optional — set "true" to delete local source copies
    dry-run: "false"          # optional — set "true" to preview without writing files
```

| Input | Required | Default | Description |
|---|---|---|---|
| `plan-file` | Yes | | Path to the option YAML file from `generate-shared-model-plan` |
| `shared-dir` | Yes | | Base directory where shared files are written |
| `remove-sources` | No | `false` | Delete local source copies after writing the shared version |
| `dry-run` | No | `false` | Print all actions without writing or deleting any files |

---

### `apply-style-to-sml`

[↑ Table of Contents](#table-of-contents)

Re-applies display labels to an existing SML directory using a style config. Reads datasets, dimensions, and metrics YAML files in-place and rewrites their `label` fields according to the active style, then writes `STYLE.md` and `STYLE_CHANGES.md`.

**Requires:** No secrets — the SML directory must be present in the repository or workspace.

#### Using the composite action

```yaml
- uses: actions/checkout@v4

- uses: AtScaleInc/ps-utils@v1
  with:
    operation: apply-style-to-sml
    sml-dir: sml-output
    sml-config-file: sml-output/sml.style.yaml  # optional
    label-style: "title-case"                   # optional — title-case/camel-case/none
    catalog-name: "Sales Analytics"             # optional — for STYLE.md
```

| Input | Required | Default | Description |
|---|---|---|---|
| `sml-dir` | Yes | | Path to the SML output directory to update |
| `sml-config-file` | No | `<sml-dir>/sml.style.yaml` | Path to the SML style config to read settings from |
| `label-style` | No | `title-case` | Label style for all SML object labels: `title-case`, `camel-case`, or `none` (raw source names) |
| `catalog-name` | No | | Catalog display name for `STYLE.md` |

---

### `generate-sml-docs`

[↑ Table of Contents](#table-of-contents)

Reads an SML directory and generates a single Markdown reference of every SML object — catalog, connections, datasets (fact vs dimension), dimensions (hierarchies, levels, level attributes, secondary attributes, snowflake/embedded joins), models (fact→dimension relationships with a Mermaid diagram and join table, metric references, degenerate dimensions, perspectives, aggregates, overrides, drillthrough), metrics, calculations, and any security objects.

**Requires:** No secrets — the SML directory must be present in the repository or workspace.

#### Using the composite action

```yaml
- uses: actions/checkout@v4

- uses: AtScaleInc/ps-utils@v1
  with:
    operation: generate-sml-docs
    sml-dir: sml-output
    output-file: README.md                      # optional
    title: "Sales Analytics — Semantic Model"   # optional
```

| Input | Required | Default | Description |
|---|---|---|---|
| `sml-dir` | Yes | | Path to the SML directory to document |
| `output-file` | No | `README.md` | Output Markdown file. A relative path is written inside `<sml-dir>`; an absolute path is used as-is. |
| `title` | No | | H1 title for the document. Defaults to the catalog label / `unique_name`. |

---

### `clean-unused-sml-objects`

[↑ Table of Contents](#table-of-contents)

Reads an SML directory and reports every connection, dataset, dimension, metric, and calculation that no model reaches — directly, or transitively through a dimension's own level attributes, secondary attributes, or snowflake relationships. A structural check (is the object wired into a model at all), not a usage audit (has it actually been queried against a live instance). Defaults to a preview: nothing is deleted unless `apply` is `true`. Always review the report first — the analysis can't see `row_security` references or cross-references from an object type it doesn't recognize.

**Requires:** No secrets — the SML directory must be present in the repository or workspace.

#### Using the composite action

```yaml
- uses: actions/checkout@v4

- uses: AtScaleInc/ps-utils@v1
  with:
    operation: clean-unused-sml-objects
    sml-dir: sml-output
    apply: "false"          # optional — set "true" to actually delete the unused files
    output-file: CLEANUP.md # optional
```

| Input | Required | Default | Description |
|---|---|---|---|
| `sml-dir` | Yes | | Path to the SML directory to clean |
| `apply` | No | `false` | Actually delete the unused files. Defaults to a preview-only report. |
| `output-file` | No | stdout | Output Markdown report file path |
| `title` | No | | H1 title for the report. Defaults to the catalog label / `unique_name`. |

---

### `generate-ddl-from-atscale`

[↑ Table of Contents](#table-of-contents)

Generates DDL (`CREATE TABLE` statements) by reading table and column metadata directly from an AtScale data source via the REST API. No direct database connection is required — AtScale acts as the metadata broker.

**Requires:** `CONNECTIONS_FILE` secret with an `atscale:` block. Set `apiToken` to a Design Center API token — it is automatically exchanged for a JWT via `POST /v1/token`.

#### Using the composite action

```yaml
- uses: actions/checkout@v4

- uses: AtScaleInc/ps-utils@v1
  with:
    operation: generate-ddl-from-atscale
    connection-file:          ${{ secrets.CONNECTIONS_FILE }}
    atscale-connection-name:  my_atscale
    data-source-name:         snowflake_prod
    database:                 MY_DATABASE
    schema:                   PUBLIC
    output-file:              schema.ddl   # optional, omit to print to stdout
```

With a table filter:

```yaml
- uses: AtScaleInc/ps-utils@v1
  with:
    operation: generate-ddl-from-atscale
    connection-file:          ${{ secrets.CONNECTIONS_FILE }}
    atscale-connection-name:  my_atscale
    data-source-name:         snowflake_prod
    database:                 MY_DATABASE
    schema:                   PUBLIC
    tables:                   "fact_*,dim_*"
    output-file:              schema.ddl
```

| Input | Required | Default | Description |
|---|---|---|---|
| `atscale-connection-name` | Yes | | Name of the AtScale connection entry in the connections file |
| `connection-file` | Yes | | Contents of the connections YAML (pass via secret) |
| `data-source-name` | Yes | | Name of the data source as registered in AtScale (display name or `connectionId`) |
| `database` | Yes | | Database (catalog) name to read tables from |
| `schema` | Yes | | Schema name to read tables from |
| `tables` | No | all tables | Comma-separated table names or glob patterns (`*`, `?`) — e.g. `"fact_*,dim_*"` |
| `output-file` | No | stdout | Output file path for the generated DDL |
| `insecure` | No | `true` | Skip TLS certificate verification |

**Output:** One `CREATE TABLE` statement per matched table, preceded by a header comment identifying the data source, database, schema, and timestamp.

**Discovery flow:**
1. Calls `GET /wapi/p/data-warehouses` to resolve `data-source-name` → `connectionId`
2. Calls `GET /v1/data-sources/conn/{connectionId}/databases/{database}/schemas/{schema}/tables` to enumerate tables
3. Calls `GET /v1/data-sources/conn/{connectionId}/databases/{database}/schemas/{schema}/tables/{table}/info` per table for column metadata

**Foreign keys:** The AtScale data-source metadata API exposes column-level information only — FK relationships are not available. The DDL header will include a comment noting this. Use `extract-ddl-from-connection` for FK support via a direct database connection.

The connections file must have an `atscale:` block in the named entry:

```yaml
connections:
  my_atscale:
    atscale:
      url: https://atscale.example.com
      apiToken: "<Design Center API token>"   # recommended
      # or: username / password with Keycloak
```

---

### `generate-metrics-from-model`

[↑ Table of Contents](#table-of-contents)

Reads a `model.yaml` file, reconstructs a SemanticModel from its `mdx` and `sql` sections, and runs the analysis-suggestions engine to produce a ranked list of suggested metric × dimension combinations. Each suggestion includes a relevance score, analysis type, measure details, and the dimensions to slice by. Useful for quickly discovering the most analytically valuable queries a model supports.

**Output formats:**
- `text` (default) — human-readable numbered list
- `yaml` — structured YAML suitable for downstream processing

**Requires:** No secrets — only a `model.yaml` file produced by a prior step or committed to the repo.

#### Parameters

| Parameter | Default | Description |
|---|---|---|
| `model-file` | — | Path to the `model.yaml` file (**required**) |
| `model-name` | first model | Model name when `model.yaml` contains multiple models |
| `sml-config-file` | `sml.style.yaml` | Path to the SML style config to read settings from. Effective settings are written to `sml.style.yaml` in the output file's directory after generation. |
| `max-suggestions` | `25` | Maximum number of suggestions to output. Can also be set in `sml.style.yaml`. |
| `min-score` | `0.5` | Minimum relevance score [0–1]. Can also be set in `sml.style.yaml`. |
| `include-tuples` | `true` | Include multi-dimension suggestions. Can also be set in `sml.style.yaml`. |
| `format` | `text` | Output format: `text` or `yaml` |
| `output-file` | stdout | File to write output to (omit to print to stdout) |

#### Using the composite action

```yaml
- uses: actions/checkout@v4

- uses: AtScaleInc/ps-utils@v1
  with:
    operation: generate-metrics-from-model
    model-file: model.yaml
    max-suggestions: "20"         # optional, default 25
    min-score: "0.6"              # optional, default 0.5
    include-tuples: "true"        # optional, default true
    output-file: suggestions.txt  # optional, prints to stdout if omitted
```

**Using a style config file** (persist settings between runs):

```yaml
- uses: AtScaleInc/ps-utils@v1
  with:
    operation: generate-metrics-from-model
    model-file: model.yaml
    sml-config-file: sml.style.yaml   # optional, default "sml.style.yaml"
    output-file: suggestions.txt
```

**YAML output** (for downstream scripting):

```yaml
- uses: AtScaleInc/ps-utils@v1
  with:
    operation: generate-metrics-from-model
    model-file: model.yaml
    format: yaml
    output-file: suggestions.yaml
```

---

### `echo-connection-metadata`

[↑ Table of Contents](#table-of-contents)

Prints the schemas, tables, columns and foreign keys visible through a database connection, as JSON in the job log. Useful for checking that a connection entry is configured correctly before running `generate-sml-from-connection` or `extract-ddl-from-connection` against it.

The schema name is upper-cased before it is queried, which suits Snowflake. On databases with case-sensitive lower-case schema names, such as PostgreSQL, the lookup will not match.

**Requires:** `CONNECTIONS_FILE` secret with a `sql:` block on the named connection.

#### Using the composite action

```yaml
- uses: AtScaleInc/ps-utils@v1
  with:
    operation: echo-connection-metadata
    connection-file: ${{ secrets.CONNECTIONS_FILE }}
    connection-name: snow_demo
```

| Input | Required | Default | Description |
|---|---|---|---|
| `connection-file` | Yes | | Contents of the connections YAML (pass via secret) |
| `connection-name` | Yes | | Connection name in the file |
| `schema` | No | connection's `sql.schema`, else `PUBLIC` | Schema to read metadata from |

**Output:** a JSON object with `schemas`, `tables`, `columns` and `foreignKeys` arrays read from `INFORMATION_SCHEMA`.

---

#### Synthetic Data Generation

### `extract-data-shape-from-connection`

[↑ Table of Contents](#table-of-contents)

Connects to a live database, reads an SML model to understand the semantic layer structure, and extracts a statistical fingerprint of the data without reading any actual values. The fingerprint captures hierarchy level cardinalities, rollup ratios, leaf-level fact densities, measure distributions, and conformed dimension overlap.

All entity names are replaced with opaque sequential IDs (`D1`, `D1.H1`, `F1`, `F1.M2`). Large fact tables are automatically sampled via `TABLESAMPLE SYSTEM` or a `LIMIT`-based fallback.

**Requires:** `CONNECTIONS_FILE` secret with a `sql:` block in the named connection. An SML directory (from `generate-sml-from-connection` or `generate-sml-from-ddl`) must be available in the workspace.

#### Using the composite action

```yaml
- uses: actions/checkout@v4

- uses: AtScaleInc/ps-utils@v1
  with:
    operation: generate-sml-from-connection
    connection-file: ${{ secrets.CONNECTIONS_FILE }}
    connection-name: snow_demo
    output-dir: sml-output

- uses: AtScaleInc/ps-utils@v1
  with:
    operation: extract-data-shape-from-connection
    connection-file: ${{ secrets.CONNECTIONS_FILE }}
    connection-name: snow_demo
    sml-path: sml-output
    output-file: data-shape.yaml
```

With sampling tuning and MySQL (`--no-tablesample`):

```yaml
- uses: AtScaleInc/ps-utils@v1
  with:
    operation: extract-data-shape-from-connection
    connection-file: ${{ secrets.CONNECTIONS_FILE }}
    connection-name: mysql_prod
    sml-path: sml-output
    output-file: data-shape.yaml
    target-fact-rows: "50000"
    target-column-rows: "5000"
    tablesample: "false"
```

| Input | Required | Default | Description |
|---|---|---|---|
| `connection-name` | Yes | | Name of the connection entry in the connections file |
| `sml-path` | Yes | | Path to the SML output directory or a model.yml file |
| `connection-file` | Yes | | Contents of the connections YAML (pass via secret) |
| `output-file` | No | `data-shape.yaml` | Output path for the fingerprint YAML |
| `target-fact-rows` | No | `100000` | Target row count for fact table sampling (0 = no limit) |
| `target-column-rows` | No | `10000` | Target row count for measure column sampling (0 = no limit) |
| `tablesample` | No | `true` | Set to `"false"` to disable `TABLESAMPLE SYSTEM` (required for MySQL/MariaDB) |
| `serial` | No | `"false"` | Set to `"true"` to profile dimensions one at a time instead of in parallel. Use when the database enforces a low per-user connection limit |
| `preserve-meta-data` | No | `"false"` | Set to `"true"` to store original table and column names in the fingerprint so that subsequent data generation creates tables matching the SML model schema |

**Output:** A `data-shape.yaml` fingerprint file with obfuscated statistics. Pass `preserve-meta-data: "true"` to also embed a `metadata:` block containing the original physical names. See [STATISTICS.md](../system/STATISTICS.md) for the full algorithm description.

---

### `generate-ddl-from-data-shape`

[↑ Table of Contents](#table-of-contents)

Reads a `data-shape.yaml` fingerprint file and emits `CREATE TABLE` DDL. No database connection is required — the fingerprint contains all structural information needed to reconstruct the schema.

Dimension tables are emitted first so foreign key references are always valid. Table and column names are synthetic and deterministic: the same fingerprint always produces identical DDL.

**Requires:** No secrets. The fingerprint file must be present in the workspace (typically an artifact from a prior `extract-data-shape-from-connection` step).

#### Using the composite action

```yaml
# Typical pipeline: extract shape → generate DDL
- uses: AtScaleInc/ps-utils@v1
  with:
    operation: extract-data-shape-from-connection
    connection-file: ${{ secrets.CONNECTIONS_FILE }}
    connection-name: snow_demo
    sml-path: sml-output
    output-file: data-shape.yaml

- uses: AtScaleInc/ps-utils@v1
  with:
    operation: generate-ddl-from-data-shape
    input-file: data-shape.yaml
    output-file: schema.sql
```

With Snowflake dialect:

```yaml
- uses: AtScaleInc/ps-utils@v1
  with:
    operation: generate-ddl-from-data-shape
    input-file: data-shape.yaml
    dialect: snowflake
    output-file: schema_snowflake.sql
```

| Input | Required | Default | Description |
|---|---|---|---|
| `input-file` | No | `data-shape.yaml` | Path to the fingerprint YAML file |
| `output-file` | No | stdout | Output path for the generated DDL |
| `dialect` | No | `ansi` | SQL dialect: `ansi`, `postgresql`, `snowflake`, `mysql`, `bigquery`, `databricks`. BigQuery and Databricks omit `PRIMARY KEY` / `FOREIGN KEY` constraints |
| `preserve-meta-data` | No | `"false"` | Set to `"true"` to use original table and column names from the fingerprint metadata block. Only has effect when the fingerprint was extracted with `preserve-meta-data: "true"` |

**Dialect notes:** `bigquery` omits `PRIMARY KEY`/`FOREIGN KEY` constraints. `snowflake` maps integers to `NUMBER(n,0)`. All others use standard ANSI types.

---

### `generate-data-from-data-shape`

[↑ Table of Contents](#table-of-contents)

Reads a `data-shape.yaml` fingerprint and generates statistically equivalent synthetic CSV data. No database connection is required.

**Requires:** No secrets. The fingerprint file must be present in the workspace.

#### Using the composite action

```yaml
- uses: AtScaleInc/ps-utils@v1
  with:
    operation: generate-data-from-data-shape
    input-file: data-shape.yaml
    output-dir: data
```

With scale factor and seed:

```yaml
- uses: AtScaleInc/ps-utils@v1
  with:
    operation: generate-data-from-data-shape
    input-file: data-shape.yaml
    output-dir: data
    scale-factor: "0.01"
    seed: "42"
```

| Input | Required | Default | Description |
|---|---|---|---|
| `input-file` | No | `data-shape.yaml` | Path to the fingerprint YAML file |
| `output-dir` | No | `data` | Directory where CSV files are written |
| `scale-factor` | No | `1.0` | Scale row and member counts |
| `seed` | No | — | Integer seed for reproducible output |
| `reports-dir` | No | `<output-dir>/_reports` | Directory for security audit artifacts |
| `preserve-meta-data` | No | `"false"` | Set to `"true"` to use original table and column names from the fingerprint metadata block. Only has effect when the fingerprint was extracted with `preserve-meta-data: "true"` |

**Output:** One CSV per table — dimensions first (`dim_1.csv`, …), facts second (`fact_1.csv`, …). A `_reports/` subdirectory also receives `pipeline_isolation_report.json`, `generation_manifest.json`, and `integrity_report.json` — the audit artifacts required by the cube promotion checklist (see [STATISTICS.md §Security & Compliance Controls](../system/STATISTICS.md#security--compliance-controls)).

---

### `generate-data-from-data-shape-to-connection`

[↑ Table of Contents](#table-of-contents)

End-to-end pipeline: reads a `data-shape.yaml` fingerprint, generates synthetic data in memory, and loads it into a live database. Optionally drops and recreates the schema first.

**Requires:** `CONNECTIONS_FILE` secret with a `sql:` block for the named connection.

#### Using the composite action

Minimal — insert into existing tables:

```yaml
- uses: AtScaleInc/ps-utils@v1
  with:
    operation: generate-data-from-data-shape-to-connection
    connection-file: ${{ secrets.CONNECTIONS_FILE }}
    connection-name: snow_demo
    input-file: data-shape.yaml
```

Full pipeline — extract shape, generate DDL, populate:

```yaml
- uses: AtScaleInc/ps-utils@v1
  with:
    operation: extract-data-shape-from-connection
    connection-file: ${{ secrets.CONNECTIONS_FILE }}
    connection-name: snow_prod
    sml-path: sml-output
    output-file: data-shape.yaml

- uses: AtScaleInc/ps-utils@v1
  with:
    operation: generate-data-from-data-shape-to-connection
    connection-file: ${{ secrets.CONNECTIONS_FILE }}
    connection-name: snow_sandbox
    input-file: data-shape.yaml
    drop-if-exists: "true"
    dialect: snowflake
    schema: PUBLIC
    scale-factor: "0.1"
    seed: "42"
```

| Input | Required | Default | Description |
|---|---|---|---|
| `connection-file` | Yes | — | Connections YAML secret |
| `connection-name` | Yes | — | Name of the target connection |
| `input-file` | No | `data-shape.yaml` | Path to the fingerprint YAML file |
| `scale-factor` | No | `1.0` | Scale row and member counts |
| `seed` | No | — | Integer seed for reproducible output |
| `create-tables` | No | `false` | Emit `CREATE TABLE` before inserting |
| `drop-if-exists` | No | `false` | `DROP TABLE IF EXISTS` before creating — implies `create-tables` |
| `dialect` | No | auto / `ansi` | SQL dialect for `CREATE TABLE` and `INSERT`: `ansi`, `postgresql`, `snowflake`, `mysql`, `bigquery`, `databricks`. When omitted, the dialect is read from the connection config (`sql.dialect`); falls back to `ansi` |
| `batch-size` | No | `500` | Rows per `INSERT` statement |
| `schema` | No | — | Schema prefix to qualify table names (e.g. `PUBLIC`; a dataset on BigQuery). On BigQuery, defaults to the connection's `sql.schema` (or `sql.dataset`) and is required if neither is set |
| `reports-dir` | No | `_reports` | Directory for security audit artifacts |
| `preserve-meta-data` | No | `"false"` | Set to `"true"` to use original table and column names from the fingerprint metadata block. Only has effect when the fingerprint was extracted with `preserve-meta-data: "true"` |

**Operation order:** DROP facts → DROP dims → CREATE dims → CREATE facts → INSERT dims (parallel) → INSERT facts (parallel). Dimension inserts run in parallel; fact inserts run in parallel after all dimensions complete, ensuring FK constraints are respected throughout.

**Security artifacts:** a `_reports/` directory is emitted alongside the working directory containing `pipeline_isolation_report.json`, `generation_manifest.json`, and `integrity_report.json`. These satisfy the cube promotion checklist and confirm (a) no real data was accessed during generation, (b) every `_key` column value is a positive integer allocated in-process, and (c) every fact FK value resolves to a dimension leaf key. See [STATISTICS.md §Security & Compliance Controls](../system/STATISTICS.md#security--compliance-controls) for the full list.

---

#### Visualization and Namespace Processing

### `generate-namespace-from-model`

[↑ Table of Contents](#table-of-contents)

Reads a `model.yaml` file and auto-generates a namespace YAML using the analysis-suggestions engine. Each suggestion becomes a worksheet (`line`, `bar`, or `text`). Time-based line charts include an `xAxisGranularity` field and the granularity is embedded in the worksheet title (e.g. "Sum Queries by Week"). The output is ready to pass directly to any BI generator.

**Requires:** No secrets — only a `model.yaml` file produced by a prior step or committed to the repo.

#### Using the composite action

```yaml
- uses: actions/checkout@v4

- uses: AtScaleInc/ps-utils@v1
  with:
    operation: generate-namespace-from-model
    model-file: model.yaml
    title: "Sales Analytics"      # optional
    max-suggestions: "20"         # optional, default 25
    min-score: "0.5"              # optional, default 0.5
    output-file: namespace.yaml
```

---

### `generate-tableau-from-namespace`

[↑ Table of Contents](#table-of-contents)

Generates a Tableau `.twb` workbook from a namespace YAML and a model YAML.

**Requires:** `CONNECTIONS_FILE` secret with a `sql:` block in the named connection.

#### Using the composite action

```yaml
- uses: actions/checkout@v4

- uses: AtScaleInc/ps-utils@v1
  with:
    operation: generate-tableau-from-namespace
    connection-file: ${{ secrets.CONNECTIONS_FILE }}
    connection-name: ats_connection
    namespace-file: namespace.yaml
    model-file: model.yaml
    aliases-file: aliases.yaml    # optional
    tableau-version: "2025"       # optional, default 2025
    target-file: tableau.twb
```

| Input | Required | Default | Description |
|---|---|---|---|
| `connection-file` | Yes | | Contents of the connections YAML (pass via secret) |
| `connection-name` | No | `default` | Connection name in the file |
| `namespace-file` | No | `analysis/namespace.yaml` | Path to the namespace YAML |
| `model-file` | No | `model.yaml` | Path to the model YAML |
| `aliases-file` | No | | Path to an optional column aliases YAML |
| `tableau-version` | No | `2025` | Target Tableau version: `2025` or `2024` |
| `target-file` | No | `tableau.twb` | Output path for the workbook |

---

### `generate-excel-from-namespace`

[↑ Table of Contents](#table-of-contents)

Generates an Excel workbook (`.xlsx`) from a namespace YAML and a model YAML. Each dashboard in the namespace becomes a visible sheet containing:

- One chart per tile styled according to `graphType` (`bar`, `line`, `pie`, `area`)
- CUBE formula data sections in far-right columns — Excel evaluates these against AtScale via MDX/XMLA
- An OLAP pivot table on the hidden `_Connections` sheet — click **Data → Refresh All** to load live data
- Number formatting from the worksheet `format` field (`integer`, `decimal:N`, `percent:N`, `currency:N`)

**Requires:** `CONNECTIONS_FILE` secret whose named connection has either an `atscale:` entry (`url`, `username`, `password`; container hosts — pass `catalog-name`) or an `mdx:` block (`url`, `catalog_name`, `user`, and `organization_id` for installer connections).

#### Using the composite action

```yaml
- uses: actions/checkout@v4

- uses: AtScaleInc/ps-utils@v1
  with:
    operation: generate-excel-from-namespace
    connection-file: ${{ secrets.CONNECTIONS_FILE }}
    connection-name: ats_connection
    namespace-file: analysis/namespace.yaml
    model-file: model.yaml
    aliases-file: aliases.yaml    # optional
    target-file: analysis/workbook.xlsx
```

| Input | Required | Default | Description |
|---|---|---|---|
| `connection-file` | Yes | | Contents of the connections YAML (pass via secret) |
| `connection-name` | No | `default` | Connection name in the file |
| `namespace-file` | No | `analysis/namespace.yaml` | Path to the namespace YAML |
| `model-file` | No | `model.yaml` | Path to the model YAML |
| `aliases-file` | No | | Path to an optional column aliases YAML |
| `target-file` | No | `analysis/workbook.xlsx` | Output path for the Excel workbook |

---

### `generate-powerbi-from-namespace`

[↑ Table of Contents](#table-of-contents)

Generates a Power BI project folder (`.pbip`) from a namespace YAML and a model YAML. One page is created per worksheet. The `graphType` maps to Power BI visual types: `bar` → `columnChart` or `barChart` (based on whether `xAxis` is a measure), `line` → `lineChart`, `text` → `cardVisual`.

The output is written to `output/<target-folder>/` and can be opened directly in Power BI Desktop.

**Requires:** `CONNECTIONS_FILE` secret with an `mdx:` block, and the referenced user must have a `token` field (Power BI uses token-based MDX auth, not password).

#### Using the composite action

```yaml
- uses: actions/checkout@v4

- uses: AtScaleInc/ps-utils@v1
  with:
    operation: generate-powerbi-from-namespace
    connection-file: ${{ secrets.CONNECTIONS_FILE }}
    connection-name: ats_connection
    namespace-file: analysis/namespace.yaml
    model-file: model.yaml
    aliases-file: aliases.yaml    # optional
    target-folder: powerbi
```

| Input | Required | Default | Description |
|---|---|---|---|
| `connection-file` | Yes | | Contents of the connections YAML (pass via secret) |
| `connection-name` | No | `default` | Connection name in the file |
| `namespace-file` | No | `analysis/namespace.yaml` | Path to the namespace YAML |
| `model-file` | No | `model.yaml` | Path to the model YAML |
| `aliases-file` | No | | Path to an optional column aliases YAML |
| `target-folder` | No | `powerbi` | Report folder name (written under `output/`) |

---

### `generate-reports-from-sml`

[↑ Table of Contents](#table-of-contents)

Generates starter Excel, Power BI and Tableau reports and test queries from an SML model in one step, and checks every output offline (Excel parts well-formed, Power BI JSON valid, Tableau measures numeric). See the [README section](../../README.md#generate-reports-from-sml).

#### Using the composite action

```yaml
- uses: actions/checkout@v4

- uses: AtScaleInc/ps-utils@v1
  with:
    operation: generate-reports-from-sml
    sml-dir: sml
    output-dir: output/reports
```

| Input | Required | Default | Description |
|---|---|---|---|
| `sml-dir` | Yes | | SML folder |
| `model-name` | No | first model | Model label or `unique_name` |
| `output-dir` | No | `output/reports` | Folder for every output |
| `tools` | No | `excel,powerbi,tableau` | Report tools to generate |
| `connection-file` | No | placeholder | Connections YAML (store as a secret); without it the reports point at `atscale.example.com` |
| `connection-name` | No | `atscale` | Connection in the connections file |
| `tableau-version` | No | `2025` | `2025` or `2024` |
| `max-suggestions` | No | `25` | Most worksheets suggested |
| `min-score` | No | `0.5` | Lowest score of a suggested worksheet |

**Output:** the model and namespace YAML (and the placeholder connection, when no `connection-file` is given), `excel/`, `powerbi/`, `tableau/`, `queries/`, and `REPORTS_CHECK.md` / `reports-check.json` with each step and check. The step fails if any check fails. Passwords in `connection-file` are not written to the output.

---

### `generate-notebook-from-connection`

[↑ Table of Contents](#table-of-contents)

Writes a starter Jupyter notebook for the [`atscale` Python package](https://pypi.org/project/atscale/), pre-filled with the connection details from a connection's `mdx:` block. The notebook:

1. installs the `atscale` package,
2. connects to the AtScale instance with the connection user's credentials,
3. prompts you to pick what to explore — a project on Installer, or a repo and then a catalog on Container — and then a data model,
4. lists the model's folders, numeric and categorical features, dimensions and hierarchies, and
5. ends with an empty `data_model.get_data(feature_list=[])` query for you to fill in.

The connection entry decides which flavour of notebook is written:

| Connection | `atscale` version | Connects with | Selection |
|---|---|---|---|
| `installer: true` | `atscale < 3` | `mdx.url`, `mdx.organization_id`, user | `client.select_project()` |
| otherwise (Container) | latest | `mdx.url`, user | `client.select_repo()` → `repo.select_catalog()` |

The `mdx.user` key must name an entry under `users:` with a `username` and `password`.

**Security:** the notebook contains that password in plain text. Do not upload it as a build artifact or commit it.

**Requires:** `CONNECTIONS_FILE` secret with an `mdx:` block on the named connection.

#### Using the composite action

```yaml
- uses: AtScaleInc/ps-utils@v1
  with:
    operation: generate-notebook-from-connection
    connection-file: ${{ secrets.CONNECTIONS_FILE }}
    connection-name: my_atscale
    target-file: atscale.ipynb
```

| Input | Required | Default | Description |
|---|---|---|---|
| `connection-file` | Yes | | Contents of the connections YAML (pass via secret) |
| `connection-name` | No | `default` | Connection whose `mdx:` block is used |
| `target-file` | No | `notebook.ipynb` | Output path for the notebook. Its folder must already exist |

---

#### Testing / Query Processing

### `generate-queries-from-sml`

[↑ Table of Contents](#table-of-contents)

Reads an SML directory and generates XMLA (MDX) and SQL query JSON files, both compatible with `execute-atscale-query-harness`. Each file covers every metric as a grand-total query and every hierarchy level as a per-level breakdown query selecting all model metrics.

#### Using the composite action

```yaml
- uses: AtScaleInc/ps-utils@v1
  with:
    operation: generate-queries-from-sml
    sml-dir: sml
    xmla-output-file: queries/model_xmla.json
    sql-output-file: queries/model_sql.json
```

| Input | Required | Default | Description |
|---|---|---|---|
| `sml-dir` | Yes | | Path to the SML directory |
| `model-name` | No | First model found | Model `label` or `unique_name` to use |
| `cube-name` | No | Model label | Override the cube name used in MDX `FROM` and SQL `FROM` clauses |
| `metrics-per-level-query` | No | `all` | `all`: one level-breakdown query per level selecting every metric. `each`: one query per (level, metric), named `Dim \| Hierarchy \| Level \| Metric`, so a metric not defined over a dimension (another fact / measure group) fails only its own query instead of every breakdown on that level |
| `xmla-output-file` | Yes | | Path to write the XMLA (MDX) query JSON |
| `sql-output-file` | Yes | | Path to write the SQL query JSON |

---

### `generate-queries-from-model`

[↑ Table of Contents](#table-of-contents)

Reads a `model.yaml` file (output of `extract-model-from-atscale` or `extract-model-from-sml`) and generates the same XMLA and SQL query JSON files as `generate-queries-from-sml`. Use this when a `model.yaml` is already available instead of a raw SML directory.

#### Using the composite action

```yaml
- uses: AtScaleInc/ps-utils@v1
  with:
    operation: generate-queries-from-model
    model-file: model.yaml
    xmla-output-file: queries/model_xmla.json
    sql-output-file: queries/model_sql.json
```

| Input | Required | Default | Description |
|---|---|---|---|
| `model-file` | Yes | | Path to the `model.yaml` file |
| `model-name` | No | First model found | Top-level model key when the file contains multiple models |
| `cube-name` | No | Model name | Override the cube name used in MDX `FROM` and SQL `FROM` clauses |
| `metrics-per-level-query` | No | `all` | `all`: one level-breakdown query per level selecting every metric. `each`: one query per (level, metric), named `Dim \| Hierarchy \| Level \| Metric`, so a metric not defined over a dimension (another fact / measure group) fails only its own query instead of every breakdown on that level |
| `xmla-output-file` | Yes | | Path to write the XMLA (MDX) query JSON |
| `sql-output-file` | Yes | | Path to write the SQL query JSON |

---

### `extract-query-stats-from-atscale`

[↑ Table of Contents](#table-of-contents)

Paginates through the AtScale query history REST API for a given time window and writes a CSV occurrence matrix showing how many user queries involved each (dimension attribute × measure) pair. Mirrors the analysis in `query_histogram_updated.ipynb`.

**Requires:** `CONNECTIONS_FILE` secret whose named connection has either an `atscale:` entry (`url`, `username`, `password`; container hosts — pass `catalog-name`) or an `mdx:` block (`url`, `catalog_name`, `user`, and `organization_id` for installer connections).

#### Using the composite action

```yaml
- uses: AtScaleInc/ps-utils@v1
  with:
    operation: extract-query-stats-from-atscale
    connection-file: ${{ secrets.CONNECTIONS_FILE }}
    connection-name: ats_connection
    model: MyModel
    output-dir: query-stats
    window-days: "30"         # optional — look-back window (default 30)
    monthly: "true"           # optional — also write month-by-month CSV
    monthly-year: "2025"      # optional — year for monthly breakdown
```

| Input | Required | Default | Description |
|---|---|---|---|
| `connection-file` | Yes | | Contents of the connections YAML (pass via secret) |
| `connection-name` | Yes | | Connection name in the file |
| `model` | Yes | | AtScale model (cube) name to analyse |
| `catalog-name` | No | `mdx.catalog_name` | AtScale catalog (project) name containing the model. Defaults to `mdx.catalog_name`; required when the connection has no `mdx:` block (e.g. a container connection with only an `atscale:` entry). |
| `output-dir` | No | `.` | Directory to write the output CSV files |
| `window-days` | No | `30` | Days to look back when no explicit date range is given |
| `start-date` | No | | Explicit window start (ISO-8601, e.g. `2025-01-01T00:00:00Z`). Overrides `window-days`. |
| `end-date` | No | now | Explicit window end (ISO-8601). Only used when `start-date` is set. |
| `monthly` | No | `false` | When `true`, also writes `{catalog}_{model}_monthly_occurrences.csv` |
| `monthly-year` | No | current year | Calendar year for the monthly breakdown |
| `limit` | No | `100` | Page size for the query history API. The engine serves at most 101 rows per page, so values above 100 are clamped to 100; every page is still fetched. |
| `query-source` | No | `user` | Which queries to read: `user` (queries sent by clients), `system` (engine-issued — aggregate builds, canaries, …) or `all` |
| `num-queries` | No | `10` | Max sample query IDs retained per (attribute, measure) pair |

**Outputs:**
- `{output-dir}/{catalog}_{model}_queries.csv` — one row per query: `query_id`, `received`, `duration_ms`, `user_id`, `cube_name`, `class`, `aggregate_count`, `subquery_count`. `class` is how the query was answered, first match wins: **cache** (a subquery was served from the engine's local result cache, or the query sent no subquery), **agg** (the engine used an aggregate), **raw** (the warehouse answered without an aggregate). The log prints the totals per class.
- `{output-dir}/{catalog}_{model}_occurrences.csv` — occurrence count for every (attribute, measure) pair in the model
- `{output-dir}/{catalog}_{model}_metric_by_hierarchy.csv` — long-form table: dimension, hierarchy, level, metric, and occurrence count for every observed combination
- `{output-dir}/{catalog}_{model}_metric_pivot.csv` — pivot table with metrics as rows, `"Hierarchy > Level"` pairs as columns, and occurrence counts as cell values
- `{output-dir}/{catalog}_{model}_monthly_occurrences.csv` — month-by-month counts for all 12 months of `monthly-year` (only when `monthly: "true"`). Months are UTC calendar months (Jan 1 00:00:00Z up to Feb 1 00:00:00Z, and so on), whatever the machine's time zone, and each query is counted in the month it was **received** — including one that finishes after midnight.

---

### `extract-queries-from-atscale`

[↑ Table of Contents](#table-of-contents)

Connects to the AtScale internal Postgres backend and extracts deduplicated query history for one or more models. Outputs one JSON file per (model, protocol) pair for use with `execute-atscale-query-harness`. Accepts both `connections.yaml` and `systems.properties`.

**Requires:** `CONNECTIONS_FILE` secret containing either a `connections.yaml` file (with a `sql:` block pointing at the AtScale Postgres backend) or a `systems.properties` file.

#### Using the composite action

```yaml
- uses: AtScaleInc/ps-utils@v1
  with:
    operation: extract-queries-from-atscale
    connection-file: ${{ secrets.CONNECTIONS_FILE }}
    connection-name: ats_postgres
    models: "SalesModel,InventoryModel"
    days: "60"                  # optional, default 60
    protocol: all               # optional — sql, xmla, or all
    min-executions: "2"         # optional — exclude queries seen < N times
    output-dir: queries         # optional, default queries
```

| Input | Required | Default | Description |
|---|---|---|---|
| `connection-file` | Yes | | Contents of `connections.yaml` or a `systems.properties` file (pass via secret) |
| `connection-name` | No | `default` | Connection name within `connections.yaml` (ignored for `.properties` files) |
| `models` | No* | | Comma-separated model/cube names. Required for YAML mode; overrides `atscale.models` for `.properties` mode |
| `days` | No | `60` | Look-back window in days |
| `output-dir` | No | `queries` | Directory to write output JSON files |
| `protocol` | No | `all` | Protocol to extract: `sql`, `xmla`, or `all` |
| `min-executions` | No | `1` | Exclude queries seen fewer than N times |
| `db-schema` | No | connection schema, then `atscale`/`engine` | Postgres schema prefix. Defaults to the `schema` field in the connection entry, then `atscale` (installer) or `engine` (container) based on the `installer` flag. |

\* Required when using a `connections.yaml` file.

**Outputs:** JSON files in `output-dir`, one per (model, protocol) pair — `{model}_sql_queries.json`, `{model}_sql_installer_queries.json`, `{model}_xmla_queries.json`. Each record is one distinct query text: `numTimes` counts executions (not subqueries), cache-served queries with no subquery are included (`outboundText: null`), `aggregateUsed` comes from the engine's `query_aggregate_usage`, and `cacheExecutions` / `aggExecutions` / `rawExecutions` break the executions down by how they were answered. See the README for the classification.

---

### `execute-atscale-query-harness`

[↑ Table of Contents](#table-of-contents)

Replays extracted queries against a live AtScale instance, measuring response time and row count for each. Supports SQL and XMLA/MDX protocols, concurrent workers, throttling, and timed-duration run modes. Accepts query input as a JSON file (from `extract-queries-from-atscale`), an ingest CSV, or an executor task YAML/JSON.

**Requires:** `CONNECTIONS_FILE` secret containing either a `connections.yaml` file or a `systems.properties` file.

**XMLA authentication (`connections.yaml`, container hosts — `installer: false`)** — two options:

- **XMLA token in the URL** — set `mdx.url` to `https://<host>/engine/xmla/<xmla-token>`. The URL authenticates on its own; no user credentials are needed.
- **User password** — set `mdx.url` to the host (or `https://<host>/engine/xmla`) and `mdx.user` to a `users:` entry with `username` / `password`. The harness obtains a Keycloak token (password grant, same as `extract-model-from-atscale`) and sends it as a Bearer token.

For SQL on a container host's port 15432, set `sql.ssl: true` — the server requires TLS.

#### Using the composite action

```yaml
# Direct mode — replay a query JSON file
- uses: AtScaleInc/ps-utils@v1
  with:
    operation: execute-atscale-query-harness
    connection-file: ${{ secrets.CONNECTIONS_FILE }}
    connection-name: ats_connection
    query-file: queries/SalesModel_xmla_queries.json
    protocol: xmla
    concurrent-users: "5"
    output-dir: run_results
```

```yaml
# Task-file mode — run all executor tasks
- uses: AtScaleInc/ps-utils@v1
  with:
    operation: execute-atscale-query-harness
    connection-file: ${{ secrets.CONNECTIONS_FILE }}
    connection-name: SalesModel
    task-file: executor_tasks/tasks.yaml
```

| Input | Required | Default | Description |
|---|---|---|---|
| `connection-file` | Yes | | Contents of `connections.yaml` or a `systems.properties` file (pass via secret) |
| `connection-name` | Yes | | Connection name (YAML mode) or model name (`.properties` mode) |
| `query-file` | No | | JSON file from `extract-queries-from-atscale` |
| `ingest-file` | No | | Ingest CSV (`sampler_name,sql_text` or `sampler_name,atscale_query_id,sql_text`) |
| `task-file` | No | | Executor task YAML or JSON |
| `protocol` | No | `xmla` | Query protocol: `xmla` or `sql` (ignored in task-file mode) |
| `concurrent-users` | No | `1` | Number of parallel workers (ignored in task-file mode) |
| `throttle-ms` | No | `5` | Minimum ms between dispatches per worker |
| `run-id` | No | | Label embedded in every output row (auto-generated if omitted) |
| `output-dir` | No | `run_results` | Directory to write the output CSV |
| `redact` | No | `false` | When `"true"`, omits inbound query text from log output |
| `duration-minutes` | No | `0` | Run for this many minutes cycling the query list (0 = one pass) |
| `annotate-queries` | No | `true` | When `"true"`, prepends a `/* {run_query_uuid, original_text_hash} */` comment to each executed query so AtScale's query log carries correlation fields. Set to `"false"` to send queries unmodified. |

**Output CSV columns:** `run_id`, `task_name`, `model`, `query_name`, `run_query_uuid`, `original_atscale_query_id`, `protocol`, `status`, `duration_ms`, `row_count`, `checksum`, `error`, `timestamp`, `original_text_hash`

- **`run_query_uuid`** — UUID generated per individual query execution; correlates this CSV row with the comment injected into the executed query (when `annotate-queries: "true"`)
- **`original_atscale_query_id`** — the query ID recorded in AtScale's query log when the query was originally captured
- **`row_count`** — number of rows returned (SQL) or number of `<Value>` elements within `<CellData>` in the XMLA response (MDX). For XMLA this is a **cell** count (rows × measures), not a row count: a 1124-row breakdown selecting 3 metrics reads `3372` for XMLA and `1124` for SQL. `0` when no data is returned or on error.
- **`checksum`** — SHA1 hex digest of the result data. For SQL, computed over all rows serialised deterministically (columns sorted alphabetically, values tab-separated, rows newline-separated). For XMLA, computed over the result itself — the `<Axes>` (tuples) and `<CellData>` sections — so per-request and per-response metadata (the SOAP `<Header>` session ID and the `LastDataUpdate` / `LastSchemaUpdate` timestamps in `OlapInfo`) does not affect it, and the same result gives the same checksum across runs and hosts. Empty when `row_count = 0` or when the query fails.
- **`status`** for XMLA is `FAILED` on a non-200 HTTP status **or** when the response carries a SOAP `<Fault>` (even with HTTP 200); the fault's `faultstring` goes in `error`.

---

### `execute-query-on-connection`

[↑ Table of Contents](#table-of-contents)

Executes one or more queries from a query file against a live connection and writes the results to output file(s). Useful for ad-hoc inspection and debugging without the overhead of a full harness run.

`query-name` supports shell-style wildcards: `*` matches any sequence of characters, `?` matches exactly one character. When the pattern matches a single query, results are written to `output-file` directly. When it matches multiple queries, each result is written to `{dir(output-file)}/{query_name}{ext(output-file)}`.

Accepts the same query file formats as `execute-atscale-query-harness`:
- **JSON** — array of `QueryRecord` objects produced by `extract-queries-from-atscale`
- **CSV** — Gatling ingest format (`sampler_name,sql_text` or `sampler_name,atscale_query_id,sql_text`)

Output format depends on protocol: **SQL** → CSV with column headers and data rows; **XMLA** → raw SOAP XML response body.

#### Using the composite action

```yaml
# Execute one query by exact name
- uses: AtScaleInc/ps-utils@v1
  with:
    operation: execute-query-on-connection
    connection-file: ${{ secrets.CONNECTIONS_FILE }}
    connection-name: ats_connection
    query-file: queries/SalesModel_xmla_queries.json
    protocol: xmla
    query-name: "Total Revenue by Region"
    output-file: output/revenue_by_region.xml

# Execute all queries whose names start with "sales_" — writes one file per query
- uses: AtScaleInc/ps-utils@v1
  with:
    operation: execute-query-on-connection
    connection-file: ${{ secrets.CONNECTIONS_FILE }}
    connection-name: ats_connection
    query-file: queries/SalesModel_sql_queries.json
    protocol: sql
    query-name: "sales_*"
    output-file: output/placeholder.csv
```

| Input | Required | Default | Description |
|---|---|---|---|
| `connection-file` | Yes | | Contents of `connections.yaml` or `systems.properties` (pass via secret) |
| `connection-name` | Yes | | Connection name (YAML mode) or model name (`.properties` mode) |
| `query-file` | Yes | | JSON file from `extract-queries-from-atscale` or a Gatling ingest CSV |
| `protocol` | No | `xmla` | Query protocol: `xmla` or `sql` |
| `query-name` | Yes | | Name or wildcard pattern (`*`, `?`) to select queries from the file |
| `output-file` | Yes | | Output path for a single match; used as dir+extension template for multiple matches |

---

### `generate-enhanced-query-results`

[↑ Table of Contents](#table-of-contents)

Enriches a run-results CSV from `execute-atscale-query-harness` with the AtScale `query_id`, outbound SQL, and optionally the execution plan from the target data source. Connects to the AtScale internal Postgres backend, searches the `queries` and `subqueries` tables for the annotation comment injected by the harness, and joins the result back. When `target-connection-name` is provided the operation additionally runs `EXPLAIN` against the target database for each outbound query.

**Requires:** `CONNECTIONS_FILE` secret. `annotate-queries` must have been `true` (the default) during the harness run.

#### Using the composite action

```yaml
- uses: AtScaleInc/ps-utils@v1
  with:
    operation: generate-enhanced-query-results
    connection-file: ${{ secrets.CONNECTIONS_FILE }}
    connection-name: ats_connection
    results-file: run_results/2026-04-21-ABC123_ats_connection.csv
```

| Input | Required | Default | Description |
|---|---|---|---|
| `connection-file` | Yes | | Contents of `connections.yaml` (pass via secret) |
| `connection-name` | Yes | | Connection name; uses `metadata:` block if present, otherwise `sql:` block |
| `results-file` | Yes | | Path to the CSV from `execute-atscale-query-harness` |
| `output-file` | No | `{stem}_enhanced.csv` | Output file path |
| `db-schema` | No | auto | Postgres schema for AtScale backend tables (`atscale` or `engine`) |
| `days` | No | `7` | Look-back window when searching the AtScale query log |
| `target-connection-name` | No | | Connection name for the target data source. When provided, fetches an execution plan (EXPLAIN) for each outbound query and stores it in the `execution_plan` column. Supports `snowflake`, `postgres`, `redshift`, `databricks`, and `bigquery` (dry run). |

**Output:** Input CSV with the following columns appended on the right. Rows with no match have empty values.

| Column | Populated | Description |
|---|---|---|
| `run_atscale_query_id` | Always | AtScale's internal `query_id` for the inbound query |
| `run_inbound_query_id` | Always | AtScale's `query_id` for the inbound annotated query (same source as `run_atscale_query_id`) |
| `run_outbound_text` | Always | SQL AtScale sent to the underlying data source (multiple subqueries joined by `\n---\n`) |
| `run_outbound_execution_plan` | When `target-connection-name` is set | Dialect-specific EXPLAIN output: JSON for Snowflake (`SYSTEM$EXPLAIN_PLAN_JSON`) and PostgreSQL (`EXPLAIN (FORMAT JSON)`), text for Redshift and Databricks (`EXPLAIN FORMATTED`), JSON dry-run job statistics for BigQuery (no `EXPLAIN` exists; the query is validated but not executed) |
| `run_used_agg` | Always | `true` if any subquery references an AtScale aggregate table (`as_agg_*`), `false` otherwise |
| `run_duration_ms` | When matched | Total wall-clock time from query receipt to last result row (ms). Computed as `query_results.finished − queries.received`. Falls back to `finished − planning_started` if `received` is unavailable. |
| `run_inbound_ms` | Best-effort | **INBOUND phase** — time from query receipt to start of planning (ms). Computed as `queries_planned.planning_started − queries.received`. Matches the "INBOUND" metric in the AtScale query monitor. |
| `run_query_planning_ms` | Best-effort | **QUERY PLANNING phase** — time AtScale spent planning the query (ms). Computed as `queries_planned.<finish_col> − planning_started`. Matches the "QUERY PLANNING" metric in the AtScale query monitor. |
| `run_outbound_ms` | Best-effort | **OUTBOUND total** — time from planning completion to last subquery result (ms). Computed as `MAX(subquery_finished) − planning_completed`. Matches the "OUTBOUND SUMMARY" metric in the AtScale query monitor. |
| `run_wait_ms` | Best-effort | **WAIT phase** — time from planning completion to first subquery execution start (ms). Computed as `MIN(subquery_started) − planning_completed`. Matches the "WAIT" metric in the AtScale query monitor. |
| `run_execute` | Best-effort | **EXECUTE phase** — total DB execution time across all subqueries (ms). Computed as `SUM(subquery_fetch_started − subquery_started)`. Matches the "EXECUTE" metric in the AtScale query monitor. |
| `run_fetch_ms` | Best-effort | **FETCH phase** — total time to retrieve result rows across all subqueries (ms). Computed as `SUM(subquery_finished − subquery_fetch_started)`. Matches the "FETCH" metric in the AtScale query monitor. |

---

### `execute-run-analysis`

[↑ Table of Contents](#table-of-contents)

Compares two run logs from `execute-atscale-query-harness`, or two enhanced CSVs from `generate-enhanced-query-results`, on a query-by-query basis. Queries are matched by a configurable join key. Writes a plain-text summary report and a row-by-row comparison CSV.

When the same join-key value appears multiple times in a file, rows are sorted by timestamp and paired positionally; extra occurrences that cannot be paired are reported as unmatched.

#### Using the composite action

```yaml
- uses: AtScaleInc/ps-utils@v1
  with:
    operation: execute-run-analysis
    file-a: run_results/2026-04-21-ABC123_model.csv
    file-b: run_results/2026-04-22-DEF456_model.csv
    duration-variance-pct: "20"
    summary-file: analysis/summary.txt
    comparison-file: analysis/comparison.csv
    outliers-file: analysis/outliers.csv
```

| Input | Required | Default | Description |
|---|---|---|---|
| `file-a` | Yes | | First run log or enhanced output CSV |
| `file-b` | Yes | | Second run log or enhanced output CSV |
| `join-key` | No | `original_text_hash` | Column to join on: `original_text_hash` or `original_atscale_query_id` |
| `duration-variance-pct` | No | `20` | Flag pairs where `|(b−a)/a| × 100` exceeds this percentage |
| `summary-file` | Yes | | Path to write the plain-text summary report |
| `comparison-file` | Yes | | Path to write the row-by-row comparison CSV |
| `outliers-file` | Yes | | Path to write the filtered outliers CSV (row-count and duration mismatches only) |

**Comparison / Outliers CSV columns:** `join_key_value`, `query_name`, `occurrence`, `row_count_mismatch`, `duration_outside_variance`, `error_mismatch`, `a_status`, `b_status`, `a_duration_ms`, `b_duration_ms`, `duration_delta_ms`, `duration_delta_pct`, `a_row_count`, `b_row_count`, `a_checksum`, `b_checksum`, `a_error`, `b_error`, `a_timestamp`, `b_timestamp`, plus `a_`/`b_` prefixed enhanced timing columns when present in either input.

---

#### AtScale Config

### `generate-atscale-install-yaml`

[↑ Table of Contents](#table-of-contents)

Generates a Helm `values.yaml` for deploying AtScale on Kubernetes. If no TLS certificate is supplied, a self-signed RSA-2048 / SHA-256 certificate is generated automatically for the provided hostname (valid 365 days). The `tlsCrt` and `tlsKey` fields are base64-encoded PEM strings as required by the AtScale Helm chart.

**Requires:** No secrets — all inputs are plain parameters.

#### Using the composite action

```yaml
- uses: actions/checkout@v4

- uses: AtScaleInc/ps-utils@v1
  with:
    operation: generate-atscale-install-yaml
    hostname: ${{ inputs.hostname }}
    output-file: values.yaml   # optional, default values.yaml
    enable-mcp: "true"         # optional, default false
    minimal: "true"            # optional, default false
    gatekeeper-compliant: "true"  # optional, default false
```

```yaml
# With an existing certificate and license key stored as secrets
- uses: AtScaleInc/ps-utils@v1
  with:
    operation: generate-atscale-install-yaml
    hostname: ${{ inputs.hostname }}
    tls-cert-file: tls.crt
    tls-key-file:  tls.key
    license-key:   ${{ secrets.ATSCALE_LICENSE_KEY }}
    enable-mcp:    "true"
```

| Input | Required | Default | Description |
|---|---|---|---|
| `hostname` | Yes | | FQDN or IP for the AtScale ingress domain and certificate CN/SAN |
| `tls-cert-file` | No | | Path to an existing PEM certificate file |
| `tls-key-file` | No | | Path to an existing PEM private key file (required when `tls-cert-file` is set) |
| `license-key` | No | | AtScale license key (`atscale-entitlement.entitlement.licenseKey`). Store as `secrets.ATSCALE_LICENSE_KEY`. |
| `enable-mcp` | No | `false` | Enable the AtScale MCP server sub-chart. Accepts `true`/`false`, `yes`/`no`, `1`/`0`, `on`/`off`. |
| `minimal` | No | `false` | Emit additional values to reduce hardware footprint (disables telemetry, removes Redis replica, reduces PVC sizes). |
| `external-postgres` | No | `false` | Wire AtScale to an externally-managed PostgreSQL instance instead of the bundled `db` sub-chart: disables the in-cluster database and sets each service's `externalDatabase` block to read from Kubernetes secrets. Credentials are not taken as inputs — stubbed secret manifests are emitted as a header comment for the operator to fill in and apply. Keycloak is pinned to a dedicated `keycloak` Postgres schema (`KC_DB_SCHEMA`) rather than `public`; the operator must create that schema before install (a `CREATE SCHEMA` statement is included in the emitted header comment). |
| `gatekeeper-compliant` | No | `false` | Emit values satisfying common OPA Gatekeeper constraints: `image.pullPolicy=Always` and `serviceAccount.create=true` per subchart, plus resource requests/limits via `global.resourcesPreset` (`poc` with `minimal`, else `prod`). Residual constraints needing a namespace exemption are listed in a header comment in the output. |
| `output-file` | No | `values.yaml` | Output path for the generated `values.yaml` |

**What it does:**
1. If `tls-cert-file` is omitted, generates a self-signed certificate for `hostname` using Node's built-in `crypto` module (no external dependencies)
2. Base64-encodes the PEM cert and key (double-encodes as required by the Helm chart)
3. Renders `values.yaml` with `ingressDomain`, `tlsCrt`, `tlsKey`, optional `licenseKey`, and `atscale-mcp.enabled` filled in

---

### `atscale-list-data-sources`

[↑ Table of Contents](#table-of-contents)

Lists the data warehouses (data sources) registered in an AtScale instance and writes the result as JSON to stdout.

**Requires:** `CONNECTIONS_FILE` secret with an `atscale:` block in the named connection. Set `apiToken` to a Design Center API token (profile icon → API Token → Generate) — it is automatically exchanged for a JWT via `POST /v1/token`. See [Connection YAML](../../README.md#atscale-rest-atscale-fields).

#### Using the composite action

```yaml
- uses: AtScaleInc/ps-utils@v1
  with:
    operation: atscale-list-data-sources
    connection-file: ${{ secrets.CONNECTIONS_FILE }}
    atscale-connection-name: my_atscale
```

| Input | Required | Default | Description |
|---|---|---|---|
| `atscale-connection-name` | Yes | | Name of the AtScale connection entry in the connections file |
| `connection-file` | Yes | | Contents of the connections YAML (pass via secret) |
| `insecure` | No | `true` | Skip TLS certificate verification. Overrides the `insecure` field in the connections file. |

**Output:** Pretty-printed JSON array to stdout. Each entry contains `id`, `name`, `connectionId`, and a `connections` array of `{id, name}` sub-connections.

The named connection must have an `atscale:` block with `url` and credentials (`user` referencing the `users` block, or inline `username`/`password`):

```yaml
connections:
  my_atscale:
    atscale:
      url: https://atscale.example.com
      user: admin
      # clientId: atscale-modeler   # override if atscale-ai-link gives 'invalid_grant'
      # clientSecret: "<secret>"    # required if the client gives 'unauthorized_client'
      # insecure: false             # set false to enforce TLS validation (default: true)

users:
  admin:
    username: admin
    password: "<password>"
```

**Keycloak client troubleshooting:**

| Error | Meaning | Fix |
|---|---|---|
| `invalid_grant` | Client doesn't have Direct Access Grants enabled, or wrong credentials | Try `clientId: atscale-modeler` (or another client with ROPC enabled) |
| `unauthorized_client` | Client requires a `client_secret` | Add `clientSecret` — find it in Keycloak admin → Clients → \<client\> → Credentials tab |
| `Invalid token format` (from AtScale API) | The AtScale API does not accept Keycloak JWT Bearer tokens | Set `authType: basic` in the `atscale:` block |

---

### `atscale-create-data-source`

[↑ Table of Contents](#table-of-contents)

Registers a data warehouse (data source) in an AtScale instance using the SQL connection details from the connections file. The dialect (`snowflake`, `databricks`, `bigquery`) is detected automatically from `sql.dialect`.

**Requires:** `CONNECTIONS_FILE` secret with an `atscale:` block (including `apiToken`) on the AtScale connection entry and a `sql:` block on the SQL connection entry. The API token is automatically exchanged for a JWT via `POST /v1/token`.

#### Using the composite action

```yaml
- uses: AtScaleInc/ps-utils@v1
  with:
    operation: atscale-create-data-source
    connection-file: ${{ secrets.CONNECTIONS_FILE }}
    atscale-connection-name: my_atscale
    new-connection-name: snow_prod
    aggregate-schema: ATSCALE_AGGS
```

With all options:

```yaml
- uses: AtScaleInc/ps-utils@v1
  with:
    operation: atscale-create-data-source
    connection-file: ${{ secrets.CONNECTIONS_FILE }}
    atscale-connection-name: my_atscale
    new-connection-name: snow_prod
    aggregate-schema: ATSCALE_AGGS
    name: "Production Snowflake"
    connection-id: snow_prod
    access-users: "admin,atscale-user"
```

| Input | Required | Default | Description |
|---|---|---|---|
| `atscale-connection-name` | Yes | | Name of the AtScale connection entry (must have an `atscale:` block) |
| `new-connection-name` | Yes | | Name of the SQL connection entry to register (must have a `sql:` block) |
| `aggregate-schema` | Yes | | Schema (or BigQuery dataset) for aggregate table storage |
| `connection-file` | Yes | | Contents of the connections YAML (pass via secret) |
| `name` | No | `new-connection-name` | Display name for the data warehouse in AtScale (max 128 chars) |
| `connection-id` | No | `new-connection-name` | Logical connection ID embedded in SML files |
| `access-users` | No | `""` (everyone group) | Comma-separated AtScale usernames to grant access. Empty string grants access to the built-in `everyone` group. |
| `aggregate-project-id` | No | `sql.project` | BigQuery only: GCP project ID for aggregate storage |
| `insecure` | No | `true` | Skip TLS certificate verification. Overrides the `insecure` field in the connections file. |

**Output:** JSON response from AtScale (`{id, created}`) written to stdout.

---

### `atscale-list-repos`

[↑ Table of Contents](#table-of-contents)

Lists the git repositories registered in an AtScale instance.

**Requires:** `CONNECTIONS_FILE` secret with an `atscale:` block (including `apiToken`) in the named connection.

```yaml
- uses: AtScaleInc/ps-utils@v1
  with:
    operation: atscale-list-repos
    connection-file: ${{ secrets.CONNECTIONS_FILE }}
    atscale-connection-name: my_atscale
```

| Input | Required | Default | Description |
|---|---|---|---|
| `atscale-connection-name` | Yes | | Name of the AtScale connection entry in the connections file |
| `connection-file` | Yes | | Contents of the connections YAML (pass via secret) |
| `insecure` | No | `true` | Skip TLS certificate verification. Overrides the `insecure` field in the connections file. |

**Output:** Pretty-printed JSON array. Each entry contains `id`, `name`, `url`, and optional `visibleBranchesPattern` and `defaultBranch`.

---

### `atscale-create-repo`

[↑ Table of Contents](#table-of-contents)

Registers a git repository in an AtScale instance.

**Requires:** `CONNECTIONS_FILE` secret with an `atscale:` block (including `apiToken`) in the named connection.

```yaml
- uses: AtScaleInc/ps-utils@v1
  with:
    operation: atscale-create-repo
    connection-file: ${{ secrets.CONNECTIONS_FILE }}
    atscale-connection-name: my_atscale
    repo-name: my-sml-repo
    repo-url: https://github.com/myorg/sml.git
    default-branch: main
```

| Input | Required | Default | Description |
|---|---|---|---|
| `atscale-connection-name` | Yes | | Name of the AtScale connection entry (must have an `atscale:` block) |
| `repo-name` | Yes | | Human-readable name for the repository |
| `repo-url` | Yes | | Git remote URL (HTTPS or SSH) |
| `connection-file` | Yes | | Contents of the connections YAML (pass via secret) |
| `repo-type` | No | `catalog` | Repository type: `catalog` or `global_settings` |
| `visible-branches-pattern` | No | | Glob pattern controlling which branches are visible in the UI |
| `default-branch` | No | | Default branch name (e.g. `main`) |
| `insecure` | No | `true` | Skip TLS certificate verification. Overrides the `insecure` field in the connections file. |

**Output:** JSON response containing the created repository `{id, name, url, type}`.

---

### `atscale-list-deployments`

[↑ Table of Contents](#table-of-contents)

Lists the deployed catalogs (semantic models) in an AtScale instance.

**Requires:** `CONNECTIONS_FILE` secret with an `atscale:` block (including `apiToken`) in the named connection.

```yaml
- uses: AtScaleInc/ps-utils@v1
  with:
    operation: atscale-list-deployments
    connection-file: ${{ secrets.CONNECTIONS_FILE }}
    atscale-connection-name: my_atscale
```

| Input | Required | Default | Description |
|---|---|---|---|
| `atscale-connection-name` | Yes | | Name of the AtScale connection entry in the connections file |
| `connection-file` | Yes | | Contents of the connections YAML (pass via secret) |
| `insecure` | No | `true` | Skip TLS certificate verification. Overrides the `insecure` field in the connections file. |

**Output:** Pretty-printed JSON array. Each entry contains `id`, `name`, `caption`, `publishedAt`, `publishedBy`, and a `models` array.

---

### `atscale-deploy-catalog`

[↑ Table of Contents](#table-of-contents)

Reads local SML files, uploads them to an AtScale git-backed repository, and publishes the catalog. The `auth_session` cookie required by the deploy endpoint is acquired automatically via Keycloak — no manually-obtained browser cookie is needed.

**Requires:** `CONNECTIONS_FILE` secret with an `atscale:` block containing `apiToken` **and** `user` (or inline `username`/`password`) in the named connection. The API token is used for `/wapi/p/` endpoints; the username/password are used to acquire the session cookie for the deploy endpoint.

```yaml
- uses: actions/checkout@v4

- uses: AtScaleInc/ps-utils@v1
  with:
    operation: atscale-deploy-catalog
    connection-file: ${{ secrets.CONNECTIONS_FILE }}
    atscale-connection-name: my_atscale
    sml-dir: ./sml-output
    repo-name: my-sml-repo
```

Either `repo-id` or `repo-name` must be provided. When only `repo-name` is given, the operation calls `atscale-list-repos` to look up the corresponding UUID.

| Input | Required | Default | Description |
|---|---|---|---|
| `atscale-connection-name` | Yes | | Name of the AtScale connection entry (must have an `atscale:` block) |
| `sml-dir` | Yes | | Path to the local SML directory (all `*.yml` files are uploaded) |
| `repo-id` | One of | | UUID of the git repository already configured in AtScale (from `atscale-list-repos`) |
| `repo-name` | One of | | Name of the git repository already configured in AtScale. Looked up automatically if `repo-id` is omitted. |
| `project-name` | No | `{catalog.unique_name}_{defaultBranch}` | Override the catalog project name |
| `connection-file` | Yes | | Contents of the connections YAML (pass via secret) |
| `tableau-servers` | No | | JSON array of Tableau servers to publish to, e.g. `[{"name":"ts1","sites":["Default"]}]` |
| `insecure` | No | `true` | Skip TLS certificate verification. Overrides the `insecure` field in the connections file. |

**Output:** JSON response from AtScale, e.g. `{"tableau":[],"permissions":{"isSuccessful":true}}`.

---

### `atscale-list-model-errors`

[↑ Table of Contents](#table-of-contents)

Validates an SML model against the AtScale engine and reports any problems.

Runs two validation phases:
1. **Structural** (always) — local YAML cross-reference check: verifies that all datasets, columns, dimensions, and level attributes referenced in the model and relationships actually exist in the SML files, and that every dataset's `connection_id` resolves to a file in `connections/`.
2. **Engine** (if Phase 1 passes) — POSTs column-joinability and uniqueness checks to AtScale's `POST /catalog/validate-model` API; reports `Incorrect` results as errors and `Warning` results as warnings. Each check goes to the connection group named by its dataset's `connection_id` (via that connection's `as_connection`, `database` and `schema`), batched one request per distinct connection group. The `as_connection` must already exist as a connection group on the target instance, or the engine returns `ConnectionGroup … not found`.

**Requires:** `CONNECTIONS_FILE` secret with an `atscale:` block (including `apiToken`) in the named connection.

Supports two source modes — provide exactly one:
- **Local** (`sml-dir`): validate SML files already checked out in the workflow workspace (typical CI/CD pre-deploy gate).
- **Remote** (`repo-name` or `repo-id`): AtScale clones the connected git repository and validates a specific branch.

#### Local mode (CI/CD pre-deploy)

```yaml
- uses: AtScaleInc/ps-utils@v1
  with:
    operation: atscale-list-model-errors
    connection-file: ${{ secrets.CONNECTIONS_FILE }}
    atscale-connection-name: my_atscale
    sml-dir: ./sml
    model-name: sales_demo
```

#### Remote mode (post-connect inspection)

```yaml
- uses: AtScaleInc/ps-utils@v1
  with:
    operation: atscale-list-model-errors
    connection-file: ${{ secrets.CONNECTIONS_FILE }}
    atscale-connection-name: my_atscale
    repo-name: my-sml-repo
    branch: main
    model-name: sales_demo
```

#### Structural-only mode (fast gate, no instance required)

Phase 1 is a local YAML cross-reference check and needs no reachable AtScale instance, so it can
run on every pull request without a live environment — and fail in about a second rather than
waiting on the warehouse:

```yaml
- uses: AtScaleInc/ps-utils@v1
  with:
    operation: atscale-list-model-errors
    connection-file: ${{ secrets.CONNECTIONS_FILE }}
    atscale-connection-name: my_atscale
    sml-dir: ./sml
    skip-engine-checks: "true"
```

| Input | Required | Default | Description |
|---|---|---|---|
| `atscale-connection-name` | Yes | | Name of the AtScale connection entry (must have an `atscale:` block) |
| `sml-dir` | †One of | | Path to the SML directory (must contain `models/`, `dimensions/`, `datasets/`) |
| `repo-name` | †One of | | Name of an AtScale-connected git repository to validate |
| `repo-id` | †One of | | UUID of an AtScale-connected git repository to validate |
| `branch` | No | repo default | Branch to check out (remote mode only) |
| `model-name` | No | first model found | Model `label` or `unique_name` to validate |
| `connection-file` | Yes | `connections.yaml` | Contents of the connections YAML (pass via secret) |
| `insecure` | No | `true` | Skip TLS certificate verification |
| `skip-engine-checks` | No | `false` | Run only the structural checks (Phase 1). Local and offline |
| `skip-structural-checks` | No | `false` | Run only the engine checks (Phase 2) |
| `timeout` | No | `60` | Seconds to wait for any single AtScale request, authentication included. `0` waits indefinitely |

† Provide exactly one of `sml-dir`, `repo-name`, or `repo-id`. Passing both skip flags is an error.

`timeout` bounds authentication as well as the request, which is where an unreachable instance
stalls — without it a runner blocks until the job's own timeout kills it. An engine call that times
out is reported as a Phase 2 warning, so structural results are still produced.

**Output:** JSON with `model`, `problems` array (each with `phase`, `severity`, `message`, optional `location`), and `summary` counts.

---

### `get-dso-count`

[↑ Table of Contents](#table-of-contents)

Gets the DSO count for a specified model or catalog if supplied or the entire system if none are specified.

**Requires:** `CONNECTIONS_FILE` secret with a `sql:` block on the named connection pointing at the AtScale SQL endpoint. The operation reads `information_schema` through that endpoint, treating each schema as a catalog and each table as a model.

#### Using the composite action

```yaml
- uses: AtScaleInc/ps-utils@v1
  with:
    operation: get-dso-count
    connection-file: ${{ secrets.CONNECTIONS_FILE }}
    connection-name: my_atscale
    catalog: sales
    model: sales_demo
```

| Input | Required | Default | Description |
|---|---|---|---|
| `connection-name` | Yes | | Name of the connection entry whose `sql:` block points at the AtScale SQL endpoint |
| `connection-file` | Yes | | Contents of the connections YAML (pass via secret) |
| `catalog` | No | all available catalogs | Count only models from the specified catalog |
| `model` | No | all available models | Count only the specified model |

**Output:** The unique and total DSO count for the available models.

---

### `deploy-atscale-microk8s`

[↑ Table of Contents](#table-of-contents)

Installs MicroK8s, configures it, and deploys AtScale via Helm on a remote VM over SSH. The VM must already exist and be reachable (see `1_create-vm` for provisioning). `genCerts.sh` and `values.yaml` must be present in the repository root.

**Requires:** `VM_ADMIN_PASSWORD` secret passed as `vm-admin-password`.

#### Using the composite action

```yaml
- uses: actions/checkout@v4

- uses: AtScaleInc/ps-utils@v1
  with:
    operation: deploy-atscale-microk8s
    microk8s-hostname: ${{ inputs.hostname }}
    vm-admin-password: ${{ secrets.VM_ADMIN_PASSWORD }}
    atscale-version: "2026.1.0"   # optional, default 2026.1.0
```

| Input | Required | Default | Description |
|---|---|---|---|
| `microk8s-hostname` | Yes | | IP address or hostname of the target VM |
| `vm-admin-password` | Yes | | Password for the `atscale` OS user (pass via secret) |
| `atscale-version` | No | `2026.1.0` | AtScale Helm chart version to install |

**What it does:**
1. Copies `genCerts.sh` and `values.yaml` from the repo to `/home/atscale/` on the remote host via SCP
2. Installs `microk8s`, `kubectl`, `helm`, `yq`, and `net-tools` via SSH
3. Generates TLS certs, enables `hostpath-storage` and `metallb`, patches the ingress gateway service, and deploys AtScale via `helm install`

---

#### Aggregate Management

### `atscale-list-aggregates`

[↑ Table of Contents](#table-of-contents)

Lists aggregates for a catalog/model, with a computed summary (type/subtype/status breakdowns, row and build-time totals, fastest/slowest/largest/smallest aggregate) and a health check (inactive aggregates, zero-row aggregates, slow builds).

**Requires:** `CONNECTIONS_FILE` secret with an `atscale:` block (including `apiToken`) on the named connection.

```yaml
- uses: AtScaleInc/ps-utils@v1
  with:
    operation: atscale-list-aggregates
    connection-file: ${{ secrets.CONNECTIONS_FILE }}
    atscale-connection-name: my_atscale
    catalog-id: 39e90725-98d4-5a17-aedd-02568e197062
    model-id: e20faf8b-9939-5fb2-96ee-07cfec79dc35
    output-file: aggregates.csv
```

| Input | Required | Default | Description |
|---|---|---|---|
| `atscale-connection-name` | Yes | | Name of the AtScale connection entry (must have an `atscale:` block) |
| `catalog-id` | No | | Catalog (project) UUID, from `atscale-list-deployments`. When omitted (with `model-id`), deployed catalogs/models are listed and an error lists them (non-interactive) |
| `model-id` | No | | Model (cube) UUID, from `atscale-list-deployments`. See `catalog-id` for behavior when omitted |
| `limit` | No | `200` | Maximum number of aggregates to fetch |
| `output-file` | No | | When provided, also write a CSV export of the aggregates to this path |
| `connection-file` | Yes | `connections.yaml` | Contents of the connections YAML (pass via secret) |
| `insecure` | No | `true` | Skip TLS certificate verification |

**Output:** JSON with `catalogId`, `modelId`, `total`, `aggregates` array, `summary` (breakdowns and totals), and `health` (`issues`, `warnings`, `healthScore`).

---

### `atscale-rebuild-aggregates`

[↑ Table of Contents](#table-of-contents)

Triggers a full (default) or incremental aggregate rebuild for a catalog/model.

**Requires:** `CONNECTIONS_FILE` secret with an `atscale:` block (including `apiToken`) on the named connection.

```yaml
- uses: AtScaleInc/ps-utils@v1
  with:
    operation: atscale-rebuild-aggregates
    connection-file: ${{ secrets.CONNECTIONS_FILE }}
    atscale-connection-name: my_atscale
    catalog-id: 39e90725-98d4-5a17-aedd-02568e197062
    model-id: e20faf8b-9939-5fb2-96ee-07cfec79dc35
    full-build: "true"
```

| Input | Required | Default | Description |
|---|---|---|---|
| `atscale-connection-name` | Yes | | Name of the AtScale connection entry (must have an `atscale:` block) |
| `catalog-id` | No | | Catalog (project) UUID, from `atscale-list-deployments`. When omitted (with `model-id`), deployed catalogs/models are listed and an error lists them (non-interactive) |
| `model-id` | No | | Model (cube) UUID, from `atscale-list-deployments`. See `catalog-id` for behavior when omitted |
| `full-build` | No | `true` | Trigger a full build when `true`, or an incremental build when `false` |
| `connection-file` | Yes | `connections.yaml` | Contents of the connections YAML (pass via secret) |
| `insecure` | No | `true` | Skip TLS certificate verification |

**Output:** JSON with the raw rebuild-trigger response from AtScale.

---

### `atscale-list-aggregate-build-history`

[↑ Table of Contents](#table-of-contents)

Lists recent aggregate build batches for a catalog/model, with parsed durations and a computed summary (success/failed/running counts, full-build count, average/min/max duration).

**Requires:** `CONNECTIONS_FILE` secret with an `atscale:` block (including `apiToken`) on the named connection.

```yaml
- uses: AtScaleInc/ps-utils@v1
  with:
    operation: atscale-list-aggregate-build-history
    connection-file: ${{ secrets.CONNECTIONS_FILE }}
    atscale-connection-name: my_atscale
    catalog-id: 39e90725-98d4-5a17-aedd-02568e197062
    model-id: e20faf8b-9939-5fb2-96ee-07cfec79dc35
```

| Input | Required | Default | Description |
|---|---|---|---|
| `atscale-connection-name` | Yes | | Name of the AtScale connection entry (must have an `atscale:` block) |
| `catalog-id` | No | | Catalog (project) UUID, from `atscale-list-deployments`. When omitted (with `model-id`), deployed catalogs/models are listed and an error lists them (non-interactive) |
| `model-id` | No | | Model (cube) UUID, from `atscale-list-deployments`. See `catalog-id` for behavior when omitted |
| `limit` | No | `20` | Maximum number of build batches to fetch |
| `connection-file` | Yes | `connections.yaml` | Contents of the connections YAML (pass via secret) |
| `insecure` | No | `true` | Skip TLS certificate verification |

**Output:** JSON with `catalogId`, `modelId`, `total`, `batches` array (with parsed `durationMs`/`estimateTimeMs`/`sumOfInstanceBuildTimesMs`), and `summary` (success/failed/running/full-build counts, avg/min/max duration).

---

### `atscale-export-aggregates`

[↑ Table of Contents](#table-of-contents)

Exports a catalog/model's System-Defined aggregate definitions to a JSON file, via AtScale's [Container API export endpoint](https://documentation.atscale.com/container-api/export). This is the first half of the manual cross-environment aggregate promotion workflow: export from a source (e.g. dev) catalog/model, hand-edit the resulting JSON file if the target (e.g. prod) catalog/model has different names/IDs or connections, then feed it to `atscale-import-aggregates` against the target instance.

User-Defined Aggregates (UDAs) are not included in the export — this is an AtScale API limitation.

Alongside the raw AtScale export fields, the written file carries a `_psUtils.sourceObjectNames` map — this catalog's key and role-play reference ids resolved to logical names. `atscale-import-aggregates` uses it to translate those ids by name when importing into a different catalog/model whose ids for the same objects differ. It's inert extra data if you feed this file to AtScale's own import endpoint directly instead.

**Requires:** `CONNECTIONS_FILE` secret with an `atscale:` block (including `apiToken`) on the named connection.

```yaml
- uses: AtScaleInc/ps-utils@v1
  with:
    operation: atscale-export-aggregates
    connection-file: ${{ secrets.CONNECTIONS_FILE }}
    atscale-connection-name: my_atscale_dev
    catalog-id: 39e90725-98d4-5a17-aedd-02568e197062
    model-id: e20faf8b-9939-5fb2-96ee-07cfec79dc35
    output-file: aggregates-export.json
```

| Input | Required | Default | Description |
|---|---|---|---|
| `atscale-connection-name` | Yes | | Name of the AtScale connection entry for the source instance (must have an `atscale:` block) |
| `catalog-id` | No | | Catalog (project) UUID to export from, from `atscale-list-deployments`. When omitted (with `model-id`), deployed catalogs/models are listed and an error lists them (non-interactive) |
| `model-id` | No | | Model (cube) UUID to export from, from `atscale-list-deployments`. See `catalog-id` for behavior when omitted |
| `output-file` | No | `aggregates-export-<catalog-id>-<model-id>.json` | Path to write the export JSON to |
| `connection-file` | Yes | `connections.yaml` | Contents of the connections YAML (pass via secret) |
| `insecure` | No | `true` | Skip TLS certificate verification |

**Output:** the raw export JSON is written to `output-file`; stdout receives a summary JSON with `catalogId`, `modelId`, `outputFile`, `aggregateCount`.

---

### `atscale-import-aggregates`

[↑ Table of Contents](#table-of-contents)

Imports aggregate definitions (typically produced by `atscale-export-aggregates`, then possibly hand-edited) into a target catalog/model, via AtScale's [Container API import endpoint](https://documentation.atscale.com/container-api/import). Per AtScale's own docs, the identical model must already exist in the target system, and importing from a newer AtScale version into an older one is not supported.

Every id in an export is generated per-host (catalog, model, instance, connection, and the key/role-play reference ids inside each aggregate's `planJson`), so a straight re-post only works importing back into the exact same catalog/model. When the target differs from the file's `exportCatalogId`/`exportModelId`, this operation remaps the payload before posting it:

- catalog/model ids (including every occurrence inside `planJson`) → the target's
- key/role-play reference ids inside `planJson` → the target's ids for the same logical *names*. Name maps come from `atscale-export-aggregates`' embedded `_psUtils.sourceObjectNames` (the common case), or are fetched live via `source-atscale-connection-name` when that isn't present. An aggregate whose plan references an object missing on the target is skipped, not imported, and reported.
- connection ids → the target model's connection, when it differs (ambiguous cases are skipped and reported; `connection-remap` remains available as a manual override)
- required string fields that are null/missing → `""`, never `null` (AtScale's import schema rejects `null`)

It also applies AtScale's promotion rules: an aggregate already active on the target (matched by the objects its plan selects, independent of ids) is skipped as a duplicate; one whose only match is blocked on the target reuses that instance id and is reactivated if AtScale doesn't reimport it because it already exists; an aggregate blocked on the *source* isn't promoted at all. This matching is best-effort — if the target's catalog representation or aggregate list can't be read, it's skipped gracefully.

**Requires:** `CONNECTIONS_FILE` secret with an `atscale:` block (including `apiToken`) on the named connection.

```yaml
- uses: AtScaleInc/ps-utils@v1
  with:
    operation: atscale-import-aggregates
    connection-file: ${{ secrets.CONNECTIONS_FILE }}
    atscale-connection-name: my_atscale_prod
    input-file: aggregates-export.json
    catalog-id: 8f2a1c3d-98d4-5a17-aedd-02568e197062
    model-id: 1b4e2f7a-9939-5fb2-96ee-07cfec79dc35
```

| Input | Required | Default | Description |
|---|---|---|---|
| `atscale-connection-name` | Yes | | Name of the AtScale connection entry for the target instance (must have an `atscale:` block) |
| `input-file` | Yes | | Path to the export JSON file to import (from `atscale-export-aggregates`, optionally hand-edited) |
| `catalog-id` | No | | Target catalog (project) UUID to import into, from `atscale-list-deployments`. When omitted (with `model-id`), deployed catalogs/models are listed and an error lists them (non-interactive) |
| `model-id` | No | | Target model (cube) UUID to import into, from `atscale-list-deployments`. See `catalog-id` for behavior when omitted |
| `source-atscale-connection-name` | No | | Name of the AtScale connection entry for the *source* instance the export came from. Only consulted when the input file has no embedded `_psUtils.sourceObjectNames` |
| `connection-remap` | No | | Comma-separated list of `originalConnId:newConnId` pairs to remap connections referenced by the imported aggregates. Manual override; connections are otherwise remapped automatically |
| `import-distribution-key` | No | `true` | Import distribution-key hints |
| `import-partition-keys` | No | `true` | Import partition-key hints |
| `import-replication` | No | `true` | Import replication hints |
| `connection-file` | Yes | `connections.yaml` | Contents of the connections YAML (pass via secret) |
| `insecure` | No | `true` | Skip TLS certificate verification |

**Output:** JSON with the raw import response — `numberOfDefinitionsImported`, `numberOfDefinitionsIgnored`, and `aggregates.values[]` (each with `id`, `newId`, `imported`, optional `reason`) — plus `reactivated` (target definition ids unblocked because they were found already present but blocked) and `skipped` (`{id, reason}` for aggregates not sent to AtScale at all).

---

#### Web Services

### `execute-web-services`

[↑ Table of Contents](#table-of-contents)

Starts a GraphQL HTTP server that exposes all operations as mutations. The schema is built dynamically from the operation registry. See [GRAPHQL.md](GRAPHQL.md) for the full schema reference.

**Requires:** No secrets — the server runs locally and operations can use their own connection files.

#### Using the composite action

```yaml
- uses: actions/checkout@v4

- uses: AtScaleInc/ps-utils@v1
  with:
    operation: execute-web-services
    port: 4000         # optional — default 4000
    host: localhost    # optional — default localhost
```

| Input | Required | Default | Description |
|---|---|---|---|
| `port` | No | `4000` | Port for the GraphQL server |
| `host` | No | `localhost` | Bind address |

---

#### Utilities

### `version`

[↑ Table of Contents](#table-of-contents)

Prints the installed version of `atscale-utils` to stdout.

**Requires:** No secrets or inputs.

#### Using the composite action

```yaml
- uses: AtScaleInc/ps-utils@v1
  with:
    operation: version
```

This operation takes no parameters.

---

## End-to-end pipelines

The pipelines below use the composite action for each step. Each `uses: AtScaleInc/ps-utils@v1` call handles setup, install, and build internally — no separate setup steps are needed.

### DDL → Tableau (fully offline)

Takes a DDL file committed to the repository all the way to a Tableau workbook with no live connections or secrets required. Ideal for CI validation and offline model development.

```
schema.sql
  → generate-sml-from-ddl   → sml-output/
  → extract-model-from-sml  → model.yaml
  → generate-namespace-from-model → namespace.yaml
  → generate-tableau-from-namespace → tableau.twb
```

```yaml
# .github/workflows/ddl-to-tableau.yml
name: DDL to Tableau (Offline)

on:
  push:
    paths:
      - 'schema/**/*.sql'
  workflow_dispatch:
    inputs:
      ddl-file:
        description: Path to the DDL file
        required: false
        type: string
        default: schema/schema.sql
      model-name:
        description: Semantic model name
        required: false
        type: string
        default: MyModel
      connection-name:
        description: Connection name to embed in SML and workbook
        required: false
        type: string
        default: my_connection

jobs:
  build:
    runs-on: ubuntu-latest
    env:
      DDL_FILE:   ${{ inputs.ddl-file || 'schema/schema.sql' }}
      MODEL_NAME: ${{ inputs.model-name || 'MyModel' }}
      CONN_NAME:  ${{ inputs.connection-name || 'my_connection' }}

    steps:
      - uses: actions/checkout@v4

      - uses: AtScaleInc/ps-utils@v1
        with:
          operation: generate-sml-from-ddl
          ddl-file: ${{ env.DDL_FILE }}
          model-name: ${{ env.MODEL_NAME }}
          output-dir: sml-output
          connection-name: ${{ env.CONN_NAME }}

      - uses: AtScaleInc/ps-utils@v1
        with:
          operation: extract-model-from-sml
          sml-dir: sml-output
          output-model-file: model.yaml

      - uses: AtScaleInc/ps-utils@v1
        with:
          operation: generate-namespace-from-model
          model-file: model.yaml
          title: "${{ env.MODEL_NAME }} Analysis"
          output-file: namespace.yaml

      - uses: AtScaleInc/ps-utils@v1
        with:
          operation: generate-tableau-from-namespace
          connection-file: ${{ secrets.CONNECTIONS_FILE }}
          connection-name: ${{ env.CONN_NAME }}
          namespace-file: namespace.yaml
          model-file: model.yaml
          target-file: tableau.twb

      - name: Upload artifacts
        uses: actions/upload-artifact@v4
        with:
          name: tableau-package
          path: |
            model.yaml
            namespace.yaml
            tableau.twb
```

---

### Database → Tableau

Connects to a live database to introspect the schema, then generates a Tableau workbook. The `CONNECTIONS_FILE` secret must include a `sql:` block.

```
Database
  → generate-sml-from-connection → sml-output/
  → extract-model-from-sml       → model.yaml
  → generate-namespace-from-model → namespace.yaml
  → generate-tableau-from-namespace → tableau.twb
```

```yaml
# .github/workflows/database-to-tableau.yml
name: Database to Tableau

on:
  workflow_dispatch:
    inputs:
      connection-name:
        description: Connection name within CONNECTIONS_FILE
        required: true
        type: string
      model-name:
        description: Semantic model name
        required: true
        type: string

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: AtScaleInc/ps-utils@v1
        with:
          operation: generate-sml-from-connection
          connection-file: ${{ secrets.CONNECTIONS_FILE }}
          connection-name: ${{ inputs.connection-name }}
          model-name: ${{ inputs.model-name }}
          output-dir: sml-output

      - uses: AtScaleInc/ps-utils@v1
        with:
          operation: extract-model-from-sml
          sml-dir: sml-output
          output-model-file: model.yaml

      - uses: AtScaleInc/ps-utils@v1
        with:
          operation: generate-namespace-from-model
          model-file: model.yaml
          title: "${{ inputs.model-name }} Analysis"
          output-file: namespace.yaml

      - uses: AtScaleInc/ps-utils@v1
        with:
          operation: generate-tableau-from-namespace
          connection-file: ${{ secrets.CONNECTIONS_FILE }}
          connection-name: ${{ inputs.connection-name }}
          namespace-file: namespace.yaml
          model-file: model.yaml
          target-file: tableau.twb

      - name: Upload artifacts
        uses: actions/upload-artifact@v4
        with:
          name: tableau-package
          path: |
            model.yaml
            namespace.yaml
            tableau.twb
```

---

### AtScale → Tableau

Extracts the model directly from a live AtScale instance. The `CONNECTIONS_FILE` secret must include both an `mdx:` block (for extraction) and a `sql:` block (for workbook generation).

```
AtScale Instance
  → extract-model-from-atscale      → model.yaml
  → generate-namespace-from-model   → namespace.yaml
  → generate-tableau-from-namespace → tableau.twb
```

```yaml
# .github/workflows/atscale-to-tableau.yml
name: AtScale to Tableau

on:
  workflow_dispatch:
    inputs:
      model:
        description: AtScale model/cube name
        required: true
        type: string
      connection-name:
        description: Connection name within CONNECTIONS_FILE
        required: true
        type: string

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: AtScaleInc/ps-utils@v1
        with:
          operation: extract-model-from-atscale
          connection-file: ${{ secrets.CONNECTIONS_FILE }}
          connection-name: ${{ inputs.connection-name }}
          model: ${{ inputs.model }}
          output-model-file: model.yaml

      - uses: AtScaleInc/ps-utils@v1
        with:
          operation: generate-namespace-from-model
          model-file: model.yaml
          title: "${{ inputs.model }} Analysis"
          output-file: namespace.yaml

      - uses: AtScaleInc/ps-utils@v1
        with:
          operation: generate-tableau-from-namespace
          connection-file: ${{ secrets.CONNECTIONS_FILE }}
          connection-name: ${{ inputs.connection-name }}
          namespace-file: namespace.yaml
          model-file: model.yaml
          target-file: tableau.twb

      - name: Upload artifacts
        uses: actions/upload-artifact@v4
        with:
          name: tableau-package
          path: |
            model.yaml
            namespace.yaml
            tableau.twb
```

---

### AtScale → Excel

Extracts the model from a live AtScale instance and generates an Excel workbook with OLAP pivot tables and charts.

```
AtScale Instance
  → extract-model-from-atscale      → model.yaml
  → generate-namespace-from-model   → namespace.yaml
  → generate-excel-from-namespace   → workbook.xlsx
```

```yaml
# .github/workflows/atscale-to-excel.yml
name: AtScale to Excel

on:
  workflow_dispatch:
    inputs:
      model:
        description: AtScale model/cube name
        required: true
        type: string
      connection-name:
        description: Connection name within CONNECTIONS_FILE
        required: true
        type: string

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: AtScaleInc/ps-utils@v1
        with:
          operation: extract-model-from-atscale
          connection-file: ${{ secrets.CONNECTIONS_FILE }}
          connection-name: ${{ inputs.connection-name }}
          model: ${{ inputs.model }}
          output-model-file: model.yaml

      - uses: AtScaleInc/ps-utils@v1
        with:
          operation: generate-namespace-from-model
          model-file: model.yaml
          title: "${{ inputs.model }} Analysis"
          output-file: namespace.yaml

      - uses: AtScaleInc/ps-utils@v1
        with:
          operation: generate-excel-from-namespace
          connection-file: ${{ secrets.CONNECTIONS_FILE }}
          connection-name: ${{ inputs.connection-name }}
          namespace-file: namespace.yaml
          model-file: model.yaml
          target-file: workbook.xlsx

      - name: Upload artifacts
        uses: actions/upload-artifact@v4
        with:
          name: excel-package
          path: |
            model.yaml
            namespace.yaml
            workbook.xlsx
```

---

### AtScale → Power BI

Extracts the model from a live AtScale instance and generates a Power BI project folder. The connection must include a user `token` for MDX auth.

```
AtScale Instance
  → extract-model-from-atscale        → model.yaml
  → generate-namespace-from-model     → namespace.yaml
  → generate-powerbi-from-namespace   → output/powerbi/
```

```yaml
# .github/workflows/atscale-to-powerbi.yml
name: AtScale to Power BI

on:
  workflow_dispatch:
    inputs:
      model:
        description: AtScale model/cube name
        required: true
        type: string
      connection-name:
        description: Connection name within CONNECTIONS_FILE
        required: true
        type: string

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: AtScaleInc/ps-utils@v1
        with:
          operation: extract-model-from-atscale
          connection-file: ${{ secrets.CONNECTIONS_FILE }}
          connection-name: ${{ inputs.connection-name }}
          model: ${{ inputs.model }}
          output-model-file: model.yaml

      - uses: AtScaleInc/ps-utils@v1
        with:
          operation: generate-namespace-from-model
          model-file: model.yaml
          title: "${{ inputs.model }} Analysis"
          output-file: namespace.yaml

      - uses: AtScaleInc/ps-utils@v1
        with:
          operation: generate-powerbi-from-namespace
          connection-file: ${{ secrets.CONNECTIONS_FILE }}
          connection-name: ${{ inputs.connection-name }}
          namespace-file: namespace.yaml
          model-file: model.yaml
          target-folder: powerbi

      - name: Upload artifacts
        uses: actions/upload-artifact@v4
        with:
          name: powerbi-package
          path: output/powerbi/
```

---

### DDL → SML → AtScale → Tableau

Full pipeline: generate SML from a DDL file, commit it, deploy to AtScale, then extract the live model and produce a workbook. The deploy step is a placeholder — fill in your AtScale deployment mechanism.

```
schema.sql
  → generate-sml-from-ddl        → sml-output/  (committed to repo)
  → [deploy sml-output to AtScale]
  → extract-model-from-atscale   → model.yaml
  → generate-namespace-from-model → namespace.yaml
  → generate-tableau-from-namespace → tableau.twb
```

```yaml
# .github/workflows/ddl-to-atscale-to-tableau.yml
name: DDL → AtScale → Tableau

on:
  workflow_dispatch:
    inputs:
      ddl-file:
        description: Path to the DDL file
        required: true
        type: string
      model-name:
        description: AtScale model/cube name
        required: true
        type: string
      connection-name:
        description: Connection name within CONNECTIONS_FILE
        required: true
        type: string

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - uses: AtScaleInc/ps-utils@v1
        with:
          operation: generate-sml-from-ddl
          ddl-file: ${{ inputs.ddl-file }}
          model-name: ${{ inputs.model-name }}
          output-dir: sml-output
          connection-name: ${{ inputs.connection-name }}

      - name: Commit SML files
        run: |
          git config user.name  "github-actions[bot]"
          git config user.email "github-actions[bot]@users.noreply.github.com"
          git add sml-output
          git diff --cached --quiet || git commit -m "chore: regenerate SML from ${{ inputs.ddl-file }}"
          git push

      # Replace this step with your AtScale deployment process
      - name: Deploy SML to AtScale
        run: echo "Deploy sml-output/ to AtScale here"

      - uses: AtScaleInc/ps-utils@v1
        with:
          operation: extract-model-from-atscale
          connection-file: ${{ secrets.CONNECTIONS_FILE }}
          connection-name: ${{ inputs.connection-name }}
          model: ${{ inputs.model-name }}
          output-model-file: model.yaml

      - uses: AtScaleInc/ps-utils@v1
        with:
          operation: generate-namespace-from-model
          model-file: model.yaml
          title: "${{ inputs.model-name }} Analysis"
          output-file: namespace.yaml

      - uses: AtScaleInc/ps-utils@v1
        with:
          operation: generate-tableau-from-namespace
          connection-file: ${{ secrets.CONNECTIONS_FILE }}
          connection-name: ${{ inputs.connection-name }}
          namespace-file: namespace.yaml
          model-file: model.yaml
          target-file: tableau.twb

      - name: Upload artifacts
        uses: actions/upload-artifact@v4
        with:
          name: tableau-package
          path: |
            model.yaml
            namespace.yaml
            tableau.twb
```

---

### SQL migration on every push

Runs all changed SQL files in a `migrations/` directory against a target database whenever they are pushed, then regenerates the SML and Tableau workbook so the BI layer stays in sync with the schema.

```yaml
# .github/workflows/migrate-and-rebuild.yml
name: Migrate and Rebuild

on:
  push:
    paths:
      - 'migrations/**/*.sql'

jobs:
  migrate:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with:
          fetch-depth: 2   # needed to diff against previous commit

      - name: Execute changed migrations
        run: |
          git diff --name-only HEAD~1 HEAD -- 'migrations/**/*.sql' | sort | while read f; do
            echo "==> $f"
            # Run each changed file as a separate composite-action call is not
            # possible inside a loop, so we use the CLI directly here.
            # Install once outside the loop in a real workflow.
            ./atscale-utils execute-sql-on-connection \
              --sql-file "$f" \
              --connection-file connections.yml \
              --connection-name "${{ vars.CONNECTION_NAME }}" \
              --on-error stop
          done
        # Requires a prior build step; see note below.

  rebuild:
    needs: migrate
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - uses: AtScaleInc/ps-utils@v1
        with:
          operation: generate-sml-from-connection
          connection-file: ${{ secrets.CONNECTIONS_FILE }}
          connection-name: ${{ vars.CONNECTION_NAME }}
          model-name: ${{ vars.MODEL_NAME }}
          output-dir: sml-output

      - uses: AtScaleInc/ps-utils@v1
        with:
          operation: extract-model-from-sml
          sml-dir: sml-output
          output-model-file: model.yaml

      - uses: AtScaleInc/ps-utils@v1
        with:
          operation: generate-namespace-from-model
          model-file: model.yaml
          title: "${{ vars.MODEL_NAME }} Analysis"
          output-file: namespace.yaml

      - uses: AtScaleInc/ps-utils@v1
        with:
          operation: generate-tableau-from-namespace
          connection-file: ${{ secrets.CONNECTIONS_FILE }}
          connection-name: ${{ vars.CONNECTION_NAME }}
          namespace-file: namespace.yaml
          model-file: model.yaml
          target-file: tableau.twb

      - name: Commit updated artifacts
        run: |
          git config user.name  "github-actions[bot]"
          git config user.email "github-actions[bot]@users.noreply.github.com"
          git add sml-output model.yaml namespace.yaml tableau.twb
          git diff --cached --quiet || git commit -m "chore: rebuild SML and workbook after migration"
          git push

      - name: Upload artifacts
        uses: actions/upload-artifact@v4
        with:
          name: rebuilt-package
          path: |
            model.yaml
            namespace.yaml
            tableau.twb
```

> **Note:** `vars.CONNECTION_NAME` and `vars.MODEL_NAME` are repository variables (not secrets). Set them at **Settings → Variables → Actions → New repository variable**.
>
> The `migrate` job's loop calls the CLI directly rather than via `uses: AtScaleInc/ps-utils@v1` because composite actions cannot be invoked inside a shell loop. For a single-file migration, replace the loop with a single `uses: AtScaleInc/ps-utils@v1` step using `operation: execute-sql-on-connection`.
