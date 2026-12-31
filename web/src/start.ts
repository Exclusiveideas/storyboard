import type { Board } from "../../board/board.ts";
import type { Scene } from "./film.ts";

const newName = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) => (n % 36).toString(36)).join("");

type First = { title: string; scenes: Scene[] };

/** Open a new wall, with some shots already on it if you bring any. */
export function start(first?: First) {
  try {
    if (first) sessionStorage.setItem("first", JSON.stringify(first));
    else sessionStorage.removeItem("first");
  } catch {
    // Then the wall starts with empty frames.
  }
  location.assign(`/b/${newName()}#new`);
}

/** Put up what the front page sent along. */
export function fill(board: Board) {
  let first: First | null = null;
  try {
    first = JSON.parse(sessionStorage.getItem("first") ?? "null") as First | null;
    sessionStorage.removeItem("first");
  } catch {
    // As above.
  }
  if (first?.title) board.retitle(first.title);
  hang(board, first?.scenes ?? []);
}

/** Hang these scenes, with at least three frames: a beginning, a middle and an end. */
export function hang(board: Board, scenes: Scene[]) {
  for (let i = 0; i < Math.max(3, scenes.length); i++) {
    const shot = board.add();
    const scene = scenes[i];
    if (!scene) continue;
    for (const l of scene.lines) board.draw(shot, l.tool, l.points);
    if (scene.caption) board.write(shot, scene.caption);
    board.setSeconds(shot, scene.seconds);
  }
  board.settle();
}
