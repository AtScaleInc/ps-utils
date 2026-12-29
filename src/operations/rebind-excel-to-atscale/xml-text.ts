/** Small text-level XML helpers shared by the Excel / Tableau rebinder and the pivot cache clean-up. */

export const unescapeXml = (s: string): string =>
  s.replace(/&(amp|lt|gt|quot|apos|#(\d+)|#x([0-9a-f]+));/gi, (_, e, d, h) =>
    d ? String.fromCodePoint(Number(d)) : h ? String.fromCodePoint(parseInt(h, 16)) : ({ amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" } as Record<string, string>)[e.toLowerCase()]);

export const escapeXml = (s: string): string =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

/** Value of an attribute. The other kind of quote is legal inside a value: connection="…Catalog=Bob's Cube". */
export function attr(tag: string, name: string): string | undefined {
  const m = new RegExp(`\\b${name}=(?:"([^"]*)"|'([^']*)')`).exec(tag);
  return m ? unescapeXml(m[1] ?? m[2]) : undefined;
}

/** Replace the value of an attribute the tag already has, keeping its quote style. */
export function setAttr(tag: string, name: string, value: string): string {
  return tag.replace(new RegExp(`(\\b${name}=)(?:"[^"]*"|'[^']*')`), (all: string, a: string) => `${a}${all[a.length]}${escapeXml(value)}${all[a.length]}`);
}
