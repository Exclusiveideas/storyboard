import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import type { WebSocket } from "ws";
import { afterEach, expect, test } from "vitest";
import { Board } from "../board/board.ts";
import { Reports } from "../server/reports.ts";
import { Rooms } from "../server/rooms.ts";
import { Store } from "../server/store.ts";

const name = "aaaaaaaaaaaa";
const key = "a-long-enough-key";
const good = { board: name, why: "hurtful", words: "Shot 2" };
let done: () => void = () => {};
afterEach(() => done());

async function begin(secret: string | undefined = key) {
  const store = new Store(":memory:");
  const rooms = new Rooms(store);
  const closed: number[] = [];
  const socket = { OPEN: 1, readyState: 1, send: () => {}, close: (code: number) => closed.push(code) } as unknown as WebSocket;
  const person = rooms.enter(name, "ada", socket, 0)!;
  const ada = new Board("ada");
  ada.onChange = (c) => rooms.arrive(name, person, [c]);
  ada.add();
  rooms.save();
  const reports = new Reports(store, rooms, secret, () => "someone");
  const http = createServer((req, res) => void reports.answer(req, res));
  await new Promise<void>((ready) => http.listen(0, ready));
  done = () => http.close();
  const site = `http://127.0.0.1:${(http.address() as AddressInfo).port}`;
  const post = (path: string, body: unknown, headers: Record<string, string> = {}) =>
    fetch(site + path, { method: "POST", body: JSON.stringify(body), headers: { origin: site, ...headers } });
  const mine = { authorization: `Bearer ${key}` };
  const get = (path: string, headers: Record<string, string> = mine) => fetch(site + path, { headers });
  return { store, rooms, ada, closed, reports, post, get, mine };
}

test("a report reaches the owner, and only the owner", async () => {
  const { post, get } = await begin();
  expect((await post("/api/report", good)).status).toBe(204);
  expect(await (await get("/api/reports")).json()).toMatchObject([{ board: name, reports: [{ why: "hurtful", words: "Shot 2" }] }]);
  expect(await (await get(`/api/reports/${name}`)).json()).toHaveLength(1);
  expect(await (await get("/api/waiting", {})).json()).toEqual({ waiting: 1 });
  for (const path of ["/api/reports", `/api/reports/${name}`]) expect((await get(path, {})).status).toBe(401);
  expect((await post(`/api/reports/${name}`, { act: "remove" })).status).toBe(401);
});

test("a board that is taken down stays down", async () => {
  const { store, rooms, ada, closed, post, mine } = await begin();
  await post("/api/report", good);
  ada.add(); // still on its way when the board goes
  expect((await post(`/api/reports/${name}`, { act: "remove" }, mine)).status).toBe(204);
  rooms.save();
  expect(closed).toEqual([4003]);
  expect([store.has(name), store.removed(name), store.reports()]).toEqual([false, true, []]);
});

test("a board that is left up keeps everything but its reports", async () => {
  const { store, post, mine } = await begin();
  await post("/api/report", good);
  await post(`/api/reports/${name}`, { act: "keep" }, mine);
  expect([store.has(name), store.removed(name), store.reports()]).toEqual([true, false, []]);
});

test("nonsense, other sites and too many reports are refused", async () => {
  const { store, reports, post } = await begin();
  for (const bad of [null, {}, { ...good, board: "x" }, { ...good, why: "toString" }, { ...good, words: "a".repeat(501) }, { ...good, words: "a".repeat(9000) }])
    expect((await post("/api/report", bad)).status).toBe(400);
  expect((await post("/api/report", { ...good, board: "bbbbbbbbbbbb" })).status).toBe(404);
  expect((await post("/api/report", good, { origin: "https://example.com" })).status).toBe(403);
  for (let i = 0; i < 5; i++) expect((await post("/api/report", good)).status).toBe(204);
  expect((await post("/api/report", good)).status).toBe(429);
  reports.forget();
  expect((await post("/api/report", good)).status).toBe(204);
  expect(store.reports()[0]!.reports).toHaveLength(6);
});

test("guessing the key stops working, and without a key there is no way in", async () => {
  const { get } = await begin();
  for (let i = 0; i < 10; i++) expect((await get("/api/reports", { authorization: "Bearer guess" })).status).toBe(401);
  expect((await get("/api/reports")).status).toBe(429);
  done();
  for (const secret of ["", "short"]) {
    const other = await begin(secret);
    expect((await other.get("/api/reports", { authorization: `Bearer ${secret}` })).status).toBe(503);
    done();
  }
});

test("anyone can ask how long the boards they know have left", async () => {
  const { store, post } = await begin();
  const left = (await (await post("/api/films", [name, "bbbbbbbbbbbb"])).json()) as Record<string, number>;
  expect(Object.keys(left)).toEqual([name]);
  expect(left[name]).toBeGreaterThan(6.9 * 86_400_000);
  expect(left[name]).toBeLessThanOrEqual(7 * 86_400_000);
  store.remove(name);
  expect(await (await post("/api/films", [name])).json()).toEqual({});
  for (const bad of [null, {}, ["x"], Array(51).fill(name)]) expect((await post("/api/films", bad)).status).toBe(400);
  expect((await post("/api/films", [name], { origin: "https://example.com" })).status).toBe(403);
});
