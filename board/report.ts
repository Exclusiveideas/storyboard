// What someone can say about a board that shouldn't be here.
export const reasons = {
  hurtful: "Hateful or threatening",
  sexual: "Sexual or very violent",
  private: "Shows someone’s private details",
  other: "Something else",
} as const;

export type Reason = keyof typeof reasons;
export type Report = { board: string; why: Reason; words: string };

export const mostWords = 500; // letters

export const isBoardName = (x: unknown): x is string => typeof x === "string" && /^[a-z0-9]{12,24}$/.test(x);

export function isReport(x: unknown): x is Report {
  if (typeof x !== "object" || x === null) return false;
  const r = x as Record<string, unknown>;
  return (
    isBoardName(r.board) && typeof r.why === "string" && Object.hasOwn(reasons, r.why) &&
    typeof r.words === "string" && r.words.length <= mostWords && r.words.isWellFormed()
  );
}

/** Everything said about one board, as the owner sees it. */
export type Reported = { board: string; reports: { why: Reason; words: string; at: number }[] };
