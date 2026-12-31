import { useCallback, useEffect, useState } from "react";
import { high, paint, wide, type Drawn } from "./ink.ts";

// The films that were open in this browser. There are no accounts, so without this
// a lost link would be a lost film.

export type Kept = { name: string; title: string; shots: number; seconds: number; picture: string; opened: number };

const key = "walls";
const days = 30; // the server says which ones are really gone, this is for when it can't
const most = 24;

export function walls(): Kept[] {
  try {
    const kept = JSON.parse(localStorage.getItem(key) ?? "[]") as Partial<Kept>[];
    return kept
      .map((w) => ({ name: "", title: "", shots: 0, seconds: 0, picture: "", opened: 0, ...w }))
      .filter((w) => /^[a-z0-9]{12,24}$/.test(w.name) && Date.now() - w.opened < days * 86_400_000);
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

export const rememberWall = (wall: Omit<Kept, "opened">) => keep([{ ...wall, opened: Date.now() }, ...without(wall.name)]);
export const forgetWall = (name: string) => keep(without(name));

/** A small picture of a drawing, to show in the list. */
export function picture(lines: Drawn[]): string {
  if (!lines.length) return "";
  const canvas = document.createElement("canvas");
  canvas.width = 480;
  canvas.height = (480 * high) / wide;
  paint(canvas, lines);
  return canvas.toDataURL("image/webp", 0.7);
}

/** Does this browser still hold changes that the server hasn't saved? */
const unsent = (name: string) => Object.keys(localStorage).some((k) => k.startsWith(`unsent/${name}/`));

export type Film = Kept & { /** Milliseconds until it's cleared, if we know. */ left?: number; unsent?: boolean };

/** The films in this browser, without the ones that are gone from the server. */
export function useFilms() {
  const [films, setFilms] = useState<Film[]>(walls);
  const look = useCallback(async () => {
    const all = walls();
    setFilms(all);
    if (!all.length) return;
    try {
      const res = await fetch("/api/films", { method: "POST", body: JSON.stringify(all.map((w) => w.name)) });
      if (!res.ok) return;
      const left = (await res.json()) as Record<string, number>;
      const here = all.map((w) => ({ ...w, left: left[w.name], unsent: unsent(w.name) })).filter((w) => w.left !== undefined || w.unsent);
      for (const w of all) if (!here.some((h) => h.name === w.name)) forgetWall(w.name);
      setFilms(here);
    } catch {
      // Offline. The list we have will do.
    }
  }, []);
  useEffect(() => {
    void look();
    // The browser may bring this page back as it was, after you worked on a film.
    const back = (e: PageTransitionEvent) => e.persisted && void look();
    addEventListener("pageshow", back);
    return () => removeEventListener("pageshow", back);
  }, [look]);

  const takeOff = (film: Film) => {
    forgetWall(film.name);
    setFilms((old) => old.filter((f) => f.name !== film.name));
  };
  const putBack = (film: Film, at: number) => {
    const list = without(film.name);
    list.splice(at, 0, film);
    keep(list);
    setFilms((old) => [...old.slice(0, at), film, ...old.slice(at)]);
  };
  return { films, takeOff, putBack };
}
