import { id, later, type Change, type Id } from "./change.ts";

// Captions use the method from "The Art of the Fugue" (Weidner and Kleppmann).
// Every letter hangs on the left or right of the letter it was typed beside, so
// two sentences typed in the same spot end up one after the other, never mixed.

type Letter = {
  id: Id;
  text: string;
  site: string;
  count: number;
  left: Letter[];
  right: Letter[];
  cut: Change | null; // the latest change that cut it or brought it back
  gone: boolean;
};

export class Caption {
  private letters = new Map<Id, Letter>();
  private start: Letter = {
    id: "", text: "", site: "", count: 0, left: [], right: [], cut: null, gone: true,
  };
  private order: Letter[] | null = [];

  has(letter: Id) {
    return this.letters.has(letter);
  }

  /** Every letter ever typed here, in order, cut ones included. */
  private all(): Letter[] {
    if (this.order) return this.order;
    const order: Letter[] = [];
    const todo: { letter: Letter; open: boolean }[] = [{ letter: this.start, open: false }];
    for (let next = todo.pop(); next; next = todo.pop()) {
      const { letter, open } = next;
      if (open && letter !== this.start) order.push(letter);
      const side = open ? letter.right : letter.left;
      if (!open) todo.push({ letter, open: true });
      for (let i = side.length - 1; i >= 0; i--) todo.push({ letter: side[i]!, open: false });
    }
    return (this.order = order);
  }

  private shown() {
    return this.all().filter((l) => !l.gone);
  }

  text() {
    return this.shown().map((l) => l.text).join("");
  }

  /** The ids of `length` visible letters, starting at `from`. */
  range(from: number, length: number): Id[] {
    return this.shown().slice(from, from + length).map((l) => l.id);
  }

  /** Where a letter typed after the first `from` visible letters has to hang. */
  spot(from: number): { at: Id | null; side: "left" | "right" } {
    const all = this.all();
    let i = -1;
    for (let left = from; left > 0; ) if (!all[++i]!.gone) left--;
    const before = i < 0 ? this.start : all[i]!;
    const after = all[i + 1];
    // The right side is taken, so there is a next letter, with nothing on its left.
    if (before.right.length && after) return { at: after.id, side: "left" };
    return { at: before.id || null, side: "right" };
  }

  type(c: Change & { t: "type" }) {
    let beside = c.at ? this.letters.get(c.at)! : this.start;
    let side: "left" | "right" = c.side;
    let count = c.count;
    for (const text of c.text) {
      const letter: Letter = {
        id: id(c.site, count), text, site: c.site, count, left: [], right: [], cut: null, gone: false,
      };
      count++;
      beside[side].push(letter);
      beside[side].sort((a, b) => (a.site === b.site ? a.count - b.count : a.site < b.site ? -1 : 1));
      this.letters.set(letter.id, letter);
      beside = letter;
      side = "right";
    }
    this.order = null;
  }

  cut(c: Change & { t: "cut" }) {
    for (const name of c.letters) {
      const letter = this.letters.get(name)!;
      if (letter.cut && !later(c, letter.cut)) continue;
      letter.cut = c;
      letter.gone = c.gone;
    }
  }
}
