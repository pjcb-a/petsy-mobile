import type { Express } from "express";
import type pg from "pg";

export function registerHealthRoute(app: Express, pool: pg.Pool) {
  app.get("/health", async (_request, response) => {
    try {
      const result = await pool.query<{ ready: boolean }>(
        `select
           coalesce((select bool_and(to_regclass(name) is not null)
             from unnest(array[
               'public.petsy_accounts', 'public.petsy_owner_profiles', 'public.petsy_pets',
               'public.petsy_businesses', 'public.petsy_business_reviews',
               'public.petsy_business_inquiries', 'public.petsy_notifications',
               'public.petsy_email_outbox',
               'public.petsy_sitter_profiles', 'public.petsy_sitter_availability',
               'public.petsy_bookings', 'public.petsy_booking_occupancy',
               'public.petsy_booking_schedule_entries',
               'public.petsy_booking_revision_seq',
               'public.petsy_admin_businesses', 'public.petsy_admin_business_audit',
               'public.petsy_provider_applications', 'public.petsy_provider_application_reviews',
               'public.petsy_provider_statuses', 'public.petsy_provider_status_audit',
               'public.petsy_provider_catalog_versions', 'public.petsy_provider_price_estimates'
             ]) as required(name)), false)
           and to_regprocedure('public.petsy_provider_public_eligible(uuid)') is not null
           and to_regprocedure('public.petsy_provider_workspace_eligible(uuid)') is not null
           and to_regprocedure('public.petsy_catalog_image_referenced(text)') is not null
           and to_regprocedure('public.petsy_published_catalog_image(text)') is not null
           and to_regprocedure('public.petsy_guard_provider_profile_review()') is not null
           and pg_get_functiondef(to_regprocedure('public.petsy_create_account_for_auth_user()'))
             like '%petsy_registration_kind%'
           and exists (select 1 from pg_attribute
             where attrelid = to_regclass('public.petsy_accounts')
               and attname = 'migration_resolution_required' and not attisdropped)
           and exists (select 1 from pg_attribute
             where attrelid = to_regclass('public.petsy_provider_statuses')
               and attname = 'launch_eligible' and not attisdropped)
           and exists (select 1 from pg_attribute
             where attrelid = to_regclass('public.petsy_provider_catalog_versions')
               and attname = 'changed_service_ids' and not attisdropped)
           and exists (select 1 from pg_constraint
             where conrelid = to_regclass('public.petsy_provider_application_reviews')
               and conname = 'petsy_provider_application_reviews_decision_check'
               and pg_get_constraintdef(oid) like '%under_review%')
           and exists (select 1 from pg_constraint
             where conrelid = to_regclass('public.petsy_provider_status_audit')
               and conname = 'petsy_provider_status_audit_status_kind_check'
               and pg_get_constraintdef(oid) like '%launch%')
           and exists (select 1 from pg_constraint
             where conrelid = to_regclass('public.petsy_notifications')
               and conname = 'petsy_notifications_kind_check'
               and pg_get_constraintdef(oid) like '%provider_application_update%')
           and exists (select 1 from pg_attribute
             where attrelid = to_regclass('public.petsy_bookings')
               and attname = 'revision' and not attisdropped)
           and exists (select 1 from pg_attribute
             where attrelid = to_regclass('public.petsy_businesses')
               and attname = 'image_paths' and not attisdropped)
           and exists (select 1 from pg_attribute
             where attrelid = to_regclass('public.petsy_businesses')
               and attname = 'logo_path' and not attisdropped)
           and exists (select 1 from pg_attribute
             where attrelid = to_regclass('public.petsy_business_inquiries')
               and attname = 'handled_at' and not attisdropped) as ready`,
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
}
