import type { Express } from "express";
import type pg from "pg";

import { inTransaction } from "../../infrastructure/db.js";
import { ownerSchema, type OwnerInput } from "./schema.js";

export function registerOwnerRoutes(app: Express, pool: pg.Pool) {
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
    response.json({ owner: { ...owner, email: response.locals.userEmail, petCount: owner.pets.length,
      pets: owner.pets.map((pet) => ({ ...pet, weightKg: pet.weightKg ?? null,
        weightUpdatedAt: pet.weightUpdatedAt ?? null })) } });
  });

  app.put("/v1/me/owner", async (request, response) => {
    const parsed = ownerSchema.safeParse({ ...request.body, email: response.locals.userEmail });
    if (!parsed.success) {
      response.status(422).json({ error: "Complete the owner and pet profiles", issues: parsed.error.issues.map((issue) => ({ path: issue.path, message: issue.message })) });
      return;
    }
    const accountId = response.locals.userId as string;
    const owner = parsed.data;
    const account = await pool.query<{ active_role: string | null }>(
      "select active_role from public.petsy_accounts where id = $1",
      [accountId],
    );
    if (account.rows[0]?.active_role !== "pet_owner") {
      response.status(403).json({ error: "Only pet owner accounts can save pet profiles." });
      return;
    }
    if (owner.pets.some((pet) => pet.photoPath && !pet.photoPath.startsWith(`${accountId}/`))) {
      response.status(422).json({ error: "A pet photo must belong to your account." });
      return;
    }
    const pets = await inTransaction(pool, async (client) => {
      await client.query(
        `insert into public.petsy_owner_profiles (account_id, name, email, address)
         values ($1, $2, $3, $4)
         on conflict (account_id) do update set name = excluded.name, email = excluded.email,
           address = excluded.address, updated_at = now()`,
        [accountId, owner.name, owner.email, owner.address],
      );
      const previous = await client.query<{ position: number; profile: OwnerInput["pets"][number] }>(
        "select position, profile from public.petsy_pets where owner_id = $1 for update", [accountId],
      );
      const byPosition = new Map(previous.rows.map((row) => [row.position, row.profile]));
      const now = new Date().toISOString();
      const pets = owner.pets.map((pet, position) => {
        const prior = byPosition.get(position);
        const samePet = prior?.name === pet.name && prior?.petType === pet.petType && prior?.birthday === pet.birthday;
        const priorWeight = samePet ? prior.weightKg ?? null : null;
        const weightKg = pet.weightKg === undefined && samePet ? priorWeight : pet.weightKg ?? null;
        const sizeCategory = pet.sizeCategory === undefined && samePet
          ? prior.sizeCategory ?? null : pet.sizeCategory ?? null;
        const weightUpdatedAt = weightKg !== priorWeight ? now
          : samePet ? prior?.weightUpdatedAt ?? null : null;
        return { ...pet, weightKg, sizeCategory, weightUpdatedAt };
      });
      await client.query("delete from public.petsy_pets where owner_id = $1 and position >= $2", [accountId, pets.length]);
      for (const [position, pet] of pets.entries()) {
        await client.query(
          `insert into public.petsy_pets (owner_id, position, profile) values ($1, $2, $3::jsonb)
           on conflict (owner_id, position) do update set profile = excluded.profile`,
          [accountId, position, JSON.stringify(pet)],
        );
      }
      return pets;
    });
    response.json({ owner: { ...owner, pets } });
  });
}
