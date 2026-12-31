import { createHash, timingSafeEqual } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";
import { keptDays } from "../board/limits.ts";
import { isBoardName, isReport } from "../board/report.ts";
import type { Rooms } from "./rooms.ts";
import type { Store } from "./store.ts";

const most = { reportsPerHour: 5, wrongKeysPerHour: 10, forOneBoard: 20, waiting: 1000, bytes: 8000, films: 50 };

const hash = (text: string) => createHash("sha256").update(text).digest();

async function read(req: IncomingMessage): Promise<unknown> {
  let text = "";
  for await (const part of req.setEncoding("utf8")) {
    text += part;
    if (text.length > most.bytes) throw new Error("too long");
  }
  return JSON.parse(text);
}

/** Lets anyone report a board, and lets whoever holds the key look at the reports
 *  and take boards down. Without a key, nobody can. */
export class Reports {
  private store: Store;
  private rooms: Rooms;
  private key: Buffer | null;
  private visitor: (req: IncomingMessage) => string;
  private sent = new Map<string, number>();
  private wrong = new Map<string, number>();

  constructor(store: Store, rooms: Rooms, key: string | undefined, visitor: (req: IncomingMessage) => string) {
    this.store = store;
    this.rooms = rooms;
    this.key = key && key.length >= 12 ? hash(key) : null;
    this.visitor = visitor;
  }

  /** Called every hour. */
  forget() {
    this.sent.clear();
    this.wrong.clear();
  }

  async answer(req: IncomingMessage, res: ServerResponse) {
    const say = (status: number, body?: unknown) => {
      res.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" });
      res.end(body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body));
    };
    try {
      await this.route(req, say);
    } catch {
      say(400);
    }
  }

  private async route(req: IncomingMessage, say: (status: number, body?: unknown) => void) {
    const path = (req.url ?? "").split("?")[0]!;
    const post = req.method === "POST";
    if (!post && req.method !== "GET") return say(405);
    // Only the number, so that something outside can tell me to come and look.
    if (path === "/api/waiting" && !post) return say(200, { waiting: this.store.reports().length });
    // Another site mustn't send reports from its visitors' browsers.
    if (post && req.headers.origin?.replace(/^https?:\/\//, "") !== req.headers.host) return say(403);
    if (path === "/api/report" && post) return this.take(req, say);
    if (path === "/api/films" && post) return this.films(req, say);

    if (!path.startsWith("/api/reports")) return say(404);
    if (!this.key) return say(503);
    const from = this.visitor(req);
    if ((this.wrong.get(from) ?? 0) >= most.wrongKeysPerHour) return say(429);
    if (!timingSafeEqual(hash(req.headers.authorization?.replace(/^Bearer /, "") ?? ""), this.key)) {
      this.wrong.set(from, (this.wrong.get(from) ?? 0) + 1);
      return say(401);
    }
    if (path === "/api/reports" && !post) return say(200, this.store.reports());
    const board = path.slice("/api/reports/".length);
    if (!isBoardName(board)) return say(404);
    if (!post) return say(200, `[${this.store.board(board).map((r) => r.body).join()}]`);
    const { act } = (await read(req)) as { act?: unknown };
    if (act === "remove") this.rooms.remove(board);
    else if (act === "keep") this.store.dropReports(board);
    else return say(400);
    say(204);
  }

  /** Which of these boards are still here, and how long each has left. You have to
   *  know a board's name to ask about it. */
  private async films(req: IncomingMessage, say: (status: number, body?: unknown) => void) {
    const names = await read(req);
    if (!Array.isArray(names) || names.length > most.films || !names.every(isBoardName)) return say(400);
    const left: Record<string, number> = {};
    for (const name of names) {
      const at = this.store.changed(name);
      if (at !== null) left[name] = Math.max(0, at + keptDays * 86_400_000 - Date.now());
    }
    say(200, left);
  }

  private async take(req: IncomingMessage, say: (status: number) => void) {
    const from = this.visitor(req);
    const already = this.sent.get(from) ?? 0;
    if (already >= most.reportsPerHour) return say(429);
    const report = await read(req);
    if (!isReport(report)) return say(400);
    if (!this.store.has(report.board)) return say(404);
    this.sent.set(from, already + 1);
    const all = this.store.reports();
    // Enough to act on. The one who sent it did their part all the same.
    const enough = (all.find((r) => r.board === report.board)?.reports.length ?? 0) >= most.forOneBoard;
    if (!enough && all.length < most.waiting) this.store.report(report);
    say(204);
  }
}
