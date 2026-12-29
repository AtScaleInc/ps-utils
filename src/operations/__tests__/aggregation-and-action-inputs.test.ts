import fs from "fs";
import os from "os";
import path from "path";
import { fileURLToPath } from "url";
import { load } from "js-yaml";
import { afterAll, describe, expect, it } from "vitest";
import { buildLogger } from "../../logging.js";
import { buildServiceRegistry } from "../../services/index.js";
import { ExtractModelFromSMLOperation, aggregationOf } from "../extract-model-from-sml/ExtractModelFromSMLOperation.js";
import { toAggType } from "../model-yaml-reader.js";
import { convertTabularToSml, normalizeTmsl } from "../generate-sml-from-tabular/tabular-converter.js";

const repoFile = (p: string) => fileURLToPath(new URL(`../../../${p}`, import.meta.url));
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "aggregation-"));
afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));

describe("aggregation of an SML metric", () => {
  it("knows every calculation_method in the SML specification", () => {
    const doc = fs.readFileSync(repoFile("resources/sml-reference/metric.md"), "utf8");
    const section = doc.split("## calculation_method")[1].split("The calculation method you can use")[0];
    const methods = [...section.matchAll(/^- `([^`]+)`/gm)].map((m) => m[1]);
    expect(methods).toContain("count distinct");
    expect(methods.filter((m) => !aggregationOf(m))).toEqual([]);
  });
  it("never treats a distinct count or a statistic as a sum", () => {
    for (const m of ["count distinct", "estimated count distinct", "percentile", "stddev_pop", "var_samp"]) {
      expect(aggregationOf(m)).not.toBe("sum");
      expect(toAggType(aggregationOf(m)!)).not.toBe("SUM");
    }
    expect(aggregationOf(undefined)).toBe("sum");
    expect(aggregationOf("made up")).toBeUndefined();
  });
  it("writes countd to model.yaml", async () => {
    fs.mkdirSync(path.join(dir, "models")); fs.mkdirSync(path.join(dir, "metrics"));
    fs.writeFileSync(path.join(dir, "models", "m.yml"), "unique_name: m\nobject_type: model\nlabel: M\nmetrics:\n  - unique_name: Customers\n");
    fs.writeFileSync(path.join(dir, "metrics", "c.yml"), "unique_name: Customers\nobject_type: metric\nlabel: Customers\ncalculation_method: count distinct\ndataset: d\ncolumn: customer_id\n");
    const out = path.join(dir, "model.yaml");
    await new ExtractModelFromSMLOperation(await buildServiceRegistry(), buildLogger({})).run({ "sml-dir": dir, "output-model-file": out } as never);
    const m = (load(fs.readFileSync(out, "utf8")) as any).M;
    expect(m.sql.columns.Customers).toMatchObject({ aggregation: "countd", data_type: "INT8" });
    expect(m.mdx.metrics[0].agg_type_string).toBe("countd");
  });
});

describe("generate-sml-from-tabular", () => {
  it("fails when no table has a relationship, instead of returning an empty model", () => {
    const tmsl = normalizeTmsl({ model: { tables: [{ name: "Sales", columns: [], measures: [{ name: "M", expression: "SUM([a])" }] }] } });
    expect(() => convertTabularToSml(tmsl, { warehouse: "Snowflake", database: "d", schema: "s", modelName: "m" } as never)).toThrow(/none of the 1 table\(s\).*relationship/);
  });
});

describe("action.yml", () => {
  // js-yaml rejects a mapping with a repeated key.
  const text = fs.readFileSync(repoFile("action.yml"), "utf8");
  it("defines every input once", () => expect(() => load(text)).not.toThrow());
  it("uses only inputs that are defined", () => {
    const inputs = Object.keys((load(text) as any).inputs);
    expect([...new Set([...text.matchAll(/inputs\.([a-z][a-z0-9-]*)/g)].map((m) => m[1]))].filter((n) => !inputs.includes(n))).toEqual([]);
  });
});
