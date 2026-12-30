import { DatabaseSync } from "node:sqlite";
import type { Change } from "../board/change.ts";

export type Row = { n: number; board: string; body: string };

/** Every change on every board, in the order the server saved them. */
export class Store {
  private db: DatabaseSync;
  private sql;

  constructor(path: string) {
    this.db = new DatabaseSync(path);
    // While a new version of this server replaces the old one, both have this file
    // open. WAL and the timeout let them take turns.
    this.db.exec(`
      PRAGMA busy_timeout = 5000;
      PRAGMA journal_mode = WAL;
      PRAGMA synchronous = FULL;
      CREATE TABLE IF NOT EXISTS changes (
        n INTEGER PRIMARY KEY AUTOINCREMENT,
        board TEXT NOT NULL,
        site TEXT NOT NULL,
        count INTEGER NOT NULL,
        body TEXT NOT NULL,
        at INTEGER NOT NULL,
        UNIQUE (board, site, count)
      );
      CREATE INDEX IF NOT EXISTS changes_board ON changes (board, n);
    `);
    this.sql = {
      add: this.db.prepare("INSERT INTO changes (board, site, count, body, at) VALUES (?, ?, ?, ?, ?)"),
      after: this.db.prepare("SELECT n, board, body FROM changes WHERE n > ? ORDER BY n"),
      board: this.db.prepare("SELECT n, board, body FROM changes WHERE board = ? AND n > ? ORDER BY n"),
      last: this.db.prepare("SELECT coalesce(max(n), 0) AS n FROM changes"),
      has: this.db.prepare("SELECT 1 FROM changes WHERE board = ? LIMIT 1"),
      boards: this.db.prepare("SELECT count(DISTINCT board) AS n FROM changes"),
      quiet: this.db.prepare("SELECT board FROM changes GROUP BY board HAVING max(at) < ?"),
      drop: this.db.prepare("DELETE FROM changes WHERE board = ?"),
      bytes: this.db.prepare(
        "SELECT (page_count - freelist_count) * page_size AS n FROM pragma_page_count, pragma_freelist_count, pragma_page_size",
      ),
      version: this.db.prepare("PRAGMA data_version"),
    };
  }

  /** Do everything in `work`, or nothing if it throws. */
  together(work: () => void) {
    this.db.exec("BEGIN IMMEDIATE");
    try {
      work();
      this.db.exec("COMMIT");
    } catch (error) {
      if (this.db.isTransaction) this.db.exec("ROLLBACK");
      throw error;
    }
  }

  add(board: string, change: Change, body: string) {
    this.sql.add.run(board, change.site, change.count, body, Date.now());
  }
  after(n: number) {
    return this.sql.after.all(n) as Row[];
  }
  board(board: string, after = 0) {
    return this.sql.board.all(board, after) as Row[];
  }
  last() {
    return (this.sql.last.get() as { n: number }).n;
  }
  has(board: string) {
    return this.sql.has.get(board) !== undefined;
  }
  countBoards() {
    return (this.sql.boards.get() as { n: number }).n;
  }
  /** The size of everything saved. Room left by deleted boards doesn't count. */
  bytes() {
    const { n } = this.sql.bytes.get() as { n: number };
    return n;
  }
  /** This number changes when another process has written to the file. */
  version() {
    return (this.sql.version.get() as { data_version: number }).data_version;
  }

  /** Delete boards that nobody has changed since `before`, except these. */
  dropQuiet(before: number, except: Set<string>) {
    const quiet = (this.sql.quiet.all(before) as { board: string }[]).filter((b) => !except.has(b.board));
    for (const { board } of quiet) this.sql.drop.run(board);
    return quiet.length;
  }

  close() {
    this.db.close();
  }
}
