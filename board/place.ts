// A shot's place is a piece of text, and shots are sorted by it. There is always
// room for another place between two others, so moving a shot changes only that shot.

const digits = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";

/** A place after `before` and before `after`. Null means the start or the end. */
export function between(before: string | null, after: string | null): string {
  let made = "";
  for (let i = 0; ; i++) {
    const low = before && i < before.length ? digits.indexOf(before[i]!) : 0;
    const high = after && i < after.length ? digits.indexOf(after[i]!) : digits.length;
    if (high - low > 1) return made + digits[Math.floor((low + high) / 2)];
    made += digits[low];
    if (high > low) after = null; // already smaller, so anything can follow
  }
}

export const isPlace = (x: unknown) =>
  typeof x === "string" && x.length < 200 && /^[0-9A-Za-z]*[1-9A-Za-z]$/.test(x);
