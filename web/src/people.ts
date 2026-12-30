// Film crews print each new revision of a script on another colour of paper.
// Here each person gets one of those colours.
const papers = ["#a9d3f5", "#ffb8c6", "#ffe45c", "#a8d8a0", "#ffa98a", "#d9bdf2", "#e8cfa6", "#8fdcd3"];

/** A colour for each site. Everyone works out the same ones, and no two are alike. */
export function colours(sites: string[]): Map<string, string> {
  const given = new Map<string, string>();
  const free = [...papers];
  for (const site of sites) {
    const like = papers[[...site].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, 7) % papers.length]!;
    const at = free.includes(like) ? free.indexOf(like) : 0;
    given.set(site, free.splice(at, 1)[0] ?? "#fff");
  }
  return given;
}

const jobs = [
  "Gaffer", "Best boy", "Key grip", "Focus puller", "Boom operator", "Clapper loader", "Foley artist",
  "Set dresser", "Script supervisor", "Prop master", "Stunt double", "Location scout",
];

const read = (key: string) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null; // private windows may refuse
  }
};
const write = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    // It's only a convenience.
  }
};

/** People who haven't given a name get a job on the crew instead. */
export function myName() {
  const kept = read("name");
  if (kept) return kept;
  const job = jobs[Math.floor(Math.random() * jobs.length)]!;
  write("name", job);
  return job;
}
export const keepName = (name: string) => write("name", name);
