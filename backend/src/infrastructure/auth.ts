import type { SupabaseClient } from "@supabase/supabase-js";
import type { RequestHandler } from "express";

export function createAuthenticate(auth: SupabaseClient): RequestHandler {
  return async (request, response, next) => {
    const token = /^Bearer (.+)$/i.exec(request.header("authorization") ?? "")?.[1];
    if (!token) {
      response.status(401).json({ error: "Authentication required" });
      return;
    }
    try {
      const { data, error } = await auth.auth.getUser(token);
      if (error || !data.user) {
        response.status(401).json({ error: "Invalid session" });
        return;
      }
      response.locals.userId = data.user.id;
      response.locals.userEmail = data.user.email;
      next();
    } catch (error) {
      next(error);
    }
  };
}
