-- ============================================================================
-- MicroLand Nexus - Security hotfix: harden admin_review_audio_registration
-- Date: 2026-12-29
-- Apply in Supabase SQL Editor (production project tvxoexjjnksjsvcuukvx).
--
-- Why: Supabase default privileges granted EXECUTE on the new SECURITY DEFINER
-- RPC to anon/authenticated, and can_manage_registrations() returned NULL for
-- visitors without an admin role. PL/pgSQL treats NULL IF-conditions as false,
-- so "IF NOT can_manage_registrations()" did not block anonymous callers.
--
-- This patch:
--   1) Coalesces can_manage_registrations() to a strict boolean (never NULL).
--   2) Rewrites admin_review_audio_registration to require a real active admin
--      actor (strict guard + non-null actor check).
--   3) Revokes EXECUTE from PUBLIC and anon, keeping it for authenticated only.
-- ============================================================================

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

  -- approve / reset_password need a valid course assigned.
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

-- Privileges: only signed-in users may call the review RPC; the function body
-- still verifies an active admin role and actor row before any mutation.
REVOKE ALL ON FUNCTION public.admin_review_audio_registration(TEXT, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_review_audio_registration(TEXT, TEXT, TEXT, TEXT, TEXT) TO authenticated;
