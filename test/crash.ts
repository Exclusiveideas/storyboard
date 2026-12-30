// Twenty people on four boards edit at random with the real server and the real
// browser code, while things go wrong. In the end every board must be the same
// for everyone, and hold every change anyone made.
//
//   node test/crash.ts kill     the server is killed without warning, again and again
//   node test/crash.ts update   a new version takes over while the old one still runs
import { spawn, type ChildProcess } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { createServer, connect, type Socket } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { LiveBoard } from "../web/src/live.ts";
import { doSomething, look } from "./random.ts";

const mode = process.argv[2] === "update" ? "update" : "kill";
const seconds = Number(process.argv[3] ?? 20);
const base = mode === "kill" ? 4100 : 4200;
const folder = mkdtempSync(join(tmpdir(), "storyboard-"));
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
const roll = (sides: number) => Math.floor(Math.random() * sides);

const start = (port: number) =>
  spawn("node", ["--disable-warning=ExperimentalWarning", "server/main.ts"], {
    env: { ...process.env, DATA: folder, PORT: String(port) }, stdio: ["ignore", "ignore", "inherit"],
  });

// A front door, like the one in front of the real server. It can cut people off
// and send new visits to another version.
let target = base + 1;
const open = new Set<Socket>();
createServer((from) => {
  const to = connect(target, "127.0.0.1");
  open.add(from);
  for (const [a, b] of [[from, to], [to, from]] as const) {
    a.pipe(b);
    a.on("error", () => {});
    a.on("close", () => { b.destroy(); open.delete(from); });
  }
}).listen(base);

let server: ChildProcess = start(target);
await wait(1000);

const boards = Array.from({ length: 4 }, (_, i) => `testboard00000${i}`);
const url = (board: string) => `ws://127.0.0.1:${base}/live/${board}`;
const people = Array.from({ length: 20 }, (_, i) => ({ on: boards[i % 4]!, live: new LiveBoard(url(boards[i % 4]!), `Person ${i}`) }));
let changes = 0;
for (const { live } of people) {
  const pass = live.board.onChange;
  live.board.onChange = (c) => { changes++; pass(c); };
}

const end = Date.now() + seconds * 1000;
const work = people.map(async ({ live }) => {
  while (Date.now() < end) {
    if (live.loaded) doSomething(live.board, roll);
    await wait(roll(200));
  }
});

let kills = 0;
let cuts = 0;
if (mode === "kill") {
  while (Date.now() < end) {
    await wait(400 + roll(800));
    if (roll(3)) {
      server.kill("SIGKILL");
      kills++;
      await wait(roll(300));
      server = start(target);
    } else {
      [...open][roll(open.size)]?.destroy();
      cuts++;
    }
  }
} else {
  await wait((seconds * 1000) / 4);
  const next = start(base + 2);
  await wait(1000);
  target = base + 2; // new visits go to the new version
  for (const socket of [...open].slice(0, 10)) socket.destroy();
  await wait(1500);
  // Two people on the same board, with a version each, must still see each other.
  const [a, b] = [people[0]!.live, people.filter((p) => p.on === boards[0])[4]!.live];
  a.board.retitle("Hello from the other version");
  const asked = Date.now();
  while (b.board.title !== a.board.title && Date.now() - asked < 5000) await wait(2);
  console.log(`people on different versions saw each other after ${Date.now() - asked} ms`);
  await wait((seconds * 1000) / 4);
  server.kill("SIGTERM");
  server = next;
}

await Promise.all(work);
for (let i = 0; i < 100 && people.some((p) => p.live.waiting || p.live.status !== "online"); i++) await wait(100);
await wait(500);

let wrong = 0;
let kept = 0;
for (const name of boards) {
  const here = people.filter((p) => p.on === name).map((p) => p.live);
  const late = new LiveBoard(url(name), "Latecomer");
  while (!late.loaded) await wait(20);
  await wait(300);
  if (new Set([...here, late].map((l) => look(l.board))).size !== 1) wrong++;
  kept += late.board.missing().length - 1; // without the latecomer's own name
  late.close();
}
const unsaved = people.reduce((n, p) => n + p.live.waiting, 0);
const refused = people.filter((p) => p.live.notice).map((p) => p.live.notice);
console.log({ mode, changes, kept, kills, cuts, wrong, unsaved, refused });
server.kill();
rmSync(folder, { recursive: true });
process.exit(wrong || unsaved || refused.length || kept !== changes ? 1 : 0);
