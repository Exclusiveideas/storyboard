import type { Change } from "./change.ts";
import type { Here } from "./message.ts";
import { isPlace } from "./place.ts";

// Changes come from strangers' browsers, so nothing about them is trusted.

const isId = (x: unknown) => typeof x === "string" && /^[a-z0-9]{1,16}:[0-9]{1,9}$/.test(x);
export const isSite = (x: unknown): x is string => typeof x === "string" && /^[a-z0-9]{1,16}$/.test(x);
const isWhole = (x: unknown, min: number, max: number) =>
  Number.isInteger(x) && (x as number) >= min && (x as number) <= max;
const isText = (x: unknown, max: number) => typeof x === "string" && x.length <= max && x.isWellFormed();
const isIds = (x: unknown) => Array.isArray(x) && x.length > 0 && x.length <= 2000 && x.every(isId);

const isTool = (x: unknown) => x === "pencil" || x === "tone" || x === "red";
const isLine = (x: unknown, max: number) =>
  Array.isArray(x) && x.length >= 2 && x.length <= max && x.length % 2 === 0 && x.every((p) => isWhole(p, -100, 1700));

export function isHere(x: unknown): x is Here {
  if (typeof x !== "object" || x === null) return false;
  const h = x as Record<string, unknown>;
  const line = h.line as Record<string, unknown> | null | undefined;
  return (
    (h.shot === null || isId(h.shot)) &&
    (h.pencil === undefined || (isLine(h.pencil, 2))) &&
    (line === undefined || (typeof line === "object" && line !== null && isTool(line.tool) && isLine(line.points, 4000))) &&
    (h.writing === undefined || typeof h.writing === "boolean")
  );
}

/** Does this have the shape of a change, with sensible values? */
export function isChange(x: unknown): x is Change {
  if (typeof x !== "object" || x === null) return false;
  const c = x as Record<string, unknown>;
  if (!isSite(c.site) || !isWhole(c.count, 1, 1e8) || !isWhole(c.time, 1, 1e9)) return false;
  if (c.t === "name") return c.on === "film" && isText(c.name, 30) && c.name !== "";
  if (c.t === "set" && c.key === "title") return c.on === "film" && isText(c.to, 80);
  if (!isId(c.on)) return false;
  switch (c.t) {
    case "set":
      if (c.key === "place") return isPlace(c.to);
      if (c.key === "seconds") return isWhole(c.to, 1, 20);
      return c.key === "kept" && c.to === 1;
    case "draw":
      return isTool(c.tool) && isLine(c.points, 4000);
    case "rub":
      return isId(c.line) && typeof c.gone === "boolean";
    case "type":
      return (
        (c.at === null || isId(c.at)) && (c.side === "left" || c.side === "right") &&
        isText(c.text, 1000) && c.text !== ""
      );
    case "cut":
      return isIds(c.letters) && typeof c.gone === "boolean";
    case "delete":
      return (
        typeof c.seen === "object" && c.seen !== null &&
        Object.entries(c.seen).length <= 500 &&
        Object.entries(c.seen).every(([site, count]) => isSite(site) && isWhole(count, 0, 1e9))
      );
  }
  return false;
}
