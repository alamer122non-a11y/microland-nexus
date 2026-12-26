-- ============================================================================
-- MicroLand Nexus — Admin RBAC + RLS hardening migration (idempotent)
-- Date: 2026-12-23
-- Apply in Supabase Dashboard -> SQL Editor (production project)
--
-- Fixes:
--   * Aligns staff login binding in claim_authorized_staff_session()
--   * Adds section/track-aware RLS helpers for every admin role
--   * Restricts writes on CMS blobs, events, speakers, sponsors, media,
--     news, leadership, achievements, team, press, esports, online courses,
--     registrations, messages, and subscribers to the roles that expose
--     those sections in the admin dashboard
--   * Keeps reads for active admins so the admin workspace loads fully
--
-- Safe to re-run: all functions use CREATE OR REPLACE and all policies are
-- dropped with IF EXISTS before being recreated.
-- ============================================================================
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

DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'admin_roles', 'admin_permissions', 'admin_users', 'cms_blobs', 'event_categories',
    'events', 'event_speakers', 'event_sponsors', 'media_albums', 'media_library',
    'event_media', 'news', 'leadership_profiles', 'achievements', 'team_members',
    'press_coverage', 'esports_profile', 'esports_entities', 'online_courses',
    'online_course_rooms', 'event_registrations', 'contact_messages', 'subscribers',
    'audio_course_registrations', 'online_course_registrations', 'admin_activity_logs'
  ]
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', t);
  END LOOP;
END;
$$;

-- Remove any legacy/unknown policies on the tables above before recreating the
-- hardened policy set. This guarantees no stale permissive policy remains from
-- older schema deployments.
DO $$
DECLARE
  t TEXT;
  p RECORD;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'admin_roles', 'admin_permissions', 'admin_users', 'cms_blobs', 'event_categories',
    'events', 'event_speakers', 'event_sponsors', 'media_albums', 'media_library',
    'event_media', 'news', 'leadership_profiles', 'achievements', 'team_members',
    'press_coverage', 'esports_profile', 'esports_entities', 'online_courses',
    'online_course_rooms', 'event_registrations', 'contact_messages', 'subscribers',
    'audio_course_registrations', 'online_course_registrations', 'admin_activity_logs'
  ]
  LOOP
    FOR p IN
      SELECT policyname
      FROM pg_policies
      WHERE schemaname = 'public' AND tablename = t
    LOOP
      EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I;', p.policyname, t);
    END LOOP;
  END LOOP;
END;
$$;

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
CREATE POLICY p_blobs_public_read ON public.cms_blobs FOR SELECT USING (TRUE);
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

DROP POLICY IF EXISTS p_audio_regs_public_insert ON public.audio_course_registrations;
CREATE POLICY p_audio_regs_public_insert ON public.audio_course_registrations FOR INSERT
  WITH CHECK (status = 'Active' AND length(trim(full_name)) >= 2 AND email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$');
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

