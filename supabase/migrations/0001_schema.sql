-- =====================================================================
-- Dirghayu Astro — 0001 schema
-- Tables, enums, constraints, indexes and triggers.
-- Run order: 0001_schema → 0002_security → 0003_storage → seed.
-- =====================================================================

-- ---------- Enums ----------------------------------------------------
create type public.publish_status as enum ('draft', 'published', 'archived');
create type public.post_status    as enum ('draft', 'scheduled', 'published', 'archived');
create type public.review_status  as enum ('pending', 'approved', 'rejected');
create type public.enquiry_type   as enum ('contact', 'course_enrolment', 'consultation', 'compatibility');
create type public.enquiry_status as enum ('new', 'contacted', 'in_progress', 'completed');
create type public.admin_role     as enum ('owner', 'editor');

-- ---------- updated_at trigger --------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- Helper: slug format check (lowercase-words-with-dashes)
create or replace function public.is_valid_slug(s text)
returns boolean
language sql
immutable
set search_path = ''
as $$ select s ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(s) between 2 and 120 $$;

-- =====================================================================
-- Admins
-- =====================================================================
create table public.admin_profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  full_name   text not null check (length(full_name) between 1 and 120),
  role        public.admin_role not null default 'editor',
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- =====================================================================
-- Media library (referenced by many tables; deletion is blocked while in use)
-- =====================================================================
create table public.media_assets (
  id           uuid primary key default gen_random_uuid(),
  bucket       text not null default 'media' check (bucket in ('media')),
  path         text not null unique check (length(path) between 1 and 400),
  alt_text     text not null default '' check (length(alt_text) <= 300),
  mime_type    text not null check (mime_type in ('image/jpeg', 'image/png', 'image/webp', 'image/svg+xml', 'image/gif')),
  size_bytes   integer not null check (size_bytes > 0 and size_bytes <= 5242880),
  width        integer check (width > 0),
  height       integer check (height > 0),
  uploaded_by  uuid references public.admin_profiles (id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- =====================================================================
-- Site-wide settings (exactly one row, id = 1)
-- =====================================================================
create table public.site_settings (
  id                     smallint primary key default 1 check (id = 1),
  brand                  text not null default 'Dirghayu Astro' check (length(brand) between 1 and 80),
  tagline                text not null default '' check (length(tagline) <= 160),
  description            text not null default '' check (length(description) <= 400),
  whatsapp               text not null default '' check (whatsapp ~ '^[0-9]{0,15}$'),
  whatsapp_display       text not null default '' check (length(whatsapp_display) <= 40),
  email                  text not null default '' check (email = '' or email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  location               text not null default '' check (length(location) <= 160),
  hours                  text not null default '' check (length(hours) <= 160),
  social                 jsonb not null default '[]'::jsonb check (jsonb_typeof(social) = 'array'),
  copyright_from         smallint check (copyright_from between 2000 and 2100),
  default_og_image_id    uuid references public.media_assets (id) on delete restrict,
  needs_review           text[] not null default '{}',   -- field names still holding placeholder values
  updated_at             timestamptz not null default now()
);

-- =====================================================================
-- Homepage sections (one row per section; content shape depends on key)
-- =====================================================================
create table public.homepage_sections (
  key         text primary key check (key in (
                'hero', 'learning_path', 'featured_courses', 'teacher', 'outcomes',
                'latest_content', 'consultations', 'reviews', 'faq', 'cta')),
  eyebrow     text not null default '' check (length(eyebrow) <= 80),
  title       text not null default '' check (length(title) <= 200),
  subtitle    text not null default '' check (length(subtitle) <= 600),
  content     jsonb not null default '{}'::jsonb check (jsonb_typeof(content) = 'object'),
  image_id    uuid references public.media_assets (id) on delete restrict,
  is_visible  boolean not null default true,
  sort_order  integer not null default 0,
  updated_at  timestamptz not null default now()
);

-- =====================================================================
-- About page (exactly one row, id = 1)
-- =====================================================================
create table public.about_content (
  id              smallint primary key default 1 check (id = 1),
  teacher_name    text not null check (length(teacher_name) between 1 and 120),
  role            text not null default '' check (length(role) <= 160),
  short_intro     text not null default '' check (length(short_intro) <= 800),
  biography       text[] not null default '{}',
  qualifications  jsonb not null default '[]'::jsonb check (jsonb_typeof(qualifications) = 'array'),  -- [{title, detail, year}]
  approach        text[] not null default '{}',
  philosophy      jsonb not null default '[]'::jsonb check (jsonb_typeof(philosophy) = 'array'),      -- [{title, text}]
  expectations    text[] not null default '{}',
  portrait_id     uuid references public.media_assets (id) on delete restrict,
  portrait_url    text not null default 'assets/img/teacher.jpg',  -- fallback to the bundled optimised portrait
  updated_at      timestamptz not null default now()
);

-- =====================================================================
-- Courses
-- =====================================================================
create table public.courses (
  id                      uuid primary key default gen_random_uuid(),
  slug                    text not null unique check (public.is_valid_slug(slug)),
  title                   text not null check (length(title) between 2 and 160),
  level                   text not null default '' check (length(level) <= 60),
  step                    integer not null default 1 check (step between 1 and 99),
  summary                 text not null default '' check (length(summary) <= 400),
  for_who                 text not null default '' check (length(for_who) <= 400),
  overview                text not null default '' check (length(overview) <= 4000),
  key_topics              text[] not null default '{}',
  format                  text not null default '' check (length(format) <= 160),
  language                text not null default '' check (length(language) <= 80),
  duration                text not null default '' check (length(duration) <= 80),
  access_validity         text not null default '' check (length(access_validity) <= 160),
  support                 text not null default '' check (length(support) <= 300),
  fee_display             text not null default '' check (length(fee_display) <= 120),
  fee_amount              numeric(12, 2) check (fee_amount >= 0),
  currency                text not null default 'NPR' check (currency ~ '^[A-Z]{3}$'),
  payment_instructions    text not null default '' check (length(payment_instructions) <= 2000),
  enrolment_instructions  text not null default '' check (length(enrolment_instructions) <= 2000),
  image_id                uuid references public.media_assets (id) on delete restrict,
  is_featured             boolean not null default false,
  status                  public.publish_status not null default 'draft',
  sort_order              integer not null default 0,
  seo_title               text not null default '' check (length(seo_title) <= 70),
  seo_description         text not null default '' check (length(seo_description) <= 170),
  needs_review            text[] not null default '{}',
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now()
);

create table public.course_modules (
  id          uuid primary key default gen_random_uuid(),
  course_id   uuid not null references public.courses (id) on delete cascade,
  title       text not null check (length(title) between 1 and 200),
  topics      text[] not null default '{}',
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- =====================================================================
-- Consultation services
-- =====================================================================
create table public.consultation_services (
  id                    uuid primary key default gen_random_uuid(),
  slug                  text not null unique check (public.is_valid_slug(slug)),
  title                 text not null check (length(title) between 2 and 160),
  icon                  text not null default 'sun' check (icon in ('sun', 'moon', 'rings', 'star', 'lotus')),
  summary               text not null default '' check (length(summary) <= 600),
  covers                text[] not null default '{}',
  required_info         text[] not null default '{}',
  requires_partner      boolean not null default false,
  format                text not null default '' check (length(format) <= 200),
  duration              text not null default '' check (length(duration) <= 80),
  price_display         text not null default '' check (length(price_display) <= 120),
  price_amount          numeric(12, 2) check (price_amount >= 0),
  currency              text not null default 'NPR' check (currency ~ '^[A-Z]{3}$'),
  booking_instructions  text not null default '' check (length(booking_instructions) <= 2000),
  status                public.publish_status not null default 'draft',
  sort_order            integer not null default 0,
  needs_review          text[] not null default '{}',
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);

-- =====================================================================
-- Blog
-- =====================================================================
create table public.blog_categories (
  id          uuid primary key default gen_random_uuid(),
  name        text not null unique check (length(name) between 1 and 60),
  slug        text not null unique check (public.is_valid_slug(slug)),
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table public.blog_tags (
  id          uuid primary key default gen_random_uuid(),
  name        text not null unique check (length(name) between 1 and 60),
  slug        text not null unique check (public.is_valid_slug(slug)),
  created_at  timestamptz not null default now()
);

create table public.blog_posts (
  id                 uuid primary key default gen_random_uuid(),
  slug               text not null unique check (public.is_valid_slug(slug)),
  title              text not null check (length(title) between 2 and 200),
  excerpt            text not null default '' check (length(excerpt) <= 400),
  content_html       text not null default '' check (length(content_html) <= 200000),
  category_id        uuid references public.blog_categories (id) on delete set null,
  featured_image_id  uuid references public.media_assets (id) on delete restrict,
  status             public.post_status not null default 'draft',
  published_at       timestamptz,
  is_featured        boolean not null default false,
  seo_title          text not null default '' check (length(seo_title) <= 70),
  seo_description    text not null default '' check (length(seo_description) <= 170),
  author_id          uuid references public.admin_profiles (id) on delete set null,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  -- a published or scheduled post must have a publication time
  constraint blog_posts_publish_time check (status in ('draft', 'archived') or published_at is not null)
);

create table public.blog_post_tags (
  post_id  uuid not null references public.blog_posts (id) on delete cascade,
  tag_id   uuid not null references public.blog_tags (id) on delete cascade,
  primary key (post_id, tag_id)
);

-- =====================================================================
-- FAQs
-- =====================================================================
create table public.faqs (
  id            uuid primary key default gen_random_uuid(),
  question      text not null check (length(question) between 3 and 400),
  answer        text not null check (length(answer) between 1 and 4000),
  category      text not null default '' check (length(category) <= 60),
  sort_order    integer not null default 0,
  is_published  boolean not null default true,
  show_on_home  boolean not null default false,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- =====================================================================
-- Reviews (always created as 'pending'; only approved ones are public)
-- =====================================================================
create table public.reviews (
  id             uuid primary key default gen_random_uuid(),
  customer_name  text not null check (length(btrim(customer_name)) between 2 and 80),
  email          text check (email is null or email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  photo_path     text check (photo_path is null or length(photo_path) <= 400),  -- private bucket until approved
  public_photo_url text check (public_photo_url is null or length(public_photo_url) <= 600),
  course_id      uuid references public.courses (id) on delete set null,
  service_id     uuid references public.consultation_services (id) on delete set null,
  subject_label  text not null check (length(subject_label) between 1 and 160),  -- name snapshot, survives deletes
  rating         smallint not null check (rating between 1 and 5),
  body           text not null check (length(btrim(body)) between 20 and 2000),
  consent        boolean not null check (consent = true),
  status         public.review_status not null default 'pending',
  is_featured    boolean not null default false,
  moderated_by   uuid references public.admin_profiles (id) on delete set null,
  moderated_at   timestamptz,
  ip_hash        text check (ip_hash is null or length(ip_hash) = 64),
  user_agent     text check (user_agent is null or length(user_agent) <= 400),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  search         tsvector generated always as (
                   to_tsvector('simple', coalesce(customer_name, '') || ' ' || coalesce(subject_label, '') || ' ' || coalesce(body, ''))
                 ) stored,
  -- only approved reviews can be featured
  constraint reviews_featured_only_if_approved check (not is_featured or status = 'approved')
);

-- =====================================================================
-- Enquiries (contact, enrolment, consultation, compatibility)
-- =====================================================================
create table public.enquiries (
  id                   uuid primary key default gen_random_uuid(),
  type                 public.enquiry_type not null,
  status               public.enquiry_status not null default 'new',
  name                 text not null check (length(btrim(name)) between 2 and 120),
  phone                text check (phone is null or phone ~ '^[0-9+()\-\s]{6,25}$'),
  email                text check (email is null or email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  course_id            uuid references public.courses (id) on delete set null,
  service_id           uuid references public.consultation_services (id) on delete set null,
  subject_label        text not null default '' check (length(subject_label) <= 160),
  topic                text not null default '' check (length(topic) <= 160),
  message              text not null default '' check (length(message) <= 4000),
  birth_date           date check (birth_date >= date '1900-01-01'),
  birth_time           time,
  birth_place          text check (birth_place is null or length(birth_place) <= 200),
  partner_name         text check (partner_name is null or length(partner_name) <= 120),
  partner_birth_date   date check (partner_birth_date >= date '1900-01-01'),
  partner_birth_time   time,
  partner_birth_place  text check (partner_birth_place is null or length(partner_birth_place) <= 200),
  source_page          text not null default '' check (length(source_page) <= 200),
  ip_hash              text check (ip_hash is null or length(ip_hash) = 64),
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  search               tsvector generated always as (
                         to_tsvector('simple', coalesce(name, '') || ' ' || coalesce(email, '') || ' ' || coalesce(phone, '') || ' ' ||
                                               coalesce(subject_label, '') || ' ' || coalesce(topic, '') || ' ' || coalesce(message, ''))
                       ) stored,
  -- at least one way to reply
  constraint enquiries_contact_method check (phone is not null or email is not null),
  -- type-specific requirements
  constraint enquiries_enrolment_needs_course check (type <> 'course_enrolment' or course_id is not null or subject_label <> ''),
  constraint enquiries_consult_needs_birth check (
    type not in ('consultation', 'compatibility') or (birth_date is not null and birth_place is not null)),
  constraint enquiries_compat_needs_partner check (
    type <> 'compatibility' or (partner_name is not null and partner_birth_date is not null and partner_birth_place is not null))
);

create table public.enquiry_notes (
  id          uuid primary key default gen_random_uuid(),
  enquiry_id  uuid not null references public.enquiries (id) on delete cascade,
  author_id   uuid references public.admin_profiles (id) on delete set null,
  note        text not null check (length(btrim(note)) between 1 and 4000),
  created_at  timestamptz not null default now()
);

-- =====================================================================
-- Rate limiting (used only by server functions via service role)
-- =====================================================================
create table public.rate_limits (
  ip_hash       text not null,
  action        text not null,
  window_start  timestamptz not null,
  count         integer not null default 1,
  primary key (ip_hash, action, window_start)
);

-- =====================================================================
-- Indexes
-- =====================================================================
create index courses_status_order_idx      on public.courses (status, sort_order);
create index course_modules_course_idx     on public.course_modules (course_id, sort_order);
create index services_status_order_idx     on public.consultation_services (status, sort_order);
create index blog_posts_status_pub_idx     on public.blog_posts (status, published_at desc);
create index blog_posts_category_idx       on public.blog_posts (category_id);
create index blog_post_tags_tag_idx        on public.blog_post_tags (tag_id);
create index faqs_published_order_idx      on public.faqs (is_published, sort_order);
create index reviews_status_created_idx    on public.reviews (status, created_at desc);
create index reviews_course_idx            on public.reviews (course_id);
create index reviews_service_idx           on public.reviews (service_id);
create index reviews_rating_idx            on public.reviews (rating);
create index reviews_search_idx            on public.reviews using gin (search);
create index enquiries_status_created_idx  on public.enquiries (status, created_at desc);
create index enquiries_type_idx            on public.enquiries (type);
create index enquiries_search_idx          on public.enquiries using gin (search);
create index enquiry_notes_enquiry_idx     on public.enquiry_notes (enquiry_id, created_at);
create index rate_limits_window_idx        on public.rate_limits (window_start);
-- foreign keys to media (fast "is this image in use?" checks)
create index courses_image_idx             on public.courses (image_id);
create index blog_posts_image_idx          on public.blog_posts (featured_image_id);
create index homepage_sections_image_idx   on public.homepage_sections (image_id);

-- =====================================================================
-- updated_at triggers
-- =====================================================================
do $$
declare t text;
begin
  foreach t in array array[
    'admin_profiles', 'media_assets', 'site_settings', 'homepage_sections', 'about_content',
    'courses', 'course_modules', 'consultation_services', 'blog_categories', 'blog_posts',
    'faqs', 'reviews', 'enquiries'
  ] loop
    execute format(
      'create trigger %I before update on public.%I for each row execute function public.set_updated_at()',
      t || '_set_updated_at', t);
  end loop;
end $$;

-- =====================================================================
-- Review moderation bookkeeping: stamp moderator + time when status changes,
-- and un-feature a review if it stops being approved.
-- =====================================================================
create or replace function public.reviews_on_moderate()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status is distinct from old.status then
    new.moderated_at := now();
    new.moderated_by := (select auth.uid());
    if new.status <> 'approved' then
      new.is_featured := false;
    end if;
  end if;
  return new;
end;
$$;

create trigger reviews_on_moderate
before update of status on public.reviews
for each row execute function public.reviews_on_moderate();
