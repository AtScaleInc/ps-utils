import fs from "fs";
import os from "os";
import path from "path";
import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import {
  DEFAULT_REBIND_OPTIONS,
  loadAtScaleTargets,
  loadOverrides,
  parseCsv,
  rebindPbix,
  renderBeforeAfterMarkdown,
  renderMappingCsv,
  resolveField,
  rewriteDax,
  sqlColumnRefs,
  type SsasColumn,
} from "../rebind-powerbi-to-atscale/pbix-rebinder.js";

const opts = DEFAULT_REBIND_OPTIONS;

/** A small SML model: orders with a raw, a cast and a recoded column; an area lookup; two measures. */
function smlDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "rebind-sml-"));
  const w = (p: string, s: string) => { fs.mkdirSync(path.dirname(path.join(dir, p)), { recursive: true }); fs.writeFileSync(path.join(dir, p), s); };
  w("catalog.yml", "unique_name: cat\nobject_type: catalog\nlabel: cat\nversion: 1.0\n");
  w("datasets/orders.yml", [
    "unique_name: orders", "object_type: dataset", "label: orders", "connection_id: c", "table: Orders", "columns:",
    "- name: orderno", "  data_type: string",
    "- name: statusar", "  data_type: string",
    "- name: created_day", "  data_type: date", "  sql: DATE(`CreatedOn`)",
    "- name: status_en", "  data_type: string", "  sql: CASE statusar WHEN 'x' THEN 'Delivered' ELSE 'Open' END",
    "- name: cbu", "  data_type: string", "",
  ].join("\n"));
  w("datasets/area.yml", "unique_name: area\nobject_type: dataset\nlabel: area\nconnection_id: c\ntable: Area\ncolumns:\n- name: cbu\n  data_type: string\n- name: region\n  data_type: string\n");
  w("dimensions/order.yml", [
    "unique_name: Order Dimension", "object_type: dimension", "label: Order", "level_attributes:",
    "- unique_name: Order Number", "  label: Order Number", "  dataset: orders", "  key_columns: [orderno]", "  name_column: orderno",
    "- unique_name: Order Status", "  label: Order Status", "  dataset: orders", "  key_columns: [status_en]", "  name_column: status_en",
    "- unique_name: Order Day", "  label: Order Day", "  dataset: orders", "  key_columns: [created_day]", "  name_column: created_day",
    "hierarchies:", "- unique_name: Order H", "  levels:", "  - unique_name: Order Number", "",
  ].join("\n"));
  w("dimensions/area.yml", [
    "unique_name: Area Dimension", "object_type: dimension", "label: Area Dimension", "level_attributes:",
    "- unique_name: Area CBU", "  dataset: area", "  key_columns: [cbu]", "  name_column: cbu",
    "hierarchies:", "- unique_name: Area H", "  levels:", "  - unique_name: Area CBU", "    secondary_attributes:",
    "    - unique_name: Area Region", "      dataset: area", "      key_columns: [region]", "",
  ].join("\n"));
  w("metrics/count.yml", "unique_name: Count Orders\nobject_type: metric\nlabel: Count Orders\ncalculation_method: count non-null\ndataset: orders\ncolumn: orderno\n");
  w("calculations/dur.yml", "unique_name: Avg Duration(dd-hh-mm)\nobject_type: metric_calc\nlabel: Avg Duration(dd-hh-mm)\nexpression: 'NULL'\nis_hidden: true\n");
  w("models/m.yml", [
    "unique_name: m", "object_type: model", "label: m", "dimensions: [Order Dimension]",
    "relationships:", "- unique_name: r", "  from: {dataset: orders, join_columns: [cbu]}", "  to: {dimension: Area Dimension, level: Area CBU}",
    "metrics:", "- unique_name: Count Orders", "- unique_name: Avg Duration(dd-hh-mm)", "",
  ].join("\n"));
  w("tests/ignored.yml", "unique_name: x\nobject_type: model\n");
  return dir;
}

const ssas = new Map<string, SsasColumn>([
  ["Orders|Order No", { source: "ORDERNO" }],
  ["Orders|Status Ar", { source: "STATUSAR" }],
  ["Orders|Created On", { source: "CreatedOn" }],
  ["Orders|Status", { expression: "SWITCH(Orders[Status Ar],\"x\",\"Delivered\",\"Open\")" }],
  ["Orders|Region", { expression: "LOOKUPVALUE(Area[Region],Area[CBU],Orders[CBU])" }],
  ["Area|Region", { source: "REGION" }],
  ["Area|CBU", { source: "CBU" }],
]);

describe("target names from SML", () => {
  const t = loadAtScaleTargets(smlDir(), undefined, opts);
  it("reads labels for dimensions, levels and secondary attributes, and only the model's measures", () => {
    expect(t.attributes.map((a) => `${a.dimension}/${a.name}`)).toEqual(expect.arrayContaining(["Order/Order Number", "Area Dimension/Area Region"]));
    expect(t.measures.map((m) => m.name).sort()).toEqual(["Avg Duration(dd-hh-mm)", "Count Orders"]);
    expect(t.entities.has("CubeMeasures") && t.entities.has("Area Dimension")).toBe(true);
  });
  it("reads computed-column references without literals or functions", () => {
    expect([...sqlColumnRefs("CASE statusar WHEN 'x y' THEN DATE(`CreatedOn`) END")].sort()).toEqual(["createdon", "statusar"]);
  });
});

describe("resolving a field", () => {
  const t = loadAtScaleTargets(smlDir(), undefined, opts);
  const r = (entity: string, property: string, kind: "column" | "measure" = "column") => resolveField({ entity, kind, property }, t, opts, ssas);

  it("goes through the SSAS source column, not the display name", () => {
    expect(r("Orders", "Order No").target).toEqual({ entity: "Order", kind: "level", hierarchy: "Order H", property: "Order Number" });
  });
  it("binds a level attribute inside its hierarchy, or as a plain column when asked", () => {
    const flat = resolveField({ entity: "Orders", kind: "column", property: "Order No" }, t, { ...opts, levelBinding: "column" }, ssas);
    expect(flat.target).toEqual({ entity: "Order", kind: "column", property: "Order Number" });
    expect(r("Orders", "Region").target?.kind).toBe("column");   // a secondary attribute is always a plain column
  });
  it("matches a computed column that keeps the values (DATE), not one that recodes them (CASE)", () => {
    expect(r("Orders", "Created On").target?.property).toBe("Order Day");
    expect(r("Orders", "Status Ar")).toMatchObject({ status: "unresolved", reason: expect.stringContaining("not exposed") });
  });
  it("matches a calculated column (SWITCH) to the recode of the same source column", () => {
    expect(r("Orders", "Status").target?.property).toBe("Order Status");
  });
  it("follows LOOKUPVALUE into the looked-up table", () => {
    expect(r("Orders", "Region").target).toEqual({ entity: "Area Dimension", kind: "column", property: "Area Region" });
  });
  it("reports tables and columns it cannot place", () => {
    expect(r("Complaints", "Type").reason).toMatch(/not in the SSAS model definition/);
    expect(resolveField({ entity: "Complaints", kind: "column", property: "Type" }, t, opts).reason).toMatch(/not a dataset/);
  });
  it("puts measures in the measure entity and warns about inactive ones", () => {
    expect(r("Orders", "count orders", "measure").target).toEqual({ entity: "CubeMeasures", kind: "measure", property: "Count Orders" });
    const d = r("Orders", "Avg Duration(dd:hh:mm)", "measure");
    expect(d.target?.property).toBe("Avg Duration(dd-hh-mm)");
    expect(d.warnings.join()).toMatch(/inactive/);
  });
  it("lets the override file win", () => {
    const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "ovr-")), "o.csv");
    fs.writeFileSync(f, "source_entity,kind,source_property,target_entity,target_property\nOrders,column,Status Ar,Order,\"Order, Status\"\n");
    const o = resolveField({ entity: "Orders", kind: "column", property: "Status Ar" }, t, opts, ssas, loadOverrides(f));
    expect(o).toMatchObject({ status: "override", target: { entity: "Order", property: "Order, Status" } });
  });
});

/** A legacy-format live report: one visual with aliased query, projections, a visual filter and a report measure. */
async function pbix(): Promise<Uint8Array> {
  const proto = {
    Version: 2,
    From: [{ Name: "o", Entity: "Orders", Type: 0 }, { Name: "x", Entity: "Complaints", Type: 0 }],
    Select: [
      { Column: { Expression: { SourceRef: { Source: "o" } }, Property: "Status" }, Name: "Orders.Status" },
      { Measure: { Expression: { SourceRef: { Source: "o" } }, Property: "Count Orders" }, Name: "Orders.Count Orders" },
      { Column: { Expression: { SourceRef: { Source: "x" } }, Property: "Type" }, Name: "Complaints.Type" },
    ],
  };
  const config = {
    name: "v1",
    singleVisual: {
      visualType: "barChart",
      projections: { Category: [{ queryRef: "Orders.Status" }], Y: [{ queryRef: "Orders.Count Orders" }], Series: [{ queryRef: "Complaints.Type" }] },
      prototypeQuery: proto,
      columnProperties: { "Orders.Count Orders": { displayName: "Orders" } },
    },
  };
  const filters = [
    { name: "f", expression: { Column: { Expression: { SourceRef: { Entity: "Orders" } }, Property: "Order No" } }, type: "Categorical" },
    { name: "top", type: "TopN", expression: { Column: { Expression: { SourceRef: { Entity: "Orders" } }, Property: "Status" } }, filter: {
      Version: 2,
      From: [
        { Name: "subquery", Type: 2, Expression: { Subquery: { Query: { Version: 2, From: [{ Name: "o", Entity: "Orders", Type: 0 }],
          Select: [{ Column: { Expression: { SourceRef: { Source: "o" } }, Property: "Status" }, Name: "field" }],
          OrderBy: [{ Direction: 2, Expression: { Measure: { Expression: { SourceRef: { Source: "o" } }, Property: "Count Orders" } } }], Top: 10 } } } },
        { Name: "o", Entity: "Orders", Type: 0 },
      ],
      Where: [{ Condition: { In: { Expressions: [{ Column: { Expression: { SourceRef: { Source: "o" } }, Property: "Status" } }], Table: { SourceRef: { Source: "subquery" } } } } }],
    } },
  ];
  const report = {
    modelExtensions: [{ name: "extension", entities: [{ name: "Area", extends: "Area", measures: [{ name: "Sort", expression: "MAX(Area[Region]) & 'Area'[Nope]" }] }] }],
  };
  const layout = {
    config: JSON.stringify(report),
    sections: [{ name: "s", displayName: "Page 1", filters: "[]", visualContainers: [{ config: JSON.stringify(config), filters: JSON.stringify(filters) }] }],
  };
  const zip = new JSZip();
  zip.file("Report/Layout", Buffer.from(JSON.stringify(layout), "utf16le"), { createFolders: false });
  zip.file("Connections", JSON.stringify({ Version: 3, Connections: [{ Name: "EntityDataSource", ConnectionString: "Data Source=ssas;Initial Catalog=Ops;Cube=Model", ConnectionType: "analysisServicesDatabaseLive" }], RemoteArtifacts: [{ DatasetId: "d" }] }), { createFolders: false });
  zip.file("SecurityBindings", "x", { createFolders: false });
  zip.file("[Content_Types].xml", '<Types><Override PartName="/Connections" ContentType="" /><Override PartName="/SecurityBindings" ContentType="" /></Types>', { createFolders: false });
  return zip.generateAsync({ type: "uint8array" });
}

describe("rebinding a report", async () => {
  const t = loadAtScaleTargets(smlDir(), undefined, opts);
  const conn = { server: "https://h/engine/xmla", catalog: "cat", cube: "m", connectionType: "analysisServicesDatabaseLive" };
  const ssasAll = new Map([...ssas, ["Complaints|Type", { source: "TYPE" }] as const]);
  const { output, result } = await rebindPbix(await pbix(), t, opts, conn, ssasAll);
  const zip = await JSZip.loadAsync(output);
  const layout = JSON.parse(Buffer.from(await zip.file("Report/Layout")!.async("uint8array")).toString("utf16le"));
  const visual = JSON.parse(layout.sections[0].visualContainers[0].config);

  it("rebuilds the query's aliases and keeps the unresolved field on its old alias", () => {
    const q = visual.singleVisual.prototypeQuery;
    expect(q.From).toEqual([
      { Name: "x", Entity: "Complaints", Type: 0 },
      { Name: "o1", Entity: "Order", Type: 0 },
      { Name: "c", Entity: "CubeMeasures", Type: 0 },
    ]);
    expect(q.Select.map((s: any) => s.Name)).toEqual(["Order.Order Status", "CubeMeasures.Count Orders", "Complaints.Type"]);
    expect(q.Select[0].Column.Expression.SourceRef).toEqual({ Source: "o1" });
  });
  it("renames queryRefs in projections and object keys", () => {
    expect(visual.singleVisual.projections.Category[0].queryRef).toBe("Order.Order Status");
    expect(Object.keys(visual.singleVisual.columnProperties)).toEqual(["CubeMeasures.Count Orders"]);
  });
  it("renames entity references in filters", () => {
    const f = JSON.parse(layout.sections[0].visualContainers[0].filters)[0];
    expect(f.expression.Column).toBeUndefined();
    expect(f.expression.HierarchyLevel).toEqual({ Expression: { Hierarchy: { Expression: { SourceRef: { Entity: "Order" } }, Hierarchy: "Order H" } }, Level: "Order Number" });
  });
  it("keeps a Top N filter's subquery and rewrites the query inside it", () => {
    const top = JSON.parse(layout.sections[0].visualContainers[0].filters)[1].filter;
    expect(top.From.map((f: any) => f.Name)).toEqual(["subquery", "o1"]);
    const inner = top.From[0].Expression.Subquery.Query;
    expect(inner.From).toEqual([{ Name: "o1", Entity: "Order", Type: 0 }, { Name: "c", Entity: "CubeMeasures", Type: 0 }]);
    expect(inner.Select[0].Column.Property).toBe("Order Status");
    expect(inner.OrderBy[0].Expression.Measure).toEqual({ Expression: { SourceRef: { Source: "c" } }, Property: "Count Orders" });
    expect(top.Where[0].Condition.In.Table).toEqual({ SourceRef: { Source: "subquery" } });
  });
  it("loses no field reference in the rewrite", () => {
    expect(result.refsAfter.length).toBe(result.refsBefore.length);
  });
  it("moves report measures to the measure entity and renames their DAX", () => {
    const ext = JSON.parse(layout.config).modelExtensions[0].entities;
    expect(ext).toHaveLength(1);
    expect(ext[0].name).toBe("CubeMeasures");
    expect(ext[0].measures[0].expression).toBe("MAX('Area Dimension'[Area Region]) & 'Area'[Nope]");
    expect(result.resolutions.find((r) => r.source.property === "Sort")!.warnings.join()).toMatch(/Area\[Nope\]/);
  });
  it("replaces the connection and drops what belonged to the old model", async () => {
    const c = JSON.parse(await zip.file("Connections")!.async("string"));
    expect(c.Connections).toEqual([{ Name: "EntityDataSource", ConnectionString: "Data Source=https://h/engine/xmla;Initial Catalog=cat;Cube=m", ConnectionType: "analysisServicesDatabaseLive" }]);
    expect(c.RemoteArtifacts).toBeUndefined();
    expect(zip.file("SecurityBindings")).toBeNull();
    expect(await zip.file("[Content_Types].xml")!.async("string")).not.toContain("SecurityBindings");
    expect(Object.keys(zip.files).some((n) => n.endsWith("/"))).toBe(false);
  });
  it("validates: every reference left is an AtScale name or a reported unresolved field", () => {
    expect(result.validationErrors).toEqual([]);
    expect(result.refsAfter.filter((r) => r.entity === "Orders")).toEqual([]);
  });
  it("writes a mapping CSV that reads back, and a before-vs-after report", () => {
    const rows = parseCsv(renderMappingCsv(result));
    expect(rows.find((r) => r.source_property === "Type")).toMatchObject({ status: "unresolved", target_entity: "" });
    const md = renderBeforeAfterMarkdown("in.pbix", "out.pbix", result);
    expect(md).toContain("| Connection | `Data Source=ssas;Initial Catalog=Ops;Cube=Model` |");
    expect(md).toContain("### Page 1");
    expect(md).toMatch(/1 unresolved/);
  });
});

/** A PBIR-format live report: a page, one visual, an untouched file, and SecurityBindings. */
async function pbir(): Promise<Uint8Array> {
  const zip = new JSZip();
  const d = "Report/definition/";
  zip.file(`${d}version.json`, '{"version":"2.0.0"}', { createFolders: false });
  zip.file(`${d}pages/p1/page.json`, JSON.stringify({ name: "p1", displayName: "Page 1" }), { createFolders: false });
  zip.file(`${d}pages/p1/visuals/v1/visual.json`, JSON.stringify({ name: "v1", visual: { visualType: "tableEx", query: { queryState: { Values: { projections: [
    { field: { Column: { Expression: { SourceRef: { Entity: "Orders" } }, Property: "Order No" } }, queryRef: "Orders.Order No", nativeQueryRef: "Order No" },
    { field: { Measure: { Expression: { SourceRef: { Entity: "Orders" } }, Property: "Count Orders" } }, queryRef: "Orders.Count Orders", nativeQueryRef: "Count Orders" },
    { field: { HierarchyLevel: { Expression: { Hierarchy: { Expression: { SourceRef: { Entity: "Orders" } }, Hierarchy: "Order H" } }, Level: "Number" } }, queryRef: "Orders.Order H.Number", nativeQueryRef: "Order H Number" },
  ] } } } } }), { createFolders: false });
  zip.file("Connections", JSON.stringify({ Version: 3, Connections: [{ Name: "EntityDataSource", ConnectionString: "Data Source=ssas;Initial Catalog=Ops;Cube=Model", ConnectionType: "analysisServicesDatabaseLive" }] }), { createFolders: false });
  zip.file("SecurityBindings", "x", { createFolders: false });
  zip.file("[Content_Types].xml", '<Types><Override PartName="/SecurityBindings" ContentType="" /></Types>', { createFolders: false });
  return zip.generateAsync({ type: "uint8array" });
}

describe("rebinding a PBIR report", async () => {
  const t = loadAtScaleTargets(smlDir(), undefined, opts);
  const ovr = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "ovr-")), "levels.csv");
  fs.writeFileSync(ovr, "source_entity,kind,source_property,target_entity,target_hierarchy,target_property\nOrders,level,Order H|Number,Order,Order H,Order Number\n");
  const { output, result } = await rebindPbix(await pbir(), t, opts, { server: "", catalog: "", cube: "", connectionType: "analysisServicesDatabaseLive" }, ssas, loadOverrides(ovr));
  const zip = await JSZip.loadAsync(output);
  const visual = JSON.parse(await zip.file("Report/definition/pages/p1/visuals/v1/visual.json")!.async("string"));

  it("rebinds the visual's fields", () => {
    const [col, meas] = visual.visual.query.queryState.Values.projections;
    expect(col.field.HierarchyLevel.Level).toBe("Order Number");
    expect(col.nativeQueryRef).toBe("Order H Order Number");
    expect(meas.field.Measure.Expression.SourceRef.Entity).toBe("CubeMeasures");
    expect(result.validationErrors).toEqual([]);
  });
  it("rebinds an SSAS hierarchy level mapped in the override file", () => {
    const lvl = visual.visual.query.queryState.Values.projections[2];
    expect(lvl.field.HierarchyLevel).toEqual({ Expression: { Hierarchy: { Expression: { SourceRef: { Entity: "Order" } }, Hierarchy: "Order H" } }, Level: "Order Number" });
    expect(lvl.queryRef).toBe("Order.Order H.Order Number");
    expect(result.refsAfter.filter((r) => r.entity === "Orders")).toEqual([]);
  });
  it("drops SecurityBindings, which Power BI otherwise reports as a corrupted file", async () => {
    expect(zip.file("SecurityBindings")).toBeNull();
    expect(await zip.file("[Content_Types].xml")!.async("string")).not.toContain("SecurityBindings");
  });
  it("keeps unchanged files byte for byte, and the connection when no server is given", async () => {
    expect(await zip.file("Report/definition/version.json")!.async("string")).toBe('{"version":"2.0.0"}');
    expect(result.connectionAfter).toMatch(/\(kept\)$/);
  });
});

describe("DAX references", () => {
  it("renames quoted and bare Table[Column] references and lists the rest", () => {
    const out = rewriteDax("SUM('My T'[A]) + B[c]", (t, c) => (t === "My T" ? { entity: "D", kind: "column", property: c.toUpperCase() } : undefined));
    expect(out).toEqual({ expression: "SUM('D'[A]) + B[c]", missing: ["B[c]"] });
  });
});
