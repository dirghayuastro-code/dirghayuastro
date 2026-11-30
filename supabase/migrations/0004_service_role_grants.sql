-- =====================================================================
-- Dirghayu Astro — 0004 server (service_role) grants
-- Newer Supabase projects no longer grant table access to service_role
-- automatically, so the server functions got "permission denied".
-- service_role is used ONLY inside server functions (never in the browser).
-- Safe to run more than once.
-- =====================================================================
grant usage on schema public to service_role;
grant all on all tables    in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;

-- Tables created later get the same access automatically.
alter default privileges in schema public grant all on tables    to service_role;
alter default privileges in schema public grant all on sequences to service_role;
alter default privileges in schema public grant execute on functions to service_role;
