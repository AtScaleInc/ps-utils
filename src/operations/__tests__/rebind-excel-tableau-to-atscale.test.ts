import fs from "fs";
import os from "os";
import path from "path";
import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { DEFAULT_REBIND_OPTIONS, loadAtScaleTargets, loadSourceColumns, resolveField } from "../rebind-powerbi-to-atscale/pbix-rebinder.js";
import {
  levelPositions,
  mdxName,
  parseMdxName,
  rebindExcel,
  rebindTableau,
  renderMdxMappingCsv,
  resolveMdxNames,
  xmlErrors,
} from "../rebind-excel-to-atscale/mdx-rebinder.js";
import { reportFiles, renderRebindSummary } from "../rebind-reports-to-atscale/RebindReportsToAtScaleOperation.js";
import type { ReportSummary } from "../rebind-excel-to-atscale/rebind-context.js";

const tmp = (p: string) => fs.mkdtempSync(path.join(os.tmpdir(), p));

/** Synthetic SML: one dataset, a two-level Geo hierarchy and a one-level order hierarchy, two measures. */
function smlDir(): string {
  const dir = tmp("rebind-mdx-sml-");
  const w = (p: string, s: string) => { fs.mkdirSync(path.dirname(path.join(dir, p)), { recursive: true }); fs.writeFileSync(path.join(dir, p), s); };
  w("catalog.yml", "unique_name: sales_cat\nobject_type: catalog\nlabel: Sales\nversion: 1.0\n");
  w("datasets/orders.yml", ["unique_name: orders", "object_type: dataset", "label: orders", "connection_id: c", "table: Orders", "columns:",
    "- name: orderno", "  data_type: string", "- name: region", "  data_type: string", "- name: city", "  data_type: string", "- name: amount", "  data_type: decimal", ""].join("\n"));
  w("dimensions/order.yml", ["unique_name: Order Dimension", "object_type: dimension", "label: Order", "level_attributes:",
    "- unique_name: Order Region", "  label: Region", "  dataset: orders", "  key_columns: [region]", "  name_column: region",
    "- unique_name: Order City", "  label: City", "  dataset: orders", "  key_columns: [city]", "  name_column: city",
    "- unique_name: Order Number", "  label: Order Number", "  dataset: orders", "  key_columns: [orderno]", "  name_column: orderno",
    "hierarchies:", "- unique_name: Geo", "  levels:", "  - unique_name: Order Region", "  - unique_name: Order City",
    "- unique_name: Order H", "  levels:", "  - unique_name: Order Number", ""].join("\n"));
  w("metrics/count.yml", "unique_name: Count Orders\nobject_type: metric\nlabel: Count Orders\ncalculation_method: count non-null\ndataset: orders\ncolumn: orderno\n");
  w("metrics/sr.yml", "unique_name: Sales & Returns\nobject_type: metric\nlabel: Sales & Returns\ncalculation_method: sum\ndataset: orders\ncolumn: amount\n");
  w("models/m.yml", ["unique_name: sales_model", "object_type: model", "label: Sales", "dimensions: [Order Dimension]",
    "metrics:", "- unique_name: Count Orders", "- unique_name: Sales & Returns", ""].join("\n"));
  return dir;
}

/** Synthetic SSAS Tabular export (TMSL createOrReplace) with a user hierarchy Geography > Region > City. */
function tabularFile(): string {
  const f = path.join(tmp("rebind-mdx-tmsl-"), "model.xmla");
  fs.writeFileSync(f, JSON.stringify({ createOrReplace: { database: { name: "Sales", model: { tables: [{
    name: "Orders",
    columns: [{ name: "Order No", sourceColumn: "ORDERNO" }, { name: "Region", sourceColumn: "REGION" }, { name: "City", sourceColumn: "CITY" }],
    hierarchies: [{ name: "Geography", levels: [{ name: "Region", ordinal: 0, column: "Region" }, { name: "City", ordinal: 1, column: "City" }] }],
  }] } } } }));
  return f;
}

const opts = { ...DEFAULT_REBIND_OPTIONS, nameSource: "unique_name" as const };
const sml = smlDir();
const targets = loadAtScaleTargets(sml, undefined, opts);
const levelPos = levelPositions(sml, opts);
const source = loadSourceColumns(tabularFile());

const CONN = "Provider=MSOLAP.8;Integrated Security=SSPI;Data Source=SSAS-SERVER;Initial Catalog=Sales";
async function excelFile(olap = true): Promise<Uint8Array> {
  const z = new JSZip();
  z.file("[Content_Types].xml", "<?xml version=\"1.0\"?><Types xmlns=\"http://schemas.openxmlformats.org/package/2006/content-types\"/>");
  if (olap) z.file("xl/connections.xml", `<?xml version="1.0"?><connections xmlns="m"><connection id="1" name="Sales SSAS" type="5"><dbPr connection="${CONN}" command="Model" commandType="1"/></connection></connections>`);
  z.file("xl/pivotCache/pivotCacheDefinition1.xml", `<?xml version="1.0"?><pivotCacheDefinition xmlns="m"><cacheFields count="1"><cacheField name="[Orders].[Geography].[City]" hierarchy="1" level="2"/></cacheFields><cacheHierarchies count="4"><cacheHierarchy uniqueName="[Orders].[Order No]" caption="Order No" attribute="1"/><cacheHierarchy uniqueName="[Orders].[Geography]" caption="Geography"/><cacheHierarchy uniqueName="[Measures].[Sales &amp; Returns]" measure="1"/><cacheHierarchy uniqueName="[Measures].[Not In Model]" measure="1"/></cacheHierarchies></pivotCacheDefinition>`);
  z.file("xl/slicerCaches/slicerCache1.xml", `<?xml version="1.0"?><slicerCacheDefinition xmlns="x" sourceName="[Orders].[Geography]"><data><olap><levels><level uniqueName="[Orders].[Geography].[City]"/></levels><selections><selection n="[Orders].[Geography].[City].&amp;[North]"/></selections></olap></data></slicerCacheDefinition>`);
  z.file("xl/worksheets/sheet1.xml", `<?xml version="1.0"?><worksheet xmlns="m"><sheetData><row r="1"><c r="A1" t="str"><f>CUBEVALUE("Sales SSAS","[Measures].[Count Orders]","[Orders].[City].&amp;[North]")</f></c></row></sheetData></worksheet>`);
  return z.generateAsync({ type: "uint8array" });
}

const TWB = `<?xml version='1.0' encoding='utf-8' ?>
<workbook version='18.1'><datasources><datasource caption='Sales (SSAS)' name='msolap.0abc'>
<connection authentication='sspi' class='msolap' cube='Model' dbname='Sales' server='SSAS-SERVER' />
<column caption='Count Orders' name='[Measures].[Count Orders]' role='measure' />
<column caption='City' name='[Orders].[Geography].[City]' role='dimension' />
</datasource></datasources><worksheets><worksheet name='By city'><table>
<rows>[msolap.0abc].[Orders].[Geography].[City]</rows><cols>[msolap.0abc].[Measures].[Count Orders]</cols>
</table></worksheet></worksheets></workbook>`;

describe("MDX names", () => {
  it("parses brackets, escaped ] and member keys, and writes them back", () => {
    expect(parseMdxName("[A]]b].[c].&[1]")).toEqual([{ amp: false, value: "A]b" }, { amp: false, value: "c" }, { amp: true, value: "1" }]);
    expect(parseMdxName("not [a name]")).toEqual([]);
    expect(mdxName("A]b", "c")).toBe("[A]]b].[c]");
  });
});

describe("SSAS hierarchy levels", () => {
  it("resolves a Power BI level field through the level's column", () => {
    const r = resolveField({ entity: "Orders", kind: "level", property: "Geography|City" }, targets, opts, source);
    expect(r.target).toEqual({ entity: "Order Dimension", kind: "level", hierarchy: "Geo", property: "Order City" });
    expect(r.warnings).toEqual([]);
  });
  it("reads several source models, the first one winning a shared table", () => {
    const dir = tmp("rebind-mdx-two-");
    fs.copyFileSync(tabularFile(), path.join(dir, "a.xmla"));
    fs.writeFileSync(path.join(dir, "b.bim"), JSON.stringify({ model: { tables: [{ name: "Orders", columns: [{ name: "Region", sourceColumn: "OTHER" }] }, { name: "Extra", columns: [{ name: "X" }] }] } }));
    const m = loadSourceColumns(dir);
    expect(m.get("Orders|Region")).toEqual({ source: "REGION" });
    expect(m.has("Extra|X")).toBe(true);
  });
});

describe("resolving MDX names", () => {
  const res = resolveMdxNames([
    "[Measures].[Count Orders]", "[Orders].[Order No]", "[Orders].[City]", "[Orders].[Geography]",
    "[Orders].[Geography].[City].&[North]", "[Measures].[Not In Model]",
  ], targets, opts, levelPos, source);
  const t = (n: string) => res.get(n)!;
  it("keeps a measure that has the same name", () => expect(t("[Measures].[Count Orders]").status).toBe("unchanged"));
  it("maps an attribute hierarchy to the AtScale hierarchy holding its level", () => {
    expect(t("[Orders].[Order No]").targetName).toBe("[Order Dimension].[Order H]");
    expect(t("[Orders].[City]").targetName).toBe("[Order Dimension].[Geo]");
    expect(t("[Orders].[City]").warnings[0]).toMatch(/starts at level Order Region/);
  });
  it("maps a user hierarchy, and a level member with a key warning", () => {
    expect(t("[Orders].[Geography]").targetName).toBe("[Order Dimension].[Geo]");
    expect(t("[Orders].[Geography].[City].&[North]").targetName).toBe("[Order Dimension].[Geo].[Order City].&[North]");
    expect(t("[Orders].[Geography].[City].&[North]").warnings.join()).toMatch(/member key/);
  });
  it("leaves unknown names unresolved", () => expect(t("[Measures].[Not In Model]").status).toBe("unresolved"));
});

describe("rebinding an Excel workbook", async () => {
  const { output, result } = await rebindExcel(await excelFile(), targets, opts, { server: "https://atscale.example.com/engine/xmla", catalog: "sales_cat", cube: "sales_model" }, source, undefined, levelPos);
  const z = await JSZip.loadAsync(output);
  const text = async (p: string) => z.file(p)!.async("string");
  it("rewrites pivot caches, slicers and CUBE formulas, keeping XML escapes", async () => {
    const cache = await text("xl/pivotCache/pivotCacheDefinition1.xml");
    expect(cache).toContain('uniqueName="[Order Dimension].[Geo]"');
    expect(cache).toContain('name="[Order Dimension].[Geo].[Order City]"');
    expect(cache).toContain('uniqueName="[Measures].[Sales &amp; Returns]"');
    expect(await text("xl/slicerCaches/slicerCache1.xml")).toContain('n="[Order Dimension].[Geo].[Order City].&amp;[North]"');
    expect(await text("xl/worksheets/sheet1.xml")).toContain("[Order Dimension].[Geo].&amp;[North]");
  });
  it("points the connection at AtScale", async () => {
    const c = await text("xl/connections.xml");
    expect(c).toContain("Data Source=https://atscale.example.com/engine/xmla");
    expect(c).toContain("Initial Catalog=sales_cat");
    expect(c).toContain('command="sales_model"');
  });
  it("validates its own output and reports what it could not map", () => {
    expect(result.invalidXml).toEqual([]);
    expect(result.leftover).toEqual([]);
    expect(renderMdxMappingCsv(result)).toMatch(/,measure,Not In Model,,,,unresolved,/);
  });
  it("skips a workbook with no SSAS connection", async () => {
    const r = await rebindExcel(await excelFile(false), targets, opts, {}, source);
    expect(r.result.olap).toBe(false);
  });
});

describe("rebinding a Tableau workbook", async () => {
  const conn = { server: "https://atscale.example.com/engine/xmla", catalog: "sales_cat", cube: "sales_model" };
  const { output, result } = await rebindTableau(new TextEncoder().encode(TWB), false, targets, opts, conn, source, undefined, levelPos);
  const twb = new TextDecoder().decode(output);
  it("renames fields behind the data-source prefix and the connection", () => {
    expect(twb).toContain("<rows>[msolap.0abc].[Order Dimension].[Geo].[Order City]</rows>");
    expect(twb).toContain("name='[Order Dimension].[Geo].[Order City]'");
    expect(twb).toContain("server='https://atscale.example.com/engine/xmla'");
    expect(twb).toContain("dbname='sales_cat'");
    expect(result.invalidXml).toEqual([]);
  });
  it("reads and writes a packaged .twbx", async () => {
    const z = new JSZip(); z.file("Sales.twb", TWB);
    const r = await rebindTableau(await z.generateAsync({ type: "uint8array" }), true, targets, opts, conn, source, undefined, levelPos);
    expect(await (await JSZip.loadAsync(r.output)).file("Sales.twb")!.async("string")).toContain("cube='sales_model'");
  });
});

describe("XML check", () => {
  it("accepts well-formed parts and catches broken ones", () => {
    expect(xmlErrors(`<?xml version="1.0"?><a x="1&amp;2"><b/><c>t</c></a>`)).toEqual([]);
    expect(xmlErrors(`<a><b></a>`).length).toBe(1);
    expect(xmlErrors(`<a x="1&2"/>`).length).toBe(1);
  });
});

describe("rebinding a folder of reports", () => {
  it("lists reports and skips lock files and earlier outputs", () => {
    const d = tmp("rebind-mdx-dir-");
    for (const n of ["a.pbix", "b.xlsx", "~$b.xlsx", "a (AtScale).pbix", "notes.txt", "c.twbx"]) fs.writeFileSync(path.join(d, n), "");
    expect(reportFiles(d).map((f) => path.basename(f))).toEqual(["a.pbix", "b.xlsx", "c.twbx"]);
  });
  it("collects each unresolved field once across reports into the override template", () => {
    const row = (file: string, kind: ReportSummary["kind"]): ReportSummary => ({ file, kind, result: "rebound", fields: 3, rebound: 2, override: 0, unchanged: 0, unresolved: 1, withWarning: 0, problems: [],
      unresolvedFields: [{ entity: "Orders", kind: "column", property: "Zone", reason: "no attribute" }] });
    const { markdown, overrideCsv } = renderRebindSummary([row("a.pbix", "powerbi"), row("b.xlsx", "excel")], {});
    expect(overrideCsv.trim().split("\n")).toEqual([
      "source_entity,kind,source_property,target_entity,target_hierarchy,target_property,reason,used_in",
      "Orders,column,Zone,,,,no attribute,a.pbix; b.xlsx",
    ]);
    expect(markdown).toContain("| **Total** | | | 6 | 4 | 0 | 0 | 2 | 0 |");
  });
});
