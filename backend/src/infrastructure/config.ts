import "dotenv/config";
import { z } from "zod";

const environment = z.object({
  DATABASE_URL: z.url(),
  SUPABASE_URL: z.url(),
  SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
  PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  CORS_ORIGINS: z.string().default("http://localhost:8082"),
});

export function readConfig(source: NodeJS.ProcessEnv = process.env) {
  const result = environment.safeParse(source);
  if (!result.success) {
    const names = result.error.issues.map((issue) => issue.path.join(".")).join(", ");
    throw new Error(`Invalid or missing backend environment variables: ${names}`);
  }
  return {
    databaseUrl: result.data.DATABASE_URL,
    supabaseUrl: result.data.SUPABASE_URL,
    supabasePublishableKey: result.data.SUPABASE_PUBLISHABLE_KEY,
    port: result.data.PORT,
    corsOrigins: [...new Set([
      ...result.data.CORS_ORIGINS.split(",").map((value) => value.trim()).filter(Boolean),
      "https://petsy-mobile-delta.vercel.app",
    ])],
  };
}

export type BackendConfig = ReturnType<typeof readConfig>;
