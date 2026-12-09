import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

export type DB = NodePgDatabase<typeof schema>;
/** Kiểu của `tx` trong db.transaction(...) */
export type Tx = Parameters<Parameters<DB["transaction"]>[0]>[0];

const globalForDb = globalThis as unknown as { pool?: Pool; db?: DB };

function createDb(): DB {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("Thiếu DATABASE_URL");
  const pool = globalForDb.pool ?? new Pool({ connectionString: url, max: 10 });
  // Giữ lại pool giữa các lần hot-reload khi dev để không rò kết nối
  if (process.env.NODE_ENV !== "production") globalForDb.pool = pool;
  return drizzle(pool, { schema });
}

/** Khởi tạo lười để `next build` không cần DB. */
export const db: DB = new Proxy({} as DB, {
  get(_target, prop) {
    globalForDb.db ??= createDb();
    return Reflect.get(globalForDb.db, prop, globalForDb.db);
  },
});

export async function closeDb() {
  await globalForDb.pool?.end();
  globalForDb.pool = undefined;
  globalForDb.db = undefined;
}

export { schema };
