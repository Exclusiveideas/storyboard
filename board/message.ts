import type { Change, Tool } from "./change.ts";

/** What someone is doing right now. It's shown to others and never saved. */
export type Here = {
  shot: string | null;
  /** Where their pencil is, in the frame's 1600 by 900. */
  pencil?: [number, number];
  /** The line they are drawing, before it's finished. */
  line?: { tool: Tool; points: number[] };
  /** They are writing this shot's caption. */
  writing?: boolean;
};

export type ToServer = { changes: Change[] } | { here: Here };

export type ToBrowser =
  /** `upTo` says how far through the server's list this goes. */
  | { changes: Change[]; upTo: number; ready?: boolean }
  /** These are on disk, so the browser can stop holding on to them. */
  | { saved: Record<string, number> }
  /** This can't be saved. The browser has to start again from what is. */
  | { refused: string }
  | { site: string; here: Here }
  | { people: string[] };
