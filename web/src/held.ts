import { isChange } from "../../board/check.ts";
import type { Change } from "../../board/change.ts";

const days = 30; // nobody comes back for changes older than this

type Kept = { at: number; change: Change };

/** Changes the server hasn't saved yet, kept in this browser so they outlive the
 *  page. localStorage writes before it returns, so closing the tab right after a
 *  change is safe too. */
export class Held {
  private front: string;
  private storage: Storage;
  private locks: LockManager | undefined;
  /** The sites this page looks after. No other page may take their changes. */
  private mine = new Set<string>();
  private letGo: () => void = () => {};
  private closed = new Promise<void>((done) => (this.letGo = done));

  constructor(board: string, storage: Storage, locks?: LockManager) {
    this.front = `unsent/${board}/`;
    this.storage = storage;
    this.locks = locks;
    this.tidy();
  }

  /** Says whether it worked. The browser may have no room, or not allow it. */
  add(change: Change): boolean {
    try {
      this.storage.setItem(this.key(change), JSON.stringify({ at: Date.now(), change } satisfies Kept));
      return true;
    } catch {
      return false;
    }
  }

  drop(changes: Change[]) {
    for (const c of changes) this.storage.removeItem(this.key(c));
  }

  /** Let go of everything for this board, whichever page made it. */
  forget() {
    for (const key of this.keys(this.front)) this.storage.removeItem(key);
  }

  /** Look after a site for as long as this page is open. Says no if another open
   *  page already does. The browser lets go by itself when a page closes or crashes. */
  claim(site: string): Promise<boolean> {
    if (!this.locks) {
      this.mine.add(site);
      return Promise.resolve(true);
    }
    return new Promise((answer) => {
      this.locks!.request(this.front + site, { ifAvailable: true }, (lock) => {
        if (lock) this.mine.add(site);
        answer(lock !== null);
        return lock ? this.closed : undefined;
      }).catch(() => answer(false));
    });
  }

  /** What closed pages left behind, in an order in which it can be applied. */
  async leftBehind(): Promise<Change[]> {
    const found = new Map<string, Change[]>();
    for (const key of this.keys(this.front)) {
      const change = this.read(key)?.change;
      if (change && !this.mine.has(change.site)) found.set(change.site, [...(found.get(change.site) ?? []), change]);
    }
    const left: Change[] = [];
    for (const [site, changes] of found) if (await this.claim(site)) left.push(...changes);
    // A change always has a higher time than everything it builds on.
    return left.sort((a, b) => a.time - b.time || a.count - b.count);
  }

  close() {
    this.letGo();
  }

  private key = (c: Change) => `${this.front}${c.site}/${c.count}`;

  private keys(front: string) {
    return Array.from({ length: this.storage.length }, (_, i) => this.storage.key(i)).filter((k) => k?.startsWith(front)) as string[];
  }

  private read(key: string): Kept | null {
    try {
      const kept = JSON.parse(this.storage.getItem(key) ?? "null") as Kept | null;
      return kept && isChange(kept.change) ? kept : null;
    } catch {
      return null;
    }
  }

  /** On every board, because some are never opened again. */
  private tidy() {
    for (const key of this.keys("unsent/"))
      if (!((this.read(key)?.at ?? 0) > Date.now() - days * 86_400_000)) this.storage.removeItem(key);
  }
}

/** Null if this browser keeps nothing for us. */
export function held(board: string): Held | null {
  try {
    return new Held(board, localStorage, navigator.locks);
  } catch {
    return null;
  }
}
