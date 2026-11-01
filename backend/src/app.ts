import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import cors from "cors";
import express, { type ErrorRequestHandler, type RequestHandler } from "express";
import type pg from "pg";
import { z } from "zod";

import type { BackendConfig } from "./config.js";
import { registerBusinessRoutes } from "./businessRoutes.js";
import { registerBookingRoutes } from "./bookingRoutes.js";
import { inTransaction } from "./db.js";
import { ownerSchema, type OwnerInput } from "./ownerSchema.js";
import { registerSitterRoutes } from "./sitterRoutes.js";

type Dependencies = {
  config: BackendConfig;
  pool: pg.Pool;
  auth?: SupabaseClient;
};

const roleSchema = z.object({ role: z.enum(["owner", "sitter", "pet-business"]) });

async function ensureAccount(pool: pg.Pool, accountId: string) {
  await pool.query(
    "insert into public.petsy_accounts (id) values ($1) on conflict (id) do nothing",
    [accountId],
  );
}

export function createApp({ config, pool, auth }: Dependencies) {
  const supabase = auth ?? createClient(config.supabaseUrl, config.supabasePublishableKey, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });
  const app = express();
  app.disable("x-powered-by");
  app.use(cors({
    origin(origin, callback) {
      if (!origin || config.corsOrigins.includes(origin)) callback(null, true);
      else callback(new Error("Origin is not allowed"));
    },
  }));
  app.use(express.json({ limit: "256kb" }));

  app.get("/health", async (_request, response) => {
    try {
      const result = await pool.query<{ ready: boolean }>(
        `select
           coalesce((select bool_and(to_regclass(name) is not null)
             from unnest(array[
               'public.petsy_accounts', 'public.petsy_owner_profiles', 'public.petsy_pets',
               'public.petsy_businesses', 'public.petsy_business_reviews',
               'public.petsy_sitter_profiles', 'public.petsy_sitter_availability',
               'public.petsy_bookings', 'public.petsy_booking_occupancy',
               'public.petsy_booking_revision_seq'
             ]) as required(name)), false)
           and exists (select 1 from pg_attribute
             where attrelid = to_regclass('public.petsy_bookings')
               and attname = 'revision' and not attisdropped)
           and exists (select 1 from pg_attribute
             where attrelid = to_regclass('public.petsy_businesses')
               and attname = 'image_paths' and not attisdropped) as ready`,
      );
      if (!result.rows[0]?.ready) {
        response.status(503).json({ error: "Database schema incomplete" });
        return;
      }
      response.json({ status: "ok" });
    } catch {
      response.status(503).json({ error: "Database unavailable" });
    }
  });

  const authenticate: RequestHandler = async (request, response, next) => {
    const token = /^Bearer (.+)$/i.exec(request.header("authorization") ?? "")?.[1];
    if (!token) {
      response.status(401).json({ error: "Authentication required" });
      return;
    }
    try {
      const { data, error } = await supabase.auth.getUser(token);
      if (error || !data.user) {
        response.status(401).json({ error: "Invalid session" });
        return;
      }
      response.locals.userId = data.user.id;
      next();
    } catch (error) {
      next(error);
    }
  };
  app.use("/v1", authenticate);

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

  app.get("/v1/me/owner", async (_request, response) => {
    const accountId = response.locals.userId as string;
    const result = await pool.query<{ name: string; email: string; address: string; pets: OwnerInput["pets"] }>(
      `select owner.name, owner.email, owner.address,
         coalesce((select jsonb_agg(pet.profile order by pet.position)
                   from public.petsy_pets pet where pet.owner_id = owner.account_id), '[]'::jsonb) as pets
       from public.petsy_owner_profiles owner where owner.account_id = $1`,
      [accountId],
    );
    const owner = result.rows[0];
    if (!owner) {
      response.json({ owner: null });
      return;
    }
    response.json({ owner: { ...owner, petCount: owner.pets.length } });
  });

  app.put("/v1/me/owner", async (request, response) => {
    const parsed = ownerSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(422).json({ error: "Complete the owner and pet profiles", issues: parsed.error.issues.map((issue) => ({ path: issue.path, message: issue.message })) });
      return;
    }
    const accountId = response.locals.userId as string;
    const owner = parsed.data;
    if (owner.pets.some((pet) => pet.photoPath && !pet.photoPath.startsWith(`${accountId}/`))) {
      response.status(422).json({ error: "A pet photo must belong to your account." });
      return;
    }
    await inTransaction(pool, async (client) => {
      await client.query(
        "insert into public.petsy_accounts (id) values ($1) on conflict (id) do nothing",
        [accountId],
      );
      await client.query(
        `insert into public.petsy_owner_profiles (account_id, name, email, address)
         values ($1, $2, $3, $4)
         on conflict (account_id) do update set name = excluded.name, email = excluded.email,
           address = excluded.address, updated_at = now()`,
        [accountId, owner.name, owner.email, owner.address],
      );
      await client.query("delete from public.petsy_pets where owner_id = $1", [accountId]);
      for (const [position, pet] of owner.pets.entries()) {
        await client.query(
          "insert into public.petsy_pets (owner_id, position, profile) values ($1, $2, $3::jsonb)",
          [accountId, position, JSON.stringify(pet)],
        );
      }
    });
    response.json({ owner });
  });

  registerBusinessRoutes(app, pool);
  registerSitterRoutes(app, pool);
  registerBookingRoutes(app, pool);

  const onError: ErrorRequestHandler = (error: unknown, _request, response, _next) => {
    if (error instanceof Error && error.message === "Origin is not allowed") {
      response.status(403).json({ error: "Origin is not allowed" });
      return;
    }
    if (error instanceof SyntaxError && "body" in error) {
      response.status(400).json({ error: "Invalid JSON" });
      return;
    }
    console.error("API request failed", error);
    response.status(500).json({ error: "Request failed" });
  };
  app.use(onError);
  return app;
}
