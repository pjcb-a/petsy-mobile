import "dotenv/config";
import { z } from "zod";

const environment = z.object({
  DATABASE_URL: z.url(),
  SUPABASE_URL: z.url(),
  SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
  PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  CORS_ORIGINS: z.string().default("http://localhost:8082"),
  APP_BASE_URL: z.url().default("https://petsy-ph.vercel.app/"),
  SMTP_HOST: z.string().min(1).optional(),
  SMTP_PORT: z.coerce.number().int().min(1).max(65535).optional(),
  SMTP_USER: z.string().min(1).optional(),
  SMTP_PASSWORD: z.string().min(1).optional(),
  SMTP_FROM: z.email().optional(),
});

export function readConfig(source: NodeJS.ProcessEnv = process.env) {
  const result = environment.safeParse(source);
  if (!result.success) {
    const names = result.error.issues
      .map((issue) => issue.path.join("."))
      .join(", ");
    throw new Error(
      `Invalid or missing backend environment variables: ${names}`,
    );
  }
  const smtpValues = [
    result.data.SMTP_HOST,
    result.data.SMTP_PORT,
    result.data.SMTP_USER,
    result.data.SMTP_PASSWORD,
    result.data.SMTP_FROM,
  ];
  if (smtpValues.some(Boolean) && smtpValues.some((value) => !value))
    throw new Error(
      "Configure SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, and SMTP_FROM together.",
    );
  return {
    databaseUrl: result.data.DATABASE_URL,
    supabaseUrl: result.data.SUPABASE_URL,
    supabasePublishableKey: result.data.SUPABASE_PUBLISHABLE_KEY,
    port: result.data.PORT,
    appBaseUrl: result.data.APP_BASE_URL.replace(/\/$/, ""),
    smtpHost: result.data.SMTP_HOST,
    smtpPort: result.data.SMTP_PORT,
    smtpUser: result.data.SMTP_USER,
    smtpPassword: result.data.SMTP_PASSWORD,
    smtpFrom: result.data.SMTP_FROM,
    corsOrigins: [
      ...new Set([
        ...result.data.CORS_ORIGINS.split(",")
          .map((value) => value.trim())
          .filter(Boolean),
        "https://petsy-ph.vercel.app/",
      ]),
    ],
  };
}

export type BackendConfig = {
  databaseUrl: string;
  supabaseUrl: string;
  supabasePublishableKey: string;
  port: number;
  corsOrigins: string[];
  appBaseUrl?: string;
  smtpHost?: string;
  smtpPort?: number;
  smtpUser?: string;
  smtpPassword?: string;
  smtpFrom?: string;
};
