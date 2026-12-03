-- Migration 20261204_000001: remove client-role write privileges on the
-- public tables.
--
-- The Supabase baseline grants ALL on new tables to anon and authenticated.
-- 20260913000004_role_grants revoked that only on the money and moderation
-- tables. On the hosted project, anon and authenticated still held INSERT,
-- UPDATE, DELETE, TRUNCATE, REFERENCES and TRIGGER on domains, sales, quotes
-- and profiles. RLS blocks those writes (no write policies exist, checked on
-- 2026-12-04), and PostgREST exposes no TRUNCATE. This removes the grants too,
-- so a future write policy cannot open a write path by accident.
--
-- Every app write goes through the service-role client. SELECT, the public
-- profile column grants and the quotes owner-read policy are left as they are.
-- On a database without the Supabase baseline this is a no-op.

do $$
begin
  revoke insert, update, delete, truncate, references, trigger on table
    public.domains,
    public.sales,
    public.quotes,
    public.profiles
    from anon, authenticated;
exception when undefined_object or insufficient_privilege then null;
end $$;
