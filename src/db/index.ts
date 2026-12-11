import Database from "better-sqlite3";
import { drizzle, type BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import fs from "node:fs";
import path from "node:path";
import * as schema from "./schema";

export type Db = BetterSQLite3Database<typeof schema>;
/** Лише читання: агенти отримують тільки select (запис — через /api/apply після підтвердження). */
export type ReadDb = Pick<Db, "select">;
/** Зʼєднання або транзакція — репозиторій працює з обома. */
export type DbLike = Db | Parameters<Parameters<Db["transaction"]>[0]>[0];

/** Створює зʼєднання і застосовує міграції. Для тестів — шлях ":memory:". */
export function createDb(file: string): Db {
  if (file !== ":memory:") fs.mkdirSync(path.dirname(file), { recursive: true });
  const sqlite = new Database(file);
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");
  const db = drizzle(sqlite, { schema });
  migrate(db, { migrationsFolder: path.join(process.cwd(), "drizzle") });
  return db;
}

const globalForDb = globalThis as unknown as { __devlogDb?: Db };

/** Лінивий singleton: БД створюється і мігрується при першому зверненні. */
export function getDb(): Db {
  globalForDb.__devlogDb ??= createDb(
    process.env.DEVLOG_DB || path.join(process.cwd(), "data", "devlog.db"),
  );
  return globalForDb.__devlogDb;
}
