import pg, { type PoolClient } from "pg";

const DIRECT_HOST = "db.wsokusthgpeslymriegx.supabase.co";
const SESSION_POOLER_HOST = "aws-0-ap-southeast-2.pooler.supabase.com";

export function connectionStringForPool(databaseUrl: string): string {
  const url = new URL(databaseUrl);
  if (url.hostname !== DIRECT_HOST) return databaseUrl;

  url.hostname = SESSION_POOLER_HOST;
  url.username = "postgres.wsokusthgpeslymriegx";
  url.port = "5432";
  if (!url.searchParams.has("sslmode"))
    url.searchParams.set("sslmode", "require");
  if (url.searchParams.get("sslmode") === "require")
    url.searchParams.set("uselibpqcompat", "true");
  return url.toString();
}

export function createPool(databaseUrl: string) {
  return new pg.Pool({
    connectionString: connectionStringForPool(databaseUrl),
    max: 1,
    connectionTimeoutMillis: 5000,
    idleTimeoutMillis: 30000,
  });
}

export async function inTransaction<T>(
  pool: pg.Pool,
  work: (client: PoolClient) => Promise<T>,
): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await work(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
