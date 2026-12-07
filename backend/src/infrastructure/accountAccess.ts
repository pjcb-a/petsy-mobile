import type { RequestHandler } from "express";
import type pg from "pg";

import { accountRoleSchema, type AccountRole } from "../modules/providers/model.js";

const publicReads = new Set([
  "/sitters", "/sitter-ratings", "/businesses", "/business-reviews",
  "/sitter-availability", "/sitter-occupancy",
]);

export function isPublicRead(method: string, path: string) {
  return method === "GET" && (publicReads.has(path) || /^\/sitters\/sitter-[0-9a-f-]{36}\/(catalog|reviews)$/.test(path));
}

function requiredRole(method: string, path: string): AccountRole | null {
  if (path.startsWith("/me/owner")) return "pet_owner";
  if (path.startsWith("/me/sitter")) return "pet_sitter";
  if (path.startsWith("/me/business")) return "pet_business_owner";
  if (path.startsWith("/admin/")) return "admin";
  if (method === "POST" && path === "/bookings" ||
      method === "POST" && /^\/bookings\/[^/]+\/quotes\/[^/]+\/respond$/.test(path) ||
      method === "POST" && /^\/bookings\/[^/]+\/rating$/.test(path) ||
      method === "POST" && /^\/businesses\/[^/]+\/(reviews|inquiries)$/.test(path))
    return "pet_owner";
  return null;
}

function requiresProviderOperation(method: string, path: string, role: AccountRole) {
  if (role === "pet_sitter") return path.startsWith("/me/sitter/availability") ||
    path.startsWith("/me/sitter/occupancy") ||
    path.startsWith("/me/sitter/catalog") ||
    method === "POST" && /^\/bookings\/[^/]+\/quotes$/.test(path) ||
    method === "GET" && /^\/bookings\/[^/]+\/quotes$/.test(path) ||
    method === "POST" && /^\/bookings\/[^/]+\/quotes\/[^/]+\/respond$/.test(path) ||
    method === "GET" && (path === "/bookings" || path === "/bookings/revision") ||
    method === "PUT" && /^\/bookings\/[^/]+\/status$/.test(path);
  if (role === "pet_business_owner") return path.startsWith("/me/business/inquiries");
  if (role === "pet_owner") return method === "GET" && /^\/bookings\/[^/]+\/quotes$/.test(path) ||
    method === "POST" && /^\/bookings\/[^/]+\/quotes\/[^/]+\/respond$/.test(path);
  return false;
}

export function createAccountAccess(pool: pg.Pool): RequestHandler {
  return async (request, response, next) => {
    if (request.path === "/me" || isPublicRead(request.method, request.path)) return next();
    try {
      const userId = response.locals.userId as string;
      const result = await pool.query<{ active_role: unknown; migration_resolution_required: boolean }>(
        `select active_role, migration_resolution_required
         from public.petsy_accounts where id = $1`, [userId],
      );
      const account = result.rows[0];
      const parsed = accountRoleSchema.safeParse(account?.active_role);
      if (!parsed.success || account.migration_resolution_required) {
        response.status(403).json({ error: "Account role resolution is required" });
        return;
      }
      const role = parsed.data;
      const expected = requiredRole(request.method, request.path);
      if (expected && expected !== role ||
          request.path.startsWith("/bookings") && role !== "pet_owner" && role !== "pet_sitter" ||
          request.path.startsWith("/sitter-slots") && role !== "pet_owner") {
        response.status(403).json({ error: "This account cannot access that workspace" });
        return;
      }
      if (requiresProviderOperation(request.method, request.path, role)) {
        const eligibilityFunction = role === "pet_sitter"
          ? "petsy_provider_workspace_eligible" : "petsy_provider_public_eligible";
        const status = await pool.query<{ eligible: boolean }>(
          `select public.${eligibilityFunction}($1) as eligible`, [userId],
        );
        if (!status.rows[0]?.eligible) {
          response.status(403).json({ error: "Provider activation is required" });
          return;
        }
      }
      response.locals.accountRole = role;
      next();
    } catch (error) {
      next(error);
    }
  };
}
