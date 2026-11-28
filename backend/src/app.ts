import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import cors from "cors";
import express, { type ErrorRequestHandler, type Express, type Request, type Response } from "express";
import type pg from "pg";

import { createAuthenticate } from "./infrastructure/auth.js";
import { readConfig, type BackendConfig } from "./infrastructure/config.js";
import { createPool } from "./infrastructure/db.js";
import { EmailNotifications } from "./infrastructure/emailNotifications.js";
import { registerHealthRoute } from "./infrastructure/health.js";
import { registerAccountRoutes } from "./modules/accounts/routes.js";
import { registerBookingRoutes } from "./modules/bookings/routes.js";
import { registerNotificationRoutes } from "./modules/notifications/routes.js";
import { registerBusinessRoutes } from "./modules/businesses/routes.js";
import { registerBusinessInquiryRoutes } from "./modules/businesses/inquiries.js";
import { registerOwnerRoutes } from "./modules/owners/routes.js";
import { registerSitterRoutes } from "./modules/sitters/routes.js";

type Dependencies = {
  config: BackendConfig;
  pool: pg.Pool;
  auth?: SupabaseClient;
};

export function createApp({ config, pool, auth }: Dependencies) {
  const supabase = auth ?? createClient(config.supabaseUrl, config.supabasePublishableKey, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });
  const app = express();
  const notifications = new EmailNotifications(pool, config);
  app.disable("x-powered-by");
  app.use(cors({
    origin(origin, callback) {
      if (!origin || config.corsOrigins.includes(origin)) callback(null, true);
      else callback(new Error("Origin is not allowed"));
    },
  }));
  app.use(express.json({ limit: "256kb" }));

  registerHealthRoute(app, pool);
  const authenticate = createAuthenticate(supabase);
  const publicReads = new Set(["/sitters", "/sitter-ratings", "/businesses", "/business-reviews", "/sitter-availability", "/sitter-occupancy"]);
  app.use("/v1", (request, response, next) => {
    if (request.method === "GET" && publicReads.has(request.path) && !request.header("authorization")) return next();
    authenticate(request, response, next);
  });
  registerAccountRoutes(app, pool);
  registerOwnerRoutes(app, pool);
  registerBusinessRoutes(app, pool, notifications);
  registerBusinessInquiryRoutes(app, pool, notifications);
  registerSitterRoutes(app, pool);
  registerBookingRoutes(app, pool, notifications);
  registerNotificationRoutes(app, pool);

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

let deployedApp: Express | null = null;

export default function handler(request: Request, response: Response) {
  if (!deployedApp) {
    const config = readConfig();
    deployedApp = createApp({ config, pool: createPool(config.databaseUrl) });
  }
  deployedApp(request, response);
}
