import { Board } from "../board/board.ts";
import { isChange } from "../board/check.ts";
import type { Change } from "../board/change.ts";
import { limits } from "../board/limits.ts";

/** The same seed always gives the same numbers, so a failure can be repeated. */
export function dice(seed: number) {
  let n = (seed * 7919) % 2147483647 || 1;
  return (sides: number) => (n = (n * 48271) % 2147483647) % sides;
}

/** Do something a person might do. */
export function doSomething(board: Board, roll: (sides: number) => number) {
  const shots = board.list();
  const shot = shots[roll(shots.length || 1)];
  const what = roll(16);
  if (!shot || (what === 0 && shots.length < limits.shots)) return void board.add(roll(shots.length + 1));
  const letters = [...shot.caption];
  if (what === 1) board.move(shot.id, roll(shots.length));
  else if (what === 2) board.delete(shot.id);
  else if (what === 3) board.setSeconds(shot.id, 1 + roll(9));
  else if (what < 7) board.draw(shot.id, "pencil", [roll(1600), roll(900), roll(1600), roll(900)]);
  else if (what === 7) board.rub(shot.id, shot.lines.slice(0, 1).map((l) => `${l.site}:${l.count}`));
  else if (what === 8) board.undo();
  else if (what === 9) board.redo();
  else if (what === 10 && letters.length) {
    letters.splice(roll(letters.length), 1 + roll(3));
    board.write(shot.id, letters.join(""));
  } else if (letters.length < limits.caption - 10) {
    letters.splice(roll(letters.length + 1), 0, `<${board.site}é🎬>`);
    board.write(shot.id, letters.join(""));
  }
}

/** Everything people can see, to compare two boards. */
export const look = (board: Board) => JSON.stringify([board.title, board.list()]);

export function copy(change: Change): Change {
  if (!isChange(change)) throw new Error("a board made a change the server would refuse: " + JSON.stringify(change));
  return JSON.parse(JSON.stringify(change)) as Change;
}

export function swap(a: Board, b: Board) {
  for (const c of a.missing(b.have)) b.apply(copy(c));
  for (const c of b.missing(a.have)) a.apply(copy(c));
}
