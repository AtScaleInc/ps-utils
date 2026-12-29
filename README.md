# AtScale PS Template CLI

CLI tool for extracting AtScale models, generating SML semantic models, and generating BI workbooks (Tableau, Excel, Power BI).

  Upcoming features:
- Google Sheets
- Perspectives
- -- apply plan should show command
- graphql output not going to output
- web interface better + REST
- tableau, mstr conversion
- Apply style to SML
- Add kubectl management commands; for example reading log files, updating passwords
- Calculation groups as shared objects



### Model Extraction

Connect to a live AtScale instance or read local SML files to produce a portable model.yaml capturing all metrics and dimension hierarchies.

```mermaid
flowchart LR
    ATS["AtScale Instance"] --> A["extract-model-from-atscale"] --> MODEL["model.yaml"]
    SML["SML Files"] --> B["extract-model-from-sml"] --> MODEL
```


### SML Creation and Manipulation

Generate a complete AtScale SML semantic model from a live database connection or a DDL file, extract existing schema DDL for inspection, or run ad-hoc SQL against any registered connection, or run the analysis-suggestions engine against an extracted model to surface the highest-value metric combinations. Move existing Power BI, Excel and Tableau reports from SSAS to the AtScale model with the `rebind-*-to-atscale` operations.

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
    SML --> CL["clean-unused-sml-objects"] --> SML
    PBIX["Power BI .pbix"] --> P["analyze-powerbi-dax-gaps"] --> GAP["Gap report (.md, .json, .csv)"]
    PBIX --> RB["rebind-powerbi-to-atscale"] --> RBOUT["Rebound .pbix + field mapping.csv + before-vs-after report"]
    SML --> RB
    XLSXIN["Excel .xlsx/.xlsm on SSAS"] --> RBX["rebind-excel-to-atscale"] --> RBXOUT["Rebound workbook + field mapping.csv + report"]
    TWBIN["Tableau .twb/.twbx on SSAS"] --> RBT["rebind-tableau-to-atscale"] --> RBTOUT["Rebound workbook + field mapping.csv + report"]
    SML --> RBX & RBT
    RFOLDER["Folder of reports (.pbix, .xlsx, .twb ...)"] --> RBA["rebind-reports-to-atscale"] --> RBAOUT["Rebound reports + REBIND_SUMMARY.md + override-template.csv"]
    SML --> RBA
    TWB["Tableau .twb/.twbx/.tds/.tdsx"] --> TG["analyze-tableau-hive-gaps"] --> TGAP["Gap report (.md, .json, .csv)"]
    DB --> Q["echo-connection-metadata"] --> META["Schema metadata (JSON, stdout)"]
```

### Synthetic Data Generation

Profile an existing database's schema and value distributions, then generate matching synthetic DDL and CSV data — either written to local files or loaded directly into a target database.

```mermaid
flowchart LR
    DB[("Source Database")] --> A["extract-data-shape-from-connection"] --> SHAPE["data-shape.json"]
    SHAPE --> B["generate-ddl-from-data-shape"] --> DDL["DDL (.sql)"]
    SHAPE --> C["generate-data-from-data-shape"] --> CSV["Synthetic CSVs"]
    SHAPE --> D["generate-data-from-data-shape-to-connection"] --> TARGET[("Target Database")]
```

### Visualization and Namespace Processing

Generate a namespace definition from a model, then produce ready-to-open Tableau, Excel, and Power BI workbooks with optional field-label aliases, or do all of it from an SML folder in one step with `generate-reports-from-sml`.

```mermaid
flowchart LR
    MODEL["model.yaml"] --> A["generate-namespace-from-model"] --> NS["namespace.yaml"]
    NS --> B["generate-tableau-from-namespace"] --> TWB["tableau.twb"]
    NS --> C["generate-excel-from-namespace"] --> XLSX["workbook.xlsx"]
    NS --> D["generate-powerbi-from-namespace"] --> PBI["output/powerbi/"]
    CONN --> E["generate-notebook-from-connection"] --> NB["notebook.ipynb"]
    CONN["connections.yaml"] --> B & C & D
    ALIASES["aliases.yaml (opt.)"] -.-> B & C & D
    SMLR["SML Files"] --> R["generate-reports-from-sml"] --> RALL["Excel + Power BI + Tableau + test queries + REPORTS_CHECK.md"]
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

Bootstrap and manage an AtScale instance — generate Helm install values, register data sources and SML repositories, deploy catalogs, and inspect live configuration state.

```mermaid
flowchart LR
    HOSTNAME["Hostname"] --> A["generate-atscale-install-yaml"] --> VALUES["values.yaml (Helm)"]
    CONN["connections.yaml"] --> B["atscale-create-data-source"] --> ATS["AtScale Instance"]
    CONN --> C["atscale-create-repo"] --> ATS
    CONN --> D["atscale-deploy-catalog"] --> ATS
    ATS --> E["atscale-list-data-sources"] --> INFO["AtScale Info (stdout)"]
    ATS --> F["atscale-list-repos"] --> INFO
    ATS --> G["atscale-list-deployments"] --> INFO
    ATS --> H["atscale-list-model-errors"] --> INFO
    ATS --> I["get-dso-count"] --> INFO
```

### Aggregate Management

List, analyze, rebuild, and inspect the build history of AtScale aggregates for a given catalog/model, and export/import aggregate definitions to promote them between environments (e.g. dev → prod).

Across every operation in this group, `--catalog-id`/`--model-id` are optional: when either is omitted, the deployed catalogs/models are listed and — in an interactive terminal — you're prompted to pick one; in a non-interactive session (CI, scripts), an error is raised listing the available `--catalog-id`/`--model-id` pairs to choose from.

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

Expose every operation as a GraphQL mutation and REST endpoint via an embedded HTTP server.

```mermaid
flowchart LR
    CLIENT["HTTP Client"] --> A["execute-web-services"] --> OPS["All Operations (GraphQL / REST)"]
```

### Utilities

```mermaid
flowchart LR
    A["version"] --> VER["@atscale-ps/ps-utils@x.y.z (stdout)"]
```

## Table of Contents

- [Setup](#setup)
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
    - [BI Tool Feature Comparison](#bi-tool-feature-comparison)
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
- [Reference Documentation](#reference-documentation)
- [Extract AtScale Model Workflow](#extract-atscale-model-workflow)
- [Connection YAML (`connections.yaml`)](#connection-yaml-connectionsyaml)
- [SML Style Config (`sml.style.yaml`)](#sml-style-config-smlstyleyaml)
- [Model YAML (`model.yaml`)](#model-yaml-modelyaml)
- [Namespace YAML (`namespace.yaml`)](#namespace-yaml-namespaceyaml)
- [Aliases YAML (`aliases.yaml`)](#aliases-yaml-aliasesyaml)

---

## Setup

**Prerequisites:**

- Node.js 18+
- **macOS only:** Xcode Command Line Tools (required for native module compilation):
  ```bash
  xcode-select --install
  brew install npm 
  brew install tsc
  ```

**Install globally from npm:**
```bash
sudo npm install -g @atscale-ps/ps-utils
```

**Build from source:**
```bash
npm install
npm run build
```

## Reference Documentation

The `docs/` directory contains extended reference material:

| File | Description |
|------|-------------|
| [docs/reference/ACTIONS.md](docs/reference/ACTIONS.md) | GitHub Actions guide — run any operation as a composite workflow step |
| [docs/reference/NODE.md](docs/reference/NODE.md) | Node.js library API reference — typed `async` functions for every operation |
| [docs/reference/GRAPHQL.md](docs/reference/GRAPHQL.md) | GraphQL API reference for the web services server (auto-generated) |
| [docs/reference/REST.md](docs/reference/REST.md) | REST API reference for the web services server (auto-generated) |
| [docs/reference/DEVELOPER.md](docs/reference/DEVELOPER.md) | Developer guide — CLI framework architecture and how to add new operations |
| [docs/reference/README.md](docs/reference/README.md) | API reference index — GitHub Actions, Node.js, GraphQL, REST, and developer guide |
| [docs/workflows/CONVERSION.md](docs/workflows/CONVERSION.md) | Algorithm documentation for converting AtScale XML projects to SML |
| [docs/workflows/README.md](docs/workflows/README.md) | Professional Services delivery workflows for existing-model conversion and net-new SML development |
| [docs/system/STATISTICS.md](docs/system/STATISTICS.md) | Statistical fingerprint algorithm used for synthetic data generation |
| [docs/system/VERTICALS.md](docs/system/VERTICALS.md) | Pre-built DDL schemas and SML models for 15 industry verticals |
| [docs/system/README.md](docs/system/README.md) | System reference index — architecture, naming style guide, synthetic-data statistics, and industry verticals |
| [vscode-extension/README.md](vscode-extension/README.md) | VS Code extension — run operations from the Explorer context menu, plus SML schema validation and highlighting (install & usage) |
| [resources/sml-reference/UPSTREAM.md](resources/sml-reference/UPSTREAM.md) | Vendored SML language specification — source, pinned revision, and how to refresh it |

---

## Operations

#### Model Extraction

### `extract-model-from-atscale`

[↑ Table of Contents](#table-of-contents)

Connects to a live AtScale instance via MDX and extracts a model's metrics and attributes into a `model.yaml` file. This file is the input for `generate-tableau-from-namespace`.

```bash
./atscale-utils extract-model-from-atscale \
  --model "Telemetry" \
  --connection-file "./connections.yaml" \
  --connection-name "ats_connection" \
  --output-model-file "./model.yaml"
```

| Parameter | Required | Default | Description |
|---|---|---|---|
| `--model` | Yes | | AtScale model/cube name |
| `--connection-file` | Yes | | Path to connections file |
| `--connection-name` | Yes | | Connection name in the file |
| `--output-model-file` | No | stdout | Output path for the model YAML |

**GitHub Actions workflow:** See [Extract AtScale Model Workflow](#extract-atscale-model-workflow).

---

### `extract-model-from-sml`

[↑ Table of Contents](#table-of-contents)

Reads a local SML directory (produced by `generate-sml-from-connection` or `generate-sml-from-ddl`) and outputs a `model.yaml` file in the same format as `extract-model-from-atscale`. Use this to generate a Tableau workbook without a live AtScale connection.

```bash
./atscale-utils extract-model-from-sml \
  --sml-dir "./sml-output" \
  --output-model-file "./model.yaml"
```

With optional overrides:

```bash
./atscale-utils extract-model-from-sml \
  --sml-dir "./sml-output" \
  --model-name "SalesModel" \
  --connection-name "snow_demo" \
  --output-model-file "./model.yaml"
```

| Parameter | Required | Default | Description |
|---|---|---|---|
| `--sml-dir` | Yes | | Path to the SML directory |
| `--model-name` | No | First model found | Model label or `unique_name` to extract |
| `--connection-name` | No | From connections file | Override the `data_source` in the output |
| `--output-model-file` | No | stdout | Output path for the model YAML |

---

#### SML Creation and Manipulation

### `execute-sql-on-connection`

[↑ Table of Contents](#table-of-contents)

Reads a SQL file, splits it into individual statements, and executes each one against a named database connection. Works with DDL (`CREATE TABLE`, `DROP TABLE`, `ALTER TABLE`, `CREATE VIEW`), DML (`INSERT`, `UPDATE`, `DELETE`), and mixed files.

```bash
./atscale-utils execute-sql-on-connection \
  --sql-file "./schema/migrations/001_init.sql" \
  --connection-file "./connections.yaml" \
  --connection-name "snow_demo"
```

Preview statements without running them:

```bash
./atscale-utils execute-sql-on-connection \
  --sql-file "./schema.sql" \
  --connection-name "snow_demo" \
  --dry-run true
```

Skip failed statements and continue:

```bash
./atscale-utils execute-sql-on-connection \
  --sql-file "./schema.sql" \
  --connection-name "snow_demo" \
  --on-error continue
```

| Parameter | Required | Default | Description |
|---|---|---|---|
| `--sql-file` | Yes | | Path to the SQL file to execute |
| `--connection-file` | No | `connections.yaml` | Path to connections file |
| `--connection-name` | Yes | | Connection name in the file |
| `--on-error` | No | `stop` | `stop` halts on first failure; `continue` logs errors and proceeds |
| `--dry-run` | No | | Pass `true` to print statements without executing them |

---

### `extract-ddl-from-connection`

[↑ Table of Contents](#table-of-contents)

Connects to a live database, reads schema metadata for each table in the target schema, and writes `CREATE TABLE` DDL statements to a file (or stdout). Useful for capturing schema snapshots, seeding DDL files for `generate-sml-from-ddl`, or comparing schema drift.

```bash
./atscale-utils extract-ddl-from-connection \
  --connection-file "./connections.yaml" \
  --connection-name "snow_demo" \
  --schema "PUBLIC" \
  --output-file "./schema.ddl"
```

Extract only specific tables or wildcard patterns:

```bash
./atscale-utils extract-ddl-from-connection \
  --connection-file "./connections.yaml" \
  --connection-name "snow_demo" \
  --schema "PUBLIC" \
  --tables "Dim*,FactInternetSales" \
  --output-file "./schema.ddl"
```

| Parameter | Required | Default | Description |
|---|---|---|---|
| `--connection-name` | Yes | | Connection name in the file |
| `--schema` | Yes | | Database schema to introspect |
| `--connection-file` | No | `connections.yaml` | Path to connections file |
| `--tables` | No | All tables | Comma-separated table names or wildcard patterns (`*` = any chars, `?` = one char). Matching is case-sensitive by default. |
| `--case-insensitive` | No | `false` | Match table names case-insensitively |
| `--output-file` | No | stdout | Output path for the DDL |

---

### `generate-sml-from-connection`

[↑ Table of Contents](#table-of-contents)

Connects to a live database, introspects its schema, runs semantic model inference, and writes a complete set of AtScale SML files to a directory.

**Inference engine capabilities:**
- **Composite keys** — tables with multi-column primary keys produce `key_columns` arrays in SML level attributes.
- **FK-based classification** — fact vs. dimension classification uses foreign key graph topology. Tables that only receive FKs (high in-degree) are classified as dimensions. Tables with FK references to multiple tables plus numeric payload columns are classified as facts.
- **Bridge / cross-reference tables** — junction tables with FKs to ≥2 tables and ≤1 payload column are automatically classified as shared dimensions (the AtScale pattern for bridge tables). A `[BRIDGE TABLE]` advisory is emitted in the model warnings.
- **Naming convention patterns** — prefix/suffix patterns take priority over structural heuristics: `dim_*` / `*_dim`, `fct_*` / `*_fct` / `fact_*` / `*_fact`, `lkp_*` / `ref_*` / `lookup_*`, `bridge_*` / `xref_*` / `junction_*` / `map_*`, etc.
- **`information_schema` FK queries** — foreign key metadata is read from `INFORMATION_SCHEMA.REFERENTIAL_CONSTRAINTS` and `KEY_COLUMN_USAGE` for accurate composite-key support. Falls back to the driver-level API when `information_schema` is not accessible (e.g. Snowflake).
- **One relationship per hierarchy** — when a dimension has multiple hierarchies, one model relationship is emitted per hierarchy leaf level so all hierarchies are visible in BI tools.
- **Distinct count estimate** — measures inferred as distinct-countable entities use `distinct count estimate` aggregation (preferred over `distinct count` for AtScale aggregation engine compatibility).

```bash
./atscale-utils generate-sml-from-connection \
  --connection-file "./connections.yaml" \
  --connection-name "ats_connection" \
  --model-name "Telemetry" \
  --output-dir "./sml-output"
```

With optional overrides:

```bash
./atscale-utils generate-sml-from-connection \
  --connection-file "./connections.yaml" \
  --connection-name "snow_demo" \
  --model-name "SalesModel" \
  --output-dir "./sml-output" \
  --schema "SALES" \
  --catalog-name "Sales Analytics" \
  --pii-severity "HIGH" \
  --sample-size 500 \
  --fact-tables "FactInternetSales,FactResellerSales" \
  --camel-case-files true \
  --camel-case-measures true
```

Style parameters (`--pii-severity`, `--model-mode`, `--fact-tables`, `--catalog-name`, `--camel-case-files`, `--camel-case-measures`, `--label-style`, `--sample-size`, `--min-hierarchies-per-dim`, `--max-hierarchies-per-dim`) can also be set in an [SML style config file](#sml-style-config-smlstyleyaml). CLI flags take priority over the file. After generation, effective settings are always written to `<output-dir>/sml.style.yaml` regardless of the input config path.

| Parameter | Required | Default | Description |
|---|---|---|---|
| `--connection-file` | No | `connections.yaml` | Path to connections file |
| `--connection-name` | Yes | | Connection name in the file |
| `--model-name` | Yes | | Name for the generated semantic model |
| `--output-dir` | Yes | | Directory to write SML files |
| `--sml-config-file` | No | `sml.style.yaml` | Path to the [SML style config](#sml-style-config-smlstyleyaml) to read settings from |
| `--schema` | No | From connection config | Override the database schema to introspect |
| `--catalog-name` | No | `model-name` | Display name for the generated catalog |
| `--pii-severity` | No | `MEDIUM` | Minimum PII severity to exclude: `HIGH`, `MEDIUM`, `LOW`, or `none` |
| `--model-mode` | No | Collision-time decision | `new` permits deterministic renaming of all colliding query names; `existing` preserves established names and reports a blocking compatibility conflict |
| `--sample-size` | No | `250` | Rows to sample per table for type inference (`0` to disable) |
| `--fact-tables` | No | Auto-detected | Comma-separated table names to treat as facts, overriding automatic classification |
| `--camel-case-files` | No | `false` | When `true`, dataset and dimension filenames use camelCase of the source table name |
| `--camel-case-measures` | No | `false` | When `true`, metric labels use camelCase of the source column name (deprecated — use `--label-style`) |
| `--label-style` | No | `title-case` | Label style for all SML object labels: `title-case`, `camel-case`, or `none` (raw source names). Overrides `--camel-case-measures`. |
| `--min-hierarchies-per-dim` | No | `1` | Minimum hierarchies a dimension must have to be included; dimensions with fewer are dropped |
| `--max-hierarchies-per-dim` | No | `4` | Maximum hierarchies kept per dimension; extras are truncated |

**Output layout:**

```
<output-dir>/
  catalog.yml
  connections/<connectionName>.yml
  datasets/<table>.yml
  dimensions/<dimension>.yml
  metrics/<metric>.yml
  models/<modelName>.yml
  sml.style.yaml   ← effective settings used for this generation
```

---

### `generate-sml-from-ddl`

[↑ Table of Contents](#table-of-contents)

Parses a SQL DDL file (`CREATE TABLE` / `CREATE VIEW` statements) and generates AtScale SML files without a live database connection. Useful for offline model generation and CI pipelines.

All inference capabilities described under `generate-sml-from-connection` (composite keys, bridge table detection, naming patterns, one-relationship-per-hierarchy) apply equally to the DDL path. FK constraints declared in the DDL (`FOREIGN KEY (col1, col2) REFERENCES …`) are parsed and used for composite join inference.

```bash
./atscale-utils generate-sml-from-ddl \
  --ddl-file "./schema.sql" \
  --output-dir "./sml-output"
```

With optional overrides:

```bash
./atscale-utils generate-sml-from-ddl \
  --ddl-file "./schema.sql" \
  --model-name "SalesModel" \
  --output-dir "./sml-output" \
  --connection-name "my_warehouse" \
  --catalog-name "Sales Analytics" \
  --schema "SALES" \
  --pii-severity "LOW" \
  --fact-tables "FactInternetSales,FactResellerSales" \
  --camel-case-files true \
  --camel-case-measures true
```

Style parameters (`--pii-severity`, `--model-mode`, `--fact-tables`, `--catalog-name`, `--camel-case-files`, `--camel-case-measures`, `--label-style`, `--min-hierarchies-per-dim`, `--max-hierarchies-per-dim`) can also be set in an [SML style config file](#sml-style-config-smlstyleyaml). CLI flags take priority over the file. After generation, effective settings are always written to `<output-dir>/sml.style.yaml` regardless of the input config path.

| Parameter | Required | Default | Description |
|---|---|---|---|
| `--ddl-file` | Yes | | Path to the SQL DDL file |
| `--model-name` | No | DDL filename stem | Name for the generated semantic model |
| `--output-dir` | Yes | | Directory to write SML files |
| `--connection-name` | No | `my_connection` | Connection name to embed in SML files |
| `--sml-config-file` | No | `sml.style.yaml` | Path to the [SML style config](#sml-style-config-smlstyleyaml) to read settings from |
| `--catalog-name` | No | `model-name` | Display name for the generated catalog |
| `--schema` | No | | Filter DDL to only tables in this schema |
| `--database` | No | | Database name to embed in the SML connection file |
| `--dialect` | No | Auto-detected from filename | Database dialect (`snowflake`, `postgresql`). When `snowflake`, dataset table names are uppercased. |
| `--pii-severity` | No | `MEDIUM` | Minimum PII severity to exclude: `HIGH`, `MEDIUM`, `LOW`, or `none` |
| `--model-mode` | No | Collision-time decision | `new` permits deterministic renaming of all colliding query names; `existing` preserves established names and reports a blocking compatibility conflict |
| `--fact-tables` | No | Auto-detected | Comma-separated table names to treat as facts, overriding automatic classification |
| `--camel-case-files` | No | `false` | When `true`, dataset and dimension filenames use camelCase of the source table name |
| `--camel-case-measures` | No | `false` | When `true`, metric labels use camelCase of the source column name (deprecated — use `--label-style`) |
| `--label-style` | No | `title-case` | Label style for all SML object labels: `title-case`, `camel-case`, or `none` (raw source names). Overrides `--camel-case-measures`. |
| `--min-hierarchies-per-dim` | No | `1` | Minimum hierarchies a dimension must have to be included; dimensions with fewer are dropped |
| `--max-hierarchies-per-dim` | No | `4` | Maximum hierarchies kept per dimension; extras are truncated |

**Output layout:** Same as `generate-sml-from-connection` (including `sml.style.yaml`).

---

### `generate-sml-from-xml`

[↑ Table of Contents](#table-of-contents)

Reads an AtScale XML project file (schema version `project_2_0`) and converts it to AtScale SML YAML files. No database connection is required — the conversion runs entirely from the XML model definition.

Dimensions, metrics, datasets, catalog, connection, and model files are all emitted based on the XML structure. Relationships are inferred from the cube's key-ref logical sections: cross-table FKs (`complete="false"`) are mapped to separate dimension datasets, and degenerate dimensions (`complete="true"`) are mapped as self-joins within the fact table. Role-played dimensions (`role_play`), `include_default_drillthrough`, metric folders, dataset column definitions, and the `immutable` flag are all extracted from the XML when present. Cube-level User Defined Aggregates (`<aggregates>`) are converted to each model's `aggregates:` list, with each attribute-ref resolved to either a dimension attribute or a metric and `relationships_path` synthesized for attributes reached through a snowflake/embedded relationship. The connection name is auto-detected from `<physical><connection id="...">` if `--connection-name` is not supplied. Schema-level dimensions that have no join path to the cube are omitted.

`--model-mode` is optional unless multiple dimensions in one model expose the same case-insensitive level-attribute query name. In an interactive terminal, ps-utils explains the compatibility choice and prompts only when such a collision occurs. In CI or another non-interactive environment, supply `new` to rename every collision member deterministically or `existing` to preserve established names and surface a blocking conflict.

```bash
./atscale-utils generate-sml-from-xml \
  --xml-file "./MyModel.xml" \
  --output-dir "./sml-output"
```

With optional overrides:

```bash
./atscale-utils generate-sml-from-xml \
  --xml-file "./MyModel.xml" \
  --output-dir "./sml-output" \
  --connection-name "my_bq_conn" \
  --connection-type "bigquery" \
  --connection-db "my-project-id" \
  --connection-schema "my_dataset" \
  --catalog-name "My Catalog"
```

| Parameter | Required | Default | Description |
|---|---|---|---|
| `--xml-file` | Yes | | Path to the AtScale XML project file (`project_2_0` format) |
| `--output-dir` | Yes | | Directory to write SML files |
| `--connection-name` | No | Auto-detected from XML | Connection `unique_name` to embed in generated files |
| `--connection-type` | No | | Database dialect written to the connection file (e.g. `snowflake`, `bigquery`) |
| `--connection-db` | No | | Database/project name written to the connection file. When set, every dataset shares one connection instead of a separate connection per distinct database/schema pair found in the XML |
| `--connection-schema` | No | | Schema/dataset name written to the connection file. When set, every dataset shares one connection instead of a separate connection per distinct database/schema pair found in the XML |
| `--catalog-name` | No | XML schema name | Override the catalog label |
| `--model-mode` | No | Collision-time decision | `new` permits deterministic renaming of all colliding query names; `existing` preserves established names and reports a blocking compatibility conflict |

**Output layout:**
```
<output-dir>/
  catalog.yml
  connections/<connection-name>.yml  (one per distinct database/schema pair, unless --connection-db/--connection-schema is set)
  datasets/<dataset-name>.yml      (one per dataset referenced by a cube or dimension)
  dimensions/<dim-name>.yml        (one per referenced dimension)
  metrics/<metric-name>.yml        (one per measure or inline expression)
  calculations/<calc-name>.yml     (one per schema-level calculated member)
  models/<cube-name>.yml           (one per XML <cube>)
```

---

### `generate-sml-from-bundle`

[↑ Table of Contents](#table-of-contents)

Converts every AtScale project inside one or more **support bundles** to SML in one run, using the same converter as `generate-sml-from-xml`. Two bundle shapes are accepted: the archive the engine's **Download support bundle** button produces (a zip of per-area zips, with projects inside `metadata.zip` at `metadata/<id>/project.xml`), and an unpacked tree with a `metadata/` directory (`metadata/<id>/project.xml` for the container edition, `metadata/<org>/<id>/project.xml` for the installer edition), or a zip of such a tree, with or without a wrapper folder. Only `metadata.zip` and `metadata/**` entries are extracted, so the log archives that dominate a real bundle are never read. No database connection is required.

Each project becomes its own SML repository under `<output-dir>/<bundle>/<org>/<project>__<id8>/`. Projects are named from the XML root's `name` attribute, with the first eight characters of the project id appended so same-named projects never collide; two bundles with the same basename get `-2`, `-3` suffixes. Re-runs skip projects whose output already exists unless `--force` is given. A conversion is staged beside its destination and only replaces the previous output when it succeeds, so a failing forced re-run never destroys a good repository. Converter output is kept only while a project is failing, under `<output-dir>/.logs/`. `summary.csv` merges with the summary already in the output directory, so a filtered or partial re-run still describes everything on disk. The operation attempts every project before it reports, writes the summary either way, and exits non-zero if any project failed or a bundle held no metadata.

```bash
./atscale-utils generate-sml-from-bundle \
  --bundles    "./customer-bundle.zip,./customer-bundle-prod" \
  --output-dir "./sml-out" \
  --model-mode new
```

| Parameter | Required | Default | Description |
|---|---|---|---|
| `--bundles` | Yes | | Comma-separated support bundle paths: the engine's support-bundle `.zip`, a directory containing `metadata/` or `metadata.zip`, or a zip of such a directory |
| `--output-dir` | Yes | | Directory that receives one SML repository per project plus `summary.csv` and `summary.md` |
| `--force` | No | `false` | Re-convert projects whose output directory already exists |
| `--org` | No | all | Comma-separated organisation folder names to include (installer bundles) |
| `--connection-name` | No | Auto-detected per XML | Connection `unique_name` to embed in generated files |
| `--connection-type` | No | | Database dialect written to the connection files |
| `--connection-db` | No | | Database name written to the connection files; when set, every dataset shares one connection |
| `--connection-schema` | No | | Schema name written to the connection files; when set, every dataset shares one connection |
| `--model-mode` | No | | Compatibility policy applied to every project when query-name collisions occur. Pass `new` for unattended runs; `existing` marks a colliding project as failed for review |

**Output layout:**
```
<output-dir>/
  summary.csv                       one row per project: bundle, org, project, id, status, counts, paths
  summary.md                        the same table, readable
  <bundle>/<org>/<project>__<id8>/  catalog.yml, connections/, datasets/, dimensions/, metrics/, calculations/, models/, README.md
  .logs/<bundle>/<org>/<project>.log   converter transcript, kept only while the project is failing
```

Statuses: `ok`, `ok-no-model` (the XML had no cube), `skipped` (already present, counts read from disk), `FAILED`, `NO-METADATA` (a bundle with neither `metadata/` nor `metadata.zip`).

---

### `generate-sml-from-tabular`

[↑ Table of Contents](#table-of-contents)

Reads an SSAS Tabular model export (TMSL/XMLA `createOrReplace` JSON) and converts it to AtScale SML YAML files. No database connection is required — the conversion runs entirely from the TMSL model definition, though every table's partition query is parsed to recover its real physical table/column names where possible.

This is a **Pass 1** structural migration: every fact, dimension, and relationship is built, along with metrics for mechanically-unambiguous measures (bare `SUM`/`AVERAGE`/`MIN`/`MAX`/`DISTINCTCOUNT`/`COUNT`/`COUNTROWS`).

Measures that are not a bare aggregation are routed to whichever AtScale calculation path will actually publish:

| Outcome | When | Output |
| --- | --- | --- |
| Base metric | a bare aggregation over one column | `metrics/` with a `calculation_method` |
| Server-side DAX, verbatim | every function is on AtScale's [server-side DAX whitelist](https://documentation.atscale.com/container/creating-and-sharing-cubes/creating-cubes/modeling-cube-measures/add-calculated-measures/server-side-dax) | `calculations/` |
| Translated to MDX | at least one function is off the whitelist, but the whole expression has a faithful [MDX](https://documentation.atscale.com/container/creating-and-sharing-cubes/creating-cubes/modeling-cube-measures/add-calculated-measures/mdx-reference) equivalent | `calculations/` |
| Deferred | neither | `DEFERRED_MEASURES.md`, with the blocking functions and a remediation hint |

Before deferring, an expression blocked by an **inline aggregation** is retried with those aggregations lifted into base metrics — `SUM('F'[charge]) - SUM('F'[refund])` becomes `[Gross Charge] - [Sum of refund]`. An existing metric over the same dataset/column/method is reused; a new hidden one is minted only when there isn't one, and only if the rewrite actually unblocks the measure, so no orphan metrics are left behind. Aggregations over anything other than a plain column (`SUMX(FILTER(...), ...)`) are left alone, since lifting those would relocate evaluation context rather than just the aggregation.

Note that `SUM`, `MIN`, `MAX`, `AVERAGE`, `COUNT` and `DISTINCTCOUNT` are **absent** from AtScale's server-side DAX whitelist — AtScale models those as base metrics with a `calculation_method`, so emitting them inside a calculation parses locally and then fails at publish. The base-metric check therefore runs first.

Translation is deliberately conservative: where a DAX construct has no faithful MDX equivalent the measure is deferred with an explanation rather than converted to something approximate. For example a whole-year `DATEADD` becomes `ParallelPeriod`, but a month-grain `DATEADD` is deferred, because `ParallelPeriod` shifts whole ancestor periods and would be silently wrong.

**Role-play family detection** is the core value-add: SSAS Tabular cannot role-play a dimension, so when the same real-world dimension is needed multiple times under different names (Order Date vs Ship Date), Tabular fakes it by importing the same source object once per role. This operation reads each table's partition query, resolves what object it actually reads from, and groups dimension tables that share the same source object into one consolidated SML dimension, wired to facts via SML `role_play` (when a fact has genuinely multiple distinct FK columns into the group) or an ordinary relationship (a single FK). Each role's original alias-prefix wording (e.g. "Serv", "AHP", "Refer Prov") is recovered by diffing member column aliases, so `role_play` labels reproduce historical naming.

Generated objects preserve their source `unique_name` wherever possible. When a backing dataset's source name conflicts with a dimension, only that dataset receives the technical suffix `<table>.dataset`; the dimension retains its query-facing name, and all generated level, metric, and relationship references use the resolved dataset name.

`--model-mode` behaves the same as in `generate-sml-from-xml` / `generate-sml-from-ddl`: optional unless a query-name collision occurs, at which point `new` renames colliding objects deterministically and `existing` preserves established names and reports a blocking conflict.

**Getting the TMSL/XMLA export:** this operation does not connect to SSAS itself — you supply the export file. To produce it:

1. In SQL Server Management Studio (SSMS), connect to the Analysis Services **Tabular** instance (Object Explorer → Connect → Analysis Services).
2. Right-click the target database (not the server) → **Script Database as** → **Create To** → **File...**, and save it.
3. SSMS saves this with an `.xmla` extension for both Tabular and Multidimensional servers, but for a Tabular database (compatibility level 1200+) the body of the file is actually the **TMSL `createOrReplace` JSON** this operation expects — pass that file straight to `--xmla-file`.

Alternatives: [Tabular Editor](https://tabulareditor.com/) can produce the same `createOrReplace` script (Advanced Scripting → Create or Replace), and `Invoke-ASCmd`/the `Microsoft.AnalysisServices.Tabular` API can script this non-interactively for CI pipelines.

```bash
./atscale-utils generate-sml-from-tabular \
  --xmla-file "./Model.xmla" \
  --warehouse "Snowflake" \
  --database "MY_DB" \
  --schema "MY_SCHEMA" \
  --model-name "my_model" \
  --output-dir "./sml-output"
```

| Parameter | Required | Default | Description |
|---|---|---|---|
| `--xmla-file` | Yes | | Path to the model definition to convert: a TMSL/XMLA export (`createOrReplace` or `create` JSON) or a `.bim`. A byte-order mark is ignored, and a hierarchy with no levels is left out with a warning. The operation fails, writing nothing, when no table in the model has a relationship |
| `--warehouse` | Yes | | Target warehouse dialect: `Snowflake`, `Databricks`, `BigQuery`, or `Postgres` |
| `--database` | Yes | | Primary connection database/catalog name |
| `--schema` | Yes | | Primary connection schema name |
| `--model-name` | Yes | | SML `model_unique_name` (snake_case recommended) |
| `--output-dir` | Yes | | Directory to write SML files |
| `--catalog-name` | No | `{model-name}_catalog` | Override the catalog `unique_name` |
| `--currency` | No | `USD` | Currency code used for currency-formatted metrics |
| `--description` | No | | Optional catalog/model description override |
| `--model-mode` | No | Collision-time decision | `new` permits deterministic renaming of all colliding query names; `existing` preserves established names and reports a blocking compatibility conflict |

**Output layout:**
```
<output-dir>/
  catalog.yml
  connections/<connection-name>.yml    (primary + one per cross-database source)
  datasets/<dataset-name>.yml          (one per kept table/role-play family)
  dimensions/<dim-name>.yml            (one per dimension table/role-play family)
  metrics/<metric-name>.yml            (one per SIMPLE measure)
  models/<model-name>.yml
  README.md                            (build params, assumptions, generation summary)
  calculations/                        (server-side DAX kept verbatim, plus DAX translated to MDX)
  DEFERRED_MEASURES.md                 (measures with no cube-side equivalent, for manual follow-up)
  CONVERSION_REPORT.md / .json         (complete account of what converted vs. what needs follow-up)
  context/
    <source file>                      (verbatim copy of the TMSL/XMLA export)
    ddl.sql                            (derived CREATE TABLE statements, CONFIRMED or GUESSED per table)
    erd.mmd                            (derived Mermaid ERD)
    use_case.md                        (derived from the source model's own measures/hierarchies)
    build.yaml                         (effective build parameters, incl. detected role-play families)
```

**What to expect:** this is a Pass 1 structural migration, not a finished, deploy-ready model — treat the output as a strong first draft, not the final word. After it runs:

1. Read the generated `README.md` first — it documents every assumption the conversion made (role-play families detected, any table whose physical source couldn't be confirmed and had to be guessed from its Tabular display name, cross-database connections it created automatically) and a summary of what got built.
2. Check `DEFERRED_MEASURES.md` — the measures that could be converted neither as server-side DAX nor as MDX are listed here with their original DAX, the functions that blocked them, and where the logic belongs instead (dataset SQL, a `semi_additive` block, a dimension level, ...). These need a human to design the equivalent SML object.
3. Review `calculations/` — measures translated to MDX record their source DAX in the object's `description`, so a reviewer can check the translation without going back to the TMSL.
3. Check `CONVERSION_REPORT.md`/`.json` for the full list of issues by severity — `error` means something was dropped and likely needs a fix, `action_needed` means it's usable but a human should confirm something (e.g. a guessed physical table name) before trusting it in production.
4. Verify any table/column marked "GUESSED" (rather than "CONFIRMED") in `context/ddl.sql` against real DDL or a data profile before deploying — a guess is a naming-convention fallback, not a confirmed physical source.
5. Run the result through `atscale-list-model-errors` (or your normal SML validation step) before deploying, the same as any other generated SML.

---

#### Comparing converter builds

`scripts/compare-converter-builds.sh` runs `generate-sml-from-tabular` from two or more builds (this checkout, a bundled `cli.cjs`, a preview build) on the same models with the same settings, and writes `COMPARE.md`: per model and build, whether it converted, the metric / dimension / dataset counts, warning lines, and how many files differ from the first build, with a patch of the differences. Use it to try a preview converter before it is released, or to check an upgrade against a customer's models.

```bash
scripts/compare-converter-builds.sh \
  --build current=repo --build preview=/path/to/preview/cli.cjs \
  --models ./models --warehouse Snowflake --database database_name --schema schema_name \
  --out output/compare-builds
```

The output holds the models' table and column names: keep it under `output/` (git-ignored).

#### Keeping the AtScale capability lists current

Three hand-transcribed whitelists drive every DAX verdict ps-utils produces. They are snapshots of AtScale documentation, so they go stale when AtScale adds or removes support:

| What | File | Source page |
| --- | --- | --- |
| Server-side DAX | `src/operations/generate-sml-from-tabular/dax/capabilities.ts` | [Server-Side DAX Reference](https://documentation.atscale.com/container/creating-and-sharing-cubes/creating-cubes/modeling-cube-measures/add-calculated-measures/server-side-dax) |
| MDX | same file | [MDX Reference](https://documentation.atscale.com/container/creating-and-sharing-cubes/creating-cubes/modeling-cube-measures/add-calculated-measures/mdx-reference) |
| Client-side DAX | `src/operations/analyze-powerbi-dax-gaps/client-dax-capabilities.ts` | [Supported Client-Side DAX Language Elements](https://documentation.atscale.com/container/connect-integrate/connect-with-bi-tools/microsoft-power-bi/using-dax-tabular/supported-dax-language-elements) |

##### Checking for drift

```bash
npm run build                    # the script runs from dist/
npm run check:atscale-capabilities
```

This only **reports**. It fetches the two container pages, parses their function lists, diffs them against the sets encoded in the capability files, and prints what changed:

```
Server-side DAX — up to date

Client-side DAX — DRIFT
  + added upstream:   CONCATENATEX, VALUES
  - removed upstream: ISSUBTOTAL
```

Exit codes: `0` no drift, `1` drift found, `2` the check itself failed (no network, or the page could not be parsed).

##### Applying an update

```bash
npm run check:atscale-capabilities -- --write
```

`--write` rewrites the function sets inside the `// <generated:...>` markers. Everything outside those markers — comments, remediation hints, exports — is left alone. It is not the whole job; four steps remain, and the script prints them:

1. Bump `captured` in each file you changed.
2. Update the count assertion in the matching parity test (`generate-sml-from-tabular-dax.test.ts` for server-side, `analyze-powerbi-dax-gaps.test.ts` for client-side).
3. Add a `REMEDIATION_HINTS` / `CLIENT_REMEDIATION` entry for any newly *unsupported* function, or the gap report shows a blocker with an empty "what to do instead" cell.
4. Run `npm test`.

`--json` emits the same drift report as machine-readable output.

##### When it refuses to run

The check is manual on purpose — it is not part of `npm run build` or CI, so an AtScale docs outage or a page redesign can never break a build. Two ways it declines to act:

- **No network.** It needs outbound access to `documentation.atscale.com`. Behind an egress allowlist or proxy that host must be permitted, otherwise it exits 2 with an explanation.
- **Unrecognised page.** Each source declares sentinel functions that must be found. If a redesign breaks the parser, the alternative would be reporting every function as "removed upstream" and, under `--write`, emptying the whitelist. Instead it exits 2 and asks you to fix `parseFunctionList()` in `src/scripts/check-atscale-capabilities.ts`.

> The parser is unit-tested against fixtures shaped like the Docusaurus pages, but has not yet been run against the live HTML. Give it one run on a networked machine before relying on it; if the selectors are wrong the sentinel check will say so rather than corrupting the lists.

##### What expanding a whitelist does and does not do

Adding a function makes ps-utils **accept** it. The gap analysis and the server-side passthrough classification follow immediately, with no code change — adding `VALUES` and `CONCATENATEX` to the client-side list moves 33 measures out of "needs redesign" on a real report.

Translating a structurally new function from DAX to **MDX** is separate work. A one-to-one mapping is a single entry in the `IDENTITY` map in `dax/mdx.ts`; anything that changes shape — as `CALCULATE`, `DATEADD` and `ALL` do — needs a hand-written rule. The whitelist says "allowed"; the translator has to know *how*.

**Always refresh from the `container` docs.** AtScale publishes an `installer` copy of the same pages, and they are not interchangeable — the installer copy of the client-side page omits `SELECTEDVALUE`, `ALLSELECTED`, `AVERAGEX`, `HASONEVALUE`, `ISINSCOPE`, `DATEADD`, `DISTINCT` and `EXCEPT`. Transcribing it reported 16% of a real customer report as supported instead of 62%, and would have recommended pushing logic into the model that never needed to move.

The parity tests pin each list's size and a sample of entries, so an accidental partial edit fails loudly rather than silently changing every verdict.

### `analyze-powerbi-dax-gaps`

[↑ Table of Contents](#table-of-contents)

Analyse a Power BI `.pbix` and report which of its report-scoped DAX measures AtScale can evaluate. No connection is required — everything is read from the file.

```bash
atscale-utils analyze-powerbi-dax-gaps \
  --pbix-file "./Average Daily Anesthetizing Locations.pbix" \
  --output-dir ./gap-report
```

| Parameter | Required | Description |
| --- | --- | --- |
| `--pbix-file` | Yes | Path to the `.pbix` to analyse |
| `--output-dir` | Yes | Directory for the gap report |

Writes `PBIX_GAP_REPORT.md` (for people), `.json` and `.csv` (for tooling).

**Two surfaces, judged separately.** A measure can be valid in one and broken in the other, so every measure gets both verdicts:

- **Client-side DAX** — the measure stays in the report and Power BI sends it to AtScale over XMLA, judged against AtScale's [supported client-side DAX elements](https://documentation.atscale.com/container/connect-integrate/connect-with-bi-tools/microsoft-power-bi/using-dax-tabular/supported-dax-language-elements).
- **Server-side DAX** — the measure is pushed down into the AtScale model as a calculation, judged against the [server-side DAX whitelist](https://documentation.atscale.com/container/creating-and-sharing-cubes/creating-cubes/modeling-cube-measures/add-calculated-measures/server-side-dax).

Pairing them turns the report into a work list rather than a pass/fail:

| Recommendation | Meaning |
| --- | --- |
| Keep in the report | Supported client-side; no change needed |
| Move into the AtScale model | Unsupported client-side, but converts as a model calculation |
| Needs redesign | Supported by neither surface |
| Could not parse | Malformed DAX in the source report |

The report also lists **caveats** — measures that pass the whitelist but hit a documented limitation a function check alone would miss. The clearest example is `DATEADD`: it is on the client-side list, but on the DAX Tabular dialect it only works with the `DAY` interval, so `MONTH`/`QUARTER`/`YEAR` error out at query time.

**What can and cannot be read.** A `.pbix` is a zip, but what is inside depends on how the report connects:

- **Live connection** reports (pointing at SSAS or AtScale) have no embedded model. Their report-scoped measures sit in `Report/Layout` in plain text, and those are exactly what this operation analyses.
- **Import / composite** reports carry a `DataModel` part, which is an XPress9-compressed Analysis Services backup and cannot be read without Microsoft's tooling. The operation says so rather than pretending to parse it, and analyses only the report-scoped measures. For the model side, extract it with `pbi-tools` and run `generate-sml-from-tabular` on the result.

### `rebind-powerbi-to-atscale`

[↑ Table of Contents](#table-of-contents)

Move a live-connected Power BI report from an SSAS Tabular model to an AtScale model. A live report holds no data: each visual, slicer and filter names its fields as an SSAS table and column, so when AtScale serves the same data under different names those references break. This operation points the connection at AtScale and renames every field reference to the AtScale dimension attribute or measure that holds the same data. The input file is never changed.

```bash
atscale-utils rebind-powerbi-to-atscale \
  --pbix-file "./Sales Overview.pbix" \
  --sml-dir ./sml \
  --xmla-server https://atscale.example.com/engine/xmla \
  --source-model-file ./Sales.bim
```

| Parameter | Required | Description |
| --- | --- | --- |
| `--pbix-file` | Yes | Live-connected `.pbix` to rebind (legacy `Report/Layout` format) |
| `--sml-dir` | Yes | SML repository of the target AtScale model |
| `--xmla-server` | No | AtScale XMLA endpoint written as the report's Data Source; omit to keep the report's connection |
| `--model-name` | No | Model `unique_name`, when `--sml-dir` holds several |
| `--catalog` | No | Initial Catalog (default: the catalog's `unique_name`) |
| `--cube` | No | Cube (default: the model's `unique_name`) |
| `--powerbi-connection-type` | No | `analysisServicesDatabaseLive` (default) or `atScaleDatabaseLive` |
| `--source-model-file` | No | SSAS model definition(s) the report was built on (`.bim`, or a TMSL `create` / `createOrReplace` export): a file, a comma-separated list or a folder. Maps display names and hierarchy levels to source columns and reads calculated columns' DAX; with several files the first definition of a table wins |
| `--override-file` | No | The mapping CSV with `target_entity` and `target_property` filled in for fields to map by hand |
| `--measure-entity` | No | Entity holding every AtScale measure in Power BI (default `CubeMeasures`) |
| `--name-source` | No | SML name Power BI shows: `label` (default) or `unique_name` |
| `--level-binding` | No | How Power BI shows level attributes: `hierarchy` (default, inside their AtScale hierarchy) or `column` |
| `--output-file` | No | Rebound `.pbix` (default `<name> (AtScale).pbix` beside the input) |
| `--mapping-output-file` | No | Field mapping CSV (default `<name> - field mapping.csv`) |
| `--report-output-file` | No | Before-vs-after report (default `<name> - rebinding report.md`) |

**How a field is matched.** Through data, not names. An SSAS column is found by its table's SML dataset and its source column (read from `--source-model-file`, so a display name such as "Order Status" finds `ORDERSTATUS`), then the attribute whose key or name column holds it. A computed dataset column matches when its SQL reads only that column and keeps its values (`DATE(x)`, a cast), not when it recodes them (`CASE`). An SSAS calculated column matches through the columns its DAX reads, so a `SWITCH` finds the `CASE` recode of the same column, and a `LOOKUPVALUE` is followed into the looked-up table. Measures match by name and land in the measure entity; hidden and inactive (`NULL`) calculations are rebound with a warning. Report-level measures move to the measure entity with their DAX column references renamed.

**What is rewritten.** Each query's `From` aliases, every `SourceRef`, property names, and the `Entity.Property` queryRef strings and keys that name them (projections, column properties, sorts, filters, data-shape queries), plus the connection. `SecurityBindings` and the old published-dataset reference are dropped, since they belonged to the old model.

**Validation.** The output is re-read: every reference left must be a field of the AtScale model or one reported as unresolved. A field counts as already rebound only when the model has that field, not merely a dimension named like its SSAS table. A column that a visual aggregates itself (an implicit Sum or Count) is rebound with a warning, since AtScale does not aggregate a dimension attribute. Credentials and user names in connection strings are hidden in the report. Unresolved fields keep their SSAS names, so their visuals still fail until the field is added to the model or mapped in the override file. The before-vs-after report lists them, the warnings, the full mapping and every visual's fields before and after.

**Hierarchy levels.** A visual that uses a level of an SSAS user hierarchy is matched through the level's column, like any other column, and lands on the AtScale level that holds the same data. When the hierarchy's top level maps to a different AtScale hierarchy than this level, the field is still rebound and a warning asks to check the drill path.

Open the rebound file in Power BI Desktop to confirm the visuals render against the AtScale model. To rebind a whole folder of reports, Power BI, Excel and Tableau together, use [`rebind-reports-to-atscale`](#rebind-reports-to-atscale).

### `rebind-excel-to-atscale`

[↑ Table of Contents](#table-of-contents)

Move an Excel workbook whose PivotTables, slicers, timelines and cube formulas connect to SSAS onto an AtScale model. Excel names every field by its MDX unique name (`[Table].[Column]`, `[Table].[Hierarchy].[Level]`, `[Measures].[Name]`); this operation renames each one to the AtScale dimension, hierarchy, level or measure that holds the same data, using the same resolver as `rebind-powerbi-to-atscale`, and points the workbook connection at AtScale. The input file is never changed.

```bash
atscale-utils rebind-excel-to-atscale \
  --excel-file "./Sales Pivot.xlsx" \
  --sml-dir ./sml \
  --xmla-server https://atscale.example.com/engine/xmla \
  --source-model-file ./Sales.bim
```

| Parameter | Required | Description |
| --- | --- | --- |
| `--excel-file` | Yes | Workbook (`.xlsx` / `.xlsm`) connected to SSAS |
| `--sml-dir` | Yes | SML repository of the target AtScale model |
| `--xmla-server` | No | AtScale XMLA endpoint written as the Data Source; omit to keep the workbook's connection |
| `--model-name` | No | Model `unique_name`, when `--sml-dir` holds several |
| `--catalog` | No | Initial Catalog (default: the catalog's `unique_name`) |
| `--cube` | No | Cube (default: the model's `unique_name`) |
| `--source-model-file` | No | SSAS model definition(s): a file, a comma-separated list or a folder of `.bim` / TMSL exports |
| `--override-file` | No | Mapping CSV with `target_entity` / `target_hierarchy` / `target_property` filled in for fields to map by hand |
| `--name-source` | No | SML name written into MDX unique names: `unique_name` (default) or `label` |
| `--output-file` | No | Rebound workbook (default `<name> (AtScale).xlsx` beside the input) |
| `--mapping-output-file` | No | Field mapping CSV (default `<name> - field mapping.csv`) |
| `--report-output-file` | No | Report (default `<name> - rebinding report.md`) |

**What is rewritten.** The workbook connection (Data Source, Initial Catalog, cube command) and every MDX name in the pivot caches, PivotTables, slicer and timeline caches, worksheets (cube formulas) and charts. Every rewritten XML part is checked for well-formedness before the workbook is written. A whole SSAS user hierarchy maps to the AtScale hierarchy of its top level. Member keys (`&[...]`) are kept and reported with a warning, since AtScale member keys can differ.

**Pivot caches.** SSAS lists each column as its own hierarchy, while AtScale lists the levels of a hierarchy together, so several entries of a pivot cache can become one. The repeats are dropped and the positions that the cache fields and PivotTables use are renumbered. When a PivotTable uses two such fields together, both are kept and the report lists it under "Pivots to rebuild".

In the override file, Excel and Tableau measures have a blank `source_entity`: leave it blank. Such a row applies to that measure in every report type.

A workbook with an embedded data model (Power Pivot) holds a copy of the data rather than a live connection; it is skipped and reported as such.

### `rebind-tableau-to-atscale`

[↑ Table of Contents](#table-of-contents)

Move a Tableau workbook whose data sources connect to SSAS (connection class `msolap`) onto an AtScale model: the data sources, shelves and filters are renamed from SSAS MDX names to the AtScale ones, and the connection's server, database and cube point at AtScale. `.twb` and packaged `.twbx` are both read; the input file is never changed.

```bash
atscale-utils rebind-tableau-to-atscale \
  --tableau-file "./Sales.twbx" \
  --sml-dir ./sml \
  --xmla-server https://atscale.example.com/engine/xmla
```

Parameters are those of [`rebind-excel-to-atscale`](#rebind-excel-to-atscale) with `--tableau-file` (a `.twb` or `.twbx`) in place of `--excel-file`. The default output is `<name> (AtScale).twb` or `.twbx` beside the input. Tableau prefixes field names with the data source name; the prefix is kept and only the field part is rebound.

### `rebind-reports-to-atscale`

[↑ Table of Contents](#table-of-contents)

Rebind every report in a folder, Power BI, Excel and Tableau together, from SSAS to one AtScale model, and summarize the result. Each report is rebound by `rebind-powerbi-to-atscale`, `rebind-excel-to-atscale` or `rebind-tableau-to-atscale` with the same settings; one report failing does not stop the others.

```bash
atscale-utils rebind-reports-to-atscale \
  --reports ./reports \
  --sml-dir ./sml \
  --source-model-file ./source-models \
  --xmla-server https://atscale.example.com/engine/xmla \
  --output-dir ./output/rebound
```

| Parameter | Required | Description |
| --- | --- | --- |
| `--reports` | Yes | A folder (its `.pbix`, `.xlsx`, `.xlsm`, `.twb` and `.twbx` files), one file, or a comma-separated list. Office lock files (`~$...`) and earlier `(AtScale)` outputs are left out |
| `--sml-dir` | Yes | SML repository of the target AtScale model |
| `--xmla-server`, `--model-name`, `--catalog`, `--cube`, `--source-model-file`, `--override-file` | No | As in [`rebind-excel-to-atscale`](#rebind-excel-to-atscale), applied to every report |
| `--powerbi-name-source` | No | SML name Power BI shows: `label` (default) or `unique_name` |
| `--mdx-name-source` | No | SML name written into Excel / Tableau MDX names: `unique_name` (default) or `label` |
| `--output-dir` | No | Folder for the results (default: `atscale` beside the first input) |

**Output.** One folder per report with the rebound file, its field mapping CSV and its report; `REBIND_SUMMARY.md` with a row per report (rebound / skipped / failed, fields rebound and unresolved) and the unresolved fields across all reports; `override-template.csv` listing each distinct unresolved field once, ready to fill in and pass back as `--override-file`; and `rebind-summary.json` for scripts.

The rebound reports carry the customer's table and column names: write them under `output/` (git-ignored) or outside the repository.

### `analyze-tableau-hive-gaps`

[↑ Table of Contents](#table-of-contents)

Find the Tableau workbooks and data sources affected by the installer → container migration, where AtScale's Hive thrift endpoint (port `11111`) is replaced by PGWire (port `15432`). No connection is required — everything is read from the files, so download the workbooks and published data sources from Tableau Server first (see [MIGRATE.md](docs/workflows/MIGRATE.md#tableau-hive-thrift--pgwire-migration)).

```bash
atscale-utils analyze-tableau-hive-gaps \
  --tableau-path ./tableau-export \
  --output-dir ./tableau-gap-report \
  --atscale-host atscale.example.com
```

| Parameter | Required | Description |
| --- | --- | --- |
| `--tableau-path` | Yes | A `.twb`, `.twbx`, `.tds` or `.tdsx` file, or a directory scanned recursively for them |
| `--output-dir` | Yes | Directory for the gap report |
| `--atscale-host` | No | Only count connections whose server contains this text. Use it when the site also has non-AtScale Hive, Impala or Spark sources, which share Tableau's `hadoophive` / `spark` connection classes |
| `--legacy-port` | No | Legacy Hive thrift port (default `11111`) |
| `--pgwire-port` | No | PGWire port, to recognise files already migrated (default `15432`) |

Writes `TABLEAU_GAP_REPORT.md` (for people), `TABLEAU_GAP_REPORT.json`, `TABLEAU_GAP_FILES.csv` (one row per file — the list of problematic workbooks) and `TABLEAU_GAP_FINDINGS.csv` (one row per item to fix).

A data source is on the legacy endpoint when it uses a Hive / Spark SQL connection class or the legacy port. A workbook that connects through a published data source inherits that source's status when the `.tds`/`.tdsx` is in the same scan; otherwise it is listed as unresolved, with the source names to download.

For each affected file the report lists:

| Finding | Why it matters |
| --- | --- |
| `RAWSQL_*` field | Its SQL string is sent to AtScale verbatim. The string arguments — not the surrounding Tableau formula — are checked for HiveQL (`DATE_FORMAT`, `NVL`, `DATEDIFF`, backtick identifiers, `<=>` …) and a PostgreSQL rewrite is suggested |
| Custom SQL / Initial SQL | Sent verbatim; checked the same way |
| Depends on a RAWSQL field | e.g. a `FIXED` LOD over a RAWSQL field — breaks with it |
| Driver-translated date function | `DATEPART`, `DATEDIFF`, `DATETRUNC` … are translated by the new driver; compare results in UAT |

Each finding is mapped to the worksheets and dashboards that use it, and each file gets the validation priority from MIGRATE.md §4.4: 1 = verbatim SQL, 2 = live connection, 3 = extract-based, 4 = no calculated fields.

A HiveQL construct does not always break. Each one is labelled with its behaviour on AtScale's PGWire endpoint, as verified in testing (see [MIGRATE.md](docs/workflows/MIGRATE.md#verified-pgwire-behaviour)): `rejected` (breaks at cutover — `nvl`, backtick identifiers, and `TRIM`, which is standard SQL but rejected by PGWire), `passthrough` (sent to the warehouse on both endpoints, so the migration does not change it — `date_format`), `accepted` (`<=>`) or `unverified`. `TABLEAU_GAP_FILES.csv` counts `may_break` (everything not accepted) and `verified_breaking` (rejected) per file.

### `generate-sml-from-ssas-multidimensional`

[↑ Table of Contents](#table-of-contents)

Reads an SSAS Multidimensional (classic OLAP cube) XMLA export and converts it to AtScale SML YAML files. No database connection is required — the conversion runs entirely from the XMLA model definition, using each cube's DataSourceView to recover physical table/column names. Internally this operation converts the XMLA to an AtScale project XML first, then reuses `generate-sml-from-xml`'s own converter to produce the SML — the intermediate XML is written to `context/generated-project.xml` for traceability.

This is a **Pass 1** structural migration: regular fact-to-dimension relationships, role-played dimensions (multiple cube-dimension usages sharing one underlying dimension — the naming prefix for each role is recovered from the distinguishing part of its name, e.g. "Order"/"Ship" from "Order Date"/"Ship Date"), degenerate dimensions (attributes hosted directly on the fact table, detected by physical table identity rather than assumed from SSAS's own type label), synthesized hierarchies (when a dimension declares none, one is built from its Key attribute and `AttributeRelationships`), and simple measures (Sum/Count/DistinctCount/Min/Max/Average) all convert. Many-to-many measure-group dimensions, reference (snowflaked/chained) dimensions, and parent-child dimensions are detected and reported — not converted — matching or improving on the conservative behavior of the reference SSAS-to-AtScale converter for these same cases.

`--model-mode` behaves the same as in `generate-sml-from-xml` / `generate-sml-from-tabular`.

**Getting the XMLA export:** this operation does not connect to SSAS itself — you supply the export file. In SQL Server Management Studio (SSMS), connect to the Analysis Services **Multidimensional** instance (Object Explorer → Connect → Analysis Services), right-click the target database (not the server) → **Script Database as** → **Create To** → **File...**, and save it. For a Multidimensional database this is genuine XML containing the full `<Create><ObjectDefinition><Database>` script this operation expects — pass that file straight to `--xmla-file`.

```bash
./atscale-utils generate-sml-from-ssas-multidimensional \
  --xmla-file "./Cube.xml" \
  --output-dir "./sml-output"
```

| Parameter | Required | Default | Description |
|---|---|---|---|
| `--xmla-file` | Yes | | Path to the SSAS Multidimensional XMLA export (`Create`/`ObjectDefinition`/`Database` script) |
| `--output-dir` | Yes | | Directory to write SML files |
| `--catalog-name` | No | Derived from the XMLA file | Override the catalog label |
| `--connection-type` | No | | Database dialect written to the connection file (e.g. `snowflake`, `postgresql`) |
| `--connection-db` | No | | Database name written into the connection file |
| `--connection-schema` | No | | Schema name written into the connection file |
| `--model-mode` | No | Collision-time decision | `new` permits deterministic renaming of all colliding query names; `existing` preserves established names and reports a blocking compatibility conflict |

**Output layout:** same as `generate-sml-from-xml`, plus `context/generated-project.xml` (the intermediate AtScale project XML this was derived from) and an "SSAS Multidimensional Import Notes" section appended to `README.md` listing every many-to-many/reference/parent-child relationship that was detected but not converted.

**What to expect:** a Pass 1 structural migration, not a deploy-ready model. After it runs:

1. Read the generated `README.md` — the "SSAS Multidimensional Import Notes" section lists every issue found, sorted by severity (`error` > `action_needed` > `warning` > `info`): `error` means something was dropped and likely needs a fix, `action_needed` means it's usable but a human should confirm something (e.g. a many-to-many or reference dimension that needs a manual relationship, or a table whose physical source couldn't be confirmed).
2. Any **many-to-many**, **reference (snowflaked/chained)**, or **parent-child** dimension is deliberately not converted — the notes list each one so a human can design the relationship manually. This matches (or improves on) the reference converter's own conservative behavior for these cases, not a shortcut unique to this operation.
3. Inspect `context/generated-project.xml` (the intermediate AtScale project XML) if you need to trace exactly how a specific SSAS construct was translated before it reached SML.
4. Run the result through `atscale-list-model-errors` (or your normal SML validation step) before deploying, the same as any other generated SML.

---

### `generate-report-from-xml`

[↑ Table of Contents](#table-of-contents)

Reads an AtScale XML project file (schema version `project_2_0` — the same source format `generate-sml-from-xml` converts) and writes a single, human-readable Markdown report describing every object found in the model, as-is. No database connection is required.

Unlike `generate-sml-from-xml`, this is a read-only report: nothing is renamed, deduplicated, or reshaped for SML compatibility, and objects the converter deliberately skips (perspectives, roles, translations, named sets, KPIs) are still listed, so the report is a complete inventory of the source model. The report covers:

- **Connections** — every connection id referenced by a dataset, and how many datasets use it
- **Datasets** — physical table or SQL query, columns with data types, and every key-ref/attribute-ref count
- **Attribute Library** — every schema-level keyed attribute, resolved to the dataset.column(s) it's bound to
- **Dimensions** — every dimension definition found anywhere (schema-level and per-cube inline), with hierarchies, levels, secondary attributes, and a callout when the same name is defined more than once across different scopes (a common source of real modeling bugs)
- **Cubes** — datasets used, the actual fact-to-dimension join graph (resolved independently of any SML shaping), dimensions used, measures (aggregation, semi-additive info, resolved or inferred dataset/column binding), calculated members used, User Defined Aggregates, named sets, KPIs, and drillthrough settings
- **Calculated Member Library** — every schema-level calculated-member formula, whether or not a cube currently uses it

```bash
./atscale-utils generate-report-from-xml \
  --xml-file "./MyModel.xml" \
  --output-file "./MyModel-report.md"
```

Omit `--output-file` to print the report to stdout:

```bash
./atscale-utils generate-report-from-xml --xml-file "./MyModel.xml"
```

| Parameter | Required | Default | Description |
|---|---|---|---|
| `--xml-file` | Yes | | Path to the AtScale XML project file (`project_2_0` format) |
| `--output-file` | No | stdout | Output Markdown file path |
| `--title` | No | XML schema name | H1 title for the report |

---

### `generate-report-from-sml`

[↑ Table of Contents](#table-of-contents)

Reads an SML directory (`catalog.yml` plus `datasets/`, `dimensions/`, `metrics/`, `models/`, and optionally `connections/` and `calculations/`) and writes a single, human-readable Markdown report describing every object found in the model, as-is. No database connection is required.

Mirrors `generate-report-from-xml`'s report shape and read-only intent — nothing is renamed, deduplicated, or reshaped — sourced from an SML directory instead of an AtScale XML project file. The report covers:

- **Connections** — every SML connection object
- **Datasets** — physical table or SQL query, columns with data types, and how many level attributes / relationships reference it
- **Dimensions** — every dimension file, with hierarchies, levels, secondary attributes, and snowflake/embedded joins
- **Models** — datasets used, the fact-to-dimension join graph, dimensions used, metrics used and calculations used (resolved against their libraries, same as measures resolve in the XML report), perspectives, aggregates, query-name overrides, and drillthrough settings
- **Metrics** — the metrics library: every metric defined, whether or not a model currently references it
- **Calculations** — the calculations library: every calculated-metric formula defined, whether or not a model currently references it
- **Security** — any `row_security`/`dimension_security` definitions found
- **Model Mapping** — per model: its metrics (aggregation, fact dataset and table, source column, format, folder), the fact-to-dimension relationships with join levels and key columns, every dimension attribute it can be sliced by (hierarchy, level, Level / Join Level / Secondary, dataset, key and name columns), and a metric × dimension coverage count
- **Issues and Recommendations** — structural checks with severity, impact and a recommended fix: references to missing metrics, dimensions or datasets (error); snowflake levels no relationship joins to the fact's join level, secondary attributes that repeat their level's key column, labels shared by two attributes, and sums over price/rate columns (warning); dimensions no model uses (info). The same tables are written as SQL/CSV by [`generate-dc-cube-from-sml`](#generate-dc-cube-from-sml)

```bash
./atscale-utils generate-report-from-sml \
  --sml-dir "./sml-output" \
  --output-file "./sml-report.md"
```

Omit `--output-file` to print the report to stdout:

```bash
./atscale-utils generate-report-from-sml --sml-dir "./sml-output"
```

| Parameter | Required | Default | Description |
|---|---|---|---|
| `--sml-dir` | Yes | | Path to the SML directory to report on |
| `--output-file` | No | stdout | Output Markdown file path |
| `--title` | No | catalog label / `unique_name` | H1 title for the report |

---

### `generate-dc-cube-from-sml`

[↑ Table of Contents](#table-of-contents)

Reads an SML directory and generates a **Data Catalog Cube**: a small AtScale model whose rows are every model / metric / fact join / dimension / attribute path in the directory. Deployed with the catalog, it lets BI users browse which metrics can be sliced by which attributes, and through which fact join keys, from Tableau, Excel or Power BI. Run it as the next step after `generate-report-from-sml`; it also writes the report's model mapping tables as SQL, CSV and SML datasets.

Writes into `--output-dir` (default: `--sml-dir`, so the cube deploys with the catalog it describes):

| File | Contents |
|---|---|
| `datasets/data_catalog_relationships.yml` | The catalog rows, as an inline `VALUES` query (no table needed) or a physical table with `--dataset-table` |
| `dimensions/dc_model.yml`, `dc_measure.yml`, `dc_fact.yml`, `dc_dimension.yml` | Degenerate dimensions: Model; Measure (+ Aggregation, Measure Source Column); Fact Dataset → Fact Join Key (+ Relationship); Dimension → Attribute (+ Dimension Dataset, Attribute Type, Attribute Key Column) |
| `metrics/m_dc_*.yml` | Relationship Paths, Measure Count, Dimension Count, Fact Dataset Count, Model Count (count distinct) |
| `models/data_catalog_cube.yml` | The Data Catalog Cube model |
| `data_catalog/data_catalog_relationships.csv` | The same rows as CSV, for loading a physical table |
| `datasets/model_metrics.yml`, `model_relationships.yml`, `model_dimension_attributes.yml`, `model_metric_coverage.yml`, `model_issues.yml` | The model mapping tables (the same ones `generate-report-from-sml` renders) as inline-`VALUES` query datasets; skip with `--include-mapping-datasets false` |
| `data_catalog/mapping/model_*.csv` | The mapping tables as CSV |
| `data_catalog/data_catalog.sql` | `DROP` / `CREATE` / `INSERT` for the catalog table and the five mapping tables, schema-qualified with the connection's schema |

A metric reaches a dimension through a relationship whose `from.dataset` is the metric's own dataset; each dimension contributes its hierarchy levels (the relationship's `to.level` is marked **Join Level**) and their secondary attributes. Calculations have no dataset and are not catalogued. Missing metrics, dimensions or level attributes are logged as warnings and skipped, so a half-finished model never blocks the refresh. The cube's own model is excluded, so re-running is idempotent and produces byte-identical output for unchanged SML.

```bash
./atscale-utils generate-report-from-sml \
  --sml-dir "./sml" \
  --output-file "./sml-report.md"

./atscale-utils generate-dc-cube-from-sml \
  --sml-dir "./sml"
```

| Parameter | Required | Default | Description |
|---|---|---|---|
| `--sml-dir` | Yes | | Path to the SML directory to catalog |
| `--output-dir` | No | `--sml-dir` | Directory the cube's SML files are written into |
| `--connection-id` | No | first catalogued fact dataset's connection | SML connection `unique_name` for the catalog dataset |
| `--dataset-table` | No | | Physical table for the catalog dataset (load it from the CSV). Omit to embed the rows as an inline `VALUES` query |
| `--schema` | No | the connection's `schema` | Schema the SQL script creates its tables in |
| `--include-mapping-datasets` | No | `true` | Also write the five mapping tables as SML query datasets |
| `--csv-output-file` | No | `data_catalog/data_catalog_relationships.csv` | Catalog rows as CSV; relative paths are written inside `--output-dir` |
| `--mapping-output-dir` | No | `data_catalog/mapping` | Directory for the mapping tables as CSV, one file per table |
| `--sql-output-file` | No | `data_catalog/data_catalog.sql` | SQL script that creates and loads all six tables |

**Note:** the inline query uses `SELECT * FROM (VALUES …) AS t (…)`, which PostgreSQL, Snowflake, Databricks and SQL Server accept; for warehouses that don't (e.g. BigQuery), load the CSV and pass `--dataset-table`.

---

### `generate-shared-model-plan`

[↑ Table of Contents](#table-of-contents)

Analyses one or more SML output directories to identify opportunities for sharing or reusing dimensions, datasets, and model structures across projects. Uses Jaccard-based fuzzy subtree matching to compute similarity scores and emits a human-readable recommendation report plus machine-readable option YAML files.

Each option falls into one of three categories:

| Kind | What it does |
|------|-------------|
| `shared-dimension-library` | Extract near-identical dimensions from multiple projects into a shared library |
| `dataset-consolidation` | Merge datasets that reference the same physical table or share similar column sets |
| `base-model-extraction` | Factor out a common base model when two models share most dimensions and metrics |

```bash
./atscale-utils generate-shared-model-plan \
  --input-dirs "./project-a,./project-b" \
  --output-dir "./plan-output"
```

With threshold override:

```bash
./atscale-utils generate-shared-model-plan \
  --input-dirs "./project-a,./project-b,./project-c" \
  --output-dir "./plan-output" \
  --threshold 0.5
```

| Parameter | Required | Default | Description |
|---|---|---|---|
| `--input-dirs` | Yes | | Comma-separated list of SML output directories to analyse |
| `--output-dir` | Yes | | Directory where output files are written |
| `--threshold` | No | `0.5` | Similarity threshold 0–1; lower values surface more options |
| `--max-per-subject` | No | `3` | Maximum recommendations per subject entity (dataset, dimension, or model pair); prevents flooding output with near-duplicate options for the same entity |

**Output layout:**
```
<output-dir>/
  RECOMMENDATION.md              — options with diagrams, change lists, and pros/cons
  option-1-<kind>.yml            — machine-readable changes for option 1
  option-2-<kind>.yml            — machine-readable changes for option 2
  ...
```

---

### `apply-shared-model-plan-option`

[↑ Table of Contents](#table-of-contents)

Applies a machine-readable recommendation YAML produced by `generate-shared-model-plan` to create shared SML files. Three kinds are supported:

| Kind | What is written |
|------|----------------|
| `dataset-consolidation` | `<shared-dir>/datasets/<name>.yml` — merged column union of all source copies |
| `shared-dimension-library` | `<shared-dir>/dimensions/<name>.yml` — merged dimension preserving all SML attributes |
| `base-model-extraction` | `<shared-dir>/models/<base>.yml` — common core; slim models for any project-specific content |

```bash
./atscale-utils apply-shared-model-plan-option \
  --plan-file "./shared-plan/option-1-dataset-consolidation.yml" \
  --shared-dir "./shared"
```

To also delete the local source copies after writing the shared file:

```bash
./atscale-utils apply-shared-model-plan-option \
  --plan-file "./shared-plan/option-11-shared-dimension-library.yml" \
  --shared-dir "./shared" \
  --remove-sources
```

Preview without touching disk:

```bash
./atscale-utils apply-shared-model-plan-option \
  --plan-file "./shared-plan/option-31-base-model-extraction.yml" \
  --shared-dir "./shared" \
  --dry-run
```

| Parameter | Required | Default | Description |
|---|---|---|---|
| `--plan-file` | Yes | | Path to the option YAML file from `generate-shared-model-plan` |
| `--shared-dir` | Yes | | Base directory where shared files are written |
| `--remove-sources` | No | `false` | Delete local source copies after writing the shared version |
| `--dry-run` | No | `false` | Print all actions without writing or deleting any files |

An `APPLY_REPORT.md` is written to `<shared-dir>` summarising every action taken and the deployment steps required.

---

### `apply-style-to-sml`

[↑ Table of Contents](#table-of-contents)

Re-applies display labels to an existing SML directory using a style config. Reads datasets, dimensions, and metrics YAML files in-place and rewrites their `label` fields according to the active style, then writes `STYLE.md` and `STYLE_CHANGES.md` summarising the conventions and every label change made.

```bash
./atscale-utils apply-style-to-sml \
  --sml-dir "./sml-output"
```

With optional overrides:

```bash
./atscale-utils apply-style-to-sml \
  --sml-dir "./sml-output" \
  --sml-config-file "./sml-output/sml.style.yaml" \
  --label-style camel-case \
  --catalog-name "Sales Analytics"
```

| Parameter | Required | Default | Description |
|---|---|---|---|
| `--sml-dir` | Yes | | Path to the SML output directory to update |
| `--sml-config-file` | No | `<sml-dir>/sml.style.yaml` | Path to the SML style config to read settings from |
| `--label-style` | No | `title-case` | Label style for all SML object labels: `title-case`, `camel-case`, or `none` (raw source names). Overrides `--camel-case-measures`. |
| `--catalog-name` | No | | Catalog display name for `STYLE.md` |

**Output:** Updates `datasets/*.yml`, `dimensions/*.yml`, and `metrics/*.yml` labels in-place; writes `STYLE.md` and `STYLE_CHANGES.md` to `<sml-dir>`.

---

### `generate-sml-docs`

[↑ Table of Contents](#table-of-contents)

Reads an SML directory and generates a single Markdown reference documenting every object in it: the catalog, connections, datasets (tagged fact or dimension), dimensions (hierarchies, levels, level attributes, secondary attributes, and snowflake/embedded joins), models (fact→dimension relationships as a Mermaid diagram plus a join table, metric references, degenerate dimensions, perspectives, aggregates, query-name overrides, and drillthrough), metrics, calculations, and any security objects. Objects are discovered by their `object_type`, so anything present is documented — not just the listed examples.

```bash
./atscale-utils generate-sml-docs \
  --sml-dir "./sml-output"
```

With optional overrides:

```bash
./atscale-utils generate-sml-docs \
  --sml-dir "./sml-output" \
  --output-file "DOCS.md" \
  --title "Sales Analytics — Semantic Model"
```

| Parameter | Required | Default | Description |
|---|---|---|---|
| `--sml-dir` | Yes | | Path to the SML directory to document |
| `--output-file` | No | `README.md` | Output Markdown file. A relative path is written inside `<sml-dir>`; an absolute path is used as-is. |
| `--title` | No | | H1 title for the document. Defaults to the catalog label / `unique_name`. |

**Output:** Writes the Markdown document (default `<sml-dir>/README.md`).

---

### `clean-unused-sml-objects`

[↑ Table of Contents](#table-of-contents)

Reads an SML directory and reports every connection, dataset, dimension, metric, and calculation that no model reaches — directly, or transitively through a dimension's own level attributes, secondary attributes, or snowflake relationships. This is a **structural** check (is the object wired into a model at all), not a usage audit (has it actually been queried against a live instance) — pairing it with `extract-query-stats-from-atscale`'s occurrence data for a genuine usage-based pass is a natural next step, not implemented here.

Defaults to a preview: nothing is deleted unless `--apply true` is passed. Always review the report first — the analysis can't see `row_security` references or cross-references from an object type it doesn't recognize, so a small number of false positives are possible.

```bash
./atscale-utils clean-unused-sml-objects \
  --sml-dir "./sml-output"
```

To actually remove the unused files once you've reviewed the report:

```bash
./atscale-utils clean-unused-sml-objects \
  --sml-dir "./sml-output" \
  --apply true
```

| Parameter | Required | Default | Description |
|---|---|---|---|
| `--sml-dir` | Yes | | Path to the SML directory to clean |
| `--apply` | No | `false` | Actually delete the unused files. Defaults to a preview-only report. |
| `--output-file` | No | stdout | Output Markdown report file path |
| `--title` | No | | H1 title for the report. Defaults to the catalog label / `unique_name`. |

---

### `generate-ddl-from-atscale`

[↑ Table of Contents](#table-of-contents)

Generates DDL (`CREATE TABLE` statements) by reading table and column metadata from an AtScale data source via the REST API. No direct database connection is required — AtScale acts as the metadata broker.

```bash
./atscale-utils generate-ddl-from-atscale \
  --connection-file "./connections.yaml" \
  --atscale-connection-name "my_atscale" \
  --data-source-name "snowflake_prod" \
  --database "MY_DATABASE" \
  --schema "PUBLIC"
```

With optional filters and output file:

```bash
./atscale-utils generate-ddl-from-atscale \
  --connection-file "./connections.yaml" \
  --atscale-connection-name "my_atscale" \
  --data-source-name "snowflake_prod" \
  --database "MY_DATABASE" \
  --schema "PUBLIC" \
  --tables "fact_*,dim_*" \
  --output-file "./schema.ddl"
```

| Parameter | Required | Default | Description |
|---|---|---|---|
| `--atscale-connection-name` | Yes | | Name of the AtScale connection entry (must have an `atscale:` block) |
| `--data-source-name` | Yes | | Name of the data source as registered in AtScale (display name or `connectionId`) |
| `--database` | Yes | | Database (catalog) name |
| `--schema` | Yes | | Schema name |
| `--tables` | No | all tables | Comma-separated table names or glob patterns (`*`, `?`) — e.g. `"fact_*,dim_*"` |
| `--connection-file` | No | `connections.yaml` | Path to the connections file |
| `--output-file` | No | stdout | Output file path for the generated DDL |
| `--insecure` | No | `true` | Skip TLS certificate verification |

**Output:** One `CREATE TABLE` statement per matched table. Output includes a header comment with data source name, database, schema, and timestamp.

**Foreign keys:** The AtScale metadata API does not expose FK relationships. FK constraints are not included in the output; a header comment documents this. Use `extract-ddl-from-connection` if FK constraints are required.

---

### `generate-metrics-from-model`

[↑ Table of Contents](#table-of-contents)

Reads a `model.yaml` file, reconstructs a SemanticModel from its `mdx` and `sql` sections, and runs the analysis-suggestions engine to produce a ranked list of suggested metric × dimension combinations. Each suggestion includes a relevance score, analysis type, the measure being analysed, and the dimension hierarchy to slice by.

```bash
./atscale-utils generate-metrics-from-model \
  --model-file "./model.yaml"
```

With options:

```bash
./atscale-utils generate-metrics-from-model \
  --model-file "./model.yaml" \
  --model-name "SalesModel" \
  --max-suggestions 20 \
  --min-score 0.6 \
  --include-tuples true \
  --format yaml \
  --output-file "./suggestions.yaml"
```

The suggestion-tuning parameters (`--max-suggestions`, `--min-score`, `--include-tuples`) can also be set in an [SML style config file](#sml-style-config-smlstyleyaml). CLI flags take priority over the file. After generation, effective settings are written to `sml.style.yaml` in the output file's directory (or the working directory when writing to stdout).

| Parameter | Required | Default | Description |
|---|---|---|---|
| `--model-file` | Yes | | Path to the `model.yaml` file |
| `--model-name` | No | First model | Model name when `model.yaml` contains multiple models |
| `--sml-config-file` | No | `sml.style.yaml` | Path to the [SML style config](#sml-style-config-smlstyleyaml) to read settings from |
| `--max-suggestions` | No | `25` | Maximum number of suggestions to output |
| `--min-score` | No | `0.5` | Minimum relevance score `[0–1]` |
| `--include-tuples` | No | `true` | Include multi-dimension suggestions |
| `--format` | No | `text` | Output format: `text` or `yaml` |
| `--output-file` | No | stdout | File to write output to |

---

### `echo-connection-metadata`

[↑ Table of Contents](#table-of-contents)

Prints the schemas, tables, columns and foreign keys visible through a database connection, as JSON on stdout. Useful for checking that a connection entry is configured correctly before pointing `generate-sml-from-connection` or `extract-ddl-from-connection` at it.

```bash
./atscale-utils echo-connection-metadata \
  --connection-file "./connections.yaml" \
  --connection-name "snow_demo"
```

| Parameter | Required | Default | Description |
|---|---|---|---|
| `--connection-name` | Yes | | Name of the connection in the connections file |
| `--connection-file` | No | `connections.yaml` | Path to the connections file |
| `--schema` | No | connection's `sql.schema`, else `PUBLIC` | Schema to read metadata from |

The schema name is upper-cased before it is queried, which suits Snowflake. On databases with case-sensitive lower-case schema names, such as PostgreSQL, the lookup will not match.

**Output:** a JSON object with `schemas` (current database and schema), `tables`, `columns` and `foreignKeys` arrays read from `INFORMATION_SCHEMA`.

---

#### Synthetic Data Generation

### `extract-data-shape-from-connection`

[↑ Table of Contents](#table-of-contents)

Connects to a live database, reads an SML model to understand the semantic layer structure, and extracts a statistical fingerprint of the data — capturing hierarchy level cardinalities, rollup ratios, leaf-level fact densities, measure distributions, and conformed dimension overlap.

Supports both star-schema (every hierarchy level denormalized into one dimension table) and snowflake-schema (each level normalized into its own physical table, resolved from the SML model's per-level datasets and `relationships` block) layouts — see [Snowflake-schema hierarchies](docs/system/STATISTICS.md#snowflake-schema-hierarchies) in STATISTICS.md.

No actual data values are written. The output is a YAML fingerprint file that fully describes the _statistical shape_ of the model without divulging any specific records. The file contains enough information to reconstruct plausible DDL and generate synthetic data that is statistically equivalent to the original.

Large fact tables are automatically sampled via `TABLESAMPLE SYSTEM` or a `LIMIT`-based fallback (see `--target-fact-rows` and `--no-tablesample`). Sample sizes are computed using the Cochran formula (z² × 0.25 / e²) with finite-population correction, guaranteeing statistical significance without reading the entire table.

```bash
./atscale-utils extract-data-shape-from-connection \
  --connection-file "./connections.yaml" \
  --connection-name "snow_demo" \
  --sml-path        "./sml-output" \
  --output-file     "./data-shape.yaml"
```

With sampling tuning:

```bash
./atscale-utils extract-data-shape-from-connection \
  --connection-file    "./connections.yaml" \
  --connection-name    "snow_demo" \
  --sml-path           "./sml-output" \
  --target-fact-rows   50000 \
  --target-column-rows 5000 \
  --no-tablesample          # use for MySQL / MariaDB
```

| Parameter | Required | Default | Description |
|---|---|---|---|
| `--connection-name` | Yes | | Connection name in the file |
| `--sml-path` | Yes | | Path to the SML output directory or a model.yml file |
| `--connection-file` | No | `connections.yaml` | Path to the connections file |
| `--output-file` | No | `data-shape.yaml` | Output path for the fingerprint YAML |
| `--target-fact-rows` | No | `100000` | Target row count when sampling large fact tables (0 = no sampling) |
| `--target-column-rows` | No | `10000` | Target row count for measure column distribution sampling (0 = no sampling) |
| `--tablesample` / `--no-tablesample` | No | `true` | Use `TABLESAMPLE SYSTEM` for fact sampling. Set `--no-tablesample` for databases that do not support it (e.g. MySQL) |
| `--serial` | No | `false` | `true` / `false`. Profile dimensions one at a time instead of in parallel. Use when the database enforces a low per-user connection limit |
| `--preserve-meta-data` | No | `false` | `true` / `false`. Store original table and column names in the fingerprint so that subsequent data generation creates tables whose names and columns match the SML model schema |

**Output:** A `data-shape.yaml` fingerprint file containing:
- Dimension hierarchy level cardinalities, null key fractions, and rollup ratios (P50/P95/shape)
- Leaf-level fact densities (avg/stddev/P50/P90/P99), coverage fraction, and cold-member fraction
- Measure distributions (null fraction, min/max/mean, percentiles, additivity classification)
- Pairwise conformed dimension overlap across facts (intersection/union fraction)

By default, all entity names are replaced with opaque sequential IDs (`D1`, `D1.H1`, `D1.H1.L3`, `F1`, `F1.M2`) and the mapping is discarded. Pass `--preserve-meta-data` to retain the original physical names in a `metadata:` block so that downstream `generate-data-from-data-shape-to-connection` runs create tables that match the SML model schema.

See [STATISTICS.md](docs/system/STATISTICS.md) for the full algorithm description.

---

### `generate-ddl-from-data-shape`

[↑ Table of Contents](#table-of-contents)

Reads a `data-shape.yaml` fingerprint file produced by `extract-data-shape-from-connection` and emits `CREATE TABLE` DDL statements. No database connection is required.

Table and column names are synthetic — the original names are not stored in the fingerprint. The same fingerprint always produces identical DDL regardless of when it is run.

```bash
./atscale-utils generate-ddl-from-data-shape \
  --input-file "./data-shape.yaml" \
  --output-file "./schema.sql"
```

With dialect selection:

```bash
./atscale-utils generate-ddl-from-data-shape \
  --input-file  "./data-shape.yaml" \
  --dialect     snowflake \
  --output-file "./schema.sql"
```

| Parameter | Required | Default | Description |
|---|---|---|---|
| `--input-file` | No | `data-shape.yaml` | Path to the fingerprint YAML file |
| `--output-file` | No | stdout | Output path for the generated DDL |
| `--dialect` | No | `ansi` | SQL dialect: `ansi`, `postgresql`, `snowflake`, `mysql`, `bigquery`, `databricks`. BigQuery and Databricks omit `PRIMARY KEY` / `FOREIGN KEY` constraints |
| `--preserve-meta-data` | No | `false` | `true` / `false`. Use original table and column names from the fingerprint metadata block. Only has effect when the fingerprint was extracted with `--preserve-meta-data true` |

**Output:** One `CREATE TABLE` statement per dimension and fact. Dimension tables are emitted first so `FOREIGN KEY` references resolve correctly.

**Dialect notes:**
- `bigquery` — `PRIMARY KEY` and `FOREIGN KEY` constraints are omitted (not supported)
- `snowflake` — integer types are mapped to `NUMBER(n,0)`, decimals to `NUMBER(18,4)`
- All other dialects — standard ANSI SQL types (`SMALLINT`, `INTEGER`, `BIGINT`, `DECIMAL(18,4)`, `VARCHAR(200)`)

See [STATISTICS.md](docs/system/STATISTICS.md) §Phase 7 for the reconstruction algorithm.

---

### `generate-data-from-data-shape`

[↑ Table of Contents](#table-of-contents)

Reads a `data-shape.yaml` fingerprint file and generates statistically equivalent synthetic data, writing one CSV file per table to an output directory. No database connection is required.

```bash
./atscale-utils generate-data-from-data-shape \
  --input-file "./data-shape.yaml" \
  --output-dir "./data"
```

With a scale factor and reproducible seed:

```bash
./atscale-utils generate-data-from-data-shape \
  --input-file    "./data-shape.yaml" \
  --output-dir    "./data" \
  --scale-factor  0.01 \
  --seed          42
```

| Parameter | Required | Default | Description |
|---|---|---|---|
| `--input-file` | No | `data-shape.yaml` | Path to the fingerprint YAML file |
| `--output-dir` | No | `data` | Directory where CSV files are written |
| `--scale-factor` | No | `1.0` | Scale row and member counts (e.g. `0.01` = 1% of real size) |
| `--seed` | No | — | Integer random seed for reproducible output |
| `--preserve-meta-data` | No | `false` | `true` / `false`. Use original table and column names from the fingerprint metadata block. Only has effect when the fingerprint was extracted with `--preserve-meta-data true` |

**Output:** One CSV per table — dimensions first, then facts. Column names match those produced by `generate-ddl-from-data-shape`.

See [STATISTICS.md](docs/system/STATISTICS.md) §Phase 8 for the generation algorithm.

---

### `generate-data-from-data-shape-to-connection`

[↑ Table of Contents](#table-of-contents)

End-to-end pipeline: reads a `data-shape.yaml` fingerprint, generates synthetic data in memory, and loads it directly into a live database. Combines `generate-data-from-data-shape` and `generate-ddl-from-data-shape` into a single step.

```bash
./atscale-utils generate-data-from-data-shape-to-connection \
  --connection-file "./connections.yaml" \
  --connection-name "snow_demo" \
  --input-file      "./data-shape.yaml" \
  --drop-if-exists  true \
  --create-tables   true \
  --dialect         snowflake
```

With scale factor and batch tuning:

```bash
./atscale-utils generate-data-from-data-shape-to-connection \
  --connection-file "./connections.yaml" \
  --connection-name "pg_sandbox" \
  --input-file      "./data-shape.yaml" \
  --scale-factor    0.1 \
  --seed            42 \
  --schema          PUBLIC \
  --batch-size      1000
```

| Parameter | Required | Default | Description |
|---|---|---|---|
| `--connection-file` | No | `connections.yaml` | Path to the connections YAML file |
| `--connection-name` | Yes | — | Name of the connection to use |
| `--input-file` | No | `data-shape.yaml` | Path to the fingerprint YAML file |
| `--scale-factor` | No | `1.0` | Scale row and member counts |
| `--seed` | No | — | Integer random seed for reproducible output |
| `--create-tables` | No | `false` | Emit `CREATE TABLE` before inserting |
| `--drop-if-exists` | No | `false` | `DROP TABLE IF EXISTS` before creating — implies `--create-tables` |
| `--dialect` | No | auto / `ansi` | SQL dialect for `CREATE TABLE` and `INSERT`: `ansi`, `postgresql`, `snowflake`, `mysql`, `bigquery`, `databricks`. When omitted, the dialect is read from the connection configuration (`sql.dialect`); falls back to `ansi` |
| `--batch-size` | No | `500` | Rows per `INSERT` statement |
| `--schema` | No | — | Schema prefix to qualify table names (e.g. `PUBLIC`; a dataset on BigQuery). On BigQuery, defaults to the connection's `sql.schema` (or `sql.dataset`) and is required if neither is set |
| `--preserve-meta-data` | No | `false` | `true` / `false`. Use original table and column names from the fingerprint metadata block. Only has effect when the fingerprint was extracted with `--preserve-meta-data true` |

**Operation order:** DROP facts → DROP dims → CREATE dims → CREATE facts → INSERT dims (parallel) → INSERT facts (parallel). Dimensions are inserted in parallel since they have no inter-table FK dependencies. Facts are inserted in parallel after all dimension inserts complete, ensuring FK constraints are respected throughout.

See [STATISTICS.md](docs/system/STATISTICS.md) §Phase 8 for the generation algorithm.

---

#### Visualization and Namespace Processing

### BI Tool Feature Comparison

| Feature | Tableau Desktop | Power BI Desktop | Excel | Jupyter | Sheets |
|---|---|---|---|---|---|
| Text Output | Yes | Yes | Yes | — | — |
| Bar Chart | Yes | Yes | — | — | — |
| &nbsp;&nbsp; Ticks as color | Yes | | — | — | — |
| &nbsp;&nbsp; Filter Nulls | Yes | | — | — | — |
| &nbsp;&nbsp; Sort Categories | Yes | | — | — | — |
| Line Chart | Yes | Yes | Yes | — | — |
| &nbsp;&nbsp; Ticks as color | Yes | | — | — | — |
| Text / KPI | Yes | Yes | Yes | — | — |
| &nbsp;&nbsp; Format Options | — | — | Yes | — | — |
| &nbsp;&nbsp; Number Format | — | — | Yes | — | — |
| OLAP Pivot Table | — | — | Yes | — | — |
| xAxisGranularity | — | — | Yes | — | — |
| Column Chart | — | Yes | — | — | — |

---

### `generate-namespace-from-model`

[↑ Table of Contents](#table-of-contents)

Reads a `model.yaml` file and automatically generates a namespace YAML by running the analysis-suggestions engine against the model's measures and dimensions. The output is ready to pass directly to `generate-tableau-from-namespace` or `generate-excel-from-namespace`.

Each suggestion becomes a worksheet:
- **trend** → `graphType: line` (measure over time, title suffixed with granularity e.g. "by Week")
- **comparison** → `graphType: line` with `colorField` (measure over time, broken down by a second dimension)
- **breakdown / distribution** → `graphType: bar`
- **ranking** → `graphType: bar` with `limit: 10` and `sortDirection: desc`

Up to six summary-statistic scorecards (`graphType: text`) are prepended automatically. All worksheets are arranged in a single auto-sized dashboard. Time-based line charts include an `xAxisGranularity` field (`"day"` for `DATE_DOUBLE` columns, `"week"` for `DATETIME` columns).

```bash
./atscale-utils generate-namespace-from-model \
  --model-file "./model.yaml" \
  --output-file "./namespace.yaml"
```

With optional overrides:

```bash
./atscale-utils generate-namespace-from-model \
  --model-file "./model.yaml" \
  --model-name "SalesModel" \
  --title "Sales Analytics" \
  --max-suggestions 20 \
  --min-score 0.6 \
  --output-file "./namespace.yaml"
```

| Parameter | Required | Default | Description |
|---|---|---|---|
| `--model-file` | Yes | | Path to the `model.yaml` file |
| `--model-name` | No | First model | Model name when `model.yaml` contains multiple models |
| `--title` | No | `<ModelName> Analysis` | Workbook title written into the namespace |
| `--max-suggestions` | No | `25` | Maximum number of analysis suggestions to generate |
| `--min-score` | No | `0.5` | Minimum relevance score `[0–1]` for a suggestion to be included |
| `--output-file` | No | stdout | Output path for the namespace YAML |

---

### `generate-tableau-from-namespace`

[↑ Table of Contents](#table-of-contents)

Generates a Tableau `.twb` workbook from a namespace YAML definition and a model YAML file.

```bash
./atscale-utils generate-tableau-from-namespace \
  --namespace-file "./resources/namespaces/telemetry/overview.yaml" \
  --model-file "./model.yaml" \
  --connection-file "./connections.yaml" \
  --connection-name "ats_connection" \
  --tableau-version 2025 \
  --target-file "./tableau.twb"
```

With an aliases file:

```bash
./atscale-utils generate-tableau-from-namespace \
  --namespace-file "./namespace.yaml" \
  --model-file "./model.yaml" \
  --connection-file "./connections.yaml" \
  --connection-name "ats_connection" \
  --aliases-file "./aliases.yaml" \
  --target-file "./tableau.twb"
```

| Parameter | Required | Default | Description |
|---|---|---|---|
| `--namespace-file` | No | `analysis/namespace.yaml` | Path to the namespace YAML |
| `--model-file` | No | `model.yaml` | Path to the model YAML |
| `--connection-file` | No | `connections.yaml` | Path to the connections file |
| `--connection-name` | No | `default` | Connection name in the file |
| `--aliases-file` | No | | Path to an optional aliases YAML (see [Aliases YAML](#aliases-yaml-aliasesyaml)) |
| `--tableau-version` | No | `2025` | Target Tableau version: `2025` or `2024` |
| `--target-file` | No | `tableau.twb` | Output path for the generated workbook |

See [Namespace YAML](#namespace-yaml-namespaceyaml) for the full namespace format reference.

---

### `generate-excel-from-namespace`

[↑ Table of Contents](#table-of-contents)

Generates an Excel workbook (`.xlsx`) from a namespace YAML and a model YAML. No external dependencies beyond the npm packages.

Each dashboard in the namespace produces one visible sheet containing:
- One **chart** per tile (`bar`, `line`, `pie`, or `area`) styled from the worksheet `graphType`
- **CUBE formula data sections** in far-right columns of the dashboard sheet — Excel evaluates these against AtScale via MDX/XMLA when the workbook is connected
- An **OLAP pivot table** on the hidden `_Connections` sheet — click **Data → Refresh All** in Excel to load live data
- **Number formatting** applied from the worksheet `format` field (`integer`, `decimal:N`, `percent:N`, `currency:N`)
- **Granularity-aware set expressions** for time axes when `xAxisGranularity` is set and the model hierarchy has a matching level

```bash
./atscale-utils generate-excel-from-namespace \
  --namespace-file "analysis/namespace.yaml" \
  --model-file     "model.yaml" \
  --connection-file "connections.yaml" \
  --connection-name "ats_connection" \
  --target-file    "analysis/workbook.xlsx"
```

With an aliases file:

```bash
./atscale-utils generate-excel-from-namespace \
  --namespace-file "analysis/namespace.yaml" \
  --model-file     "model.yaml" \
  --connection-file "connections.yaml" \
  --connection-name "ats_connection" \
  --aliases-file   "aliases.yaml" \
  --target-file    "analysis/workbook.xlsx"
```

| Parameter | Required | Default | Description |
|---|---|---|---|
| `--namespace-file` | No | `analysis/namespace.yaml` | Path to the namespace YAML |
| `--model-file` | No | `model.yaml` | Path to the model YAML |
| `--connection-file` | No | `connections.yaml` | Path to the connections file |
| `--connection-name` | No | `default` | Connection name in the file |
| `--aliases-file` | No | | Path to an optional aliases YAML (see [Aliases YAML](#aliases-yaml-aliasesyaml)) |
| `--target-file` | No | `analysis/workbook.xlsx` | Output path for the Excel workbook |

The MDX connection uses `Provider=MSOLAP.8` pointed at the AtScale XMLA endpoint (`<mdx.url>/xmla/<organization_id>`). Open the workbook in Excel and click **Data → Refresh All** to load live data.

---

### `generate-powerbi-from-namespace`

[↑ Table of Contents](#table-of-contents)

Generates a Power BI project folder (`.pbip`) from a namespace YAML and a model YAML. The output can be opened directly in Power BI Desktop.

One page is created per worksheet in the namespace. The `graphType` controls the visual type on each page:

| `graphType` | Visual | Notes |
|---|---|---|
| `bar` | `columnChart` | When `xAxis` is a measure column |
| `bar` | `barChart` | When `xAxis` is a dimension column |
| `line` | `lineChart` | |
| `text` | `cardVisual` | |

**Connection requirement:** The named connection must have an `mdx:` block, and the referenced user must have a `token` field (not `password`) — Power BI connects via the AtScale MDX URL with token authentication.

**Output layout:**

```
output/<target-folder>/
  <target-folder>.pbip
  <target-folder>.SemanticModel/
    definition.pbism
    modelReference.json
  <target-folder>.Report/
    definition.pbir
    definition/
      report.json
      version.json
      pages/
        <uuid>/
          page.json
          visuals/<uuid>/visual.json
```

```bash
./atscale-utils generate-powerbi-from-namespace \
  --namespace-file "analysis/namespace.yaml" \
  --model-file     "model.yaml" \
  --connection-file "connections.yaml" \
  --connection-name "ats_connection" \
  --target-folder  "powerbi"
```

| Parameter | Required | Default | Description |
|---|---|---|---|
| `--namespace-file` | No | `analysis/namespace.yaml` | Path to the namespace YAML |
| `--model-file` | No | `model.yaml` | Path to the model YAML |
| `--connection-file` | No | `connections.yaml` | Path to the connections file |
| `--connection-name` | No | `default` | Connection name in the file |
| `--aliases-file` | No | | Path to an optional aliases YAML (see [Aliases YAML](#aliases-yaml-aliasesyaml)) |
| `--target-folder` | No | `powerbi` | Folder name for the report (written under `output/`) |

The `connections.yaml` user entry for Power BI must include a `token` field:

```yaml
users:
  admin:
    username: admin
    token: "<AtScale API token>"

connections:
  ats_connection:
    mdx:
      url: http://template.atscale-se-demo.com
      user: admin
      organization_id: default
      catalog_name: Telemetry
```

---

### `generate-reports-from-sml`

[↑ Table of Contents](#table-of-contents)

From an SML model to starter reports in Excel, Power BI and Tableau, plus test queries, in one step, with every output checked offline. It runs `extract-model-from-sml`, `generate-namespace-from-model`, the three `generate-*-from-namespace` operations and `generate-queries-from-sml` with the same settings, then opens every file written:

- **Excel**: the workbook opens as a zip, every XML part is well-formed, and the connection stores no password.
- **Power BI**: the `.pbip` exists and every JSON file in the project parses.
- **Tableau**: the workbook is well-formed XML and every measure is typed as a number.

```bash
atscale-utils generate-reports-from-sml \
  --sml-dir ./sml \
  --output-dir ./output/reports
```

| Parameter | Required | Default | Description |
|---|---|---|---|
| `--sml-dir` | Yes | | SML folder |
| `--model-name` | No | first model | Model label or `unique_name` |
| `--output-dir` | No | `output/reports` | Folder for every output |
| `--tools` | No | `excel,powerbi,tableau` | Report tools to generate |
| `--connection-file` | No | placeholder | `connections.yaml` to embed; without it the reports point at `atscale.example.com` |
| `--connection-name` | No | `atscale` | Connection in the connections file |
| `--tableau-version` | No | `2025` | `2025` or `2024` |
| `--max-suggestions` | No | `25` | Most worksheets the namespace suggests |
| `--min-score` | No | `0.5` | Lowest score (0-1) of a suggested worksheet |

**Output:** `model.yaml`, `namespace.yaml`, `connections.yaml` (placeholder connection only), `excel/<model>.xlsx`, `powerbi/<model>/`, `tableau/<model>.twb`, `queries/xmla.json` and `queries/sql.json`, plus `REPORTS_CHECK.md` and `reports-check.json` with each step's result and each check. The operation fails if a step or a check fails; `REPORTS_CHECK.md` gives the reason and is written either way.

The placeholder connection lets the reports be reviewed and shared before the real host is known; replace the host before opening them live. A connections file given with `--connection-file` is not copied into the output folder and its passwords are left out of the reports (Excel asks for the password), but its server, user and token are written into them: keep that output under `output/`.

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

**Security:** the notebook contains that password in plain text. Treat the output as a secret and do not commit or share it.

```bash
./atscale-utils generate-notebook-from-connection \
  --connection-file "./connections.yaml" \
  --connection-name "my_atscale" \
  --target-file "atscale.ipynb"
```

| Parameter | Required | Default | Description |
|---|---|---|---|
| `--connection-name` | No | `default` | Connection whose `mdx:` block (`url`, `user`, and `organization_id` on Installer) is used |
| `--connection-file` | No | `connections.yaml` | Path to the connections file |
| `--target-file` | No | `notebook.ipynb` | Output path for the notebook. Its folder must already exist |

The shared template parameters (`--namespace-file`, `--model-file`, `--aliases-file`) are accepted but not used.

**Output:** a `.ipynb` notebook.

---

#### Testing / Query Processing

### `generate-queries-from-sml`

[↑ Table of Contents](#table-of-contents)

Reads an SML directory and generates two query JSON files — one XMLA (MDX) and one SQL — both compatible with `execute-atscale-query-harness`. Each file provides complete coverage of the model:

- **Metric totals** — one query per metric with no dimensional breakdown (verifies the measure computes without errors and returns a value)
- **Level breakdowns** — one query per hierarchy level across all dimensions, selecting all model metrics broken down by that level (verifies dimensional slicing at every granularity)

By default each level breakdown selects **every** metric. If one metric isn't defined over that level's dimension, AtScale rejects the whole query (*measures … are not defined over the product of these dimensions*) and no metric is tested on that level. Pass `--metrics-per-level-query each` to emit one breakdown per (level, metric) instead, so the failure pins down exactly which metric isn't conformed.

**XMLA query formats:**

Metric total:
```mdx
SELECT {[Measures].[m_metric_name]} ON COLUMNS
FROM [ModelName]
```

Level breakdown:
```mdx
SELECT {[Measures].[m1], [Measures].[m2], …} ON COLUMNS,
  NON EMPTY [Dim Name].[Hierarchy Name].[Level Name].MEMBERS ON ROWS
FROM [ModelName]
```

**SQL query formats:**

Metric total:
```sql
SELECT "m_metric_name"
FROM "ModelName"
```

Level breakdown:
```sql
SELECT "level_column", "m1", "m2", …
FROM "ModelName"
GROUP BY "level_column"
ORDER BY "level_column"
```

Names come from the SML `unique_name`s, which is how AtScale exposes objects: the dimension, hierarchy and level-attribute `unique_name`s go in the MDX brackets, and the level attribute's `unique_name` is its SQL column (never the dataset's physical `name_column`). Labels are used only in the query's display name (`Dim | Hierarchy | Level`).

Role-played dimensions are expanded once per role: a relationship with `role_play: "Order {0}"` yields `[Order Date Dimension].[Order CustomPP445].[Order customyear]` in MDX and `"Order customyear"` in SQL, matching how AtScale exposes the role.

```bash
# Generate queries from an SML directory
./atscale-utils generate-queries-from-sml \
  --sml-dir "./sml" \
  --xmla-output-file "./queries/model_xmla.json" \
  --sql-output-file "./queries/model_sql.json"

# Pass the output directly to the harness
./atscale-utils execute-atscale-query-harness \
  --connection-file "./connections.yaml" \
  --connection-name "my_model" \
  --query-file "./queries/model_xmla.json" \
  --protocol xmla \
  --output-dir "./run_results"
```

| Parameter | Required | Default | Description |
|---|---|---|---|
| `--sml-dir` | Yes | | Path to the SML directory (must contain `models/`, `metrics/`, `dimensions/` sub-directories) |
| `--model-name` | No | First model found | Model `label` or `unique_name` to use |
| `--cube-name` | No | Model label | Override the cube name used in MDX `FROM` and SQL `FROM` clauses |
| `--metrics-per-level-query` | No | `all` | `all`: one level-breakdown query per level selecting every metric. `each`: one query per (level, metric), named `Dim \| Hierarchy \| Level \| Metric`, so a metric not defined over a dimension (another fact / measure group) fails only its own query instead of every breakdown on that level |
| `--xmla-output-file` | Yes | | Path to write the XMLA (MDX) query JSON |
| `--sql-output-file` | Yes | | Path to write the SQL query JSON |

---

### `generate-queries-from-model`

[↑ Table of Contents](#table-of-contents)

Reads a `model.yaml` file (output of `extract-model-from-atscale` or `extract-model-from-sml`) and generates the same XMLA and SQL query JSON files as `generate-queries-from-sml`. Use this operation when a model.yaml is already available instead of a raw SML directory.

Coverage is identical: one grand-total query per metric and one per-level breakdown query per hierarchy level across all dimensions.

MDX resolves levels by name, not caption, so the level breakdowns put each level's `query_name` (`MDSCHEMA_LEVELS.LEVEL_NAME`) in the `[Dim].[Hierarchy].[Level]` brackets. The `caption` is used only in the query's display name (`Dim | Hierarchy | Caption`).

```bash
# Generate queries from a model.yaml
./atscale-utils generate-queries-from-model \
  --model-file "./model.yaml" \
  --xmla-output-file "./queries/model_xmla.json" \
  --sql-output-file "./queries/model_sql.json"

# Multiple models in one file — select by name
./atscale-utils generate-queries-from-model \
  --model-file "./model.yaml" \
  --model-name "Telemetry" \
  --xmla-output-file "./queries/telemetry_xmla.json" \
  --sql-output-file "./queries/telemetry_sql.json"
```

| Parameter | Required | Default | Description |
|---|---|---|---|
| `--model-file` | Yes | | Path to the `model.yaml` file |
| `--model-name` | No | First model found | Top-level model key to use when the file contains multiple models |
| `--cube-name` | No | Model name | Override the cube name used in MDX `FROM` and SQL `FROM` clauses |
| `--metrics-per-level-query` | No | `all` | `all`: one level-breakdown query per level selecting every metric. `each`: one query per (level, metric), named `Dim \| Hierarchy \| Level \| Metric`, so a metric not defined over a dimension (another fact / measure group) fails only its own query instead of every breakdown on that level |
| `--xmla-output-file` | Yes | | Path to write the XMLA (MDX) query JSON |
| `--sql-output-file` | Yes | | Path to write the SQL query JSON |

---

### `extract-query-stats-from-atscale`

[↑ Table of Contents](#table-of-contents)

Paginates through the AtScale query history REST API and writes a CSV occurrence matrix showing how many user queries involved each (dimension attribute × measure) pair. Mirrors the `query_histogram_updated.ipynb` notebook analysis.

```bash
./atscale-utils extract-query-stats-from-atscale \
  --connection-file "./connections.yaml" \
  --connection-name "ats_connection" \
  --model "MyModel" \
  --output-dir "./query-stats" \
  --window-days 30
```

With a monthly breakdown:

```bash
./atscale-utils extract-query-stats-from-atscale \
  --connection-file "./connections.yaml" \
  --connection-name "ats_connection" \
  --model "MyModel" \
  --output-dir "./query-stats" \
  --monthly true \
  --monthly-year 2025
```

| Parameter | Required | Default | Description |
|---|---|---|---|
| `--connection-file` | Yes | | Path to connections file |
| `--connection-name` | Yes | | Connection name in the file |
| `--model` | Yes | | AtScale model (cube) name to analyse |
| `--catalog` | No | `mdx.catalog_name` | AtScale catalog (project) name containing the model. Defaults to `mdx.catalog_name`; required when the connection has no `mdx:` block (e.g. a container connection with only an `atscale:` entry). |
| `--output-dir` | No | `.` | Directory to write the output CSV files |
| `--window-days` | No | `30` | Days to look back when no explicit date range is given |
| `--start-date` | No | | Explicit window start (ISO-8601, e.g. `2025-01-01T00:00:00Z`). Overrides `--window-days`. |
| `--end-date` | No | now | Explicit window end (ISO-8601). Only used when `--start-date` is set. |
| `--monthly` | No | `false` | When `true`, also writes `{catalog}_{model}_monthly_occurrences.csv`. Months are UTC calendar months (Jan 1 00:00:00Z up to Feb 1 00:00:00Z, and so on), whatever the machine's time zone, and each query is counted in the month it was **received** — including one that finishes after midnight. |
| `--monthly-year` | No | current year | Calendar year for the monthly breakdown |
| `--limit` | No | `100` | Page size for the query history API. The engine serves at most 101 rows per page, so values above 100 are clamped to 100; every page is still fetched. |
| `--query-source` | No | `user` | Which queries to read: `user` (queries sent by clients), `system` (engine-issued — aggregate builds, canaries, …) or `all` |
| `--num-queries` | No | `10` | Max sample query IDs retained per (attribute, measure) pair via reservoir sampling |

**Outputs:**
- `{output-dir}/{catalog}_{model}_queries.csv` — one row per query: `query_id`, `received`, `duration_ms`, `user_id`, `cube_name`, `class`, `aggregate_count`, `subquery_count`. `class` is how the query was answered, first match wins: **cache** (a subquery was served from the engine's local result cache, or the query sent no subquery), **agg** (the engine used an aggregate), **raw** (the warehouse answered without an aggregate). The log prints the totals per class.
- `{output-dir}/{catalog}_{model}_occurrences.csv` — occurrence count for every (attribute, measure) pair in the model
- `{output-dir}/{catalog}_{model}_monthly_occurrences.csv` — month-by-month counts (only when `--monthly true`)

**Connection entry.** Container hosts can use the standard `atscale:` entry — no `mdx:` block or `organization_id` needed — with the catalog passed as `--catalog`:

```yaml
connections:
  dev:
    atscale:
      url: https://atscale.example.com
      username: admin
      password: "<password>"
      insecure: true   # optional — skip TLS certificate verification
```

An `mdx:` block (`url`, `catalog_name`, `user`, plus `organization_id`) still works for both modes. `organization_id` is required only for installer connections (`installer: true`). Authentication is Keycloak (password grant) on container hosts and HTTP Basic against the installer auth endpoint otherwise.

---

### `extract-queries-from-atscale`

[↑ Table of Contents](#table-of-contents)

Connects to the AtScale internal Postgres backend and extracts deduplicated query history for one or more models. Outputs one JSON file per (model, protocol) pair that can be consumed directly by `execute-atscale-query-harness`.

Supports two config formats:
- **`connections.yaml`** — the standard connections file used by this project (pass `--connection-name` to select the entry)
- **`systems.properties`** — legacy properties file; connection details and model list are read automatically

```bash
# Using a connections.yaml file
./atscale-utils extract-queries-from-atscale \
  --connection-file "./connections.yaml" \
  --connection-name "ats_postgres" \
  --models "SalesModel,InventoryModel" \
  --days 60 \
  --protocol all \
  --output-dir "./queries"

# Using a systems.properties file
./atscale-utils extract-queries-from-atscale \
  --connection-file "./systems.properties" \
  --models "SalesModel"
```

| Parameter | Required | Default | Description |
|---|---|---|---|
| `--connection-file` | Yes | | Path to `connections.yaml` or a `systems.properties` file |
| `--connection-name` | No | `default` | Connection name within `connections.yaml` (ignored for `.properties` files) |
| `--models` | No* | | Comma-separated model/cube names to extract. Required for YAML mode; overrides `atscale.models` for `.properties` mode |
| `--days` | No | `60` | Look-back window in days |
| `--output-dir` | No | `queries` | Directory to write the output JSON files |
| `--protocol` | No | `all` | Query protocol to extract: `sql`, `xmla`, or `all` |
| `--min-executions` | No | `1` | Exclude queries seen fewer than N times in the window |
| `--db-schema` | No | `engine` | Postgres schema prefix for the AtScale backend tables (e.g. `engine` or `atscale.engine`) |

\* Required when using a `connections.yaml` file.

**Outputs:** One JSON file per (model, protocol) pair written to `--output-dir`:
- `{model}_sql_queries.json` — container SQL queries (`pgsql` language)
- `{model}_sql_installer_queries.json` — installer SQL queries (`sql`/Hive language)
- `{model}_xmla_queries.json` — XMLA/MDX queries (`analysis` language)

Each file is a JSON array of query records, one per distinct query text, with fields: `queryName`, `queryLanguage`, `originalText`, `originalTextHash` (SHA-256), `outboundText`, `cubeName`, `projectId`, `aggregateUsed`, `numTimes`, `elapsedTimeInSeconds`, `avgResultSetSize`, `atscaleQueryId`, plus how the executions were answered: `cacheExecutions`, `aggExecutions`, `rawExecutions`, `usedLocalCache`, `usedAggregateCache` and `avgSubqueryCount`.

- **`numTimes`** counts executions — each query once, however many outbound subqueries it sent. `elapsedTimeInSeconds` and `avgResultSetSize` are averaged over executions.
- **Cache-served queries are included.** A query answered without sending any subquery has `outboundText: null` and `avgSubqueryCount: 0`. XMLA `REFRESH CUBE` commands, which also send no subquery, are excluded — replaying one would refresh the cube.
- **`aggregateUsed`** is `true` when the engine recorded an aggregate for any execution (`query_aggregate_usage`).
- **Answered-by breakdown** — each execution is classified, first match wins: **cache** (a subquery was served from the engine's local result cache, or no subquery was sent), **agg** (an aggregate was used), **raw** (the warehouse answered without an aggregate). `cacheExecutions + aggExecutions + rawExecutions = numTimes`.

The `connections.yaml` entry must have a `sql:` block with `dialect: postgres` pointing at the AtScale Postgres backend (typically port `25432`, database `atscale`).

---

### `execute-atscale-query-harness`

[↑ Table of Contents](#table-of-contents)

Replays extracted queries against a live AtScale instance, measuring response time and row count for each query. Supports SQL and XMLA/MDX protocols, concurrent workers, throttling, and both one-pass and timed-duration run modes. Output is a CSV suitable for performance analysis.

Supports three input modes:
- **`--query-file`** — JSON file produced by `extract-queries-from-atscale`
- **`--ingest-file`** — ingest CSV (`sampler_name,sql_text` or `sampler_name,atscale_query_id,sql_text`)
- **`--task-file`** — executor task YAML/JSON (runs all tasks sequentially, inferring protocol from `simulationClass`)

Supports two connection config formats: `connections.yaml` or `systems.properties`.

**XMLA authentication (`connections.yaml`, container hosts — `installer: false`)** — two options:

- **XMLA token in the URL** — set `mdx.url` to `https://<host>/engine/xmla/<xmla-token>`. The URL authenticates on its own; no user credentials are needed.
- **User password** — set `mdx.url` to the host (or `https://<host>/engine/xmla`) and `mdx.user` to a `users:` entry with `username` / `password`. The harness obtains a Keycloak token (password grant, same as `extract-model-from-atscale`) and sends it as a Bearer token.

For SQL on a container host's port 15432, set `sql.ssl: true` — the server requires TLS.

```bash
# Direct mode — XMLA queries from a JSON file
./atscale-utils execute-atscale-query-harness \
  --connection-file "./connections.yaml" \
  --connection-name "ats_connection" \
  --query-file "./queries/SalesModel_xmla_queries.json" \
  --protocol xmla \
  --concurrent-users 5 \
  --output-dir "./run_results"

# Direct mode — SQL queries from an ingest CSV
./atscale-utils execute-atscale-query-harness \
  --connection-file "./connections.yaml" \
  --connection-name "ats_connection" \
  --ingest-file "./ingest/sales_queries.csv" \
  --protocol sql \
  --concurrent-users 3 \
  --throttle-ms 100

# Timed duration run (loop queries for 10 minutes with 5 concurrent users)
./atscale-utils execute-atscale-query-harness \
  --connection-file "./connections.yaml" \
  --connection-name "ats_connection" \
  --query-file "./queries/SalesModel_xmla_queries.json" \
  --protocol xmla \
  --concurrent-users 5 \
  --duration-minutes 10

# Task-file mode — run all executor tasks from a YAML file
./atscale-utils execute-atscale-query-harness \
  --connection-file "./systems.properties" \
  --connection-name "SalesModel" \
  --task-file "./executor_tasks/tasks.yaml"
```

| Parameter | Required | Default | Description |
|---|---|---|---|
| `--connection-file` | Yes | | Path to `connections.yaml` or a `systems.properties` file |
| `--connection-name` | Yes | | Connection name (YAML mode) or model name (`.properties` mode) |
| `--query-file` | No | | JSON file from `extract-queries-from-atscale` |
| `--ingest-file` | No | | Ingest CSV (`sampler_name,sql_text` or `sampler_name,atscale_query_id,sql_text`) |
| `--task-file` | No | | Executor task YAML or JSON file |
| `--protocol` | No | `xmla` | Query protocol: `xmla` or `sql` (ignored in task-file mode) |
| `--concurrent-users` | No | `1` | Number of parallel workers (ignored in task-file mode) |
| `--throttle-ms` | No | `5` | Minimum milliseconds between query dispatches per worker |
| `--run-id` | No | | Label embedded in every output row; auto-generated if omitted |
| `--output-dir` | No | `run_results` | Directory to write the output CSV file |
| `--redact` | No | `false` | When `true`, omits `original_text` from log output |
| `--duration-minutes` | No | `0` | Run for this many minutes cycling the query list (0 = one pass) |
| `--annotate-queries` | No | `true` | When `true`, prepends a `/* {run_query_uuid, original_text_hash} */` comment to each executed query so AtScale's query log carries correlation fields. Set to `false` to send queries unmodified. |

**Output CSV columns:** `run_id`, `task_name`, `model`, `query_name`, `run_query_uuid`, `original_atscale_query_id`, `protocol`, `status`, `duration_ms`, `row_count`, `checksum`, `error`, `timestamp`, `original_text_hash`

- **`run_query_uuid`** — UUID generated per individual query execution; correlates this CSV row with the comment injected into the executed query (when `--annotate-queries true`)
- **`original_atscale_query_id`** — the query ID recorded in AtScale's query log when the query was originally captured
- **`row_count`** — number of rows returned (SQL) or number of `<Value>` elements within `<CellData>` in the XMLA response (MDX). For XMLA this is a **cell** count (rows × measures), not a row count: a 1124-row breakdown selecting 3 metrics reads `3372` for XMLA and `1124` for SQL. `0` when no data is returned or on error.
- **`checksum`** — SHA1 hex digest of the result data. For SQL, computed over all rows serialised deterministically (columns sorted alphabetically, values tab-separated, rows newline-separated). For XMLA, computed over the result itself — the `<Axes>` (tuples) and `<CellData>` sections — so per-request and per-response metadata (the SOAP `<Header>` session ID and the `LastDataUpdate` / `LastSchemaUpdate` timestamps in `OlapInfo`) does not affect it, and the same result gives the same checksum across runs and hosts. Empty when `row_count = 0` or when the query fails.
- **`status`** for XMLA is `FAILED` on a non-200 HTTP status **or** when the response carries a SOAP `<Fault>` (even with HTTP 200); the fault's `faultstring` goes in `error`.

**Output filename:**
- Task-file mode: derived from `runLogFileName` in the task definition (`.log` → `.csv`)
- Direct mode: `{run-id}_{connection-name}.csv`

**Injection step compatibility (task-file mode):**

| Step type | Behaviour |
|---|---|
| `AtOnceUsers`, `RampUsers`, `ConstantUsersPerSec`, `RampUsersPerSec` | One-pass — runs each query once with the specified concurrency |
| `ConstantConcurrentUsers`, `RampConcurrentUsers` | Timed loop — cycles the query list for `durationMinutes` |

---

### `execute-query-on-connection`

[↑ Table of Contents](#table-of-contents)

Executes one or more queries from a query file against a live connection and writes the results to output file(s). Intended for ad-hoc inspection and debugging without the overhead of a full harness run.

`--query-name` supports shell-style wildcards:
- `*` — matches any sequence of characters
- `?` — matches exactly one character

When the pattern matches a single query, results are written to `--output-file` directly. When it matches multiple queries, each result is written to a separate file derived from `--output-file`: `{dir}/{query_name}{ext}`.

Accepts the same query file formats as `execute-atscale-query-harness`:
- **JSON** — array of `QueryRecord` objects produced by `extract-queries-from-atscale`
- **CSV** — Gatling ingest format (`sampler_name,sql_text` or `sampler_name,atscale_query_id,sql_text`)

Output format depends on protocol:
- **SQL** — CSV with column headers and data rows
- **XMLA** — raw SOAP XML response body

```bash
# Execute one query by exact name
./atscale-utils execute-query-on-connection \
  --connection-file "./connections.yaml" \
  --connection-name "ats_connection" \
  --query-file "./queries/SalesModel_xmla_queries.json" \
  --protocol xmla \
  --query-name "Total Revenue by Region" \
  --output-file "./output/revenue_by_region.xml"

# Execute all queries whose names start with "sales_" — writes one CSV per query
# to ./output/sales_<query_name>.csv
./atscale-utils execute-query-on-connection \
  --connection-file "./connections.yaml" \
  --connection-name "ats_connection" \
  --query-file "./ingest/sales_queries.csv" \
  --protocol sql \
  --query-name "sales_*" \
  --output-file "./output/placeholder.csv"

# Execute all queries in the file
./atscale-utils execute-query-on-connection \
  --connection-file "./connections.yaml" \
  --connection-name "ats_connection" \
  --query-file "./queries/SalesModel_xmla_queries.json" \
  --protocol xmla \
  --query-name "*" \
  --output-file "./output/placeholder.xml"
```

| Parameter | Required | Default | Description |
|---|---|---|---|
| `--connection-file` | Yes | | Path to `connections.yaml` or a `systems.properties` file |
| `--connection-name` | Yes | | Connection name (YAML mode) or model name (`.properties` mode) |
| `--query-file` | Yes | | JSON file from `extract-queries-from-atscale` or a Gatling ingest CSV |
| `--protocol` | No | `xmla` | Query protocol: `xmla` or `sql` |
| `--query-name` | Yes | | Name or wildcard pattern (`*`, `?`) to select queries from the file |
| `--output-file` | Yes | | Output path for a single match; used as a dir+extension template for multiple matches |

---

### `generate-enhanced-query-results`

[↑ Table of Contents](#table-of-contents)

Enriches a run-results CSV from `execute-atscale-query-harness` with the AtScale `query_id`, outbound SQL, and optionally the execution plan from the target data source. The correlation relies on the annotation comment that `execute-atscale-query-harness` prepends to every query:

```
/* {"run_id":"<run_id>","run_query_uuid":"<uuid>","original_text_hash":"<sha256>"} */
```

The operation connects to the AtScale internal Postgres backend, searches the `queries`, `subqueries`, `queries_planned`, and `query_results` tables for rows whose `query_text` starts with that comment, extracts the `run_query_uuid`, and joins enriched data back to the CSV. When `--target-connection-name` is provided the operation also connects to the target database and runs `EXPLAIN` on each outbound query. Identical outbound queries are cached so each unique SQL is explained only once.

**Requirements:** `--annotate-queries` must have been `true` (the default) when the harness run was executed.

```bash
./atscale-utils generate-enhanced-query-results \
  --results-file "./run_results/2026-04-21-ABC123_ats_connection.csv" \
  --connection-file "./connections.yaml" \
  --connection-name "ats_connection"

# Custom output path and wider look-back window
./atscale-utils generate-enhanced-query-results \
  --results-file "./run_results/2026-04-21-ABC123_ats_connection.csv" \
  --connection-file "./connections.yaml" \
  --connection-name "ats_connection" \
  --output-file "./run_results/enhanced.csv" \
  --days 14
```

| Parameter | Required | Default | Description |
|---|---|---|---|
| `--results-file` | Yes | | Path to the CSV from `execute-atscale-query-harness` |
| `--connection-file` | Yes | | Path to `connections.yaml` |
| `--connection-name` | Yes | | Connection name; uses `metadata:` block if present, otherwise `sql:` block |
| `--output-file` | No | `{stem}_enhanced.csv` | Output file path |
| `--db-schema` | No | auto | Postgres schema for AtScale backend tables (`atscale` or `engine`) |
| `--days` | No | `7` | Look-back window when searching the AtScale query log |
| `--target-connection-name` | No | | Connection name for the target data source. When provided, fetches an execution plan for each outbound query via `EXPLAIN` and stores it in `execution_plan`. Supports `snowflake`, `postgres`, `redshift`, `databricks`, and `bigquery` (dry run — see below). |

**Output:** The input CSV with the following columns appended on the right. Rows with no AtScale match have empty values.

| Column | Populated | Description |
|---|---|---|
| `run_atscale_query_id` | Always | AtScale's internal `query_id` for the inbound query |
| `run_inbound_query_id` | Always | AtScale's `query_id` for the inbound annotated query (same source as `run_atscale_query_id`) |
| `run_outbound_text` | Always | SQL AtScale sent to the underlying data source (multiple subqueries joined by `\n---\n`) |
| `run_outbound_execution_plan` | When `--target-connection-name` is set | Dialect-specific EXPLAIN output: JSON for Snowflake (`SYSTEM$EXPLAIN_PLAN_JSON`) and PostgreSQL (`EXPLAIN (FORMAT JSON)`), text for Redshift and Databricks (`EXPLAIN FORMATTED`). BigQuery has no `EXPLAIN`, so its column holds the JSON job statistics from a dry run (bytes that would be processed, referenced tables, result schema); the query is validated but not executed or billed |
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

Compares two run logs from `execute-atscale-query-harness`, or two enhanced CSVs from `generate-enhanced-query-results`, on a query-by-query basis. Queries are matched by a configurable join key.

When the same join-key value appears multiple times in a file (e.g. the same query was run several times), rows are sorted by timestamp and paired positionally. Extra occurrences that cannot be paired are reported as unmatched in the summary.

**Output files:**

- **`--summary-file`** — plain-text report containing:
  - Input file metadata (paths, types, row counts, run IDs, unique join-key counts)
  - Match statistics
  - Queries only present in file A
  - Queries only present in file B
  - Row-count and duration mismatch counts (with a reference to `--outliers-file`)
  - Queries with mismatched status or error messages

- **`--comparison-file`** — CSV with one row per matched pair:
  - `join_key_value`, `query_name`, `occurrence`
  - Flag columns: `row_count_mismatch`, `duration_outside_variance`, `error_mismatch`
  - Per-side columns: `a_status`, `b_status`, `a_duration_ms`, `b_duration_ms`, `a_row_count`, `b_row_count`, `a_checksum`, `b_checksum`, `a_error`, `b_error`, `a_timestamp`, `b_timestamp`
  - Delta columns: `duration_delta_ms`, `duration_delta_pct`
  - Enhanced timing columns (when present in either input): `a_run_duration_ms`, `b_run_duration_ms`, `a_run_inbound_ms`, `b_run_inbound_ms`, `a_run_query_planning_ms`, `b_run_query_planning_ms`, `a_run_outbound_ms`, `b_run_outbound_ms`, `a_run_wait_ms`, `b_run_wait_ms`, `a_run_execute`, `b_run_execute`, `a_run_fetch_ms`, `b_run_fetch_ms`

- **`--outliers-file`** — filtered subset of `--comparison-file` containing only the pairs flagged for a row-count mismatch or a duration outside the variance threshold. Same CSV schema as `--comparison-file`.

```bash
# Compare two run logs using the default join key (original_text_hash)
./atscale-utils execute-run-analysis \
  --file-a "./run_results/2026-04-21-ABC123_model.csv" \
  --file-b "./run_results/2026-04-22-DEF456_model.csv" \
  --summary-file "./analysis/summary.txt" \
  --comparison-file "./analysis/comparison.csv" \
  --outliers-file "./analysis/outliers.csv"

# Compare enhanced outputs with a 10% duration variance threshold
./atscale-utils execute-run-analysis \
  --file-a "./run_results/2026-04-21_enhanced.csv" \
  --file-b "./run_results/2026-04-22_enhanced.csv" \
  --duration-variance-pct 10 \
  --summary-file "./analysis/summary.txt" \
  --comparison-file "./analysis/comparison.csv" \
  --outliers-file "./analysis/outliers.csv"

# Join by original_atscale_query_id instead of text hash
./atscale-utils execute-run-analysis \
  --file-a "./run_results/run_a.csv" \
  --file-b "./run_results/run_b.csv" \
  --join-key original_atscale_query_id \
  --summary-file "./analysis/summary.txt" \
  --comparison-file "./analysis/comparison.csv" \
  --outliers-file "./analysis/outliers.csv"
```

| Parameter | Required | Default | Description |
|---|---|---|---|
| `--file-a` | Yes | | First run log or enhanced output CSV |
| `--file-b` | Yes | | Second run log or enhanced output CSV |
| `--join-key` | No | `original_text_hash` | Column to join on: `original_text_hash` or `original_atscale_query_id` |
| `--duration-variance-pct` | No | `20` | Flag pairs where `|(b−a)/a| × 100` exceeds this percentage |
| `--summary-file` | Yes | | Path to write the plain-text summary report |
| `--comparison-file` | Yes | | Path to write the row-by-row comparison CSV |
| `--outliers-file` | Yes | | Path to write the filtered outliers CSV (row-count and duration mismatches only) |

---

#### AtScale Config

### `generate-atscale-install-yaml`

[↑ Table of Contents](#table-of-contents)

Generates a Helm `values.yaml` for deploying AtScale on Kubernetes. Accepts a hostname for the ingress domain and optionally a pre-existing TLS certificate. If no certificate is supplied, a self-signed RSA-2048 / SHA-256 certificate is generated automatically for the provided hostname (valid 365 days).

The `tlsCrt` and `tlsKey` fields in the output are base64-encoded PEM strings — the PEM content is base64-encoded a second time, as required by the AtScale Helm chart.

```bash
# Generate with a self-signed certificate (auto-generated)
./atscale-utils generate-atscale-install-yaml \
  --hostname "atscale.example.com"

# With a license key and existing certificate
./atscale-utils generate-atscale-install-yaml \
  --hostname     "atscale.example.com" \
  --license-key  "XXXX-XXXX-XXXX-XXXX" \
  --cert-file    "./tls.crt" \
  --key-file     "./tls.key" \
  --output-file  "./helm/values.yaml"
```

| Parameter | Required | Default | Description |
|---|---|---|---|
| `--hostname` | Yes | | FQDN or IP used as the ingress domain and certificate CN/SAN |
| `--license-key` | No | | AtScale license key; written to `atscale-entitlement.entitlement.licenseKey`. If omitted the key can be uploaded via the UI after install |
| `--cert-file` | No | | Path to an existing PEM certificate file |
| `--key-file` | No | | Path to an existing PEM private key file (required when `--cert-file` is set) |
| `--enable-mcp` | No | `false` | Enable the AtScale MCP server sub-chart (`atscale-mcp.enabled`). Accepts `true`/`false`, `yes`/`no`, `1`/`0`, `on`/`off`. |
| `--minimal` | No | `false` | Append values that reduce hardware footprint: disables telemetry, removes the Redis replica, and shrinks default PVC sizes (`db` 20 Gi, Redis master 8 Gi, telemetry 10 Gi). Verified against chart 2026.5.0. |
| `--external-postgres` | No | `false` | Wire AtScale to an externally-managed PostgreSQL instance instead of the bundled `db` sub-chart: disables the in-cluster database (`global.atscale.db.enabled=false`, `db.enabled=false`) and sets each service's `externalDatabase` block to read from Kubernetes secrets. Credentials (host/port/user/password) are **not** taken as inputs — stubbed secret manifests are emitted as a header comment for the operator to fill in and `kubectl apply`. Keycloak is pinned to a dedicated `keycloak` Postgres schema (`KC_DB_SCHEMA`) rather than `public`; the operator must create that schema before install (a `CREATE SCHEMA` statement is included in the emitted header comment). Verified against chart 2026.5.0. |
| `--gatekeeper-compliant` | No | `false` | Emit values that satisfy common OPA Gatekeeper constraints: `image.pullPolicy=Always` and `serviceAccount.create=true` per subchart, plus resource requests/limits via `global.resourcesPreset` (`poc` when combined with `--minimal`, otherwise `prod`). A header comment lists the residual constraints that cannot be met via `values.yaml` and need a namespace exemption. Verified against chart 2026.5.0. |
| `--output-file` | No | `values.yaml` | Output path for the generated `values.yaml` |

**Output:** A `values.yaml` ready to pass to `helm install atscale ... --values values.yaml`.

---

### `atscale-list-data-sources`

[↑ Table of Contents](#table-of-contents)

Lists the data warehouses (data sources) registered in an AtScale instance and writes the result as JSON to stdout.

```bash
./atscale-utils atscale-list-data-sources \
  --connection-file "./connections.yaml" \
  --atscale-connection-name "my_atscale"
```

| Parameter | Required | Default | Description |
|---|---|---|---|
| `--atscale-connection-name` | Yes | | Name of the AtScale connection entry in the connections file |
| `--connection-file` | No | `connections.yaml` | Path to the connections file |
| `--insecure` | No | `true` | Skip TLS certificate verification. Overrides the `insecure` field in the connections file. |

**Output:** Pretty-printed JSON array to stdout. Each entry contains `id`, `name`, `connectionId`, and a `connections` array of `{id, name}` sub-connection objects.

The connections file must have an `atscale:` block in the named entry. See [AtScale REST `atscale` fields](#atscale-rest-atscale-fields) for the connection format.

---

### `atscale-create-data-source`

[↑ Table of Contents](#table-of-contents)

Registers a data warehouse (data source) in an AtScale instance. Reads the connection details from a named `sql:` entry in the connections file and posts them to the appropriate AtScale API endpoint based on the dialect (`snowflake`, `databricks`, or `bigquery`).

```bash
./atscale-utils atscale-create-data-source \
  --connection-file "./connections.yaml" \
  --atscale-connection-name "my_atscale" \
  --new-connection-name "snow_prod" \
  --aggregate-schema "ATSCALE_AGGS"
```

With all options:

```bash
./atscale-utils atscale-create-data-source \
  --connection-file "./connections.yaml" \
  --atscale-connection-name "my_atscale" \
  --new-connection-name "snow_prod" \
  --aggregate-schema "ATSCALE_AGGS" \
  --name "Production Snowflake" \
  --connection-id "snow_prod" \
  --access-users "admin,atscale-user"
```

| Parameter | Required | Default | Description |
|---|---|---|---|
| `--atscale-connection-name` | Yes | | Name of the AtScale connection entry (must have an `atscale:` block) |
| `--new-connection-name` | Yes | | Name of the SQL connection entry to register (must have a `sql:` block) |
| `--aggregate-schema` | Yes | | Schema (or BigQuery dataset) for aggregate table storage |
| `--connection-file` | No | `connections.yaml` | Path to the connections file |
| `--name` | No | `--new-connection-name` | Display name for the data warehouse in AtScale (max 128 chars) |
| `--connection-id` | No | `--new-connection-name` | Logical connection ID embedded in SML files |
| `--access-users` | No | `""` (everyone group) | Comma-separated AtScale usernames to grant access. Empty string grants access to the built-in `everyone` group. |
| `--aggregate-project-id` | No | `sql.project` | BigQuery only: GCP project ID for aggregate storage |
| `--insecure` | No | `true` | Skip TLS certificate verification. Overrides the `insecure` field in the connections file. |

**Output:** JSON response from AtScale (`{id, created}`) written to stdout.

The SQL connection's `sql.dialect` controls which API endpoint is called:

| Dialect | Endpoint |
|---|---|
| `snowflake` | `POST /wapi/p/data-warehouses/snowflake` |
| `databricks` | `POST /wapi/p/data-warehouses/databricks` |
| `bigquery` | `POST /wapi/p/data-warehouses/google-big-query` |
| `postgresql` | `POST /wapi/p/data-warehouses/postgresql` |

---

### `atscale-list-repos`

[↑ Table of Contents](#table-of-contents)

Lists the git repositories registered in an AtScale instance.

```bash
./atscale-utils atscale-list-repos \
  --connection-file "./connections.yaml" \
  --atscale-connection-name "my_atscale"
```

| Parameter | Required | Default | Description |
|---|---|---|---|
| `--atscale-connection-name` | Yes | | Name of the AtScale connection entry in the connections file |
| `--connection-file` | No | `connections.yaml` | Path to the connections file |
| `--insecure` | No | `true` | Skip TLS certificate verification. Overrides the `insecure` field in the connections file. |

**Output:** Pretty-printed JSON array to stdout. Each entry contains `id`, `name`, `url`, and optional `visibleBranchesPattern` and `defaultBranch`.

---

### `atscale-create-repo`

[↑ Table of Contents](#table-of-contents)

Registers a git repository in an AtScale instance.

```bash
./atscale-utils atscale-create-repo \
  --connection-file "./connections.yaml" \
  --atscale-connection-name "my_atscale" \
  --name "my-sml-repo" \
  --url "https://github.com/myorg/sml.git" \
  --default-branch "main"
```

| Parameter | Required | Default | Description |
|---|---|---|---|
| `--atscale-connection-name` | Yes | | Name of the AtScale connection entry (must have an `atscale:` block) |
| `--name` | Yes | | Human-readable name for the repository |
| `--url` | Yes | | Git remote URL (HTTPS or SSH) |
| `--connection-file` | No | `connections.yaml` | Path to the connections file |
| `--type` | No | `catalog` | Repository type: `catalog` or `global_settings` |
| `--visible-branches-pattern` | No | | Glob pattern controlling which branches are visible in the UI |
| `--default-branch` | No | | Default branch name (e.g. `main`) |
| `--insecure` | No | `true` | Skip TLS certificate verification. Overrides the `insecure` field in the connections file. |

**Output:** JSON response from AtScale containing the created repository `{id, name, url, type}`.

---

### `atscale-list-deployments`

[↑ Table of Contents](#table-of-contents)

Lists the deployed catalogs (semantic models) in an AtScale instance.

```bash
./atscale-utils atscale-list-deployments \
  --connection-file "./connections.yaml" \
  --atscale-connection-name "my_atscale"
```

| Parameter | Required | Default | Description |
|---|---|---|---|
| `--atscale-connection-name` | Yes | | Name of the AtScale connection entry in the connections file |
| `--connection-file` | No | `connections.yaml` | Path to the connections file |
| `--insecure` | No | `true` | Skip TLS certificate verification. Overrides the `insecure` field in the connections file. |

**Output:** Pretty-printed JSON array to stdout. Each entry contains `id`, `name`, `caption`, `publishedAt`, `publishedBy`, and a `models` array.

---

### `atscale-deploy-catalog`

[↑ Table of Contents](#table-of-contents)

Reads local SML files, uploads them to an AtScale git-backed repository, and publishes the catalog. The operation:
1. Collects all `*.yml` files from `--sml-dir`
2. Looks up the repository by `--repo-name` (or uses `--repo-id` directly)
3. Derives the project name as `{catalog.unique_name}_{repo.defaultBranch}` (overridable via `--project-name`)
4. Generates the catalog XML and calls the AtScale deploy endpoint
5. Automatically acquires an `auth_session` cookie via Keycloak when the deploy endpoint requires one — no manual browser cookie needed

Either `apiToken` (on the user entry in the `users:` block) or username/password credentials must be available. When `apiToken` is set on the user entry, the username/password from the same entry are used to acquire the session cookie for the deploy endpoint, while the API token is used for all other REST calls.

```bash
./atscale-utils atscale-deploy-catalog \
  --connection-file "./connections.yaml" \
  --atscale-connection-name "my_atscale" \
  --sml-dir "./sml-output" \
  --repo-name "my-sml-repo"
```

Either `--repo-id` or `--repo-name` must be provided. When only `--repo-name` is given, the operation calls `atscale-list-repos` to look up the corresponding UUID.

| Parameter | Required | Default | Description |
|---|---|---|---|
| `--atscale-connection-name` | Yes | | Name of the AtScale connection entry (must have an `atscale:` block) |
| `--sml-dir` | Yes | | Path to the local directory containing SML `*.yml` files to deploy |
| `--repo-id` | One of | | UUID of the git repository already configured in AtScale (from `atscale-list-repos`) |
| `--repo-name` | One of | | Name of the git repository already configured in AtScale. Looked up automatically if `--repo-id` is omitted. |
| `--project-name` | No | `{catalog.unique_name}_{defaultBranch}` | Override the catalog project name |
| `--connection-file` | No | `connections.yaml` | Path to the connections file |
| `--tableau-servers` | No | | JSON array of Tableau servers to publish to, e.g. `[{"name":"ts1","sites":["Default"]}]` |
| `--insecure` | No | `true` | Skip TLS certificate verification. Overrides the `insecure` field in the connections file. |

**Output:** JSON response from AtScale, e.g. `{"tableau":[],"permissions":{"isSuccessful":true}}`.

**Connection format** (`apiToken` and credentials both live on the user entry — the API token is used for all REST calls, while username/password are used to acquire the session cookie for the deploy endpoint):

```yaml
users:
  vm_user:
    apiToken: "<api-token>"       # used for /wapi/p/ endpoints
    username: atscale-kc-admin    # used to acquire auth_session cookie for deploy
    password: "<password>"

connections:
  my_atscale:
    atscale:
      url: https://atscale.example.com
      user: vm_user
```

---

### `atscale-list-model-errors`

[↑ Table of Contents](#table-of-contents)

Validates an SML model and lists any structural or engine-level problems.

Runs in two phases:
1. **Structural** — local cross-reference check of all SML YAML files (datasets, dimensions, level attributes, model relationships, and each dataset's `connection_id`).
2. **Engine** (if Phase 1 passes) — calls `POST /catalog/validate-model` to validate column joinability and uniqueness against the actual data warehouse.

Each engine check is sent to the connection group of the dataset it applies to: the dataset's `connection_id` names a file in `connections/`, whose `as_connection`, `database` and `schema` are what the engine receives. Checks are batched one request per distinct connection group / database / schema, so a model spanning several connections is validated correctly. A relationship whose two sides sit on different connections is reported as a warning and skipped — the engine cannot join across connection groups in a single request.

The `as_connection` value must match a connection group that already exists on the target instance (see [`atscale-list-data-sources`](#atscale-list-data-sources)). If it does not, the engine returns `500 … ConnectionGroup ConnectionGroupIdentity(<name>) not found` and Phase 2 is reported as a warning.

**Selecting phases.** Phase 1 is local and finishes in about a second; Phase 2 waits on the engine
running SQL against the warehouse. `--skip-engine-checks` runs Phase 1 alone, which needs no
reachable AtScale instance at all — the right mode for a pre-commit hook, a CI fast-fail gate, or
the VS Code extension's directory monitor. `--skip-structural-checks` does the reverse, re-testing
joinability and uniqueness without re-validating cross-references. Passing both is an error.

**Timeouts.** `--timeout` (default 60 seconds) bounds every AtScale request, including the token
exchange that authenticates it — which is where an unreachable instance actually stalls. Without it
a stopped VM or a dropped VPN leaves the operation waiting indefinitely. An engine call that times
out is reported as a Phase 2 warning, so the structural results still come back. Use `--timeout 0`
to wait indefinitely.

Supports two source modes — provide exactly one of `--sml-dir`, `--repo-name`, or `--repo-id`.

**Local mode** (validate SML files on disk):

```bash
./atscale-utils atscale-list-model-errors \
  --connection-file "./connections.yaml" \
  --atscale-connection-name "my_atscale" \
  --sml-dir "./sml" \
  --model-name "sales_demo"
```

**Remote mode** (clone an AtScale-connected git repo and validate):

```bash
./atscale-utils atscale-list-model-errors \
  --connection-file "./connections.yaml" \
  --atscale-connection-name "my_atscale" \
  --repo-name "my-sml-repo" \
  --branch "main" \
  --model-name "sales_demo"
```

| Parameter | Required | Default | Description |
|---|---|---|---|
| `--atscale-connection-name` | Yes | | Name of the AtScale connection entry (must have an `atscale:` block) |
| `--sml-dir` | †One of | | Path to the SML directory (must contain `models/`, `dimensions/`, `datasets/`) |
| `--repo-name` | †One of | | Name of an AtScale-connected git repository to validate |
| `--repo-id` | †One of | | UUID of an AtScale-connected git repository to validate |
| `--branch` | No | repo default | Branch to check out (remote mode only) |
| `--model-name` | No | first model | Model `label` or `unique_name` to validate |
| `--connection-file` | No | `connections.yaml` | Path to the connections file |
| `--insecure` | No | `true` | Skip TLS certificate verification |
| `--skip-engine-checks` | No | `false` | Run only the structural checks (Phase 1). Local and offline |
| `--skip-structural-checks` | No | `false` | Run only the engine checks (Phase 2) |
| `--timeout` | No | `60` | Seconds to wait for any single AtScale request, authentication included. `0` waits indefinitely |

† Provide exactly one of `--sml-dir`, `--repo-name`, or `--repo-id`.

**Structural-only mode** (no AtScale instance required):

```bash
./atscale-utils atscale-list-model-errors \
  --connection-file "./connections.yaml" \
  --atscale-connection-name "my_atscale" \
  --sml-dir "./sml" \
  --skip-engine-checks
```

**Output:** JSON with `model`, `problems` array (each entry has `phase`, `severity`, `message`, optional `location`), and `summary` with `errors`/`warnings` counts.

---

### `get-dso-count`

[↑ Table of Contents](#table-of-contents)

Gets the DSO count for a specified model or catalog if supplied, or for the entire system if neither is specified.

**Requires:** a `sql:` block on the named connection pointing at the AtScale SQL endpoint. The operation reads `information_schema` through that endpoint, treating each schema as a catalog and each table as a model; every column of a model counts as one DSO.

```bash
./atscale-utils get-dso-count \
  --connection-file "./connections.yaml" \
  --connection-name "my_atscale" \
  --catalog "sales" \
  --model "sales_demo"
```

| Parameter | Required | Default | Description |
|---|---|---|---|
| `--connection-name` | Yes | | Name of the connection entry whose `sql:` block points at the AtScale SQL endpoint |
| `--connection-file` | No | `connections.yaml` | Path to the connections file |
| `--catalog` | No | all available catalogs | Count only models from the specified catalog |
| `--model` | No | all available models | Count only the specified model |

**Output:** Logs the DSO count for each matching model, then the total DSO count and the unique DSO count (distinct column names across the matching models).

---

#### Aggregate Management

### `atscale-list-aggregates`

[↑ Table of Contents](#table-of-contents)

Lists aggregates for a catalog/model, with a computed summary (type/subtype/status breakdowns, row and build-time totals, fastest/slowest/largest/smallest aggregate) and a health check (inactive aggregates, zero-row aggregates, slow builds).

```bash
./atscale-utils atscale-list-aggregates \
  --connection-file "./connections.yaml" \
  --atscale-connection-name "my_atscale" \
  --catalog-id "39e90725-98d4-5a17-aedd-02568e197062" \
  --model-id "e20faf8b-9939-5fb2-96ee-07cfec79dc35" \
  --output-file "./aggregates.csv"
```

| Parameter | Required | Default | Description |
|---|---|---|---|
| `--atscale-connection-name` | Yes | | Name of the AtScale connection entry (must have an `atscale:` block) |
| `--catalog-id` | No | | Catalog (project) UUID, from [`atscale-list-deployments`](#atscale-list-deployments). When omitted (with `--model-id`), deployed catalogs/models are listed and picked interactively, or an error lists them non-interactively |
| `--model-id` | No | | Model (cube) UUID, from [`atscale-list-deployments`](#atscale-list-deployments). See `--catalog-id` for behavior when omitted |
| `--limit` | No | `200` | Maximum number of aggregates to fetch |
| `--output-file` | No | | When provided, also write a CSV export of the aggregates to this path |
| `--connection-file` | No | `connections.yaml` | Path to the connections file |
| `--insecure` | No | `true` | Skip TLS certificate verification |

**Output:** JSON with `catalogId`, `modelId`, `total`, `aggregates` array, `summary` (breakdowns and totals), and `health` (`issues`, `warnings`, `healthScore`).

---

### `atscale-rebuild-aggregates`

[↑ Table of Contents](#table-of-contents)

Triggers a full (default) or incremental aggregate rebuild for a catalog/model.

```bash
./atscale-utils atscale-rebuild-aggregates \
  --connection-file "./connections.yaml" \
  --atscale-connection-name "my_atscale" \
  --catalog-id "39e90725-98d4-5a17-aedd-02568e197062" \
  --model-id "e20faf8b-9939-5fb2-96ee-07cfec79dc35" \
  --full-build "true"
```

| Parameter | Required | Default | Description |
|---|---|---|---|
| `--atscale-connection-name` | Yes | | Name of the AtScale connection entry (must have an `atscale:` block) |
| `--catalog-id` | No | | Catalog (project) UUID, from [`atscale-list-deployments`](#atscale-list-deployments). When omitted (with `--model-id`), deployed catalogs/models are listed and picked interactively, or an error lists them non-interactively |
| `--model-id` | No | | Model (cube) UUID, from [`atscale-list-deployments`](#atscale-list-deployments). See `--catalog-id` for behavior when omitted |
| `--full-build` | No | `true` | Trigger a full build when `true`, or an incremental build when `false` |
| `--connection-file` | No | `connections.yaml` | Path to the connections file |
| `--insecure` | No | `true` | Skip TLS certificate verification |

**Output:** JSON with the raw rebuild-trigger response from AtScale.

---

### `atscale-list-aggregate-build-history`

[↑ Table of Contents](#table-of-contents)

Lists recent aggregate build batches for a catalog/model, with parsed durations and a computed summary (success/failed/running counts, full-build count, average/min/max duration).

```bash
./atscale-utils atscale-list-aggregate-build-history \
  --connection-file "./connections.yaml" \
  --atscale-connection-name "my_atscale" \
  --catalog-id "39e90725-98d4-5a17-aedd-02568e197062" \
  --model-id "e20faf8b-9939-5fb2-96ee-07cfec79dc35"
```

| Parameter | Required | Default | Description |
|---|---|---|---|
| `--atscale-connection-name` | Yes | | Name of the AtScale connection entry (must have an `atscale:` block) |
| `--catalog-id` | No | | Catalog (project) UUID, from [`atscale-list-deployments`](#atscale-list-deployments). When omitted (with `--model-id`), deployed catalogs/models are listed and picked interactively, or an error lists them non-interactively |
| `--model-id` | No | | Model (cube) UUID, from [`atscale-list-deployments`](#atscale-list-deployments). See `--catalog-id` for behavior when omitted |
| `--limit` | No | `20` | Maximum number of build batches to fetch |
| `--connection-file` | No | `connections.yaml` | Path to the connections file |
| `--insecure` | No | `true` | Skip TLS certificate verification |

**Output:** JSON with `catalogId`, `modelId`, `total`, `batches` array (with parsed `durationMs`/`estimateTimeMs`/`sumOfInstanceBuildTimesMs`), and `summary` (success/failed/running/full-build counts, avg/min/max duration).

---

### `atscale-export-aggregates`

[↑ Table of Contents](#table-of-contents)

Exports a catalog/model's System-Defined aggregate definitions to a JSON file, via AtScale's [Container API export endpoint](https://documentation.atscale.com/container-api/export). This is the first half of the manual cross-environment aggregate promotion workflow: export from a source (e.g. dev) catalog/model, hand-edit the resulting JSON file if the target (e.g. prod) catalog/model has different names/IDs or connections, then feed it to [`atscale-import-aggregates`](#atscale-import-aggregates) against the target instance.

User-Defined Aggregates (UDAs) are not included in the export — this is an AtScale API limitation.

Alongside the raw AtScale export fields, the written file carries a `_psUtils.sourceObjectNames` map — this catalog's key and role-play reference ids resolved to logical names. `atscale-import-aggregates` uses it to translate those ids by name when importing into a different catalog/model whose ids for the same objects differ. It's inert extra data if you feed this file to AtScale's own import endpoint directly instead.

```bash
./atscale-utils atscale-export-aggregates \
  --connection-file "./connections.yaml" \
  --atscale-connection-name "my_atscale_dev" \
  --catalog-id "39e90725-98d4-5a17-aedd-02568e197062" \
  --model-id "e20faf8b-9939-5fb2-96ee-07cfec79dc35" \
  --output-file "./aggregates-export.json"
```

| Parameter | Required | Default | Description |
|---|---|---|---|
| `--atscale-connection-name` | Yes | | Name of the AtScale connection entry for the source instance (must have an `atscale:` block) |
| `--catalog-id` | No | | Catalog (project) UUID to export from, from [`atscale-list-deployments`](#atscale-list-deployments). When omitted (with `--model-id`), deployed catalogs/models are listed and picked interactively, or an error lists them non-interactively |
| `--model-id` | No | | Model (cube) UUID to export from, from [`atscale-list-deployments`](#atscale-list-deployments). See `--catalog-id` for behavior when omitted |
| `--output-file` | No | `aggregates-export-<catalog-id>-<model-id>.json` | Path to write the export JSON to |
| `--connection-file` | No | `connections.yaml` | Path to the connections file |
| `--insecure` | No | `true` | Skip TLS certificate verification |

**Output:** the raw export JSON is written to `--output-file`; stdout receives a summary JSON with `catalogId`, `modelId`, `outputFile`, `aggregateCount`.

---

### `atscale-import-aggregates`

[↑ Table of Contents](#table-of-contents)

Imports aggregate definitions (typically produced by [`atscale-export-aggregates`](#atscale-export-aggregates), then possibly hand-edited) into a target catalog/model, via AtScale's [Container API import endpoint](https://documentation.atscale.com/container-api/import). Per AtScale's own docs, the identical model must already exist in the target system, and importing from a newer AtScale version into an older one is not supported.

Every id in an export is generated per-host (catalog, model, instance, connection, and the key/role-play reference ids inside each aggregate's `planJson`), so a straight re-post only works importing back into the exact same catalog/model. When the target differs from the file's `exportCatalogId`/`exportModelId`, this operation remaps the payload before posting it:

- catalog/model ids (including every occurrence inside `planJson`) → the target's
- key/role-play reference ids inside `planJson` → the target's ids for the same logical *names*. Name maps come from `atscale-export-aggregates`' embedded `_psUtils.sourceObjectNames` (the common case), or are fetched live via `--source-atscale-connection-name` when that isn't present (an older export file, or one hand-crafted per AtScale's own docs). An aggregate whose plan references an object missing on the target is skipped, not imported, and reported.
- connection ids → the target model's connection, when it differs (ambiguous cases — more than one target connection, none matching the source — are skipped and reported; `--connection-remap` remains available as a manual override)
- required string fields that are null/missing (e.g. because the source aggregate has no instance) → `""`, never `null` (AtScale's import schema rejects `null`)

It also applies AtScale's promotion rules: an aggregate already active on the target (matched by the objects its plan selects, independent of ids) is skipped as a duplicate; one whose only match is blocked on the target reuses that instance id and is reactivated (unblocked) if AtScale doesn't reimport it because it already exists; an aggregate blocked on the *source* isn't promoted at all. This matching is best-effort — if the target's catalog representation or aggregate list can't be read, it's skipped gracefully (still importing, without duplicate detection).

```bash
./atscale-utils atscale-import-aggregates \
  --connection-file "./connections.yaml" \
  --atscale-connection-name "my_atscale_prod" \
  --input-file "./aggregates-export.json" \
  --catalog-id "8f2a1c3d-98d4-5a17-aedd-02568e197062" \
  --model-id "1b4e2f7a-9939-5fb2-96ee-07cfec79dc35"
```

| Parameter | Required | Default | Description |
|---|---|---|---|
| `--atscale-connection-name` | Yes | | Name of the AtScale connection entry for the target instance (must have an `atscale:` block) |
| `--input-file` | Yes | | Path to the export JSON file to import (from [`atscale-export-aggregates`](#atscale-export-aggregates), optionally hand-edited) |
| `--catalog-id` | No | | Target catalog (project) UUID to import into, from [`atscale-list-deployments`](#atscale-list-deployments). When omitted (with `--model-id`), deployed catalogs/models are listed and picked interactively, or an error lists them non-interactively |
| `--model-id` | No | | Target model (cube) UUID to import into, from [`atscale-list-deployments`](#atscale-list-deployments). See `--catalog-id` for behavior when omitted |
| `--source-atscale-connection-name` | No | | Name of the AtScale connection entry for the *source* instance the export came from. Only consulted when the input file has no embedded `_psUtils.sourceObjectNames` — lets cross-host imports still translate key/role-play reference ids by name |
| `--connection-remap` | No | | Comma-separated list of `originalConnId:newConnId` pairs to remap connections referenced by the imported aggregates. Manual override; connections are otherwise remapped automatically to the target model's connection when it differs |
| `--import-distribution-key` | No | `true` | Import distribution-key hints |
| `--import-partition-keys` | No | `true` | Import partition-key hints |
| `--import-replication` | No | `true` | Import replication hints |
| `--connection-file` | No | `connections.yaml` | Path to the connections file |
| `--insecure` | No | `true` | Skip TLS certificate verification |

**Output:** JSON with the raw import response — `numberOfDefinitionsImported`, `numberOfDefinitionsIgnored`, and `aggregates.values[]` (each with `id`, `newId`, `imported`, optional `reason`) — plus `reactivated` (target definition ids unblocked because the import found them already present but blocked) and `skipped` (`{id, reason}` for aggregates not sent to AtScale at all: inactive on the source, a duplicate on the target, a missing connection match, or a plan referencing an object missing on the target).

---

#### Web Services

### `execute-web-services`

[↑ Table of Contents](#table-of-contents)

Starts a GraphQL HTTP server that dynamically exposes every registered operation as a mutation. The schema is built at startup from the live operation registry — no configuration required.

File parameters (names ending in `-file`) accept either a local path string or a multipart-uploaded file via the `Upload` scalar.

See [GRAPHQL.md](docs/reference/GRAPHQL.md) for the full schema reference and per-operation documentation.

```bash
./atscale-utils execute-web-services
./atscale-utils execute-web-services --port 4000 --host 0.0.0.0
```

| Parameter | Required | Default | Description |
|---|---|---|---|
| `--port` | No | `4000` | Port to listen on |
| `--host` | No | `localhost` | Bind address (`0.0.0.0` to accept external connections) |

**Example GraphQL call:**

```graphql
mutation {
  generateSmlFromXml(input: {
    xmlFile: "/data/project.xml"
    outputDir: "/output/sml"
  }) {
    success
    output
    error
  }
}
```

---

#### Utilities

### `version`

[↑ Table of Contents](#table-of-contents)

Prints the installed version of `atscale-utils` to stdout.

```bash
atscale-utils version
atscale-utils --version
```

**Output:** `@atscale-ps/ps-utils@<version>`

This operation takes no parameters.

---

## Extract AtScale Model Workflow

The `extract-model-from-atscale` workflow (`.github/workflows/extract-model-from-atscale.yml`) runs manually from the Actions tab.

### Setup

Add a repository secret named `ATSCALE_CONNECTION_FILE` containing the full contents of your connections YAML:

> Settings → Secrets and variables → Actions → New repository secret

### Inputs

| Input | Required | Description |
|---|---|---|
| `model` | Yes | AtScale model identifier |
| `connection-name` | Yes | Connection name within the connection file |
| `output-model-file` | No | Output file path (defaults to `model.yml`) |

### Running the workflow

1. Go to **Actions → Extract AtScale Model → Run workflow**
2. Fill in the inputs and click **Run workflow**
3. Download the extracted model from the **Artifacts** section of the run

### Calling from another workflow

```yaml
- uses: actions/checkout@v4
- uses: actions/setup-node@v4
  with:
    node-version: 20
    cache: npm
- run: npm install && npm run build
- name: Write connection file
  run: echo "${{ secrets.ATSCALE_CONNECTION_FILE }}" > connection.yml
- name: Extract AtScale model
  run: |
    ./atscale-utils extract-model-from-atscale \
      --model "Telemetry" \
      --connection-file connection.yml \
      --connection-name "ats_connection" \
      --output-model-file "model.yml"
```

---

## Connection YAML (`connections.yaml`)

Passed to operations via `--connection-file`. Contains user credentials and named connection definitions.

> **Security:** Do not commit this file to source control. Add it to `.gitignore` or supply it via a CI secret.

### Structure

```yaml
users:
  <user_key>:
    ...           # credentials — see below

connections:
  <connection_name>:
    installer: true | false     # optional: marks as an AtScale installer connection
    mdx:                        # optional: required for extract-model-from-atscale
      url: http://<atscale_host>
      user: <user_key>
      organization_id: default
      catalog_name: <AtScale catalog name>
    sql:                        # required for SQL operations and SML generation
      dialect: postgres | snowflake | redshift | databricks | bigquery | iris
      ...
    atscale:                    # required for atscale-list-data-sources and other REST operations
      url: https://<atscale_host>
      user: <user_key>          # key from users block, or use username/password inline
      # username: admin         # alternative: inline credentials
      # password: secret
    proxy:
      host: proxy.com
      port: 8080
      protocol: https
      username: admin
      password: secret
    cert:
      ca: /path/to/cacerts.pem
      cert: /path/to/client.crt
      key: /path/to/client.key
      rejectUnauthorized: false
```

---

### User credentials

#### Password authentication (Postgres, Redshift, IRIS)

```yaml
users:
  db_user:
    username: myuser
    password: mypassword
```

#### Key-pair authentication (Snowflake)

```yaml
users:
  snowflake_user:
    username: USER@EXAMPLE.COM
    privateKeyPath: resources/keys/snowflake_key.p8   # PKCS8 private key file
    privateKeyPassword: ""                             # empty string if unencrypted
    # Alternative: pre-encoded PKCS8 DER base64
    # privateKeyBase64: "<base64-der-pkcs8>"
```

#### Programmatic access token authentication (Snowflake)

An alternative to key-pair auth for accounts where you cannot assign a key pair to your user. Generate a token in Snowsight under **User → Programmatic Access Tokens**, then reference it as `token` (or `pat`) on the user entry:

```yaml
users:
  snowflake_pat_user:
    username: USER@EXAMPLE.COM
    token: "<programmatic-access-token>"
```

Requires no key file and no MFA prompt. Note that the token's associated user must be covered by a network policy (account-level or user-level) unless an authentication policy explicitly waives that requirement — see [Snowflake's PAT documentation](https://docs.snowflake.com/en/user-guide/programmatic-access-tokens). If both `privateKeyPath`/`privateKeyBase64` and `token` are present on the same user entry, key-pair auth takes priority.

#### Personal access token (Databricks)

```yaml
users:
  databricks_user:
    token: "dapi1234567890abcdef"
```

#### Service account (BigQuery)

```yaml
users:
  bigquery_sa:
    key_file: resources/keys/bigquery-service-account.json
    # Alternative: inline base64-encoded JSON key
    # key_base64: "<base64-encoded-json>"
```

#### AtScale API token

```yaml
users:
  my_user:
    apiToken: "<api-token>"   # profile icon → API Token → Generate
    # Optional: also add username/password if atscale-deploy-catalog is needed
    # username: atscale-kc-admin
    # password: "<password>"
```

---

### Postgres `sql` fields

| Field | Required | Default | Description |
|---|---|---|---|
| `dialect` | Yes | | `postgres` |
| `server` | Yes | | Hostname or IP |
| `port` | No | `5432` | Port number |
| `database` | Yes | | Database name |
| `schema` | No | | Default schema (appended as `?currentSchema=`) |
| `user` | Yes | | Key from `users` section |

#### Full Postgres example

```yaml
users:
  admin:
    username: admin
    password: "<password>"

connections:
  ats_connection:
    installer: true
    mdx:
      url: http://template.atscale-se-demo.com
      user: admin
      organization_id: default
      catalog_name: Telemetry
    sql:
      dialect: postgres
      server: template.atscale-se-demo.com
      port: 15432
      database: atscale
      schema: Telemetry
      user: admin
```

---

### Snowflake `sql` fields

| Field | Required | Default | Description |
|---|---|---|---|
| `dialect` | Yes | | `snowflake` |
| `account` | Yes | | Snowflake account identifier (e.g. `xy12345` or `xy12345.us-east-1`) |
| `warehouse` | Yes | | Warehouse name |
| `database` | Yes | | Database name |
| `schema` | Yes | | Schema name |
| `snowflake_user` | Yes | | Key from `users` section |
| `role` | No | | Snowflake role (e.g. `SYSADMIN`) |

The referenced `users` entry authenticates via, in priority order: key-pair (`privateKeyPath` / `privateKeyBase64`), programmatic access token (`token` / `pat`), or plain `password`. See [User credentials](#user-credentials) above.

#### Full Snowflake example — key-pair auth

```yaml
users:
  snowflake_user:
    username: USER@EXAMPLE.COM
    privateKeyPath: resources/keys/snowflake_key.p8
    privateKeyPassword: ""

connections:
  snow_demo:
    sql:
      dialect: snowflake
      account: da37161
      warehouse: COMPUTE_WH
      database: MY_DATABASE
      schema: MY_SCHEMA
      role: SYSADMIN
      snowflake_user: snowflake_user
```

#### Full Snowflake example — programmatic access token (PAT) auth

```yaml
users:
  snowflake_user:
    username: USER@EXAMPLE.COM
    token: "<programmatic-access-token>"

connections:
  snow_demo:
    sql:
      dialect: snowflake
      account: da37161
      warehouse: COMPUTE_WH
      database: MY_DATABASE
      schema: MY_SCHEMA
      role: SYSADMIN
      snowflake_user: snowflake_user
```

---

### Redshift `sql` fields

Redshift uses the Postgres wire protocol. The `pg` driver is used directly — no AWS SDK required.

| Field | Required | Default | Description |
|---|---|---|---|
| `dialect` | Yes | | `redshift` |
| `server` | Yes | | Cluster endpoint (e.g. `my-cluster.abc123.us-east-1.redshift.amazonaws.com`) |
| `port` | No | `5439` | Port number |
| `database` | Yes | | Database name |
| `schema` | No | `public` | Default schema |
| `user` | Yes | | Key from `users` section |
| `ssl` | No | `true` | Set to `false` to disable SSL (not recommended) |

#### Full Redshift example

```yaml
users:
  rs_user:
    username: awsuser
    password: mypassword

connections:
  redshift_prod:
    sql:
      dialect: redshift
      server: my-cluster.abc123.us-east-1.redshift.amazonaws.com
      port: 5439
      database: analytics
      schema: public
      user: rs_user
```

---

### Databricks `sql` fields

Connects to a Databricks SQL Warehouse via the official `@databricks/sql` driver.

| Field | Required | Default | Description |
|---|---|---|---|
| `dialect` | Yes | | `databricks` |
| `host` | Yes | | Databricks workspace hostname (e.g. `abc123.azuredatabricks.net`) |
| `path` | Yes | | HTTP path for the SQL Warehouse (found in Warehouse → Connection Details) |
| `catalog` | No | `hive_metastore` | Unity Catalog name |
| `schema` | No | `default` | Schema name |
| `databricks_user` | Yes | | Key from `users` section (must have a `token` field) |

#### Full Databricks example

```yaml
users:
  databricks_user:
    token: "dapi1234567890abcdef1234567890abcdef"

connections:
  databricks_prod:
    sql:
      dialect: databricks
      host: adb-1234567890123456.7.azuredatabricks.net
      http_path: /sql/1.0/warehouses/abc1234567890def
      catalog: main
      schema: sales
      user: databricks_user
```

---

### BigQuery `sql` fields

Connects via the `@google-cloud/bigquery` client. Authentication uses a service account key file or Application Default Credentials (ADC).

| Field | Required | Default | Description |
|---|---|---|---|
| `dialect` | Yes | | `bigquery` |
| `project_id` | Yes | | GCP project ID (`project` and `projectId` are also accepted) |
| `schema` | Yes | | Default BigQuery dataset. Read by `generate-sml-from-connection`, `execute-sql-on-connection` and the other connection operations. `generate-data-from-data-shape-to-connection` also accepts `dataset` as an alias |
| `location` | No | `US` | Dataset location (e.g. `US`, `EU`, `us-central1`) |
| `bigquery_user` | No | | Key from `users` section. Omit to use Application Default Credentials |

> **ADC:** If `bigquery_user` is omitted, the driver uses the environment's Application Default Credentials (`GOOGLE_APPLICATION_CREDENTIALS` env var or gcloud login). This is the recommended approach when running in GCP (Cloud Run, GKE, etc.).

#### Full BigQuery example — service account key file

```yaml
users:
  bigquery_sa:
    key_file: resources/keys/bigquery-service-account.json

connections:
  bq_prod:
    sql:
      dialect: bigquery
      project_id: my-gcp-project-123
      schema: analytics
      location: US
      bigquery_user: bigquery_sa
```

#### BigQuery example — Application Default Credentials

```yaml
connections:
  bq_adc:
    sql:
      dialect: bigquery
      project_id: my-gcp-project-123
      schema: analytics
```

---

### AtScale REST `atscale` fields

Used by `atscale-list-data-sources` and other operations that call the AtScale public REST API. Authenticates via Keycloak OIDC (the standard AtScale auth flow — the same token endpoint used by `atscale-ai-link`).

| Field | Required | Default | Description |
|---|---|---|---|
| `url` | Yes | | Root URL of the AtScale instance (no trailing slash), e.g. `https://atscale.example.com` |
| `user` | No† | | Key from the `users` block. Resolves `username`, `password`, and `apiToken` from that entry. |
| `username` | No† | | Inline username for Keycloak OIDC. Used when `user` is not set. |
| `password` | No† | | Inline password for Keycloak OIDC. Used when `user` is not set. |
| `realm` | No | `atscale` | Keycloak realm name |
| `clientId` | No | `atscale-ai-link` | Keycloak client ID |
| `clientSecret` | No | | Keycloak client secret. Required when the client is configured as confidential (e.g. `atscale-modeler`). Find it in Keycloak → Clients → \<client\> → Credentials. |
| `authType` | No | `keycloak` | Authentication type: `keycloak` (OIDC password grant, default) or `basic` (HTTP Basic auth). |
| `sessionCookie` | No | | Pre-obtained `auth_session` cookie value. If omitted, the cookie is acquired automatically via Keycloak when needed (e.g. for `atscale-deploy-catalog`). Rarely needed — provide username/password instead and let the tool acquire it. |
| `insecure` | No | `true` | Skip TLS certificate verification. Defaults to `true` because AtScale instances commonly use self-signed certificates. Set to `false` to enforce strict certificate validation. |

† Either `user` (referencing a `users:` entry with `apiToken` or `username`/`password`) or inline `username`/`password` must be provided.

**Keycloak client troubleshooting:**

| Error | Meaning | Fix |
|---|---|---|
| `invalid_grant` | Client doesn't have Direct Access Grants enabled, or wrong credentials | Try `clientId: atscale-modeler` (or another client with ROPC enabled) |
| `unauthorized_client` | Client requires a `client_secret` | Add `clientSecret` — find it in Keycloak admin → Clients → \<client\> → Credentials tab |
| `Invalid token format` (from AtScale API) | The AtScale API does not accept Keycloak JWT Bearer tokens | Set `authType: basic` in the `atscale:` block |

#### API token example (recommended)

```yaml
users:
  my_user:
    apiToken: "<api-token>"   # profile icon → API Token → Generate

connections:
  my_atscale:
    atscale:
      url: https://atscale.example.com
      user: my_user
```

#### Username/password example

```yaml
users:
  admin:
    username: admin
    password: "<password>"

connections:
  my_atscale:
    atscale:
      url: https://atscale.example.com
      user: admin
```

#### Inline credentials example

```yaml
connections:
  my_atscale:
    atscale:
      url: https://atscale.example.com
      username: admin
      password: "<password>"
```

---

### IRIS `sql` fields

Connects to InterSystems IRIS via the `intersystems-iris` community driver.

> **Note:** The IRIS community npm package has a single-connection-per-process limitation. It is suitable for sequential operations but not concurrent workloads.

| Field | Required | Default | Description |
|---|---|---|---|
| `dialect` | Yes | | `iris` |
| `server` | Yes | | Hostname or IP |
| `port` | No | `1972` | Superserver port |
| `namespace` | Yes | | IRIS namespace (e.g. `USER`) |
| `user` | Yes | | Key from `users` section |

#### Full IRIS example

```yaml
users:
  iris_user:
    username: _SYSTEM
    password: SYS

connections:
  iris_prod:
    sql:
      dialect: iris
      server: iris.example.com
      port: 1972
      namespace: MYAPP
      user: iris_user
```

---

## SML Style Config (`sml.style.yaml`)

An optional YAML file that stores SML generation parameters so you don't have to repeat them on every command. Used by `generate-sml-from-ddl`, `generate-sml-from-connection`, and `generate-metrics-from-model`.

**Priority:** CLI flags always override the file. Any parameter not supplied on the CLI falls back to the file, then to the hardcoded default.

**Input vs. output:** `--sml-config-file` is the *input* path only. After generation, the **effective settings** (all values including defaults) are always written to `<output-dir>/sml.style.yaml` — a fixed location independent of the input path. If `--sml-config-file` points to the same file (e.g. you pass `--sml-config-file sml-output/sml.style.yaml`), it is simply overwritten.

**Reference copy:** A fully annotated reference file with all parameters and their defaults lives at [`docs/system/sml.style.yaml`](docs/system/sml.style.yaml). Copy it to your working directory as a starting point.

**Style guide:** [`docs/system/STYLE.md`](docs/system/STYLE.md) documents the naming conventions, casing rules, and generation settings that `sml.style.yaml` controls.

### All fields

```yaml
# ── generate-sml-from-ddl / generate-sml-from-connection ─────────────────────
pii-severity: MEDIUM          # "HIGH" | "MEDIUM" | "LOW" | "none"
model-mode: new               # "new" | "existing"; omit until a collision needs a policy
fact-tables:                  # force-classify tables as facts (list or empty)
  - FactSales
  - FactOrders
catalog-name: My Catalog      # display name; omit to default to model-name
camel-case-files: false       # camelCase SML filenames
camel-case-measures: false    # camelCase metric labels (deprecated — use label-style)
label-style: title-case       # label style for all SML labels (title-case/camel-case/none)
sample-size: 250              # rows per table for type inference (0 to disable)
                              # note: always 0 for generate-sml-from-ddl
min-hierarchies-per-dim: 1   # drop dimensions with fewer than this many hierarchies
max-hierarchies-per-dim: 4   # keep at most this many hierarchies per dimension

# ── generate-metrics-from-model ───────────────────────────────────────────────
max-suggestions: 25           # maximum suggestions to output
min-score: 0.5                # minimum relevance score [0–1]
include-tuples: true          # include multi-dimension suggestions
```

### Typical workflow

First run (no file yet — all defaults apply):

```bash
./atscale-utils generate-sml-from-ddl \
  --ddl-file schema.sql \
  --output-dir sml-output
# → sml-output/sml.style.yaml written with all effective settings
```

Edit `sml-output/sml.style.yaml`, then re-run pointing `--sml-config-file` at it. The output overwrites the same file:

```bash
./atscale-utils generate-sml-from-ddl \
  --ddl-file schema.sql \
  --output-dir sml-output \
  --sml-config-file sml-output/sml.style.yaml
# → sml-output/sml.style.yaml overwritten with updated effective settings
```

Or keep a project-level `sml.style.yaml` in the working directory (the default input path) and let the output land separately in the output directory:

```bash
# Reads from ./sml.style.yaml (CWD default), writes to sml-output/sml.style.yaml
./atscale-utils generate-sml-from-connection \
  --connection-file connections.yaml \
  --connection-name snow_demo \
  --model-name SalesModel \
  --output-dir sml-output
```

---

## Model YAML (`model.yaml`)

Auto-generated by `extract-model-from-atscale` or `extract-model-from-sml`. Describes one or more AtScale models with two parallel sections per model: `mdx` (MDX query metadata) and `sql` (column metadata used by the BI generators).

### Structure

```yaml
<ModelName>:
  data_source: <connection-name>
  mdx:
    metrics: [...]
    attributes: {...}
  sql:
    table_name: <ModelName>
    columns:
      <column_name>:
        alias: false
        name: <column_name>
        data_type: <DATA_TYPE>
        label: <Human-readable label>
        description: ""
        role: measure | dimension
        type: quantitative | nominal | ordinal
        aggregation: sum | avg | min | max | count | countd | median | std | var   # measures only
        folder: ""
```

Column names in `sql.columns` are what you reference in namespace YAML fields (`xAxis`, `yAxis`, `measures`, `colorField`, `filters[].field`). When an `--aliases-file` is supplied, `sql.columns` is extended with alias entries and the original columns are preserved under `sql.rawColumns`.

### Supported `data_type` values

| `data_type` | Tableau type | Notes |
|---|---|---|
| `WSTR`, `STRING`, `BSTR`, `GUID` | string | Dimensions |
| `BOOL` | boolean | Dimensions |
| `INT1`–`INT8`, `INT_UNSIGNED1`–`INT_UNSIGNED8` | integer | Measures |
| `FLOAT32`, `FLOAT64` | real | Measures |
| `DATE_DOUBLE` | date | Must use `role: dimension`, `type: ordinal` |
| `DATETIME` | datetime | Dimensions; supports `xAxisGranularity` in line charts |
| `DECIMAL`, `NUMERIC` | decimal/numeric | Measures |

### Example

```yaml
Telemetry:
  data_source: ats_connection
  sql:
    table_name: Telemetry
    columns:
      m_query_id_count:
        alias: false
        name: m_query_id_count
        data_type: INT8
        label: Total Queries
        description: ""
        role: measure
        type: quantitative
        aggregation: count
        folder: ""
      query_hour:
        alias: false
        name: query_hour
        data_type: DATETIME
        label: Query Hour
        description: ""
        role: dimension
        type: nominal
        folder: ""
```

---

## Namespace YAML (`namespace.yaml`)

Drives the BI workbook generators. Defines worksheets and dashboards.

### Structure

```yaml
version: 1
title: <Workbook title>
description: <Description>

worksheets:
  <worksheet_key>:
    title: <Display name>
    model: <ModelName>          # key from model.yaml
    graphType: bar | line | text
    ...

dashboards:
  <dashboard_key>:
    ...
```

### `graphType: bar`

Horizontal bar chart. `xAxis` = measure (bar length), `yAxis` = dimension (bar labels).

```yaml
top_users:
  title: Top 10 Most Active Users
  model: Telemetry
  graphType: bar
  xAxis: m_query_id_count       # measure column
  yAxis: user_hash              # dimension column
  limit: 10                     # optional: top-N rows
  sortDirection: desc           # optional: asc | desc
  colorField: service           # optional: dimension for color encoding
  format: integer               # optional: integer | decimal:N | percent:N | currency:N
  filters:
    - field: user_hash
      excludeNull: true
```

### `graphType: line`

Time-series line chart. `xAxisGranularity` selects a specific level from the time hierarchy when the AtScale model has named levels (e.g. "Day", "Week"). If the hierarchy has only one level the field is recorded but has no effect on the set expression.

```yaml
queries_over_time:
  title: Queries by Week
  model: Telemetry
  graphType: line
  xAxis: query_hour             # typically a DATETIME dimension
  xAxisGranularity: week        # optional: day | week | month | quarter | year
  yAxis: m_query_id_count       # measure (Y axis)
  colorField: service           # optional: dimension for series breakdown
  filters:
    - field: succeeded
      excludeNull: true
```

### `graphType: text`

Single-number KPI scorecard.

```yaml
total_queries:
  title: Total Queries
  model: Telemetry
  graphType: text
  measures:
    - m_query_id_count
  format: integer               # optional: integer | decimal:N | percent:N | currency:N
```

### `format` field

Applies a number format to measure values in Excel. Accepted values:

| Value | Excel format | Example |
|---|---|---|
| `integer` | `#,##0` | `1,234` |
| `decimal:N` | `#,##0.00…` | `1,234.56` |
| `percent:N` | `0.00…%` | `98.76%` |
| `currency:N` | `$#,##0.00…` | `$1,234.56` |

### `filters` array

```yaml
filters:
  - field: <column_name>        # must exist in model's sql.columns (or aliases)
    excludeNull: true           # exclude null/blank members
```

### Dashboard definition

```yaml
dashboards:
  my_dashboard:
    title: Telemetry Dashboard
    description: ""

    size:
      width: 1800               # total pixel width
      height: 4900              # total pixel height
      hSegments: 3              # grid columns
      vSegments: 49             # grid rows

    categoryHeaders:            # optional: full-width section title zones
      - label: "Summary Statistics"
        x: 0
        y: 0
        colSpan: 3
        rowSpan: 1

    tiles:
      - worksheet: total_queries
        x: 0                    # grid column (0-based)
        y: 1                    # grid row (0-based)
        colSpan: 1
        rowSpan: 2
        category: Summary Statistics
```

Grid cell size = `width / hSegments` × `height / vSegments` px. `x + colSpan` must not exceed `hSegments`.

### Full example

See [`resources/namespaces/telemetry/overview.yaml`](resources/namespaces/telemetry/overview.yaml).

---

## Aliases YAML (`aliases.yaml`)

An optional file passed via `--aliases-file` to `generate-tableau-from-namespace` and `generate-excel-from-namespace`. It lets you define friendly names for model columns so that namespace files can reference an alias instead of the underlying column key.

### How it works

When an aliases file is provided, `sql.columns` in the model is extended: each alias entry adds a copy of the referenced column under the alias name. The original columns remain unchanged. The pre-merge snapshot is preserved as `sql.rawColumns`, and the aliases map is attached as `model.aliases`.

Any field in the namespace that accepts a column name (`xAxis`, `yAxis`, `measures`, `colorField`, `filters[].field`) can use either the original column key or any defined alias.

### Structure

The file is a flat YAML map of `alias_name: original_column_key`:

```yaml
<alias>: <original_column_key>
```

### Example

```yaml
query_time: query_hour
total_queries: m_query_id_count
response_time_avg: m_epoch_sql_wall_time_avg
subquery_count: m_subquery_count_sum
success_rate: cm_query_success_pct
```

With this file, a namespace worksheet can use `response_time_avg` as a `yAxis` and it will resolve to the `m_epoch_sql_wall_time_avg` column in the model.

See [`example/aliases.yaml`](example/aliases.yaml) for the full example.
