import fs from "fs";
import os from "os";
import path from "path";
import { fileURLToPath } from "url";
import JSZip from "jszip";
import { afterAll, describe, expect, it } from "vitest";
import { buildLogger } from "../../logging.js";
import { buildServiceRegistry } from "../../services/index.js";
import {
  DEFAULT_REBIND_OPTIONS, loadAtScaleTargets, loadOverrides, rebindPbix, redactConnection, renderBeforeAfterMarkdown,
} from "../rebind-powerbi-to-atscale/pbix-rebinder.js";
import { levelPositions, rebindExcel, renderMdxMappingCsv, renderMdxReportMarkdown, resolveMdxNames } from "../rebind-excel-to-atscale/mdx-rebinder.js";
import { attr, setAttr } from "../rebind-excel-to-atscale/xml-text.js";
import { GenerateReportsFromSMLOperation, withoutPasswords } from "../generate-reports-from-sml/GenerateReportsFromSMLOperation.js";

const dirs: string[] = [];
const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), "rebind-fixes-")); dirs.push(d); return d; };
afterAll(() => { for (const d of dirs) fs.rmSync(d, { recursive: true, force: true }); });

/** The dimension has the same name as the SSAS table it is built on: "Orders". */
const sml = tmp();
for (const [f, s] of Object.entries({
  "ds.yml": "unique_name: orders\nobject_type: dataset\ntable: Orders\ncolumns:\n- name: region\n- name: city\n- name: zone\n- name: amount\n",
  "dim.yml": [
    "unique_name: Orders", "object_type: dimension", "level_attributes:",
    "- {unique_name: Region Attr, dataset: orders, key_columns: [region]}", "- {unique_name: City Attr, dataset: orders, key_columns: [city]}",
    "hierarchies:", "- unique_name: Geo", "  levels:", "  - unique_name: Region Attr", "    secondary_attributes:",
    "    - {unique_name: Zone Attr, dataset: orders, key_columns: [zone]}", "  - unique_name: City Attr", "",
  ].join("\n"),
  "metric.yml": "unique_name: Total Amount\nobject_type: metric\ncalculation_method: sum\ndataset: orders\ncolumn: amount\n",
  "model.yml": "unique_name: m\nobject_type: model\ndimensions: [Orders]\nmetrics:\n- unique_name: Total Amount\n",
})) fs.writeFileSync(path.join(sml, f), s);

const opts = { ...DEFAULT_REBIND_OPTIONS, nameSource: "unique_name" as const };
const targets = loadAtScaleTargets(sml, undefined, opts);
const levelPos = levelPositions(sml, opts);
const conn = { server: "https://atscale.example.com/engine/xmla", catalog: "c", cube: "m", connectionType: "analysisServicesDatabaseLive" };
const overrides = (...rows: string[]) => {
  const f = path.join(tmp(), "o.csv");
  fs.writeFileSync(f, ["source_entity,kind,source_property,target_entity,target_hierarchy,target_property", ...rows].join("\n"));
  return loadOverrides(f);
};

const col = (Property: string) => ({ Column: { Expression: { SourceRef: { Source: "o" } }, Property } });
async function rebind(select: object[], ov?: ReturnType<typeof overrides>, cs = "Data Source=old") {
  const zip = new JSZip();
  const query = { Version: 2, From: [{ Name: "o", Entity: "Orders", Type: 0 }], Select: select };
  zip.file("Report/Layout", Buffer.from(JSON.stringify({ sections: [{ displayName: "P", visualContainers: [{ config: JSON.stringify({ name: "v", singleVisual: { visualType: "tableEx", prototypeQuery: query } }) }] }] }), "utf16le"));
  zip.file("Connections", JSON.stringify({ Connections: [{ ConnectionString: cs }] }));
  const { output, result } = await rebindPbix(await zip.generateAsync({ type: "uint8array" }), targets, opts, conn, undefined, ov);
  const layout = JSON.parse((await (await JSZip.loadAsync(output)).file("Report/Layout")!.async("nodebuffer")).toString("utf16le"));
  return { result, query: JSON.parse(layout.sections[0].visualContainers[0].config).singleVisual.prototypeQuery };
}

describe("Power BI: a dimension named like its SSAS table", () => {
  it("rebinds the table's fields, on one source per entity", async () => {
    const { result, query } = await rebind([col("region"), col("Nope")]);
    expect(result.resolutions.map((r) => r.status)).toEqual(["rebound", "unresolved"]);
    expect(query.Select[0].HierarchyLevel.Level).toBe("Region Attr");
    expect(query.From).toEqual([{ Name: "o", Entity: "Orders", Type: 0 }]);
    expect(result.validationErrors).toEqual([]);
  });
  it("applies an override, and keeps a field that is really in the model", async () => {
    const { result } = await rebind([col("region"), col("Zone Attr")], overrides("Orders,column,region,Orders,Geo,City Attr"));
    expect(result.resolutions.map((r) => r.status)).toEqual(["override", "unchanged"]);
    expect(result.resolutions[0].target?.property).toBe("City Attr");
  });
  it("warns about a column the visual aggregates itself", async () => {
    const { result } = await rebind([{ Aggregation: { Expression: col("region"), Function: 0 } }]);
    expect(result.resolutions[0].warnings.join()).toMatch(/use a measure instead/);
    expect((await rebind([col("region")])).result.resolutions[0].warnings).toEqual([]);
  });
});

describe("credentials", () => {
  it("are hidden in connection strings and XMLA URLs", () => {
    expect(redactConnection('Data Source=s;User ID=me;Password="a;b";Initial Catalog=c')).toBe("Data Source=s;User ID=<redacted>;Password=<redacted>;Initial Catalog=c");
    expect(redactConnection("https://h/engine/xmla/abc123")).toBe("https://h/engine/xmla/<token>");
    expect(redactConnection("http://h:10502/xmla/default/abc123")).toBe("http://h:10502/xmla/default/<token>");
    expect(redactConnection("https://h/engine/xmla;Cube=m")).toBe("https://h/engine/xmla;Cube=m");
  });
  it("do not reach the Power BI report", async () => {
    const { result } = await rebind([col("region")], undefined, "Data Source=old;Password=FAKE-SECRET");
    expect(renderBeforeAfterMarkdown("a.pbix", "b.pbix", result)).not.toContain("FAKE-SECRET");
  });
  it("are blanked in a connections file", () => {
    const y = withoutPasswords("users:\n  u:\n    username: u\n    password: FAKE-SECRET\nconnections:\n  a:\n    sql: {port: 15432}\n");
    expect(y).not.toContain("FAKE-SECRET");
    expect(y).toContain("port: 15432");
  });
});

const H = (name: string, extra = "") => `<cacheHierarchy uniqueName="${name}" caption="x" dimensionUniqueName="[orders]" count="2"${extra}/>`;
/** Positions: 0 other table, 1 region, 2 city, 3 a measure. `fields` and `axes` say which a pivot uses. */
async function workbook(fields: number[], axes: number[], cs = "Provider=MSOLAP.8;Data Source=old") {
  const z = new JSZip();
  z.file("xl/connections.xml", `<connections><connection id="1" name="c"><dbPr connection="${cs}" command="Model"/></connection></connections>`);
  z.file("xl/pivotCache/pivotCacheDefinition1.xml", `<pivotCacheDefinition><cacheFields count="${fields.length}">${fields.map((h) => `<cacheField name="f" hierarchy="${h}" level="1"/>`).join("")}</cacheFields>`
    + `<cacheHierarchies count="4"><cacheHierarchy uniqueName="[Other].[x]" dimensionUniqueName="[Other]"/>${H("[orders].[region]")}${H("[orders].[city]")}<cacheHierarchy uniqueName="[Measures].[Old Sales]" measure="1"/></cacheHierarchies>`
    + `<dimensions count="3"><dimension measure="1" name="Measures" uniqueName="[Measures]" caption="Measures"/><dimension name="orders" uniqueName="[orders]" caption="orders"/><dimension name="Other" uniqueName="[Other]" caption="Other"/></dimensions>`
    + `<maps count="2"><map measureGroup="0" dimension="1"/><map measureGroup="0" dimension="2"/></maps></pivotCacheDefinition>`);
  z.file("xl/pivotTables/pivotTable1.xml", `<pivotTableDefinition name="Pivot A"><pivotHierarchies count="4"><pivotHierarchy/><pivotHierarchy/><pivotHierarchy/><pivotHierarchy dragToData="1"/></pivotHierarchies><rowHierarchiesUsage count="${axes.length}">${axes.map((h) => `<rowHierarchyUsage hierarchyUsage="${h}"/>`).join("")}</rowHierarchiesUsage></pivotTableDefinition>`);
  z.file("xl/pivotTables/_rels/pivotTable1.xml.rels", `<Relationships><Relationship Id="rId1" Target="../pivotCache/pivotCacheDefinition1.xml"/></Relationships>`);
  return z.generateAsync({ type: "uint8array" });
}
async function rebindBook(bytes: Uint8Array, ov?: ReturnType<typeof overrides>) {
  const { output, result } = await rebindExcel(bytes, targets, opts, conn, undefined, ov, levelPos);
  const z = await JSZip.loadAsync(output);
  return { result, cache: await z.file("xl/pivotCache/pivotCacheDefinition1.xml")!.async("string"), pivot: await z.file("xl/pivotTables/pivotTable1.xml")!.async("string"), connections: await z.file("xl/connections.xml")!.async("string") };
}

describe("Excel pivot caches", () => {
  it("merges hierarchies that became one and renumbers every position", async () => {
    const { cache, pivot, result } = await rebindBook(await workbook([2, 3], [2, -2]));
    expect([...cache.matchAll(/<cacheHierarchy uniqueName="([^"]*)"/g)].map((m) => m[1])).toEqual(["[Other].[x]", "[Orders].[Geo]", "[Measures].[Old Sales]"]);
    expect(cache).toContain('<cacheHierarchies count="3">');
    expect([...cache.matchAll(/hierarchy="(\d+)"/g)].map((m) => m[1])).toEqual(["1", "2"]);
    expect(pivot).toContain('<pivotHierarchies count="3"><pivotHierarchy/><pivotHierarchy/><pivotHierarchy dragToData="1"/>');
    expect([...pivot.matchAll(/hierarchyUsage="(-?\d+)"/g)].map((m) => m[1])).toEqual(["1", "-2"]);
    expect(result.conflicts).toEqual([]);
    expect(result.invalidXml).toEqual([]);
  });
  it("renames the owning dimension everywhere", async () => {
    const { cache } = await rebindBook(await workbook([1], [1]));
    expect(cache).not.toContain("[orders]");
    expect(cache).toContain('<dimension name="Orders" uniqueName="[Orders]" caption="Orders"/>');
    expect(cache).toContain('<maps count="2"><map measureGroup="0" dimension="1"/><map measureGroup="0" dimension="2"/></maps>');
  });
  it("keeps both and reports it when a pivot uses two fields that became one hierarchy", async () => {
    const { cache, result } = await rebindBook(await workbook([1, 2], [1, 2]));
    expect(cache).toContain('<cacheHierarchies count="4">');
    expect(result.conflicts).toEqual([expect.stringMatching(/^Pivot A: \[orders\]\.\[region\] and \[orders\]\.\[city\].*rebuild/)]);
    expect(renderMdxReportMarkdown("a", "b", result, conn, "unique_name")).toContain("## Pivots to rebuild");
  });
});

describe("Excel overrides and connections", () => {
  it("applies the mapping CSV's own row for a measure, whose source_entity is blank", async () => {
    const bytes = await workbook([3], []);
    const row = renderMdxMappingCsv((await rebindBook(bytes)).result).split("\n").find((l) => l.includes("Old Sales"))!;
    expect(row).toMatch(/^,measure,Old Sales,,,,unresolved/);
    const { cache } = await rebindBook(bytes, overrides(row.replace(",,,,", ",CubeMeasures,,Total Amount,")));
    expect(cache).toContain('uniqueName="[Measures].[Total Amount]"');
  });
  it("writes a whole hierarchy as a hierarchy when it is mapped by an override", () => {
    const source = new Map([["orders|H|L", { levelColumn: "nope", levelIndex: 1, topColumn: "nope" }]]);
    const r = resolveMdxNames(["[orders].[H]"], targets, opts, levelPos, source, overrides("orders,hierarchy,H,Orders,Geo,Region Attr"));
    expect(r.get("[orders].[H]")!.targetName).toBe("[Orders].[Geo]");
  });
  it("reads a connection string with an apostrophe, and hides its password in the report", async () => {
    const { result, connections } = await rebindBook(await workbook([1], [1], "Provider=MSOLAP.8;Password=FAKE-SECRET;Data Source=old;Initial Catalog=Bob's Cube"));
    expect(result.olap).toBe(true);
    expect(connections).toContain("Initial Catalog=c");
    expect(renderMdxReportMarkdown("a", "b", result, conn, "unique_name")).not.toContain("FAKE-SECRET");
    expect(attr(setAttr("<a x='1'/>", "x", "Bob's \"q\""), "x")).toBe("Bob's \"q\"");
  });
});

describe("generate-reports-from-sml", () => {
  const SAMPLE = fileURLToPath(new URL("../../../resources/verticals/sml/government", import.meta.url));
  it("keeps the connections file and its password out of the output", async () => {
    const d = tmp(), out = path.join(d, "out"), file = path.join(d, "c.yaml");
    fs.writeFileSync(file, "users:\n  u: {username: u, password: FAKE-SECRET}\nconnections:\n  atscale:\n    mdx: {url: 'https://atscale.example.com', user: u, organization_id: default, catalog_name: c}\n    sql: {dialect: postgres, server: atscale.example.com, port: 15432, database: atscale, schema: c, user: u}\n");
    await new GenerateReportsFromSMLOperation(await buildServiceRegistry(), buildLogger({})).run({ "sml-dir": SAMPLE, "output-dir": out, tools: "excel", "connection-file": file });
    expect(fs.existsSync(path.join(out, "connections.yaml"))).toBe(false);
    expect(JSON.parse(fs.readFileSync(path.join(out, "reports-check.json"), "utf8")).checks[0].problems).toEqual([]);
    const z = await JSZip.loadAsync(fs.readFileSync(path.join(out, "excel", fs.readdirSync(path.join(out, "excel"))[0])));
    expect(await z.file("xl/connections.xml")!.async("string")).not.toContain("FAKE-SECRET");
  }, 120_000);
});

describe("VS Code menu", () => {
  it("puts a right-clicked report or folder in rebind-reports-to-atscale's reports parameter", () => {
    const f = fileURLToPath(new URL("../../../vscode-extension/media/operations.manifest.json", import.meta.url));
    expect(JSON.parse(fs.readFileSync(f, "utf8")).operations["rebind-reports-to-atscale"].targetParam).toEqual({ file: "reports", folder: "reports" });
  });
});
