/**
 * GenerateReportsFromSML
 *
 * One command from an SML model to starter reports in Excel, Power BI and Tableau, plus test
 * queries, with every output checked offline. It chains the existing operations with the same
 * settings each time:
 *
 *   extract-model-from-sml -> generate-namespace-from-model
 *     -> generate-excel-from-namespace / generate-powerbi-from-namespace / generate-tableau-from-namespace
 *   generate-queries-from-sml
 *
 * and then opens every file it wrote: the Excel workbook's parts must be well-formed XML, every
 * Power BI JSON file must parse, the Tableau workbook must be well-formed XML with numeric
 * measures. Results go to REPORTS_CHECK.md and reports-check.json in the output folder.
 *
 * Without --connection-file the reports point at a placeholder host (atscale.example.com), so the
 * output can be shared before the real host is known. A connections file given is never copied into
 * the output, and its passwords are left out of the reports: Excel asks for the password instead.
 * Its server, user and token are still written into them.
 *
 * Usage:
 *   atscale-utils generate-reports-from-sml --sml-dir ./sml --output-dir ./output/reports
 */
import fs from "fs";
import os from "os";
import path from "path";
import yaml from "js-yaml";
import JSZip from "jszip";
import { Operation } from "../Operation.js";
import { ParameterSet, StringParameter } from "../../Parameters.js";
import type { ServiceRegistry } from "../../services/registry.js";
import type { Logger } from "../../logging.js";
import { ExtractModelFromSMLOperation } from "../extract-model-from-sml/ExtractModelFromSMLOperation.js";
import { GenerateNamespaceFromModelOperation } from "../generate-namespace-from-model/GenerateNamespaceFromModelOperation.js";
import { GenerateExcelFromNamespaceOperation } from "../generate-excel-from-namespace/GenerateExcelFromNamespaceOperation.js";
import { GeneratePowerBIFromNamespaceOperation } from "../generate-powerbi-from-namespace/GeneratePowerBIFromNamespaceOperation.js";
import { GenerateTableauFromNamespaceOperation } from "../generate-tableau-from-namespace/GenerateTableauFromNamespaceOperation.js";
import { GenerateQueriesFromSMLOperation } from "../generate-queries-from-sml/GenerateQueriesFromSMLOperation.js";
import { xmlErrors } from "../rebind-excel-to-atscale/mdx-rebinder.js";

const TOOLS = ["excel", "powerbi", "tableau"] as const;
type Tool = (typeof TOOLS)[number];

class GenerateReportsFromSMLParamsSet extends ParameterSet {
  parameters = [
    new (class extends StringParameter { name = "sml-dir"; description = "SML folder (contains catalog.yml, models/, metrics/, dimensions/, datasets/)"; required = true; })(),
    new (class extends StringParameter { name = "model-name"; description = "Model label or unique_name (default: the first model)"; required = false; })(),
    new (class extends StringParameter { name = "output-dir"; description = "Folder for every output (default: ./output/reports)"; required = false; defaultValue = "output/reports"; })(),
    new (class extends StringParameter {
      name = "tools"; description = "Comma list of report tools to generate: excel, powerbi, tableau"; required = false; defaultValue = "excel,powerbi,tableau";
      validate(value: string): void { parseTools(value); }
    })(),
    new (class extends StringParameter { name = "connection-file"; description = "connections.yaml to embed in the reports (default: a placeholder pointing at atscale.example.com)"; required = false; })(),
    new (class extends StringParameter { name = "connection-name"; description = "Connection in the connections file to use"; required = false; defaultValue = "atscale"; })(),
    new (class extends StringParameter {
      name = "tableau-version"; description = "Target Tableau version: 2025 or 2024"; required = false; defaultValue = "2025";
      validate(value: string): void { if (value !== "2025" && value !== "2024") throw new Error("tableau-version must be 2025 or 2024"); }
    })(),
    new (class extends StringParameter { name = "max-suggestions"; description = "Most worksheets the namespace suggests"; required = false; defaultValue = "25"; })(),
    new (class extends StringParameter { name = "min-score"; description = "Lowest score (0-1) of a suggested worksheet"; required = false; defaultValue = "0.5"; })(),
  ];
}

type Params = {
  "sml-dir": string;
  "model-name"?: string;
  "output-dir"?: string;
  tools?: string;
  "connection-file"?: string;
  "connection-name"?: string;
  "tableau-version"?: string;
  "max-suggestions"?: string;
  "min-score"?: string;
};
export type GenerateReportsFromSMLParams = Params;

export function parseTools(value: string | undefined): Tool[] {
  const list = (value ?? TOOLS.join(",")).split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
  const bad = list.filter((t) => !(TOOLS as readonly string[]).includes(t));
  if (bad.length) throw new Error(`Unknown tool(s): ${bad.join(", ")}. Use excel, powerbi, tableau.`);
  return [...new Set(list)] as Tool[];
}

/** A connections.yaml that points at a placeholder host: no credentials, no real environment. */
export function placeholderConnections(connectionName: string, catalog: string): string {
  return [
    "users:",
    "  report_user:",
    "    username: report_user",
    '    password: ""',
    "connections:",
    `  ${connectionName}:`,
    "    mdx:",
    "      url: https://atscale.example.com",
    "      user: report_user",
    "      organization_id: default",
    `      catalog_name: ${JSON.stringify(catalog)}`,
    "    sql:",
    "      dialect: postgres",
    "      server: atscale.example.com",
    "      port: 15432",
    "      database: atscale",
    `      schema: ${JSON.stringify(catalog)}`,
    "      user: report_user",
    "",
  ].join("\n");
}

/** A connections file's text with every password blanked, so none reaches a generated report. */
export function withoutPasswords(connectionsYaml: string): string {
  const strip = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.map(strip);
    if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, /^(password|pwd)$/i.test(k) ? "" : strip(x)]));
    return v;
  };
  return yaml.dump(strip(yaml.load(connectionsYaml)));
}

/** catalog.yml label (or unique_name), used as the placeholder catalog. */
function catalogLabel(smlDir: string): string {
  for (const f of ["catalog.yml", "catalog.yaml"]) {
    const p = path.join(smlDir, f);
    if (!fs.existsSync(p)) continue;
    const t = fs.readFileSync(p, "utf8");
    const m = t.match(/^label:\s*(.+)$/m) ?? t.match(/^unique_name:\s*(.+)$/m);
    if (m) return m[1].trim().replace(/^["']|["']$/g, "");
  }
  return path.basename(path.resolve(smlDir));
}

export type ToolCheck = { tool: Tool; file: string; ok: boolean; details: Record<string, unknown>; problems: string[] };

export async function checkExcel(file: string): Promise<ToolCheck> {
  const r: ToolCheck = { tool: "excel", file, ok: false, details: {}, problems: [] };
  if (!fs.existsSync(file) || fs.statSync(file).size === 0) { r.problems.push("workbook not written"); return r; }
  let zip: JSZip;
  try { zip = await JSZip.loadAsync(fs.readFileSync(file)); } catch (e) { r.problems.push(`not a valid xlsx: ${(e as Error).message}`); return r; }
  const names = Object.keys(zip.files);
  r.details.sheets = names.filter((n) => /^xl\/worksheets\/sheet\d+\.xml$/.test(n)).length;
  r.details.pivotTables = names.filter((n) => /^xl\/pivotTables\/pivotTable\d+\.xml$/.test(n)).length;
  r.details.charts = names.filter((n) => /^xl\/charts\/chart\d+\.xml$/.test(n)).length;
  for (const n of names.filter((n) => /\.(xml|rels)$/.test(n))) {
    const errs = xmlErrors(await zip.files[n].async("string"));
    if (errs.length) r.problems.push(`${n}: ${errs[0]}`);
  }
  const conn = zip.files["xl/connections.xml"] ? await zip.files["xl/connections.xml"].async("string") : "";
  if (/Password=[^;"&]+/i.test(conn)) r.problems.push("the workbook connection stores a password");
  r.ok = r.problems.length === 0;
  return r;
}

export function checkPowerBI(folder: string): ToolCheck {
  const r: ToolCheck = { tool: "powerbi", file: folder, ok: false, details: {}, problems: [] };
  const pbip = path.join(folder, `${path.basename(folder)}.pbip`);
  if (!fs.existsSync(pbip)) { r.problems.push("project (.pbip) not written"); return r; }
  const files: string[] = [];
  const walk = (d: string) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (/\.(json|pbir|pbism|pbip)$/.test(e.name)) files.push(p); } };
  walk(folder);
  let invalid = 0;
  for (const f of files) {
    try { JSON.parse(fs.readFileSync(f, "utf8").replace(/^﻿/, "")); }
    catch (e) { invalid++; if (invalid <= 5) r.problems.push(`${path.relative(folder, f)}: ${(e as Error).message}`); }
  }
  if (invalid > 5) r.problems.push(`... ${invalid - 5} more invalid JSON file(s)`);
  r.details.files = files.length;
  r.details.visuals = files.filter((f) => f.endsWith("visual.json")).length;
  r.details.pages = files.filter((f) => f.endsWith("page.json")).length;
  r.details.invalidJson = invalid;
  r.ok = r.problems.length === 0;
  return r;
}

export function checkTableau(file: string): ToolCheck {
  const r: ToolCheck = { tool: "tableau", file, ok: false, details: {}, problems: [] };
  if (!fs.existsSync(file) || fs.statSync(file).size === 0) { r.problems.push("workbook not written"); return r; }
  const t = fs.readFileSync(file, "utf8");
  const errs = xmlErrors(t);
  if (errs.length) { r.problems.push(`not well-formed XML: ${errs[0]}`); return r; }
  r.details.worksheets = (t.match(/<worksheet\s/g) ?? []).length;
  r.details.dashboards = (t.match(/<dashboard\s/g) ?? []).length;
  const measures = new Map<string, string>();
  for (const m of t.matchAll(/<column\b[^>]*>/g)) {
    const tag = m[0];
    if (!/\brole=['"]measure['"]/.test(tag)) continue;
    const name = (tag.match(/\bcaption=['"]([^'"]*)['"]/) ?? tag.match(/\bname=['"]([^'"]*)['"]/))?.[1] ?? "?";
    measures.set(name, tag.match(/\bdatatype=['"]([^'"]*)['"]/)?.[1] ?? "");
  }
  const nonNumeric = [...measures].filter(([, type]) => type !== "real" && type !== "integer").map(([n]) => n);
  r.details.measures = measures.size;
  if (nonNumeric.length) r.problems.push(`${nonNumeric.length} measure(s) not typed as numbers: ${nonNumeric.slice(0, 5).join(", ")}${nonNumeric.length > 5 ? ", ..." : ""}`);
  r.ok = r.problems.length === 0;
  return r;
}

export type ReportsCheck = {
  model: string;
  connection: "placeholder" | "file";
  steps: { step: string; ok: boolean; error?: string }[];
  checks: ToolCheck[];
  queries: { xmla: number | null; sql: number | null };
};

export function renderReportsCheck(c: ReportsCheck, outDir: string): string {
  const rel = (p: string) => path.relative(outDir, p) || ".";
  const lines = [
    `# Reports generated from SML: ${c.model}`,
    "",
    c.connection === "placeholder"
      ? "Connection: placeholder (atscale.example.com). Replace the host before opening the reports live."
      : "Connection: from the connections file given.",
    "",
    "## Steps",
    "",
    "| Step | Result |",
    "| --- | --- |",
    ...c.steps.map((s) => `| ${s.step} | ${s.ok ? "ok" : `failed: ${(s.error ?? "").replace(/\|/g, "\\|")}`} |`),
    "",
    "## Checks",
    "",
    "| Tool | Output | Result | Details |",
    "| --- | --- | --- | --- |",
    ...c.checks.map((k) => `| ${k.tool} | ${rel(k.file)} | ${k.ok ? "pass" : "FAIL"} | ${Object.entries(k.details).map(([a, b]) => `${a}: ${b}`).join(", ")} |`),
    "",
  ];
  const problems = c.checks.filter((k) => k.problems.length);
  if (problems.length) {
    lines.push("## Problems", "");
    for (const k of problems) for (const p of k.problems) lines.push(`- ${k.tool}: ${p}`);
    lines.push("");
  }
  lines.push("## Test queries", "", `XMLA: ${c.queries.xmla ?? "not written"}, SQL: ${c.queries.sql ?? "not written"}`, "");
  return lines.join("\n");
}

function countQueries(file: string): number | null {
  try {
    const q = JSON.parse(fs.readFileSync(file, "utf8"));
    if (Array.isArray(q)) return q.length;
    if (Array.isArray(q?.queries)) return q.queries.length;
    return Object.keys(q ?? {}).length;
  } catch { return null; }
}

export class GenerateReportsFromSMLOperation extends Operation<Params> {
  name = "generate-reports-from-sml";
  description = "Generate starter Excel, Power BI and Tableau reports and test queries from an SML model in one step, and check every output offline";
  parameters = new GenerateReportsFromSMLParamsSet();

  constructor(services: ServiceRegistry, logger: Logger) {
    super(services, logger);
  }

  async run(params: Params): Promise<void> {
    if (!params["connection-file"]) return this.generate(params);
    // The generators read the connection from a file: give them a password-free one outside the output folder.
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ps-utils-reports-"));
    try {
      const file = path.join(tmp, "connections.yaml");
      fs.writeFileSync(file, withoutPasswords(fs.readFileSync(path.resolve(params["connection-file"]), "utf8")), { encoding: "utf8", mode: 0o600 });
      await this.generate(params, file);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  }

  private async generate(params: Params, connectionFile?: string): Promise<void> {
    const smlDir = path.resolve(params["sml-dir"]);
    if (!fs.existsSync(smlDir)) throw new Error(`SML directory not found: ${smlDir}`);
    const outDir = path.resolve(params["output-dir"] ?? "output/reports");
    const tools = parseTools(params.tools);
    const connectionName = params["connection-name"] ?? "atscale";
    fs.mkdirSync(outDir, { recursive: true });

    const connFile = connectionFile ?? path.join(outDir, "connections.yaml");
    const connection: ReportsCheck["connection"] = connectionFile ? "file" : "placeholder";
    if (!connectionFile) fs.writeFileSync(connFile, placeholderConnections(connectionName, catalogLabel(smlDir)), "utf8");

    const modelFile = path.join(outDir, "model.yaml");
    const namespaceFile = path.join(outDir, "namespace.yaml");
    const check: ReportsCheck = { model: params["model-name"] ?? catalogLabel(smlDir), connection, steps: [], checks: [], queries: { xmla: null, sql: null } };
    const step = async (name: string, fn: () => unknown): Promise<boolean> => {
      try { await fn(); check.steps.push({ step: name, ok: true }); return true; }
      catch (e) { const error = (e as Error).message; this.logger.error(`${name} failed: ${error}`); check.steps.push({ step: name, ok: false, error }); return false; }
    };
    const s = this.services, l = this.logger;
    const model = params["model-name"] ? { "model-name": params["model-name"] } : {};

    const ready =
      (await step("extract-model-from-sml", () => new ExtractModelFromSMLOperation(s, l).run({ "sml-dir": smlDir, ...model, "connection-name": connectionName, "output-model-file": modelFile }))) &&
      (await step("generate-namespace-from-model", () => new GenerateNamespaceFromModelOperation(s, l).run({
        "model-file": modelFile, "max-suggestions": params["max-suggestions"] ?? "25", "min-score": params["min-score"] ?? "0.5", "output-file": namespaceFile,
      } as never)));

    if (ready) {
      const base = { "namespace-file": namespaceFile, "model-file": modelFile, "connection-file": connFile, "connection-name": connectionName };
      const stem = (check.model.replace(/[^A-Za-z0-9 _-]+/g, "").trim().replace(/\s+/g, "_")) || "model";
      if (tools.includes("excel")) {
        const f = path.join(outDir, "excel", `${stem}.xlsx`);
        fs.mkdirSync(path.dirname(f), { recursive: true });
        await step("generate-excel-from-namespace", () => new GenerateExcelFromNamespaceOperation(s, l).run({ ...base, "target-file": f } as never));
        check.checks.push(await checkExcel(f));
      }
      if (tools.includes("powerbi")) {
        const d = path.join(outDir, "powerbi", stem);
        await step("generate-powerbi-from-namespace", () => new GeneratePowerBIFromNamespaceOperation(s, l).run({ ...base, "target-folder": d } as never));
        check.checks.push(checkPowerBI(d));
      }
      if (tools.includes("tableau")) {
        const f = path.join(outDir, "tableau", `${stem}.twb`);
        await step("generate-tableau-from-namespace", () => new GenerateTableauFromNamespaceOperation(s, l).run({ ...base, "target-file": f, "tableau-version": params["tableau-version"] ?? "2025" } as never));
        check.checks.push(checkTableau(f));
      }
    }

    const xmla = path.join(outDir, "queries", "xmla.json"), sql = path.join(outDir, "queries", "sql.json");
    fs.mkdirSync(path.dirname(xmla), { recursive: true });
    await step("generate-queries-from-sml", () => new GenerateQueriesFromSMLOperation(s, l).run({ "sml-dir": smlDir, ...model, "xmla-output-file": xmla, "sql-output-file": sql } as never));
    check.queries = { xmla: countQueries(xmla), sql: countQueries(sql) };

    fs.writeFileSync(path.join(outDir, "REPORTS_CHECK.md"), renderReportsCheck(check, outDir), "utf8");
    fs.writeFileSync(path.join(outDir, "reports-check.json"), JSON.stringify(check, null, 2) + "\n", "utf8");

    const failedSteps = check.steps.filter((x) => !x.ok).length;
    const failedChecks = check.checks.filter((x) => !x.ok).length;
    this.logger.info(`GenerateReportsFromSML: ${check.checks.length - failedChecks}/${check.checks.length} report(s) passed the checks; ${failedSteps} step(s) failed. See ${path.join(outDir, "REPORTS_CHECK.md")}`);
    if (failedSteps) throw new Error(`${failedSteps} step(s) failed: ${check.steps.filter((x) => !x.ok).map((x) => x.step).join(", ")}`);
    if (failedChecks) throw new Error(`${failedChecks} report(s) failed the checks: ${check.checks.filter((x) => !x.ok).map((x) => x.tool).join(", ")}. See ${path.join(outDir, "REPORTS_CHECK.md")}`);
  }
}
