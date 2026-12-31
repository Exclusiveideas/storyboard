import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { WebSocket } from "ws";
import { expect, test } from "vitest";
import { Board } from "../board/board.ts";
import { isChange, isHere } from "../board/check.ts";
import type { Change } from "../board/change.ts";
import { limits, serverLimits } from "../board/limits.ts";
import type { ToBrowser } from "../board/message.ts";
import { Rooms } from "../server/rooms.ts";
import { Store } from "../server/store.ts";

const name = "aaaaaaaaaaaa";

/** Someone with this board open, whose connection we can read. */
function visit(rooms: Rooms, site: string, after = 0) {
  const heard: ToBrowser[] = [];
  const socket = { OPEN: 1, readyState: 1, closed: 0, send: (t: string) => heard.push(JSON.parse(t)), close(code: number) { this.closed = code; } };
  const person = rooms.enter(name, site, socket as unknown as WebSocket, after)!;
  const board = new Board(site);
  board.onChange = (c) => rooms.arrive(name, person, [c]);
  const find = <K extends string>(key: K) => heard.filter((m) => key in m) as Extract<ToBrowser, Record<K, unknown>>[];
  return { person, board, socket, find, shared: () => find("changes").flatMap((m) => m.changes) };
}

test("a change is saved, then shared, and repeats are ignored", () => {
  const store = new Store(":memory:");
  const rooms = new Rooms(store);
  const [ada, tunde] = [visit(rooms, "ada"), visit(rooms, "tunde")];
  ada.board.add();
  expect(tunde.shared()).toHaveLength(0);
  rooms.save();
  expect(ada.find("saved")).toEqual([{ saved: { ada: 1 } }]);
  expect(tunde.shared()).toHaveLength(1);
  rooms.arrive(name, ada.person, ada.board.missing());
  rooms.save();
  expect(tunde.shared()).toHaveLength(1);
  expect(store.board(name)).toHaveLength(1);
});

test("someone who comes back only gets what they missed", () => {
  const rooms = new Rooms(new Store(":memory:"));
  const ada = visit(rooms, "ada");
  ada.board.add();
  rooms.save();
  const upTo = ada.find("changes").at(-1)!.upTo;
  ada.board.add();
  rooms.save();
  expect(visit(rooms, "tunde", upTo).shared()).toHaveLength(1);
  expect(visit(rooms, "bola").shared()).toHaveLength(2);
});

test("the limits hold", () => {
  const rooms = new Rooms(new Store(":memory:"));
  const ada = visit(rooms, "ada");
  for (let i = 0; i < serverLimits.shots; i++) ada.board.add();
  rooms.save();
  expect(ada.find("refused")).toHaveLength(0);
  ada.board.add();
  rooms.save();
  expect(ada.find("refused")).toHaveLength(1);

  for (let i = 1; i < limits.people; i++) expect(visit(rooms, `p${i}`).person).toBeTruthy();
  expect(visit(rooms, "late").person).toBeNull();
});

test("if saving fails, nobody is told it worked, and everyone starts again from the disk", () => {
  const store = new Store(":memory:");
  const rooms = new Rooms(store);
  const [ada, tunde] = [visit(rooms, "ada"), visit(rooms, "tunde")];
  store.add = () => { throw new Error("the disk is full"); };
  ada.board.add();
  expect(() => rooms.save()).toThrow("the disk is full");
  expect(ada.find("saved")).toHaveLength(0);
  expect(tunde.shared()).toHaveLength(0);
  expect([ada.socket.closed, tunde.socket.closed]).toEqual([1012, 1012]);
  expect(rooms.open.size).toBe(0);
});

test("quiet boards are deleted, but not while someone has them open", () => {
  const store = new Store(":memory:");
  const rooms = new Rooms(store);
  const ada = visit(rooms, "ada");
  ada.board.add();
  rooms.save();
  expect(store.dropQuiet(Date.now() + 1000, rooms.open)).toBe(0);
  rooms.leave(name, ada.person);
  expect(store.dropQuiet(Date.now() + 1000, rooms.open)).toBe(1);
  expect(store.has(name)).toBe(false);
});

test("nonsense from a stranger's browser is refused", () => {
  const good: Change = { t: "draw", on: "ada:1", tool: "pencil", points: [1, 2], site: "ada", count: 2, time: 2 };
  expect(isChange(good)).toBe(true);
  const bad: unknown[] = [
    null, 7, [], {}, { ...good, points: [1] }, { ...good, points: [1, NaN] }, { ...good, points: ["1", "2"] },
    { ...good, points: Array(5000).fill(1) }, { ...good, tool: "laser" }, { ...good, on: "__proto__" },
    { ...good, site: "__proto__" }, { ...good, count: 0 }, { ...good, count: 1.5 }, { ...good, time: 1e300 },
    { ...good, t: "set", key: "seconds", to: "5" }, { ...good, t: "set", key: "place", to: "" },
    { ...good, t: "set", key: "place", to: "A0" }, { ...good, t: "delete", on: "film", seen: {} },
    { ...good, t: "delete", seen: null }, { ...good, t: "type", at: null, side: "up", text: "a" },
    { ...good, t: "type", at: null, side: "left", text: "" }, { ...good, t: "cut", letters: [], gone: true },
    { ...good, t: "name", on: "film", name: "x".repeat(31) },
  ];
  for (const x of bad) expect(isChange(x), JSON.stringify(x)).toBe(false);
  expect(isHere({ shot: null })).toBe(true);
  expect(isHere({ shot: "ada:1", pencil: [1, 2], line: { tool: "red", points: [1, 2] } })).toBe(true);
  for (const x of [null, {}, { shot: 1 }, { shot: null, pencil: "left" }, { shot: null, line: null }, { shot: null, line: { tool: "red", points: "x" } }])
    expect(isHere(x), JSON.stringify(x)).toBe(false);
});

test("coming back to another version of the server includes what the first one just saved", () => {
  const folder = mkdtempSync(join(tmpdir(), "storyboard-"));
  const [old, next] = [new Store(join(folder, "a.db")), new Store(join(folder, "a.db"))];
  const [before, after] = [new Rooms(old), new Rooms(next)];
  visit(after, "tunde"); // so the new version has this board open already
  const ada = visit(before, "ada");
  ada.board.add();
  before.save();
  expect(ada.find("saved")).toHaveLength(1);
  expect(visit(after, "ada2").shared()).toHaveLength(1);
  old.close();
  next.close();
  rmSync(folder, { recursive: true });
});
