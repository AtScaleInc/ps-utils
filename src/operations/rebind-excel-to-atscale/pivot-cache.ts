/**
 * Keeps an OLAP pivot cache consistent after its MDX names were rewritten.
 *
 * A pivot cache lists every hierarchy of the cube, and refers to them by position: cache fields,
 * the pivot table's <pivotHierarchies> (one entry per cache hierarchy) and its row / column / page
 * axes. SSAS shows each column as its own hierarchy, while AtScale shows the levels of one hierarchy
 * together, so several SSAS entries can become the same AtScale one. Excel does not accept repeated
 * unique names, so the repeats are dropped and every position is renumbered. The owning dimensions
 * (`dimensionUniqueName`, <dimensions>, <maps>) are renamed to match.
 *
 * When a pivot really uses two of the entries that became one, there is no safe automatic merge:
 * both are kept and the conflict is reported.
 */
import { attr, setAttr } from "./xml-text.js";

const elementRe = (tag: string): RegExp => new RegExp(`<${tag}\\b[^>]*?(?:/>|>[\\s\\S]*?</${tag}>)`, "g");
const elements = (xml: string, tag: string): string[] => xml.match(elementRe(tag)) ?? [];
/** Edit the opening tag of an element, leaving its children alone. */
const editTag = (el: string, fn: (tag: string) => string): string => el.replace(/^<[^>]*>/, (t) => fn(t));

/** Replace the children of a list element (<cacheHierarchies>, <dimensions>…) and its count. */
function replaceList(xml: string, listTag: string, children: string[]): string {
  return xml.replace(new RegExp(`(<${listTag}\\b[^>]*>)[\\s\\S]*?(</${listTag}>)`), (_, open, close) =>
    `${setAttr(open, "count", String(children.length))}${children.join("")}${close}`);
}

/** `[Dimension]` out of `[Dimension].[Hierarchy]`. */
const dimensionOf = (uniqueName: string): string => /^\[(?:[^\]]|\]\])*\]/.exec(uniqueName)?.[0] ?? "";
const plain = (bracketed: string): string => bracketed.slice(1, -1).replace(/\]\]/g, "]");

/** Attributes of a pivot table that hold a cache hierarchy position. */
const PIVOT_REFS: [tag: string, attribute: string][] = [
  ["rowHierarchyUsage", "hierarchyUsage"], ["colHierarchyUsage", "hierarchyUsage"], ["pageField", "hier"], ["filter", "iMeasureHier"],
];
const tagRe = (tag: string): RegExp => new RegExp(`<${tag}\\b[^>]*>`, "g");

export function normalizePivotCache(
  before: string, after: string, pivots: Map<string, string>,
): { cache: string; pivots: Map<string, string>; conflicts: string[] } {
  const old = elements(before, "cacheHierarchy");
  let hier = elements(after, "cacheHierarchy");
  const oldNames = old.map((e) => attr(e, "uniqueName") ?? "");
  const names = hier.map((e) => attr(e, "uniqueName") ?? "");
  const changed = names.map((n, i) => n !== oldNames[i]);
  if (old.length !== hier.length || !changed.some(Boolean)) return { cache: after, pivots, conflicts: [] };

  // 1. The dimension that owns each renamed hierarchy.
  const movedTo = new Map<string, Set<string>>();   // old dimension → the dimensions its hierarchies are in now
  hier = hier.map((e, i) => {
    const was = attr(e, "dimensionUniqueName");
    if (!was) return e;
    const now = changed[i] ? dimensionOf(names[i]) : was;
    movedTo.set(was, (movedTo.get(was) ?? new Set()).add(now));
    return editTag(e, (t) => setAttr(t, "dimensionUniqueName", now));
  });

  // 2. Which entries a pivot uses, and which repeats can go.
  const used = new Set<number>();
  const use = (v: string | undefined) => { if (v !== undefined && Number(v) >= 0) used.add(Number(v)); };
  for (const t of after.match(tagRe("cacheField")) ?? []) use(attr(t, "hierarchy"));
  hier.forEach((e, i) => { if ((e.match(tagRe("fieldUsage")) ?? []).some((t) => Number(attr(t, "x") ?? -1) >= 0)) used.add(i); });
  for (const text of pivots.values()) {
    for (const [tag, a] of PIVOT_REFS) for (const t of text.match(tagRe(tag)) ?? []) use(attr(t, a));
    elements(text, "pivotHierarchy").forEach((e, i) => { if (/<member\b/.test(e)) used.add(i); });
  }
  const groups = new Map<string, number[]>();
  names.forEach((n, i) => groups.set(n, [...(groups.get(n) ?? []), i]));
  const mergedInto = new Map<number, number>();
  const conflicts: string[] = [];
  for (const [name, members] of groups) {
    if (members.length < 2 || !members.some((i) => changed[i])) continue;
    const inUse = members.filter((i) => used.has(i));
    const keep = inUse[0] ?? members[0];
    for (const i of members) if (i !== keep && !used.has(i)) mergedInto.set(i, keep);
    if (inUse.length > 1) conflicts.push(`${inUse.map((i) => oldNames[i]).join(" and ")} are used together and are now one hierarchy, ${name}: rebuild this pivot`);
  }
  const position = new Map<number, number>();
  hier.forEach((_, i) => { if (!mergedInto.has(i)) position.set(i, position.size); });
  for (const [i, keep] of mergedInto) position.set(i, position.get(keep)!);
  const renumber = (tag: string, a: string): string => {
    const v = attr(tag, a);
    const to = v === undefined ? undefined : position.get(Number(v));
    return to === undefined ? tag : setAttr(tag, a, String(to));
  };

  // 3. The cache: hierarchies, fields, dimensions and the measure group → dimension maps.
  const kept = hier.filter((_, i) => !mergedInto.has(i)).map((e) =>
    editTag(e, (t) => renumber(t, "parentSet")).replace(/<(?:\w+:)?cacheHierarchy\b[^>]*\baggregatedColumn=[^>]*>/g, (t) => renumber(t, "aggregatedColumn")));
  let cache = replaceList(after, "cacheHierarchies", kept).replace(tagRe("cacheField"), (t) => renumber(t, "hierarchy"));

  const dims: string[] = [];
  const dimPosition = new Map<string, number>();
  const dimsOf: number[][] = elements(cache, "dimension").map((e) => {
    const was = attr(e, "uniqueName") ?? "";
    return [...(movedTo.get(was) ?? [was])].map((now) => {
      if (!dimPosition.has(now)) {
        dimPosition.set(now, dims.length);
        dims.push(now === was ? e : editTag(e, (t) => setAttr(setAttr(setAttr(t, "uniqueName", now), "name", plain(now)), "caption", plain(now))));
      }
      return dimPosition.get(now)!;
    });
  });
  if (dims.length) {
    cache = replaceList(cache, "dimensions", dims);
    const maps = elements(cache, "map").flatMap((e) => (dimsOf[Number(attr(e, "dimension") ?? -1)] ?? []).map((d) => setAttr(e, "dimension", String(d))));
    if (maps.length) cache = replaceList(cache, "maps", [...new Set(maps)]);
  }

  // 4. The pivot tables on this cache.
  const outPivots = new Map<string, string>();
  for (const [part, text] of pivots) {
    const ph = elements(text, "pivotHierarchy");
    let t = ph.length === hier.length ? replaceList(text, "pivotHierarchies", ph.filter((_, i) => !mergedInto.has(i))) : text;
    for (const [tag, a] of PIVOT_REFS) t = t.replace(tagRe(tag), (x) => renumber(x, a));
    outPivots.set(part, t);
  }
  return { cache, pivots: outPivots, conflicts };
}
