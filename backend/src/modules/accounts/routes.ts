import type { Express } from "express";
import type pg from "pg";
import { z } from "zod";

const roleSchema = z.object({ role: z.enum(["owner", "sitter", "pet-business"]) });

async function ensureAccount(pool: pg.Pool, accountId: string) {
  await pool.query(
    "insert into public.petsy_accounts (id) values ($1) on conflict (id) do nothing",
    [accountId],
  );
}

export function registerAccountRoutes(app: Express, pool: pg.Pool) {
  app.get("/v1/me", async (_request, response) => {
    const accountId = response.locals.userId as string;
    await ensureAccount(pool, accountId);
    const result = await pool.query<{ active_role: string | null }>(
      "select active_role from public.petsy_accounts where id = $1",
      [accountId],
    );
    response.json({ accountId, role: result.rows[0]?.active_role ?? null });
  });

  app.put("/v1/me/role", async (request, response) => {
    const parsed = roleSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(422).json({ error: "Choose a valid role" });
      return;
    }
    const accountId = response.locals.userId as string;
    await pool.query(
      `insert into public.petsy_accounts (id, active_role) values ($1, $2)
       on conflict (id) do update set active_role = excluded.active_role, updated_at = now()`,
      [accountId, parsed.data.role],
    );
    response.json({ accountId, role: parsed.data.role });
  });
}
