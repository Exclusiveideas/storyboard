import { Held } from "../web/src/held.ts";

/** A browser that keeps things after its pages close, as far as our code can tell. */
export class Device {
  readonly kept = new Map<string, string>();
  room = Infinity;
  private taken = new Set<string>();

  private storage = Object.defineProperty({
    key: (i: number) => [...this.kept.keys()][i] ?? null,
    getItem: (k: string) => this.kept.get(k) ?? null,
    setItem: (k: string, v: string) => {
      if (this.kept.size >= this.room) throw new Error("no room");
      this.kept.set(k, v);
    },
    removeItem: (k: string) => void this.kept.delete(k),
  }, "length", { get: () => this.kept.size }) as unknown as Storage;

  private locks = {
    request: async (name: string, _: unknown, use: (lock: object | null) => unknown) => {
      if (this.taken.has(name)) return use(null);
      this.taken.add(name);
      try {
        return await use({});
      } finally {
        this.taken.delete(name);
      }
    },
  } as unknown as LockManager;

  open = (board: string) => new Held(board, this.storage, this.locks);
}
