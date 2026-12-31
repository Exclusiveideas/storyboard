// What fits on one board. The page stops people at the first group. The server only
// stops them at the second, because several people can pass the first together while
// they're offline, and then they mustn't lose their work.
export const limits = {
  people: 8,
  shots: 24,
  caption: 240, // letters
  bytes: 3_200_000, // of changes, as they are saved
};

/** A board that nobody has changed for this many days is deleted. */
export const keptDays = 7;

export const serverLimits = {
  shots: 200,
  caption: 2400,
  bytes: 4_000_000,
};
