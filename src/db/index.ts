import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema";

function createDb() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error(
      "DATABASE_URL is not set. Add it to .env.local or run `neon env pull`.",
    );
  }
  const sql = neon(databaseUrl);
  return drizzle({ client: sql, schema });
}

type DbInstance = ReturnType<typeof createDb>;

const globalForDb = globalThis as unknown as {
  __filzoDb?: DbInstance;
};

/**
 * Lazy-initialized Drizzle ORM client backed by Neon Serverless HTTP driver.
 * Lazy init avoids throwing during Next.js static build when env vars are absent.
 */
export function getDb(): DbInstance {
  if (!globalForDb.__filzoDb) {
    globalForDb.__filzoDb = createDb();
  }
  return globalForDb.__filzoDb;
}

export { schema };
