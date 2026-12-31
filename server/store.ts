import { DatabaseSync } from "node:sqlite";
import type { Change } from "../board/change.ts";
import type { Report, Reported } from "../board/report.ts";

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
      CREATE TABLE IF NOT EXISTS reports (board TEXT NOT NULL, why TEXT NOT NULL, words TEXT NOT NULL, at INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS removed (board TEXT PRIMARY KEY, at INTEGER NOT NULL);
    `);
    this.sql = {
      add: this.db.prepare("INSERT INTO changes (board, site, count, body, at) VALUES (?, ?, ?, ?, ?)"),
      after: this.db.prepare("SELECT n, board, body FROM changes WHERE n > ? ORDER BY n"),
      board: this.db.prepare("SELECT n, board, body FROM changes WHERE board = ? AND n > ? ORDER BY n"),
      last: this.db.prepare("SELECT coalesce(max(n), 0) AS n FROM changes"),
      has: this.db.prepare("SELECT 1 FROM changes WHERE board = ? LIMIT 1"),
      changed: this.db.prepare("SELECT at FROM changes WHERE board = ? ORDER BY n DESC LIMIT 1"),
      boards: this.db.prepare("SELECT count(DISTINCT board) AS n FROM changes"),
      quiet: this.db.prepare("SELECT board FROM changes GROUP BY board HAVING max(at) < ?"),
      drop: this.db.prepare("DELETE FROM changes WHERE board = ?"),
      report: this.db.prepare("INSERT INTO reports (board, why, words, at) VALUES (?, ?, ?, ?)"),
      reports: this.db.prepare("SELECT board, why, words, at FROM reports ORDER BY at"),
      dropReports: this.db.prepare("DELETE FROM reports WHERE board = ?"),
      dropOldReports: this.db.prepare("DELETE FROM reports WHERE at < ?"),
      remove: this.db.prepare("INSERT OR IGNORE INTO removed (board, at) VALUES (?, ?)"),
      removed: this.db.prepare("SELECT 1 FROM removed WHERE board = ?"),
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
  /** When a board last changed, or null if it isn't here. */
  changed(board: string) {
    return (this.sql.changed.get(board) as { at: number } | undefined)?.at ?? null;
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

  report({ board, why, words }: Report) {
    this.sql.report.run(board, why, words, Date.now());
  }
  /** Oldest first, together for each board. */
  reports(): Reported[] {
    const found = new Map<string, Reported>();
    for (const { board, ...report } of this.sql.reports.all() as (Reported["reports"][number] & { board: string })[]) {
      if (!found.has(board)) found.set(board, { board, reports: [] });
      found.get(board)!.reports.push(report);
    }
    return [...found.values()];
  }
  dropReports(board: string) {
    this.sql.dropReports.run(board);
  }
  dropOldReports(before: number) {
    this.sql.dropOldReports.run(before);
  }

  /** Delete a board, and remember its name so that nobody's browser brings it back. */
  remove(board: string) {
    this.together(() => {
      this.sql.remove.run(board, Date.now());
      this.sql.drop.run(board);
      this.sql.dropReports.run(board);
    });
  }
  removed(board: string) {
    return this.sql.removed.get(board) !== undefined;
  }

  close() {
    this.db.close();
  }
}
