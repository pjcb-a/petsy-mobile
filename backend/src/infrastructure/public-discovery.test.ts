import type { SupabaseClient } from "@supabase/supabase-js";
import assert from "node:assert/strict";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import test from "node:test";
import type pg from "pg";

import { createApp } from "../app.js";
import { readConfig } from "./config.js";

test("visitors can read listings while account and booking writes stay private", async () => {
  const config = readConfig({
    NODE_ENV: "test",
    DATABASE_URL: "postgresql://user:password@localhost:5432/petsy",
    SUPABASE_URL: "https://example.supabase.co",
    SUPABASE_PUBLISHABLE_KEY: "example",
    CORS_ORIGINS: "http://localhost:8082",
  });
  assert.ok(config.corsOrigins.includes("https://petsy-ph.vercel.app/"));

  const pool = {
    query: async (sql: string) => ({
      rows:
        sql.includes("from public.petsy_admin_businesses") &&
        sql.includes("where is_public")
          ? [
              {
                id: "business-owner",
                name: "Pet shop",
                description: "Care and supplies",
                address: "Naga City",
                image_paths: ["business-owner/photo.jpg"],
                logo_path: null,
                image_owner_id: "business-owner",
                is_public: true,
                services: [
                  {
                    name: "Grooming",
                    imagePaths: ["business-owner/service.jpg"],
                  },
                ],
              },
            ]
          : [],
    }),
  } as unknown as pg.Pool;
  const verified: string[] = [];
  const auth = {
    auth: {
      getUser: async (token: string) => {
        verified.push(token);
        return token === "valid"
          ? { data: { user: { id: "viewer-id" } }, error: null }
          : { data: { user: null }, error: new Error("Invalid session") };
      },
    },
  } as unknown as SupabaseClient;
  const server = createApp({ config, pool, auth }).listen(0);
  await once(server, "listening");
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  try {
    for (const path of [
      "/v1/sitters",
      "/v1/sitter-ratings",
      "/v1/sitters/sitter-b22576f1-0371-45a8-865e-829ee990174e/reviews",
      "/v1/businesses",
      "/v1/business-reviews",
      "/v1/sitter-availability",
      "/v1/sitter-occupancy",
    ]) {
      assert.equal((await fetch(`${base}${path}`)).status, 200, path);
    }
    assert.deepEqual(verified, []);
    const publicBusinesses = (await (
      await fetch(`${base}/v1/businesses`)
    ).json()) as {
      businesses: {
        imagePaths: string[] | null;
        services: { imagePaths: string[] | null }[];
      }[];
    };
    assert.deepEqual(publicBusinesses.businesses[0].imagePaths, [
      "business-owner/photo.jpg",
    ]);
    assert.deepEqual(publicBusinesses.businesses[0].services[0].imagePaths, [
      "business-owner/service.jpg",
    ]);
    const signedIn = await fetch(`${base}/v1/businesses`, {
      headers: { Authorization: "Bearer valid" },
    });
    assert.equal(signedIn.status, 200);
    const signedInBusinesses = (await signedIn.json()) as {
      businesses: { imagePaths: string[] }[];
    };
    assert.deepEqual(signedInBusinesses.businesses[0].imagePaths, [
      "business-owner/photo.jpg",
    ]);
    assert.equal(
      (
        await fetch(`${base}/v1/businesses`, {
          headers: { Authorization: "Bearer invalid" },
        })
      ).status,
      401,
    );
    assert.deepEqual(verified, ["valid", "invalid"]);
    assert.equal((await fetch(`${base}/v1/me`)).status, 401);
    assert.equal(
      (await fetch(`${base}/v1/bookings`, { method: "POST" })).status,
      401,
    );
    assert.equal(
      (await fetch(`${base}/v1/me/role`, { method: "PUT" })).status,
      401,
    );
    const preflight = await fetch(`${base}/v1/sitters`, {
      method: "OPTIONS",
      headers: {
        Origin: "https://petsy-ph.vercel.app/",
        "Access-Control-Request-Method": "GET",
      },
    });
    assert.equal(preflight.status, 204);
    assert.equal(
      preflight.headers.get("access-control-allow-origin"),
      "https://petsy-ph.vercel.app/",
    );
  } finally {
    server.close();
    await once(server, "close");
  }
});
