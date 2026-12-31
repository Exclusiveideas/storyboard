import { afterEach, expect, test, vi } from "vitest";
import type { WebSocket as Socket } from "ws";
import { Rooms } from "../server/rooms.ts";
import { Store } from "../server/store.ts";
import { LiveBoard } from "../web/src/live.ts";
import type { ToServer } from "../board/message.ts";
import { Device } from "./device.ts";
import { look } from "./random.ts";

const name = "aaaaaaaaaaaa";
const pages: LiveBoard[] = [];
let rooms: Rooms;
let store: Store;
let internet = true;
let deaf = false; // the server never gets what we send
let cut: (() => void)[] = [];

/** The browser's side of a connection, joined straight to the real rooms. */
class Wire {
  static OPEN = 1;
  readyState = 1;
  onmessage: (e: { data: string }) => void = () => {};
  onclose: (e: { code: number }) => void = () => {};
  private send_: (text: string) => void = () => {};
  constructor(url: string) {
    const q = new URL(url).searchParams;
    const drop = (code: number) => {
      if (this.readyState !== 1) return;
      this.readyState = 3;
      queueMicrotask(() => this.onclose({ code }));
    };
    if (!internet) {
      drop(1006);
      return;
    }
    const there = { OPEN: 1, readyState: 1, close: drop, send: (data: string) => queueMicrotask(() => this.readyState === 1 && this.onmessage({ data })) };
    const person = rooms.enter(name, q.get("site")!, there as unknown as Socket, Number(q.get("after")))!;
    this.send_ = (text) => {
      const m = JSON.parse(text) as ToServer;
      if ("changes" in m && !deaf) rooms.arrive(name, person, m.changes);
    };
    this.close = () => { rooms.leave(name, person); drop(1000); };
    cut.push(() => { rooms.leave(name, person); drop(1006); });
  }
  send(text: string) { this.send_(text); }
  close() {}
}
vi.stubGlobal("WebSocket", Wire);

const settle = async () => {
  for (let i = 0; i < 4; i++) {
    await new Promise((done) => setTimeout(done, 1));
    rooms.save();
  }
};
const begin = () => { store = new Store(":memory:"); rooms = new Rooms(store); };
const visit = async (device: Device) => {
  const page = new LiveBoard(`ws://x/live/${name}`, "Ada", device.open(name));
  pages.push(page);
  await settle();
  return page;
};
const unplug = async () => { internet = false; for (const c of cut.splice(0)) c(); await settle(); };

afterEach(() => { for (const p of pages.splice(0)) p.close(); internet = true; deaf = false; cut = []; });

/** Two shots saved, then work with no internet, then the page is closed. */
async function closeOffline(device: Device) {
  const page = await visit(device);
  const shot = page.board.add();
  page.board.write(shot, "The boat");
  await settle();
  await unplug();
  page.board.write(shot, "The last boat leaves");
  page.board.draw(shot, "pencil", [1, 2, 3, 4]);
  page.board.add();
  expect([page.status, page.atRisk]).toEqual(["offline", false]);
  const seen = look(page.board);
  page.close();
  internet = true;
  return seen;
}

test("closing the page offline loses nothing, and the next visit saves it", async () => {
  begin();
  const device = new Device();
  const seen = await closeOffline(device);
  const back = await visit(device);
  expect(look(back.board)).toBe(seen);
  expect([back.waiting, device.kept.size]).toEqual([0, 0]);
  expect(back.notice).toMatch(/from your last visit are saved now/);
  expect(look((await visit(new Device())).board)).toBe(seen);
});

test("changes the server had already saved aren't added twice", async () => {
  begin();
  const device = new Device();
  const page = await visit(device);
  page.board.add();
  const kept = [...device.kept];
  await settle();
  page.close();
  for (const [k, v] of kept) device.kept.set(k, v); // the answer never came
  const back = await visit(device);
  expect([back.board.size, back.notice, device.kept.size]).toEqual([1, null, 0]);
});

test("two visits in a row that can't send, the second building on the first", async () => {
  begin();
  const device = new Device();
  await closeOffline(device);
  deaf = true;
  const second = await visit(device);
  second.board.write(second.board.list()[0]!.id, "The last boat leaves early");
  const seen = look(second.board);
  second.close();
  deaf = false;
  const third = await visit(device);
  expect(look(third.board)).toBe(seen);
  expect([third.waiting, device.kept.size]).toEqual([0, 0]);
  expect(look((await visit(new Device())).board)).toBe(seen);
});

test("another open page keeps its own changes", async () => {
  begin();
  const device = new Device();
  const [one, two] = [await visit(device), await visit(device)];
  await unplug();
  one.board.add();
  internet = true;
  two.hurry();
  await vi.waitFor(() => expect(two.status).toBe("online"));
  await settle();
  expect([two.waiting, two.notice]).toEqual([0, null]);
  await vi.waitFor(async () => { await settle(); expect(two.board.size).toBe(1); }, 3000);
  expect(device.kept.size).toBe(0);
});

test("a film that was cleared says so once, and doesn't hold up new work", async () => {
  begin();
  const device = new Device();
  await closeOffline(device);
  begin(); // everything on the server is gone
  const back = await visit(device);
  expect(back.notice).toMatch(/couldn’t be saved/);
  expect(device.kept.size).toBe(0);
  back.board.add();
  await settle();
  expect([back.waiting, back.board.size]).toEqual([0, 1]);
});

test("without room in the browser, the page knows that closing isn't safe", async () => {
  begin();
  const device = new Device();
  const page = await visit(device);
  await unplug();
  device.room = 0;
  page.board.add();
  expect(page.atRisk).toBe(true);
  internet = true;
  page.hurry();
  await vi.waitFor(async () => { await settle(); expect(page.atRisk).toBe(false); });
});

test("old and broken leftovers are cleared, on every board", () => {
  const device = new Device();
  const change = { t: "name", on: "film", name: "Ada", site: "ada", count: 1, time: 1 };
  device.kept.set("unsent/old/ada/1", JSON.stringify({ at: Date.now() - 31 * 86_400_000, change }));
  device.kept.set("unsent/other/ada/1", JSON.stringify({ at: Date.now(), change }));
  device.kept.set("unsent/broken/ada/1", "{");
  device.kept.set("name", "Ada");
  device.open(name);
  expect([...device.kept.keys()]).toEqual(["unsent/other/ada/1", "name"]);
});
