// The walls that were open in this browser lately. There are no accounts, so
// without this a lost link would be a lost film.

export type Kept = { name: string; title: string; opened: number };

const key = "walls";
const days = 7; // an untouched wall is cleared by then
const most = 4;

export function walls(): Kept[] {
  try {
    const kept = JSON.parse(localStorage.getItem(key) ?? "[]") as Kept[];
    return kept.filter((w) => /^[a-z0-9]{12,24}$/.test(w.name) && Date.now() - w.opened < days * 86_400_000);
  } catch {
    return []; // private windows may refuse
  }
}

function keep(list: Kept[]) {
  try {
    if (list.length) localStorage.setItem(key, JSON.stringify(list.slice(0, most)));
    else localStorage.removeItem(key);
  } catch {
    // Then the link is the only way back.
  }
}

const without = (name: string) => walls().filter((w) => w.name !== name);

export const rememberWall = (name: string, title: string) => keep([{ name, title, opened: Date.now() }, ...without(name)]);
export const forgetWall = (name: string) => keep(without(name));
export const forgetWalls = () => keep([]);
