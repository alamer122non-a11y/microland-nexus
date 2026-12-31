-- ============================================================================
-- MICRO LAND NEXUS — Complete Production Supabase PostgreSQL Schema
-- ============================================================================
-- Execute this entire file inside: Supabase Dashboard -> SQL Editor -> New Query
-- Features:
--   * Normalized relational schema with PKs, FKs, CHECK constraints & Indexes
--   * Automatic updated_at triggers across mutable tables
--   * Strict Row Level Security (RLS) separating Public Visitors vs. Active Staff
--   * Role-Based Access Control (5 Institutional Roles + Legacy Super/Content Aliases)
--   * Protected Meeting Credentials Table (online_course_rooms) + SECURITY DEFINER RPC
--   * Anti-escalation guarantees: visitors/users CANNOT self-promote to admin
--   * Supabase Storage Bucket (microland-media) + MIME & RBAC Storage Policies
--   * Full idempotent bilingual initial data seeding (ON CONFLICT DO NOTHING)
-- ============================================================================

-- Extensions
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. UTILITY TRIGGERS
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- ----------------------------------------------------------------------------
-- 2. RBAC & ADMINISTRATION TABLES
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.admin_roles (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  description TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Inactive')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS public.admin_permissions (
  id TEXT PRIMARY KEY,
  role_id TEXT NOT NULL REFERENCES public.admin_roles(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  description TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Active',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ,
  UNIQUE (role_id, code)
);

CREATE TABLE IF NOT EXISTS public.admin_users (
  id TEXT PRIMARY KEY,
  auth_uid UUID UNIQUE REFERENCES auth.users(id) ON DELETE SET NULL,
  email TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  role_id TEXT NOT NULL REFERENCES public.admin_roles(id) ON DELETE RESTRICT,
  auth_source TEXT NOT NULL DEFAULT 'local' CHECK (auth_source IN ('local', 'google')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  status TEXT NOT NULL DEFAULT 'Active',
  last_login_at TIMESTAMPTZ,
  created_by TEXT DEFAULT 'system',
  updated_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_admin_users_auth_uid ON public.admin_users(auth_uid);
CREATE INDEX IF NOT EXISTS idx_admin_users_lower_email ON public.admin_users(LOWER(email));
CREATE INDEX IF NOT EXISTS idx_admin_users_role_id ON public.admin_users(role_id);

-- ----------------------------------------------------------------------------
-- 3. CMS CONFIGURATION BLOBS & TAXONOMIES
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.cms_blobs (
  key TEXT PRIMARY KEY CHECK (key IN ('site_settings', 'domains', 'projects', 'partners', 'group_entities', 'audio_courses')),
  value_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.cms_blobs DROP CONSTRAINT IF EXISTS cms_blobs_key_check;
ALTER TABLE public.cms_blobs ADD CONSTRAINT cms_blobs_key_check CHECK (key IN ('site_settings', 'domains', 'projects', 'partners', 'group_entities', 'audio_courses'));

CREATE TABLE IF NOT EXISTS public.event_categories (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name_en TEXT NOT NULL,
  name_ar TEXT NOT NULL,
  display_order INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'Active',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);

-- ----------------------------------------------------------------------------
-- 4. CORE INSTITUTIONAL CONTENT TABLES
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.events (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  section TEXT NOT NULL DEFAULT 'micro_land_conferences'
    CHECK (section IN ('micro_land_group', 'sudan_esports', 'micro_land_conferences')),
  title_en TEXT NOT NULL,
  title_ar TEXT NOT NULL,
  description_en TEXT NOT NULL DEFAULT '',
  description_ar TEXT NOT NULL DEFAULT '',
  event_type TEXT NOT NULL DEFAULT 'Conference',
  category_id TEXT REFERENCES public.event_categories(id) ON DELETE SET NULL,
  category_slug TEXT DEFAULT 'conferences',
  is_conference BOOLEAN NOT NULL DEFAULT FALSE,
  cover_image TEXT DEFAULT '',
  video_url TEXT DEFAULT '',
  livestream_url TEXT DEFAULT '',
  event_date TEXT NOT NULL,
  display_date_en TEXT DEFAULT '',
  display_date_ar TEXT DEFAULT '',
  start_time TEXT NOT NULL DEFAULT '09:00',
  end_time TEXT NOT NULL DEFAULT '17:00',
  location_en TEXT NOT NULL DEFAULT '',
  location_ar TEXT NOT NULL DEFAULT '',
  map_url TEXT DEFAULT '',
  organizer_en TEXT NOT NULL DEFAULT 'MicroLand Group',
  organizer_ar TEXT NOT NULL DEFAULT 'مجموعة مايكرولاند',
  agenda JSONB NOT NULL DEFAULT '[]'::jsonb,
  papers JSONB NOT NULL DEFAULT '[]'::jsonb,
  attachments JSONB NOT NULL DEFAULT '[]'::jsonb,
  gallery JSONB NOT NULL DEFAULT '[]'::jsonb,
  outcomes_en TEXT DEFAULT '',
  outcomes_ar TEXT DEFAULT '',
  recommendations_en TEXT DEFAULT '',
  recommendations_ar TEXT DEFAULT '',
  capacity INTEGER NOT NULL DEFAULT 200 CHECK (capacity >= 0),
  registered_count INTEGER NOT NULL DEFAULT 0 CHECK (registered_count >= 0),
  status TEXT NOT NULL DEFAULT 'Upcoming'
    CHECK (status IN ('Upcoming', 'Ongoing', 'Completed', 'Postponed', 'Cancelled', 'Draft')),
  scheduled_at TIMESTAMPTZ,
  is_hidden BOOLEAN NOT NULL DEFAULT FALSE,
  created_by TEXT DEFAULT 'system',
  updated_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_events_section_status ON public.events(section, status, is_hidden, deleted_at);
CREATE INDEX IF NOT EXISTS idx_events_date ON public.events(event_date DESC);

CREATE TABLE IF NOT EXISTS public.event_speakers (
  id TEXT PRIMARY KEY,
  event_id TEXT NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  name_en TEXT NOT NULL,
  name_ar TEXT NOT NULL,
  role_en TEXT NOT NULL,
  role_ar TEXT NOT NULL,
  organization_en TEXT DEFAULT '',
  organization_ar TEXT DEFAULT '',
  bio_en TEXT DEFAULT '',
  bio_ar TEXT DEFAULT '',
  topic_en TEXT DEFAULT '',
  topic_ar TEXT DEFAULT '',
  photo_url TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_event_speakers_event_id ON public.event_speakers(event_id);

CREATE TABLE IF NOT EXISTS public.event_sponsors (
  id TEXT PRIMARY KEY,
  event_id TEXT NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  name_en TEXT NOT NULL,
  name_ar TEXT NOT NULL,
  tier_en TEXT DEFAULT '',
  tier_ar TEXT DEFAULT '',
  website_url TEXT DEFAULT '',
  logo_url TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_event_sponsors_event_id ON public.event_sponsors(event_id);

CREATE TABLE IF NOT EXISTS public.media_albums (
  id TEXT PRIMARY KEY,
  title_en TEXT NOT NULL,
  title_ar TEXT NOT NULL,
  description_en TEXT DEFAULT '',
  description_ar TEXT DEFAULT '',
  category TEXT NOT NULL DEFAULT 'Conferences',
  cover_image TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS public.media_library (
  id TEXT PRIMARY KEY,
  album_id TEXT REFERENCES public.media_albums(id) ON DELETE SET NULL,
  event_id TEXT REFERENCES public.events(id) ON DELETE SET NULL,
  section TEXT NOT NULL DEFAULT 'micro_land_group'
    CHECK (section IN ('micro_land_group', 'sudan_esports', 'micro_land_conferences')),
  title_en TEXT NOT NULL,
  title_ar TEXT NOT NULL,
  caption_en TEXT DEFAULT '',
  caption_ar TEXT DEFAULT '',
  media_type TEXT NOT NULL CHECK (media_type IN ('image', 'video', 'pdf')),
  category TEXT NOT NULL DEFAULT 'Conferences',
  url TEXT NOT NULL,
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  created_by TEXT DEFAULT 'system',
  updated_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_media_library_section ON public.media_library(section, media_type, deleted_at);

CREATE TABLE IF NOT EXISTS public.event_media (
  id TEXT PRIMARY KEY,
  event_id TEXT NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  media_id TEXT NOT NULL REFERENCES public.media_library(id) ON DELETE CASCADE,
  media_role TEXT NOT NULL DEFAULT 'gallery',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ,
  UNIQUE (event_id, media_id)
);

CREATE TABLE IF NOT EXISTS public.news (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  section TEXT NOT NULL DEFAULT 'micro_land_group'
    CHECK (section IN ('micro_land_group', 'sudan_esports', 'micro_land_conferences')),
  title_en TEXT NOT NULL,
  title_ar TEXT NOT NULL,
  subtitle_en TEXT DEFAULT '',
  subtitle_ar TEXT DEFAULT '',
  content_en TEXT NOT NULL DEFAULT '',
  content_ar TEXT NOT NULL DEFAULT '',
  content_type TEXT NOT NULL DEFAULT 'Group News',
  category_en TEXT DEFAULT 'Corporate',
  category_ar TEXT DEFAULT 'المجموعة',
  cover_image TEXT DEFAULT '',
  gallery JSONB NOT NULL DEFAULT '[]'::jsonb,
  video_url TEXT DEFAULT '',
  author_id TEXT REFERENCES public.admin_users(id) ON DELETE SET NULL,
  author_name TEXT NOT NULL DEFAULT 'MicroLand Editorial',
  tags JSONB NOT NULL DEFAULT '[]'::jsonb,
  seo_title TEXT DEFAULT '',
  seo_description TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Published'
    CHECK (status IN ('Draft', 'Pending Review', 'Published', 'Scheduled', 'Archived')),
  published_at TEXT DEFAULT '',
  scheduled_at TIMESTAMPTZ,
  is_hidden BOOLEAN NOT NULL DEFAULT FALSE,
  created_by TEXT DEFAULT 'system',
  updated_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_news_section_status ON public.news(section, status, is_hidden, deleted_at);
CREATE INDEX IF NOT EXISTS idx_news_published_at ON public.news(published_at DESC);

CREATE TABLE IF NOT EXISTS public.leadership_profiles (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  full_name_en TEXT NOT NULL,
  full_name_ar TEXT NOT NULL,
  overview_en TEXT NOT NULL,
  overview_ar TEXT NOT NULL,
  founded_year TEXT NOT NULL DEFAULT '2018',
  headline_stat_en TEXT NOT NULL DEFAULT '',
  headline_stat_ar TEXT NOT NULL DEFAULT '',
  profile_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  photo_url TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Published',
  created_by TEXT DEFAULT 'system',
  updated_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS public.achievements (
  id TEXT PRIMARY KEY,
  section TEXT NOT NULL DEFAULT 'micro_land_group'
    CHECK (section IN ('micro_land_group', 'sudan_esports', 'micro_land_conferences')),
  title_en TEXT NOT NULL,
  title_ar TEXT NOT NULL,
  year_label TEXT NOT NULL,
  category_en TEXT NOT NULL,
  category_ar TEXT NOT NULL,
  metric_value TEXT DEFAULT '',
  description_en TEXT NOT NULL,
  description_ar TEXT NOT NULL,
  source_note_en TEXT DEFAULT '',
  source_note_ar TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Published' CHECK (status IN ('Published', 'Draft')),
  created_by TEXT DEFAULT 'system',
  updated_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS public.team_members (
  id TEXT PRIMARY KEY,
  name_en TEXT NOT NULL,
  name_ar TEXT NOT NULL,
  role_en TEXT NOT NULL,
  role_ar TEXT NOT NULL,
  department_en TEXT NOT NULL,
  department_ar TEXT NOT NULL,
  bio_en TEXT DEFAULT '',
  bio_ar TEXT DEFAULT '',
  photo_url TEXT DEFAULT '',
  display_order INTEGER NOT NULL DEFAULT 1,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by TEXT DEFAULT 'system',
  updated_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS public.press_coverage (
  id TEXT PRIMARY KEY,
  event_id TEXT REFERENCES public.events(id) ON DELETE SET NULL,
  section TEXT NOT NULL DEFAULT 'micro_land_group'
    CHECK (section IN ('micro_land_group', 'sudan_esports', 'micro_land_conferences')),
  title_en TEXT NOT NULL,
  title_ar TEXT NOT NULL,
  outlet_en TEXT NOT NULL,
  outlet_ar TEXT NOT NULL,
  published_date TEXT NOT NULL,
  summary_en TEXT NOT NULL,
  summary_ar TEXT NOT NULL,
  article_url TEXT DEFAULT '',
  image_url TEXT DEFAULT '',
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  created_by TEXT DEFAULT 'system',
  updated_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS public.esports_profile (
  id TEXT PRIMARY KEY,
  federation_name_en TEXT NOT NULL,
  federation_name_ar TEXT NOT NULL,
  overview_en TEXT NOT NULL,
  overview_ar TEXT NOT NULL,
  vision_en TEXT DEFAULT '',
  vision_ar TEXT DEFAULT '',
  mission_en TEXT DEFAULT '',
  mission_ar TEXT DEFAULT '',
  president_name_en TEXT DEFAULT '',
  president_name_ar TEXT DEFAULT '',
  president_title_en TEXT DEFAULT '',
  president_title_ar TEXT DEFAULT '',
  president_bio_en TEXT DEFAULT '',
  president_bio_ar TEXT DEFAULT '',
  president_photo TEXT DEFAULT '',
  status_note_en TEXT DEFAULT '',
  status_note_ar TEXT DEFAULT '',
  updated_by TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.esports_entities (
  id TEXT PRIMARY KEY,
  entity_type TEXT NOT NULL
    CHECK (entity_type IN ('board_member', 'tournament', 'competition', 'team', 'participation')),
  title_en TEXT NOT NULL,
  title_ar TEXT NOT NULL,
  subtitle_en TEXT DEFAULT '',
  subtitle_ar TEXT DEFAULT '',
  period TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Active',
  details_en TEXT DEFAULT '',
  details_ar TEXT DEFAULT '',
  image_url TEXT DEFAULT '',
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  display_order INTEGER NOT NULL DEFAULT 1,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  created_by TEXT DEFAULT 'system',
  updated_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);

-- ----------------------------------------------------------------------------
-- 5. ONLINE COURSES (GOOGLE MEET / ZOOM) WITH ISOLATED MEETING CREDENTIALS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.online_courses (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL,
  platform TEXT NOT NULL CHECK (platform IN ('Google Meet', 'Zoom')),
  title_en TEXT NOT NULL,
  title_ar TEXT NOT NULL,
  category_en TEXT DEFAULT '',
  category_ar TEXT DEFAULT '',
  instructor_en TEXT NOT NULL,
  instructor_ar TEXT NOT NULL,
  entity_en TEXT DEFAULT '',
  entity_ar TEXT DEFAULT '',
  session_date TEXT NOT NULL,
  time_label TEXT NOT NULL,
  duration_hours NUMERIC(5,2) NOT NULL DEFAULT 2,
  summary_en TEXT NOT NULL,
  summary_ar TEXT NOT NULL,
  topics_en JSONB NOT NULL DEFAULT '[]'::jsonb,
  topics_ar JSONB NOT NULL DEFAULT '[]'::jsonb,
  has_meeting_link BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'Upcoming'
    CHECK (status IN ('Live Now', 'Upcoming', 'Recording Available', 'Completed')),
  is_hidden BOOLEAN NOT NULL DEFAULT FALSE,
  created_by TEXT DEFAULT 'system',
  updated_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);

-- Strictly protected table holding live room links & passcodes (Admins + RPC ONLY)
CREATE TABLE IF NOT EXISTS public.online_course_rooms (
  course_id TEXT PRIMARY KEY REFERENCES public.online_courses(id) ON DELETE CASCADE,
  meeting_url TEXT NOT NULL DEFAULT '',
  meeting_passcode TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 6. VISITOR SUBMISSIONS, REGISTRATIONS & AUDIT LOGS (PII PROTECTED)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.event_registrations (
  id TEXT PRIMARY KEY,
  event_id TEXT NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  event_title TEXT NOT NULL,
  section TEXT NOT NULL DEFAULT 'micro_land_conferences'
    CHECK (section IN ('micro_land_group', 'sudan_esports', 'micro_land_conferences')),
  registration_code TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  organization TEXT DEFAULT '',
  notes TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Confirmed' CHECK (status IN ('Confirmed', 'Pending', 'Cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_event_registrations_event ON public.event_registrations(event_id, created_at DESC);

-- Protected conference links per event. Only active link is returned to the
-- registrant by register_for_event() / get_event_conference_access().
CREATE TABLE IF NOT EXISTS public.event_conference_links (
  id TEXT PRIMARY KEY,
  event_id TEXT NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  label TEXT NOT NULL DEFAULT '',
  url TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT FALSE,
  revoked_at TIMESTAMPTZ,
  created_by TEXT DEFAULT 'system',
  updated_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_event_conf_links_event ON public.event_conference_links(event_id, created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS uq_event_conf_links_one_active ON public.event_conference_links(event_id) WHERE is_active = TRUE AND revoked_at IS NULL;

CREATE TABLE IF NOT EXISTS public.contact_messages (
  id TEXT PRIMARY KEY,
  tracking_code TEXT NOT NULL UNIQUE,
  section TEXT NOT NULL DEFAULT 'micro_land_group'
    CHECK (section IN ('micro_land_group', 'sudan_esports', 'micro_land_conferences')),
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT DEFAULT '',
  organization TEXT DEFAULT '',
  message_type TEXT NOT NULL,
  subject TEXT NOT NULL,
  details TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'New' CHECK (status IN ('New', 'In Progress', 'Replied', 'Closed')),
  admin_reply TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_contact_messages_status ON public.contact_messages(status, created_at DESC);

CREATE TABLE IF NOT EXISTS public.subscribers (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  locale TEXT NOT NULL DEFAULT 'ar' CHECK (locale IN ('en', 'ar')),
  status TEXT NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Unsubscribed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.audio_course_registrations (
  id TEXT PRIMARY KEY,
  registration_code TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  organization TEXT DEFAULT '',
  city TEXT DEFAULT '',
  course_id TEXT,
  course_interest TEXT NOT NULL,
  notes TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Reviewed', 'Archived')),
  approval_status TEXT NOT NULL DEFAULT 'Pending' CHECK (approval_status IN ('Pending', 'Approved', 'Rejected')),
  approved_at TIMESTAMPTZ,
  approved_by TEXT,
  password_set_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_audio_regs_created ON public.audio_course_registrations(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audio_regs_course ON public.audio_course_registrations(course_id);
CREATE INDEX IF NOT EXISTS idx_audio_regs_approval ON public.audio_course_registrations(approval_status);

CREATE TABLE IF NOT EXISTS public.audio_registrant_credentials (
  registration_id TEXT PRIMARY KEY REFERENCES public.audio_course_registrations(id) ON DELETE CASCADE,
  password_hash TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.audio_registrant_sessions (
  token_hash TEXT PRIMARY KEY,
  registration_id TEXT NOT NULL REFERENCES public.audio_course_registrations(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_audio_reg_sessions_reg ON public.audio_registrant_sessions(registration_id);
CREATE INDEX IF NOT EXISTS idx_audio_reg_sessions_expires ON public.audio_registrant_sessions(expires_at);

CREATE TABLE IF NOT EXISTS public.online_course_registrations (
  id TEXT PRIMARY KEY,
  registration_code TEXT NOT NULL UNIQUE,
  course_id TEXT NOT NULL REFERENCES public.online_courses(id) ON DELETE CASCADE,
  course_title TEXT NOT NULL,
  platform TEXT NOT NULL CHECK (platform IN ('Google Meet', 'Zoom')),
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  organization TEXT DEFAULT '',
  city TEXT DEFAULT '',
  notes TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Confirmed' CHECK (status IN ('Confirmed', 'Pending', 'Cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_online_regs_course ON public.online_course_registrations(course_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.admin_activity_logs (
  id TEXT PRIMARY KEY,
  actor_id TEXT REFERENCES public.admin_users(id) ON DELETE SET NULL,
  actor_email TEXT NOT NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  summary TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_admin_logs_created ON public.admin_activity_logs(created_at DESC);

-- ----------------------------------------------------------------------------
-- 7. ATTACH UPDATED_AT TRIGGERS
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'admin_roles', 'admin_permissions', 'admin_users', 'cms_blobs', 'event_categories',
    'events', 'event_speakers', 'event_sponsors', 'media_albums', 'media_library',
    'event_media', 'news', 'leadership_profiles', 'achievements', 'team_members',
    'press_coverage', 'esports_profile', 'esports_entities', 'online_courses',
    'online_course_rooms', 'event_registrations', 'event_conference_links', 'contact_messages', 'subscribers',
    'audio_course_registrations', 'online_course_registrations'
  ]
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%I_updated_at ON public.%I;', t, t);
    EXECUTE format('CREATE TRIGGER trg_%I_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();', t, t);
  END LOOP;
END;
$$;

-- ----------------------------------------------------------------------------
-- 8. POSTGRES SECURITY HELPERS & RPCs (ANTI-ESCALATION + ENROLLMENT)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.current_admin_role()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT r.name
  FROM public.admin_users u
  JOIN public.admin_roles r ON r.id = u.role_id
  WHERE u.auth_uid = auth.uid()
    AND u.is_active = TRUE
    AND u.deleted_at IS NULL
    AND r.status = 'Active'
    AND r.deleted_at IS NULL
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_active_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.admin_users u
    JOIN public.admin_roles r ON r.id = u.role_id
    WHERE u.auth_uid = auth.uid()
      AND u.is_active = TRUE
      AND u.deleted_at IS NULL
      AND r.status = 'Active'
      AND r.deleted_at IS NULL
  );
$$;

CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(public.current_admin_role() IN ('Platform Super Admin', 'Super Admin'), FALSE);
$$;

CREATE OR REPLACE FUNCTION public.can_manage_section(p_section TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT CASE public.current_admin_role()
    WHEN 'Platform Super Admin' THEN TRUE
    WHEN 'Super Admin' THEN TRUE
    WHEN 'Administrator' THEN TRUE
    WHEN 'Content Manager' THEN TRUE
    WHEN 'Micro Land Group Manager' THEN COALESCE(p_section, 'micro_land_group') = 'micro_land_group'
    WHEN 'Sudan Esports Manager' THEN COALESCE(p_section, 'sudan_esports') = 'sudan_esports'
    WHEN 'Conferences & Events Manager' THEN COALESCE(p_section, 'micro_land_conferences') = 'micro_land_conferences'
    WHEN 'Event Manager' THEN COALESCE(p_section, 'micro_land_conferences') = 'micro_land_conferences'
    WHEN 'Events Manager' THEN COALESCE(p_section, 'micro_land_conferences') = 'micro_land_conferences'
    ELSE FALSE
  END;
$$;

-- Resolve the owning track of an event for child-table RLS (speakers, sponsors, media).
CREATE OR REPLACE FUNCTION public.event_section(p_event_id TEXT)
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT section FROM public.events WHERE id = p_event_id LIMIT 1;
$$;

-- Narrow content-role helpers keep Content Editor / Editor / Media Manager
-- limited to the content tables exposed by the admin navigation.
CREATE OR REPLACE FUNCTION public.can_manage_news(p_section TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.can_manage_section(p_section)
    OR public.current_admin_role() IN ('Content Editor', 'Editor');
$$;

CREATE OR REPLACE FUNCTION public.can_manage_media(p_section TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.can_manage_section(p_section)
    OR public.current_admin_role() IN ('Content Editor', 'Editor', 'Media Manager');
$$;

CREATE OR REPLACE FUNCTION public.can_manage_registrations()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    public.current_admin_role() IN (
      'Platform Super Admin',
      'Super Admin',
      'Administrator',
      'Content Manager',
      'Micro Land Group Manager',
      'Sudan Esports Manager',
      'Conferences & Events Manager',
      'Event Manager',
      'Events Manager'
    ),
    FALSE
  );
$$;

CREATE OR REPLACE FUNCTION public.can_manage_online_courses()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.current_admin_role() IN (
    'Platform Super Admin',
    'Super Admin',
    'Administrator',
    'Content Manager',
    'Micro Land Group Manager',
    'Sudan Esports Manager',
    'Conferences & Events Manager',
    'Event Manager',
    'Events Manager'
  );
$$;

CREATE OR REPLACE FUNCTION public.can_manage_messages()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.current_admin_role() IN (
    'Platform Super Admin',
    'Super Admin',
    'Administrator',
    'Content Manager',
    'Micro Land Group Manager'
  );
$$;

-- Securely binds authenticated Supabase Auth user ONLY to a pre-authorized admin_users record
CREATE OR REPLACE FUNCTION public.claim_authorized_staff_session()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_email TEXT;
  v_confirmed TIMESTAMPTZ;
  v_staff RECORD;
BEGIN
  IF v_uid IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT email, email_confirmed_at
  INTO v_email, v_confirmed
  FROM auth.users
  WHERE id = v_uid;

  IF v_email IS NULL THEN
    RETURN NULL;
  END IF;

  -- Bind auth_uid only if an active pre-authorized staff row exists AND email matches verified auth account
  SELECT u.id, u.email, u.display_name, u.is_active, u.auth_uid, r.name AS role_name
  INTO v_staff
  FROM public.admin_users u
  JOIN public.admin_roles r ON r.id = u.role_id
  WHERE u.deleted_at IS NULL
    AND r.deleted_at IS NULL
    AND r.status = 'Active'
    AND (
      u.auth_uid = v_uid
      OR (
        LOWER(u.email) = LOWER(v_email)
        AND v_confirmed IS NOT NULL
      )
    )
  LIMIT 1;

  IF v_staff.id IS NULL OR v_staff.is_active = FALSE THEN
    RETURN NULL;
  END IF;

  UPDATE public.admin_users
  SET auth_uid = v_uid,
      last_login_at = NOW(),
      updated_at = NOW()
  WHERE id = v_staff.id;

  RETURN jsonb_build_object(
    'id', v_staff.id,
    'email', v_staff.email,
    'display_name', v_staff.display_name,
    'role_name', v_staff.role_name,
    'is_active', v_staff.is_active
  );
END;
$$;

REVOKE ALL ON FUNCTION public.claim_authorized_staff_session() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.claim_authorized_staff_session() TO authenticated;

-- Admin-only bootstrap utility runnable EXCLUSIVELY from Supabase SQL Editor (postgres role)
CREATE OR REPLACE FUNCTION public.assign_super_admin_by_email(
  p_email TEXT,
  p_display_name TEXT DEFAULT 'MicroLand Super Admin'
)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_auth_uid UUID;
  v_clean_email TEXT := LOWER(TRIM(p_email));
  v_id TEXT;
BEGIN
  SELECT id INTO v_auth_uid
  FROM auth.users
  WHERE LOWER(email) = v_clean_email
  LIMIT 1;

  IF v_auth_uid IS NULL THEN
    RAISE EXCEPTION 'Create user % in Supabase Dashboard -> Authentication -> Users first.', v_clean_email;
  END IF;

  UPDATE auth.users
  SET email_confirmed_at = COALESCE(email_confirmed_at, NOW())
  WHERE id = v_auth_uid;

  SELECT id INTO v_id FROM public.admin_users WHERE LOWER(email) = v_clean_email LIMIT 1;
  IF v_id IS NULL THEN
    v_id := 'adm-' || SUBSTR(REPLACE(gen_random_uuid()::TEXT, '-', ''), 1, 10);
  END IF;

  INSERT INTO public.admin_users (id, auth_uid, email, display_name, role_id, auth_source, is_active, status, created_by)
  VALUES (v_id, v_auth_uid, v_clean_email, COALESCE(NULLIF(TRIM(p_display_name), ''), 'MicroLand Super Admin'), 'role-platform-super-admin', 'local', TRUE, 'Active', 'sql-bootstrap')
  ON CONFLICT (email) DO UPDATE
  SET auth_uid = EXCLUDED.auth_uid,
      role_id = 'role-platform-super-admin',
      is_active = TRUE,
      deleted_at = NULL,
      updated_at = NOW();

  RETURN 'Assigned Platform Super Admin to ' || v_clean_email;
END;
$$;

-- Strictly lock out anon & authenticated web users from calling assign_super_admin_by_email
REVOKE ALL ON FUNCTION public.assign_super_admin_by_email(TEXT, TEXT) FROM PUBLIC, anon, authenticated;

-- Event Conference Links Helpers and Admin RPCs
CREATE OR REPLACE FUNCTION public.event_conference_link_json(l public.event_conference_links)
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'id', l.id,
    'eventId', l.event_id,
    'label', l.label,
    'url', l.url,
    'isActive', l.is_active,
    'revokedAt', l.revoked_at,
    'createdBy', l.created_by,
    'createdAt', l.created_at,
    'updatedAt', l.updated_at
  );
$$;

CREATE OR REPLACE FUNCTION public.event_active_conference_payload(
  p_event_id TEXT,
  p_fallback_url TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_managed BOOLEAN := FALSE;
  v_url TEXT := '';
  v_label TEXT := '';
BEGIN
  SELECT EXISTS (
    SELECT 1 FROM public.event_conference_links WHERE event_id = p_event_id
  ) INTO v_managed;

  SELECT url, label
  INTO v_url, v_label
  FROM public.event_conference_links
  WHERE event_id = p_event_id
    AND is_active = TRUE
    AND revoked_at IS NULL
  ORDER BY updated_at DESC
  LIMIT 1;

  IF NOT FOUND THEN
    v_url := '';
    v_label := '';
  END IF;

  IF NOT v_managed THEN
    v_url := COALESCE(p_fallback_url, '');
  END IF;

  RETURN jsonb_build_object(
    'conferenceUrl', COALESCE(v_url, ''),
    'conferenceLabel', COALESCE(v_label, ''),
    'conferenceLinkManaged', v_managed
  );
END;
$$;

REVOKE ALL ON FUNCTION public.event_conference_link_json(public.event_conference_links) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.event_active_conference_payload(TEXT, TEXT) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.admin_list_event_conference_links(p_event_id TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_event_id IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.events WHERE id = p_event_id AND deleted_at IS NULL
  ) THEN
    RAISE EXCEPTION 'EVENT_NOT_FOUND';
  END IF;

  IF NOT public.can_manage_section(public.event_section(p_event_id)) THEN
    RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
  END IF;

  RETURN COALESCE((
    SELECT jsonb_agg(public.event_conference_link_json(l) ORDER BY l.is_active DESC, l.created_at DESC)
    FROM public.event_conference_links l
    WHERE l.event_id = p_event_id
  ), '[]'::jsonb);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_create_event_conference_link(
  p_event_id TEXT,
  p_url TEXT,
  p_label TEXT DEFAULT '',
  p_activate BOOLEAN DEFAULT TRUE
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_id TEXT;
  v_url TEXT;
  v_label TEXT;
  v_row public.event_conference_links;
  v_actor TEXT;
BEGIN
  IF p_event_id IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.events WHERE id = p_event_id AND deleted_at IS NULL
  ) THEN
    RAISE EXCEPTION 'EVENT_NOT_FOUND';
  END IF;

  IF NOT public.can_manage_section(public.event_section(p_event_id)) THEN
    RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
  END IF;

  v_url := TRIM(COALESCE(p_url, ''));
  v_label := LEFT(TRIM(COALESCE(p_label, '')), 160);
  IF v_url !~* '^https://[^\s]+$' OR length(v_url) > 1200 THEN
    RAISE EXCEPTION 'INVALID_URL';
  END IF;

  v_id := 'ecl-' || SUBSTR(REPLACE(gen_random_uuid()::text, '-', ''), 1, 12);
  v_actor := COALESCE(auth.uid()::text, 'admin');

  PERFORM pg_advisory_xact_lock(hashtext('event_conf_links:' || p_event_id));

  IF COALESCE(p_activate, TRUE) THEN
    UPDATE public.event_conference_links
    SET is_active = FALSE,
        revoked_at = COALESCE(revoked_at, NOW()),
        updated_by = v_actor
    WHERE event_id = p_event_id
      AND is_active = TRUE;
  END IF;

  INSERT INTO public.event_conference_links (
    id, event_id, label, url, is_active, revoked_at, created_by, updated_by
  )
  VALUES (
    v_id, p_event_id, v_label, v_url, COALESCE(p_activate, TRUE), NULL, v_actor, v_actor
  )
  RETURNING * INTO v_row;

  RETURN public.event_conference_link_json(v_row);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_activate_event_conference_link(p_link_id TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_target public.event_conference_links;
  v_row public.event_conference_links;
  v_actor TEXT;
BEGIN
  SELECT * INTO v_target
  FROM public.event_conference_links
  WHERE id = p_link_id
  LIMIT 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'LINK_NOT_FOUND';
  END IF;

  IF NOT public.can_manage_section(public.event_section(v_target.event_id)) THEN
    RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
  END IF;

  v_actor := COALESCE(auth.uid()::text, 'admin');
  PERFORM pg_advisory_xact_lock(hashtext('event_conf_links:' || v_target.event_id));

  UPDATE public.event_conference_links
  SET is_active = FALSE,
      revoked_at = COALESCE(revoked_at, NOW()),
      updated_by = v_actor
  WHERE event_id = v_target.event_id
    AND is_active = TRUE
    AND id <> p_link_id;

  UPDATE public.event_conference_links
  SET is_active = TRUE,
      revoked_at = NULL,
      updated_by = v_actor
  WHERE id = p_link_id
  RETURNING * INTO v_row;

  RETURN public.event_conference_link_json(v_row);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_revoke_event_conference_link(p_link_id TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_target public.event_conference_links;
  v_row public.event_conference_links;
  v_actor TEXT;
BEGIN
  SELECT * INTO v_target
  FROM public.event_conference_links
  WHERE id = p_link_id
  LIMIT 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'LINK_NOT_FOUND';
  END IF;

  IF NOT public.can_manage_section(public.event_section(v_target.event_id)) THEN
    RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
  END IF;

  v_actor := COALESCE(auth.uid()::text, 'admin');

  UPDATE public.event_conference_links
  SET is_active = FALSE,
      revoked_at = COALESCE(revoked_at, NOW()),
      updated_by = v_actor
  WHERE id = p_link_id
  RETURNING * INTO v_row;

  RETURN public.event_conference_link_json(v_row);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_delete_event_conference_link(p_link_id TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_target public.event_conference_links;
BEGIN
  SELECT * INTO v_target
  FROM public.event_conference_links
  WHERE id = p_link_id
  LIMIT 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'LINK_NOT_FOUND';
  END IF;

  IF NOT public.can_manage_section(public.event_section(v_target.event_id)) THEN
    RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
  END IF;

  DELETE FROM public.event_conference_links WHERE id = p_link_id;
  RETURN jsonb_build_object('ok', TRUE, 'id', p_link_id);
END;
$$;

REVOKE ALL ON FUNCTION public.admin_list_event_conference_links(TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.admin_create_event_conference_link(TEXT, TEXT, TEXT, BOOLEAN) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.admin_activate_event_conference_link(TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.admin_revoke_event_conference_link(TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.admin_delete_event_conference_link(TEXT) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.admin_list_event_conference_links(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_create_event_conference_link(TEXT, TEXT, TEXT, BOOLEAN) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_activate_event_conference_link(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_revoke_event_conference_link(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_delete_event_conference_link(TEXT) TO authenticated;

-- Public Atomic Event Registration RPC
CREATE OR REPLACE FUNCTION public.register_for_event(
  p_id TEXT,
  p_event_id TEXT,
  p_event_title TEXT,
  p_section TEXT,
  p_registration_code TEXT,
  p_full_name TEXT,
  p_email TEXT,
  p_phone TEXT,
  p_organization TEXT DEFAULT '',
  p_notes TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_ev RECORD;
  v_row RECORD;
BEGIN
  IF TRIM(COALESCE(p_full_name, '')) = '' OR TRIM(COALESCE(p_email, '')) !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' THEN
    RAISE EXCEPTION 'Valid full name and email are required.';
  END IF;

  SELECT id, section, is_hidden, deleted_at, livestream_url
  INTO v_ev
  FROM public.events
  WHERE id = p_event_id AND deleted_at IS NULL AND is_hidden = FALSE;

  IF v_ev.id IS NULL THEN
    RAISE EXCEPTION 'Target event is unavailable.';
  END IF;

  INSERT INTO public.event_registrations (
    id, event_id, event_title, section, registration_code,
    full_name, email, phone, organization, notes, status
  )
  VALUES (
    p_id, p_event_id, p_event_title, COALESCE(v_ev.section, p_section, 'micro_land_conferences'),
    p_registration_code, TRIM(p_full_name), LOWER(TRIM(p_email)), TRIM(p_phone),
    COALESCE(TRIM(p_organization), ''), COALESCE(TRIM(p_notes), ''), 'Confirmed'
  )
  RETURNING * INTO v_row;

  UPDATE public.events
  SET registered_count = registered_count + 1
  WHERE id = p_event_id;

  RETURN to_jsonb(v_row) || public.event_active_conference_payload(p_event_id, v_ev.livestream_url);
END;
$$;

REVOKE ALL ON FUNCTION public.register_for_event(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.register_for_event(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) TO anon, authenticated;

-- Restore conference access for an already-registered attendee
CREATE OR REPLACE FUNCTION public.get_event_conference_access(
  p_event_id TEXT,
  p_registration_code TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_reg RECORD;
  v_ev RECORD;
BEGIN
  IF TRIM(COALESCE(p_event_id, '')) = '' OR TRIM(COALESCE(p_registration_code, '')) = '' THEN
    RETURN jsonb_build_object('ok', FALSE);
  END IF;

  SELECT event_id, registration_code
  INTO v_reg
  FROM public.event_registrations
  WHERE event_id = p_event_id
    AND registration_code = UPPER(TRIM(p_registration_code))
    AND status IN ('Confirmed', 'Pending')
    AND deleted_at IS NULL
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', FALSE);
  END IF;

  SELECT id, livestream_url
  INTO v_ev
  FROM public.events
  WHERE id = p_event_id
    AND deleted_at IS NULL
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', FALSE);
  END IF;

  RETURN jsonb_build_object(
    'ok', TRUE,
    'registrationCode', v_reg.registration_code
  ) || public.event_active_conference_payload(p_event_id, v_ev.livestream_url);
END;
$$;

REVOKE ALL ON FUNCTION public.get_event_conference_access(TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_event_conference_access(TEXT, TEXT) TO anon, authenticated;

-- Public Atomic Online Course Enrollment + Protected Room Unlock RPC
CREATE OR REPLACE FUNCTION public.register_online_course(
  p_id TEXT,
  p_registration_code TEXT,
  p_course_id TEXT,
  p_course_title TEXT,
  p_platform TEXT,
  p_full_name TEXT,
  p_email TEXT,
  p_phone TEXT,
  p_organization TEXT DEFAULT '',
  p_city TEXT DEFAULT '',
  p_notes TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_course RECORD;
  v_room RECORD;
  v_reg RECORD;
BEGIN
  IF TRIM(COALESCE(p_full_name, '')) = '' OR TRIM(COALESCE(p_email, '')) !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' THEN
    RAISE EXCEPTION 'Valid full name and email are required.';
  END IF;

  SELECT id, platform, session_date, time_label, is_hidden, deleted_at
  INTO v_course
  FROM public.online_courses
  WHERE id = p_course_id AND deleted_at IS NULL AND is_hidden = FALSE;

  IF v_course.id IS NULL THEN
    RAISE EXCEPTION 'Online course not found or currently closed.';
  END IF;

  SELECT meeting_url, meeting_passcode
  INTO v_room
  FROM public.online_course_rooms
  WHERE course_id = p_course_id;

  INSERT INTO public.online_course_registrations (
    id, registration_code, course_id, course_title, platform,
    full_name, email, phone, organization, city, notes, status
  )
  VALUES (
    p_id, p_registration_code, p_course_id, p_course_title, v_course.platform,
    TRIM(p_full_name), LOWER(TRIM(p_email)), TRIM(p_phone),
    COALESCE(TRIM(p_organization), ''), COALESCE(TRIM(p_city), ''), COALESCE(TRIM(p_notes), ''), 'Confirmed'
  )
  RETURNING * INTO v_reg;

  RETURN jsonb_build_object(
    'registration', to_jsonb(v_reg),
    'joinDetails', jsonb_build_object(
      'courseId', v_course.id,
      'platform', v_course.platform,
      'meetingUrl', COALESCE(v_room.meeting_url, ''),
      'meetingPasscode', COALESCE(v_room.meeting_passcode, ''),
      'sessionDate', v_course.session_date,
      'timeLabel', v_course.time_label
    )
  );
END;
$$;

REVOKE ALL ON FUNCTION public.register_online_course(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.register_online_course(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) TO anon, authenticated;

-- ----------------------------------------------------------------------------
-- 9. ROW LEVEL SECURITY (RLS) POLICIES ACROSS ALL TABLES
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'admin_roles', 'admin_permissions', 'admin_users', 'cms_blobs', 'event_categories',
    'events', 'event_speakers', 'event_sponsors', 'media_albums', 'media_library',
    'event_media', 'news', 'leadership_profiles', 'achievements', 'team_members',
    'press_coverage', 'esports_profile', 'esports_entities', 'online_courses',
    'online_course_rooms', 'event_registrations', 'event_conference_links', 'contact_messages', 'subscribers',
    'audio_course_registrations', 'audio_registrant_credentials', 'audio_registrant_sessions',
    'online_course_registrations', 'admin_activity_logs'
  ]
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', t);
  END LOOP;
END;
$$;

REVOKE ALL ON TABLE public.audio_registrant_credentials FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.audio_registrant_sessions FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.event_conference_links FROM PUBLIC, anon, authenticated;

-- Governance Tables (Super Admin ONLY for writes; Active Admin read on roles)
DROP POLICY IF EXISTS p_roles_read ON public.admin_roles;
CREATE POLICY p_roles_read ON public.admin_roles FOR SELECT USING (public.is_active_admin());
DROP POLICY IF EXISTS p_roles_manage ON public.admin_roles;
CREATE POLICY p_roles_manage ON public.admin_roles FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS p_perms_read ON public.admin_permissions;
CREATE POLICY p_perms_read ON public.admin_permissions FOR SELECT USING (public.is_active_admin());
DROP POLICY IF EXISTS p_perms_manage ON public.admin_permissions;
CREATE POLICY p_perms_manage ON public.admin_permissions FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS p_admin_users_read ON public.admin_users;
CREATE POLICY p_admin_users_read ON public.admin_users FOR SELECT USING (public.is_active_admin());
DROP POLICY IF EXISTS p_admin_users_manage ON public.admin_users;
CREATE POLICY p_admin_users_manage ON public.admin_users FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS p_logs_read ON public.admin_activity_logs;
CREATE POLICY p_logs_read ON public.admin_activity_logs FOR SELECT USING (public.is_active_admin());
DROP POLICY IF EXISTS p_logs_insert ON public.admin_activity_logs;
CREATE POLICY p_logs_insert ON public.admin_activity_logs FOR INSERT WITH CHECK (public.is_active_admin());

-- Blobs & Taxonomies
DROP POLICY IF EXISTS p_blobs_public_read ON public.cms_blobs;
CREATE POLICY p_blobs_public_read ON public.cms_blobs FOR SELECT
  USING (key <> 'audio_courses' OR public.is_active_admin());
DROP POLICY IF EXISTS p_blobs_admin_write ON public.cms_blobs;
CREATE POLICY p_blobs_admin_write ON public.cms_blobs FOR ALL
  USING (
    public.current_admin_role() IN ('Platform Super Admin', 'Super Admin', 'Administrator', 'Content Manager')
    OR (
      key IN ('projects', 'domains')
      AND public.current_admin_role() IN ('Micro Land Group Manager', 'Editor')
    )
    OR (
      key = 'partners'
      AND public.current_admin_role() = 'Micro Land Group Manager'
    )
    OR (
      key = 'site_settings'
      AND public.current_admin_role() IN ('Platform Super Admin', 'Super Admin', 'Administrator', 'Micro Land Group Manager')
    )
    OR (
      key = 'audio_courses'
      AND public.current_admin_role() IN ('Micro Land Group Manager', 'Sudan Esports Manager', 'Conferences & Events Manager')
    )
    OR (
      key = 'group_entities'
      AND public.current_admin_role() IN ('Micro Land Group Manager', 'Editor')
    )
  )
  WITH CHECK (
    public.current_admin_role() IN ('Platform Super Admin', 'Super Admin', 'Administrator', 'Content Manager')
    OR (
      key IN ('projects', 'domains')
      AND public.current_admin_role() IN ('Micro Land Group Manager', 'Editor')
    )
    OR (
      key = 'partners'
      AND public.current_admin_role() = 'Micro Land Group Manager'
    )
    OR (
      key = 'site_settings'
      AND public.current_admin_role() IN ('Platform Super Admin', 'Super Admin', 'Administrator', 'Micro Land Group Manager')
    )
    OR (
      key = 'audio_courses'
      AND public.current_admin_role() IN ('Micro Land Group Manager', 'Sudan Esports Manager', 'Conferences & Events Manager')
    )
    OR (
      key = 'group_entities'
      AND public.current_admin_role() IN ('Micro Land Group Manager', 'Editor')
    )
  );

DROP POLICY IF EXISTS p_cats_public_read ON public.event_categories;
CREATE POLICY p_cats_public_read ON public.event_categories FOR SELECT USING (deleted_at IS NULL);
DROP POLICY IF EXISTS p_cats_admin_write ON public.event_categories;
CREATE POLICY p_cats_admin_write ON public.event_categories FOR ALL
  USING (public.can_manage_section('micro_land_conferences'))
  WITH CHECK (public.can_manage_section('micro_land_conferences'));

-- Events, Speakers, Sponsors
DROP POLICY IF EXISTS p_events_public_read ON public.events;
CREATE POLICY p_events_public_read ON public.events FOR SELECT
  USING ((deleted_at IS NULL AND is_hidden = FALSE AND status <> 'Draft' AND (scheduled_at IS NULL OR scheduled_at <= NOW())) OR public.is_active_admin());
DROP POLICY IF EXISTS p_events_admin_write ON public.events;
CREATE POLICY p_events_admin_write ON public.events FOR ALL
  USING (public.can_manage_section(section))
  WITH CHECK (public.can_manage_section(section));

DROP POLICY IF EXISTS p_speakers_read ON public.event_speakers;
CREATE POLICY p_speakers_read ON public.event_speakers FOR SELECT USING (deleted_at IS NULL OR public.is_active_admin());
DROP POLICY IF EXISTS p_speakers_write ON public.event_speakers;
CREATE POLICY p_speakers_write ON public.event_speakers FOR ALL
  USING (public.can_manage_section(public.event_section(event_id)))
  WITH CHECK (public.can_manage_section(public.event_section(event_id)));

DROP POLICY IF EXISTS p_sponsors_read ON public.event_sponsors;
CREATE POLICY p_sponsors_read ON public.event_sponsors FOR SELECT USING (deleted_at IS NULL OR public.is_active_admin());
DROP POLICY IF EXISTS p_sponsors_write ON public.event_sponsors;
CREATE POLICY p_sponsors_write ON public.event_sponsors FOR ALL
  USING (public.can_manage_section(public.event_section(event_id)))
  WITH CHECK (public.can_manage_section(public.event_section(event_id)));

-- Media Library & Albums
DROP POLICY IF EXISTS p_albums_read ON public.media_albums;
CREATE POLICY p_albums_read ON public.media_albums FOR SELECT USING (deleted_at IS NULL OR public.is_active_admin());
DROP POLICY IF EXISTS p_albums_write ON public.media_albums;
CREATE POLICY p_albums_write ON public.media_albums FOR ALL
  USING (public.can_manage_media('micro_land_group'))
  WITH CHECK (public.can_manage_media('micro_land_group'));

DROP POLICY IF EXISTS p_media_read ON public.media_library;
CREATE POLICY p_media_read ON public.media_library FOR SELECT USING (deleted_at IS NULL OR public.is_active_admin());
DROP POLICY IF EXISTS p_media_write ON public.media_library;
CREATE POLICY p_media_write ON public.media_library FOR ALL
  USING (public.can_manage_media(section))
  WITH CHECK (public.can_manage_media(section));

DROP POLICY IF EXISTS p_event_media_read ON public.event_media;
CREATE POLICY p_event_media_read ON public.event_media FOR SELECT USING (deleted_at IS NULL OR public.is_active_admin());
DROP POLICY IF EXISTS p_event_media_write ON public.event_media;
CREATE POLICY p_event_media_write ON public.event_media FOR ALL
  USING (public.can_manage_media(public.event_section(event_id)))
  WITH CHECK (public.can_manage_media(public.event_section(event_id)));

-- News
DROP POLICY IF EXISTS p_news_read ON public.news;
CREATE POLICY p_news_read ON public.news FOR SELECT
  USING ((deleted_at IS NULL AND is_hidden = FALSE AND (status = 'Published' OR (status = 'Scheduled' AND scheduled_at <= NOW()))) OR public.is_active_admin());
DROP POLICY IF EXISTS p_news_write ON public.news;
CREATE POLICY p_news_write ON public.news FOR ALL
  USING (public.can_manage_news(section))
  WITH CHECK (public.can_manage_news(section));

-- Leadership, Achievements, Team, Press
DROP POLICY IF EXISTS p_leadership_read ON public.leadership_profiles;
CREATE POLICY p_leadership_read ON public.leadership_profiles FOR SELECT USING (deleted_at IS NULL OR public.is_active_admin());
DROP POLICY IF EXISTS p_leadership_write ON public.leadership_profiles;
CREATE POLICY p_leadership_write ON public.leadership_profiles FOR ALL
  USING (public.can_manage_section('micro_land_group') OR public.current_admin_role() = 'Editor')
  WITH CHECK (public.can_manage_section('micro_land_group') OR public.current_admin_role() = 'Editor');

DROP POLICY IF EXISTS p_achievements_read ON public.achievements;
CREATE POLICY p_achievements_read ON public.achievements FOR SELECT
  USING ((deleted_at IS NULL AND status = 'Published') OR public.is_active_admin());
DROP POLICY IF EXISTS p_achievements_write ON public.achievements;
CREATE POLICY p_achievements_write ON public.achievements FOR ALL
  USING (public.can_manage_section(section))
  WITH CHECK (public.can_manage_section(section));

DROP POLICY IF EXISTS p_team_read ON public.team_members;
CREATE POLICY p_team_read ON public.team_members FOR SELECT
  USING ((deleted_at IS NULL AND is_active = TRUE) OR public.is_active_admin());
DROP POLICY IF EXISTS p_team_write ON public.team_members;
CREATE POLICY p_team_write ON public.team_members FOR ALL
  USING (public.can_manage_section('micro_land_group'))
  WITH CHECK (public.can_manage_section('micro_land_group'));

DROP POLICY IF EXISTS p_press_read ON public.press_coverage;
CREATE POLICY p_press_read ON public.press_coverage FOR SELECT
  USING ((deleted_at IS NULL AND is_published = TRUE) OR public.is_active_admin());
DROP POLICY IF EXISTS p_press_write ON public.press_coverage;
CREATE POLICY p_press_write ON public.press_coverage FOR ALL
  USING (public.can_manage_section(section))
  WITH CHECK (public.can_manage_section(section));

-- Esports & Academy
DROP POLICY IF EXISTS p_esports_profile_read ON public.esports_profile;
CREATE POLICY p_esports_profile_read ON public.esports_profile FOR SELECT USING (TRUE);
DROP POLICY IF EXISTS p_esports_profile_write ON public.esports_profile;
CREATE POLICY p_esports_profile_write ON public.esports_profile FOR ALL
  USING (public.can_manage_section('sudan_esports'))
  WITH CHECK (public.can_manage_section('sudan_esports'));

DROP POLICY IF EXISTS p_esports_entities_read ON public.esports_entities;
CREATE POLICY p_esports_entities_read ON public.esports_entities FOR SELECT
  USING ((deleted_at IS NULL AND is_published = TRUE) OR public.is_active_admin());
DROP POLICY IF EXISTS p_esports_entities_write ON public.esports_entities;
CREATE POLICY p_esports_entities_write ON public.esports_entities FOR ALL
  USING (public.can_manage_section('sudan_esports'))
  WITH CHECK (public.can_manage_section('sudan_esports'));

-- Online Courses & Protected Rooms
DROP POLICY IF EXISTS p_online_courses_read ON public.online_courses;
CREATE POLICY p_online_courses_read ON public.online_courses FOR SELECT
  USING ((deleted_at IS NULL AND is_hidden = FALSE) OR public.is_active_admin());
DROP POLICY IF EXISTS p_online_courses_write ON public.online_courses;
DROP POLICY IF EXISTS p_online_courses_manage ON public.online_courses;
CREATE POLICY p_online_courses_manage ON public.online_courses FOR ALL
  USING (public.can_manage_online_courses())
  WITH CHECK (public.can_manage_online_courses());

DROP POLICY IF EXISTS p_online_rooms_admin_only ON public.online_course_rooms;
DROP POLICY IF EXISTS p_online_rooms_admin_read ON public.online_course_rooms;
CREATE POLICY p_online_rooms_admin_read ON public.online_course_rooms FOR SELECT
  USING (public.is_active_admin());
DROP POLICY IF EXISTS p_online_rooms_manage ON public.online_course_rooms;
CREATE POLICY p_online_rooms_manage ON public.online_course_rooms FOR ALL
  USING (public.can_manage_online_courses())
  WITH CHECK (public.can_manage_online_courses());

-- PII Tables: Public INSERT ONLY (no public SELECT/UPDATE/DELETE).
-- All active staff can read for workspace loading; mutations stay role-scoped.
DROP POLICY IF EXISTS p_ev_regs_admin ON public.event_registrations;
DROP POLICY IF EXISTS p_ev_regs_admin_read ON public.event_registrations;
CREATE POLICY p_ev_regs_admin_read ON public.event_registrations FOR SELECT
  USING (public.is_active_admin());
DROP POLICY IF EXISTS p_ev_regs_admin_write ON public.event_registrations;
CREATE POLICY p_ev_regs_admin_write ON public.event_registrations FOR ALL
  USING (public.can_manage_registrations())
  WITH CHECK (public.can_manage_registrations());

DROP POLICY IF EXISTS p_messages_public_insert ON public.contact_messages;
CREATE POLICY p_messages_public_insert ON public.contact_messages FOR INSERT
  WITH CHECK (status = 'New' AND length(trim(full_name)) >= 2 AND email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$');
DROP POLICY IF EXISTS p_messages_admin ON public.contact_messages;
DROP POLICY IF EXISTS p_messages_admin_read ON public.contact_messages;
CREATE POLICY p_messages_admin_read ON public.contact_messages FOR SELECT
  USING (public.is_active_admin());
DROP POLICY IF EXISTS p_messages_admin_write ON public.contact_messages;
CREATE POLICY p_messages_admin_write ON public.contact_messages FOR ALL
  USING (public.can_manage_messages())
  WITH CHECK (public.can_manage_messages());

DROP POLICY IF EXISTS p_subscribers_public_insert ON public.subscribers;
CREATE POLICY p_subscribers_public_insert ON public.subscribers FOR INSERT
  WITH CHECK (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' AND locale IN ('en', 'ar'));
DROP POLICY IF EXISTS p_subscribers_public_upsert ON public.subscribers;
CREATE POLICY p_subscribers_public_upsert ON public.subscribers FOR UPDATE
  USING (FALSE);
DROP POLICY IF EXISTS p_subscribers_admin_read ON public.subscribers;
CREATE POLICY p_subscribers_admin_read ON public.subscribers FOR SELECT
  USING (public.is_active_admin());

-- Public enrollment goes through the SECURITY DEFINER RPC public.register_audio_course().
DROP POLICY IF EXISTS p_audio_regs_public_insert ON public.audio_course_registrations;
DROP POLICY IF EXISTS p_audio_regs_admin ON public.audio_course_registrations;
DROP POLICY IF EXISTS p_audio_regs_admin_read ON public.audio_course_registrations;
CREATE POLICY p_audio_regs_admin_read ON public.audio_course_registrations FOR SELECT
  USING (public.is_active_admin());
DROP POLICY IF EXISTS p_audio_regs_admin_write ON public.audio_course_registrations;
CREATE POLICY p_audio_regs_admin_write ON public.audio_course_registrations FOR ALL
  USING (public.can_manage_registrations())
  WITH CHECK (public.can_manage_registrations());

DROP POLICY IF EXISTS p_online_regs_admin ON public.online_course_registrations;
DROP POLICY IF EXISTS p_online_regs_admin_read ON public.online_course_registrations;
CREATE POLICY p_online_regs_admin_read ON public.online_course_registrations FOR SELECT
  USING (public.is_active_admin());
DROP POLICY IF EXISTS p_online_regs_admin_write ON public.online_course_registrations;
CREATE POLICY p_online_regs_admin_write ON public.online_course_registrations FOR ALL
  USING (public.can_manage_registrations())
  WITH CHECK (public.can_manage_registrations());

-- ----------------------------------------------------------------------------
-- 10. SUPABASE STORAGE BUCKET (microland-media) & RBAC OBJECT POLICIES
-- ----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'microland-media',
  'microland-media',
  TRUE,
  104857600,
  ARRAY[
    'image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm',
    'audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/x-wav', 'audio/mp4', 'audio/x-m4a', 'audio/aac', 'audio/ogg',
    'application/pdf',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation'
  ]
)
ON CONFLICT (id) DO UPDATE
SET public = TRUE,
    file_size_limit = 104857600,
    allowed_mime_types = ARRAY[
      'image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm',
      'audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/x-wav', 'audio/mp4', 'audio/x-m4a', 'audio/aac', 'audio/ogg',
      'application/pdf',
      'application/vnd.ms-powerpoint',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation'
    ];

DROP POLICY IF EXISTS p_storage_public_read ON storage.objects;
CREATE POLICY p_storage_public_read ON storage.objects
  FOR SELECT USING (bucket_id = 'microland-media');

DROP POLICY IF EXISTS p_storage_admin_insert ON storage.objects;
CREATE POLICY p_storage_admin_insert ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'microland-media' AND public.is_active_admin());

DROP POLICY IF EXISTS p_storage_admin_update ON storage.objects;
CREATE POLICY p_storage_admin_update ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'microland-media' AND public.is_active_admin())
  WITH CHECK (bucket_id = 'microland-media' AND public.is_active_admin());

DROP POLICY IF EXISTS p_storage_admin_delete ON storage.objects;
CREATE POLICY p_storage_admin_delete ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'microland-media' AND public.is_active_admin());


-- ----------------------------------------------------------------------------
-- 11. IDEMPOTENT INITIAL PRODUCTION SEED DATA
-- ----------------------------------------------------------------------------
INSERT INTO public.admin_roles (id, name, description, status) VALUES ('role-platform-super-admin', 'Platform Super Admin', 'Full governance across Micro Land Group, Sports & Esports Club, Conferences, staff accounts, roles, and audit logs.', 'Active') ON CONFLICT (id) DO NOTHING;
INSERT INTO public.admin_permissions (id, role_id, code, description, status) VALUES ('role-platform-super-admin-users.manage', 'role-platform-super-admin', 'users.manage', 'users.manage permission', 'Active') ON CONFLICT (role_id, code) DO NOTHING;
INSERT INTO public.admin_permissions (id, role_id, code, description, status) VALUES ('role-platform-super-admin-roles.manage', 'role-platform-super-admin', 'roles.manage', 'roles.manage permission', 'Active') ON CONFLICT (role_id, code) DO NOTHING;
INSERT INTO public.admin_permissions (id, role_id, code, description, status) VALUES ('role-platform-super-admin-audit.read', 'role-platform-super-admin', 'audit.read', 'audit.read permission', 'Active') ON CONFLICT (role_id, code) DO NOTHING;
INSERT INTO public.admin_permissions (id, role_id, code, description, status) VALUES ('role-platform-super-admin-events.manage_all', 'role-platform-super-admin', 'events.manage_all', 'events.manage_all permission', 'Active') ON CONFLICT (role_id, code) DO NOTHING;
INSERT INTO public.admin_permissions (id, role_id, code, description, status) VALUES ('role-platform-super-admin-esports.manage', 'role-platform-super-admin', 'esports.manage', 'esports.manage permission', 'Active') ON CONFLICT (role_id, code) DO NOTHING;
INSERT INTO public.admin_permissions (id, role_id, code, description, status) VALUES ('role-platform-super-admin-news.manage_all', 'role-platform-super-admin', 'news.manage_all', 'news.manage_all permission', 'Active') ON CONFLICT (role_id, code) DO NOTHING;
INSERT INTO public.admin_permissions (id, role_id, code, description, status) VALUES ('role-platform-super-admin-media.manage', 'role-platform-super-admin', 'media.manage', 'media.manage permission', 'Active') ON CONFLICT (role_id, code) DO NOTHING;
INSERT INTO public.admin_permissions (id, role_id, code, description, status) VALUES ('role-platform-super-admin-leadership.manage', 'role-platform-super-admin', 'leadership.manage', 'leadership.manage permission', 'Active') ON CONFLICT (role_id, code) DO NOTHING;
INSERT INTO public.admin_permissions (id, role_id, code, description, status) VALUES ('role-platform-super-admin-settings.manage', 'role-platform-super-admin', 'settings.manage', 'settings.manage permission', 'Active') ON CONFLICT (role_id, code) DO NOTHING;
INSERT INTO public.admin_roles (id, name, description, status) VALUES ('role-group-manager', 'Micro Land Group Manager', 'Manage Micro Land Group identity, leadership, team, training programs, projects, partners, and group news.', 'Active') ON CONFLICT (id) DO NOTHING;
INSERT INTO public.admin_permissions (id, role_id, code, description, status) VALUES ('role-group-manager-group.manage', 'role-group-manager', 'group.manage', 'group.manage permission', 'Active') ON CONFLICT (role_id, code) DO NOTHING;
INSERT INTO public.admin_permissions (id, role_id, code, description, status) VALUES ('role-group-manager-leadership.manage', 'role-group-manager', 'leadership.manage', 'leadership.manage permission', 'Active') ON CONFLICT (role_id, code) DO NOTHING;
INSERT INTO public.admin_permissions (id, role_id, code, description, status) VALUES ('role-group-manager-news.manage_group', 'role-group-manager', 'news.manage_group', 'news.manage_group permission', 'Active') ON CONFLICT (role_id, code) DO NOTHING;
INSERT INTO public.admin_permissions (id, role_id, code, description, status) VALUES ('role-group-manager-media.manage_group', 'role-group-manager', 'media.manage_group', 'media.manage_group permission', 'Active') ON CONFLICT (role_id, code) DO NOTHING;
INSERT INTO public.admin_roles (id, name, description, status) VALUES ('role-esports-manager', 'Sudan Esports Manager', 'Manage MicroLand Academy & Club for Sports and Esports profile, tournaments, competitions, teams, and esports events/news.', 'Active') ON CONFLICT (id) DO NOTHING;
INSERT INTO public.admin_permissions (id, role_id, code, description, status) VALUES ('role-esports-manager-esports.manage', 'role-esports-manager', 'esports.manage', 'esports.manage permission', 'Active') ON CONFLICT (role_id, code) DO NOTHING;
INSERT INTO public.admin_permissions (id, role_id, code, description, status) VALUES ('role-esports-manager-events.manage_esports', 'role-esports-manager', 'events.manage_esports', 'events.manage_esports permission', 'Active') ON CONFLICT (role_id, code) DO NOTHING;
INSERT INTO public.admin_permissions (id, role_id, code, description, status) VALUES ('role-esports-manager-news.manage_esports', 'role-esports-manager', 'news.manage_esports', 'news.manage_esports permission', 'Active') ON CONFLICT (role_id, code) DO NOTHING;
INSERT INTO public.admin_permissions (id, role_id, code, description, status) VALUES ('role-esports-manager-media.manage_esports', 'role-esports-manager', 'media.manage_esports', 'media.manage_esports permission', 'Active') ON CONFLICT (role_id, code) DO NOTHING;
INSERT INTO public.admin_roles (id, name, description, status) VALUES ('role-conferences-manager', 'Conferences & Events Manager', 'Manage Micro Land Conferences, workshops, seminars, speakers, sponsors, registrations, and press coverage.', 'Active') ON CONFLICT (id) DO NOTHING;
INSERT INTO public.admin_permissions (id, role_id, code, description, status) VALUES ('role-conferences-manager-events.manage_conferences', 'role-conferences-manager', 'events.manage_conferences', 'events.manage_conferences permission', 'Active') ON CONFLICT (role_id, code) DO NOTHING;
INSERT INTO public.admin_permissions (id, role_id, code, description, status) VALUES ('role-conferences-manager-speakers.manage', 'role-conferences-manager', 'speakers.manage', 'speakers.manage permission', 'Active') ON CONFLICT (role_id, code) DO NOTHING;
INSERT INTO public.admin_permissions (id, role_id, code, description, status) VALUES ('role-conferences-manager-sponsors.manage', 'role-conferences-manager', 'sponsors.manage', 'sponsors.manage permission', 'Active') ON CONFLICT (role_id, code) DO NOTHING;
INSERT INTO public.admin_permissions (id, role_id, code, description, status) VALUES ('role-conferences-manager-registrations.manage', 'role-conferences-manager', 'registrations.manage', 'registrations.manage permission', 'Active') ON CONFLICT (role_id, code) DO NOTHING;
INSERT INTO public.admin_roles (id, name, description, status) VALUES ('role-content-editor', 'Content Editor', 'Manage news articles and media assets across tracks without altering governance or system settings.', 'Active') ON CONFLICT (id) DO NOTHING;
INSERT INTO public.admin_permissions (id, role_id, code, description, status) VALUES ('role-content-editor-news.manage_all', 'role-content-editor', 'news.manage_all', 'news.manage_all permission', 'Active') ON CONFLICT (role_id, code) DO NOTHING;
INSERT INTO public.admin_permissions (id, role_id, code, description, status) VALUES ('role-content-editor-media.manage', 'role-content-editor', 'media.manage', 'media.manage permission', 'Active') ON CONFLICT (role_id, code) DO NOTHING;
INSERT INTO public.admin_roles (id, name, description, status) VALUES ('role-super-admin', 'Super Admin', 'Legacy Super Admin role alias with full governance privileges.', 'Active') ON CONFLICT (id) DO NOTHING;
INSERT INTO public.admin_permissions (id, role_id, code, description, status) VALUES ('role-super-admin-users.manage', 'role-super-admin', 'users.manage', 'users.manage permission', 'Active') ON CONFLICT (role_id, code) DO NOTHING;
INSERT INTO public.admin_permissions (id, role_id, code, description, status) VALUES ('role-super-admin-roles.manage', 'role-super-admin', 'roles.manage', 'roles.manage permission', 'Active') ON CONFLICT (role_id, code) DO NOTHING;
INSERT INTO public.admin_permissions (id, role_id, code, description, status) VALUES ('role-super-admin-audit.read', 'role-super-admin', 'audit.read', 'audit.read permission', 'Active') ON CONFLICT (role_id, code) DO NOTHING;
INSERT INTO public.admin_permissions (id, role_id, code, description, status) VALUES ('role-super-admin-events.manage_all', 'role-super-admin', 'events.manage_all', 'events.manage_all permission', 'Active') ON CONFLICT (role_id, code) DO NOTHING;
INSERT INTO public.admin_permissions (id, role_id, code, description, status) VALUES ('role-super-admin-news.manage_all', 'role-super-admin', 'news.manage_all', 'news.manage_all permission', 'Active') ON CONFLICT (role_id, code) DO NOTHING;
INSERT INTO public.admin_permissions (id, role_id, code, description, status) VALUES ('role-super-admin-media.manage', 'role-super-admin', 'media.manage', 'media.manage permission', 'Active') ON CONFLICT (role_id, code) DO NOTHING;
INSERT INTO public.admin_permissions (id, role_id, code, description, status) VALUES ('role-super-admin-leadership.manage', 'role-super-admin', 'leadership.manage', 'leadership.manage permission', 'Active') ON CONFLICT (role_id, code) DO NOTHING;
INSERT INTO public.admin_permissions (id, role_id, code, description, status) VALUES ('role-super-admin-settings.manage', 'role-super-admin', 'settings.manage', 'settings.manage permission', 'Active') ON CONFLICT (role_id, code) DO NOTHING;
INSERT INTO public.admin_roles (id, name, description, status) VALUES ('role-content-manager', 'Content Manager', 'Manage events, news, media library, leadership, achievements, team, and press.', 'Active') ON CONFLICT (id) DO NOTHING;
INSERT INTO public.admin_permissions (id, role_id, code, description, status) VALUES ('role-content-manager-events.manage_all', 'role-content-manager', 'events.manage_all', 'events.manage_all permission', 'Active') ON CONFLICT (role_id, code) DO NOTHING;
INSERT INTO public.admin_permissions (id, role_id, code, description, status) VALUES ('role-content-manager-news.manage_all', 'role-content-manager', 'news.manage_all', 'news.manage_all permission', 'Active') ON CONFLICT (role_id, code) DO NOTHING;
INSERT INTO public.admin_permissions (id, role_id, code, description, status) VALUES ('role-content-manager-media.manage', 'role-content-manager', 'media.manage', 'media.manage permission', 'Active') ON CONFLICT (role_id, code) DO NOTHING;
INSERT INTO public.admin_permissions (id, role_id, code, description, status) VALUES ('role-content-manager-leadership.manage', 'role-content-manager', 'leadership.manage', 'leadership.manage permission', 'Active') ON CONFLICT (role_id, code) DO NOTHING;
INSERT INTO public.admin_roles (id, name, description, status) VALUES ('role-event-manager', 'Event Manager', 'Create conference events, edit own events, attach media/PDFs, and track event status.', 'Active') ON CONFLICT (id) DO NOTHING;
INSERT INTO public.admin_permissions (id, role_id, code, description, status) VALUES ('role-event-manager-events.create', 'role-event-manager', 'events.create', 'events.create permission', 'Active') ON CONFLICT (role_id, code) DO NOTHING;
INSERT INTO public.admin_permissions (id, role_id, code, description, status) VALUES ('role-event-manager-events.edit_own', 'role-event-manager', 'events.edit_own', 'events.edit_own permission', 'Active') ON CONFLICT (role_id, code) DO NOTHING;
INSERT INTO public.admin_permissions (id, role_id, code, description, status) VALUES ('role-event-manager-media.upload', 'role-event-manager', 'media.upload', 'media.upload permission', 'Active') ON CONFLICT (role_id, code) DO NOTHING;
INSERT INTO public.admin_permissions (id, role_id, code, description, status) VALUES ('role-event-manager-event_status.update', 'role-event-manager', 'event_status.update', 'event_status.update permission', 'Active') ON CONFLICT (role_id, code) DO NOTHING;
INSERT INTO public.event_categories (id, slug, name_en, name_ar, display_order) VALUES ('cat-conferences', 'conferences', 'Conferences', 'مؤتمرات', 1) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.event_categories (id, slug, name_en, name_ar, display_order) VALUES ('cat-workshops', 'workshops', 'Workshops', 'ورش عمل', 2) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.event_categories (id, slug, name_en, name_ar, display_order) VALUES ('cat-training', 'training-courses', 'Training Courses', 'دورات تدريبية', 3) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.event_categories (id, slug, name_en, name_ar, display_order) VALUES ('cat-festivals', 'festivals', 'Festivals', 'مهرجانات', 4) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.event_categories (id, slug, name_en, name_ar, display_order) VALUES ('cat-exhibitions', 'exhibitions', 'Exhibitions', 'معارض', 5) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.event_categories (id, slug, name_en, name_ar, display_order) VALUES ('cat-competitions', 'competitions', 'Competitions', 'مسابقات', 6) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.event_categories (id, slug, name_en, name_ar, display_order) VALUES ('cat-seminars', 'seminars', 'Seminars', 'ندوات', 7) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.event_categories (id, slug, name_en, name_ar, display_order) VALUES ('cat-community', 'community-initiatives', 'Community Initiatives', 'مبادرات مجتمعية', 8) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.event_categories (id, slug, name_en, name_ar, display_order) VALUES ('cat-tech', 'tech-events', 'Tech Events', 'فعاليات تقنية', 9) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.cms_blobs (key, value_json) VALUES ('site_settings', '{"id":"main","siteNameEn":"MICRO LAND NEXUS","siteNameAr":"منصة مايكرولاند الرقمية | MICRO LAND NEXUS","taglineEn":"Technology | Innovation | Education | Esports","taglineAr":"تكنولوجيا | ابتكار | تعليم | رياضات إلكترونية","heroTitleEn":"MICRO LAND NEXUS","heroTitleAr":"منصة مايكرولاند الرقمية","heroDescEn":"The unified corporate digital ecosystem connecting Micro Land Group (Est. 2018), MicroLand Academy & Club for Sports and Esports, and Micro Land Conferences in one authoritative institutional platform.","heroDescAr":"منظومة رقمية مؤسسية موحدة تجمع بين مجموعة مايكرولاند الأم (منذ 2018)، وأكاديمية ونادي مايكرولاند للرياضة والرياضة الإلكترونية، ومسار مؤتمرات وفعاليات مايكرولاند في منصة واحدة متكاملة.","aboutEn":"Founded with MicroLand Training Center in 2018 under Eng. Nizar Hassan Hussein Ahmed, MicroLand Group brings together eight specialized entities: MicroLand Training Center, MicroLand Organization for Education & Sustainable Digital Learning, GoldLand Organization for Development, MicroLand Digital Transformation, Drones & AI Investment Co., Sudanese Company for Esports & Sports Investment, MicroLand Academy for Sports & Esports Training, MicroLand Club for Physical Sports & Esports, and Qasr Al-Nada Commercial Works.","aboutAr":"تضم مجموعة مايكرولاند منذ انطلاقتها عام 2018 بقيادة المهندس نزار حسن حسين أحمد منظومة متكاملة من 8 كيانات متخصصة: مركز مايكرولاند للتدريب، ومنظمة مايكرولاند للتعليم والتعليم الرقمي المستدام، ومنظمة قولد لاند للتنمية، وشركة مايكرولاند للتحول الرقمي لطائرات الدرون والذكاء الاصطناعي للاستثمار، والشركة السودانية للرياضات الإلكترونية والاستثمار الرياضي، وأكاديمية مايكرولاند للتدريب الرياضي والرياضة الإلكترونية، ونادي مايكرولاند للرياضة البدنية والرياضة الإلكترونية، وأعمال قصر الندى التجارية.","visionEn":"To operate a unified corporate digital nexus linking executive leadership, technical training, specialized conferences, and MicroLand Sports & Esports Academy & Club under institutional standards.","visionAr":"بناء منظومة رقمية مؤسسية متكاملة تربط القيادة المؤسسية والتدريب التقني والمؤتمرات المتخصصة وأكاديمية ونادي مايكرولاند للرياضة والرياضة الإلكترونية وفق أعلى المعايير.","missionEn":"Delivering verified corporate documentation, transparent track governance, technical education, sports & esports talent incubation, and specialized conference platforms.","missionAr":"تقديم منصة رقمية موثقة ومحدثة لإدارة وتطوير برامج التدريب التقني والمؤتمرات العلمية وأنشطة أكاديمية ونادي مايكرولاند للرياضة والرياضة الإلكترونية.","contactEmail":"info@micro-land.com","contactPhone":"0122076766 · 0129183620 · 0918725873","addressEn":"Omdurman · Khartoum - Al-Souq Al-Arabi - Al-Dahmashi Building, Sudan","addressAr":"أم درمان · الخرطوم - السوق العربي - عمارة الدهمشي، السودان","primaryColor":"#071426","accentColor":"#D4AF37","seoTitle":"MICRO LAND NEXUS – Unified Corporate Digital Platform","seoDescription":"Official digital gateway of MicroLand Group featuring Micro Land Group, MicroLand Academy & Club for Sports and Esports, and Micro Land Conferences.","socialLinks":{"facebook":"https://www.facebook.com/nazarhassanhessan","linkedin":"https://linkedin.com","x":"https://x.com","youtube":"https://youtube.com","github":"https://github.com"},"stats":[{"value":"2018","labelEn":"Training Center Founded","labelAr":"تأسيس مركز مايكرولاند للتدريب"},{"value":"15,000+","labelEn":"Trainees Reported (2024 Interview)","labelAr":"متدرب (وفق حوار صحفي 2024)"},{"value":"3","labelEn":"Unified Institutional Tracks","labelAr":"مسارات مؤسسية موحدة"},{"value":"18","labelEn":"Documented Events, Courses & Tournaments","labelAr":"فعاليات ودورات ومؤتمرات موثقة"}]}'::jsonb) ON CONFLICT (key) DO NOTHING;
INSERT INTO public.cms_blobs (key, value_json) VALUES ('domains', '[{"id":"dom-digital-transformation","slug":"technology-digital-transformation","titleEn":"Technology & Digital Transformation","titleAr":"التكنولوجيا والتحول الرقمي","descriptionEn":"Institutional digital transformation programs, workflow modernization, and enterprise technology adoption.","descriptionAr":"برامج التحول الرقمي المؤسسي، وتحديث بيئات العمل، وتبني الحلول التقنية المتكاملة.","iconName":"Cpu","displayOrder":1,"isActive":true},{"id":"dom-cybersecurity","slug":"cybersecurity-digital-education","titleEn":"Cybersecurity & Digital Education","titleAr":"الأمن السيبراني والتعليم الرقمي","descriptionEn":"Specialized conferences, awareness forums, and structured training in information security and digital education.","descriptionAr":"تنظيم المؤتمرات والندوات والبرامج المتخصصة في الأمن السيبراني وتطوير التعليم الرقمي.","iconName":"Network","displayOrder":2,"isActive":true},{"id":"dom-drones","slug":"civil-drones-technical-sciences","titleEn":"Peaceful Drones & Technical Sciences","titleAr":"طائرات الدرون للأغراض السلمية والعلوم التقنية","descriptionEn":"Scientific knowledge sharing and conferences on peaceful drone applications and applied engineering sciences.","descriptionAr":"المؤتمرات والأنشطة العلمية المتخصصة في استخدامات طائرات الدرون للأغراض السلمية والعلوم التقنية.","iconName":"Compass","displayOrder":3,"isActive":true},{"id":"dom-training","slug":"training-capacity-building","titleEn":"Training & Capacity Building","titleAr":"التدريب وبناء القدرات","descriptionEn":"MicroLand Training Center programs established in 2018 across computer science and technical disciplines.","descriptionAr":"برامج مركز مايكرولاند للتدريب منذ تأسيسه عام 2018 في علوم الحاسوب وبناء المهارات التقنية.","iconName":"GraduationCap","displayOrder":4,"isActive":true},{"id":"dom-software","slug":"software-engineering","titleEn":"Software Engineering","titleAr":"تطوير البرمجيات","descriptionEn":"Web platforms, institutional portals, content management systems, and resilient digital services.","descriptionAr":"بناء المنصات الرقمية المؤسسية، وأنظمة إدارة المحتوى، والبرمجيات عالية الاعتمادية.","iconName":"Code2","displayOrder":5,"isActive":true},{"id":"dom-events","slug":"conferences-tech-events","titleEn":"Conferences, Festivals & Community Events","titleAr":"المؤتمرات والمهرجانات والفعاليات","descriptionEn":"Organizing scientific conferences, esports and anime festivals, competitions, and community initiatives.","descriptionAr":"تنظيم المؤتمرات العلمية والتقنية ومهرجانات الرياضات الإلكترونية والأنمي والمسابقات والمبادرات.","iconName":"CalendarDays","displayOrder":6,"isActive":true}]'::jsonb) ON CONFLICT (key) DO NOTHING;
INSERT INTO public.cms_blobs (key, value_json) VALUES ('projects', '[{"id":"proj-training-center","slug":"microland-training-center-since-2018","titleEn":"MicroLand Training Center Programs","titleAr":"برامج مركز مايكرولاند للتدريب","descriptionEn":"Established in 2018 under General Manager Eng. Nizar Hassan Hussein Ahmed to deliver computer training and technical capacity building.","descriptionAr":"مركز تدريبي تأسس عام 2018 بقيادة المدير العام المهندس نزار حسن حسين أحمد لتقديم برامج تدريب الحاسوب وبناء القدرات التقنية.","domainEn":"Training & Capacity Building","domainAr":"التدريب وبناء القدرات","coverImage":"/media/official/training_launch_koorasudan.jpg","startDate":"2018-01-01","status":"Active","outcomesEn":"Founded in 2018 · Over 15,000 trainees reported in 2024 press interview","outcomesAr":"تأسس عام 2018 · أكثر من 15 ألف متدرب وفق حوار صحفي عام 2024","partners":["MicroLand Group"],"featured":true},{"id":"proj-digital-transformation-forum","slug":"digital-transformation-conferences-series","titleEn":"Digital Transformation & Cybersecurity Conferences Series","titleAr":"سلسلة مؤتمرات التحول الرقمي والأمن السيبراني والتعليم الرقمي","descriptionEn":"Institutional conference track encompassing Digital Transformation (August 2024), Digital Education, and Cybersecurity conferences.","descriptionAr":"مسار المؤتمرات التخصصية الذي يضم مؤتمر التحول الرقمي (أغسطس 2024) ومؤتمر التعليم الرقمي ومؤتمر الأمن السيبراني.","domainEn":"Conferences, Festivals & Community Events","domainAr":"المؤتمرات والمهرجانات والفعاليات","coverImage":"/media/official/karary_workshop_official.jpg","startDate":"2024-08-01","status":"Completed","outcomesEn":"Documented conferences archive accessible through MicroLand Nexus","outcomesAr":"أرشيف مؤتمرات موثق ومتاح عبر منصة MicroLand Nexus","partners":["MicroLand"],"featured":true},{"id":"proj-peaceful-drones-2026","slug":"peaceful-drones-technical-sciences-track","titleEn":"Peaceful Drones & Technical Sciences Conference Initiative","titleAr":"مؤتمر طائرات الدرون للأغراض السلمية والعلوم التقنية","descriptionEn":"January 2026 technical conference initiative addressing peaceful drone uses and applied technical sciences.","descriptionAr":"مبادرة مؤتمر مايكرولاند لطائرات الدرون للأغراض السلمية والعلوم التقنية المنعقد في يناير 2026.","domainEn":"Peaceful Drones & Technical Sciences","domainAr":"طائرات الدرون للأغراض السلمية والعلوم التقنية","coverImage":"/media/official/drone_conf_closing_sudanakhbar.jpg","startDate":"2026-01-27","status":"Completed","outcomesEn":"Documented January 2026 conference in MicroLand Events & Conferences","outcomesAr":"موثق في سجل مؤتمرات يناير 2026 ضمن أرشيف مايكرولاند","partners":["MicroLand"],"featured":true},{"id":"proj-mlases-academy","slug":"microland-academy-for-sports-and-esports","section":"sudan_esports","titleEn":"MicroLand Academy for Sports and Esports (M.L.A.S.E.S)","titleAr":"أكاديمية مايكرولاند للرياضة والرياضة الإلكترونية (M.L.A.S.E.S)","descriptionEn":"Omdurman-based academy advancing competitive esports talent, community tournaments, and youth development under \"We Make Champions & Build the Future\".","descriptionAr":"أكاديمية متخصصة بأم درمان - الخرطوم لتطوير المواهب وتنظيم الفعاليات والبطولات تحت شعار \"نصنع الأبطال ونبني المستقبل\".","domainEn":"Conferences, Festivals & Community Events","domainAr":"المؤتمرات والمهرجانات والفعاليات","coverImage":"/media/official/microland_esports_academy_banner.jpg","startDate":"2026-01-01","status":"Active","outcomesEn":"Omdurman - Khartoum · Co-organizer of Youth Festivals · 0129183620 / 0122076766","outcomesAr":"أم درمان - الخرطوم · شريك تنظيمي للمهرجانات والبطولات · 0129183620 - 0122076766","partners":["MicroLand Group","MicroLand Sports & Esports Club"],"featured":true},{"id":"proj-karary-forum-2025","slug":"karary-university-first-scientific-forum-2025","section":"micro_land_conferences","titleEn":"Karary University First Scientific Forum & Technical Workshops","titleAr":"الملتقى العلمي الأول وورش التدريب العملية بجامعة كرري","descriptionEn":"Joint June 28–30, 2025 academic forum and applied workshops covering programming, computer maintenance, networking, CCTV, cybersecurity, AI, and cloud computing.","descriptionAr":"ملتقى ومعارض وورش تطبيقية بالشراكة مع كلية علوم الحاسوب بجامعة كرري (28-30 يونيو 2025) في البرمجة والشبكات وكاميرات المراقبة والأمن السيبراني والذكاء الاصطناعي.","domainEn":"Training & Capacity Building","domainAr":"التدريب وبناء القدرات","coverImage":"/media/official/karary_workshop_official.jpg","startDate":"2025-06-28","status":"Completed","outcomesEn":"3-day technical training and exhibition coinciding with 10th cohort graduation projects","outcomesAr":"ثلاثة أيام من الورش العملية والمعارض بالتزامن مع تخريج الدفعة العاشرة بالكلية","partners":["Karary University","MicroLand Training Center"],"featured":true},{"id":"proj-digital-courses-series","slug":"digital-transformation-week-and-computer-fundamentals-courses","section":"micro_land_group","titleEn":"Digital Transformation Week, Computer Fundamentals & Future-Jobs Workshops","titleAr":"الأسبوع التدريبي الأضخم ودورة أساسيات الحاسوب وورشة وظائف المستقبل","descriptionEn":"Open-access MicroLand Training Center curriculum covering Computer Fundamentals, Future-Job Skills workshops, and the intensive Digital Transformation, Cybersecurity & AI week.","descriptionAr":"برامج مركز مايكرولاند للتدريب المفتوحة والمكثفة: دورة أساسيات الحاسوب وتطبيقاته، ورشة مستقبل الكرة الأرضية الرقمية، والأسبوع التدريبي الأضخم للتحول الرقمي.","domainEn":"Training & Capacity Building","domainAr":"التدريب وبناء القدرات","coverImage":"/media/official/microland_sustainable_training.jpg","startDate":"2024-09-15","status":"Active","outcomesEn":"Khartoum Al-Souq Al-Arabi (Al-Dahmashi Bldg) & Online Tracks","outcomesAr":"تدريب حضوري بالخرطوم (السوق العربي) وتدريب تفاعلي مستمر","partners":["MicroLand Training Center"],"featured":true},{"id":"proj-khartoum-reconstruction-2026","slug":"khartoum-human-development-and-labor-training-partnership","section":"micro_land_group","titleEn":"Khartoum State Vocational Training & Digital Reconstruction Partnership","titleAr":"شراكة المجلس الأعلى للتنمية البشرية والعمل بولاية الخرطوم (2026)","descriptionEn":"Joint public-private capacity building initiative launched in July 2026 for vocational skills, digital transformation, youth/women empowerment, and reconstruction support.","descriptionAr":"مبادرة تعاون مشترك مع المجلس الأعلى للتنمية البشرية والعمل بولاية الخرطوم في مجالات التدريب المهني والتحول الرقمي وتأهيل الشباب وصيانة المنشآت.","domainEn":"Technology & Digital Transformation","domainAr":"التكنولوجيا والتحول الرقمي","coverImage":"/media/official/sudan_food_expo_2026_booth.jpg","startDate":"2026-07-09","status":"Active","outcomesEn":"Coordinated with Khartoum State Secretary-General Prof. Zulfiqar Ali Mohamed","outcomesAr":"تنسيق مباشر مع الأمانة العامة للمجلس الأعلى للتنمية البشرية والعمل بالخرطوم","partners":["High Council for Human Development & Labor","MicroLand Training Center"],"featured":false},{"id":"proj-dongola-northern-state-2026","slug":"dongola-northern-state-digital-training-and-media-partnerships","section":"micro_land_group","titleEn":"Dongola & Northern State Digital Transformation & Media Partnerships","titleAr":"مبادرات التحول الرقمي والتدريب المؤسسي بمدينة دنقلا والولاية الشمالية","descriptionEn":"Regional outreach uniting MicroLand’s executive digital training for the Northern State Ministry of Production & Economic Resources (with Qasr Al-Nada Commercial Works) and the March 9, 2026 Dongola partnership gathering with Sada Al-Shamal Center and state officials.","descriptionAr":"مسار الحضور والتدريب في الولاية الشمالية ودنقلا، ويشمل تدريب قيادات وموظفي وزارة الإنتاج والموارد الاقتصادية (بالتعاون مع أعمال قصر الندى التجارية) والمشاركة في أمسية مركز صدى الشمال بدنقلا في 9 مارس 2026.","domainEn":"Technology & Digital Transformation","domainAr":"التكنولوجيا والتحول الرقمي","coverImage":"/media/official/dongola_sada_alshamal_2026.jpg","startDate":"2026-03-09","status":"Active","outcomesEn":"Executive Smart Dashboards training & preliminary Northern State development understandings in Dongola","outcomesAr":"برامج اللوحات الذكية للوزارة وتفاهمات مشروعات إعلامية وتدريبية بمدينة دنقلا","partners":["Sada Al-Shamal Center (Dongola)","Qasr Al-Nada Commercial Works","MicroLand Training Center"],"featured":true}]'::jsonb) ON CONFLICT (key) DO NOTHING;
INSERT INTO public.cms_blobs (key, value_json) VALUES ('partners', '[{"id":"part-micro-groups","section":"micro_land_group","nameEn":"Micro Groups Ecosystem","nameAr":"مجموعات مايكرو","descriptionEn":"Institutional umbrella referenced in 2024 published corporate leadership disclosures.","descriptionAr":"المجموعة المؤسسية الموثقة ضمن بيانات القيادة المنشورة عام 2024.","partnershipTypeEn":"Group Ecosystem","partnershipTypeAr":"المجموعة الأم","logoText":"MICRO GROUPS","isActive":true,"displayOrder":1},{"id":"part-microland-training","section":"micro_land_group","nameEn":"MicroLand Training Center (Est. 2018)","nameAr":"مركز مايكرولاند للتدريب (تأسس 2018)","descriptionEn":"Specialized technical training hub reporting over 15,000 trainees in a 2024 press interview.","descriptionAr":"مركز تدريب تقني متخصص منذ 2018 درب أكثر من 15 ألف متدرب وفق تصريح عام 2024.","partnershipTypeEn":"Training & Capacity Building","partnershipTypeAr":"مركز التدريب وبناء القدرات","logoText":"MICROLAND 2018","isActive":true,"displayOrder":2},{"id":"part-karary-cs","section":"micro_land_conferences","nameEn":"Karary University — Faculty of Computer Science & IT","nameAr":"جامعة كرري — كلية علوم الحاسوب وتقانة المعلومات","descriptionEn":"Academic co-organizer of the June 2025 First Scientific Forum, Bits & Bytes Forum, and applied technical workshops.","descriptionAr":"شريك أكاديمي للملتقى العلمي الأول وملتقى الإبداع الرقمي وورش الصيانة والأمن السيبراني والذكاء الاصطناعي (يونيو 2025).","partnershipTypeEn":"Academic & Research Partner","partnershipTypeAr":"شريك أكاديمي وعلمي","logoText":"KARARY UNIV","websiteUrl":"https://karary.edu.sd/","isActive":true,"displayOrder":3},{"id":"part-hchdl-khartoum","section":"micro_land_group","nameEn":"High Council for Human Development & Labor — Khartoum State","nameAr":"المجلس الأعلى للتنمية البشرية والعمل — ولاية الخرطوم","descriptionEn":"Public-sector training & reconstruction partner engaged July 9, 2026 on youth, women, vocational, and digital skills programs.","descriptionAr":"شراكة التدريب المهني والتحول الرقمي وتمكين الشباب وإعادة تأهيل المنشآت بولاية الخرطوم (يوليو 2026).","partnershipTypeEn":"Government Training Partner","partnershipTypeAr":"شريك حكومي للتدريب والعمل","logoText":"KHARTOUM HCHDL","isActive":true,"displayOrder":4},{"id":"part-hcsi-khartoum","section":"micro_land_conferences","nameEn":"High Council for Strategy & Information — Khartoum State","nameAr":"المجلس الأعلى للاستراتيجية والمعلومات — ولاية الخرطوم","descriptionEn":"Official partner of the January 2026 MicroLand Conference on Drones for Peaceful Purposes & Technical Sciences.","descriptionAr":"الشريك الرسمي لمؤتمر مايكرولاند لطائرات الدرون للأغراض السلمية والعلوم التقنية (يناير 2026).","partnershipTypeEn":"Strategic Institutional Partner","partnershipTypeAr":"شريك استراتيجي ومؤسسي","logoText":"STRATEGY COUNCIL","isActive":true,"displayOrder":5},{"id":"part-sylva","section":"micro_land_conferences","nameEn":"Sylva Multi Activities Co. Ltd","nameAr":"شركة سيلفا للأنشطة المتعددة المحدودة","descriptionEn":"Official sponsor of the January 2026 MicroLand Peaceful Drones Conference in Khartoum.","descriptionAr":"الراعي الرسمي لمؤتمر مايكرولاند لطائرات الدرون للأغراض السلمية بالخرطوم (يناير 2026).","partnershipTypeEn":"Official Conference Sponsor","partnershipTypeAr":"راعٍ رسمي للمؤتمر","logoText":"SYLVA","isActive":true,"displayOrder":6},{"id":"part-sada-alshamal-dongola","section":"micro_land_group","nameEn":"Sada Al-Shamal Center for Media Production & Creativity — Dongola","nameAr":"مركز صدى الشمال للإنتاج الإعلامي والإبداع — دنقلا","descriptionEn":"Dongola media & creative center hosting MicroLand Training Center delegation as Guest of Honor on March 9, 2026 to initiate Northern State development and media partnerships.","descriptionAr":"المركز الإعلامي والإبداعي بمدينة دنقلا المستضيف لوفد مركز مايكرولاند للتدريب ضيف شرف في 9 مارس 2026 لبناء شراكات إعلامية وتنموية بالولاية الشمالية.","partnershipTypeEn":"Dongola Regional Media Partner","partnershipTypeAr":"شريك إعلامي وتنموي — دنقلا","logoText":"SADA AL-SHAMAL","isActive":true,"displayOrder":7},{"id":"part-qasr-alnada-northern","section":"micro_land_group","nameEn":"Qasr Al-Nada Commercial Works (Northern State Training Partner)","nameAr":"أعمال قصر الندى التجارية (شريك تدريب الولاية الشمالية)","descriptionEn":"Co-implementing partner with MicroLand Training Center on digital transformation and executive smart-dashboard courses for the Northern State Ministry of Production & Economic Resources.","descriptionAr":"الشريك المنفذ مع مركز مايكرولاند للتدريب في برامج التحول الرقمي واللوحات الذكية لوزارة الإنتاج والموارد الاقتصادية بالولاية الشمالية.","partnershipTypeEn":"Regional Training Implementation Partner","partnershipTypeAr":"شريك تنفيذي — الولاية الشمالية","logoText":"QASR AL-NADA","isActive":true,"displayOrder":8}]'::jsonb) ON CONFLICT (key) DO NOTHING;
INSERT INTO public.leadership_profiles (id, slug, full_name_en, full_name_ar, overview_en, overview_ar, founded_year, headline_stat_en, headline_stat_ar, profile_data, photo_url) VALUES ('nizar-hassan-hussein-ahmed', 'eng-nizar-hassan-hussein-ahmed', 'Eng. Nizar Hassan Hussein Ahmed', 'المهندس نزار حسن حسين أحمد', 'Eng. Nizar Hassan Hussein Ahmed serves as General Manager of MicroLand Training Center (founded in 2018) and is a Computer Trainer. He graduated from Karary University, Faculty of Engineering, Department of Computer Science, and holds a Mini MBA from the Development Studies Institute at the University of Khartoum. Per published 2024 information, he also served as Chairman of Micro Groups.', 'المهندس نزار حسن حسين أحمد هو المدير العام لمركز مايكرولاند للتدريب الذي تأسس عام 2018، ويعمل مدرب حاسوب. تخرج في كلية الهندسة قسم علم الحاسوب بجامعة كرري، وحصل على شهادة Mini MBA من معهد الدراسات الإنمائية بجامعة الخرطوم، كما شغل منصب رئيس مجلس إدارة مجموعات مايكرو وفق المعلومات المنشورة عام 2024.', '2018', 'More than 15,000 trainees reported in a 2024 press interview', 'أكثر من 15 ألف متدرب وفق ما ذكره المدير العام في حوار صحفي عام 2024', '{"id":"nizar-hassan-hussein-ahmed","slug":"eng-nizar-hassan-hussein-ahmed","fullNameEn":"Eng. Nizar Hassan Hussein Ahmed","fullNameAr":"المهندس نزار حسن حسين أحمد","titlesEn":["General Manager of MicroLand Training Center","Computer Trainer","Graduate of Karary University, Faculty of Engineering, Department of Computer Science","Holder of Mini MBA from the Development Studies Institute, University of Khartoum","Chairman of Micro Groups (per published 2024 information)"],"titlesAr":["المدير العام لمركز مايكرولاند للتدريب","مدرب حاسوب","خريج جامعة كرري، كلية الهندسة، قسم علم الحاسوب","حاصل على Mini MBA من معهد الدراسات الإنمائية بجامعة الخرطوم","رئيس مجلس إدارة مجموعات مايكرو وفق المعلومات المنشورة عام 2024"],"foundedYear":"2018","headlineStatEn":"More than 15,000 trainees reported in a 2024 press interview","headlineStatAr":"أكثر من 15 ألف متدرب وفق ما ذكره المدير العام في حوار صحفي عام 2024","historicalNoteEn":"Published positions reflect documented institutional and press disclosures (including 2024 published roles) and are maintained directly by authorized MicroLand administrators.","historicalNoteAr":"تستند البيانات المنشورة هنا إلى المعلومات الموثقة والحوارات الصحفية المنشورة (بما في ذلك المعلومات المنشورة عام 2024)، ويمكن تحديثها وإضافة التغطيات والوثائق الجديدة عبر لوحة تحكم المشرفين.","overviewEn":"Eng. Nizar Hassan Hussein Ahmed serves as General Manager of MicroLand Training Center (founded in 2018) and is a Computer Trainer. He graduated from Karary University, Faculty of Engineering, Department of Computer Science, and holds a Mini MBA from the Development Studies Institute at the University of Khartoum. Per published 2024 information, he also served as Chairman of Micro Groups.","overviewAr":"المهندس نزار حسن حسين أحمد هو المدير العام لمركز مايكرولاند للتدريب الذي تأسس عام 2018، ويعمل مدرب حاسوب. تخرج في كلية الهندسة قسم علم الحاسوب بجامعة كرري، وحصل على شهادة Mini MBA من معهد الدراسات الإنمائية بجامعة الخرطوم، كما شغل منصب رئيس مجلس إدارة مجموعات مايكرو وفق المعلومات المنشورة عام 2024.","photoUrl":"/media/official/nizar_fb_portrait.jpg","qualifications":[{"id":"qual-karary","titleEn":"B.Sc. in Computer Science — Faculty of Engineering","titleAr":"خريج كلية الهندسة — قسم علم الحاسوب","subtitleEn":"Karary University","subtitleAr":"جامعة كرري","detailsEn":"Engineering degree in Computer Science from Karary University, Faculty of Engineering.","detailsAr":"خريج جامعة كرري، كلية الهندسة، قسم علم الحاسوب."},{"id":"qual-uofk-minimba","titleEn":"Mini MBA","titleAr":"شهادة Mini MBA","subtitleEn":"Development Studies & Research Institute — University of Khartoum","subtitleAr":"معهد الدراسات الإنمائية — جامعة الخرطوم","detailsEn":"Executive management studies (Mini MBA) completed at the Development Studies Institute, University of Khartoum.","detailsAr":"حاصل على برنامج Mini MBA من معهد الدراسات الإنمائية بجامعة الخرطوم."}],"experiences":[{"id":"exp-gm-microland","titleEn":"General Manager — MicroLand Training Center","titleAr":"المدير العام لمركز مايكرولاند للتدريب","period":"Since 2018","detailsEn":"Leading institutional strategy, training operations, and technical capacity building since the center was founded in 2018.","detailsAr":"الإدارة العامة لمركز مايكرولاند للتدريب وتوجيه برامج التأهيل والتدريب التقني منذ تأسيس المركز عام 2018."},{"id":"exp-trainer","titleEn":"Computer Trainer","titleAr":"مدرب حاسوب","detailsEn":"Delivering applied computer science, technical skills, and structured training tracks.","detailsAr":"تقديم البرامج التدريبية المتخصصة في علوم الحاسوب والمهارات التقنية."},{"id":"exp-chairman","titleEn":"Chairman of Micro Groups (2024 Published Role)","titleAr":"رئيس مجلس إدارة مجموعات مايكرو (وفق المعلومات المنشورة عام 2024)","period":"2024","detailsEn":"Listed as Chairman of Micro Groups in published 2024 corporate and press records.","detailsAr":"رئيس مجلس إدارة مجموعات مايكرو وفق المعلومات المنشورة عام 2024."}],"initiatives":[{"id":"init-center-2018","titleEn":"Establishment of MicroLand Training Center","titleAr":"تأسيس مركز مايكرولاند للتدريب","period":"2018","detailsEn":"Established in 2018 as a specialized hub for computer training, digital skills, and institutional capacity building.","detailsAr":"تأسس مركز مايكرولاند عام 2018 ليكون نواة متخصصة للتدريب التقني وبناء القدرات."},{"id":"init-mlases-2026","titleEn":"MicroLand Academy for Sports and Esports (M.L.A.S.E.S)","titleAr":"أكاديمية مايكرولاند للرياضة والرياضة الإلكترونية (M.L.A.S.E.S)","period":"2026","subtitleEn":"Omdurman - Khartoum · Building Champions & Digital Futures","subtitleAr":"أم درمان - الخرطوم · نصنع الأبطال ونبني المستقبل","detailsEn":"Specialized sports and esports training academy operating in Omdurman and co-organizing national festivals and youth championships.","detailsAr":"أكاديمية متخصصة في الرياضة والرياضات الإلكترونية بأم درمان تحت شعار \"نصنع الأبطال ونبني المستقبل\"، وشريك تنظيمي لفعاليات ومهرجانات الشباب."},{"id":"init-republic-esports-2026","titleEn":"Republic of Sudan E-Sports Championship No. (1) 2026","titleAr":"بطولة الجمهورية السودانية للرياضات الإلكترونية 2026 (النسخة الأولى)","period":"Nov 2026","subtitleEn":"Sudanese Esports Federation · Federal Ministry of Youth & Sports","subtitleAr":"الاتحاد السوداني للرياضات الإلكترونية · إشراف وزارة الشباب والرياضة الاتحادية","detailsEn":"First edition of the national esports championship inaugurated November 2026 across 8 titles targeting 10,000+ participants nationwide.","detailsAr":"النسخة الأولى من بطولة الجمهورية للرياضات الإلكترونية (تلعب باحتراف.. تنافس بشرف.. نصنع المستقبل) بمشاركة واسعة في 8 ألعاب إلكترونية."},{"id":"init-training-week-courses","titleEn":"Largest Digital Transformation Training Week & Computer Courses","titleAr":"الأسبوع التدريبي الأضخم للتحول الرقمي ودورة أساسيات الحاسوب وورشة وظائف المستقبل","period":"Since 2018 – 2026","subtitleEn":"MicroLand Training Center · Digital Transformation, Cybersecurity, AI & Computer Basics","subtitleAr":"مركز مايكرولاند للتدريب · التحول الرقمي، الأمن السيبراني، الذكاء الاصطناعي وأساسيات الحاسوب","detailsEn":"Includes the Computer Fundamentals & Applications course, the Future of the Digital Planet & Top Future-Job Skills workshop, and the intensive Digital Transformation & Tools Training Week.","detailsAr":"حزمة الدورات والورش المفتوحة والمكثفة بمركز مايكرولاند للتدريب: دورة أساسيات الحاسوب وتطبيقاته، ورشة مستقبل الكرة الأرضية الرقمية وأفضل مهارات وظائف المستقبل، والأسبوع التدريبي الأضخم في التحول الرقمي والأمن السيبراني والذكاء الاصطناعي."},{"id":"init-khartoum-labor-2026","titleEn":"Khartoum State High Council for Human Development & Labor Partnership","titleAr":"مبادرة التعاون مع المجلس الأعلى للتنمية البشرية والعمل بولاية الخرطوم","period":"July 2026","subtitleEn":"Vocational Training, Digital Transformation & Reconstruction Capacity Building","subtitleAr":"التدريب المهني، التحول الرقمي، وتأهيل الشباب وإعادة الإعمار","detailsEn":"Partnership meeting on July 9, 2026 led by Eng. Nizar Hassan Hussein and Eng. Zannoun El-Amin Abdelrahman with Prof. Zulfiqar Ali Mohamed covering vocational training, technology, youth/women empowerment, entrepreneurship, and facility rehabilitation.","detailsAr":"اجتماع مشترك في 9 يوليو 2026 بين المهندس نزار حسن حسين والمهندس ذو النون الأمين عبد الرحمن والأمين العام الأستاذ ذو الفقار علي محمد لإطلاق برامج في التدريب المهني والتحول الرقمي وتمكين الشباب والمرأة وريادة الأعمال وصيانة المنشآت."},{"id":"init-sudan-expo-2026","titleEn":"MicroLand Training Academy Pavilion at Khartoum International Fair (Sudan Food Expo 2026)","titleAr":"مشاركة جناح أكاديمية مايكرولاند للتدريب في معرض الخرطوم الدولي (سودان إكسبو فود 2026)","period":"Nov 2026","subtitleEn":"Khartoum International Fair (Burri) · University of Technology Sudan Wing","subtitleAr":"معرض الخرطوم الدولي ببري · جناح الجامعة التكنولوجية وأكاديمية مايكرولاند","detailsEn":"Showcase exhibition booth featuring MicroLand Academy for Sports & Esports and digital training programs alongside the University of Technology Sudan.","detailsAr":"حضور وجناح تعريفي بأرض المعارض ببري (معرض سودان إكسبو 2026) لعرض برامج أكاديمية مايكرولاند للتدريب والرياضات الإلكترونية بالشراكة مع الجامعة التكنولوجية."},{"id":"init-dongola-sada-2026","titleEn":"Dongola Digital & Media Partnership Evening with Sada Al-Shamal Center (March 9, 2026)","titleAr":"أمسية الشراكات الرقمية والإعلامية بمدينة دنقلا مع مركز صدى الشمال (9 مارس 2026)","period":"March 2026","subtitleEn":"Dongola, Northern State · MicroLand Delegation as Guest of Honor","subtitleAr":"مدينة دنقلا، الولاية الشمالية · وفد مركز مايكرولاند للتدريب ضيف شرف","detailsEn":"Led by Eng. Nizar Hassan Hussein (Digital Transformation Ambassador), MicroLand Training Center joined Northern State Youth, Sports, Culture, Media, and Standards leaders in Dongola to explore joint media, digital transformation, and development projects.","detailsAr":"شارك وفد مركز مايكرولاند للتدريب بقيادة المهندس نزار حسن حسين (سفير التحول الرقمي) ضيف شرف في إفطار وأمسية مركز صدى الشمال بمدينة دنقلا بحضور قيادات الولاية الشمالية، وطرح تفاهمات أولية لمشروعات إعلامية وتدريبية وتنموية."},{"id":"init-northern-ministry-production","titleEn":"Northern State Ministry of Production & Economic Resources Digital Training (Dongola)","titleAr":"برنامج التحول الرقمي وتطوير القيادات لوزارة الإنتاج والموارد الاقتصادية بالولاية الشمالية (دنقلا)","period":"Northern State Track","subtitleEn":"Implemented with Qasr Al-Nada Commercial Works · Smart Dashboards & Electronic Administration","subtitleAr":"بالتعاون مع أعمال قصر الندى التجارية · لوحات البيانات الذكية والإدارة الإلكترونية","detailsEn":"Executive and staff training for senior/mid-level leadership at the Ministry of Production & Economic Resources in Northern State covering electronic systems, data security, smart dashboards, time management, and teamwork.","detailsAr":"برامج تدريبية متخصصة للقيادات العليا والوسيطة والعاملين بوزارة الإنتاج والموارد الاقتصادية بالولاية الشمالية في التطبيقات التنفيذية المتقدمة، أمن البيانات، تحويل التقارير الورقية إلى لوحات بيانات ذكية، وإدارة الوقت والعمل الجماعي."}],"conferences":[{"id":"lead-conf-dt-2024","titleEn":"MicroLand Digital Transformation Conference","titleAr":"مؤتمر مايكرولاند للتحول الرقمي","period":"August 2024","detailsEn":"Documented conference within MicroLand events archive (August 10–11, 2024).","detailsAr":"مؤتمر مايكرولاند للتحول الرقمي المنعقد في 10 و11 أغسطس 2024."},{"id":"lead-conf-de","titleEn":"Digital Education Conference & Karary University First Scientific Forum","titleAr":"مؤتمر التعليم الرقمي والملتقى العلمي الأول بجامعة كرري","period":"June 26–30, 2025","detailsEn":"Includes Bits & Bytes Forum (June 26, 2025) and Karary University First Scientific Forum & Training Workshops (June 28–30, 2025).","detailsAr":"يشمل ملتقى التقنية والإبداع الرقمي (26 يونيو 2025) والملتقى العلمي الأول وورش التدريب العملية بكلية علوم الحاسوب بجامعة كرري (28-30 يونيو 2025)."},{"id":"lead-conf-cs","titleEn":"Cybersecurity Conference & Digital Leadership Course","titleAr":"مؤتمر الأمن السيبراني ودورة تطوير الأداء الرقمي القيادي","period":"Feb 2026","detailsEn":"Documented conference and joint Ministry training track in Digital Transformation, Cybersecurity & AI (Feb 11–13, 2026).","detailsAr":"مؤتمر الأمن السيبراني ودورة تطوير الأداء في التحول الرقمي والأمن السيبراني والذكاء الاصطناعي (11-13 فبراير 2026)."},{"id":"lead-conf-drone-2026","titleEn":"MicroLand Conference on Drones for Peaceful Purposes & Technical Sciences","titleAr":"مؤتمر مايكرولاند لطائرات الدرون للأغراض السلمية والعلوم التقنية","period":"January 2026","detailsEn":"Documented specialized conference held in Khartoum (Jan 27–29, 2026).","detailsAr":"مؤتمر مايكرولاند لطائرات الدرون للأغراض السلمية والعلوم التقنية (27-29 يناير 2026)."},{"id":"lead-fest-esports","titleEn":"MicroLand Esports & Anime Festival","titleAr":"مهرجان مايكرولاند للرياضات الإلكترونية والأنمي","period":"July 5–8, 2026","detailsEn":"3-day festival held in Omdurman with closing ceremony documented July 8, 2026.","detailsAr":"مهرجان مايكرولاند للرياضات الإلكترونية والأنمي بقصر الشباب والأطفال بأم درمان (5-8 يوليو 2026)."},{"id":"lead-champ-republic-2026","titleEn":"Republic of Sudan E-Sports Championship No. (1) 2026","titleAr":"بطولة الجمهورية السودانية للرياضات الإلكترونية 2026 — النسخة الأولى","period":"November 2026","detailsEn":"Official national championship inaugurated at Omdurman Cultural Center in November 2026 under Federal Ministry of Youth & Sports supervision.","detailsAr":"النسخة الأولى من بطولة الجمهورية السودانية للرياضات الإلكترونية بالمركز الثقافي بأم درمان في نوفمبر 2026."}],"achievementsList":[{"id":"ach-15k-trainees","titleEn":"Over 15,000 Trainees","titleAr":"تدريب أكثر من 15 ألف متدرب","period":"2024 Press Disclosure","detailsEn":"In a 2024 press interview, the General Manager stated that MicroLand Training Center has trained more than 15,000 trainees since its 2018 founding.","detailsAr":"ذكر المدير العام في حوار صحفي عام 2024 أن مركز مايكرولاند للتدريب درب أكثر من 15 ألف متدرب منذ تأسيسه عام 2018."}],"mediaCoverage":[{"id":"med-cov-2024","titleEn":"2024 Press Interview on Training Impact (>15,000 Trainees)","titleAr":"حوار صحفي عام 2024 حول مسيرة مركز مايكرولاند وتدريب أكثر من 15 ألف متدرب","period":"2024","detailsEn":"Press interview documenting MicroLand Training Center founding in 2018, training of more than 15,000 trainees, and 2024 published institutional leadership.","detailsAr":"تصريح صحفي منشور عام 2024 تناول تأسيس المركز عام 2018 وتدريب أكثر من 15 ألف متدرب، مع قابلية إضافة الروابط والصور من لوحة الإدارة."},{"id":"med-cov-fb-2026","titleEn":"Official Facebook Page, TV Interviews (Khartoum TV & Al-Zarqaa TV) & Reels Archive (2026)","titleAr":"الصفحة الرسمية على فيسبوك واللقاءات التلفزيونية (قناة الخرطوم وقناة الزرقاء) 2026","period":"2026","detailsEn":"Verified updates and video reels from facebook.com/nazarhassanhessan covering Khartoum TV esports & Sudanese Esports League briefing, Al-Zarqaa TV (\"Building Competencies & Future\"), Sudan Expo 2026 booth, Sudan-Saudi outreach with Khalid Al-Olayan, and Republic Championship 2026.","detailsAr":"منشورات ومقاطع فيديو موثقة من الصفحة الرسمية (facebook.com/nazarhassanhessan) وأكاديمية مايكرولاند تشمل استضافة قناة الخرطوم الفضائية وقناة الزرقاء وجناح معرض سودان إكسبو 2026 والتعاون السوداني السعودي وبطولة الجمهورية 2026."}]}'::jsonb, '/media/official/nizar_fb_portrait.jpg') ON CONFLICT (id) DO NOTHING;
INSERT INTO public.achievements (id, section, title_en, title_ar, year_label, category_en, category_ar, metric_value, description_en, description_ar, source_note_en, source_note_ar, status) VALUES ('ach-record-founding-2018', 'micro_land_group', 'Establishment of MicroLand Training Center', 'تأسيس مركز مايكرولاند للتدريب', '2018', 'Institutional Milestone', 'محطة تأسيسية', '2018', 'MicroLand Training Center was founded in 2018 under the executive leadership of Eng. Nizar Hassan Hussein Ahmed.', 'تأسس مركز مايكرولاند للتدريب عام 2018 لتقديم برامج التدريب الحاسوبي وبناء القدرات التقنية.', 'Documented founding year: 2018', 'تاريخ التأسيس الموثق: 2018', 'Published') ON CONFLICT (id) DO NOTHING;
INSERT INTO public.achievements (id, section, title_en, title_ar, year_label, category_en, category_ar, metric_value, description_en, description_ar, source_note_en, source_note_ar, status) VALUES ('ach-record-trainees-2024', 'micro_land_group', 'Training Over 15,000 Trainees', 'تدريب أكثر من 15 ألف متدرب', '2024', 'Training & Capacity Building', 'التدريب وبناء القدرات', '15,000+', 'In a 2024 press interview, the General Manager reported that MicroLand Training Center trained more than 15,000 trainees.', 'ذكر المدير العام في حوار صحفي عام 2024 أن مركز مايكرولاند درب أكثر من 15 ألف متدرب.', 'Source: 2024 press interview with General Manager', 'المصدر: حوار صحفي عام 2024 مع المدير العام', 'Published') ON CONFLICT (id) DO NOTHING;
INSERT INTO public.achievements (id, section, title_en, title_ar, year_label, category_en, category_ar, metric_value, description_en, description_ar, source_note_en, source_note_ar, status) VALUES ('ach-record-dt-conf-2024', 'micro_land_group', 'MicroLand Digital Transformation Conference', 'مؤتمر مايكرولاند للتحول الرقمي', '2024-08', 'Conferences', 'المؤتمرات', 'Aug 2024', 'Organized the MicroLand Digital Transformation Conference in August 2024.', 'تنظيم مؤتمر مايكرولاند للتحول الرقمي في أغسطس 2024.', 'Archived under MicroLand Events & Conferences', 'موثق في أرشيف فعاليات ومؤتمرات مايكرولاند', 'Published') ON CONFLICT (id) DO NOTHING;
INSERT INTO public.achievements (id, section, title_en, title_ar, year_label, category_en, category_ar, metric_value, description_en, description_ar, source_note_en, source_note_ar, status) VALUES ('ach-record-drone-conf-2026', 'micro_land_group', 'MicroLand Conference on Drones for Peaceful Purposes & Technical Sciences', 'مؤتمر مايكرولاند لطائرات الدرون للأغراض السلمية والعلوم التقنية', '2026-01', 'Conferences', 'المؤتمرات', 'Jan 2026', 'Organized the MicroLand Conference on Drones for Peaceful Purposes and Technical Sciences in January 2026.', 'تنظيم مؤتمر مايكرولاند لطائرات الدرون للأغراض السلمية والعلوم التقنية في يناير 2026.', 'Archived under MicroLand Events & Conferences', 'موثق في أرشيف فعاليات ومؤتمرات مايكرولاند', 'Published') ON CONFLICT (id) DO NOTHING;
INSERT INTO public.team_members (id, name_en, name_ar, role_en, role_ar, department_en, department_ar, bio_en, bio_ar, photo_url, display_order, is_active) VALUES ('team-nizar-hassan', 'Eng. Nizar Hassan Hussein Ahmed', 'المهندس نزار حسن حسين أحمد', 'General Manager of MicroLand Training Center & Computer Trainer', 'المدير العام لمركز مايكرولاند للتدريب ومدرب حاسوب', 'Executive Leadership · Chairman of Micro Groups (2024 published record)', 'القيادة المؤسسية · رئيس مجلس إدارة مجموعات مايكرو (وفق معلومات 2024)', 'Graduate of Karary University (Faculty of Engineering, Computer Science); Mini MBA from Development Studies Institute, University of Khartoum.', 'خريج جامعة كرري كلية الهندسة قسم علم الحاسوب، وحاصل على Mini MBA من معهد الدراسات الإنمائية بجامعة الخرطوم.', '/media/official/nizar_fb_portrait.jpg', 1, TRUE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.media_albums (id, title_en, title_ar, description_en, description_ar, category, cover_image) VALUES ('alb-conferences', 'Conferences, Championships & Official Encounters', 'ألبوم المؤتمرات والبطولات واللقاءات الرسمية', 'Verified photography from MicroLand conferences, official visits, Dongola, and Sudan Esports broadcasts.', 'صور رسمية وموثقة من مؤتمرات مايكرولاند، والزيارات الرسمية، وفعاليات دنقلا، واللقاءات الإعلامية للرياضات الإلكترونية.', 'Conferences', '/media/official/drone_conf_alyoumaltali.jpg') ON CONFLICT (id) DO NOTHING;
INSERT INTO public.media_albums (id, title_en, title_ar, description_en, description_ar, category, cover_image) VALUES ('alb-training', 'Training Courses, Technical Workshops & Youth Campaigns', 'ألبوم الدورات التدريبية والورش التقنية وحملات الشباب', 'Applied courses, Karary University CS workshops, World Youth Skills Day, Digital Health, and Digital Awareness campaigns.', 'توثيق الدورات التطبيقية، وورش كلية علوم الحاسوب بجامعة كرري، واليوم العالمي لمهارات الشباب، والصحة الرقمية، وحملات الوعي الرقمي.', 'Training', '/media/official/youth_skills_digital_health_2025.jpg') ON CONFLICT (id) DO NOTHING;
INSERT INTO public.events (id, slug, section, title_en, title_ar, description_en, description_ar, event_type, category_id, category_slug, is_conference, cover_image, video_url, livestream_url, event_date, display_date_en, display_date_ar, start_time, end_time, location_en, location_ar, map_url, organizer_en, organizer_ar, agenda, papers, attachments, gallery, outcomes_en, outcomes_ar, recommendations_en, recommendations_ar, capacity, registered_count, status, is_hidden) VALUES ('ev-liqaa-alwafa-2026', 'liqaa-alwafa-col-ibrahim-ahmed-adam-2026', 'micro_land_group', 'Meeting of Loyalty: Honoring Col. Staff Ibrahim Ahmed Adam (Official Page Post)', 'لقاء الوفاء.. حين تلتقي القيادة بالتلميذ (لقاء سعادة العقيد الركن إبراهيم أحمد آدم)', 'Published verbatim from Eng. Nizar Hassan Hussein official Facebook page (Nov 27, 2026): Meeting of Loyalty commemorating mentor and military educator Col. Staff Ibrahim Ahmed Adam, reflecting enduring values of leadership, discipline, and mentorship.', 'لقاء الوفاء.. حين تلتقي القيادة بالتلميذ، ويعود الطالب ليقول لمعلمه: ما زلنا نحمل أثرك فينا. بعض الرجال لا تنتهي علاقتنا بهم بانتهاء سنوات الدراسة أو العمل، بل يظلون حاضرين في الذاكرة بما غرسوه فينا من علمٍ وقيمٍ وانضباط، وبما قدموه من توجيهٍ ورعاية. إلى سعادة العقيد الركن إبراهيم أحمد آدم كنتَ خيرَ معلم، وخيرَ قائد، وخيرَ دليل. تعلمنا منك أن القيادة مسؤولية، وأن الانضباط قيمة، وأن صناعة الرجال لا تكون بالكلمات وحدها، بل بالقدوة والمواقف. اليوم، ونحن نلتقي مجدداً، لا يسعني إلا أن أقول لك: شكراً بحجم الأثر الذي تركته في نفوسنا، ووفاءً يليق بمقامك وتاريخك.', 'Community Initiative', 'cat-community', 'community-initiatives', FALSE, '/media/official/liqaa_alwafa_1_2026.jpg', '', '', '2026-11-27', 'Friday, Nov 27, 2026 — 13:30', 'الجمعة 27 نوفمبر 2026 — 13:30', '13:30', '15:00', 'Khartoum Fairgrounds / Republic Championship Venue — Sudan', 'أرض المعارض / مقر بطولة الجمهورية — السودان', '', 'Eng. Nizar Hassan Hussein Official Page', 'الصفحة الرسمية للمهندس نزار حسن حسين', '[]'::jsonb, '[]'::jsonb, '[{"id":"att-liqaa-alwafa-fb","titleEn":"Official Facebook Post — Nov 27, 2026","titleAr":"المنشور الرسمي على فيسبوك — 27 نوفمبر 2026","fileUrl":"https://www.facebook.com/nazarhassanhessan/posts/pfbid0jJQjDqkk1UAdid6D1xxs3uVeh7UHkAtnM93E8CJfp1yUjJZM1ZUaKf1zsHTHTpUEl","fileType":"link"}]'::jsonb, '["/media/official/liqaa_alwafa_1_2026.jpg","/media/official/liqaa_alwafa_2_2026.jpg"]'::jsonb, '', '', '', '', 150, 67, 'Completed', FALSE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.events (id, slug, section, title_en, title_ar, description_en, description_ar, event_type, category_id, category_slug, is_conference, cover_image, video_url, livestream_url, event_date, display_date_en, display_date_ar, start_time, end_time, location_en, location_ar, map_url, organizer_en, organizer_ar, agenda, papers, attachments, gallery, outcomes_en, outcomes_ar, recommendations_en, recommendations_ar, capacity, registered_count, status, is_hidden) VALUES ('ev-khartoum-tv-esports-2026-11-26', 'khartoum-tv-esports-interview-nov-2026', 'sudan_esports', 'Khartoum Satellite TV Episode: Sudan Esports Reality & Sudanese League', 'استضافة قناة الخرطوم الفضائية: واقع الرياضات الإلكترونية والدوري السوداني (18 دقيقة)', 'Featured 18-minute televised interview on Khartoum Satellite Channel (Nov 26, 2026) addressing the Sudan Esports Federation journey, the Sudanese Esports League, youth empowerment, investment, and digital economy transformation.', 'سعدتُ باستضافتي عبر قناة الخرطوم الفضائية في حلقة تلفزيونية تناولت واقع الرياضات الإلكترونية في السودان، ومسيرة الاتحاد السوداني للرياضات الإلكترونية، وآفاق تطوير اللعبة، إلى جانب الحديث عن الدوري السوداني للرياضات الإلكترونية بوصفه خطوة مهمة نحو بناء منظومة رياضية رقمية احترافية، ودورها في تمكين الشباب وفتح آفاق جديدة للاستثمار والابتكار والتحول الرقمي. الرياضات الإلكترونية ليست مجرد ألعاب.. بل صناعة، واقتصاد، ومستقبل رقمي.', 'TV Seminar', 'cat-seminars', 'seminars', FALSE, '/media/official/khartoum_tv_nov26_2026.jpg', 'https://www.facebook.com/nazarhassanhessan/videos/1154213397062594/', '', '2026-11-26', 'Thursday, Nov 26, 2026', 'الخميس 26 نوفمبر 2026', '19:00', '19:30', 'Khartoum Satellite Channel Studios', 'استوديوهات قناة الخرطوم الفضائية', '', 'Sudan Esports Federation & Khartoum TV', 'الاتحاد السوداني للرياضات الإلكترونية وقناة الخرطوم الفضائية', '[]'::jsonb, '[]'::jsonb, '[]'::jsonb, '["/media/official/khartoum_tv_nov26_2026.jpg","/media/official/khartoum_tv_esports_interview.jpg"]'::jsonb, '', '', '', '', 500, 103, 'Completed', FALSE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.events (id, slug, section, title_en, title_ar, description_en, description_ar, event_type, category_id, category_slug, is_conference, cover_image, video_url, livestream_url, event_date, display_date_en, display_date_ar, start_time, end_time, location_en, location_ar, map_url, organizer_en, organizer_ar, agenda, papers, attachments, gallery, outcomes_en, outcomes_ar, recommendations_en, recommendations_ar, capacity, registered_count, status, is_hidden) VALUES ('ev-world-youth-skills-day-2025', 'world-youth-skills-day-ai-digital-skills-2025', 'micro_land_group', 'World Youth Skills Day 2025 — AI & Digital Skills Workshop (8th Youth Media Forum)', 'اليوم العالمي لمهارات الشباب 2025م — ورشة الذكاء الاصطناعي والمهارات الرقمية', 'Workshop delivered by Eng. Nizar Hassan Hussein at the Ministry of Youth and Sports (Khartoum State) during the 8th Youth Media Forum on World Youth Skills Day (July 15, 2025), attended by Khartoum Youth & Sports Minister Awad Hamed Ahmed, National Cooperative Corporation, and Qulubuna Likum organization.', 'مشاركة المهندس نزار حسن حسين المدير العام لمركز مايكرولاند للتدريب في احتفالية اليوم العالمي لمهارات الشباب بتاريخ 15 يوليو 2025م بمقر وزارة الشباب والرياضة بولاية الخرطوم ضمن الملتقى الإعلامي الشبابي الثامن (بمشاركة المؤسسة التعاونية الوطنية وهيئة الأركان ومجموعة قلوبنا ليكم)، وبحضور معالي وزير الشباب والرياضة بالولاية الأستاذ عوض حامد أحمد، حيث قدم ورشة حول الذكاء الاصطناعي والمهارات الرقمية وتطوير القدرات التقنية للشباب لمواكبة متطلبات سوق العمل.', 'Workshops', 'cat-workshops', 'workshops', FALSE, '/media/official/youth_skills_digital_health_2025.jpg', '', '', '2025-07-15', 'July 15, 2025', '15 يوليو 2025م', '10:00', '14:00', 'Ministry of Youth and Sports Headquarters — Khartoum State', 'مقر وزارة الشباب والرياضة — ولاية الخرطوم', '', 'Ministry of Youth & Sports (Khartoum), Cooperative National Corp. & MicroLand', 'وزارة الشباب والرياضة بولاية الخرطوم والمؤسسة التعاونية الوطنية ومجموعة قلوبنا ليكم ومركز مايكرولاند', '[]'::jsonb, '[]'::jsonb, '[]'::jsonb, '["/media/official/youth_skills_digital_health_2025.jpg"]'::jsonb, '', '', '', '', 250, 220, 'Completed', FALSE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.events (id, slug, section, title_en, title_ar, description_en, description_ar, event_type, category_id, category_slug, is_conference, cover_image, video_url, livestream_url, event_date, display_date_en, display_date_ar, start_time, end_time, location_en, location_ar, map_url, organizer_en, organizer_ar, agenda, papers, attachments, gallery, outcomes_en, outcomes_ar, recommendations_en, recommendations_ar, capacity, registered_count, status, is_hidden) VALUES ('ev-digital-health-lecture-omdurman-2025', 'digital-health-lecture-omdurman-july-2025', 'micro_land_conferences', 'Specialized Lecture: Digital Health in Youth Health & Disaster Reduction Project', 'محاضرة "الصحة الرقمية" ضمن المشروع الشبابي لتعزيز الصحة ودرء الكوارث بأم درمان', 'Specialized lecture delivered by Eng. Nizar Hassan Hussein on July 16, 2025 at Al-Qasr Al-Malaki Hall in Omdurman before representatives of the Ministries of Health and Youth & Sports, SAF leaders, and civil society organizations, exploring how health technology and digital tools bolster healthcare resilience and crisis readiness.', 'قدّم المهندس نزار حسن حسين المدير العام لمركز مايكرولاند للتدريب بتاريخ 16 يوليو 2025م محاضرة متخصصة بعنوان "الصحة الرقمية" بصالة القصر الملكي في أم درمان، ضمن برنامج "المشروع الشبابي لتعزيز الصحة ودرء الكوارث"، بحضور ممثلي وزير الصحة ووزير الشباب والرياضة بولاية الخرطوم وقيادات من القوات المسلحة السودانية ومنظمات المجتمع المدني، مستعرضاً دور التكنولوجيا الصحية والحلول الرقمية في تعزيز الرعاية وتحسين الجاهزية للأزمات والكوارث.', 'Seminars', 'cat-seminars', 'seminars', FALSE, '/media/official/youth_skills_digital_health_2025.jpg', '', '', '2025-07-16', 'July 16, 2025', '16 يوليو 2025م', '11:00', '14:00', 'Al-Qasr Al-Malaki Hall — Omdurman, Khartoum State', 'صالة القصر الملكي — أم درمان، ولاية الخرطوم', '', 'Youth Project for Health Promotion & Disaster Reduction · MicroLand', 'المشروع الشبابي لتعزيز الصحة ودرء الكوارث · مركز مايكرولاند للتدريب', '[]'::jsonb, '[]'::jsonb, '[]'::jsonb, '["/media/official/youth_skills_digital_health_2025.jpg"]'::jsonb, '', '', '', '', 300, 270, 'Completed', FALSE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.events (id, slug, section, title_en, title_ar, description_en, description_ar, event_type, category_id, category_slug, is_conference, cover_image, video_url, livestream_url, event_date, display_date_en, display_date_ar, start_time, end_time, location_en, location_ar, map_url, organizer_en, organizer_ar, agenda, papers, attachments, gallery, outcomes_en, outcomes_ar, recommendations_en, recommendations_ar, capacity, registered_count, status, is_hidden) VALUES ('ev-course-maintenance-cctv-networks-2025', 'microland-applied-courses-maintenance-cctv-networks-2025', 'micro_land_group', 'MicroLand Applied Technical Courses: PC & Printer Maintenance, CCTV, Networks & Coding', 'الدورات العملية والتقنية بمركز مايكرولاند: صيانة الحواسيب والطابعات، كاميرات المراقبة، الشبكات والبرمجة', 'Hands-on vocational and engineering training track delivered by MicroLand Training Center covering desktop/laptop and printer maintenance, CCTV surveillance installation and configuration, computer networks, software programming, cloud computing, cybersecurity, and AI applications.', 'برنامج الدورات التطبيقية والعملية الميدانية الذي ينفذه مركز مايكرولاند للتدريب بالتعاون مع المؤسسات الأكاديمية ومعامل كلية علوم الحاسوب بجامعة كرري، ويشمل التدريب العملي في برمجة وصيانة الحواسيب والطابعات، وتركيب وبرمجة أنظمة كاميرات المراقبة، وتركيب وصيانة شبكات الحاسوب، إضافة إلى الأمن السيبراني وتطبيقات الذكاء الاصطناعي والحوسبة السحابية.', 'Training Courses', 'cat-training', 'training-courses', FALSE, '/media/official/karary_workshop_official.jpg', '', '', '2025-06-29', 'June 29, 2025', '29 يونيو 2025م', '09:00', '16:00', 'MicroLand Labs & Karary University CS Faculty — Khartoum / Omdurman', 'معامل مركز مايكرولاند للتدريب وكلية علوم الحاسوب بجامعة كرري — الخرطوم وأم درمان', '', 'MicroLand Training Center', 'مركز مايكرولاند للتدريب', '[]'::jsonb, '[]'::jsonb, '[]'::jsonb, '["/media/official/karary_workshop_official.jpg","/media/official/training_launch_koorasudan.jpg"]'::jsonb, '', '', '', '', 200, 185, 'Completed', FALSE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.events (id, slug, section, title_en, title_ar, description_en, description_ar, event_type, category_id, category_slug, is_conference, cover_image, video_url, livestream_url, event_date, display_date_en, display_date_ar, start_time, end_time, location_en, location_ar, map_url, organizer_en, organizer_ar, agenda, papers, attachments, gallery, outcomes_en, outcomes_ar, recommendations_en, recommendations_ar, capacity, registered_count, status, is_hidden) VALUES ('ev-digital-awareness-campaign-2025', 'microland-digital-awareness-deepfake-campaign-2025', 'micro_land_group', 'MicroLand Digital Awareness & Anti-Deepfake Campaign — Khartoum (April 30, 2025)', 'حملة مايكرولاند للوعي الرقمي ومكافحة التزييف العميق بالخرطوم (30 أبريل 2025)', 'Community cybersecurity and digital literacy campaign highlighted by Eng. Ismail Babiker and MicroLand Training Center (over 200 programs & 75,000+ trainees), addressing privacy, password safety, link inspection, AI-powered deepfakes, and combating online misinformation.', 'حملة مجتمعية شاملة أطلقها مركز مايكرولاند للتدريب بالخرطوم بمشاركة المهندس إسماعيل بابكر لتعزيز الوعي الرقمي وبناء مجتمع رقمي آمن، ركزت على الاستخدام الآمن للتطبيقات والإنترنت، وحماية الخصوصية، وفحص الروابط، والتصدي لتقنيات التزييف العميق (Deepfake) وتضليل الرأي العام بالاعتماد على إرث المركز الذي تجاوز 200 برنامج تدريبي وأكثر من 75,000 متدرب.', 'Community Initiative', 'cat-community', 'community-initiatives', FALSE, '/media/official/digital_awareness_campaign_2025.jpg', '', '', '2025-04-30', 'April 30, 2025', '30 أبريل 2025م', '10:00', '15:00', 'MicroLand Training Center — Arab Market (Al-Dahamshi Bldg), Khartoum', 'مركز مايكرولاند للتدريب — السوق العربي (عمارة الدهمشي)، الخرطوم', '', 'MicroLand Training Center (200+ Programs / 75,000+ Graduates)', 'مركز مايكرولاند للتدريب (أكثر من 200 برنامج و75,000 متدرب)', '[]'::jsonb, '[]'::jsonb, '[]'::jsonb, '["/media/official/digital_awareness_campaign_2025.jpg"]'::jsonb, '', '', '', '', 400, 340, 'Completed', FALSE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.events (id, slug, section, title_en, title_ar, description_en, description_ar, event_type, category_id, category_slug, is_conference, cover_image, video_url, livestream_url, event_date, display_date_en, display_date_ar, start_time, end_time, location_en, location_ar, map_url, organizer_en, organizer_ar, agenda, papers, attachments, gallery, outcomes_en, outcomes_ar, recommendations_en, recommendations_ar, capacity, registered_count, status, is_hidden) VALUES ('ev-republic-esports-2026', 'republic-of-sudan-esports-championship-2026', 'sudan_esports', 'Republic of Sudan E-Sports Championship No. (1) 2026', 'بطولة الجمهورية السودانية للرياضات الإلكترونية 2026 — النسخة الأولى', 'First national Republic of Sudan E-Sports Championship launched under the slogan "Play Professionally.. Compete with Honor.. Build the Future", supervised by the Federal Ministry of Youth & Sports across 8 titles (FIFA, PUBG Mobile, Mobile Legends, Chess, Call of Duty, and more).', 'النسخة الأولى من بطولة الجمهورية السودانية للرياضات الإلكترونية 2026 تحت شعار "تلعب باحتراف.. تنافس بشرف.. نصنع المستقبل" بإشراف وزارة الشباب والرياضة الاتحادية، بمنافسات في 8 ألعاب إلكترونية أبرزها FIFA وPUBG Mobile وMobile Legends والشطرنج وCall of Duty.', 'Competitions', 'cat-competitions', 'competitions', FALSE, '/media/official/republic_championship_meeting_hudhud.jpg', '', '', '2026-11-25', 'Nov 5–25, 2026 · Omdurman Cultural Center', '5 - 25 نوفمبر 2026 · المركز الثقافي بأم درمان', '10:00', '20:00', 'Omdurman Cultural Center, Khartoum State', 'المركز الثقافي بأم درمان · ولاية الخرطوم', '', 'Sudanese Esports Federation & Federal Ministry of Youth & Sports', 'الاتحاد السوداني للرياضات الإلكترونية وإشراف وزارة الشباب والرياضة الاتحادية', '[]'::jsonb, '[]'::jsonb, '[]'::jsonb, '["/media/official/republic_championship_meeting_hudhud.jpg","/media/official/republic_esports_championship_2026.jpg","/media/official/republic_championship_sudanews.jpg"]'::jsonb, 'Registration opened Nov 5, 2026; qualifiers started Nov 15, 2026; officially inaugurated Nov 25, 2026 at Omdurman Cultural Center.', 'فتح التسجيل في 5 نوفمبر وانطلاق التصفيات في 15 نوفمبر والتدشين الرسمي في 25 نوفمبر 2026 بالمركز الثقافي بأم درمان.', '', '', 1000, 0, 'Ongoing', FALSE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.event_sponsors (id, event_id, name_en, name_ar, tier_en, tier_ar, website_url, logo_url) VALUES ('sp-fmys-2026', 'ev-republic-esports-2026', 'Federal Ministry of Youth & Sports', 'وزارة الشباب والرياضة الاتحادية', 'Federal Patronage', 'إشراف ورعاية اتحادية', '', '') ON CONFLICT (id) DO NOTHING;
INSERT INTO public.events (id, slug, section, title_en, title_ar, description_en, description_ar, event_type, category_id, category_slug, is_conference, cover_image, video_url, livestream_url, event_date, display_date_en, display_date_ar, start_time, end_time, location_en, location_ar, map_url, organizer_en, organizer_ar, agenda, papers, attachments, gallery, outcomes_en, outcomes_ar, recommendations_en, recommendations_ar, capacity, registered_count, status, is_hidden) VALUES ('ev-sudan-food-expo-2026', 'microland-academy-pavilion-sudan-food-expo-2026', 'micro_land_conferences', 'MicroLand Academy Booth at Khartoum International Fair — Sudan Expo Food 2026', 'جناح أكاديمية مايكرولاند للتدريب والجامعة التكنولوجية بمعرض الخرطوم الدولي (سودان إكسبو فود 2026)', 'Exhibition pavilion posted on Eng. Nizar Hassan Hussein Ahmed’s Facebook page featuring MicroLand Academy for Training & Esports alongside the University of Technology Sudan during Sudan Expo Food 2026 at Khartoum International Fair (Burri), with on-site coverage by journalist Mohamed Ishag.', 'مشاركة وجناح أكاديمية مايكرولاند للتدريب والرياضة الإلكترونية ضمن جناح الجامعة التكنولوجية (السودان) في معرض الخرطوم الدولي ببري (معرض سودان إكسبو فود 2026)، مع لقاء إعلامي ميداني بمشاركة الإعلامي محمد إسحاق لتعريف الجمهور ببرامج الأكاديمية والدورات التقنية.', 'Exhibitions', 'cat-exhibitions', 'exhibitions', FALSE, '/media/official/sudan_food_expo_2026_booth.jpg', 'https://www.facebook.com/reel/1695318328978796/', '', '2026-11-18', 'November 2026 · Khartoum International Fair (Burri)', 'نوفمبر 2026 · أرض المعارض ببري، الخرطوم', '10:00', '20:00', 'Khartoum International Fairgrounds, Burri, Khartoum', 'أرض المعارض بمعرض الخرطوم الدولي ببري، الخرطوم', '', 'MicroLand Academy & University of Technology Sudan', 'أكاديمية مايكرولاند للتدريب والجامعة التكنولوجية (السودان)', '[]'::jsonb, '[]'::jsonb, '[]'::jsonb, '["/media/official/sudan_food_expo_2026_booth.jpg"]'::jsonb, 'Highlighted MicroLand Academy specialized programs, Steam/Esports labs, and youth technical training pathways to exhibition visitors.', 'التعريف ببرامج أكاديمية مايكرولاند التدريبية ومسارات التأهيل الرياضي والتقني أمام زوار معرض الخرطوم الدولي.', '', '', 500, 0, 'Completed', FALSE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.events (id, slug, section, title_en, title_ar, description_en, description_ar, event_type, category_id, category_slug, is_conference, cover_image, video_url, livestream_url, event_date, display_date_en, display_date_ar, start_time, end_time, location_en, location_ar, map_url, organizer_en, organizer_ar, agenda, papers, attachments, gallery, outcomes_en, outcomes_ar, recommendations_en, recommendations_ar, capacity, registered_count, status, is_hidden) VALUES ('ev-mlases-academy-2026', 'microland-academy-sports-esports-program-2026', 'sudan_esports', 'MicroLand Academy for Sports and Esports (M.L.A.S.E.S) — Omdurman Track', 'برامج أكاديمية مايكرولاند للرياضة والرياضة الإلكترونية (M.L.A.S.E.S) بأم درمان', 'MicroLand Academy training, talent scouting, junior squad kickoff ("From Omdurman Soil to the World" with Coach Mohamed Zakaria), and event co-organization initiative featured on Eng. Nizar Hassan Hussein Ahmed’s official page.', 'المبادرة التدريبية والتأهيلية التابعة لأكاديمية مايكرولاند للرياضة والرياضة الإلكترونية بأم درمان - الخرطوم تحت شعار "نصنع الأبطال ونبني المستقبل"، ضمن مسار "من الفاعلية إلى قوة التأثير ٢٠٢٦م" وانطلاق تمارين الناشئين.', 'Training Courses', 'cat-training', 'training-courses', FALSE, '/media/official/microland_esports_academy_banner.jpg', '', '', '2026-10-01', '2026 · Omdurman - Khartoum', '2026 · أم درمان - الخرطوم', '09:00', '18:00', 'Omdurman - Khartoum, Sudan · Tel: 0129183620 / 0122076766', 'أم درمان - الخرطوم - السودان · هاتف: 0129183620 - 0122076766', '', 'MicroLand Academy for Sports and Esports (M.L.A.S.E.S)', 'أكاديمية مايكرولاند للرياضة والرياضة الإلكترونية (M.L.A.S.E.S)', '[]'::jsonb, '[]'::jsonb, '[]'::jsonb, '["/media/official/microland_esports_academy_banner.jpg","/media/official/esports_festival_almanasa.jpg"]'::jsonb, 'Co-organized the MicroLand Esports & Anime Festival and supports athlete readiness across Sudan.', 'مشاركة فاعلة في تنظيم مهرجان مايكرولاند للرياضات الإلكترونية والأنمي وإعداد الكوادر واللاعبين.', '', '', 400, 0, 'Ongoing', FALSE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.events (id, slug, section, title_en, title_ar, description_en, description_ar, event_type, category_id, category_slug, is_conference, cover_image, video_url, livestream_url, event_date, display_date_en, display_date_ar, start_time, end_time, location_en, location_ar, map_url, organizer_en, organizer_ar, agenda, papers, attachments, gallery, outcomes_en, outcomes_ar, recommendations_en, recommendations_ar, capacity, registered_count, status, is_hidden) VALUES ('ev-tv-media-outreach-2026', 'khartoum-tv-and-alzarqaa-tv-esports-and-training-briefings-2026', 'sudan_esports', 'Khartoum TV & Al-Zarqaa TV Briefings: Sudanese Esports League & Building Competencies', 'الحلقات التلفزيونية عبر قناة الخرطوم الفضائية وقناة الزرقاء (الدوري السوداني للرياضات الإلكترونية وبناء الكفاءات)', 'Published on Eng. Nizar Hassan Hussein Ahmed’s Facebook reels (/reel/1154213397062594/ & /reel/2315919902479211/): Live television studio briefings discussing the Sudanese Esports Federation vision, the Sudanese Esports League as a professional digital industry and economy, and MicroLand’s slogan "We Build Competencies & Shape the Future".', 'تغطية إعلامية منشورة على الصفحة الرسمية للمهندس نزار حسن حسين تشمل استضافته عبر قناة الخرطوم الفضائية وقناة الزرقاء، حيث استعرض مسيرة الاتحاد السوداني للرياضات الإلكترونية ومشروع الدوري السوداني للرياضات الإلكترونية باعتبار الرياضات الإلكترونية صناعة واقتصاداً ومستقبلاً رقمياً، إلى جانب جهود بناء الكفاءات وتأهيل الشباب.', 'Tech Events', 'cat-tech', 'tech-events', FALSE, '/media/official/khartoum_tv_esports_interview.jpg', 'https://www.facebook.com/reel/1154213397062594/', '', '2026-09-20', '2026 · Khartoum TV & Al-Zarqaa TV', '2026 · قناة الخرطوم الفضائية وقناة الزرقاء', '18:00', '20:00', 'Khartoum TV Studio & Al-Zarqaa TV Broadcast, Sudan', 'استوديو قناة الخرطوم الفضائية وقناة الزرقاء، السودان', '', 'Sudanese Esports Federation & MicroLand Media Desk', 'الاتحاد السوداني للرياضات الإلكترونية وإعلام مايكرولاند', '[]'::jsonb, '[]'::jsonb, '[]'::jsonb, '["/media/official/khartoum_tv_esports_interview.jpg","/media/official/microland_sustainable_training.jpg"]'::jsonb, 'Presented national esports governance, youth investment vision, and sustainable digital training to Sudanese audiences.', 'تقديم الرؤية الوطنية لصناعة واقتصاد الرياضات الإلكترونية والدوري السوداني للرياضات الإلكترونية إعلامياً.', '', '', 500, 0, 'Completed', FALSE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.events (id, slug, section, title_en, title_ar, description_en, description_ar, event_type, category_id, category_slug, is_conference, cover_image, video_url, livestream_url, event_date, display_date_en, display_date_ar, start_time, end_time, location_en, location_ar, map_url, organizer_en, organizer_ar, agenda, papers, attachments, gallery, outcomes_en, outcomes_ar, recommendations_en, recommendations_ar, capacity, registered_count, status, is_hidden) VALUES ('ev-sudan-saudi-esports-exchange', 'sudan-saudi-esports-and-entrepreneurship-dialogue-2026', 'sudan_esports', 'Sudan–Saudi Brotherhood & Esports Academy Outreach with Khalid Al-Olayan', 'لقاء التواصل المؤسسي السوداني السعودي في الرياضات الإلكترونية وريادة الأعمال (مع الأستاذ خالد العليان)', 'Published directly on MicroLand Academy’s Facebook page (/reel/1402245741998272/): Special outreach meeting between Eng. Nizar Hassan Hussein Ahmed and Saudi media personality and businessman Khalid Al-Olayan celebrating sports, technology, media, and youth entrepreneurship bridges between Sudan and Saudi Arabia.', 'منشور ومقطع فيديو موثق على صفحة أكاديمية مايكرولاند للرياضة والرياضة الإلكترونية يوثق لقاء المهندس نزار حسن حسين بالإعلامي ورجل الأعمال السعودي الأستاذ خالد العليان، حول بناء جسور التعاون الأخوي بين السودان والمملكة العربية السعودية في مجالات الرياضة والتقنية والإعلام وريادة الأعمال وتمكين الشباب.', 'Seminars', 'cat-seminars', 'seminars', FALSE, '/media/official/sudan_saudi_esports_meeting.jpg', 'https://www.facebook.com/reel/1402245741998272/', '', '2026-08-20', '2026 · Sudan–Saudi Academy Outreach', '2026 · لقاء التواصل الإقليمي لأكاديمية مايكرولاند', '12:00', '15:00', 'Regional Partnership Encounter · MicroLand Academy', 'لقاء إقليمي · أكاديمية مايكرولاند للتدريب الرياضي والرياضة الإلكترونية', '', 'MicroLand Academy for Sports and Esports', 'أكاديمية مايكرولاند للتدريب الرياضي والرياضة الإلكترونية', '[]'::jsonb, '[]'::jsonb, '[]'::jsonb, '["/media/official/sudan_saudi_esports_meeting.jpg"]'::jsonb, 'Strengthened Sudanese–Saudi dialogue on youth esports academies, media, and entrepreneurship.', 'تعزيز التواصل والشراكات العربية في قطاع الشباب والرياضات الإلكترونية والإعلام.', '', '', 150, 0, 'Completed', FALSE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.events (id, slug, section, title_en, title_ar, description_en, description_ar, event_type, category_id, category_slug, is_conference, cover_image, video_url, livestream_url, event_date, display_date_en, display_date_ar, start_time, end_time, location_en, location_ar, map_url, organizer_en, organizer_ar, agenda, papers, attachments, gallery, outcomes_en, outcomes_ar, recommendations_en, recommendations_ar, capacity, registered_count, status, is_hidden) VALUES ('ev-khartoum-work-partnership-2026', 'khartoum-human-development-council-microland-partnership-2026', 'micro_land_group', 'Khartoum State High Council for Human Development & Labor Partnership Dialogue', 'مبادرة الشراكة مع المجلس الأعلى للتنمية البشرية والعمل بولاية الخرطوم في التحول الرقمي وبناء القدرات', 'Partnership meeting documented July 9–10, 2026 between Eng. Nizar Hassan Hussein Ahmed, Eng. Zannoun El-Amin Abdelrahman, and Secretary-General Prof. Zulfiqar Ali Mohamed at the High Council for Human Development & Labor in Khartoum State to launch joint programs in vocational training, digital transformation, youth & women empowerment, entrepreneurship, and facility rehabilitation.', 'لقاء شراكة وتعاون مشترك في 9 يوليو 2026 جمع الأمين العام للمجلس الأعلى للتنمية البشرية والعمل بولاية الخرطوم الأستاذ ذو الفقار علي محمد مع مدير مركز مايكرولاند للتدريب المهندس نزار حسن حسين والمهندس ذو النون الأمين عبد الرحمن وأمانة بناء القدرات ومدير الشراكات، لإطلاق برامج التدريب المهني والتكنولوجيا والتحول الرقمي وتمكين الشباب والمرأة وتأهيل وصيانة المنشآت المتأثرة بالحرب.', 'Community Initiatives', 'cat-community', 'community-initiatives', FALSE, '/media/official/microland_sustainable_training.jpg', '', '', '2026-07-09', 'July 9–10, 2026 · Khartoum State', '9 - 10 يوليو 2026 · ولاية الخرطوم', '10:00', '15:00', 'High Council for Human Development & Labor, Khartoum State', 'مقر المجلس الأعلى للتنمية البشرية والعمل · ولاية الخرطوم', '', 'High Council for Human Development & Labor × MicroLand Training Center', 'المجلس الأعلى للتنمية البشرية والعمل × مركز مايكرولاند للتدريب', '[]'::jsonb, '[]'::jsonb, '[]'::jsonb, '["/media/official/microland_sustainable_training.jpg","/media/official/nizar_fb_portrait.jpg"]'::jsonb, 'Agreed framework for youth/women capacity building, vocational training, digital transformation, and reconstruction maintenance programs.', 'الاتفاق على تنفيذ برامج نوعية للتدريب المهني والتحول الرقمي وتمكين الشباب والمرأة وإعادة تأهيل المنشآت.', '', '', 300, 0, 'Ongoing', FALSE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.events (id, slug, section, title_en, title_ar, description_en, description_ar, event_type, category_id, category_slug, is_conference, cover_image, video_url, livestream_url, event_date, display_date_en, display_date_ar, start_time, end_time, location_en, location_ar, map_url, organizer_en, organizer_ar, agenda, papers, attachments, gallery, outcomes_en, outcomes_ar, recommendations_en, recommendations_ar, capacity, registered_count, status, is_hidden) VALUES ('ev-hist-esports-anime', 'microland-esports-and-anime-festival', 'sudan_esports', 'MicroLand Esports & Anime Festival (Three-Day Festival)', 'مهرجان مايكرولاند للرياضات الإلكترونية والأنمي (ثلاثة أيام)', 'MicroLand Esports & Anime Festival (July 5–8, 2026) jointly organized by the Sudanese Esports Federation and MicroLand Academy for Sports & Esports at the Youth & Children Palace in Omdurman, covered by Waqiena TV with closing attendance by Federal Youth & Sports Minister Prof. Ahmed Adam Ahmed.', 'مهرجان مايكرولاند للرياضات الإلكترونية والأنمي بقصر الشباب والأطفال بأم درمان على مدى ثلاثة أيام (5 - 8 يوليو 2026) بتنظيم مشترك بين الاتحاد السوداني للرياضات الإلكترونية وأكاديمية مايكرولاند وتغطية قناة واقعنا TV، وختام بحضور وزير الشباب والرياضة الاتحادي البروفيسور أحمد آدم أحمد ود. بابكر علي يحيى واللواء د. إبراهيم محمد أحمد علي والبروفيسور ذو الفقار علي والمهندس نزار حسن حسين أحمد.', 'Festivals', 'cat-festivals', 'festivals', FALSE, '/media/official/esports_festival_almanasa.jpg', 'https://www.facebook.com/reel/1698629624716563/', '', '2026-07-05', 'July 5–8, 2026 · Omdurman', '5 - 8 يوليو 2026 · قصر الشباب والأطفال بأم درمان', '10:00', '21:00', 'Youth & Children Palace, Omdurman', 'قصر الشباب والأطفال · أم درمان', '', 'MicroLand Academy & Sudanese Esports Federation', 'أكاديمية مايكرولاند والاتحاد السوداني للرياضات الإلكترونية', '[]'::jsonb, '[]'::jsonb, '[]'::jsonb, '["/media/official/esports_festival_almanasa.jpg","/media/official/esports_festival_koorasudan.jpg","/media/official/microland_esports_academy_banner.jpg","/media/official/sudan_esports_minister.jpg","/media/official/sudanesports_share.jpg"]'::jsonb, '', '', '', '', 500, 0, 'Completed', FALSE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.events (id, slug, section, title_en, title_ar, description_en, description_ar, event_type, category_id, category_slug, is_conference, cover_image, video_url, livestream_url, event_date, display_date_en, display_date_ar, start_time, end_time, location_en, location_ar, map_url, organizer_en, organizer_ar, agenda, papers, attachments, gallery, outcomes_en, outcomes_ar, recommendations_en, recommendations_ar, capacity, registered_count, status, is_hidden) VALUES ('ev-mlases-junior-academy-launch', 'microland-academy-junior-squad-launch-omdurman', 'sudan_esports', 'MicroLand Academy Junior Squad Launch in Omdurman ("From Omdurman Soil to the Dream")', 'انطلاق تمارين فريق الناشئين بأكاديمية مايكرولاند بأم درمان ("من تراب أمدرمان إلى الحلم")', 'Posted directly on MicroLand Academy’s official Facebook reels (/reel/835169789111418/): Official kickoff of the yellow-and-blue junior academy squad in Omdurman led by Coach Mohamed Zakaria, integrating physical fitness, discipline, teamwork, and future esports competitiveness under "Sudan’s Flag on Our Shoulders".', 'منشور ومقطع فيديو رسمي على صفحة أكاديمية مايكرولاند للرياضة والرياضة الإلكترونية يوثق الانطلاق الرسمي لتمارين فريق الناشئين بأم درمان بالزي الأصفر والأزرق بقيادة الكوتش محمد زكريا، مع الدمج بين اللياقة البدنية والانضباط الرياضي والتهيئة للاحتراف الرقمي تحت شعار "من ميدان ترابي في أمدرمان للعالمية — علم السودان في كتفنا".', 'Community Initiatives', 'cat-community', 'community-initiatives', FALSE, '/media/official/microland_esports_academy_banner.jpg', 'https://www.facebook.com/reel/835169789111418/', '', '2026-06-15', '2026 · Omdurman Field Track (Ongoing)', '2026 · أم درمان · تمارين ميدانية مستمرة', '16:00', '19:00', 'Omdurman Sports Field · MicroLand Academy (Tel: 0122076766)', 'أم درمان، السودان · أكاديمية مايكرولاند للرياضة والرياضة الإلكترونية (0122076766)', '', 'MicroLand Academy for Sports and Esports · Coach Mohamed Zakaria', 'أكاديمية مايكرولاند للرياضة والرياضة الإلكترونية · كوتش محمد زكريا', '[]'::jsonb, '[]'::jsonb, '[]'::jsonb, '["/media/official/microland_esports_academy_banner.jpg"]'::jsonb, 'Established continuous physical and disciplinary training routines for Omdurman junior academy cohorts.', 'تدشين البرنامج التدريبي المستمر لفريق ناشئي أكاديمية مايكرولاند بأم درمان.', '', '', 200, 0, 'Ongoing', FALSE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.events (id, slug, section, title_en, title_ar, description_en, description_ar, event_type, category_id, category_slug, is_conference, cover_image, video_url, livestream_url, event_date, display_date_en, display_date_ar, start_time, end_time, location_en, location_ar, map_url, organizer_en, organizer_ar, agenda, papers, attachments, gallery, outcomes_en, outcomes_ar, recommendations_en, recommendations_ar, capacity, registered_count, status, is_hidden) VALUES ('ev-dongola-sada-alshamal-2026', 'dongola-sada-alshamal-annual-iftar-and-digital-partnerships-2026', 'micro_land_group', 'Dongola: Sada Al-Shamal Annual Gathering & Northern State Digital Partnerships Evening', 'دنقلا: إفطار وأمسية "صدى الشمال" السنوية وبناء الشراكات الرقمية بالولاية الشمالية', 'Ramadan institutional and cultural evening held on March 9, 2026 in Dongola, Northern State, organized by Sada Al-Shamal Center for Media Production & Creativity and sponsored by the Sudanese Standards & Metrology Organization (Dongola Sector). MicroLand Training Center delegation attended as Guest of Honor led by Eng. Nizar Hassan Hussein (Digital Transformation Ambassador) alongside Maj. Gen. Dr. Abdelrahman Fageeri, Al-Baqer Okasha, Prof. Adel Ismail, Culture Director Taqua Badawi, Mahira Theater, and media leaders, initiating preliminary partnerships for digital, training, media, and development projects in Northern State.', 'فعالية وأمسية مجتمعية وتنموية أقيمت بمدينة دنقلا بالولاية الشمالية في 9 مارس 2026 بتنظيم مركز صدى الشمال للإنتاج الإعلامي والإبداع وبرعاية الأستاذ عبد العظيم إسماعيل مدير الهيئة السودانية للمواصفات والمقاييس قطاع دنقلا، وبحضور اللواء الركن د. عبد الرحمن فقيري الأمين العام للمجلس الأعلى للشباب والرياضة والأستاذ الباقر عكاشة الأمين العام للمجلس الأعلى للثقافة والإعلام والأستاذة تقوى بدوي وأسرة مسرح مهيرة. وحلّت أسرة مركز مايكرولاند للتدريب بقيادة المهندس نزار حسن حسين (سفير التحول الرقمي) ضيف شرف في الأمسية التي كرمت الأستاذ منصور عز الدين وطرحت تفاهمات أولية لمشروعات إعلامية وتدريبية وتنموية بالولاية الشمالية.', 'Community Initiatives', 'cat-community', 'community-initiatives', FALSE, '/media/official/dongola_sada_alshamal_2026.jpg', '', '', '2026-03-09', 'March 9, 2026 · Dongola, Northern State', '9 مارس 2026 · مدينة دنقلا، الولاية الشمالية', '17:30', '21:30', 'Dongola, Northern State, Sudan', 'مدينة دنقلا، الولاية الشمالية، السودان', '', 'Sada Al-Shamal Center (Dongola) · Guest of Honor: MicroLand Training Center', 'مركز صدى الشمال للإنتاج الإعلامي والإبداع (دنقلا) · ضيف الشرف: مركز مايكرولاند للتدريب', '[]'::jsonb, '[]'::jsonb, '[]'::jsonb, '["/media/official/dongola_sada_alshamal_2026.jpg"]'::jsonb, 'Initiated preliminary media, digital transformation, training, and community development understandings with Northern State institutions in Dongola.', 'طرح تفاهمات واتفاقيات مبدئية لتنفيذ مشروعات إعلامية وتدريبية وتنموية لخدمة الولاية الشمالية انطلاقاً من دنقلا.', '', '', 250, 0, 'Completed', FALSE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.event_sponsors (id, event_id, name_en, name_ar, tier_en, tier_ar, website_url, logo_url) VALUES ('sp-ssmo-dongola-2026', 'ev-dongola-sada-alshamal-2026', 'Sudanese Standards & Metrology Organization — Dongola Sector', 'الهيئة السودانية للمواصفات والمقاييس — قطاع دنقلا', 'Official Event Patron', 'راعي الفعالية', '', '') ON CONFLICT (id) DO NOTHING;
INSERT INTO public.events (id, slug, section, title_en, title_ar, description_en, description_ar, event_type, category_id, category_slug, is_conference, cover_image, video_url, livestream_url, event_date, display_date_en, display_date_ar, start_time, end_time, location_en, location_ar, map_url, organizer_en, organizer_ar, agenda, papers, attachments, gallery, outcomes_en, outcomes_ar, recommendations_en, recommendations_ar, capacity, registered_count, status, is_hidden) VALUES ('ev-hist-cybersecurity', 'microland-cybersecurity-conference', 'micro_land_conferences', 'Cybersecurity Conference & Leadership Digital Performance Course', 'مؤتمر الأمن السيبراني ودورة تطوير الأداء في التحول الرقمي والذكاء الاصطناعي', 'Cybersecurity Conference and executive cybersecurity & AI training track documented in cooperation with the Federal Ministry of Youth & Sports (Feb 11–13, 2026).', 'مؤتمر الأمن السيبراني ودورة تطوير الأداء الرقمي للقيادات والعاملين في مجالات التحول الرقمي والأمن السيبراني والذكاء الاصطناعي بالتعاون مع وزارة الشباب والرياضة الاتحادية (11-13 فبراير 2026).', 'Conferences', 'cat-conferences', 'conferences', TRUE, '/media/official/training_launch_koorasudan.jpg', '', '', '2026-02-11', 'Feb 11–13, 2026 · Ministry Joint Track', '11 - 13 فبراير 2026 · مسار وزارة الشباب والرياضة', '09:00', '16:00', 'MicroLand Training Center · Joint Ministry Track', 'مركز مايكرولاند للتدريب · مسار وزارة الشباب والرياضة', '', 'MicroLand Training Center & Federal Ministry of Youth & Sports', 'مركز مايكرولاند للتدريب ووزارة الشباب والرياضة الاتحادية', '[]'::jsonb, '[]'::jsonb, '[]'::jsonb, '["/media/official/training_launch_koorasudan.jpg"]'::jsonb, '', '', '', '', 250, 0, 'Completed', FALSE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.events (id, slug, section, title_en, title_ar, description_en, description_ar, event_type, category_id, category_slug, is_conference, cover_image, video_url, livestream_url, event_date, display_date_en, display_date_ar, start_time, end_time, location_en, location_ar, map_url, organizer_en, organizer_ar, agenda, papers, attachments, gallery, outcomes_en, outcomes_ar, recommendations_en, recommendations_ar, capacity, registered_count, status, is_hidden) VALUES ('ev-hist-drone-jan-2026', 'microland-peaceful-drones-technical-sciences-conference-jan-2026', 'micro_land_conferences', 'MicroLand Conference on Drones for Peaceful Purposes & Technical Sciences', 'مؤتمر مايكرولاند لطائرات الدرون للأغراض السلمية والعلوم التقنية', 'Specialized conference focusing on peaceful applications of drone technology and technical sciences, held in January 2026. Additional speakers, papers, sponsors, and media assets can be attached via the Admin CMS.', 'مؤتمر مايكرولاند لطائرات الدرون للأغراض السلمية والعلوم التقنية المنعقد في يناير 2026. يمكن للمشرفين إضافة تفاصيل المكان والمتحدثين والشركاء والأوراق العلمية والصور والملفات مباشرة من لوحة التحكم.', 'Conferences', 'cat-conferences', 'conferences', TRUE, '/media/official/drone_conf_alyoumaltali.jpg', '', '', '2026-01-27', 'January 27–29, 2026', '27 - 29 يناير 2026', '09:00', '17:00', 'Khartoum · In partnership with the High Council for Strategy & Information', 'الخرطوم · بالشراكة مع المجلس الأعلى للاستراتيجية والمعلومات بولاية الخرطوم', '', 'MicroLand Training Center', 'مركز مايكرولاند للتدريب', '[]'::jsonb, '[]'::jsonb, '[]'::jsonb, '["/media/official/drone_conf_alyoumaltali.jpg","/media/official/drone_conf_closing_sudanakhbar.jpg","/media/official/drone_conf_koorasudan.jpg"]'::jsonb, 'Documented January 27–29, 2026 MicroLand conference in Khartoum featuring 5 scientific papers on reconstruction and peaceful UAV applications.', 'اختُتم في الخرطوم (27-29 يناير 2026) بمناقشة خمس أوراق علمية متخصصة حول الاستخدامات السلمية لطائرات الدرون ومشاريع الإعمار.', '', '', 300, 0, 'Completed', FALSE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.event_sponsors (id, event_id, name_en, name_ar, tier_en, tier_ar, website_url, logo_url) VALUES ('sp-sylva', 'ev-hist-drone-jan-2026', 'Sylva Multi Activities Co. Ltd', 'شركة سيلفا للأنشطة المتعددة', 'Official Sponsor', 'الراعي الرسمي', '', '') ON CONFLICT (id) DO NOTHING;
INSERT INTO public.events (id, slug, section, title_en, title_ar, description_en, description_ar, event_type, category_id, category_slug, is_conference, cover_image, video_url, livestream_url, event_date, display_date_en, display_date_ar, start_time, end_time, location_en, location_ar, map_url, organizer_en, organizer_ar, agenda, papers, attachments, gallery, outcomes_en, outcomes_ar, recommendations_en, recommendations_ar, capacity, registered_count, status, is_hidden) VALUES ('ev-karary-first-scientific-forum-2025', 'karary-university-first-scientific-forum-workshops-2025', 'micro_land_conferences', 'Karary University Faculty of Computer Science & MicroLand First Scientific Forum & Workshops', 'الملتقى العلمي الأول وورش التدريب العملية بكلية علوم الحاسوب وتقانة المعلومات — جامعة كرري', 'Three-day scientific forum, exhibition, and hands-on training workshops held June 28–30, 2025 in collaboration between Karary University Faculty of Computer Science & IT and MicroLand Training Center alongside the 10th cohort graduation projects: computer programming & maintenance, network & CCTV camera installation, printer maintenance, photography, cybersecurity, AI, cloud computing, digital economy, and e-governance.', 'ملتقى ومعارض وورش تدريبية عملية استمرت ثلاثة أيام (من 28 إلى 30 يونيو 2025) بالتعاون بين كلية علوم الحاسوب وتقانة المعلومات بجامعة كرري ومركز مايكرولاند للتدريب في ختام مناقشة مشاريع التخرج للدفعة العاشرة، وشملت: برمجة وصيانة الحاسوب، تركيب الشبكات وكاميرات المراقبة، صيانة الطابعات والتصوير الفوتوغرافي، ومحاضرات في الأمن السيبراني والذكاء الاصطناعي والحوسبة السحابية والاقتصاد الرقمي والحوكمة الإلكترونية ومهارات سوق العمل.', 'Workshops', 'cat-workshops', 'workshops', FALSE, '/media/official/karary_workshop_official.jpg', '', '', '2025-06-28', 'June 28–30, 2025 · Karary University', '28 - 30 يونيو 2025 · جامعة كرري - أم درمان', '09:00', '17:00', 'Faculty of Computer Science & IT, Karary University, Wadi Seidna, Omdurman', 'كلية علوم الحاسوب وتقانة المعلومات · جامعة كرري، وادي سيدنا، أم درمان', '', 'Karary University & MicroLand Training Center', 'جامعة كرري ومركز مايكرولاند للتدريب', '[]'::jsonb, '[]'::jsonb, '[]'::jsonb, '["/media/official/karary_workshop_official.jpg"]'::jsonb, 'Delivered 3 days of applied workshops and scientific exhibitions coinciding with Karary University’s first graduating specialists in Cybersecurity, Information Systems, and Software Engineering.', 'اختُتمت الورش بتخريج ومناقشة مشاريع الدفعة العاشرة ومن بينهم أول دفعة في تخصصات الأمن السيبراني ونظم المعلومات وهندسة البرمجيات.', '', '', 400, 0, 'Completed', FALSE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.events (id, slug, section, title_en, title_ar, description_en, description_ar, event_type, category_id, category_slug, is_conference, cover_image, video_url, livestream_url, event_date, display_date_en, display_date_ar, start_time, end_time, location_en, location_ar, map_url, organizer_en, organizer_ar, agenda, papers, attachments, gallery, outcomes_en, outcomes_ar, recommendations_en, recommendations_ar, capacity, registered_count, status, is_hidden) VALUES ('ev-hist-digital-edu', 'microland-digital-education-conference', 'micro_land_conferences', 'Digital Education Conference & Bits & Bytes Technical Forum', 'مؤتمر التعليم الرقمي وملتقى التقنية والإبداع الرقمي (bits & bytes)', 'Digital Education Conference and joint academic technology forum held June 26, 2025 at Karary University Colleges Complex (Khor Omar) alongside MicroLand Training Center.', 'مؤتمر التعليم الرقمي وملتقى التقنية والإبداع الرقمي (bits & bytes) المنعقد في 26 يونيو 2025 بمجمع الكليات بجامعة كرري بخور عمر بمشاركة مركز مايكرولاند للتدريب.', 'Conferences', 'cat-conferences', 'conferences', TRUE, '/media/official/karary_workshop_official.jpg', '', '', '2025-06-26', 'June 26, 2025 · Karary University', '26 يونيو 2025 · جامعة كرري - خور عمر', '09:00', '16:00', 'Karary University · Colleges Complex, Khor Omar', 'جامعة كرري · مجمع الكليات · خور عمر', '', 'MicroLand & Karary University', 'مايكرولاند وجامعة كرري', '[]'::jsonb, '[]'::jsonb, '[]'::jsonb, '["/media/official/karary_workshop_official.jpg"]'::jsonb, '', '', '', '', 250, 0, 'Completed', FALSE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.events (id, slug, section, title_en, title_ar, description_en, description_ar, event_type, category_id, category_slug, is_conference, cover_image, video_url, livestream_url, event_date, display_date_en, display_date_ar, start_time, end_time, location_en, location_ar, map_url, organizer_en, organizer_ar, agenda, papers, attachments, gallery, outcomes_en, outcomes_ar, recommendations_en, recommendations_ar, capacity, registered_count, status, is_hidden) VALUES ('ev-course-computer-fundamentals', 'microland-course-computer-fundamentals-and-applications', 'micro_land_group', 'Training Course: Computer Fundamentals & Practical Applications', 'دورة أساسيات الحاسوب وتطبيقاته العملية', 'Foundational hands-on training course offered by MicroLand Training Center (Al-Souq Al-Arabi, Al-Dahmashi Building, Khartoum & interactive sessions) designed for beginners and students to master computer components, operating systems, file management, and core workplace digital applications.', 'دورة تدريبية عملية مفتوحة ينظمها مركز مايكرولاند للتدريب (الخرطوم — السوق العربي، عمارة الدهمشي والتدريب المدمج) لتأهيل المبتدئين والطلاب في مهارات الحاسوب الأساسية، التعرف على مكونات الحاسوب، أنظمة التشغيل، إدارة الملفات، والتطبيقات المكتبية والرقمية المطلوبة في بيئة العمل والدراسة.', 'Training Courses', 'cat-training', 'training-courses', FALSE, '/media/official/microland_fb_banner.jpg', '', '', '2025-01-15', 'Recurring Course Track · MicroLand Training Center (Est. 2018)', 'دورة متجددة · مركز مايكرولاند للتدريب (منذ 2018)', '10:00', '14:00', 'Khartoum (Al-Souq Al-Arabi, Al-Dahmashi Bldg) · Omdurman · Tel: 0129183620', 'الخرطوم (السوق العربي - عمارة الدهمشي) وأم درمان · هاتف: 0129183620', '', 'MicroLand Training Center', 'مركز مايكرولاند للتدريب', '[]'::jsonb, '[]'::jsonb, '[]'::jsonb, '["/media/official/microland_fb_banner.jpg","/media/official/microland_sustainable_training.jpg"]'::jsonb, 'Core foundational curriculum supporting MicroLand’s 15,000+ trained alumni milestone.', 'مسار تأسيسي محوري ضمن برامج المركز التي خرّجت أكثر من 15 ألف متدرب.', '', '', 300, 0, 'Ongoing', FALSE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.events (id, slug, section, title_en, title_ar, description_en, description_ar, event_type, category_id, category_slug, is_conference, cover_image, video_url, livestream_url, event_date, display_date_en, display_date_ar, start_time, end_time, location_en, location_ar, map_url, organizer_en, organizer_ar, agenda, papers, attachments, gallery, outcomes_en, outcomes_ar, recommendations_en, recommendations_ar, capacity, registered_count, status, is_hidden) VALUES ('ev-workshop-digital-planet-future-jobs', 'workshop-future-of-digital-planet-and-top-future-job-skills', 'micro_land_conferences', 'Workshop: Future of the Digital Planet & Top Future-Job Skills', 'ورشة: مستقبل الكرة الأرضية الرقمية وأفضل مهارات وظائف المستقبل', 'Strategic career and technology workshop published by MicroLand Training Center examining how the digital revolution and artificial intelligence reshape global and local economies, guiding participants toward the most in-demand future job skills.', 'ورشة عمل استراتيجية منشورة عبر صفحات مركز مايكرولاند للتدريب تستعرض أثر الثورة الرقمية والذكاء الاصطناعي في إعادة رسم خريطة الوظائف والاقتصادات العالمية والمحلية، وتوجه المشاركين نحو اكتساب أفضل المهارات المطلوبة لوظائف المستقبل.', 'Workshops', 'cat-workshops', 'workshops', FALSE, '/media/official/training_launch_koorasudan.jpg', '', '', '2024-11-10', 'MicroLand Workshops Archive · Future Skills Series', 'أرشيف ورش مايكرولاند · سلسلة مهارات المستقبل', '11:00', '15:00', 'MicroLand Training Center · Interactive Training Hall', 'مركز مايكرولاند للتدريب · القاعة التفاعلية', '', 'MicroLand Training Center', 'مركز مايكرولاند للتدريب', '[]'::jsonb, '[]'::jsonb, '[]'::jsonb, '["/media/official/training_launch_koorasudan.jpg"]'::jsonb, 'Guided students and graduates on high-demand AI, software, and digital transformation skills.', 'توجيه الطلاب والخريجين لاكتساب مهارات الاقتصاد الرقمي والذكاء الاصطناعي وسوق العمل المستقبلي.', '', '', 250, 0, 'Completed', FALSE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.events (id, slug, section, title_en, title_ar, description_en, description_ar, event_type, category_id, category_slug, is_conference, cover_image, video_url, livestream_url, event_date, display_date_en, display_date_ar, start_time, end_time, location_en, location_ar, map_url, organizer_en, organizer_ar, agenda, papers, attachments, gallery, outcomes_en, outcomes_ar, recommendations_en, recommendations_ar, capacity, registered_count, status, is_hidden) VALUES ('ev-digital-transformation-week', 'microland-largest-training-week-digital-transformation-tools', 'micro_land_group', 'Largest Training Week: Digital Transformation & Its Tools (Digital Transformation · Cybersecurity · AI)', 'الأسبوع التدريبي الأضخم: التحول الرقمي وأدواته (التحول الرقمي · الأمن السيبراني · الذكاء الاصطناعي)', 'Flagship intensive training week announced via MicroLand Training Center under Eng. Nizar Hassan Hussein Ahmed ("Towards Sustainable Digital Training"), delivering practical training on Digital Transformation foundations, Cybersecurity protection, and Artificial Intelligence tools for career readiness.', 'الأسبوع التدريبي الأضخم المعلن في صفحات مركز مايكرولاند للتدريب بإشراف المهندس نزار حسن حسين أحمد تحت شعار "نحو تدريب رقمي مستدام"، ويغطي محاور عملية مكثفة في أساسيات التحول الرقمي وأدواته، الأمن السيبراني، والذكاء الاصطناعي وتطبيقاته لتأهيل الشباب لسوق العمل.', 'Training Courses', 'cat-training', 'training-courses', FALSE, '/media/official/microland_sustainable_training.jpg', 'https://www.facebook.com/reel/1873119664120194/', '', '2024-09-15', 'MicroLand Training Center · Open Course Archive', 'مركز مايكرولاند للتدريب · سجل الأسابيع التدريبية', '09:00', '17:00', 'MicroLand Training Center (Khartoum — Al-Souq Al-Arabi, Al-Dahmashi Bldg) & Online', 'مركز مايكرولاند للتدريب (الخرطوم - السوق العربي، عمارة الدهمشي) والقاعة التفاعلية', '', 'MicroLand Training Center · Eng. Nizar Hassan Hussein Ahmed', 'مركز مايكرولاند للتدريب · المهندس نزار حسن حسين أحمد', '[]'::jsonb, '[]'::jsonb, '[]'::jsonb, '["/media/official/microland_sustainable_training.jpg","/media/official/microland_fb_banner.jpg"]'::jsonb, 'Equipped youth trainees with applied competencies across digital transformation, cybersecurity, and AI tools.', 'تأهيل الشباب بمهارات عملية متكاملة في التحول الرقمي والأمن السيبراني والذكاء الاصطناعي.', '', '', 500, 0, 'Completed', FALSE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.events (id, slug, section, title_en, title_ar, description_en, description_ar, event_type, category_id, category_slug, is_conference, cover_image, video_url, livestream_url, event_date, display_date_en, display_date_ar, start_time, end_time, location_en, location_ar, map_url, organizer_en, organizer_ar, agenda, papers, attachments, gallery, outcomes_en, outcomes_ar, recommendations_en, recommendations_ar, capacity, registered_count, status, is_hidden) VALUES ('ev-hist-dt-aug-2024', 'microland-digital-transformation-conference-aug-2024', 'micro_land_conferences', 'MicroLand Digital Transformation Conference', 'مؤتمر مايكرولاند للتحول الرقمي', 'MicroLand Digital Transformation Conference held on August 10–11, 2024 under the auspices of the Federal Minister of Communications & Digital Transformation and Khartoum State Governor.', 'مؤتمر مايكرولاند للتحول الرقمي المنعقد في 10 و11 أغسطس 2024 تحت شعار "من أجل مستقبل رقمي واعد" برعاية وزير الاتصالات والتحول الرقمي د. عادل حسن محمد الحسين ووالي الخرطوم الأستاذ أحمد عثمان حمزة وبرئاسة المهندس نزار حسن حسين أحمد.', 'Conferences', 'cat-conferences', 'conferences', TRUE, '/media/official/training_launch_koorasudan.jpg', '', '', '2024-08-10', 'August 10–11, 2024', '10 - 11 أغسطس 2024', '09:00', '17:00', 'Interactive Virtual Hall · MicroLand Training Center', 'قاعة إلكترونية تفاعلية · تنظيم مركز مايكرولاند للتدريب', '', 'MicroLand', 'مايكرولاند', '[]'::jsonb, '[{"id":"paper-dt-1","titleEn":"Digital Transformation in Sudan: Reality & Aspirations","titleAr":"التحول الرقمي في السودان: الواقع والمأمول","authorEn":"Dr. Mustafa Ahmed Ali","authorAr":"د. مصطفى أحمد علي","abstractEn":"Presented on Day 1 of the August 10, 2024 Digital Transformation Conference.","abstractAr":"ورقة عمل اليوم الأول — مؤتمر مايكرولاند للتحول الرقمي في السودان."},{"id":"paper-dt-2","titleEn":"Information Technology Revolution in the Healthcare Sector","titleAr":"ثورة التقنية المعلوماتية في القطاع الصحي","authorEn":"Dr. Mona Omar Adam","authorAr":"د. منى عمر آدم","abstractEn":"Presented on Day 1 covering health information systems and digital readiness.","abstractAr":"ورقة عمل اليوم الأول حول التحول الرقمي في القطاع الصحي."},{"id":"paper-dt-3","titleEn":"Challenges of Education & Training in the Era of Digitization and AI","titleAr":"تحديات التعليم والتدريب في عصر الرقمنة والذكاء الاصطناعي","authorEn":"Dr. Amin Ali","authorAr":"د. أمين علي","abstractEn":"Presented on Day 1 examining education resilience and AI integration.","abstractAr":"ورقة عمل اليوم الأول حول تحديات التعليم والتدريب في عصر الذكاء الاصطناعي."},{"id":"paper-dt-4","titleEn":"Cybersecurity & Information Systems Protection","titleAr":"الأمن السيبراني وحماية نظم المعلومات","authorEn":"Dr. Fatima Mohamed Osman","authorAr":"د. فاطمة محمد عثمان","abstractEn":"Presented on Day 1 covering cybersecurity frameworks and legal safeguards.","abstractAr":"ورقة عمل اليوم الأول حول الأمن السيبراني والتشريعات الرقمية."},{"id":"paper-dt-5","titleEn":"Smart Livestock Production for Sustainable Development","titleAr":"الإنتاج الحيواني الذكي","authorEn":"Dr. Talal Mirghani Abdelnour","authorAr":"د. طلال ميرغني عبدالنور","abstractEn":"Presented on Day 1 covering smart agriculture and livestock technologies.","abstractAr":"ورقة عمل اليوم الأول حول توظيف التقنيات الحديثة في الإنتاج الحيواني والزراعي."}]'::jsonb, '[]'::jsonb, '["/media/official/training_launch_koorasudan.jpg","/media/official/microland_fb_banner.jpg","/media/official/karary_workshop_official.jpg"]'::jsonb, 'Documented August 2024 Digital Transformation Conference featuring 5 Day-1 scientific papers and additional Day-2 tracks across Health, Education, Agriculture, and Cybersecurity.', 'ناقش المؤتمر خمس أوراق علمية في يومه الأول وأوراقاً إضافية في يومه الثاني عبر قطاعات الصحة والتعليم والزراعة والثروة الحيوانية والأمن السيبراني.', '', '', 300, 0, 'Completed', FALSE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.events (id, slug, section, title_en, title_ar, description_en, description_ar, event_type, category_id, category_slug, is_conference, cover_image, video_url, livestream_url, event_date, display_date_en, display_date_ar, start_time, end_time, location_en, location_ar, map_url, organizer_en, organizer_ar, agenda, papers, attachments, gallery, outcomes_en, outcomes_ar, recommendations_en, recommendations_ar, capacity, registered_count, status, is_hidden) VALUES ('ev-dongola-ministry-production-training', 'northern-state-ministry-of-production-digital-transformation-training-dongola', 'micro_land_group', 'Dongola / Northern State: Ministry of Production & Economic Resources Digital Transformation Training', 'دنقلا / الولاية الشمالية: دورات التحول الرقمي والإدارة الإلكترونية لوزارة الإنتاج والموارد الاقتصادية', 'Specialized executive and staff training programs delivered by MicroLand Training Center in cooperation with Qasr Al-Nada Commercial Works for senior and mid-level leaders and employees at the Ministry of Production and Economic Resources in Northern State (Dongola). Covered advanced executive computer applications, interactive decision tables, data protection, electronic ministry/department management, converting paper reports into smart data dashboards, plus Time Management and Teamwork courses. (Visual displayed from MicroLand Training Center’s official archive as no separate public event photo was archived.)', 'برامج تدريبية متخصصة نفذها مركز مايكرولاند للتدريب بالتعاون مع أعمال قصر الندى التجارية لصالح القيادات العليا والوسيطة والموظفين بوزارة الإنتاج والموارد الاقتصادية بالولاية الشمالية (دنقلا). شملت تطبيقات الحاسوب التنفيذية المتقدمة، جداول اتخاذ القرار التفاعلية، حماية وأمن البيانات، إدارة الوزارات والإدارات عبر الأنظمة الإلكترونية، وتحويل التقارير الورقية إلى لوحات بيانات ذكية، إلى جانب دورات إدارة الوقت والعمل الجماعي. (تُعرض صورة أرشيفية رسمية من مركز مايكرولاند لعدم توفر صورة مستقلة منشورة للدورة).', 'Training Courses', 'cat-training', 'training-courses', FALSE, '/media/official/microland_sustainable_training.jpg', '', '', '2024-05-10', 'Northern State Training Archive · Dongola', 'أرشيف تدريب الولاية الشمالية · دنقلا', '09:00', '15:00', 'Ministry of Production & Economic Resources, Dongola, Northern State', 'وزارة الإنتاج والموارد الاقتصادية · دنقلا، الولاية الشمالية', '', 'MicroLand Training Center × Qasr Al-Nada Commercial Works', 'مركز مايكرولاند للتدريب × أعمال قصر الندى التجارية', '[]'::jsonb, '[]'::jsonb, '[]'::jsonb, '["/media/official/microland_sustainable_training.jpg","/media/official/training_launch_koorasudan.jpg"]'::jsonb, 'Enabled senior/mid-level Ministry leadership in Dongola to adopt electronic management systems, data protection practices, and smart reporting dashboards.', 'تأهيل القيادات العليا والوسيطة والموظفين بالوزارة في الولاية الشمالية على الأنظمة الإلكترونية ولوحات البيانات الذكية وإدارة الوقت والعمل الجماعي.', '', '', 150, 0, 'Completed', FALSE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.event_sponsors (id, event_id, name_en, name_ar, tier_en, tier_ar, website_url, logo_url) VALUES ('sp-qasr-alnada-northern', 'ev-dongola-ministry-production-training', 'Qasr Al-Nada Commercial Works', 'أعمال قصر الندى التجارية', 'Implementing Partner', 'شريك تنفيذي', '', '') ON CONFLICT (id) DO NOTHING;
INSERT INTO public.news (id, slug, section, title_en, title_ar, subtitle_en, subtitle_ar, content_en, content_ar, content_type, category_en, category_ar, cover_image, gallery, video_url, author_name, tags, status, published_at, is_hidden) VALUES ('news-liqaa-alwafa-2026', 'liqaa-alwafa-colonel-ibrahim-ahmed-adam-2026', 'micro_land_group', 'Meeting of Loyalty: Eng. Nizar Hassan Honors Mentor Col. Staff Ibrahim Ahmed Adam', '"لقاء الوفاء.. حين تلتقي القيادة بالتلميذ" — منشور الصفحة الرسمية لتكريم سعادة العقيد الركن إبراهيم أحمد آدم', 'Published on Eng. Nizar Hassan official Facebook page (Friday, Nov 27, 2026 — 13:30)', 'منشور الصفحة الرسمية للمدرب المهندس نزار حسن حسين بتاريخ الجمعة 27 نوفمبر 2026', 'In a moving Facebook message published on Friday, November 27, 2026, Eng. Nizar Hassan Hussein reflected on reuniting with Col. Staff Ibrahim Ahmed Adam, honoring his lasting impact as a teacher, commander, and role model in leadership, discipline, and character building.', 'لقاء الوفاء.. حين تلتقي القيادة بالتلميذ، ويعود الطالب ليقول لمعلمه: ما زلنا نحمل أثرك فينا. بعض الرجال لا تنتهي علاقتنا بهم بانتهاء سنوات الدراسة أو العمل، بل يظلون حاضرين في الذاكرة بما غرسوه فينا من علمٍ وقيمٍ وانضباط، وبما قدموه من توجيهٍ ورعاية. إلى سعادة العقيد الركن إبراهيم أحمد آدم كنتَ خيرَ معلم، وخيرَ قائد، وخيرَ دليل. تعلمنا منك أن القيادة مسؤولية، وأن الانضباط قيمة، وأن صناعة الرجال لا تكون بالكلمات وحدها، بل بالقدوة والمواقف. اليوم، ونحن نلتقي مجدداً، لا يسعني إلا أن أقول لك: شكراً بحجم الأثر الذي تركته في نفوسنا، ووفاءً يليق بمقامك وتاريخك.', 'Group News', 'Official Page Posts', 'منشورات الصفحة الرسمية', '/media/official/liqaa_alwafa_1_2026.jpg', '["/media/official/liqaa_alwafa_1_2026.jpg","/media/official/liqaa_alwafa_2_2026.jpg"]'::jsonb, '', 'Eng. Nizar Hassan Hussein', '["Facebook","LiqaaAlwafa","Leadership","2026"]'::jsonb, 'Published', '2026-11-27', FALSE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.news (id, slug, section, title_en, title_ar, subtitle_en, subtitle_ar, content_en, content_ar, content_type, category_en, category_ar, cover_image, gallery, video_url, author_name, tags, status, published_at, is_hidden) VALUES ('news-youth-skills-digital-health-2025', 'world-youth-skills-day-and-digital-health-lecture-2025', 'micro_land_conferences', 'MicroLand Director Leads AI Workshop at World Youth Skills Day & Lectures on Digital Health in Omdurman', 'المدير العام لمركز مايكرولاند يشارك في اليوم العالمي لمهارات الشباب ويقدم محاضرة "الصحة الرقمية" بأم درمان (يوليو 2025)', 'Two major July 2025 events at Ministry of Youth & Sports Khartoum and Al-Qasr Al-Malaki Hall Omdurman', 'فعاليتان رائدتان في 15 و16 يوليو 2025 بوزارة الشباب والرياضة بالخرطوم وصالة القصر الملكي بأم درمان', 'On July 15, 2025, Eng. Nizar Hassan Hussein contributed AI and digital skills insights at World Youth Skills Day (8th Youth Media Forum) at Khartoum State Ministry of Youth and Sports in the presence of Minister Awad Hamed Ahmed. On July 16, 2025, he delivered a specialized lecture titled Digital Health at Al-Qasr Al-Malaki Hall in Omdurman for the Youth Health Promotion and Disaster Reduction Project.', 'شارك المهندس نزار حسن حسين المدير العام لمركز مايكرولاند للتدريب في فعاليتين رائدتين بولاية الخرطوم خلال يوليو 2025: الأولى بتاريخ 15 يوليو بمقر وزارة الشباب والرياضة بالولاية بمناسبة اليوم العالمي لمهارات الشباب 2025 والملتقى الإعلامي الشبابي الثامن بحضور معالي الوزير الأستاذ عوض حامد أحمد، حيث قدم ورشة الذكاء الاصطناعي والمهارات الرقمية؛ والثانية بتاريخ 16 يوليو بصالة القصر الملكي بأم درمان ضمن المشروع الشبابي لتعزيز الصحة ودرء الكوارث، حيث قدم محاضرة "الصحة الرقمية" أمام ممثلي وزارتي الصحة والشباب وقيادات القوات المسلحة السودانية ومنظمات المجتمع المدني.', 'Group News', 'Youth & Digital Health', 'الشباب والصحة الرقمية', '/media/official/youth_skills_digital_health_2025.jpg', '["/media/official/youth_skills_digital_health_2025.jpg"]'::jsonb, '', '5Minute News · MicroLand Editorial', '["YouthSkillsDay","DigitalHealth","Khartoum","Omdurman"]'::jsonb, 'Published', '2025-07-20', FALSE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.news (id, slug, section, title_en, title_ar, subtitle_en, subtitle_ar, content_en, content_ar, content_type, category_en, category_ar, cover_image, gallery, video_url, author_name, tags, status, published_at, is_hidden) VALUES ('news-digital-awareness-campaign-2025', 'microland-digital-awareness-deepfake-campaign-april-2025', 'micro_land_group', 'MicroLand Digital Awareness Campaign Tackles Deepfakes & Cyber Safety in Khartoum', 'حملة مايكرولاند للوعي الرقمي ومكافحة التزييف العميق بالخرطوم (200+ برنامج و75 ألف متدرب)', 'Published April 30, 2025 — Asdaa Sudania coverage with Eng. Ismail Babiker', 'نُشر في أصداء سودانية بتاريخ 30 أبريل 2025 بمشاركة المهندس إسماعيل بابكر', 'MicroLand Training Center highlighted its Khartoum Digital Awareness Campaign addressing safe internet habits, cybersecurity protection, verifying links and social media content, and countering AI deepfakes and disinformation, building on its track record of 200+ training programs and 75,000+ graduates.', 'سلطت تغطية أصداء سودانية بتاريخ 30 أبريل 2025 الضوء على حملة مايكرولاند للوعي الرقمي بالخرطوم بمشاركة المهندس إسماعيل بابكر، والتي دعت إلى تبني الممارسات الصحيحة في استخدام التطبيقات والإنترنت ومواجهة التهديدات السيبرانية والتزييف العميق والمعلومات المضللة، استناداً إلى مسيرة المركز في تنفيذ أكثر من 200 برنامج تدريبي وتخريج ما يزيد عن 75,000 متدرب في مختلف المجالات التقنية والإدارية.', 'Initiative', 'Digital Literacy', 'الوعي الرقمي والأمن السيبراني', '/media/official/digital_awareness_campaign_2025.jpg', '["/media/official/digital_awareness_campaign_2025.jpg"]'::jsonb, '', 'Eng. Ismail Babiker · Asdaa Sudania', '["DigitalAwareness","Deepfake","CyberSecurity","MicroLand"]'::jsonb, 'Published', '2025-04-30', FALSE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.news (id, slug, section, title_en, title_ar, subtitle_en, subtitle_ar, content_en, content_ar, content_type, category_en, category_ar, cover_image, gallery, video_url, author_name, tags, status, published_at, is_hidden) VALUES ('news-republic-esports-2026', 'republic-of-sudan-esports-championship-2026-launched', 'sudan_esports', 'Sudanese Esports Federation Launches Republic of Sudan E-Sports Championship No. (1) 2026', 'انطلاق بطولة الجمهورية السودانية للرياضات الإلكترونية 2026 تحت شعار "تلعب باحتراف.. تنافس بشرف.. نصنع المستقبل"', 'Officially inaugurated November 25, 2026 at Omdurman Cultural Center with Federal Ministry of Youth & Sports supervision across 8 competitive games.', 'دُشّنت رسمياً في المركز الثقافي بأم درمان في 25 نوفمبر 2026 بإشراف وزارة الشباب والرياضة الاتحادية وبمشاركة في 8 ألعاب إلكترونية.', 'Shared via Eng. Nizar Hassan Hussein Ahmed’s official page alongside Citizen SD, Alhudhud Press, and SudaNews reports, the Sudanese Esports Federation inaugurated the first edition of the Republic of Sudan E-Sports Championship 2026 at Omdurman Cultural Center.

Registration opened on November 5, 2026, qualifiers began November 15, 2026, and the formal launch took place on November 25, 2026 in the presence of Federal Minister of Youth & Sports Prof. Ahmed Adam Ahmed and Federation President Eng. Nizar Hassan Hussein Ahmed, covering 8 titles including FIFA, PUBG Mobile, Mobile Legends, Chess, and Call of Duty.', 'شهد المركز الثقافي بأم درمان في 25 نوفمبر 2026 التدشين الرسمي للنسخة الأولى من بطولة الجمهورية السودانية للرياضات الإلكترونية 2026 تحت شعار "تلعب باحتراف.. تنافس بشرف.. نصنع المستقبل"، بحضور وزير الشباب والرياضة الاتحادي البروفيسور أحمد آدم أحمد ورئيس الاتحاد السوداني للرياضات الإلكترونية المهندس نزار حسن حسين أحمد.

انطلقت مراحل التسجيل في 5 نوفمبر والتصفيات في 15 نوفمبر 2026 عبر 8 ألعاب إلكترونية أبرزها FIFA وPUBG Mobile وMobile Legends والشطرنج وCall of Duty، مستهدفة أكثر من 10 آلاف مشارك ومشاركة من الولايات والجامعات والأندية.', 'Official Announcement', 'Sudan Esports', 'بطولة الجمهورية', '/media/official/republic_championship_meeting_hudhud.jpg', '["/media/official/republic_championship_meeting_hudhud.jpg","/media/official/republic_esports_championship_2026.jpg","/media/official/republic_championship_sudanews.jpg"]'::jsonb, '', 'Sudan Esports Media Desk', '["Sudan Esports","Republic Championship 2026","Omdurman"]'::jsonb, 'Published', '2026-11-26', FALSE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.news (id, slug, section, title_en, title_ar, subtitle_en, subtitle_ar, content_en, content_ar, content_type, category_en, category_ar, cover_image, gallery, video_url, author_name, tags, status, published_at, is_hidden) VALUES ('news-sudan-food-expo-2026', 'microland-academy-pavilion-sudan-food-expo-2026', 'micro_land_conferences', 'MicroLand Academy Pavilion Showcased at Khartoum International Fair (Sudan Expo Food 2026)', 'جناح أكاديمية مايكرولاند للتدريب والجامعة التكنولوجية يشارك في معرض الخرطوم الدولي (سودان إكسبو فود 2026)', 'Published on Eng. Nizar Hassan Hussein Ahmed’s Facebook page featuring on-site media interview with journalist Mohamed Ishag at Burri Fairgrounds.', 'تغطية منشورة على الصفحة الرسمية للمهندس نزار حسن حسين لفعاليات جناح أكاديمية مايكرولاند بمعرض الخرطوم الدولي ببري بالتعاون مع الجامعة التكنولوجية.', 'Documented directly on Eng. Nizar Hassan Hussein Ahmed’s official Facebook reels (/reel/1695318328978796/), MicroLand Academy for Training and Sports/Esports hosted visitors and youth delegates at Khartoum International Fair during Sudan Food Expo 2026 in Burri.

In a field interview with journalist Mohamed Ishag alongside University of Technology Sudan representation, the booth highlighted M.L.A.S.E.S training tracks and digital youth programs.', 'وثّقت الصفحة الرسمية للمهندس نزار حسن حسين أحمد مشاركة جناح أكاديمية مايكرولاند للتدريب في فعاليات معرض الخرطوم الدولي (سودان إكسبو فود 2026) بأرض المعارض ببري، ضمن جناح الجامعة التكنولوجية (السودان) وبمشاركة الإعلامي محمد إسحاق.

استعرض الجناح مسارات الأكاديمية في التدريب الرياضي والرياضات الإلكترونية وشعار "نصنع الأبطال ونبني المستقبل" أمام زوار المعرض والمشاركين.', 'Official Announcement', 'Exhibitions', 'المعارض', '/media/official/sudan_food_expo_2026_booth.jpg', '["/media/official/sudan_food_expo_2026_booth.jpg"]'::jsonb, 'https://www.facebook.com/reel/1695318328978796/', 'MicroLand Media Desk', '["Sudan Food Expo 2026","Khartoum International Fair","University of Technology"]'::jsonb, 'Published', '2026-11-18', FALSE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.news (id, slug, section, title_en, title_ar, subtitle_en, subtitle_ar, content_en, content_ar, content_type, category_en, category_ar, cover_image, gallery, video_url, author_name, tags, status, published_at, is_hidden) VALUES ('news-mlases-academy-2026', 'microland-academy-for-sports-and-esports-omdurman', 'micro_land_group', 'MicroLand Academy for Sports and Esports (M.L.A.S.E.S) Highlights 2026 Impact Track', 'أكاديمية مايكرولاند للرياضة والرياضة الإلكترونية (M.L.A.S.E.S) تقود مسار "من الفاعلية إلى قوة التأثير ٢٠٢٦م"', 'Based in Omdurman - Khartoum under the motto "We Make Champions & Build the Future", supporting youth festivals and national esports training.', 'مقرها أم درمان - الخرطوم تحت شعار "نصنع الأبطال ونبني المستقبل"، وشريك تنظيمي لمهرجانات الشباب وتأهيل المواهب.', 'Featured directly on Eng. Nizar Hassan Hussein Ahmed’s official page, MicroLand Academy for Sports and Esports (M.L.A.S.E.S) operates from Omdurman - Khartoum with verified institutional channels (info@micro-land.com · 0129183620 · 0122076766).

Together with MicroLand Training Center (established 2018) and the Sudanese Esports Federation, the academy co-organized the MicroLand Esports & Anime Festival and supports youth competitive readiness.', 'ضمن مسار التطوير المؤسسي الذي تبرزه الصفحة الرسمية للمهندس نزار حسن حسين أحمد تحت شعار "من الفاعلية إلى قوة التأثير ٢٠٢٦م"، تواصل أكاديمية مايكرولاند للرياضة والرياضة الإلكترونية (M.L.A.S.E.S) بأم درمان - الخرطوم برامجها تحت شعار "نصنع الأبطال ونبني المستقبل".

تتولى الأكاديمية دعم التأهيل الشبابي والمشاركة في تنظيم مهرجانات وبطولات الرياضات الإلكترونية بالتنسيق مع مركز مايكرولاند للتدريب والاتحاد السوداني للرياضات الإلكترونية.', 'Group News', 'Initiatives', 'الأكاديمية والمبادرات', '/media/official/microland_esports_academy_banner.jpg', '["/media/official/microland_esports_academy_banner.jpg","/media/official/microland_fb_banner.jpg","/media/official/nizar_fb_portrait.jpg"]'::jsonb, '', 'MicroLand Editorial', '["M.L.A.S.E.S","MicroLand Group","Omdurman"]'::jsonb, 'Published', '2026-10-15', FALSE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.news (id, slug, section, title_en, title_ar, subtitle_en, subtitle_ar, content_en, content_ar, content_type, category_en, category_ar, cover_image, gallery, video_url, author_name, tags, status, published_at, is_hidden) VALUES ('news-tv-media-outreach-2026', 'khartoum-tv-zarqaa-tv-esports-league-sudan-saudi-2026', 'sudan_esports', 'Official Page Reels: Khartoum TV & Al-Zarqaa TV Briefings, Junior Squad Launch & Sudan–Saudi Dialogue', 'رصد مقاطع الصفحة الرسمية: استضافة قناة الخرطوم وقناة الزرقاء، انطلاق فريق الناشئين، والتواصل السوداني السعودي', 'Published on facebook.com/nazarhassanhessan and MicroLand Academy reels covering national esports development, youth training, and regional outreach.', 'أبرز المشاركات الإعلامية والميدانية المنشورة على صفحة المدرب المهندس نزار حسن حسين وصفحة أكاديمية مايكرولاند.', 'Published video reels from Eng. Nizar Hassan Hussein Ahmed’s official profile and MicroLand Academy document multiple outreach milestones:

- **Khartoum TV Studio Interview**: Addressing Sudan’s esports landscape, the Sudanese Esports Federation roadmap, and the Sudanese Esports League.
- **Al-Zarqaa TV Feature**: Carrying the banner "Building Competencies & Building the Future" (#قناة_الزرقاء).
- **Sudan–Saudi Brotherhood & Academy Appreciation**: Joint encounter with Saudi media personality and businessman Khalid Al-Olayan.
- **MicroLand Junior Academy Kickoff**: First field training whistle in Omdurman led by Coach Mohamed Zakaria under "From Omdurman Soil to the World".', 'توثق مقاطع الفيديو (Reels) المنشورة على الصفحة الرسمية للمهندس نزار حسن حسين وأكاديمية مايكرولاند عدداً من المحطات الميدانية والإعلامية:

- **استضافة قناة الخرطوم الفضائية:** حوار تلفزيوني حول واقع الرياضات الإلكترونية والدوري السوداني للرياضات الإلكترونية ورؤية تمكين الشباب.
- **ظهور قناة الزرقاء:** تغطية برامج بناء القدرات وتأهيل الشباب تحت شعار "نصنع الكفاءات ونبني المستقبل".
- **التواصل السوداني السعودي:** لقاء ورسالة تقدير من الإعلامي ورجل الأعمال السعودي خالد العليان لأكاديمية مايكرولاند.
- **انطلاق تمارين فريق الناشئين بأم درمان:** تدشين التمارين الميدانية لفرق الناشئين بإشراف الكوتش محمد زكريا تحت شعار "من تراب أمدرمان إلى الحلم".', 'Group News', 'Media & Outreach', 'التغطيات الإعلامية', '/media/official/khartoum_tv_esports_interview.jpg', '["/media/official/khartoum_tv_esports_interview.jpg","/media/official/sudan_saudi_esports_meeting.jpg","/media/official/microland_esports_academy_banner.jpg"]'::jsonb, 'https://www.facebook.com/reel/1154213397062594/', 'MicroLand Editorial', '["Khartoum TV","Al-Zarqaa TV","Sudan Esports League","Academy"]'::jsonb, 'Published', '2026-09-20', FALSE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.news (id, slug, section, title_en, title_ar, subtitle_en, subtitle_ar, content_en, content_ar, content_type, category_en, category_ar, cover_image, gallery, video_url, author_name, tags, status, published_at, is_hidden) VALUES ('news-khartoum-labor-partnership-2026', 'khartoum-human-development-council-microland-partnership-2026', 'micro_land_group', 'Khartoum High Council for Human Development & Labor and MicroLand Plan Joint Digital & Reconstruction Training', 'المجلس الأعلى للتنمية البشرية والعمل بولاية الخرطوم ومركز مايكرولاند للتدريب يبحثان برامج التحول الرقمي وإعادة الإعمار (يوليو 2026)', 'July 9–10, 2026 executive session between Eng. Nizar Hassan Hussein, Eng. Zannoun El-Amin Abdelrahman, and Secretary-General Prof. Zulfiqar Ali Mohamed.', 'جلسة عمل مشتركة في 9 يوليو 2026 لتأهيل الشباب والمرأة في التكنولوجيا والتحول الرقمي والتدريب المهني وصيانة المنشآت.', 'On July 9–10, 2026, Prof. Zulfiqar Ali Mohamed (Secretary-General of the Khartoum State High Council for Human Development & Labor) hosted MicroLand Training Center General Manager Eng. Nizar Hassan Hussein Ahmed and Eng. Zannoun El-Amin Abdelrahman alongside Capacity Building and Partnerships officials.

The meeting focused on expanding joint private-sector training in vocational trades, technology, digital transformation, youth/women empowerment, entrepreneurship, and facility maintenance and rehabilitation supporting post-war reconstruction.', 'استقبل الأمين العام للمجلس الأعلى للتنمية البشرية والعمل بولاية الخرطوم الأستاذ ذو الفقار علي محمد مدير مركز مايكرولاند للتدريب المهندس نزار حسن حسين أحمد برفقة المهندس ذو النون الأمين عبد الرحمن، وبحضور أمين أمانة بناء القدرات ومدير الشراكات.

بحث الاجتماع تنفيذ برامج تدريبية نوعية في التدريب المهني والتكنولوجيا والتحول الرقمي، وتمكين الشباب والمرأة وريادة الأعمال، وتأهيل وصيانة المنشآت المتأثرة بالحرب دعماً لجهود إعادة الإعمار.', 'Partnership', 'Partnerships', 'الشراكات', '/media/official/microland_sustainable_training.jpg', '["/media/official/microland_sustainable_training.jpg","/media/official/nizar_fb_portrait.jpg"]'::jsonb, '', 'MicroLand Group', '["Khartoum State","Human Development","Partnerships","July 2026"]'::jsonb, 'Published', '2026-07-10', FALSE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.news (id, slug, section, title_en, title_ar, subtitle_en, subtitle_ar, content_en, content_ar, content_type, category_en, category_ar, cover_image, gallery, video_url, author_name, tags, status, published_at, is_hidden) VALUES ('news-esports-festival-official', 'microland-esports-anime-festival-omdurman-coverage', 'sudan_esports', 'Official Press Coverage: MicroLand Esports & Anime Festival in Omdurman', 'تغطية رسمية: مهرجان مايكرولاند للرياضات الإلكترونية والأنمي بقصر الشباب والأطفال بأم درمان', 'Jointly organized by Sudanese Esports Federation and MicroLand Academy with Federal Youth & Sports Ministry participation.', 'تنظيم مشترك بين الاتحاد السوداني للرياضات الإلكترونية وأكاديمية مايكرولاند بحضور وزير الشباب والرياضة الاتحادي.', 'Hosted at the Youth & Children Palace in Omdurman, the MicroLand Esports & Anime Festival brought together competitive esports, anime culture, and youth innovation in coordination with the Sudanese Esports Federation and the Federal Ministry of Youth & Sports.

Official photos from Koora Sudan and Al-Manasa Al-Sudaniah are documented in the Sudan Esports track.', 'أُقيمت فعاليات ختام مهرجان مايكرولاند للرياضات الإلكترونية والأنمي بقصر الشباب والأطفال بأم درمان بتعاون مشترك بين الاتحاد السوداني للرياضات الإلكترونية وأكاديمية ومركز مايكرولاند للتدريب، وبحضور وزير الشباب والرياضة الاتحادي البروفيسور أحمد آدم أحمد وقيادات الولاية.

الصور المنشورة موثقة مباشرة من التغطيات الصحفية الرسمية للمهرجان.', 'Official Announcement', 'Sudan Esports', 'الرياضات الإلكترونية', '/media/official/esports_festival_almanasa.jpg', '["/media/official/esports_festival_almanasa.jpg","/media/official/esports_festival_koorasudan.jpg","/media/official/sudan_esports_minister.jpg"]'::jsonb, '', 'Sudan Esports Media Desk', '["Sudan Esports","Festival","Omdurman"]'::jsonb, 'Published', '2026-07-07', FALSE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.news (id, slug, section, title_en, title_ar, subtitle_en, subtitle_ar, content_en, content_ar, content_type, category_en, category_ar, cover_image, gallery, video_url, author_name, tags, status, published_at, is_hidden) VALUES ('news-dongola-sada-alshamal-2026', 'dongola-sada-alshamal-iftar-and-microland-partnerships-2026', 'micro_land_group', 'MicroLand Delegation Joins Northern State Leadership at Sada Al-Shamal Annual Evening in Dongola', 'أسرة مركز مايكرولاند للتدريب بقيادة المهندس نزار حسن تحل ضيف شرف على أمسية وإفطار "صدى الشمال" بدنقلا (9 مارس 2026)', 'Sponsored by Standards Sector Dongola and attended by Northern State Youth, Sports, Culture & Media leaders to advance digital & development partnerships.', 'فعالية برعاية قطاع المواصفات والمقاييس بدنقلا وبمشاركة الأمينين العامين للشباب والرياضة والثقافة والإعلام لطرح تفاهمات مشروعات تنموية ورقمية.', 'In a Ramadan evening held on March 9, 2026 in Dongola, Northern State, Sada Al-Shamal Center for Media Production & Creativity organized its annual gathering sponsored by Abdelazim Ismail (Director of Sudanese Standards & Metrology Organization, Dongola Sector).

High-level attendees included Maj. Gen. Dr. Abdelrahman Fageeri (Secretary-General, Supreme Council for Youth & Sports), Al-Baqer Okasha (Secretary-General, Supreme Council for Culture & Media), Prof. Adel Ismail, Abdelmajid Mohamed Abdelmajid, Culture Director Taqua Badawi, Mahira Theater troupe, and Sudan Radio & TV personnel, alongside an honoring tribute to former Culture Director Mansour Ezzeldin.

Attending as Guest of Honor, the MicroLand Training Center delegation led by Eng. Nizar Hassan Hussein (Digital Transformation Ambassador) contributed a technical and training dimension and initiated preliminary understandings for upcoming media, training, and development initiatives in Northern State.', 'في ليلة رمضانية بمدينة دنقلا بالولاية الشمالية يوم 9 مارس 2026، نظم مركز صدى الشمال للإنتاج الإعلامي والإبداع إفطاره السنوي برعاية الأستاذ عبد العظيم إسماعيل مدير الهيئة السودانية للمواصفات والمقاييس قطاع دنقلا، وحضور اللواء الركن د. عبد الرحمن فقيري الأمين العام للمجلس الأعلى للشباب والرياضة، والأستاذ الباقر عكاشة الأمين العام للمجلس الأعلى للثقافة والإعلام، والبروفيسور عادل إسماعيل والأستاذ عبد المجيد محمد عبد المجيد والأستاذة تقوى بدوي مديرة إدارة الثقافة وأسرة مسرح مهيرة ومنسوبي الإذاعة والتلفزيون.

وحلّت أسرة مركز مايكرولاند للتدريب بقيادة المهندس نزار حسن حسين (سفير التحول الرقمي) ضيف شرف على الأمسية، مما أضفى بُعداً تقنياً وتدريبياً على اللقاء الذي شهد تكريم الأستاذ منصور عز الدين وطرح تفاهمات واتفاقيات مبدئية لتنفيذ مشروعات إعلامية وتدريبية وتنموية بالولاية الشمالية.', 'Partnership', 'Dongola & Northern State', 'فعاليات دنقلا والشمالية', '/media/official/dongola_sada_alshamal_2026.jpg', '["/media/official/dongola_sada_alshamal_2026.jpg"]'::jsonb, '', 'MicroLand Editorial', '["Dongola","Northern State","Sada Al-Shamal","Digital Transformation"]'::jsonb, 'Published', '2026-03-09', FALSE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.news (id, slug, section, title_en, title_ar, subtitle_en, subtitle_ar, content_en, content_ar, content_type, category_en, category_ar, cover_image, gallery, video_url, author_name, tags, status, published_at, is_hidden) VALUES ('news-drone-conf-2026', 'microland-peaceful-drones-conference-january-2026', 'micro_land_conferences', 'MicroLand Documents Conference on Drones for Peaceful Purposes & Technical Sciences (January 27–29, 2026)', 'توثيق مؤتمر مايكرولاند لطائرات الدرون للأغراض السلمية والعلوم التقنية - 27 إلى 29 يناير 2026', 'Held in Khartoum in partnership with the High Council for Strategy & Information and sponsored by Sylva Multi Activities.', 'مؤتمر علمي وتقني بالخرطوم بالشراكة مع المجلس الأعلى للاستراتيجية والمعلومات ورعاية سيلفا للأنشطة المتعددة مع توثيق الصور الرسمية.', 'Held on January 27–29, 2026 in Khartoum, the MicroLand Conference on Drones for Peaceful Purposes & Technical Sciences brought together ministers, academics, researchers, and innovators to discuss peaceful civil UAV applications, reconstruction, and technical sciences.

Official press photography from Al-Youm Al-Tali, Al-Nilin, Sudan Akhbar, and Koora Sudan is now archived directly inside MicroLand Nexus.', 'انعقد مؤتمر مايكرولاند لطائرات الدرون للأغراض السلمية والعلوم التقنية بالخرطوم خلال الفترة من 27 إلى 29 يناير 2026 بالشراكة مع المجلس الأعلى للاستراتيجية والمعلومات بولاية الخرطوم ورعاية شركة سيلفا للأنشطة المتعددة.

تضم المنصة صوراً حقيقية من الجلسات الختامية والمعرض المصاحب الموثقة في الصحافة الرسمية السودانية.', 'Group News', 'Conferences', 'المؤتمرات', '/media/official/drone_conf_closing_sudanakhbar.jpg', '["/media/official/drone_conf_alyoumaltali.jpg","/media/official/drone_conf_closing_sudanakhbar.jpg","/media/official/drone_conf_koorasudan.jpg"]'::jsonb, '', 'MicroLand Conferences Office', '["Drones","Technical Sciences","January 2026"]'::jsonb, 'Published', '2026-01-30', FALSE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.news (id, slug, section, title_en, title_ar, subtitle_en, subtitle_ar, content_en, content_ar, content_type, category_en, category_ar, cover_image, gallery, video_url, author_name, tags, status, published_at, is_hidden) VALUES ('news-nexus-launch', 'microland-launches-nexus-digital-gateway', 'micro_land_group', 'MicroLand Group Unveils MicroLand Nexus Corporate Digital Gateway', 'مجموعة مايكرولاند تطلق منصة MicroLand Nexus الرقمية الموحدة', 'Documenting leadership milestones, training impact since 2018, conferences, and upcoming events.', 'البوابة المؤسسية لتوثيق القيادة والإنجازات والمؤتمرات والفعاليات والمركز الإعلامي.', 'MicroLand Group has launched MicroLand Nexus to connect visitors, trainees, institutions, and media partners with verified announcements, leadership profiles, and event archives.

The platform preserves MicroLand Training Center’s journey since its founding in 2018 alongside a structured calendar for upcoming summits, workshops, and training programs.', 'أطلقت مجموعة مايكرولاند منصة MicroLand Nexus لتكون البوابة الرقمية الرسمية التي توثق مسيرة المجموعة ومركز مايكرولاند للتدريب منذ تأسيسه عام 2018، وتستعرض المؤتمرات والفعاليات والأخبار الرسمية.

توفر المنصة أرشيفاً تفاعلياً للمؤتمرات والأنشطة إلى جانب لوحة تحكم متكاملة للمشرفين لنشر الفعاليات والأخبار والوسائط.', 'Official Announcement', 'Corporate', 'أخبار المجموعة', '/media/official/drone_conf_koorasudan.jpg', '[]'::jsonb, '', 'MicroLand Editorial', '["MicroLand Nexus","Corporate","Archive"]'::jsonb, 'Published', '2026-01-20', FALSE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.news (id, slug, section, title_en, title_ar, subtitle_en, subtitle_ar, content_en, content_ar, content_type, category_en, category_ar, cover_image, gallery, video_url, author_name, tags, status, published_at, is_hidden) VALUES ('news-karary-first-scientific-forum-2025', 'karary-university-microland-first-scientific-forum-2025', 'micro_land_conferences', 'Karary University & MicroLand Training Center Hold Three-Day First Scientific Forum & Hands-On Workshops (June 28–30, 2025)', 'كلية علوم الحاسوب بجامعة كرري ومركز مايكرولاند للتدريب يقيمان الملتقى العلمي الأول وورش البرمجة والشبكات (28-30 يونيو 2025)', 'Concluding alongside the 10th graduating class featuring training in computer maintenance, CCTV, networking, cybersecurity, AI, and cloud computing.', 'تزامن الملتقى مع ختام مناقشة مشاريع تخرج الدفعة العاشرة بمشاركة أوائل خريجي الأمن السيبراني ونظم المعلومات وهندسة البرمجيات.', 'From June 28 to June 30, 2025, the Faculty of Computer Science & Information Technology at Karary University collaborated with MicroLand Training Center to organize the First Scientific Forum alongside the 10th Cohort graduation project defenses.

Hands-on workshops and exhibitions covered computer programming & maintenance, network installation & CCTV surveillance cameras, printer maintenance & photography, plus specialist lectures on cybersecurity, artificial intelligence, cloud computing, digital economy, e-governance, and labor market readiness.', 'أقامت كلية علوم الحاسوب وتقانة المعلومات بجامعة كرري بالتعاون مع مركز مايكرولاند للتدريب الملتقى العلمي الأول خلال الفترة من 28 إلى 30 يونيو 2025 في ختام مناقشة مشاريع التخرج للدفعة العاشرة (وبينهم أول دفعة في الأمن السيبراني ونظم المعلومات وهندسة البرمجيات).

تضمن الملتقى ورشاً عملية ومعارض في برمجة وصيانة الحاسوب، تركيب الشبكات وكاميرات المراقبة، صيانة الطابعات والتصوير الفوتوغرافي، إلى جانب محاضرات متخصصة في الأمن السيبراني والذكاء الاصطناعي والحوسبة السحابية والاقتصاد الرقمي والحوكمة الإلكترونية ومهارات سوق العمل.', 'Group News', 'Academic Forums', 'الملتقيات العلمية', '/media/official/karary_workshop_official.jpg', '["/media/official/karary_workshop_official.jpg"]'::jsonb, '', 'MicroLand Academic Desk', '["Karary University","Workshops","June 2025","Cybersecurity","AI"]'::jsonb, 'Published', '2025-06-30', FALSE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.news (id, slug, section, title_en, title_ar, subtitle_en, subtitle_ar, content_en, content_ar, content_type, category_en, category_ar, cover_image, gallery, video_url, author_name, tags, status, published_at, is_hidden) VALUES ('news-training-courses-future-skills', 'microland-training-week-computer-basics-future-jobs-workshops', 'micro_land_group', 'MicroLand Training Center Core Courses & Workshops: Digital Transformation Week, Computer Basics & Future-Job Skills', 'سلسلة دورات وورش مركز مايكرولاند للتدريب: الأسبوع التدريبي الأضخم، أساسيات الحاسوب، ومهارات وظائف المستقبل', 'Published training portfolio covering open-access technical courses and workshops from MicroLand Training Center (Al-Souq Al-Arabi, Khartoum & Online).', 'حزمة البرامج التدريبية المفتوحة المعلنة عبر صفحات مركز مايكرولاند للتدريب لبناء قدرات الشباب في الحاسوب والتحول الرقمي.', 'Published across MicroLand Training Center’s pages and directories under General Manager Eng. Nizar Hassan Hussein Ahmed, the open training portfolio includes:

- **The Largest Training Week: Digital Transformation & Its Tools** — Intensive track covering Digital Transformation foundations, Cybersecurity, and Artificial Intelligence.
- **Workshop: Future of the Digital Planet & Top Future-Job Skills** — Career strategy session mapping AI and digital transformation demands.
- **Course: Computer Fundamentals & Applications** — Practical beginner training in hardware, operating systems, file management, and core workplace applications.', 'تُبرز صفحات مركز مايكرولاند للتدريب (الخرطوم — السوق العربي، عمارة الدهمشي والمنصة التفاعلية) حزمة الدورات والورش المتاحة للجمهور والطلاب بإشراف المهندس نزار حسن حسين أحمد، ومن أبرزها:

- **الأسبوع التدريبي الأضخم (التحول الرقمي وأدواته):** برنامج مكثف يغطي أساسيات التحول الرقمي والأمن السيبراني والذكاء الاصطناعي.
- **ورشة مستقبل الكرة الأرضية الرقمية وأفضل مهارات وظائف المستقبل:** ورشة استراتيجية لتوجيه الشباب نحو المهارات الأكثر طلباً في سوق العمل الرقمي.
- **دورة أساسيات الحاسوب وتطبيقاته:** برنامج تطبيقي لتأسيس المهارات الحاسوبية وأنظمة التشغيل وإدارة الملفات والتطبيقات المكتبية.', 'Group News', 'Training Courses', 'الدورات التدريبية', '/media/official/microland_fb_banner.jpg', '["/media/official/microland_fb_banner.jpg","/media/official/microland_sustainable_training.jpg","/media/official/training_launch_koorasudan.jpg"]'::jsonb, 'https://www.facebook.com/reel/1873119664120194/', 'MicroLand Training Center', '["Training Courses","Computer Fundamentals","Digital Transformation","Workshops"]'::jsonb, 'Published', '2025-04-15', FALSE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.news (id, slug, section, title_en, title_ar, subtitle_en, subtitle_ar, content_en, content_ar, content_type, category_en, category_ar, cover_image, gallery, video_url, author_name, tags, status, published_at, is_hidden) VALUES ('news-digital-transformation-2024', 'microland-digital-transformation-conference-august-2024', 'micro_land_conferences', 'MicroLand Digital Transformation Conference & Executive Digital Training Track', 'مؤتمر مايكرولاند للتحول الرقمي وبرامج تطوير الأداء الرقمي القيادي', 'Preserved under MicroLand Events & Conferences alongside Digital Education, Cybersecurity, and Karary University Tech Forums.', 'توثيق مؤتمر التحول الرقمي أغسطس 2024 والدورات التدريبية بالتعاون مع وزارة الشباب والرياضة وجامعة كرري.', 'MicroLand’s Digital Transformation Conference (August 2024) and joint executive training courses in Digital Transformation, Cybersecurity, and AI form a cornerstone of the platform’s institutional archive.

Records preserve verified conference documentation alongside official press imagery.', 'يمثل مؤتمر مايكرولاند للتحول الرقمي في أغسطس 2024 (تحت شعار من أجل مستقبل رقمي واعد) وبرامج تطوير الأداء الرقمي بالتعاون مع وزارة الشباب والرياضة وجامعة كرري ركيزة أساسية في أرشيف المجموعة.

يُحفظ هذا السجل وفق المعلومات والصور الموثقة من المواقع الرسمية والصحافة.', 'Achievement', 'Digital Transformation', 'التحول الرقمي', '/media/official/training_launch_koorasudan.jpg', '["/media/official/training_launch_koorasudan.jpg","/media/official/karary_workshop_official.jpg"]'::jsonb, '', 'MicroLand Archive Team', '["Digital Transformation","August 2024","Archive"]'::jsonb, 'Published', '2024-08-25', FALSE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.news (id, slug, section, title_en, title_ar, subtitle_en, subtitle_ar, content_en, content_ar, content_type, category_en, category_ar, cover_image, gallery, video_url, author_name, tags, status, published_at, is_hidden) VALUES ('news-dongola-ministry-production-training', 'northern-state-ministry-of-production-digital-transformation-training-dongola', 'micro_land_group', 'MicroLand & Qasr Al-Nada Deliver Digital Transformation & Executive Training for Northern State Ministry of Production', 'مايكرولاند وأعمال قصر الندى التجارية تنفذان برامج التحول الرقمي واللوحات الذكية لوزارة الإنتاج والموارد الاقتصادية بالولاية الشمالية', 'Specialized courses in Dongola for senior and mid-level leaders covering electronic governance, data security, smart dashboards, time management, and teamwork.', 'برامج تدريبية موجهة للقيادات العليا والوسيطة والموظفين بالولاية الشمالية في الإدارة الإلكترونية وتحويل التقارير الورقية إلى لوحات بيانات ذكية.', 'Documented in MicroLand Training Center’s institutional archives, MicroLand collaborated with Qasr Al-Nada Commercial Works to execute specialized digital transformation and capacity-building tracks for senior and mid-level leaders as well as staff at the Ministry of Production and Economic Resources in Northern State (Dongola).

The curriculum focused on advanced executive computer applications, interactive decision-making tables, information security and data protection, managing ministries and departments through electronic systems, transforming traditional paper reports into smart data dashboards, alongside workplace courses in Time Management and Teamwork.', 'وثّقت صفحات مركز مايكرولاند للتدريب تنفيذ برامج تدريبية متخصصة بالتعاون مع أعمال قصر الندى التجارية لقيادات وموظفي وزارة الإنتاج والموارد الاقتصادية بالولاية الشمالية (دنقلا).

ركز البرنامج التدريبي الموجه للقيادات العليا والوسيطة على تطبيقات الحاسوب التنفيذية المتقدمة، وجداول اتخاذ القرار التفاعلية، وحماية وأمن البيانات، وإدارة الوزارات والإدارات عبر الأنظمة الإلكترونية، وتحويل التقارير الورقية التقليدية إلى لوحات بيانات ذكية (Smart Dashboards)، إلى جانب دورات تطويرية للموظفين في إدارة الوقت والعمل الجماعي.', 'Group News', 'Training Courses', 'تدريب الولاية الشمالية', '/media/official/microland_sustainable_training.jpg', '["/media/official/microland_sustainable_training.jpg","/media/official/training_launch_koorasudan.jpg"]'::jsonb, '', 'MicroLand Training Center', '["Dongola","Northern State","Ministry of Production","Smart Dashboards","Qasr Al-Nada"]'::jsonb, 'Published', '2024-05-10', FALSE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.media_library (id, album_id, event_id, section, title_en, title_ar, caption_en, caption_ar, media_type, category, url, is_primary) VALUES ('med-1', 'alb-conferences', 'ev-hist-drone-jan-2026', 'micro_land_conferences', 'MicroLand Peaceful Drones Conference Panel — Khartoum (Jan 27–29, 2026)', 'الجلسة الرسمية لمؤتمر مايكرولاند لطائرات الدرون للأغراض السلمية والعلوم التقنية (27-29 يناير 2026)', 'Official press photograph featuring Eng. Nizar Hassan Hussein Ahmed and ministry/council delegates (Source: alyoumaltali.net).', 'صورة رسمية من فعاليات المؤتمر بالخرطوم بمشاركة المهندس نزار حسن حسين أحمد (المصدر: صحيفة اليوم التالي).', 'image', 'Conferences', '/media/official/drone_conf_alyoumaltali.jpg', TRUE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.media_library (id, album_id, event_id, section, title_en, title_ar, caption_en, caption_ar, media_type, category, url, is_primary) VALUES ('med-2', 'alb-conferences', 'ev-hist-esports-anime', 'sudan_esports', 'MicroLand Esports & Anime Festival Closing Ceremony — Omdurman', 'منصة مهرجان مايكرولاند للرياضات الإلكترونية والأنمي بقصر الشباب والأطفال بأم درمان', 'Federal Youth & Sports Minister speaking at MicroLand podium alongside Sudanese Esports Federation leadership (Source: almanasaalsudaniah.net).', 'كلمة وزير الشباب والرياضة الاتحادي من منصة مركز مايكرولاند للتدريب في ختام المهرجان (المصدر: المنصة السودانية).', 'image', 'Festivals', '/media/official/esports_festival_almanasa.jpg', FALSE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.media_library (id, album_id, event_id, section, title_en, title_ar, caption_en, caption_ar, media_type, category, url, is_primary) VALUES ('med-3', 'alb-conferences', 'ev-hist-drone-jan-2026', 'micro_land_conferences', 'Drones Technical Showcase at MicroLand Conference Closing Session', 'عرض نماذج الطائرات المسيرة في ختام مؤتمر مايكرولاند بالخرطوم', 'Delegates inspecting UAV hardware at the closing session of the Peaceful Drones Conference (Source: sudanakhbar.com).', 'معاينة نماذج الطائرات المسيرة خلال الجلسة الختامية للمؤتمر بالخرطوم (المصدر: أخبار السودان).', 'image', 'Conferences', '/media/official/drone_conf_closing_sudanakhbar.jpg', FALSE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.media_library (id, album_id, event_id, section, title_en, title_ar, caption_en, caption_ar, media_type, category, url, is_primary) VALUES ('med-4', 'alb-training', 'ev-hist-digital-edu', 'micro_land_group', 'Karary University & MicroLand Bits & Bytes Digital Creativity Forum (June 2025)', 'ملتقى التقنية والإبداع الرقمي (bits & bytes) بجامعة كرري بمشاركة مايكرولاند (يونيو 2025)', 'Official university coverage of the Bits & Bytes forum carrying MicroLand Vision 2030 emblem (Source: karary.edu.sd).', 'تغطية رسمية من موقع جامعة كرري لفعاليات ملتقى التقنية والإبداع الرقمي بحضور وشعار مؤسسة مايكرولاند.', 'image', 'Training', '/media/official/karary_workshop_official.jpg', FALSE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.media_library (id, album_id, event_id, section, title_en, title_ar, caption_en, caption_ar, media_type, category, url, is_primary) VALUES ('med-5', 'alb-conferences', 'ev-hist-esports-anime', 'sudan_esports', 'Awards & Certificates at MicroLand Esports & Anime Festival', 'تكريم المشاركين في ختام مهرجان مايكرولاند للرياضات الإلكترونية والأنمي', 'Joint presentation by Sudanese Esports Federation and MicroLand Academy (Source: koorasudan.net).', 'تسليم شهادات المشاركة في ختام المهرجان بالتعاون مع الاتحاد السوداني للرياضات الإلكترونية (المصدر: كورة سودان).', 'image', 'Festivals', '/media/official/esports_festival_koorasudan.jpg', FALSE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.media_library (id, album_id, event_id, section, title_en, title_ar, caption_en, caption_ar, media_type, category, url, is_primary) VALUES ('med-6', 'alb-conferences', 'ev-hist-drone-jan-2026', 'micro_land_conferences', 'Official Program Banner — MicroLand Drones Conference (Jan 27–29, 2026)', 'الإعلان الرسمي لمؤتمر مايكرولاند لطائرات الدرون للأغراض السلمية والعلوم التقنية', 'Official conference program featuring Eng. Nizar Hassan Hussein Ahmed, Prof. Ahmed Adam Ahmed, and Dr. Essam Battan (Source: koorasudan.net).', 'الملصق الرسمي للمؤتمر برئاسة المهندس نزار حسن حسين أحمد وتشريف وزير الشباب والرياضة الاتحادي (المصدر: كورة سودان).', 'image', 'Conferences', '/media/official/drone_conf_koorasudan.jpg', FALSE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.media_library (id, album_id, event_id, section, title_en, title_ar, caption_en, caption_ar, media_type, category, url, is_primary) VALUES ('med-7', 'alb-training', 'ev-hist-cybersecurity', 'micro_land_group', 'Federal Ministry of Youth & Sports & MicroLand Joint Digital Leadership Course (Feb 2026)', 'دورة تطوير الأداء في التحول الرقمي والأمن السيبراني والذكاء الاصطناعي (فبراير 2026)', 'Joint course delivered by Eng. Nizar Hassan Hussein Ahmed under Federal Ministry patronage (Source: koorasudan.net / sudanakhbar.com).', 'دورة مشتركة بين وزارة الشباب والرياضة الاتحادية ومركز مايكرولاند للتدريب بقيادة المهندس نزار حسن حسين أحمد.', 'image', 'Training', '/media/official/training_launch_koorasudan.jpg', FALSE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.media_library (id, album_id, event_id, section, title_en, title_ar, caption_en, caption_ar, media_type, category, url, is_primary) VALUES ('med-8', 'alb-conferences', NULL, 'sudan_esports', 'Sudanese Esports Federation Official Ministry Coordination Meeting', 'لقاء تنسيقي رسمي للاتحاد السوداني للرياضات الإلكترونية مع وزارة الشباب والرياضة', 'Official coordination meeting supporting national esports championships (Source: sudanakhbar.com / sudanesports.org).', 'اجتماع تنسيقي رسمي للاتحاد السوداني للرياضات الإلكترونية لدعم البطولات الوطنية (المصدر: أخبار السودان).', 'image', 'Sudan Esports', '/media/official/sudan_esports_minister.jpg', FALSE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.media_library (id, album_id, event_id, section, title_en, title_ar, caption_en, caption_ar, media_type, category, url, is_primary) VALUES ('med-9', 'alb-conferences', NULL, 'sudan_esports', 'Sudanese Esports Federation Official Identity — sudanesports.org', 'الهوية الرسمية للاتحاد السوداني للرياضات الإلكترونية (sudanesports.org)', 'Official banner retrieved from the Sudanese Esports Federation portal (sudanesports.org).', 'الشعار واللافتة الرسمية من الموقع الرسمي للاتحاد السوداني للرياضات الإلكترونية (sudanesports.org).', 'image', 'Sudan Esports', '/media/official/sudanesports_share.jpg', FALSE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.media_library (id, album_id, event_id, section, title_en, title_ar, caption_en, caption_ar, media_type, category, url, is_primary) VALUES ('med-10', 'alb-training', NULL, 'micro_land_group', 'Eng. Nizar Hassan Hussein Ahmed — Official Profile Portrait', 'الصورة الرسمية للمهندس نزار حسن حسين أحمد (الصفحة الرسمية)', 'Official portrait published on facebook.com/nazarhassanhessan displaying MicroLand Vision 2030 emblem and info@micro-land.com.', 'الصورة الرسمية من صفحة المهندس نزار حسن حسين أحمد على فيسبوك متضمنة شعار رؤية 2030 والبريد info@micro-land.com.', 'image', 'Leadership', '/media/official/nizar_fb_portrait.jpg', TRUE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.media_library (id, album_id, event_id, section, title_en, title_ar, caption_en, caption_ar, media_type, category, url, is_primary) VALUES ('med-11', 'alb-training', 'ev-hist-dt-aug-2024', 'micro_land_group', 'MicroLand Digital Future Banner — "Toward a Promising Digital Future"', 'الشعار البصري الرسمي لمايكرولاند — "نحو مستقبل رقمي واعد"', 'Official institutional cover banner from facebook.com/nazarhassanhessan (info@micro-land.com).', 'الغلاف المؤسسي الرسمي على فيسبوك يحمل شعار "نحو مستقبل رقمي واعد" وعنوان info@micro-land.com.', 'image', 'Corporate', '/media/official/microland_fb_banner.jpg', FALSE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.media_library (id, album_id, event_id, section, title_en, title_ar, caption_en, caption_ar, media_type, category, url, is_primary) VALUES ('med-12', 'alb-conferences', 'ev-mlases-academy-2026', 'sudan_esports', 'MicroLand Academy for Sports and Esports (M.L.A.S.E.S) Official Banner', 'الهوية الرسمية لأكاديمية مايكرولاند للرياضة والرياضة الإلكترونية (M.L.A.S.E.S)', 'Official academy banner in Omdurman - Khartoum: "We Make Champions & Build the Future" (0129183620 - 0122076766).', 'غلاف أكاديمية مايكرولاند للرياضة والرياضة الإلكترونية بأم درمان تحت شعار "نصنع الأبطال ونبني المستقبل".', 'image', 'Sudan Esports', '/media/official/microland_esports_academy_banner.jpg', FALSE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.media_library (id, album_id, event_id, section, title_en, title_ar, caption_en, caption_ar, media_type, category, url, is_primary) VALUES ('med-13', 'alb-conferences', 'ev-republic-esports-2026', 'sudan_esports', 'Republic of Sudan E-Sports Championship 2026 Official Poster', 'الملصق الرسمي لبطولة الجمهورية السودانية للرياضات الإلكترونية 2026', 'Official championship poster: "Play Professionally.. Compete with Honor.. Build the Future" supervised by Federal Ministry of Youth & Sports.', 'الملصق الرسمي لبطولة الجمهورية 2026 تحت شعار "تلعب باحتراف.. تنافس بشرف.. نصنع المستقبل" بإشراف وزارة الشباب والرياضة الاتحادية.', 'image', 'Sudan Esports', '/media/official/republic_esports_championship_2026.jpg', FALSE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.media_library (id, album_id, event_id, section, title_en, title_ar, caption_en, caption_ar, media_type, category, url, is_primary) VALUES ('med-14', 'alb-conferences', 'ev-republic-esports-2026', 'sudan_esports', 'Federal Minister Prof. Ahmed Adam Ahmed with Sudanese Esports Federation Delegation', 'وزير الشباب والرياضة الاتحادي مع وفد الاتحاد السوداني للرياضات الإلكترونية', 'Official coordination meeting photo documenting Championship No. (1) 2026 preparations (Source: Alhudhud Press).', 'صورة رسمية من اجتماع الوزير الاتحادي مع المهندس نزار حسن ووفد الاتحاد للإعداد لبطولة الجمهورية 2026 (الهدهد برس).', 'image', 'Sudan Esports', '/media/official/republic_championship_meeting_hudhud.jpg', FALSE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.media_library (id, album_id, event_id, section, title_en, title_ar, caption_en, caption_ar, media_type, category, url, is_primary) VALUES ('med-15', 'alb-conferences', 'ev-republic-esports-2026', 'sudan_esports', 'Sudanese Esports Federation Coordination Session at Federal Ministry', 'الجلسة التنسيقية للاتحاد السوداني للرياضات الإلكترونية بمقر الوزارة الاتحادية', 'Briefing session ahead of the Republic of Sudan E-Sports Championship 2026 (Source: SudaNews).', 'اجتماع العمل التحضيري لانطلاق بطولة الجمهورية للرياضات الإلكترونية 2026 (المصدر: سودانيوز).', 'image', 'Sudan Esports', '/media/official/republic_championship_sudanews.jpg', FALSE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.media_library (id, album_id, event_id, section, title_en, title_ar, caption_en, caption_ar, media_type, category, url, is_primary) VALUES ('med-16', 'alb-conferences', 'ev-tv-media-outreach-2026', 'sudan_esports', 'Khartoum TV Studio Interview on Sudan Esports & Sudanese Esports League', 'استضافة المهندس نزار حسن حسين عبر قناة الخرطوم الفضائية حول الرياضات الإلكترونية والدوري السوداني', 'Official reel from facebook.com/nazarhassanhessan/reel/1154213397062594/ covering esports industry vision and youth empowerment.', 'لقطة من الحوار التلفزيوني بقناة الخرطوم الفضائية (facebook.com/reel/1154213397062594/) حول الدوري السوداني للرياضات الإلكترونية.', 'image', 'Sudan Esports', '/media/official/khartoum_tv_esports_interview.jpg', FALSE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.media_library (id, album_id, event_id, section, title_en, title_ar, caption_en, caption_ar, media_type, category, url, is_primary) VALUES ('med-17', 'alb-conferences', 'ev-sudan-food-expo-2026', 'micro_land_conferences', 'MicroLand Academy Pavilion at Khartoum International Fair — Sudan Food Expo 2026', 'جناح أكاديمية مايكرولاند للتدريب والجامعة التكنولوجية بمعرض الخرطوم الدولي (سودان إكسبو 2026)', 'Exhibition coverage with journalist Mohamed Ishag at Burri Fairgrounds (facebook.com/reel/1695318328978796/).', 'جناح أكاديمية مايكرولاند والجامعة التكنولوجية بأرض المعارض ببري مع الإعلامي محمد إسحاق.', 'image', 'Exhibitions', '/media/official/sudan_food_expo_2026_booth.jpg', FALSE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.media_library (id, album_id, event_id, section, title_en, title_ar, caption_en, caption_ar, media_type, category, url, is_primary) VALUES ('med-18', 'alb-training', 'ev-digital-transformation-week', 'micro_land_group', 'Towards Sustainable Digital Training — MicroLand Center Address', 'نحو تدريب رقمي مستدام — كلمة مركز مايكرولاند للتدريب', 'Eng. Nizar Hassan Hussein Ahmed speaking under the MicroLand "Digital Transformation & Building the Future" backdrop (facebook.com/reel/1873119664120194/).', 'المهندس نزار حسن حسين من مقر مركز مايكرولاند للتدريب حول برامج التحول الرقمي والتدريب المستدام.', 'image', 'Training', '/media/official/microland_sustainable_training.jpg', FALSE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.media_library (id, album_id, event_id, section, title_en, title_ar, caption_en, caption_ar, media_type, category, url, is_primary) VALUES ('med-19', 'alb-conferences', 'ev-sudan-saudi-esports-exchange', 'sudan_esports', 'Sudan–Saudi Youth, Sports & Entrepreneurship Dialogue with Khalid Al-Olayan', 'اللقاء الأخوي السوداني السعودي بين المهندس نزار حسن والإعلامي الأستاذ خالد العليان', 'Documented MicroLand Academy outreach celebrating Sudanese–Saudi cooperation in sports, technology, and youth empowerment (facebook.com/reel/1402245741998272/).', 'توثيق اللقاء مع الإعلامي ورجل الأعمال السعودي الأستاذ خالد العليان حول الرياضة والتقنية وريادة الأعمال.', 'image', 'Sudan Esports', '/media/official/sudan_saudi_esports_meeting.jpg', FALSE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.media_library (id, album_id, event_id, section, title_en, title_ar, caption_en, caption_ar, media_type, category, url, is_primary) VALUES ('med-20', 'alb-conferences', 'ev-dongola-sada-alshamal-2026', 'micro_land_group', 'Dongola: Sada Al-Shamal Annual Iftar & Honoring Ceremony Attended by MicroLand Delegation (March 9, 2026)', 'دنقلا: صورة من إفطار وتكريم مركز صدى الشمال بحضور وفد مركز مايكرولاند للتدريب (9 مارس 2026)', 'Official field photo from Dongola, Northern State featuring Sada Al-Shamal Center honoring ceremony alongside Northern State leadership and MicroLand delegation led by Eng. Nizar Hassan Hussein (Source: awa-sd.com).', 'صورة ميدانية حقيقية من مدينة دنقلا بالولاية الشمالية توثق أمسية وتكريم مركز صدى الشمال للإنتاج الإعلامي والإبداع بحضور قيادات الولاية ووفد مركز مايكرولاند للتدريب (المصدر: أخبار وادي النيل AWA Sudan).', 'image', 'Dongola Events', '/media/official/dongola_sada_alshamal_2026.jpg', FALSE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.media_library (id, album_id, event_id, section, title_en, title_ar, caption_en, caption_ar, media_type, category, url, is_primary) VALUES ('med-21', 'alb-conferences', 'ev-liqaa-alwafa-2026', 'micro_land_group', 'Meeting of Loyalty — Eng. Nizar Hassan Greeting Col. Staff Ibrahim Ahmed Adam', 'لقاء الوفاء — المهندس نزار حسن يصافح سعادة العقيد الركن إبراهيم أحمد آدم', 'Official photograph posted on Nov 27, 2026 on Eng. Nizar Hassan Facebook page.', 'صورة من منشور الصفحة الرسمية للمهندس نزار حسن بتاريخ 27 نوفمبر 2026.', 'image', 'Community', '/media/official/liqaa_alwafa_1_2026.jpg', TRUE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.media_library (id, album_id, event_id, section, title_en, title_ar, caption_en, caption_ar, media_type, category, url, is_primary) VALUES ('med-22', 'alb-conferences', 'ev-liqaa-alwafa-2026', 'micro_land_group', 'Meeting of Loyalty — Delegation Reception Photo (Nov 27, 2026)', 'لقاء الوفاء — لقطة استقبال رسمية مع سعادة العقيد الركن إبراهيم أحمد آدم', 'Second official photograph from the Nov 27, 2026 Loyalty Encounter post.', 'الصورة الثانية من منشور لقاء الوفاء بتاريخ 27 نوفمبر 2026.', 'image', 'Community', '/media/official/liqaa_alwafa_2_2026.jpg', FALSE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.media_library (id, album_id, event_id, section, title_en, title_ar, caption_en, caption_ar, media_type, category, url, is_primary) VALUES ('med-23', 'alb-training', 'ev-world-youth-skills-day-2025', 'micro_land_group', 'World Youth Skills Day 2025 Poster — AI & Digital Skills Workshop (July 15, 2025)', 'الملصق الرسمي لورشة الذكاء الاصطناعي والمهارات الرقمية في اليوم العالمي لمهارات الشباب 2025', 'Official poster documenting Eng. Nizar Hassan participation at Khartoum State Ministry of Youth & Sports.', 'توثيق ورشة الذكاء الاصطناعي والمهارات الرقمية بالملتقى الإعلامي الشبابي الثامن بوزارة الشباب والرياضة بالخرطوم (15 يوليو 2025).', 'image', 'Workshops', '/media/official/youth_skills_digital_health_2025.jpg', TRUE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.media_library (id, album_id, event_id, section, title_en, title_ar, caption_en, caption_ar, media_type, category, url, is_primary) VALUES ('med-24', 'alb-training', 'ev-digital-awareness-campaign-2025', 'micro_land_group', 'MicroLand Digital Awareness Campaign — Eng. Ismail Babiker (April 30, 2025)', 'حملة مايكرولاند للوعي الرقمي بالخرطوم — المهندس إسماعيل بابكر (أبريل 2025)', 'Published in Asdaa Sudania highlighting cyber safety and combating deepfake disinformation.', 'صورة من تغطية صحيفة أصداء سودانية لحملة مايكرولاند للوعي الرقمي ومكافحة التزييف العميق.', 'image', 'Awareness', '/media/official/digital_awareness_campaign_2025.jpg', FALSE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.media_library (id, album_id, event_id, section, title_en, title_ar, caption_en, caption_ar, media_type, category, url, is_primary) VALUES ('med-25', 'alb-conferences', 'ev-khartoum-tv-esports-2026-11-26', 'sudan_esports', 'Khartoum Satellite TV Studio — Esports Episode (Nov 26, 2026)', 'استوديو قناة الخرطوم الفضائية — حلقة واقع الرياضات الإلكترونية والدوري السوداني (26 نوفمبر 2026)', 'Broadcast frame from the 18-minute Khartoum Satellite TV interview posted on Eng. Nizar Hassan page.', 'لقطة من الحلقة التلفزيونية عبر قناة الخرطوم الفضائية المنشورة في 26 نوفمبر 2026.', 'image', 'Media', '/media/official/khartoum_tv_nov26_2026.jpg', TRUE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.press_coverage (id, event_id, section, title_en, title_ar, outlet_en, outlet_ar, published_date, summary_en, summary_ar, article_url, image_url, is_published) VALUES ('press-2024-interview', NULL, 'micro_land_group', '2024 Press Interview: MicroLand Training Center Surpasses 15,000 Trainees', 'حوار صحفي (2024): مركز مايكرولاند للتدريب يدرب أكثر من 15 ألف متدرب منذ تأسيسه عام 2018', 'Published Press Interview (2024)', 'حوار صحفي منشور (2024)', '2024', 'General Manager Eng. Nizar Hassan Hussein Ahmed highlighted the center’s founding in 2018 and surpassing 15,000 trainees.', 'أفاد المدير العام المهندس نزار حسن حسين أحمد خلال حوار صحفي عام 2024 بأن مركز مايكرولاند الذي تأسس عام 2018 درب أكثر من 15 ألف متدرب.', '', '/media/official/training_launch_koorasudan.jpg', TRUE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.press_coverage (id, event_id, section, title_en, title_ar, outlet_en, outlet_ar, published_date, summary_en, summary_ar, article_url, image_url, is_published) VALUES ('press-drone-alyoumaltali-2026', 'ev-hist-drone-jan-2026', 'micro_land_conferences', 'MicroLand Conference on Drones for Peaceful Purposes & Technical Sciences (Jan 27–29, 2026)', 'تغطية: مؤتمر مايكرولاند لطائرات الدرون للأغراض السلمية والعلوم التقنية بالخرطوم (27-29 يناير 2026)', 'Al-Youm Al-Tali / Al-Nilin / Sudan Akhbar', 'اليوم التالي / النيلين / أخبار السودان', '2026-01-30', 'Official press coverage documenting the conference held in Khartoum in partnership with the High Council for Strategy & Information, sponsored by Sylva Multi Activities.', 'تغطية صحفية رسمية لفعاليات المؤتمر بالخرطوم بالشراكة مع المجلس الأعلى للاستراتيجية والمعلومات ورعاية شركة سيلفا للأنشطة المتعددة، ومناقشة خمس أوراق علمية متخصصة.', 'https://alyoumaltali.net/?p=62962', '/media/official/drone_conf_alyoumaltali.jpg', TRUE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.press_coverage (id, event_id, section, title_en, title_ar, outlet_en, outlet_ar, published_date, summary_en, summary_ar, article_url, image_url, is_published) VALUES ('press-esports-festival-koorasudan', 'ev-hist-esports-anime', 'sudan_esports', 'Federal Youth & Sports Minister Attends MicroLand Esports & Anime Festival Closing in Omdurman', 'وزير الشباب والرياضة الاتحادي يؤكد دعم الوزارة خلال ختام مهرجان مايكرولاند للرياضات الإلكترونية والأنمي بأم درمان', 'Koora Sudan / Al-Manasa Al-Sudaniah', 'كورة سودان / المنصة السودانية', '2026-07-07', 'Press coverage of the MicroLand Esports & Anime Festival organized by Sudan Esports Federation & MicroLand Academy at the Youth & Children Palace in Omdurman.', 'تغطية صحفية لختام مهرجان مايكرولاند للرياضات الإلكترونية والأنمي بقصر الشباب والأطفال بأم درمان بتنظيم مشترك بين الاتحاد السوداني للرياضات الإلكترونية وأكاديمية مايكرولاند.', 'https://almanasaalsudaniah.net/17893/', '/media/official/esports_festival_almanasa.jpg', TRUE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.press_coverage (id, event_id, section, title_en, title_ar, outlet_en, outlet_ar, published_date, summary_en, summary_ar, article_url, image_url, is_published) VALUES ('press-dt-conf-alnilin-2024', 'ev-hist-dt-aug-2024', 'micro_land_conferences', 'Opening of MicroLand Digital Transformation Conference Under Federal & State Auspices (Aug 2024)', 'افتتاح مؤتمر مايكرولاند للتحول الرقمي في السودان برعاية وزير الاتصالات ووالي الخرطوم (أغسطس 2024)', 'Al-Nilin / Sagia Press', 'النيلين / ساقية برس', '2024-08-11', 'Chaired by Eng. Nizar Hassan Hussein Ahmed under the slogan "For a Promising Digital Future", covering Health, Education, Agriculture, and Cybersecurity papers.', 'انعقد برئاسة المهندس نزار حسن حسين أحمد تحت شعار "من أجل مستقبل رقمي واعد" وبرعاية وزير الاتصالات ووالي الخرطوم لمناقشة أوراق التحول الرقمي والأمن السيبراني.', 'https://www.alnilin.com/13354680.htm', '/media/official/training_launch_koorasudan.jpg', TRUE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.press_coverage (id, event_id, section, title_en, title_ar, outlet_en, outlet_ar, published_date, summary_en, summary_ar, article_url, image_url, is_published) VALUES ('press-republic-esports-citizen-2026', 'ev-republic-esports-2026', 'sudan_esports', 'Republic of Sudan E-Sports Championship No. (1) 2026 Inaugurated at Omdurman Cultural Center', 'انطلاق بطولة الجمهورية السودانية للرياضات الإلكترونية 2026 (النسخة الأولى) بالمركز الثقافي بأم درمان', 'Citizen SD', 'Citizen SD', '2026-11-26', 'Federal Minister of Youth & Sports Prof. Ahmed Adam Ahmed and Sudanese Esports Federation President Eng. Nizar Hassan Hussein Ahmed inaugurated the championship featuring 8 titles and targeting over 10,000 participants.', 'تدشين بطولة الجمهورية للرياضات الإلكترونية 2026 بالمركز الثقافي بأم درمان بحضور وزير الشباب والرياضة الاتحادي البروفيسور أحمد آدم أحمد ورئيس الاتحاد المهندس نزار حسن حسين أحمد في 8 ألعاب إلكترونية.', 'https://citizen-sd.com/2026/11/republic-of-sudan-e-sports-championship-launched/', '/media/official/republic_esports_championship_2026.jpg', TRUE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.press_coverage (id, event_id, section, title_en, title_ar, outlet_en, outlet_ar, published_date, summary_en, summary_ar, article_url, image_url, is_published) VALUES ('press-alhudhud-sudanews-2026', 'ev-republic-esports-2026', 'sudan_esports', 'Federal Youth & Sports Minister Reviews Preparations for First Republic Esports Championship with Federation Delegation', 'وزير الشباب والرياضة الاتحادي يطلع على ترتيبات بطولة الجمهورية الأولى للرياضات الإلكترونية', 'Alhudhud Press / SudaNews', 'الهدهد برس / سودانيوز', '2026-11-05', 'Ministry briefing featuring Minister Prof. Ahmed Adam Ahmed, Eng. Nizar Hassan Hussein Ahmed, Eng. Zannoun Abdelrahman, and Eng. Mohamed Khalil Babiker ahead of registration opening on November 5, 2026.', 'لقاء تنسيقي بمكتب وزير الشباب والرياضة الاتحادي مع وفد الاتحاد برئاسة المهندس نزار حسن حسين أحمد وبمشاركة المهندس ذنون عبد الرحمن والمهندس محمد خليل بابكر.', 'https://suda.news/55697/', '/media/official/republic_championship_meeting_hudhud.jpg', TRUE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.press_coverage (id, event_id, section, title_en, title_ar, outlet_en, outlet_ar, published_date, summary_en, summary_ar, article_url, image_url, is_published) VALUES ('press-khartoum-labor-2026', 'ev-khartoum-work-partnership-2026', 'micro_land_group', 'Khartoum State High Council for Human Development & Labor and MicroLand Discuss Digital & Vocational Training Cooperation', 'المجلس الأعلى للتنمية البشرية والعمل بولاية الخرطوم ومركز مايكرولاند للتدريب يبحثان آفاق التعاون في التحول الرقمي وبناء القدرات', 'Abuwadaha', 'صحيفة أبو وضاحة', '2026-07-10', 'Secretary-General Prof. Zulfiqar Ali Mohamed received Eng. Nizar Hassan Hussein Ahmed and Eng. Zannoun El-Amin Abdelrahman to coordinate vocational, tech, and reconstruction training.', 'استقبل الأمين العام للمجلس الأستاذ ذو الفقار علي محمد مدير مركز مايكرولاند المهندس نزار حسن حسين والمهندس ذو النون الأمين عبد الرحمن لبحث برامج التدريب المهني والتحول الرقمي وإعادة الإعمار.', 'https://www.abuwadaha.com/50529/', '/media/official/microland_sustainable_training.jpg', TRUE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.press_coverage (id, event_id, section, title_en, title_ar, outlet_en, outlet_ar, published_date, summary_en, summary_ar, article_url, image_url, is_published) VALUES ('press-karary-forum-2025', 'ev-karary-first-scientific-forum-2025', 'micro_land_conferences', 'Karary University Faculty of Computer Science & MicroLand Host First Scientific Forum & Hands-On Workshops (June 28–30, 2025)', 'كلية علوم الحاسوب وتقانة المعلومات بجامعة كرري تقيم بالتعاون مع مركز مايكرولاند الملتقى العلمي الأول وورش التدريب العملية', 'Karary University Official Portal', 'الموقع الرسمي لجامعة كرري (karary.edu.sd)', '2025-06-30', 'Three-day academic and practical training forum covering computer programming & maintenance, networking, CCTV, printer repair, cybersecurity, AI, cloud computing, and digital economy.', 'ملتقى ومعارض وورش علمية لمدة ثلاثة أيام (28-30 يونيو 2025) في برمجة وصيانة الحاسوب والشبكات وكاميرات المراقبة والأمن السيبراني والذكاء الاصطناعي والحوسبة السحابية.', 'https://karary.edu.sd/', '/media/official/karary_workshop_official.jpg', TRUE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.press_coverage (id, event_id, section, title_en, title_ar, outlet_en, outlet_ar, published_date, summary_en, summary_ar, article_url, image_url, is_published) VALUES ('press-tv-outreach-2026', 'ev-tv-media-outreach-2026', 'sudan_esports', 'Khartoum TV & Al-Zarqaa TV Feature Eng. Nizar Hassan Hussein on Sudanese Esports League & Sustainable Digital Training', 'استضافة المهندس نزار حسن حسين عبر قناة الخرطوم الفضائية وقناة الزرقاء حول الدوري السوداني للرياضات الإلكترونية وبناء الكفاءات', 'Khartoum TV / Al-Zarqaa TV / Facebook Reels', 'قناة الخرطوم الفضائية / قناة الزرقاء / الصفحة الرسمية', '2026-09-20', 'Televised interviews posted on facebook.com/nazarhassanhessan highlighting the Sudanese Esports League, digital economy, and youth competency development.', 'حلقات تلفزيونية موثقة على الصفحة الرسمية تناولت واقع الرياضات الإلكترونية والدوري السوداني للرياضات الإلكترونية وشعار "نصنع الكفاءات ونبني المستقبل".', 'https://www.facebook.com/reel/1154213397062594/', '/media/official/khartoum_tv_esports_interview.jpg', TRUE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.press_coverage (id, event_id, section, title_en, title_ar, outlet_en, outlet_ar, published_date, summary_en, summary_ar, article_url, image_url, is_published) VALUES ('press-dongola-sada-alshamal-2026', 'ev-dongola-sada-alshamal-2026', 'micro_land_group', 'AWA Sudan: "Sada Al-Shamal" Unites Northern State Leaders, Stars & MicroLand Delegation in Dongola', 'أخبار وادي النيل: "صدى الشمال" يجمع قيادات الولاية ونجوم المجتمع وأسرة مايكرولاند في إفطاره السنوي بدنقلا', 'AWA Sudan (awa-sd.com)', 'أخبار وادي النيل (AWA Sudan)', '2026-03-09', 'MicroLand Training Center family led by Eng. Nizar Hassan Hussein (Digital Transformation Ambassador) participated as Guest of Honor in Dongola, Northern State, alongside youth, sports, culture, and standards leadership.', 'تغطية مشاركة أسرة مركز مايكرولاند للتدريب بقيادة المهندس نزار حسن حسين (سفير التحول الرقمي) ضيوف شرف في أمسية وإفطار مركز صدى الشمال بمدينة دنقلا بحضور قيادات الشباب والرياضة والثقافة والإعلام والمواصفات.', 'https://awa-sd.com/%D8%B5%D8%AF%D9%89-%D8%A7%D9%84%D8%B4%D9%85%D8%A7%D9%84-%D9%8A%D8%AC%D9%85%D8%B9-%D9%82%D9%8A%D8%A7%D8%AF%D8%A7%D8%AA-%D8%A7%D9%84%D9%88%D9%84%D8%A7%D9%8A%D8%A9-%D9%88%D9%86%D8%AC%D9%88%D9%85/', '/media/official/dongola_sada_alshamal_2026.jpg', TRUE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.press_coverage (id, event_id, section, title_en, title_ar, outlet_en, outlet_ar, published_date, summary_en, summary_ar, article_url, image_url, is_published) VALUES ('pc-republic-citizen', 'ev-republic-esports-2026', 'sudan_esports', 'Republic of Sudan E-Sports Championship No. (1) 2026 Launched at Omdurman Cultural Center', 'تدشين النسخة الأولى من بطولة الجمهورية للرياضات الإلكترونية بأم درمان', 'Citizen SD', 'Citizen SD', '2026-11-26', 'Official launch report highlighting 8 game disciplines and a nationwide target of over 10,000 participants.', 'تغطية التدشين الرسمي بمشاركة وزير الشباب والرياضة الاتحادي ورئيس الاتحاد المهندس نزار حسن حسين أحمد.', 'https://citizen-sd.com/2026/11/republic-of-sudan-e-sports-championship-launched/', '/media/official/republic_esports_championship_2026.jpg', TRUE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.press_coverage (id, event_id, section, title_en, title_ar, outlet_en, outlet_ar, published_date, summary_en, summary_ar, article_url, image_url, is_published) VALUES ('pc-republic-sudanews', 'ev-republic-esports-2026', 'sudan_esports', 'Minister of Youth & Sports Reviews Republic Championship Arrangements with Federation Delegation', 'الوزير الاتحادي يلتقي وفد الاتحاد السوداني للرياضات الإلكترونية لمتابعة الترتيبات', 'SudaNews / Alhudhud Press', 'سودانيوز / الهدهد برس', '2026-11-05', 'Documentation of the planning meeting featuring Eng. Nizar Hassan Hussein Ahmed, Eng. Zannoun Abdelrahman, and Eng. Mohamed Khalil Babiker.', 'لقاء تنسيقي في الوزارة قبل فتح باب التسجيل في 5 نوفمبر 2026 وانطلاق التصفيات في 15 نوفمبر 2026.', 'https://suda.news/55697/', '/media/official/republic_championship_meeting_hudhud.jpg', TRUE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.press_coverage (id, event_id, section, title_en, title_ar, outlet_en, outlet_ar, published_date, summary_en, summary_ar, article_url, image_url, is_published) VALUES ('pc-drone-alnilin', 'ev-hist-drone-jan-2026', 'micro_land_conferences', 'MicroLand Drones for Peaceful Purposes Conference Concludes with 5 Scientific Papers', 'مؤتمر مايكرولاند لطائرات الدرون للأغراض السلمية يختتم أعماله بخمس أوراق علمية', 'Al-Nilin Newspaper', 'صحيفة النيلين', '2026-01-30', 'Al-Nilin official report covering the closing session and five scientific papers of MicroLand Peaceful Drones Conference.', 'تقرير صحيفة النيلين حول ختام مؤتمر مايكرولاند لطائرات الدرون للأغراض السلمية بمناقشة خمس أوراق علمية.', 'https://www.alnilin.com/13452098.htm', '/media/official/drone_conf_closing_sudanakhbar.jpg', TRUE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.press_coverage (id, event_id, section, title_en, title_ar, outlet_en, outlet_ar, published_date, summary_en, summary_ar, article_url, image_url, is_published) VALUES ('pc-drone-alyoum', 'ev-hist-drone-jan-2026', 'micro_land_conferences', 'Khartoum Hosts MicroLand Conference on Peaceful Drone Applications', 'الخرطوم تستضيف مؤتمر مايكرولاند لطائرات الدرون للأغراض السلمية والعلوم التقنية', 'Al-Youm Al-Tali', 'صحيفة اليوم التالي', '2026-01-30', 'Al-Youm Al-Tali field coverage from Khartoum featuring Eng. Nizar Hassan Hussein Ahmed and federal delegates.', 'تغطية صحيفة اليوم التالي لفعاليات المؤتمر بالخرطوم بمشاركة المهندس نزار حسن حسين أحمد.', 'https://alyoumaltali.net/?p=62962', '/media/official/drone_conf_alyoumaltali.jpg', TRUE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.press_coverage (id, event_id, section, title_en, title_ar, outlet_en, outlet_ar, published_date, summary_en, summary_ar, article_url, image_url, is_published) VALUES ('pc-dt-alnilin', 'ev-hist-dt-aug-2024', 'micro_land_conferences', 'Inauguration of MicroLand Digital Transformation Conference in Sudan', 'افتتاح مؤتمر مايكرولاند للتحول الرقمي في السودان برعاية وزير الاتصالات ووالي الخرطوم', 'Al-Nilin / Sagia Press', 'صحيفة النيلين / الساقية برس', '2024-08-11', 'Official Al-Nilin and Sagia Press coverage of the August 10–11, 2024 Digital Transformation Conference in Sudan chaired by Eng. Nizar Hassan.', 'تغطية النيلين والساقية برس لانطلاق مؤتمر مايكرولاند للتحول الرقمي في 10 و11 أغسطس 2024 برئاسة المهندس نزار حسن.', 'https://www.alnilin.com/13354680.htm', '/media/official/training_launch_koorasudan.jpg', TRUE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.press_coverage (id, event_id, section, title_en, title_ar, outlet_en, outlet_ar, published_date, summary_en, summary_ar, article_url, image_url, is_published) VALUES ('pc-course-sudanakhbar', 'ev-hist-cybersecurity', 'micro_land_conferences', 'Launch of Specialized Digital Performance Course in Cybersecurity & AI by MicroLand', 'انطلاق دورة تطوير الأداء الرقمي في التحول الرقمي والأمن السيبراني والذكاء الاصطناعي', 'Sudan Akhbar / Koora Sudan', 'أخبار السودان / كورة سودان', '2026-02-12', 'Official coverage of the joint Ministry of Youth & Sports and MicroLand Training Center executive program.', 'تغطية انطلاق الدورة المتخصصة في التحول الرقمي والأمن السيبراني والذكاء الاصطناعي بالتعاون مع الوزارة.', 'https://www.sudanakhbar.com/1753265', '/media/official/training_launch_koorasudan.jpg', TRUE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.press_coverage (id, event_id, section, title_en, title_ar, outlet_en, outlet_ar, published_date, summary_en, summary_ar, article_url, image_url, is_published) VALUES ('pc-esports-almanasa', 'ev-hist-esports-anime', 'sudan_esports', 'Omdurman Hosts MicroLand Esports & Anime Festival Closing Ceremony', 'أم درمان تحتضن فعاليات مهرجان مايكرولاند للرياضات الإلكترونية والأنمي', 'Al-Manasa Al-Sudaniah', 'المنصة السودانية', '2026-07-09', 'Press report on the closing ceremony of MicroLand Esports & Anime Festival at the Youth & Children Palace in Omdurman.', 'تقرير إعلامي حول ختام مهرجان مايكرولاند للرياضات الإلكترونية والأنمي بقصر الشباب والأطفال بأم درمان.', 'https://almanasaalsudaniah.net/17893/', '/media/official/esports_festival_almanasa.jpg', TRUE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.press_coverage (id, event_id, section, title_en, title_ar, outlet_en, outlet_ar, published_date, summary_en, summary_ar, article_url, image_url, is_published) VALUES ('pc-esports-abuwadaha', 'ev-hist-esports-anime', 'sudan_esports', 'Closing Ceremony of MicroLand Esports & Anime Festival in Omdurman Attended by Federal Minister', 'اختتام فعاليات مهرجان مايكرولاند للرياضات الإلكترونية والأنمي بقصر الشباب والأطفال', 'Abuwadaha', 'أبو وضاحة', '2026-07-08', 'Corroborated attendance of Prof. Ahmed Adam Ahmed, Dr. Babiker Ali Yahya, Maj. Gen. Dr. Ibrahim Mohamed Ahmed Ali, Prof. Zulfiqar Ali, and Eng. Nizar Hassan Hussein Ahmed.', 'توثيق ختام المهرجان في 8 يوليو 2026 بحضور القيادات الرياضية والتنفيذية وممثلي الاتحاد والأكاديمية.', 'https://www.abuwadaha.com/50506/', '/media/official/esports_festival_koorasudan.jpg', TRUE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.press_coverage (id, event_id, section, title_en, title_ar, outlet_en, outlet_ar, published_date, summary_en, summary_ar, article_url, image_url, is_published) VALUES ('pc-dongola-awa-2026', 'ev-dongola-sada-alshamal-2026', 'micro_land_group', 'Sada Al-Shamal Unites Northern State Leaders & Community Stars at Its Annual Iftar in Dongola', '«صدى الشمال» يجمع قيادات الولاية ونجوم المجتمع في إفطاره السنوي بدنقلا', 'AWA Sudan', 'أخبار وادي النيل (AWA Sudan)', '2026-03-09', 'Press report documenting MicroLand Training Center delegation led by Eng. Nizar Hassan Hussein as Guest of Honor and preliminary development/media agreements in Dongola.', 'تقرير إخباري يوثق حضور وفد مركز مايكرولاند للتدريب بقيادة المهندس نزار حسن حسين ضيف شرف في دنقلا وطرح تفاهمات مشروعات تنموية بالولاية الشمالية.', 'https://awa-sd.com/%D8%B5%D8%AF%D9%89-%D8%A7%D9%84%D8%B4%D9%85%D8%A7%D9%84-%D9%8A%D8%AC%D9%85%D8%B9-%D9%82%D9%8A%D8%A7%D8%AF%D8%A7%D8%AA-%D8%A7%D9%84%D9%88%D9%84%D8%A7%D9%8A%D8%A9-%D9%88%D9%86%D8%AC%D9%88%D9%85/', '/media/official/dongola_sada_alshamal_2026.jpg', TRUE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.press_coverage (id, event_id, section, title_en, title_ar, outlet_en, outlet_ar, published_date, summary_en, summary_ar, article_url, image_url, is_published) VALUES ('press-fb-liqaa-alwafa-2026', 'ev-liqaa-alwafa-2026', 'micro_land_group', 'Official Facebook Post: Meeting of Loyalty (Col. Staff Ibrahim Ahmed Adam)', 'منشور الصفحة الرسمية: لقاء الوفاء مع سعادة العقيد الركن إبراهيم أحمد آدم', 'Eng. Nizar Hassan Official Facebook Page', 'الصفحة الرسمية للمدرب مهندس نزار حسن حسين', '2026-11-27', 'Direct verified Facebook timeline post with two official photographs.', 'منشور رسمي موثق على فيسبوك بتاريخ 27 نوفمبر 2026 مع صورتين تذكاريتين.', 'https://www.facebook.com/nazarhassanhessan/posts/pfbid0jJQjDqkk1UAdid6D1xxs3uVeh7UHkAtnM93E8CJfp1yUjJZM1ZUaKf1zsHTHTpUEl', '/media/official/liqaa_alwafa_1_2026.jpg', TRUE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.press_coverage (id, event_id, section, title_en, title_ar, outlet_en, outlet_ar, published_date, summary_en, summary_ar, article_url, image_url, is_published) VALUES ('press-5minute-youth-digital-health-2025', 'ev-digital-health-lecture-omdurman-2025', 'micro_land_conferences', 'MicroLand Director Participates in World Youth Skills Day & Digital Health Lecture', '5Minute News: المدير العام لمركز مايكرولاند للتدريب يشارك في فعاليتين لتعزيز المهارات الصحية والرقمية', '5Minute News', 'موقع 5Minute News الإخباري', '2025-07-20', 'Coverage of July 15 (Khartoum Youth Ministry) and July 16 (Al-Qasr Al-Malaki Omdurman) events led by Eng. Nizar Hassan.', 'تغطية إخبارية لمشاركة المهندس نزار حسن في اليوم العالمي لمهارات الشباب ومحاضرة الصحة الرقمية بأم درمان.', 'https://5minute-news.com/archives/18823', '/media/official/youth_skills_digital_health_2025.jpg', TRUE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.press_coverage (id, event_id, section, title_en, title_ar, outlet_en, outlet_ar, published_date, summary_en, summary_ar, article_url, image_url, is_published) VALUES ('press-asdaasudania-awareness-2025', 'ev-digital-awareness-campaign-2025', 'micro_land_group', 'MicroLand Digital Awareness Campaign in Khartoum (Asdaa Sudania)', 'أصداء سودانية: حملة مايكرولاند للوعي الرقمي بالخرطوم (30 أبريل 2025)', 'Asdaa Sudania', 'صحيفة أصداء سودانية', '2025-04-30', 'Article detailing digital safety, combating AI deepfakes, and MicroLand record of 200+ programs and 75,000+ trainees.', 'مقال وتوثيق لحملة مايكرولاند للوعي الرقمي ومكافحة التزييف العميق وسجل المركز التدريبي (200+ برنامج و75,000 متدرب).', 'https://asdaasudania.com/30/40431/', '/media/official/digital_awareness_campaign_2025.jpg', TRUE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.esports_profile (id, federation_name_en, federation_name_ar, overview_en, overview_ar, vision_en, vision_ar, mission_en, mission_ar, president_name_en, president_name_ar, president_title_en, president_title_ar, president_bio_en, president_bio_ar, president_photo, status_note_en, status_note_ar) VALUES ('sudan-esports-main', 'MicroLand Academy & Club for Sports and Esports (M.L.A.S.E.S)', 'أكاديمية ونادي مايكرولاند للرياضة والرياضة الإلكترونية', 'Dedicated track for MicroLand Academy & Club for Sports and Esports (M.L.A.S.E.S) within the MicroLand Nexus ecosystem, hosting academy squads, junior physical & digital conditioning, championships, competitions, and youth festivals in Omdurman.', 'المسار المؤسسي والرياضي المتخصص لأكاديمية ونادي مايكرولاند للرياضة والرياضة الإلكترونية (M.L.A.S.E.S) ضمن منظومة MicroLand Nexus، ويضم إدارة الأكاديمية والنادي، وفرق الناشئين، والبطولات والمسابقات، والمشاركات الرياضية والشبابية، ومهرجان مايكرولاند للرياضات الإلكترونية والأنمي.', 'Building an integrated sports and esports academy & club in Sudan that nurtures champions through discipline, physical fitness, and competitive digital excellence.', 'بناء أكاديمية ونادٍ رائد للرياضة والرياضة الإلكترونية في السودان لصناعة الأبطال من خلال الانضباط واللياقة البدنية والتميز التنافسي الرقمي.', 'Empowering youth and junior cohorts across sports and esports through structured coaching, accredited championships, and community sports culture.', 'تأهيل الشباب والناشئين في المجالات الرياضية والرياضة الإلكترونية عبر برامج تدريب متكاملة وبطولات معتمدة ومشاركات مجتمعية موثقة.', 'Eng. Nizar Hassan Hussein Ahmed', 'المهندس نزار حسن حسين أحمد', 'Founder & President — MicroLand Academy & Club for Sports and Esports', 'مؤسس ورئيس أكاديمية ونادي مايكرولاند للرياضة والرياضة الإلكترونية', 'Leads MicroLand Academy & Club for Sports and Esports (M.L.A.S.E.S) in Omdurman, pioneering youth sports conditioning, esports leagues, and the MicroLand Esports & Anime Festival.', 'يقود أكاديمية ونادي مايكرولاند للرياضة والرياضة الإلكترونية (M.L.A.S.E.S) بأم درمان، مشرفاً على إعداد فرق الناشئين، والدوري والبطولات التنافسية، ومهرجان مايكرولاند للرياضات الإلكترونية والأنمي.', '/media/official/nizar_fb_portrait.jpg', 'Official academy policy: Club rosters, coaching teams, and championship brackets are published strictly from verified MicroLand Academy & Club records.', 'سياسة التوثيق المعتمدة: تُنشر قوائم فرق الأكاديمية والنادي وجداول البطولات والنتائج حصراً وفق السجلات الرسمية المعتمدة.') ON CONFLICT (id) DO NOTHING;
INSERT INTO public.esports_entities (id, entity_type, title_en, title_ar, subtitle_en, subtitle_ar, period, status, details_en, details_ar, image_url, metadata, display_order, is_published) VALUES ('ee-republic-championship-2026', 'tournament', 'Republic of Sudan E-Sports Championship No. (1) 2026', 'بطولة الجمهورية السودانية للرياضات الإلكترونية 2026 — النسخة الأولى', '8 Titles · FIFA, PUBG Mobile, Mobile Legends, Chess, Call of Duty & More', '8 ألعاب إلكترونية · FIFA وPUBG Mobile وMobile Legends والشطرنج وCall of Duty', 'Nov 5 – Nov 25, 2026', 'Ongoing', 'Supervised by the Federal Ministry of Youth & Sports; registration opened Nov 5, qualifiers started Nov 15, and official inauguration took place Nov 25, 2026 at Omdurman Cultural Center.', 'بإشراف وزارة الشباب والرياضة الاتحادية؛ فُتح التسجيل في 5 نوفمبر، وانطلقت التصفيات في 15 نوفمبر، ودُشّنت رسمياً في 25 نوفمبر 2026 بالمركز الثقافي بأم درمان.', '/media/official/republic_esports_championship_2026.jpg', '{}'::jsonb, 1, TRUE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.esports_entities (id, entity_type, title_en, title_ar, subtitle_en, subtitle_ar, period, status, details_en, details_ar, image_url, metadata, display_order, is_published) VALUES ('ee-sudan-esports-league', 'competition', 'Sudanese Esports League (Media & Federation Initiative)', 'الدوري السوداني للرياضات الإلكترونية', 'Presented by Eng. Nizar Hassan Hussein Ahmed on Khartoum TV', 'مشروع منظومة الدوري الاحترافي للرياضات الإلكترونية في السودان', '2026', 'Ongoing', 'Addressed during the Khartoum TV briefing (/reel/1154213397062594/) as a strategic framework toward building an organized digital sports industry, youth empowerment, and investment opportunities in Sudan.', 'استُعرض في الحوار التلفزيوني بقناة الخرطوم الفضائية بوصفه خطوة استراتيجية نحو بناء منظومة رياضية رقمية احترافية وصناعة واقتصاد واعد للشباب في السودان.', '/media/official/khartoum_tv_esports_interview.jpg', '{}'::jsonb, 2, TRUE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.esports_entities (id, entity_type, title_en, title_ar, subtitle_en, subtitle_ar, period, status, details_en, details_ar, image_url, metadata, display_order, is_published) VALUES ('ee-mlases-junior-academy', 'participation', 'MicroLand Academy Junior Squad Training — Omdurman', 'فريق الناشئين — أكاديمية مايكرولاند للرياضة والرياضة الإلكترونية بأم درمان', 'Coached by Coach Mohamed Zakaria · Physical Fitness, Discipline & Esports Readiness', 'بإشراف الكوتش محمد زكريا · اللياقة البدنية والانضباط وصناعة الأبطال', '2026', 'Ongoing', 'Inaugurated in Omdurman (/reel/835169789111418/) with junior cohorts in yellow & blue kits combining physical conditioning, discipline, and national team aspiration.', 'تدشين تمارين الناشئين الميدانية بأم درمان بقيادة الكوتش محمد زكريا لدمج اللياقة البدنية والانضباط والانتماء الوطني مع إعداد أبطال المستقبل.', '/media/official/microland_esports_academy_banner.jpg', '{}'::jsonb, 3, TRUE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.online_courses (id, code, platform, title_en, title_ar, category_en, category_ar, instructor_en, instructor_ar, entity_en, entity_ar, session_date, time_label, duration_hours, summary_en, summary_ar, topics_en, topics_ar, has_meeting_link, status, is_hidden) VALUES ('onl-meet-digital-transformation', 'ONL-01', 'Google Meet', 'Institutional Digital Transformation & Cloud Operations Bootcamp', 'المعسكر التفاعلي للتحول الرقمي وإدارة العمليات السحابية', 'Digital Transformation', 'التحول الرقمي والمؤسسي', 'Eng. Nizar Hassan Hussein Ahmed', 'م. نزار حسن حسين أحمد', 'MicroLand Organization for Education & Sustainable Digital Learning', 'منظمة مايكرولاند للتعليم والتعليم الرقمي المستدام', '2026-12-08', '19:00 - 21:00 (Sudan Time)', 6, 'Interactive live sessions via Google Meet guiding institutions and professionals through modern workflow digitization, secure cloud workspace rollout, and operational KPIs.', 'جلسات تدريبية مباشرة وتفاعلية عبر Google Meet لبناء قدرات المؤسسات والكوادر في أتمتة الإجراءات، التحول السحابي الآمن، ومؤشرات الأداء الرقمية.', '["01. Auditing institutional workflows before digitization","02. Cloud collaboration architecture and access governance","03. Building resilient digital service portals"]'::jsonb, '["01. تقييم بيئة العمل المؤسسية قبل التحول الرقمي","02. إدارة فرق العمل السحابية وحوكمة الصلاحيات","03. تصميم بوابات الخدمات الإلكترونية عالية الاعتمادية"]'::jsonb, TRUE, 'Upcoming', FALSE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.online_course_rooms (course_id, meeting_url, meeting_passcode) VALUES ('onl-meet-digital-transformation', 'https://meet.google.com/mln-dtf-2026', 'MLN-MEET-2026') ON CONFLICT (course_id) DO NOTHING;
INSERT INTO public.online_courses (id, code, platform, title_en, title_ar, category_en, category_ar, instructor_en, instructor_ar, entity_en, entity_ar, session_date, time_label, duration_hours, summary_en, summary_ar, topics_en, topics_ar, has_meeting_link, status, is_hidden) VALUES ('onl-zoom-cybersecurity-defense', 'ONL-02', 'Zoom', 'Applied Cybersecurity Defense & Zero-Trust Systems Workshop', 'ورشة الأمن السيبراني التطبيقي وحماية الأنظمة وفق معايير الثقة الصفرية', 'Cybersecurity', 'الأمن السيبراني', 'MicroLand Engineering & Security Team', 'فريق الهندسة والأمن السيبراني — مايكرولاند', 'MicroLand Digital Transformation, Drones & AI Investment Co.', 'شركة مايكرولاند للتحول الرقمي لطائرات الدرون والذكاء الاصطناعي للاستثمار', '2026-12-12', '20:00 - 22:00 (Sudan Time)', 4, 'Hands-on live Zoom training with breakout labs covering account hardening, role isolation, API defensive engineering, and institutional incident response.', 'تدريب تطبيقي مباشر عبر Zoom مع مجموعات نقاش عملية حول تحصين الحسابات، عزل الصلاحيات، تأمين واجهات البرمجة، وخطط الاستجابة للحوادث السيبرانية.', '["01. Defending organizations against phishing & credential theft","02. Role-based access control and database rule auditing","03. Live incident triage walkthrough in Zoom breakout labs"]'::jsonb, '["01. التصدي لهجمات التصيد وانتحال الهوية المؤسسية","02. تصميم سياسات الصلاحيات الأقل وحماية قواعد البيانات","03. تطبيقات عملية لاستجابة الطوارئ السيبرانية عبر غرف Zoom"]'::jsonb, TRUE, 'Live Now', FALSE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.online_course_rooms (course_id, meeting_url, meeting_passcode) VALUES ('onl-zoom-cybersecurity-defense', 'https://zoom.us/j/98422104750', '842026') ON CONFLICT (course_id) DO NOTHING;
INSERT INTO public.online_courses (id, code, platform, title_en, title_ar, category_en, category_ar, instructor_en, instructor_ar, entity_en, entity_ar, session_date, time_label, duration_hours, summary_en, summary_ar, topics_en, topics_ar, has_meeting_link, status, is_hidden) VALUES ('onl-meet-drones-ai-sciences', 'ONL-03', 'Google Meet', 'Peaceful Drone Applications & Applied Artificial Intelligence Seminar', 'الندوة التطبيقية لتقنيات الدرون السلمية والذكاء الاصطناعي', 'Drones & Applied AI', 'الدرون والذكاء الاصطناعي', 'MicroLand Technical Research Committee', 'اللجنة العلمية والتقنية — مؤتمر مايكرولاند', 'MicroLand Digital Transformation, Drones & AI Investment Co.', 'شركة مايكرولاند للتحول الرقمي لطائرات الدرون والذكاء الاصطناعي للاستثمار', '2026-12-18', '18:30 - 20:30 (Sudan Time)', 3, 'Live Google Meet seminar exploring peaceful civil UAV usage in precision agriculture, surveying, emergency logistics, and computer-vision AI analytics.', 'لقاء علمي مباشر عبر Google Meet يستعرض الاستخدامات السلمية لطائرات الدرون في الزراعة الذكية، المسح الهندسي، وتحليل الصور بالذكاء الاصطناعي.', '["01. Civil drone mission planning for agricultural and infrastructure surveys","02. Computer vision pipelines and telemetry safety standards","03. Interactive Q&A with MicroLand Drones & AI engineers"]'::jsonb, '["01. تخطيط مهام الدرون السلمية للمسح الزراعي والهندسي","02. دمج خوارزميات الرؤية الحاسوبية ومعايير السلامة التشغيلية","03. جلسة حوار مفتوحة مع مهندسي التحول الرقمي والدرون"]'::jsonb, TRUE, 'Upcoming', FALSE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.online_course_rooms (course_id, meeting_url, meeting_passcode) VALUES ('onl-meet-drones-ai-sciences', 'https://meet.google.com/mln-drone-ai', 'DRONE2026') ON CONFLICT (course_id) DO NOTHING;
INSERT INTO public.online_courses (id, code, platform, title_en, title_ar, category_en, category_ar, instructor_en, instructor_ar, entity_en, entity_ar, session_date, time_label, duration_hours, summary_en, summary_ar, topics_en, topics_ar, has_meeting_link, status, is_hidden) VALUES ('onl-zoom-esports-club-management', 'ONL-04', 'Zoom', 'Sports & Esports Academy Coaching, Conditioning & Tournament Operations', 'دورة إدارة وتدريب فرق الرياضة البدنية والرياضة الإلكترونية وتنظيم البطولات', 'Sports & Esports Management', 'الرياضة والرياضة الإلكترونية', 'MicroLand Academy & Club Technical Directorate', 'الإدارة الفنية لأكاديمية ونادي مايكرولاند', 'MicroLand Academy & Club for Sports and Esports', 'أكاديمية ونادي مايكرولاند للرياضة والرياضة الإلكترونية', '2026-12-22', '19:30 - 21:30 (Sudan Time)', 4, 'Interactive Zoom coaching workshop for athletes, club managers, and junior coordinators covering balanced physical conditioning and official esports tournament brackets.', 'برنامج تدريبي تفاعلي عبر Zoom للاعبين ومديري الفرق ومنسقي الناشئين حول التوازن بين التأهيل البدني والتنافسية الرقمية وتنظيم البطولات المعتمدة.', '["01. Balanced physical athletics and cognitive focus routines","02. Academy scouting, player discipline, and youth mentorship","03. Designing tournament regulations and sponsorship decks"]'::jsonb, '["01. برنامج التوازن بين اللياقة البدنية والتركيز الذهني للرياضيين","02. استقطاب الناشئين ومعايير الانضباط والتأهيل بالأكاديمية","03. قواعد تنظيم البطولات الاحترافية وبناء ملفات الرعاية"]'::jsonb, TRUE, 'Upcoming', FALSE) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.online_course_rooms (course_id, meeting_url, meeting_passcode) VALUES ('onl-zoom-esports-club-management', 'https://zoom.us/j/95133082419', 'CLUB2026') ON CONFLICT (course_id) DO NOTHING;

-- ============================================================================
-- FIRST SUPER ADMIN SETUP STEP (Run ONLY after creating user in Supabase Auth)
-- Example (replace with your own admin email created in Auth -> Users):
--   SELECT public.assign_super_admin_by_email('your-admin@example.com', 'Platform Super Admin');
-- ============================================================================
INSERT INTO public.cms_blobs (key, value_json) VALUES ('group_entities', '[{"id":"entity-microland-edu-org","code":"01","sector":"education","trackId":"micro_land_group","tracks":["micro_land_group","micro_land_conferences"],"nameAr":"منظمة مايكرولاند للتعليم والتعليم الرقمي المستدام","nameEn":"MicroLand Organization for Education & Sustainable Digital Learning","legalFormAr":"منظمة تعليمية متخصصة","legalFormEn":"Specialized Education Organization","sectorLabelAr":"التعليم والتدريب الرقمي","sectorLabelEn":"Education & Digital Learning","summaryAr":"منظمة غير ربحية وتنموية تركز على نشر ثقافة التعليم الرقمي المستدام، وبناء المناهج التقنية الميسرة، ومبادرات محو الأمية الرقمية وتأهيل الشباب والطلاب.","summaryEn":"Dedicated educational organization advancing sustainable digital learning ecosystems, accessible technical curricula, and youth digital literacy programs.","mandatesAr":["إعداد وتطوير برامج التعليم الرقمي المستدام والمنصات التفاعلية والمسموعة.","تنفيذ الملتقيات العلمية والورش المجانية للطلاب والباحثين والمؤسسات.","بناء شراكات أكاديمية مع الجامعات ومراكز البحث لتقليص الفجوة الرقمية."],"mandatesEn":["Designing sustainable digital learning curricula, audio courses, and interactive portals.","Delivering free academic workshops and scientific forums for students and researchers.","Forging academic partnerships with universities to bridge the digital skills gap."],"primaryRoute":"/audio-courses","ctaLabelAr":"استكشاف البرامج التعليمية","ctaLabelEn":"Explore Educational Programs","logoUrl":"/media/entities/education/logo.png","logoAltUrl":"/media/entities/education/logo-alt.png"},{"id":"entity-goldland-development","code":"02","sector":"education","trackId":"micro_land_group","tracks":["micro_land_group","micro_land_conferences"],"nameAr":"منظمة قولد لاند للتنمية","nameEn":"GoldLand Organization for Development","legalFormAr":"منظمة تنموية ومجتمعية","legalFormEn":"Development & Community Organization","sectorLabelAr":"التنمية البشرية والمجتمعية","sectorLabelEn":"Human & Community Development","summaryAr":"الذراع التنموي للمجموعة المعني ببرامج التنمية المستدامة، وتمكين المجتمعات المحلية، وإعادة تأهيل الكوادر والمرافق في الولايات والمدن السودانية.","summaryEn":"The Group development arm dedicated to sustainable community resilience, vocational empowerment, and regional capacity-building initiatives.","mandatesAr":["تنفيذ مبادرات التنمية البشرية وتمكين الشباب والمرأة في الولايات والمحليات.","تنسيق شراكات إعادة الإعمار والتأهيل المهني مع المجالس والجهات الرسمية.","رعاية المبادرات الثقافية والاجتماعية والمشاريع التنموية في دنقلا والخرطوم."],"mandatesEn":["Implementing youth and women empowerment initiatives across states and localities.","Coordinating vocational rehabilitation partnerships with public development councils.","Supporting cultural, media, and community projects in Khartoum and Dongola."],"primaryRoute":"/projects","ctaLabelAr":"مشاريع التنمية والشراكات","ctaLabelEn":"Development Projects","logoUrl":"/media/entities/goldland/logo.png","posterUrl":"/media/entities/goldland/poster.jpg","visionAr":"مجتمعات منتجة وممكنة، تتمتع بفرص التنمية المستدامة والعدالة في الوصول إلى المعرفة والخدمات والموارد.","visionEn":"Productive, empowered communities enjoying sustainable development opportunities and equitable access to knowledge, services, and resources.","missionAr":"العمل على تمكين المجتمعات وتطوير قراراتها الاقتصادية والاجتماعية والتعليمية، من خلال المبادرات التنموية والبرامج الإنسانية والشراكات الفاعلة.","missionEn":"Empowering communities and strengthening their economic, social, and educational decisions through development initiatives, humanitarian programs, and effective partnerships.","goalsAr":["تعزيز التنمية المجتمعية المستدامة.","تمكين الشباب والمرأة اقتصادياً واجتماعياً.","دعم التعليم والتدريب وبناء القدرات.","تعزيز الأمن الغذائي والمشروعات الإنتاجية.","تعزيز المواطنة البيئية والصحية والإنسانية.","تنفيذ برامج الإصحاح والتنمية المستدامة.","بناء شراكات مع المؤسسات الوطنية والدولية."],"goalsEn":["Promoting sustainable community development.","Empowering youth and women economically and socially.","Supporting education, training, and capacity building.","Strengthening food security and productive enterprises.","Advancing environmental, health, and humanitarian citizenship.","Implementing sanitation and sustainable development programs.","Building partnerships with national and international institutions."]},{"id":"entity-microland-tech-drones-ai","code":"03","sector":"technology","trackId":"micro_land_conferences","tracks":["micro_land_group","micro_land_conferences"],"nameAr":"شركة مايكرولاند للتحول الرقمي لطائرات الدرون والذكاء الاصطناعي للاستثمار","nameEn":"MicroLand Digital Transformation, Drones & AI Investment Co.","legalFormAr":"شركة تقنية واستثمارية","legalFormEn":"Technology & Investment Company","sectorLabelAr":"التحول الرقمي والدرون والذكاء الاصطناعي","sectorLabelEn":"Digital Transformation, Drones & AI","summaryAr":"الشركة الرائدة ضمن المجموعة في حلول التحول الرقمي للمؤسسات، والاستخدامات السلمية لطائرات الدرون في الزراعة والمسح الهندسي، وتطبيقات الذكاء الاصطناعي والاستثمار التقني.","summaryEn":"Flagship enterprise technology & investment company delivering institutional digital transformation, peaceful civil drone solutions, and applied AI investments.","mandatesAr":["تصميم منظومات التحول الرقمي، اللوحات الذكية، والأتمتة المؤسسية للوزارات والشركات.","تطوير وتوطين الاستخدامات السلمية لطائرات الدرون في الزراعة الذكية والطوارئ والمساحة.","قيادة المؤتمرات العلمية المتخصصة في الدرون والذكاء الاصطناعي والأمن السيبراني."],"mandatesEn":["Building enterprise digital transformation, smart executive dashboards, and automation systems.","Advancing peaceful civil drone technology for precision agriculture and engineering surveys.","Leading scientific conferences on drones, applied AI, and cybersecurity resilience."],"primaryRoute":"/conferences","ctaLabelAr":"مؤتمرات الدرون والتحول الرقمي","ctaLabelEn":"Drones & Digital Conferences","featuredSpan":true,"logoUrl":"/media/entities/digital-drones/logo.png","posterUrl":"/media/entities/digital-drones/poster.jpg","visionAr":"الريادة في تقديم حلول التحول الرقمي وتقنيات الطائرات بدون طيار والذكاء الاصطناعي، لبناء مستقبل أكثر ذكاءً وكفاءة واستدامة.","visionEn":"Leading in digital transformation, unmanned aerial systems, and artificial intelligence solutions to build a smarter, more efficient, and sustainable future.","missionAr":"تطوير وتوظيف التقنيات الرقمية والطائرات بدون طيار والذكاء الاصطناعي والاستشعار عن بعد، لتقديم حلول مبتكرة في مجالات التنمية والإنتاج والخدمات وإدارة الموارد.","missionEn":"Developing and applying digital technologies, drones, AI, and remote sensing to deliver innovative solutions in development, production, services, and resource management.","goalsAr":["تقديم حلول التحول الرقمي للمؤسسات والقطاعات المختلفة.","تطوير خدمات الطائرات بدون طيار وتطبيقاتها المدنية والتنموية.","توظيف الذكاء الاصطناعي والاستشعار عن بعد وتطبيقاته.","تقديم خدمات المسح الجوي والتصوير والخرائط الرقمية.","تنفيذ حلول الزراعة الذكية وحماية الموارد الطبيعية.","تنفيذ برامج التدريب والتأهيل في تقنيات الدرون.","تطوير التقنيات والمنصات والحلول الذكية."],"goalsEn":["Delivering digital transformation solutions for institutions and diverse sectors.","Advancing drone services and their civil and development applications.","Applying artificial intelligence and remote sensing technologies.","Providing aerial survey, imaging, and digital mapping services.","Implementing smart agriculture and natural resource protection solutions.","Delivering training and qualification programs in drone technologies.","Developing smart technologies, platforms, and solutions."]},{"id":"entity-sudanese-esports-investment","code":"04","sector":"sports","trackId":"sudan_esports","tracks":["micro_land_group","sudan_esports"],"nameAr":"الشركة السودانية للرياضات الإلكترونية والاستثمار الرياضي","nameEn":"Sudanese Company for Esports & Sports Investment","legalFormAr":"شركة استثمار رياضي ورقمي","legalFormEn":"Sports & Esports Investment Company","sectorLabelAr":"الاستثمار الرياضي والرياضات الإلكترونية","sectorLabelEn":"Esports & Sports Investment","summaryAr":"كيان استثماري متخصص في تطوير صناعة الرياضات الإلكترونية والبنية التحتية للبطولات والرعايات وإدارة المشاريع الرياضية الاقتصادية.","summaryEn":"Commercial investment arm structuring esports leagues, arena infrastructure, sponsorships, and sustainable sports economy ventures.","mandatesAr":["تطوير نماذج الاستثمار والرعاية التسويقية للبطولات والمهرجانات الكبرى.","إدارة الأصول والمنصات الرقمية للبطولات التنافسية واستقطاب الشركاء.","ربط القطاع الخاص والمؤسسات بالفعاليات الرياضية والرقمية الواعدة."],"mandatesEn":["Structuring commercial sponsorships and investment portfolios for major tournaments.","Operating competitive league platforms and institutional partner activations.","Connecting private enterprise partners with youth sports and gaming ecosystems."],"primaryRoute":"/academy","ctaLabelAr":"ملف الاستثمار والبطولات","ctaLabelEn":"Investment & Leagues","logoUrl":"/media/entities/sudanese-esports/logo.png","posterUrl":"/media/entities/sudanese-esports/poster.jpg","visionAr":"الريادة في صناعة الاستثمار الرياضي والرياضات الإلكترونية، وبناء اقتصاد رياضي سوداني منافس إقليمياً ودولياً.","visionEn":"Leading the sports investment and esports industry and building a Sudanese sports economy competitive regionally and internationally.","missionAr":"تطوير صناعة الرياضة والرياضات الإلكترونية من خلال الاستثمار والابتكار والتحول الرقمي، واكتشاف المواهب، وتوفير بيئة احترافية تدعم الإنتاج الرياضي وتفتح آفاقاً اقتصادية جديدة.","missionEn":"Developing the sports and esports industry through investment, innovation, and digital transformation, discovering talent, and providing a professional environment that supports sports production and opens new economic horizons.","goalsAr":["تطوير قطاع الرياضات الإلكترونية في السودان.","استقطاب وتنظيم الاستثمارات الرياضية.","إنشاء وإدارة المنشآت والمراكز والأكاديميات الرياضية.","تنظيم البطولات والدورات والملتقيات الرياضية.","اكتشاف ورعاية المواهب الرياضية والإلكترونية.","تطوير منصات المحتوى والألعاب الرقمية.","بناء شراكات مع الاتحادات والمؤسسات والشركات المحلية."],"goalsEn":["Developing the esports sector in Sudan.","Attracting and organizing sports investments.","Establishing and managing sports facilities, centers, and academies.","Organizing tournaments, courses, and sports forums.","Discovering and nurturing athletic and esports talent.","Developing digital content and gaming platforms.","Building partnerships with federations, institutions, and local companies."]},{"id":"entity-microland-sports-academy","code":"05","sector":"sports","trackId":"sudan_esports","tracks":["micro_land_group","sudan_esports"],"nameAr":"أكاديمية مايكرولاند للتدريب الرياضي والرياضة الإلكترونية","nameEn":"MicroLand Academy for Sports & Esports Training","legalFormAr":"أكاديمية تدريب وتأهيل","legalFormEn":"Sports & Esports Academy","sectorLabelAr":"التدريب الرياضي وتأهيل الأبطال","sectorLabelEn":"Athletic & Esports Coaching","summaryAr":"أكاديمية متخصصة في اكتشاف وتدريب وتأهيل المواهب الرياضية والإلكترونية، ورفع الجاهزية الذهنية والبدنية والانضباط التنافسي للاعبين والمدربين.","summaryEn":"Dedicated training academy scouting and coaching sports and esports athletes under structured physical, cognitive, and tactical curricula.","mandatesAr":["إعداد وتنفيذ برامج تدريب اللاعبين والمدربين وفق معايير تنافسية حديثة.","تأهيل فرق الناشئين والمواهب الجامعية للمشاركة في البطولات الرسمية.","دمج المهارات التكتيكية مع التوعية بالصحة النفسية والبدنية للرياضيين."],"mandatesEn":["Delivering structured coaching tracks for competitive players and team managers.","Developing youth and collegiate rosters for national and regional competitions.","Integrating tactical gaming mastery with physical wellness and sports discipline."],"primaryRoute":"/academy","ctaLabelAr":"برامج الأكاديمية","ctaLabelEn":"Academy Programs","logoUrl":"/media/entities/sports-academy/logo.png"},{"id":"entity-microland-sports-club","code":"06","sector":"sports","trackId":"sudan_esports","tracks":["micro_land_group","sudan_esports"],"nameAr":"نادي مايكرولاند للرياضة البدنية والرياضة الإلكترونية","nameEn":"MicroLand Club for Physical Sports & Esports","legalFormAr":"نادي رياضي وتنافسي","legalFormEn":"Physical & Esports Club","sectorLabelAr":"الرياضة البدنية والأنشطة التنافسية","sectorLabelEn":"Physical & Competitive Club","summaryAr":"نادي رياضي يجمع بين الأنشطة البدنية واللياقة والرياضات التنافسية الإلكترونية في بيئة شبابية متوازنة تنظم المنافسات والمهرجانات والفرق المعتمدة.","summaryEn":"Dynamic multi-discipline club uniting physical athletic teams, fitness programs, and official esports competition rosters.","mandatesAr":["تشكيل وإدارة الفرق التنافسية في الرياضات البدنية والرياضات الإلكترونية.","تنظيم البطولات الداخلية والمهرجانات الجماهيرية في الخرطوم والولايات.","توفير بيئة نادٍ متوازنة تعزز الروح الرياضية والتنافس الشريف."],"mandatesEn":["Managing active rosters across both physical athletics and competitive esports titles.","Hosting community festivals, league fixtures, and youth tournaments.","Promoting balanced athletic fitness, sportsmanship, and teamwork."],"primaryRoute":"/academy","ctaLabelAr":"دخول صفحة النادي","ctaLabelEn":"Visit Club Hub","logoUrl":"/media/entities/sports-club/logo.png"},{"id":"entity-qasr-alnada-commerce","code":"07","sector":"commerce","trackId":"micro_land_group","tracks":["micro_land_group","micro_land_conferences"],"nameAr":"أعمال قصر الندى التجارية","nameEn":"Qasr Al-Nada Commercial Works","legalFormAr":"نشاط تجاري وتنفيذي","legalFormEn":"Commercial Works & Logistics","sectorLabelAr":"الأعمال التجارية والتجهيزات","sectorLabelEn":"Commerce, Supply & Event Logistics","summaryAr":"الذراع التجاري الداعم لمجموعة مايكرولاند في التوريدات التقنية والتجهيزات المكتبية والمشاريع المشتركة في دنقلا والولاية الشمالية والخرطوم.","summaryEn":"Group commercial arm supporting hardware supply, institutional procurement, exhibition logistics, and regional partnerships across Northern State and Khartoum.","mandatesAr":["توريد الأجهزة والتجهيزات التقنية والمكتبية للمشاريع والمراكز التدريبية.","تنفيذ الشراكات اللوجستية والتدريبية الميدانية بالولاية الشمالية ودنقلا.","دعم المعارض التجارية والتقنية والأنشطة الاستثمارية للمجموعة."],"mandatesEn":["Managing institutional procurement and technology hardware supply chains.","Co-executing regional training and commercial partnerships in Dongola & Northern State.","Supporting exhibition operations, booths, and group commercial ventures."],"primaryRoute":"/partners","ctaLabelAr":"الشراكات والأعمال التجارية","ctaLabelEn":"Commercial Partnerships","logoUrl":"/media/entities/qasr-alnada/logo.png","posterUrl":"/media/entities/qasr-alnada/poster.jpg","visionAr":"أن تكون علامة تجارية رائدة في مجال الأعمال التجارية والاستثمار والخدمات، والمساهمة في تنشيط الحركة الاقتصادية وبناء علاقات تجارية مستدامة.","visionEn":"To be a leading commercial, investment, and services brand, contributing to economic vitality and building sustainable business relationships.","missionAr":"تقديم خدمات تجارية واستثمارية متكاملة تقوم على الجودة والثقة والابتكار، وتوفير حلول فعالة تلبي احتياجات الأسواق والعملاء، وتدعم نمو الأعمال والشراكات الاقتصادية.","missionEn":"Providing integrated commercial and investment services built on quality, trust, and innovation, delivering effective solutions that meet market and customer needs and support business growth and economic partnerships.","goalsAr":["تنمية وتوسيع الأنشطة التجارية والاستثمارية.","تطوير خدمات التجارة والتوريد والتجزئة.","بناء شراكات مع الموردين والمستثمرين والعملاء.","استقطاب فرص العمل والمشروعات الجديدة.","تعزيز القدرة التنافسية والتسويق الرقمي.","توفير خدمات تجارية تسهم في الجودة والالتزام.","بناء علامة تجارية موثوقة في السوق المحلي والإقليمي."],"goalsEn":["Growing and expanding commercial and investment activities.","Developing trade, supply, and retail services.","Building partnerships with suppliers, investors, and clients.","Attracting business opportunities and new projects.","Strengthening competitiveness and digital marketing.","Providing commercial services grounded in quality and commitment.","Building a trusted brand in local and regional markets."]},{"id":"entity-microland-training-center","code":"08","sector":"education","trackId":"micro_land_group","tracks":["micro_land_group","micro_land_conferences"],"nameAr":"مركز مايكرولاند للتدريب","nameEn":"MicroLand Training Center","legalFormAr":"مركز تدريب وتأهيل تقني","legalFormEn":"Technical Training & Capacity Building Center","sectorLabelAr":"التدريب التقني وبناء القدرات","sectorLabelEn":"Technical Training & Capacity Building","summaryAr":"المركز التأسيسي للمجموعة منذ عام 2018، يقدم برامج الحاسوب والتطبيقات العملية وبناء القدرات التقنية للشباب والطلاب والكوادر المؤسسية في الخرطوم وأم درمان.","summaryEn":"The Group’s founding training institution since 2018, delivering computer skills, practical applications, and technical capacity-building programs for youth, students, and institutional staff in Khartoum and Omdurman.","mandatesAr":["تقديم دورات أساسيات الحاسوب والتطبيقات المكتبية والعملية للمبتدئين.","بناء القدرات التقنية وتأهيل الشباب والطلاب لسوق العمل الرقمي.","تنفيذ البرامج التدريبية المدمجة والميدانية في الخرطوم وأم درمان."],"mandatesEn":["Delivering foundational computer, office, and practical application courses for beginners.","Building technical capacities and preparing youth and students for the digital labor market.","Running blended and field training programs in Khartoum and Omdurman."],"primaryRoute":"/projects","ctaLabelAr":"برامج ومشاريع التدريب","ctaLabelEn":"Training Programs & Projects","logoUrl":"/media/entities/training-center/logo.png"}]'::jsonb) ON CONFLICT (key) DO NOTHING;
INSERT INTO public.cms_blobs (key, value_json) VALUES ('audio_courses', '[{"id":"aud-digital-transformation-essentials","code":"AUD-01","categoryEn":"Digital Transformation","categoryAr":"التحول الرقمي","titleEn":"Institutional Digital Transformation & Smart Operations","titleAr":"مبادئ التحول الرقمي المؤسسي وإدارة العمليات الذكية","descriptionEn":"Concise audio modules guiding executives and staff on workflow automation, smart dashboards, and resilient public-sector digital adoption.","descriptionAr":"سلسلة دروس صوتية مركزة لتأهيل القيادات والكوادر حول أتمتة بيئات العمل، وبناء لوحات المؤشرات الذكية، والتحول الرقمي للمؤسسات.","instructorEn":"Eng. Nizar Hassan Hussein Ahmed","instructorAr":"م. نزار حسن حسين أحمد","entityEn":"MicroLand Organization for Education & Sustainable Digital Learning","entityAr":"منظمة مايكرولاند للتعليم والتعليم الرقمي المستدام","totalDurationLabel":"28 min · 3 Episodes","episodes":[{"id":"ep-dt-1","number":"01","titleEn":"Foundations of Digital Transformation in Sudan","titleAr":"أسس التحول الرقمي في المؤسسات والوزارات","durationLabel":"09:15","durationSec":555,"summaryEn":"Mapping paper processes to structured digital records and setting clear KPIs.","summaryAr":"تحويل الدورات المستندية الورقية إلى أنظمة رقمية موثقة ومؤشرات أداء واضحة.","transcriptEn":"Welcome to Episode 1 of Institutional Digital Transformation. True modernization starts not with software alone, but by mapping every citizen or client workflow, eliminating redundant handoffs, and designing verifiable audit trails.","transcriptAr":"أهلاً بكم في الحلقة الأولى من مسار التحول الرقمي المؤسسي. لا يبدأ التحول الرقمي بشراء الأنظمة فحسب، بل بإعادة هندسة الإجراءات وتقليل الخطوات الورقية وتصميم سجل رقمي واضح للمساءلة وسرعة الإنجاز."},{"id":"ep-dt-2","number":"02","titleEn":"Executive Smart Dashboards & Real-Time Reporting","titleAr":"تصميم اللوحات الذكية وتقارير متابعة القرار","durationLabel":"10:10","durationSec":610,"summaryEn":"How executive dashboards translate departmental data into daily leadership insights.","summaryAr":"كيف تتحول بيانات الإدارات إلى مؤشرات فورية تساعد صانع القرار على المتابعة اليومية.","transcriptEn":"In this session we examine smart executive dashboards applied in ministry and enterprise training programs, highlighting unified KPI architecture and timely bottleneck detection.","transcriptAr":"نستعرض في هذا الدرس منهجية بناء اللوحات الذكية للقيادات الإدارية كما طُبقت في برامجنا التدريبية، مع التركيز على توحيد مصادر البيانات واكتشاف اختناقات العمل مبكراً."},{"id":"ep-dt-3","number":"03","titleEn":"Managing Teams Through Digital Adoption","titleAr":"قيادة الفرق البشرية وإدارة التغيير الرقمي","durationLabel":"08:35","durationSec":515,"summaryEn":"Equipping teams with structured training and ongoing coaching so digital systems endure.","summaryAr":"بناء قدرات الكوادر وتذليل تحديات الانتقال لضمان استدامة العمل بالأنظمة الحديثة.","transcriptEn":"Technology succeeds when teams trust it. Continuous technical coaching, bilingual documentation, and phased rollouts empower every team member to succeed.","transcriptAr":"نجاح التقنية يرتبط بثقة الفريق البشري. التدريب العملي المتدرج والأدلة الإرشادية الواضحة هما الضمان الحقيقي لاستدامة أي مشروع تحول رقمي داخل المؤسسة."}]},{"id":"aud-cybersecurity-resilience","code":"AUD-02","categoryEn":"Cybersecurity","categoryAr":"الأمن السيبراني","titleEn":"Practical Cybersecurity & Zero-Trust Institutional Hygiene","titleAr":"الأمن السيبراني التطبيقي وحماية الأنظمة المؤسسية","descriptionEn":"Audio lessons covering phishing defense, multi-factor identity hygiene, database access isolation, and incident readiness.","descriptionAr":"دروس صوتية عملية حول التصدي لهجمات التصيد، وتحصين الحسابات، وعزل الصلاحيات، وحماية قواعد البيانات المؤسسية.","instructorEn":"MicroLand Cybersecurity Faculty","instructorAr":"فريق التدريب الهندسي — مايكرولاند","entityEn":"MicroLand Digital Transformation, Drones & AI Investment Co.","entityAr":"شركة مايكرولاند للتحول الرقمي لطائرات الدرون والذكاء الاصطناعي","totalDurationLabel":"24 min · 2 Episodes","episodes":[{"id":"ep-sec-1","number":"01","titleEn":"Defending Staff Accounts & Preventing Phishing","titleAr":"حماية حسابات الموظفين والتصدي للهندسة الاجتماعية","durationLabel":"11:40","durationSec":700,"summaryEn":"Practical rules for strong credentials, device hygiene, and recognizing spoofing attempts.","summaryAr":"قواعد عملية لإدارة كلمات المرور، والتحقق الثنائي، واكتشاف رسائل الانتحال.","transcriptEn":"Over eighty percent of enterprise breaches start with a compromised staff credential or deceptive message. Applying strict least-privilege permissions and verifying external links protect the whole organization.","transcriptAr":"أكثر من ثمانين بالمائة من الاختراقات تبدأ برسالة تصيد أو حساب ضعيف الحماية. تطبيق مبدأ الصلاحيات الأقل والتحقق من الروابط الخارجية يحمي منظومة المؤسسة بالكامل."},{"id":"ep-sec-2","number":"02","titleEn":"Securing APIs, Backups & Database Access Rules","titleAr":"تأمين قواعد البيانات والنسخ الاحتياطي واستعادة الأنظمة","durationLabel":"12:20","durationSec":740,"summaryEn":"Why strict database isolation, encrypted backups, and tested recovery drills safeguard institutional continuity.","summaryAr":"أهمية عزل البيانات الحساسة، وفحص صلاحيات القواعد، وجاهزية النسخ الاحتياطية المشفرة.","transcriptEn":"Every institutional portal must separate public catalog tables from private registrant data and test backup recovery before an incident occurs.","transcriptAr":"يتطلب كل نظام مؤسسي فصلاً صارماً بين البيانات العامة وبيانات المسجلين، مع تنفيذ اختبارات دورية للنسخ الاحتياطي لضمان عدم توقف الخدمة."}]},{"id":"aud-drones-applied-ai","code":"AUD-03","categoryEn":"Drones & AI","categoryAr":"الدرون والذكاء الاصطناعي","titleEn":"Peaceful Civil Drones & Applied Artificial Intelligence","titleAr":"الاستخدامات السلمية لطائرات الدرون والذكاء الاصطناعي","descriptionEn":"Audio seminars based on MicroLand conference papers covering precision agriculture, infrastructure inspection, and AI analytics.","descriptionAr":"حلقات صوتية مستمدة من أوراق مؤتمرات مايكرولاند حول الدرون السلمية في الزراعة الذكية، المسح الهندسي، وتحليلات الذكاء الاصطناعي.","instructorEn":"MicroLand Conference Technical Committee","instructorAr":"لجنة مؤتمر مايكرولاند العلمي","entityEn":"MicroLand Digital Transformation, Drones & AI Investment Co.","entityAr":"شركة مايكرولاند للتحول الرقمي لطائرات الدرون والذكاء الاصطناعي","totalDurationLabel":"22 min · 2 Episodes","episodes":[{"id":"ep-dr-1","number":"01","titleEn":"Civil Drones in Precision Agriculture & Surveying","titleAr":"تطبيقات الدرون السلمية في الزراعة والمسح الهندسي","durationLabel":"11:00","durationSec":660,"summaryEn":"Using multispectral imaging and aerial mapping to optimize crop health and civil infrastructure inspection.","summaryAr":"توظيف التصوير الجوي متعدد الأطياف لرفع كفاءة الزراعة ومتابعة البنية التحتية.","transcriptEn":"Civil UAVs collect high-resolution field data in hours rather than weeks, guiding water conservation and crop protection.","transcriptAr":"تتيح طائرات الدرون السلمية جمع بيانات دقيقة للحقول والبنية التحتية في ساعات قليلة، مما يقلل الفاقد الزراعي ويدعم التخطيط الهندسي السليم."},{"id":"ep-dr-2","number":"02","titleEn":"Computer Vision & AI Decision Pipelines","titleAr":"دمج الرؤية الحاسوبية والذكاء الاصطناعي في التحليل الميداني","durationLabel":"11:00","durationSec":660,"summaryEn":"Pairing aerial imagery with automated anomaly detection and engineering safety controls.","summaryAr":"ربط البيانات الجوية بخوارزميات الذكاء الاصطناعي لاكتشاف الأعطال والمؤشرات مبكراً.","transcriptEn":"When computer vision models process aerial surveys responsibly under human oversight, engineers spot faults far earlier.","transcriptAr":"عند دمج الصور الجوية مع نماذج الرؤية الحاسوبية تحت إشراف المهندسين المختصين، يمكن رصد الأعطال والتغيرات الميدانية بدقة وسرعة عالية."}]},{"id":"aud-sports-esports-club","code":"AUD-04","categoryEn":"Sports & Esports","categoryAr":"الرياضة والرياضة الإلكترونية","titleEn":"Sports & Esports Academy Coaching & Tournament Operations","titleAr":"إدارة الأندية والبطولات وصناعة الرياضة الإلكترونية","descriptionEn":"Audio lessons on balancing physical fitness with competitive esports, scouting youth rosters, and organizing certified championships.","descriptionAr":"برنامج صوتي عملي يشرح التوازن بين اللياقة البدنية والمنافسة الرقمية، وإدارة فرق الناشئين وتنظيم البطولات والاستثمار الرياضي.","instructorEn":"MicroLand Academy & Club Technical Directorate","instructorAr":"إدارة أكاديمية ونادي مايكرولاند","entityEn":"MicroLand Academy & Club for Sports and Esports","entityAr":"أكاديمية ونادي مايكرولاند للرياضة والرياضة الإلكترونية","totalDurationLabel":"33 min · 3 Episodes","episodes":[{"id":"ep-sp-1","number":"01","titleEn":"Balancing Physical Conditioning and Esports Performance","titleAr":"التوازن بين اللياقة البدنية والأداء التنافسي الرقمي","durationLabel":"10:30","durationSec":630,"summaryEn":"Structured physical training, reaction drills, and recovery schedules for modern competitors.","summaryAr":"برامج اللياقة البدنية والتدريب الذهني لضمان أعلى تركيز واستدامة للاعبين.","transcriptEn":"Top esports athletes train physically like traditional competitors—cardiovascular stamina, posture, and sleep discipline directly sharpen reaction time.","transcriptAr":"يتطلب التفوق في الرياضات الإلكترونية جاهزية بدنية عالية؛ فالحفاظ على اللياقة والنوم الصحي يرفع سرعة الاستجابة والتركيز الذهني في البطولات."},{"id":"ep-sp-2","number":"02","titleEn":"Academy Talent Scouting & Youth Discipline","titleAr":"اكتشاف المواهب وبناء الانضباط في الأكاديميات الرياضية","durationLabel":"11:15","durationSec":675,"summaryEn":"Establishing transparent selection metrics, teamwork ethics, and mentorship in academy cohorts.","summaryAr":"معايير اختيار الناشئين وبناء روح الفريق والأخلاق الرياضية تحت شعار نصنع الأبطال.","transcriptEn":"MicroLand Academy nurtures young competitors through mentorship, sportsmanship, and structured progression from grassroots events to national stages.","transcriptAr":"تعتمد أكاديمية مايكرولاند منهجية واضحة في رعاية المواهب الشابة، توازن بين تطوير المهارة التنافسية والالتزام بالأخلاق الرياضية والعمل الجماعي."},{"id":"ep-sp-3","number":"03","titleEn":"Designing Commercial Tournaments & League Operations","titleAr":"تنظيم البطولات والاستثمار الرياضي والرعايات","durationLabel":"11:15","durationSec":675,"summaryEn":"End-to-end tournament rulebooks, bracket logistics, broadcasting, and sponsor value.","summaryAr":"إعداد لوائح البطولات، الجداول التنافسية، البث الرقمي، وحزم الرعاية الاقتصادية.","transcriptEn":"Successful sports and esports festivals combine fair transparent rulebooks with engaging broadcast production and measurable value for institutional sponsors.","transcriptAr":"تعتمد البطولات الناجحة على لوائح تحكيم شفافة وتنظيم احترافي للجدول الزمني، مع تقديم تجربة جماهيرية وإعلامية تحقق عائداً حقيقياً للرعاة والشركاء."}]}]'::jsonb) ON CONFLICT (key) DO NOTHING;

-- ============================================================================
-- AUDIO COURSE ACCESS CONTROL RPCS (mirrors supabase/fixes/20261228_audio_course_access_control.sql)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;
ALTER TABLE public.audio_course_registrations
  ADD COLUMN IF NOT EXISTS course_id TEXT,
  ADD COLUMN IF NOT EXISTS approval_status TEXT NOT NULL DEFAULT 'Pending',
  ADD COLUMN IF NOT EXISTS approved_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS approved_by TEXT,
  ADD COLUMN IF NOT EXISTS password_set_at TIMESTAMPTZ;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'audio_course_registrations_approval_status_check'
      AND conrelid = 'public.audio_course_registrations'::regclass
  ) THEN
    ALTER TABLE public.audio_course_registrations
      ADD CONSTRAINT audio_course_registrations_approval_status_check
      CHECK (approval_status IN ('Pending', 'Approved', 'Rejected'));
  END IF;
END;
$$;

UPDATE public.audio_course_registrations
SET approval_status = 'Rejected'
WHERE status = 'Archived' AND approval_status = 'Pending';

UPDATE public.audio_course_registrations r
SET course_id = c->>'id'
FROM public.cms_blobs b,
     jsonb_array_elements(b.value_json) AS c
WHERE b.key = 'audio_courses'
  AND (r.course_id IS NULL OR r.course_id = '')
  AND (
    r.course_interest = c->>'titleAr'
    OR r.course_interest = c->>'titleEn'
    OR r.course_interest = c->>'id'
    OR r.course_interest = c->>'code'
  );

CREATE INDEX IF NOT EXISTS idx_audio_regs_course ON public.audio_course_registrations(course_id);
CREATE INDEX IF NOT EXISTS idx_audio_regs_approval ON public.audio_course_registrations(approval_status);
CREATE INDEX IF NOT EXISTS idx_audio_regs_lower_email ON public.audio_course_registrations(LOWER(email));
CREATE TABLE IF NOT EXISTS public.audio_registrant_credentials (
  registration_id TEXT PRIMARY KEY REFERENCES public.audio_course_registrations(id) ON DELETE CASCADE,
  password_hash TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.audio_registrant_sessions (
  token_hash TEXT PRIMARY KEY,
  registration_id TEXT NOT NULL REFERENCES public.audio_course_registrations(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audio_reg_sessions_reg ON public.audio_registrant_sessions(registration_id);
CREATE INDEX IF NOT EXISTS idx_audio_reg_sessions_expires ON public.audio_registrant_sessions(expires_at);

ALTER TABLE public.audio_registrant_credentials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audio_registrant_sessions ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.audio_registrant_credentials FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.audio_registrant_sessions FROM PUBLIC, anon, authenticated;
DROP POLICY IF EXISTS p_blobs_public_read ON public.cms_blobs;
CREATE POLICY p_blobs_public_read ON public.cms_blobs FOR SELECT
  USING (key <> 'audio_courses' OR public.is_active_admin());
DROP POLICY IF EXISTS p_audio_regs_public_insert ON public.audio_course_registrations;
CREATE OR REPLACE FUNCTION public.audio_registration_public_json(r public.audio_course_registrations)
RETURNS JSONB
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'id', r.id,
    'registrationCode', r.registration_code,
    'fullName', r.full_name,
    'email', r.email,
    'phone', r.phone,
    'organization', COALESCE(r.organization, ''),
    'city', COALESCE(r.city, ''),
    'courseId', COALESCE(r.course_id, ''),
    'courseInterest', r.course_interest,
    'notes', COALESCE(r.notes, ''),
    'status', r.status,
    'approvalStatus', r.approval_status,
    'approvedAt', r.approved_at,
    'approvedBy', r.approved_by,
    'passwordSetAt', r.password_set_at,
    'hasPassword', (r.password_set_at IS NOT NULL),
    'createdAt', r.created_at,
    'updatedAt', r.updated_at
  );
$$;
CREATE OR REPLACE FUNCTION public.audio_course_json_for_registration(
  p_course_id TEXT,
  p_course_interest TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_course JSONB;
BEGIN
  IF p_course_id IS NOT NULL AND length(trim(p_course_id)) > 0 THEN
    SELECT c INTO v_course
    FROM public.cms_blobs b,
         jsonb_array_elements(b.value_json) AS c
    WHERE b.key = 'audio_courses'
      AND c->>'id' = p_course_id
    LIMIT 1;
    IF v_course IS NOT NULL THEN
      RETURN v_course;
    END IF;
  END IF;

  IF p_course_interest IS NOT NULL AND length(trim(p_course_interest)) > 0 THEN
    SELECT c INTO v_course
    FROM public.cms_blobs b,
         jsonb_array_elements(b.value_json) AS c
    WHERE b.key = 'audio_courses'
      AND (
        c->>'titleAr' = p_course_interest
        OR c->>'titleEn' = p_course_interest
        OR c->>'id' = p_course_interest
        OR c->>'code' = p_course_interest
      )
    LIMIT 1;
  END IF;

  RETURN v_course;
END;
$$;
CREATE OR REPLACE FUNCTION public.get_public_audio_courses_catalog()
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'id', c->>'id',
      'code', COALESCE(c->>'code', ''),
      'categoryEn', COALESCE(c->>'categoryEn', ''),
      'categoryAr', COALESCE(c->>'categoryAr', ''),
      'titleEn', COALESCE(c->>'titleEn', ''),
      'titleAr', COALESCE(c->>'titleAr', ''),
      'descriptionEn', COALESCE(c->>'descriptionEn', ''),
      'descriptionAr', COALESCE(c->>'descriptionAr', ''),
      'instructorEn', COALESCE(c->>'instructorEn', ''),
      'instructorAr', COALESCE(c->>'instructorAr', ''),
      'entityEn', COALESCE(c->>'entityEn', ''),
      'entityAr', COALESCE(c->>'entityAr', ''),
      'totalDurationLabel', COALESCE(c->>'totalDurationLabel', ''),
      'episodeCount', COALESCE(jsonb_array_length(c->'episodes'), 0)
    ) ORDER BY ord
  ), '[]'::jsonb)
  FROM public.cms_blobs b,
       jsonb_array_elements(b.value_json) WITH ORDINALITY AS t(c, ord)
  WHERE b.key = 'audio_courses';
$$;

CREATE OR REPLACE FUNCTION public.register_audio_course(
  p_id TEXT,
  p_registration_code TEXT,
  p_full_name TEXT,
  p_email TEXT,
  p_phone TEXT,
  p_organization TEXT,
  p_city TEXT,
  p_course_id TEXT,
  p_notes TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_course JSONB;
  v_title TEXT;
  v_reg public.audio_course_registrations%ROWTYPE;
BEGIN
  IF p_id IS NULL OR length(trim(p_id)) < 3 OR length(trim(p_id)) > 80 THEN
    RAISE EXCEPTION 'INVALID_ID';
  END IF;
  IF p_registration_code IS NULL OR length(trim(p_registration_code)) < 4 THEN
    RAISE EXCEPTION 'INVALID_REGISTRATION_CODE';
  END IF;
  IF p_full_name IS NULL OR length(trim(p_full_name)) < 2 OR length(trim(p_full_name)) > 140 THEN
    RAISE EXCEPTION 'INVALID_FULL_NAME';
  END IF;
  IF p_email IS NULL OR p_email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' OR length(trim(p_email)) > 160 THEN
    RAISE EXCEPTION 'INVALID_EMAIL';
  END IF;
  IF p_phone IS NULL OR length(trim(p_phone)) < 5 OR length(trim(p_phone)) > 40 THEN
    RAISE EXCEPTION 'INVALID_PHONE';
  END IF;
  IF p_course_id IS NULL OR length(trim(p_course_id)) = 0 THEN
    RAISE EXCEPTION 'COURSE_REQUIRED';
  END IF;

  v_course := public.audio_course_json_for_registration(p_course_id, NULL);
  IF v_course IS NULL THEN
    RAISE EXCEPTION 'AUDIO_COURSE_NOT_FOUND';
  END IF;
  v_title := COALESCE(
    NULLIF(v_course->>'titleAr', ''),
    NULLIF(v_course->>'titleEn', ''),
    p_course_id
  );

  IF EXISTS (
    SELECT 1 FROM public.audio_course_registrations r
    WHERE r.deleted_at IS NULL
      AND LOWER(r.email) = LOWER(trim(p_email))
      AND (r.course_id = v_course->>'id' OR r.course_interest = v_title)
  ) THEN
    RAISE EXCEPTION 'EMAIL_ALREADY_REGISTERED';
  END IF;

  INSERT INTO public.audio_course_registrations (
    id, registration_code, full_name, email, phone, organization, city,
    course_id, course_interest, notes, status, approval_status
  ) VALUES (
    trim(p_id), trim(p_registration_code), trim(p_full_name), lower(trim(p_email)), trim(p_phone),
    COALESCE(trim(p_organization), ''), COALESCE(trim(p_city), ''),
    v_course->>'id', v_title, COALESCE(trim(p_notes), ''), 'Active', 'Pending'
  )
  RETURNING * INTO v_reg;

  RETURN public.audio_registration_public_json(v_reg);
END;
$$;

CREATE OR REPLACE FUNCTION public.audio_registrant_login(
  p_identifier TEXT,
  p_password TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_identifier TEXT := trim(COALESCE(p_identifier, ''));
  v_password TEXT := COALESCE(p_password, '');
  v_reg public.audio_course_registrations%ROWTYPE;
  v_hash TEXT;
  v_course JSONB;
  v_token TEXT;
  v_expires TIMESTAMPTZ;
BEGIN
  IF length(v_identifier) < 3 OR length(v_password) = 0 THEN
    RETURN jsonb_build_object('ok', false, 'code', 'INVALID');
  END IF;

  SELECT r.* INTO v_reg
  FROM public.audio_course_registrations r
  WHERE r.deleted_at IS NULL
    AND (
      LOWER(r.email) = LOWER(v_identifier)
      OR UPPER(r.registration_code) = UPPER(v_identifier)
    )
  ORDER BY (r.approval_status = 'Approved') DESC, r.created_at DESC
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'code', 'INVALID');
  END IF;

  IF v_reg.approval_status <> 'Approved' THEN
    RETURN jsonb_build_object(
      'ok', false,
      'code', CASE WHEN v_reg.approval_status = 'Rejected' THEN 'REJECTED' ELSE 'PENDING' END
    );
  END IF;

  SELECT c.password_hash INTO v_hash
  FROM public.audio_registrant_credentials c
  WHERE c.registration_id = v_reg.id;

  IF v_hash IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'code', 'PENDING');
  END IF;

  IF v_hash <> crypt(v_password, v_hash) THEN
    RETURN jsonb_build_object('ok', false, 'code', 'INVALID');
  END IF;

  v_course := public.audio_course_json_for_registration(v_reg.course_id, v_reg.course_interest);
  IF v_course IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'code', 'NO_COURSE');
  END IF;

  IF v_reg.course_id IS NULL OR v_reg.course_id = '' THEN
    UPDATE public.audio_course_registrations
    SET course_id = v_course->>'id'
    WHERE id = v_reg.id;
    v_reg.course_id := v_course->>'id';
  END IF;

  DELETE FROM public.audio_registrant_sessions WHERE expires_at < NOW();

  v_token := encode(gen_random_bytes(32), 'hex');
  v_expires := NOW() + INTERVAL '30 days';

  INSERT INTO public.audio_registrant_sessions (token_hash, registration_id, expires_at)
  VALUES (encode(digest(v_token, 'sha256'), 'hex'), v_reg.id, v_expires);

  RETURN jsonb_build_object(
    'ok', true,
    'token', v_token,
    'expiresAt', v_expires,
    'registration', public.audio_registration_public_json(v_reg),
    'course', v_course
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.audio_registrant_me(p_token TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_token TEXT := trim(COALESCE(p_token, ''));
  v_reg public.audio_course_registrations%ROWTYPE;
  v_course JSONB;
BEGIN
  IF length(v_token) < 20 THEN
    RETURN jsonb_build_object('ok', false, 'code', 'UNAUTHORIZED');
  END IF;

  SELECT r.* INTO v_reg
  FROM public.audio_registrant_sessions s
  JOIN public.audio_course_registrations r ON r.id = s.registration_id
  WHERE s.token_hash = encode(digest(v_token, 'sha256'), 'hex')
    AND s.expires_at > NOW()
    AND r.deleted_at IS NULL
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'code', 'UNAUTHORIZED');
  END IF;

  IF v_reg.approval_status <> 'Approved'
     OR NOT EXISTS (
       SELECT 1 FROM public.audio_registrant_credentials c WHERE c.registration_id = v_reg.id
     ) THEN
    DELETE FROM public.audio_registrant_sessions WHERE registration_id = v_reg.id;
    RETURN jsonb_build_object(
      'ok', false,
      'code', CASE WHEN v_reg.approval_status = 'Rejected' THEN 'REJECTED' ELSE 'PENDING' END
    );
  END IF;

  v_course := public.audio_course_json_for_registration(v_reg.course_id, v_reg.course_interest);
  IF v_course IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'code', 'NO_COURSE');
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'registration', public.audio_registration_public_json(v_reg),
    'course', v_course
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.audio_registrant_logout(p_token TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_token TEXT := trim(COALESCE(p_token, ''));
BEGIN
  IF length(v_token) >= 20 THEN
    DELETE FROM public.audio_registrant_sessions
    WHERE token_hash = encode(digest(v_token, 'sha256'), 'hex');
  END IF;
  RETURN jsonb_build_object('ok', true);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_review_audio_registration(
  p_id TEXT,
  p_action TEXT,
  p_password TEXT DEFAULT NULL,
  p_course_id TEXT DEFAULT NULL,
  p_notes TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_action TEXT := LOWER(trim(COALESCE(p_action, '')));
  v_reg public.audio_course_registrations%ROWTYPE;
  v_actor_id TEXT;
  v_actor_email TEXT;
  v_course JSONB;
  v_course_id TEXT;
  v_course_title TEXT;
  v_password TEXT;
  v_hash TEXT;
  v_log_action TEXT;
BEGIN
  IF COALESCE(public.can_manage_registrations(), FALSE) IS NOT TRUE THEN
    RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
  END IF;

  SELECT u.id, u.email INTO v_actor_id, v_actor_email
  FROM public.admin_users u
  WHERE u.auth_uid = auth.uid()
    AND u.is_active = TRUE
    AND u.deleted_at IS NULL
  LIMIT 1;

  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
  END IF;

  SELECT r.* INTO v_reg
  FROM public.audio_course_registrations r
  WHERE r.id = p_id
    AND r.deleted_at IS NULL
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'code', 'NOT_FOUND');
  END IF;

  IF v_action NOT IN ('approve', 'reject', 'reset_password') THEN
    RAISE EXCEPTION 'INVALID_ACTION';
  END IF;

  IF v_action = 'reject' THEN
    UPDATE public.audio_course_registrations
    SET approval_status = 'Rejected',
        approved_at = NULL,
        approved_by = COALESCE(v_actor_email, 'admin'),
        password_set_at = NULL,
        status = 'Archived',
        notes = COALESCE(p_notes, notes)
    WHERE id = p_id
    RETURNING * INTO v_reg;

    DELETE FROM public.audio_registrant_credentials WHERE registration_id = p_id;
    DELETE FROM public.audio_registrant_sessions WHERE registration_id = p_id;

    v_log_action := 'AUDIO_REG_REJECT';
    INSERT INTO public.admin_activity_logs (id, actor_id, actor_email, action, entity_type, entity_id, summary)
    VALUES (
      'log-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 12),
      v_actor_id,
      COALESCE(v_actor_email, 'admin'),
      v_log_action,
      'audio_course_registrations',
      p_id,
      'Rejected audio registrant ' || COALESCE(v_reg.registration_code, '')
    );

    RETURN jsonb_build_object(
      'ok', true,
      'registration', public.audio_registration_public_json(v_reg)
    );
  END IF;
  v_course_id := v_reg.course_id;
  v_course_title := v_reg.course_interest;

  IF p_course_id IS NOT NULL AND length(trim(p_course_id)) > 0 THEN
    v_course := public.audio_course_json_for_registration(trim(p_course_id), NULL);
    IF v_course IS NULL THEN
      RETURN jsonb_build_object('ok', false, 'code', 'COURSE_NOT_FOUND');
    END IF;
    v_course_id := v_course->>'id';
    v_course_title := COALESCE(
      NULLIF(v_course->>'titleAr', ''),
      NULLIF(v_course->>'titleEn', ''),
      v_course_id
    );
  ELSE
    v_course := public.audio_course_json_for_registration(v_course_id, v_course_title);
    IF v_course IS NULL THEN
      IF v_action = 'approve' THEN
        RETURN jsonb_build_object('ok', false, 'code', 'COURSE_REQUIRED');
      END IF;
    ELSE
      v_course_id := v_course->>'id';
      v_course_title := COALESCE(
        NULLIF(v_course->>'titleAr', ''),
        NULLIF(v_course->>'titleEn', ''),
        v_course_id
      );
    END IF;
  END IF;

  IF v_action = 'reset_password' AND v_reg.approval_status <> 'Approved' THEN
    RETURN jsonb_build_object('ok', false, 'code', 'NOT_APPROVED');
  END IF;

  v_password := trim(COALESCE(p_password, ''));
  IF v_password = '' THEN
    v_password := 'ML-' || upper(encode(gen_random_bytes(5), 'hex'));
  ELSIF length(v_password) < 6 THEN
    RAISE EXCEPTION 'PASSWORD_TOO_SHORT';
  ELSIF length(v_password) > 128 THEN
    RAISE EXCEPTION 'PASSWORD_TOO_LONG';
  END IF;

  v_hash := crypt(v_password, gen_salt('bf', 10));

  INSERT INTO public.audio_registrant_credentials (registration_id, password_hash, updated_at)
  VALUES (p_id, v_hash, NOW())
  ON CONFLICT (registration_id) DO UPDATE
  SET password_hash = EXCLUDED.password_hash,
      updated_at = NOW();

  IF v_action = 'approve' THEN
    UPDATE public.audio_course_registrations
    SET approval_status = 'Approved',
        approved_at = NOW(),
        approved_by = COALESCE(v_actor_email, 'admin'),
        password_set_at = NOW(),
        status = 'Reviewed',
        course_id = v_course_id,
        course_interest = v_course_title,
        notes = COALESCE(p_notes, notes)
    WHERE id = p_id
    RETURNING * INTO v_reg;
    v_log_action := 'AUDIO_REG_APPROVE';
  ELSE
    UPDATE public.audio_course_registrations
    SET password_set_at = NOW(),
        notes = COALESCE(p_notes, notes)
    WHERE id = p_id
    RETURNING * INTO v_reg;
    v_log_action := 'AUDIO_REG_RESET_PASSWORD';
  END IF;

  DELETE FROM public.audio_registrant_sessions WHERE registration_id = p_id;

  INSERT INTO public.admin_activity_logs (id, actor_id, actor_email, action, entity_type, entity_id, summary)
  VALUES (
    'log-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 12),
    v_actor_id,
    COALESCE(v_actor_email, 'admin'),
    v_log_action,
    'audio_course_registrations',
    p_id,
    'Audio registrant ' || COALESCE(v_reg.registration_code, '') || ' -> ' || v_action
  );

  RETURN jsonb_build_object(
    'ok', true,
    'registration', public.audio_registration_public_json(v_reg),
    'password', v_password
  );
END;
$$;
REVOKE ALL ON FUNCTION public.audio_registration_public_json(public.audio_course_registrations) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.audio_course_json_for_registration(TEXT, TEXT) FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION public.get_public_audio_courses_catalog() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_audio_courses_catalog() TO anon, authenticated;

REVOKE ALL ON FUNCTION public.register_audio_course(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.register_audio_course(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) TO anon, authenticated;

REVOKE ALL ON FUNCTION public.audio_registrant_login(TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.audio_registrant_login(TEXT, TEXT) TO anon, authenticated;

REVOKE ALL ON FUNCTION public.audio_registrant_me(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.audio_registrant_me(TEXT) TO anon, authenticated;

REVOKE ALL ON FUNCTION public.audio_registrant_logout(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.audio_registrant_logout(TEXT) TO anon, authenticated;

REVOKE ALL ON FUNCTION public.admin_review_audio_registration(TEXT, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_review_audio_registration(TEXT, TEXT, TEXT, TEXT, TEXT) TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_save_audio_courses(p_courses JSONB)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role TEXT;
BEGIN
  v_role := public.current_admin_role();
  IF v_role IS NULL OR v_role NOT IN (
    'Platform Super Admin',
    'Super Admin',
    'Administrator',
    'Content Manager',
    'Micro Land Group Manager',
    'Sudan Esports Manager',
    'Conferences & Events Manager'
  ) THEN
    RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
  END IF;

  IF p_courses IS NULL OR jsonb_typeof(p_courses) <> 'array' THEN
    RAISE EXCEPTION 'INVALID_COURSES_PAYLOAD';
  END IF;

  INSERT INTO public.cms_blobs (key, value_json, updated_at)
  VALUES ('audio_courses', p_courses, NOW())
  ON CONFLICT (key) DO UPDATE
    SET value_json = EXCLUDED.value_json,
        updated_at = NOW();

  RETURN jsonb_build_object('ok', TRUE, 'count', jsonb_array_length(p_courses));
END;
$$;
REVOKE ALL ON FUNCTION public.admin_save_audio_courses(JSONB) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_save_audio_courses(JSONB) TO authenticated;

