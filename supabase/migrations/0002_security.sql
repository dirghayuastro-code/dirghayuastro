-- =====================================================================
-- Dirghayu Astro — 0002 security
-- Role helpers, explicit grants, Row Level Security policies, and the
-- server-only / admin-only database functions.
--
-- Model
--   anon (public visitors)   : read published content + approved reviews (safe columns only).
--                              NO direct writes anywhere. Submissions go through /api/* functions.
--   authenticated non-admin  : same as anon (there is no public sign-up, but be safe).
--   admin (editor / owner)   : full content + moderation + enquiries.
--   owner only               : site settings, admin users, deleting enquiries.
--   service_role             : used only inside server functions (bypasses RLS).
-- =====================================================================

-- ---------- Role helpers --------------------------------------------
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.admin_profiles
    where id = (select auth.uid()) and is_active
  );
$$;

create or replace function public.is_owner()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.admin_profiles
    where id = (select auth.uid()) and is_active and role = 'owner'
  );
$$;

revoke all on function public.is_admin() from public;
revoke all on function public.is_owner() from public;
grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.is_owner() to anon, authenticated;

-- ---------- Baseline grants (explicit; do not rely on project defaults) ----
revoke all on all tables in schema public from anon, authenticated;
grant usage on schema public to anon, authenticated;

-- Public-readable content tables (rows further limited by RLS)
grant select on
  public.site_settings, public.homepage_sections, public.about_content,
  public.courses, public.course_modules, public.consultation_services,
  public.blog_categories, public.blog_tags, public.blog_posts, public.blog_post_tags,
  public.faqs, public.media_assets
to anon, authenticated;

-- Reviews: the public may only ever see these columns (never email, ip_hash, photo_path…)
grant select (id, customer_name, public_photo_url, course_id, service_id, subject_label,
              rating, body, is_featured, created_at, status)
  on public.reviews to anon;

-- Admins work through the authenticated role; RLS decides what they can touch.
grant select, insert, update, delete on
  public.admin_profiles, public.media_assets, public.site_settings, public.homepage_sections,
  public.about_content, public.courses, public.course_modules, public.consultation_services,
  public.blog_categories, public.blog_tags, public.blog_posts, public.blog_post_tags,
  public.faqs, public.reviews, public.enquiries, public.enquiry_notes
to authenticated;
-- rate_limits: no grants to anon/authenticated at all.

-- ---------- Enable RLS everywhere -----------------------------------
alter table public.admin_profiles        enable row level security;
alter table public.media_assets          enable row level security;
alter table public.site_settings         enable row level security;
alter table public.homepage_sections     enable row level security;
alter table public.about_content         enable row level security;
alter table public.courses               enable row level security;
alter table public.course_modules        enable row level security;
alter table public.consultation_services enable row level security;
alter table public.blog_categories       enable row level security;
alter table public.blog_tags             enable row level security;
alter table public.blog_posts            enable row level security;
alter table public.blog_post_tags        enable row level security;
alter table public.faqs                  enable row level security;
alter table public.reviews               enable row level security;
alter table public.enquiries             enable row level security;
alter table public.enquiry_notes         enable row level security;
alter table public.rate_limits           enable row level security;  -- no policies = no access except service_role

-- =====================================================================
-- Policies
-- Naming: <table>_<who>_<action>
-- =====================================================================

-- ---------- admin_profiles ----------
create policy admin_profiles_self_or_admin_read on public.admin_profiles
  for select to authenticated
  using (id = (select auth.uid()) or (select public.is_admin()));
create policy admin_profiles_owner_insert on public.admin_profiles
  for insert to authenticated with check ((select public.is_owner()));
create policy admin_profiles_owner_update on public.admin_profiles
  for update to authenticated using ((select public.is_owner())) with check ((select public.is_owner()));
create policy admin_profiles_owner_delete on public.admin_profiles
  for delete to authenticated using ((select public.is_owner()) and id <> (select auth.uid()));  -- owner cannot delete self

-- ---------- Single-row settings ----------
create policy site_settings_public_read on public.site_settings
  for select to anon, authenticated using (true);
create policy site_settings_owner_write on public.site_settings
  for update to authenticated using ((select public.is_owner())) with check ((select public.is_owner()));

create policy about_public_read on public.about_content
  for select to anon, authenticated using (true);
create policy about_admin_write on public.about_content
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

-- ---------- Homepage ----------
create policy homepage_public_read on public.homepage_sections
  for select to anon, authenticated using (is_visible or (select public.is_admin()));
create policy homepage_admin_update on public.homepage_sections
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

-- ---------- Courses + modules ----------
create policy courses_public_read on public.courses
  for select to anon, authenticated using (status = 'published' or (select public.is_admin()));
create policy courses_admin_insert on public.courses
  for insert to authenticated with check ((select public.is_admin()));
create policy courses_admin_update on public.courses
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy courses_admin_delete on public.courses
  for delete to authenticated using ((select public.is_admin()));

create policy modules_public_read on public.course_modules
  for select to anon, authenticated using (
    (select public.is_admin())
    or exists (select 1 from public.courses c where c.id = course_id and c.status = 'published'));
create policy modules_admin_all on public.course_modules
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

-- ---------- Consultation services ----------
create policy services_public_read on public.consultation_services
  for select to anon, authenticated using (status = 'published' or (select public.is_admin()));
create policy services_admin_insert on public.consultation_services
  for insert to authenticated with check ((select public.is_admin()));
create policy services_admin_update on public.consultation_services
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy services_admin_delete on public.consultation_services
  for delete to authenticated using ((select public.is_admin()));

-- ---------- Blog ----------
create policy categories_public_read on public.blog_categories
  for select to anon, authenticated using (true);
create policy categories_admin_all on public.blog_categories
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

create policy tags_public_read on public.blog_tags
  for select to anon, authenticated using (true);
create policy tags_admin_all on public.blog_tags
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

-- Published, or scheduled whose time has come. Drafts / future posts are invisible to the public.
create policy posts_public_read on public.blog_posts
  for select to anon, authenticated using (
    (status in ('published', 'scheduled') and published_at <= now())
    or (select public.is_admin()));
create policy posts_admin_insert on public.blog_posts
  for insert to authenticated with check ((select public.is_admin()));
create policy posts_admin_update on public.blog_posts
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy posts_admin_delete on public.blog_posts
  for delete to authenticated using ((select public.is_admin()));

create policy post_tags_public_read on public.blog_post_tags
  for select to anon, authenticated using (
    (select public.is_admin())
    or exists (select 1 from public.blog_posts p
               where p.id = post_id and p.status in ('published', 'scheduled') and p.published_at <= now()));
create policy post_tags_admin_all on public.blog_post_tags
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

-- ---------- FAQs ----------
create policy faqs_public_read on public.faqs
  for select to anon, authenticated using (is_published or (select public.is_admin()));
create policy faqs_admin_all on public.faqs
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

-- ---------- Media ----------
create policy media_public_read on public.media_assets
  for select to anon, authenticated using (true);
create policy media_admin_insert on public.media_assets
  for insert to authenticated with check ((select public.is_admin()));
create policy media_admin_update on public.media_assets
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy media_admin_delete on public.media_assets
  for delete to authenticated using ((select public.is_admin()));   -- FK "on delete restrict" blocks in-use images

-- ---------- Reviews ----------
create policy reviews_public_read_approved on public.reviews
  for select to anon using (status = 'approved');
create policy reviews_admin_read on public.reviews
  for select to authenticated using ((select public.is_admin()));
create policy reviews_admin_update on public.reviews
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy reviews_admin_delete on public.reviews
  for delete to authenticated using ((select public.is_admin()));
-- No INSERT policy: reviews are created only by the /api/review server function (service role).

-- ---------- Enquiries ----------
create policy enquiries_admin_read on public.enquiries
  for select to authenticated using ((select public.is_admin()));
create policy enquiries_admin_update on public.enquiries
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy enquiries_owner_delete on public.enquiries
  for delete to authenticated using ((select public.is_owner()));
-- No INSERT policy: enquiries are created only by the /api/enquiry server function (service role).

create policy notes_admin_read on public.enquiry_notes
  for select to authenticated using ((select public.is_admin()));
create policy notes_admin_insert on public.enquiry_notes
  for insert to authenticated with check ((select public.is_admin()) and author_id = (select auth.uid()));
create policy notes_author_delete on public.enquiry_notes
  for delete to authenticated using ((select public.is_owner()) or author_id = (select auth.uid()));

-- Editors may change only status/notes-related fields of enquiries; enforce column-level:
revoke update on public.enquiries from authenticated;
grant update (status) on public.enquiries to authenticated;

-- Admins moderate reviews but must not rewrite what a customer said:
revoke update on public.reviews from authenticated;
grant update (status, is_featured, public_photo_url) on public.reviews to authenticated;

-- =====================================================================
-- Functions
-- =====================================================================

-- Public: rating summary from APPROVED reviews only (overall + per course/service).
create or replace function public.public_review_stats()
returns table (subject_type text, subject_id uuid, subject_label text, review_count bigint, average_rating numeric)
language sql
stable
security definer
set search_path = ''
as $$
  select 'all'::text, null::uuid, 'All'::text, count(*), round(avg(rating)::numeric, 2)
    from public.reviews where status = 'approved'
  union all
  select 'course', course_id, max(subject_label), count(*), round(avg(rating)::numeric, 2)
    from public.reviews where status = 'approved' and course_id is not null group by course_id
  union all
  select 'service', service_id, max(subject_label), count(*), round(avg(rating)::numeric, 2)
    from public.reviews where status = 'approved' and service_id is not null group by service_id;
$$;
revoke all on function public.public_review_stats() from public;
grant execute on function public.public_review_stats() to anon, authenticated;

-- Admin: all dashboard numbers from real rows in one call.
create or replace function public.admin_dashboard_stats()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'not authorised' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'courses_total',        (select count(*) from public.courses),
    'courses_published',    (select count(*) from public.courses where status = 'published'),
    'posts_total',          (select count(*) from public.blog_posts),
    'posts_published',      (select count(*) from public.blog_posts where status in ('published', 'scheduled') and published_at <= now()),
    'services_total',       (select count(*) from public.consultation_services),
    'reviews_total',        (select count(*) from public.reviews),
    'reviews_pending',      (select count(*) from public.reviews where status = 'pending'),
    'reviews_avg_approved', (select round(avg(rating)::numeric, 2) from public.reviews where status = 'approved'),
    'enquiries_new',        (select count(*) from public.enquiries where status = 'new'),
    'consultations_pending',(select count(*) from public.enquiries
                              where type in ('consultation', 'compatibility') and status in ('new', 'contacted', 'in_progress'))
  );
end;
$$;
revoke all on function public.admin_dashboard_stats() from public;
grant execute on function public.admin_dashboard_stats() to authenticated;

-- Server-only: fixed-window rate limiter. Returns true if the action is allowed.
create or replace function public.check_rate_limit(p_ip_hash text, p_action text, p_max integer, p_window_seconds integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_window timestamptz := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  v_count  integer;
begin
  insert into public.rate_limits as r (ip_hash, action, window_start, count)
  values (p_ip_hash, p_action, v_window, 1)
  on conflict (ip_hash, action, window_start) do update set count = r.count + 1
  returning count into v_count;

  -- opportunistic cleanup of old windows
  delete from public.rate_limits where window_start < now() - interval '2 days';

  return v_count <= p_max;
end;
$$;
revoke all on function public.check_rate_limit(text, text, integer, integer) from public, anon, authenticated;
grant execute on function public.check_rate_limit(text, text, integer, integer) to service_role;

-- Guard: the last active owner can never be demoted or deactivated (prevents lock-out).
create or replace function public.protect_last_owner()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.role = 'owner' and old.is_active
     and (new.role <> 'owner' or not new.is_active)
     and (select count(*) from public.admin_profiles where role = 'owner' and is_active) <= 1 then
    raise exception 'At least one active owner is required';
  end if;
  return new;
end;
$$;
create trigger admin_profiles_protect_last_owner
before update on public.admin_profiles
for each row execute function public.protect_last_owner();
