-- Apply after 0024 with the matching catalog API. Existing immutable versions
-- are preserved; an empty array on older rows means affected services were
-- not recorded before this migration.
begin;
alter table public.petsy_provider_catalog_versions
  add column if not exists changed_service_ids uuid[] not null default '{}';
comment on column public.petsy_provider_catalog_versions.changed_service_ids is
  'Service IDs affected by this provider-owned catalog version; earlier rows may be empty.';
commit;
