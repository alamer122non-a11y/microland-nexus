-- ============================================================================
-- MicroLand Nexus - Event conference links manager (ASCII-only, safe copy)
-- Date: 2026-12-30
-- Apply in Supabase SQL Editor (production project tvxoexjjnksjsvcuukvx).
--
-- What this migration does:
--   1) Creates protected table public.event_conference_links to manage one or
--      more conference links per event, with only one active link at a time.
--   2) Keeps the table inaccessible to public visitors. Staff manage links via
--      SECURITY DEFINER RPCs:
--        - admin_list_event_conference_links(p_event_id)
--        - admin_create_event_conference_link(p_event_id, p_url, p_label, p_activate)
--        - admin_activate_event_conference_link(p_link_id)
--        - admin_revoke_event_conference_link(p_link_id)
--        - admin_delete_event_conference_link(p_link_id)
--   3) Updates register_for_event() so the active conference link is returned
--      ONLY to the person completing registration.
--   4) Adds get_event_conference_access(event_id, registration_code) so a
--      registered attendee can restore access to the currently active link.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1) Protected table ----------------------------------------------------------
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

CREATE INDEX IF NOT EXISTS idx_event_conf_links_event
  ON public.event_conference_links(event_id, created_at DESC);

CREATE UNIQUE INDEX IF NOT EXISTS uq_event_conf_links_one_active
  ON public.event_conference_links(event_id)
  WHERE is_active = TRUE AND revoked_at IS NULL;

DROP TRIGGER IF EXISTS trg_event_conference_links_updated_at ON public.event_conference_links;
CREATE TRIGGER trg_event_conference_links_updated_at
  BEFORE UPDATE ON public.event_conference_links
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.event_conference_links ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.event_conference_links FROM PUBLIC, anon, authenticated;

-- 2) Helpers ------------------------------------------------------------------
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

-- 3) Admin RPCs ---------------------------------------------------------------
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

-- 4) Registration RPC returns the active link to the registrant only ----------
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

-- 5) Restore conference access for an already-registered attendee ------------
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
