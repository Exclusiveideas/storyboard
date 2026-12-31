import { describe, expect, test } from "vitest";
import { Board } from "../board/board.ts";
import { isChange } from "../board/check.ts";
import { limits } from "../board/limits.ts";
import { between, isPlace } from "../board/place.ts";
import { film } from "../web/src/film.ts";
import { copy, dice, doSomething, look, swap } from "./random.ts";

/** Two people on the same board, with one shot. */
function pair() {
  const a = new Board("ada");
  const b = new Board("tunde");
  const shot = a.add();
  swap(a, b);
  return { a, b, shot };
}

describe("when two people change the same thing", () => {
  test("both sentences stay whole", () => {
    const { a, b, shot } = pair();
    for (const letter of "Rain starts. ") a.write(shot, a.caption(shot) + letter);
    for (const letter of "Nobody waves. ") b.write(shot, b.caption(shot) + letter);
    swap(a, b);
    expect(a.caption(shot)).toBe("Rain starts. Nobody waves. ");
    expect(b.caption(shot)).toBe(a.caption(shot));
  });

  test("sentences typed backwards stay whole too", () => {
    const { a, b, shot } = pair();
    for (const letter of "cba") a.write(shot, letter + a.caption(shot));
    for (const letter of "zyx") b.write(shot, letter + b.caption(shot));
    swap(a, b);
    expect(["abcxyz", "xyzabc"]).toContain(a.caption(shot));
  });

  test("a moved shot is in one place", () => {
    const { a, b, shot } = pair();
    a.add();
    a.add();
    swap(a, b);
    a.move(shot, 1);
    b.move(shot, 2);
    swap(a, b);
    expect(a.list().filter((s) => s.id === shot)).toHaveLength(1);
    expect(look(a)).toBe(look(b));
  });

  test("deleting a shot brings it back if someone was still working on it", () => {
    const { a, b, shot } = pair();
    b.draw(shot, "pencil", [1, 1, 9, 9]);
    a.delete(shot);
    expect(a.list()).toHaveLength(0);
    swap(a, b);
    expect(a.list()[0]).toMatchObject({ id: shot, savedFrom: "ada" });
    b.keep(shot);
    swap(a, b);
    expect(a.list()[0]!.savedFrom).toBeNull();
  });

  test("a delete by someone who has seen everything is final", () => {
    const { a, b, shot } = pair();
    b.draw(shot, "pencil", [1, 1, 9, 9]);
    swap(a, b);
    a.delete(shot);
    swap(a, b);
    expect(b.list()).toHaveLength(0);
  });
});

test("the server would accept every line of the sample film", () => {
  const board = new Board("ada");
  const made: unknown[] = [];
  board.onChange = (c) => made.push(c);
  for (const scene of film) {
    const shot = board.add();
    for (const l of scene.lines) board.draw(shot, l.tool, l.points);
    board.write(shot, scene.caption);
    board.setSeconds(shot, scene.seconds);
  }
  expect(made.filter((c) => !isChange(c))).toEqual([]);
  expect(JSON.stringify(made).length).toBeLessThan(limits.bytes / 20);
});

describe("undo", () => {
  test("leaves what was there to start with", () => {
    const { a, shot } = pair();
    a.settle();
    a.write(shot, "Rain.");
    a.undo();
    expect(a.caption(shot)).toBe("");
    expect(a.canUndo).toBe(false);
    a.undo();
    expect(a.size).toBe(1);
  });

  test("only undoes your own work", () => {
    const { a, b, shot } = pair();
    a.write(shot, "Mine. ");
    swap(a, b);
    b.write(shot, "Mine. Yours. ");
    swap(a, b);
    a.undo();
    swap(a, b);
    expect(b.caption(shot)).toBe("Yours. ");
  });

  test("leaves a shot that someone else has used", () => {
    const { a, b, shot } = pair();
    b.write(shot, "Hello");
    swap(a, b);
    a.undo();
    expect(a.list()).toHaveLength(1);
  });

  test("a typo you fixed doesn't come back with redo", () => {
    const { a, shot } = pair();
    a.write(shot, "teh");
    a.write(shot, "t");
    a.write(shot, "the");
    a.undo();
    a.redo();
    expect(a.caption(shot)).toBe("the");
  });

  test("going all the way back and forward again changes nothing", () => {
    for (let seed = 1; seed <= 200; seed++) {
      const roll = dice(seed);
      const board = new Board("ada");
      const kept = board.add();
      const other = new Board("tunde");
      swap(board, other);
      other.write(kept, "Not Ada's");
      swap(board, other);
      const first = look(board);
      for (let i = 0; i < 40; i++) {
        let next = roll(14);
        // Everything except undo and redo themselves.
        doSomething(board, (sides) => (sides === 16 ? (next = next >= 8 ? next + 2 : next) : roll(sides)));
      }
      const last = look(board);
      while (board.canUndo) board.undo();
      expect(JSON.parse(look(board))[1].map((s: { caption: string }) => s.caption)).toEqual(
        JSON.parse(first)[1].map((s: { caption: string }) => s.caption),
      );
      while (board.canRedo) board.redo();
      expect(JSON.parse(look(board)), `seed ${seed}`).toEqual(JSON.parse(last));
    }
  });
});

test("there is always a place between two places", () => {
  const roll = dice(1);
  const places: string[] = [];
  for (let i = 0; i < 3000; i++) {
    const at = i < 1000 ? roll(places.length + 1) : i < 2000 ? 0 : places.length;
    const made = between(places[at - 1] ?? null, places[at] ?? null);
    expect(places[at - 1] === undefined || places[at - 1]! < made).toBe(true);
    expect(places[at] === undefined || made < places[at]!).toBe(true);
    if (made.length < 200) expect(isPlace(made), made).toBe(true);
    places.splice(at, 0, made);
  }
});

// The big one. A few people edit at random while the network loses, repeats and
// shuffles what they send. Then everyone reconnects and must see the same board.
test("boards never disagree and nobody's work is lost", { timeout: 30_000 }, () => {
  let changes = 0;
  let saved = 0;
  for (let seed = 1; seed <= 1500; seed++) {
    const roll = dice(seed);
    const boards = Array.from({ length: 2 + roll(4) }, (_, i) => new Board("abcde"[i]!));
    const post: { to: Board; change: string }[] = [];
    const cut = new Set<string>();
    const rubbed = new Set<string>();
    for (const board of boards)
      board.onChange = (c) => {
        changes++;
        if (c.t === "cut") for (const l of c.letters) cut.add(l);
        if (c.t === "rub") rubbed.add(c.line);
        for (const to of boards) if (to !== board) post.push({ to, change: JSON.stringify(copy(c)) });
      };
    for (let i = 0; i < 100; i++) {
      doSomething(boards[roll(boards.length)]!, roll);
      for (let n = roll(4); n > 0 && post.length; n--) {
        const at = roll(post.length);
        const { to, change } = post[at]!;
        if (roll(5)) post.splice(at, 1); // or it will arrive again
        if (roll(6)) to.apply(JSON.parse(change)); // or it is lost
      }
    }
    for (let round = 0; round < 2; round++) for (const a of boards) for (const b of boards) swap(a, b);
    const seen = new Set(boards.map(look));
    expect(seen.size, `seed ${seed}`).toBe(1);

    // Everything on a shot that is still there, or that nobody deleted, is visible.
    const board = boards[0]!;
    const shots = new Map(board.list().map((s) => [s.id, s]));
    const all = board.missing();
    const deleted = new Map<string, Record<string, number>[]>();
    for (const c of all) if (c.t === "delete") deleted.set(c.on, [...(deleted.get(c.on) ?? []), c.seen]);
    for (const c of all) {
      if (c.t !== "draw" && c.t !== "type") continue;
      const shot = shots.get(c.on);
      if (!shot) {
        const knew = deleted.get(c.on)?.some((s) => (s[c.site] ?? 0) >= c.count);
        expect(knew, `seed ${seed}: a shot went away without its work being seen`).toBe(true);
      } else if (c.t === "draw" && !rubbed.has(`${c.site}:${c.count}`)) {
        expect(shot.lines.some((l) => l.site === c.site && l.count === c.count), `seed ${seed}`).toBe(true);
      } else if (c.t === "type") {
        const letters = [...c.text];
        if (letters.every((_, i) => !cut.has(`${c.site}:${c.count + i}`)))
          for (const l of new Set(letters)) expect(shot.caption).toContain(l);
      }
    }
    saved += [...shots.values()].filter((s) => s.savedFrom).length;
  }
  console.log(`${changes} changes, ${saved} shots saved from a delete`);
});
