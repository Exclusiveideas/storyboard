import type { WebSocket } from "ws";
import { Board } from "../board/board.ts";
import type { Change } from "../board/change.ts";
import { limits, serverLimits } from "../board/limits.ts";
import type { Here, ToBrowser } from "../board/message.ts";
import type { Store } from "./store.ts";

/** For all boards together. The server's disk is shared with other projects. */
const mostBytes = 1_500_000_000;

type Person = { site: string; socket: WebSocket };

/** A board that someone has open. */
type Room = { board: Board; bytes: number; people: Set<Person> };

type Arrived = { name: string; from: Person; changes: Change[] };

const send = (to: Person, message: ToBrowser) => sendText(to, JSON.stringify(message));
const sendText = (to: Person, text: string) => {
  if (to.socket.readyState === to.socket.OPEN) to.socket.send(text);
};

export class Rooms {
  private rooms = new Map<string, Room>();
  private arrived: Arrived[] = [];
  private upTo: number;
  private version: number;
  private store: Store;

  constructor(store: Store) {
    this.store = store;
    this.version = store.version();
    this.upTo = store.last();
  }

  get open() {
    return new Set(this.rooms.keys());
  }

  // ---- people ----

  /** Give someone everything after `after`, and tell the others they came.
   *  Says no if the board is full. */
  enter(name: string, site: string, socket: WebSocket, after: number): Person | null {
    // Another version of the server may have told this person that something is saved
    // a moment ago. Without it, what they still hold wouldn't fit on the board.
    this.share();
    const room = this.rooms.get(name) ?? this.load(name);
    // A phone that lost its signal can come back before we notice that it left.
    for (const old of room.people) if (old.site === site) this.leave(name, old, 4000);
    if (room.people.size >= limits.people) return null;
    const person = { site, socket };
    const rows = this.store.board(name, after).filter((r) => r.n <= this.upTo);
    // In parts, because one huge message would hold up everyone else's.
    for (let i = 0; i < rows.length; i += 1000) {
      const part = rows.slice(i, i + 1000);
      sendText(person, `{"changes":[${part.map((r) => r.body).join()}],"upTo":${part.at(-1)!.n}}`);
    }
    send(person, { changes: [], upTo: this.upTo, ready: true });
    room.people.add(person);
    this.tellWhoIsHere(room);
    return person;
  }

  leave(name: string, person: Person, code?: number) {
    const room = this.rooms.get(name);
    if (code) person.socket.close(code);
    if (!room?.people.delete(person)) return;
    if (room.people.size) this.tellWhoIsHere(room);
    else this.rooms.delete(name);
  }

  /** Take a board down for good, and tell whoever is there. */
  remove(name: string) {
    this.store.remove(name);
    for (const p of this.rooms.get(name)?.people ?? []) this.leave(name, p, 4003);
    this.rooms.delete(name);
  }

  here(name: string, person: Person, here: Here) {
    const text = JSON.stringify({ site: person.site, here } satisfies ToBrowser);
    for (const p of this.rooms.get(name)?.people ?? []) if (p !== person) sendText(p, text);
  }

  private tellWhoIsHere(room: Room) {
    const people = [...room.people].map((p) => p.site);
    for (const p of room.people) send(p, { people });
  }

  private load(name: string): Room {
    const room: Room = { board: new Board("server"), bytes: 0, people: new Set() };
    for (const row of this.store.board(name)) this.take(room, row.body);
    this.rooms.set(name, room);
    return room;
  }

  private take(room: Room, body: string) {
    const change = JSON.parse(body) as Change;
    if (room.board.knows(change)) return;
    room.board.apply(change);
    room.bytes += body.length;
  }

  // ---- changes ----

  arrive(name: string, from: Person, changes: Change[]) {
    this.arrived.push({ name, from, changes });
  }

  /** Save everything that arrived since last time, then share it. Nobody hears
   *  about a change before it's on disk. */
  save() {
    const arrived = this.arrived;
    this.arrived = [];
    if (arrived.length) this.write(arrived);
    // This also finds what another version of the server saved.
    const version = this.store.version();
    if (arrived.length || version !== this.version) this.share();
    this.version = version;
  }

  private write(arrived: Arrived[]) {
    const saved = new Map<Person, Record<string, number>>();
    const refused = new Map<Person, string>();
    const full = this.store.bytes() > mostBytes;
    try {
      this.store.together(() => {
        this.catchUp();
        for (const { name, from, changes } of arrived) {
          const room = this.rooms.get(name);
          if (!room || !room.people.has(from)) continue; // they'll send it again
          for (const change of changes) {
            if (refused.has(from)) break;
            if (!room.board.knows(change)) {
              const body = JSON.stringify(change);
              const no = full ? "There is no room left on this server." : whyNot(room, change, body);
              if (no) {
                refused.set(from, no);
                break;
              }
              this.store.add(name, change, body);
              room.board.apply(change);
              room.bytes += body.length;
            }
            const mine = saved.get(from) ?? {};
            mine[change.site] = room.board.have[change.site]!;
            saved.set(from, mine);
          }
        }
      });
    } catch (error) {
      // The boards in memory now hold changes that aren't on disk, so drop them.
      // Browsers still have their changes. They reconnect and send them again.
      for (const [name, room] of this.rooms) for (const p of room.people) this.leave(name, p, 1012);
      this.rooms.clear();
      throw error;
    }
    for (const [person, counts] of saved) send(person, { saved: counts });
    for (const [person, reason] of refused) send(person, { refused: reason });
  }

  /** Apply what others saved, so that we check new changes against everything. */
  private catchUp() {
    for (const row of this.store.after(this.upTo)) {
      const room = this.rooms.get(row.board);
      if (room) this.take(room, row.body);
    }
  }

  private share() {
    const news = new Map<string, string[]>();
    for (const row of this.store.after(this.upTo)) {
      this.upTo = row.n;
      const room = this.rooms.get(row.board);
      if (!room) continue;
      this.take(room, row.body);
      news.set(row.board, [...(news.get(row.board) ?? []), row.body]);
    }
    for (const [name, bodies] of news) {
      const text = `{"changes":[${bodies.join()}],"upTo":${this.upTo}}`;
      for (const p of this.rooms.get(name)!.people) sendText(p, text);
    }
  }

  /** Send everyone away. They reconnect, to the new version if there is one. */
  close() {
    this.save();
    for (const [name, room] of this.rooms) for (const p of room.people) this.leave(name, p, 1012);
  }
}

/** Why a change can't go on this board, or null if it can. */
function whyNot(room: Room, change: Change, body: string): string | null {
  const { board } = room;
  if (!board.ready(change)) return "Some of your changes were missing.";
  // Otherwise one change could claim to be later than everything still to come.
  if (change.time > board.now + 100_000) return "That change came from the future.";
  if (room.bytes + body.length > serverLimits.bytes) return "This board is full.";
  if (change.t === "set" && change.key === "place" && board.size >= serverLimits.shots && !board.has(change.on))
    return "This board has too many shots.";
  if (change.t === "type" && [...board.caption(change.on)].length > serverLimits.caption) return "That caption is full.";
  return null;
}
