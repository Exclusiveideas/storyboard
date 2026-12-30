// A board is never sent as a whole. People send small changes, and anyone who
// has the same changes sees the same board.

/** Names one change, letter or line: who made it, and their count at the time. */
export type Id = string; // "site:count"

export const id = (site: string, count: number): Id => `${site}:${count}`;

export type Edit =
  /** Give a field a value: a shot's place or length, or the film's title. */
  | { t: "set"; on: Id; key: Field; to: string | number }
  /** Draw a line on a shot. Points are x, y, x, y in a 1600 by 900 frame. */
  | { t: "draw"; on: Id; tool: Tool; points: number[] }
  /** Rub a line out, or bring it back. */
  | { t: "rub"; on: Id; line: Id; gone: boolean }
  /** Type letters into a caption, beside the letter called `at`. */
  | { t: "type"; on: Id; at: Id | null; side: "left" | "right"; text: string }
  /** Cut letters out of a caption, or bring them back. */
  | { t: "cut"; on: Id; letters: Id[]; gone: boolean }
  /** Delete a shot. It only counts for the work this person had seen. */
  | { t: "delete"; on: Id; seen: Record<string, number> }
  /** Say who is behind a site, so others can see who did what. */
  | { t: "name"; on: typeof FILM; name: string };

export type Field = "place" | "seconds" | "kept" | "title";
export type Tool = "pencil" | "tone" | "red";

/** Fields that belong to the whole film sit on this instead of on a shot. */
export const FILM = "film";

export type Change = Edit & {
  /** One open tab. A person with two tabs has two sites. */
  site: string;
  /** Goes up by one for each change, or by the number of letters typed. */
  count: number;
  /** Higher than every change this site had seen. It decides which one is later. */
  time: number;
};

/** How many counts a change uses. Every typed letter gets its own. */
export const size = (edit: Edit) => (edit.t === "type" ? [...edit.text].length : 1);

/** Which of two changes came later. Everyone gets the same answer. */
export const later = (a: Change, b: Change) =>
  a.time !== b.time ? a.time > b.time : a.site > b.site;
