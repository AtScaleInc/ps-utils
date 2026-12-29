import fs from "fs";
import os from "os";
import path from "path";
import { fileURLToPath } from "url";
import { afterEach, describe, expect, it } from "vitest";
import { buildServiceRegistry } from "../../services/index.js";
import { buildLogger } from "../../logging.js";
import {
  GenerateReportsFromSMLOperation,
  checkPowerBI,
  checkTableau,
  parseTools,
  placeholderConnections,
  renderReportsCheck,
} from "../generate-reports-from-sml/GenerateReportsFromSMLOperation.js";
import { measureResultType } from "../extract-model-from-sml/ExtractModelFromSMLOperation.js";

const SAMPLE_SML = fileURLToPath(new URL("../../../resources/verticals/sml/government", import.meta.url));
const tempDirs: string[] = [];
const tmp = (prefix: string) => { const d = fs.mkdtempSync(path.join(os.tmpdir(), prefix)); tempDirs.push(d); return d; };

afterEach(() => { for (const d of tempDirs.splice(0)) fs.rmSync(d, { recursive: true, force: true }); });

describe("measureResultType", () => {
  it("types every count as an integer, whatever the column", () => {
    expect(measureResultType("count", "STRING")).toBe("INT8");
    expect(measureResultType("count distinct", "DATE")).toBe("INT8");
    expect(measureResultType("count non-null", "TIMESTAMP")).toBe("INT8");
  });
  it("keeps the column type for min/max and a numeric type for sum/avg", () => {
    expect(measureResultType("minimum", "DATE")).toBe("DATE");
    expect(measureResultType("sum", "DECIMAL(18,2)")).toBe("DECIMAL(18,2)");
    expect(measureResultType("average", "STRING")).toBe("FLOAT64");
    expect(measureResultType(undefined, undefined)).toBe("FLOAT64");
  });
});

describe("generate-reports-from-sml helpers", () => {
  it("parses and validates the tools list", () => {
    expect(parseTools("Excel, tableau,excel")).toEqual(["excel", "tableau"]);
    expect(parseTools(undefined)).toEqual(["excel", "powerbi", "tableau"]);
    expect(() => parseTools("excel,qlik")).toThrow(/qlik/);
  });

  it("writes a placeholder connection with no password and no real host", () => {
    const y = placeholderConnections("atscale", "Sales Catalog");
    expect(y).toContain("atscale.example.com");
    expect(y).toContain('catalog_name: "Sales Catalog"');
    expect(y).toContain('password: ""');
  });

  it("flags invalid Power BI JSON and non-numeric Tableau measures", () => {
    const d = tmp("reports-check-");
    const pbi = path.join(d, "proj");
    fs.mkdirSync(path.join(pbi, "proj.Report"), { recursive: true });
    fs.writeFileSync(path.join(pbi, "proj.pbip"), "{}");
    fs.writeFileSync(path.join(pbi, "proj.Report", "visual.json"), '{"type": "Categorical",\n}');
    const p = checkPowerBI(pbi);
    expect(p.ok).toBe(false);
    expect(p.details.invalidJson).toBe(1);

    const twb = path.join(d, "w.twb");
    fs.writeFileSync(twb, "<workbook><datasources><datasource><column caption='Count Orders' datatype='string' role='measure' name='[x]'/><column caption='Sales' datatype='real' role='measure' name='[y]'/></datasource></datasources></workbook>");
    const t = checkTableau(twb);
    expect(t.ok).toBe(false);
    expect(t.problems[0]).toContain("Count Orders");
    expect(t.problems[0]).not.toContain("Sales");

    const md = renderReportsCheck({ model: "M", connection: "placeholder", steps: [{ step: "a", ok: true }], checks: [p, t], queries: { xmla: 3, sql: null } }, d);
    expect(md).toContain("| powerbi | proj | FAIL |");
    expect(md).toContain("XMLA: 3, SQL: not written");
  });
});

describe("GenerateReportsFromSMLOperation", () => {
  it("generates Excel, Power BI and Tableau reports and test queries that all pass the checks", async () => {
    const out = tmp("generate-reports-");
    const op = new GenerateReportsFromSMLOperation(await buildServiceRegistry(), buildLogger({}));
    await op.run({ "sml-dir": SAMPLE_SML, "output-dir": out });

    const check = JSON.parse(fs.readFileSync(path.join(out, "reports-check.json"), "utf8"));
    expect(check.connection).toBe("placeholder");
    expect(check.steps.every((s: { ok: boolean }) => s.ok)).toBe(true);
    expect(check.checks.map((c: { tool: string }) => c.tool)).toEqual(["excel", "powerbi", "tableau"]);
    for (const c of check.checks) expect(c.problems).toEqual([]);
    expect(check.queries.xmla).toBeGreaterThan(0);
    expect(fs.readFileSync(path.join(out, "connections.yaml"), "utf8")).toContain("atscale.example.com");
    expect(fs.existsSync(path.join(out, "REPORTS_CHECK.md"))).toBe(true);
  }, 120_000);

  it("generates only the tools asked for", async () => {
    const out = tmp("generate-reports-");
    const op = new GenerateReportsFromSMLOperation(await buildServiceRegistry(), buildLogger({}));
    await op.run({ "sml-dir": SAMPLE_SML, "output-dir": out, tools: "tableau" });
    const check = JSON.parse(fs.readFileSync(path.join(out, "reports-check.json"), "utf8"));
    expect(check.checks.map((c: { tool: string }) => c.tool)).toEqual(["tableau"]);
    expect(fs.existsSync(path.join(out, "excel"))).toBe(false);
  }, 120_000);
});
