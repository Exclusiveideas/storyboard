import { Board } from "../../board/board.ts";
import type { Change } from "../../board/change.ts";
import { limits } from "../../board/limits.ts";
import type { Here, ToBrowser, ToServer } from "../../board/message.ts";
import type { Held } from "./held.ts";
import { count } from "./words.ts";

export type Status = "opening" | "online" | "offline" | "full" | "removed";

const newSite = () => Array.from(crypto.getRandomValues(new Uint8Array(10)), (n) => (n % 36).toString(36)).join("");

/** A board that keeps itself in step with the server. Changes show at once, and
 *  each one is held here, and in the browser's own storage if there is any, until
 *  the server says it's on disk. */
export class LiveBoard {
  board!: Board;
  status: Status = "opening";
  /** Whether we have ever had the whole board. */
  loaded = false;
  people: string[] = [];
  readonly doing = new Map<string, Here>();
  /** Something people should be told, such as why a change wasn't saved. */
  notice: string | null = null;

  private url: string;
  private name: string;
  private held: Held | null;
  private unsent: Change[] = [];
  /** Unsent changes that the browser couldn't keep, so they go when the page does. */
  private loose = new Set<Change>();
  /** Unsent changes from an earlier visit. */
  private returned = new Set<Change>();
  private upTo = 0;
  private bytes = 0;
  private socket: WebSocket | null = null;
  private tries = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private closed = false;
  private listeners = new Set<() => void>();
  /** Goes up with every change, so the page knows when to draw again. */
  version = 0;

  /** `url` is the board's address without the site, such as wss://host/live/abc. */
  constructor(url: string, name: string, held: Held | null = null) {
    this.held = held;
    this.url = url;
    this.name = name;
    this.restart();
    this.connect();
  }

  get waiting() {
    return this.unsent.length;
  }

  /** Closing the page now would lose something. */
  get atRisk() {
    return this.loose.size > 0;
  }

  /** There's no room for more. The server takes a little extra, for people who
   *  were offline and couldn't know. */
  get full() {
    return this.bytes > limits.bytes;
  }

  get roomForShots() {
    return !this.full && this.board.size < limits.shots;
  }

  listen = (listener: () => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  private tell() {
    this.version++;
    for (const l of this.listeners) l();
  }

  private restart() {
    this.board = new Board(newSite());
    void this.held?.claim(this.board.site);
    this.unsent = [];
    this.loose.clear();
    this.returned.clear();
    this.upTo = 0;
    this.bytes = 0;
    this.board.onChange = (change) => {
      this.unsent.push(change);
      if (!this.held?.add(change)) this.loose.add(change);
      this.bytes += JSON.stringify(change).length;
      this.send({ changes: [change] });
      this.tell();
    };
  }

  private connect() {
    clearTimeout(this.timer);
    if (this.closed) return;
    const socket = new WebSocket(`${this.url}?site=${this.board.site}&after=${this.upTo}`);
    this.socket = socket;
    socket.onmessage = (event) => {
      if (this.socket === socket) this.hear(JSON.parse(String(event.data)) as ToBrowser);
    };
    socket.onclose = (event) => {
      if (this.socket !== socket) return;
      this.socket = null;
      this.people = [];
      this.doing.clear();
      if (event.code === 4003) {
        // It was taken down for good, so there's nothing left to save to.
        this.status = "removed";
        this.unsent = [];
        this.loose.clear();
        this.held?.forget();
        this.close();
        return this.tell();
      }
      this.status = event.code === 4001 ? "full" : "offline";
      this.tell();
      // Wait longer each time, and not all at the same moment.
      const wait = Math.min(8000, 250 * 2 ** this.tries++) * (0.5 + Math.random());
      this.timer = setTimeout(() => this.connect(), event.code === 4001 ? 10_000 : wait);
    };
  }

  /** Try now instead of waiting, for example when the internet comes back. */
  hurry = () => {
    if (this.socket || this.closed) return;
    this.tries = 0;
    this.connect();
  };

  close() {
    this.closed = true;
    clearTimeout(this.timer);
    this.socket?.close();
    this.socket = null;
    this.held?.close();
  }

  private send(message: ToServer) {
    if (this.status === "online" && this.socket?.readyState === WebSocket.OPEN)
      this.socket.send(JSON.stringify(message));
  }

  private mine: Here = { shot: null };

  here(here: Here) {
    this.mine = here;
    this.send({ here });
  }

  private hear(message: ToBrowser) {
    if ("changes" in message) {
      for (const c of message.changes) {
        if (!this.board.knows(c)) this.bytes += JSON.stringify(c).length;
        this.board.apply(c);
      }
      this.upTo = message.upTo;
      if (message.ready) this.ready();
    } else if ("saved" in message) {
      this.settle(this.unsent.filter((c) => c.count <= (message.saved[c.site] ?? 0)));
    } else if ("refused" in message) {
      const lost = this.unsent.length;
      this.held?.drop(this.unsent); // or the next visit would be refused too
      this.notice = `${message.refused} ${lost === 1 ? "Your last change wasn't" : `Your last ${lost} changes weren't`} saved.`;
      const socket = this.socket;
      this.socket = null;
      socket?.close();
      this.restart();
      this.status = "opening";
      this.connect();
    } else if ("people" in message) {
      // Someone new doesn't know what we're doing yet.
      if (message.people.some((site) => !this.people.includes(site))) this.send({ here: this.mine });
      this.people = message.people;
      for (const site of this.doing.keys()) if (!message.people.includes(site)) this.doing.delete(site);
    } else {
      this.doing.set(message.site, message.here);
    }
    this.tell();
  }

  private ready() {
    this.status = "online";
    this.loaded = true;
    this.tries = 0;
    // The server may already have some of these. It ignores the ones it knows.
    this.sendAll(this.unsent);
    this.send({ here: this.mine });
    if (!this.board.hasName(this.board.site)) this.board.name(this.name);
    void this.pickUp();
  }

  /** In parts, because a long time offline can add up to more than one message holds. */
  private sendAll(changes: Change[]) {
    let part: Change[] = [];
    let length = 0;
    for (const change of changes) {
      part.push(change);
      length += JSON.stringify(change).length;
      if (length < 200_000) continue;
      this.send({ changes: part });
      part = [];
      length = 0;
    }
    if (part.length) this.send({ changes: part });
  }

  /** These are on the server's disk, so nobody has to hold on to them. */
  private settle(saved: Change[]) {
    const done = new Set(saved);
    this.unsent = this.unsent.filter((c) => !done.has(c));
    this.held?.drop(saved);
    for (const c of saved) this.loose.delete(c);
    if (this.returned.size && !this.unsent.some((c) => this.returned.has(c))) {
      const n = this.returned.size;
      this.notice = `${count(n, "change")} from your last visit ${n === 1 ? "is" : "are"} saved now.`;
      this.returned.clear();
    }
  }

  /** Send what an earlier page couldn't. The changes keep the name of the site that
   *  made them, so it does no harm if the server got some of them after all. */
  private async pickUp() {
    const { held, board } = this;
    const left = (await held?.leftBehind()) ?? [];
    if (!left.length || this.closed || this.board !== board) return;
    const known = left.filter((c) => board.knows(c));
    held!.drop(known);
    const fits: Change[] = [];
    const lost: Change[] = [];
    for (const change of left) {
      if (known.includes(change)) continue;
      // What it builds on can be gone, because quiet boards are cleared.
      if (!board.ready(change)) lost.push(change);
      else {
        board.apply(change);
        this.bytes += JSON.stringify(change).length;
        fits.push(change);
        this.returned.add(change);
      }
    }
    if (lost.length) {
      held!.drop(lost);
      this.notice = `${count(lost.length, "change")} from your last visit couldn’t be saved, because the film has been cleared since.`;
    }
    this.unsent.push(...fits);
    this.sendAll(fits);
    this.tell();
  }

  rename(name: string) {
    this.name = name;
    this.board.name(name);
  }

  dismiss() {
    this.notice = null;
    this.tell();
  }
}
