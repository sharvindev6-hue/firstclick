import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";
import type { Order } from "./order";

export const RUN_COOKIE = "fc_run";

export function openStore(path = process.env.FIRSTCLICK_DB ?? "data/firstclick.db") {
  if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA busy_timeout = 3000;
    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      run_id TEXT NOT NULL,
      body TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE INDEX IF NOT EXISTS orders_run ON orders (run_id);
  `);
  return {
    add(runId: string, order: Order) {
      const result = db.prepare("INSERT INTO orders (run_id, body) VALUES (?, ?)").run(runId, JSON.stringify(order));
      return Number(result.lastInsertRowid);
    },
    forRun(runId: string): Order[] {
      return db
        .prepare("SELECT body FROM orders WHERE run_id = ? ORDER BY id")
        .all(runId)
        .map((row) => JSON.parse(row.body as string) as Order);
    },
    close: () => db.close(),
  };
}
export type Store = ReturnType<typeof openStore>;
