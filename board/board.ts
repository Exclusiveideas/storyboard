import { Caption } from "./caption.ts";
import { FILM, id, later, size, type Change, type Edit, type Field, type Id } from "./change.ts";
import { between } from "./place.ts";

type Line = Change & { t: "draw" };

/** A shot as people see it. */
export type Shot = {
  id: Id;
  seconds: number;
  caption: string;
  lines: Line[];
  /** Who deleted it while someone else was still working on it, if anyone. */
  savedFrom: string | null;
};

class ShotState {
  readonly id: Id;
  readonly fields = new Map<Field, Change & { t: "set" }>();
  readonly lines = new Map<Id, Line>();
  readonly rubs = new Map<Id, Change & { t: "rub" }>();
  readonly caption = new Caption();
  readonly deletes: (Change & { t: "delete" })[] = [];
  /** The newest work on this shot from each site. */
  readonly work: Record<string, number> = {};

  constructor(name: Id) {
    this.id = name;
  }

  /** Gone only if someone who had seen all the work on it deleted it. */
  get gone() {
    return this.deletes.some((d) =>
      Object.entries(this.work).every(([site, count]) => (d.seen[site] ?? 0) >= count),
    );
  }

  get place() {
    return String(this.fields.get("place")?.to ?? "");
  }

  get savedFrom() {
    const last = this.deletes.reduce<Change | null>((a, d) => (!a || later(d, a) ? d : a), null);
    const kept = this.fields.get("kept");
    return !last || this.gone || (kept && later(kept, last)) ? null : last.site;
  }

  shownLines() {
    return [...this.lines.values()]
      .filter((l) => !this.rubs.get(id(l.site, l.count))?.gone)
      .sort((a, b) => (later(a, b) ? 1 : -1));
  }
}

export class Board {
  readonly site: string;
  /** How far we have got with each site's changes. */
  readonly have: Record<string, number> = {};
  /** Called with every change made here, so it can be sent. */
  onChange: (change: Change) => void = () => {};

  private time = 0;
  private changes: Change[] = [];
  private shots = new Map<Id, ShotState>();
  private waiting = new Map<Id, Change>();
  private names = new Map<string, Change & { t: "name" }>();

  constructor(site: string) {
    this.site = site;
  }

  // ---- changes in ----

  /** Take in a change from anywhere. Repeats are ignored, and a change that
   *  arrives too early waits. Says whether the board has it now. */
  apply(change: Change): boolean {
    if (this.knows(change)) return true;
    if (!this.ready(change)) {
      this.waiting.set(id(change.site, change.count), change);
      return false;
    }
    this.put(change);
    for (let found = true; found; ) {
      found = false;
      for (const [key, early] of this.waiting) {
        if (!this.knows(early) && !this.ready(early)) continue;
        this.waiting.delete(key);
        if (!this.knows(early)) this.put(early);
        found = true;
      }
    }
    return true;
  }

  knows(c: { site: string; count: number }) {
    return c.count <= (this.have[c.site] ?? 0);
  }

  /** Can this be applied now, or does it build on something we don't have? */
  ready(c: Change): boolean {
    if (c.count !== (this.have[c.site] ?? 0) + 1) return false;
    const shot = this.shots.get(c.on);
    if (c.t === "type") return c.at === null || !!shot?.caption.has(c.at);
    if (c.t === "cut") return c.letters.every((l) => shot?.caption.has(l));
    if (c.t === "rub") return !!shot?.lines.has(c.line);
    return true;
  }

  private put(c: Change) {
    this.have[c.site] = c.count + size(c) - 1;
    this.time = Math.max(this.time, c.time);
    this.changes.push(c);
    if (c.t === "name") {
      const old = this.names.get(c.site);
      if (!old || later(c, old)) this.names.set(c.site, c);
      return;
    }
    let shot = this.shots.get(c.on);
    if (!shot) this.shots.set(c.on, (shot = new ShotState(c.on)));
    if (c.t === "delete") {
      shot.deletes.push(c);
      return;
    }
    shot.work[c.site] = this.have[c.site]!;
    switch (c.t) {
      case "set": {
        const old = shot.fields.get(c.key);
        if (!old || later(c, old)) shot.fields.set(c.key, c);
        break;
      }
      case "draw":
        shot.lines.set(id(c.site, c.count), c);
        break;
      case "rub": {
        const old = shot.rubs.get(c.line);
        if (!old || later(c, old)) shot.rubs.set(c.line, c);
        break;
      }
      case "type":
        shot.caption.type(c);
        break;
      case "cut":
        shot.caption.cut(c);
        break;
    }
  }

  // ---- changes out ----

  /** Make a change here. */
  private make(edit: Edit): Change {
    const change: Change = {
      ...edit, site: this.site, count: (this.have[this.site] ?? 0) + 1, time: this.time + 1,
    };
    this.put(change);
    this.onChange(change);
    return change;
  }

  /** Every change someone with `have` is still missing. */
  missing(have: Record<string, number> = {}) {
    return this.changes.filter((c) => c.count > (have[c.site] ?? 0));
  }

  // ---- what people see ----

  private live() {
    return [...this.shots.values()]
      .filter((s) => s.fields.has("place") && !s.gone)
      .sort((a, b) => {
        if (a.place !== b.place) return a.place < b.place ? -1 : 1;
        return a.id < b.id ? -1 : 1;
      });
  }

  list(): Shot[] {
    return this.live().map((s) => ({
      id: s.id,
      seconds: Number(s.fields.get("seconds")?.to ?? 3),
      caption: s.caption.text(),
      lines: s.shownLines(),
      savedFrom: s.savedFrom,
    }));
  }

  /** How many shots there are, and whether this is one of them. */
  get size() {
    return this.live().length;
  }
  has(shot: Id) {
    return this.shots.get(shot)?.fields.has("place") ?? false;
  }

  /** The time of the latest change we know of. */
  get now() {
    return this.time;
  }

  get title() {
    return String(this.shots.get(FILM)?.fields.get("title")?.to ?? "");
  }

  nameOf(site: string) {
    return this.names.get(site)?.name ?? "Someone";
  }

  hasName(site: string) {
    return this.names.has(site);
  }

  caption(shot: Id) {
    return this.shots.get(shot)?.caption.text() ?? "";
  }

  // ---- what people do ----

  name(name: string) {
    this.make({ t: "name", on: FILM, name });
  }

  retitle(to: string) {
    const before = this.title;
    this.make({ t: "set", on: FILM, key: "title", to });
    this.rememberSet(FILM, "title", before, to);
  }

  add(at = Infinity): Id {
    const shot = id(this.site, (this.have[this.site] ?? 0) + 1);
    this.make({ t: "set", on: shot, key: "place", to: this.placeAt(at) });
    this.rememberAdded(shot);
    return shot;
  }

  move(shot: Id, to: number) {
    const s = this.shots.get(shot);
    if (!s) return;
    const before = s.place;
    const place = this.placeAt(to, shot);
    this.make({ t: "set", on: shot, key: "place", to: place });
    this.rememberSet(shot, "place", before, place);
  }

  setSeconds(shot: Id, to: number) {
    const before = Number(this.shots.get(shot)?.fields.get("seconds")?.to ?? 3);
    if (before === to) return;
    this.make({ t: "set", on: shot, key: "seconds", to });
    this.rememberSet(shot, "seconds", before, to);
  }

  draw(shot: Id, tool: Line["tool"], points: number[]) {
    const c = this.make({ t: "draw", on: shot, tool, points });
    this.rememberRub(shot, [id(c.site, c.count)], true);
  }

  rub(shot: Id, lines: Id[]) {
    for (const line of lines) this.make({ t: "rub", on: shot, line, gone: true });
    if (lines.length) this.rememberRub(shot, lines, false);
  }

  /** Change a caption to `to`, as the letters that were typed and cut. */
  write(shot: Id, to: string) {
    const caption = this.shots.get(shot)?.caption;
    if (!caption) return;
    const old = [...caption.text()];
    const now = [...to];
    let same = 0;
    while (same < old.length && same < now.length && old[same] === now[same]) same++;
    let end = 0;
    while (
      end < old.length - same && end < now.length - same &&
      old[old.length - 1 - end] === now[now.length - 1 - end]
    ) end++;
    const cut = caption.range(same, old.length - same - end);
    const typed = now.slice(same, now.length - end).join("");
    let added: Id[] = [];
    if (cut.length) this.make({ t: "cut", on: shot, letters: cut, gone: true });
    if (typed) {
      const c = this.make({ t: "type", on: shot, ...caption.spot(same), text: typed });
      added = [...typed].map((_, i) => id(c.site, c.count + i));
    }
    if (cut.length || added.length) this.rememberWriting(shot, added, cut);
  }

  delete(shot: Id) {
    const s = this.shots.get(shot);
    if (!s || s.gone) return;
    this.make({ t: "delete", on: shot, seen: { ...s.work } });
    this.rememberDeleted(shot);
  }

  /** Bring a deleted shot back, or say that one stays after someone deleted it
   *  without having seen all of it. */
  keep(shot: Id) {
    this.make({ t: "set", on: shot, key: "kept", to: 1 });
  }

  private placeAt(at: number, moving?: Id) {
    const others = this.live().filter((s) => s.id !== moving);
    const i = Math.max(0, Math.min(at, others.length));
    const before = others[i - 1]?.place ?? null;
    // Two people can pick the same place at once. Then go after both.
    const after = others.slice(i).find((s) => before === null || s.place > before)?.place ?? null;
    return between(before, after);
  }

  // ---- undo ----
  // Each entry undoes one thing this person did. Undoing is a new change like any
  // other, and it makes an entry of its own, which is how redo works.

  private undos: Undo[] = [];
  private redos: Undo[] = [];
  private filling: "new" | "undo" | "redo" = "new";

  get canUndo() {
    return this.undos.length > 0;
  }
  get canRedo() {
    return this.redos.length > 0;
  }

  /** Forget what could be undone, so undo can't take away what was here to start with. */
  settle() {
    this.undos = [];
    this.redos = [];
  }

  undo() {
    this.step(this.undos, "undo");
  }
  redo() {
    this.step(this.redos, "redo");
  }

  private step(from: Undo[], filling: "undo" | "redo") {
    this.filling = filling;
    try {
      // Skip what can't be undone any more, such as a move that someone changed since.
      for (let entry = from.pop(); entry; entry = from.pop()) if (entry.run() !== false) return;
    } finally {
      this.filling = "new";
    }
  }

  private remember(run: Undo["run"], typing?: Undo["typing"]) {
    const to = this.filling === "undo" ? this.redos : this.undos;
    if (this.filling === "new") this.redos = [];
    to.push({ run, typing });
    if (to.length > 200) to.shift();
  }

  /** Put a field back, unless someone has changed it since. */
  private rememberSet(shot: Id, key: Field, before: string | number, now: string | number) {
    this.remember(() => {
      const s = this.shots.get(shot)!;
      if (s.gone || s.fields.get(key)?.to !== now) return false;
      this.make({ t: "set", on: shot, key, to: before });
      this.rememberSet(shot, key, now, before);
    });
  }

  private rememberRub(shot: Id, lines: Id[], gone: boolean) {
    this.remember(() => {
      if (this.shots.get(shot)!.gone) return false;
      for (const line of lines) this.make({ t: "rub", on: shot, line, gone });
      this.rememberRub(shot, lines, !gone);
    });
  }

  private rememberWriting(shot: Id, added: Id[], cut: Id[]) {
    // Letters typed one after another are undone together, a few words at a time.
    const last = this.undos.at(-1)?.typing;
    const now = Date.now();
    if (this.filling === "new" && last?.shot === shot && now - last.at < 1000 && last.added.length < 40) {
      // A letter typed and cut within the same few words never needs to come back.
      last.cut.push(...cut.filter((l) => !last.added.includes(l)));
      last.added = [...last.added.filter((l) => !cut.includes(l)), ...added];
      last.at = now;
      this.redos = [];
      return;
    }
    const typing = { shot, added: [...added], cut: [...cut], at: now };
    this.remember(() => {
      if (this.shots.get(shot)!.gone) return false;
      if (typing.added.length) this.make({ t: "cut", on: shot, letters: typing.added, gone: true });
      if (typing.cut.length) this.make({ t: "cut", on: shot, letters: typing.cut, gone: false });
      this.rememberWriting(shot, typing.cut, typing.added);
    }, typing);
  }

  private rememberAdded(shot: Id) {
    this.remember(() => {
      const s = this.shots.get(shot)!;
      // Undo is only for our own work, so leave the shot if anyone else has used it.
      if (s.gone || Object.keys(s.work).some((site) => site !== this.site)) return false;
      this.delete(shot);
    });
  }

  private rememberDeleted(shot: Id) {
    this.remember(() => {
      if (!this.shots.get(shot)!.gone) return false;
      this.keep(shot);
      this.remember(() => {
        if (this.shots.get(shot)!.gone) return false;
        this.delete(shot);
      });
    });
  }
}

type Undo = {
  run: () => unknown;
  typing?: { shot: Id; added: Id[]; cut: Id[]; at: number };
};
