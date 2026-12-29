-- ============================================================================
-- MicroLand Nexus - Audio Course Access Control (ASCII-only, safe copy)
-- Date: 2026-12-28
-- Apply in Supabase SQL Editor (production project tvxoexjjnksjsvcuukvx).
--
-- What this migration does:
--   1) Adds course_id + approval workflow columns to audio_course_registrations
--      and backfills course_id from the audio_courses catalog by title/code.
--   2) Creates protected tables for registrant passwords (bcrypt) and login
--      sessions (sha256 token hashes). Both are inaccessible via REST.
--   3) Stops public visitors from reading the full audio_courses blob directly.
--      Public visitors only get course metadata via get_public_audio_courses_catalog.
--      Full course content is returned only after supervisor approval + login.
--   4) Adds SECURITY DEFINER RPCs:
--        - register_audio_course (public, creates a Pending registration)
--        - audio_registrant_login (email/code + password -> session token)
--        - audio_registrant_me (session token -> registration + approved course)
--        - audio_registrant_logout
--        - admin_review_audio_registration (approve/reject/reset_password)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1) Extend audio_course_registrations ----------------------------------------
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

-- Drop any legacy FK from course_id to the old public.audio_courses table.
-- Courses now live in cms_blobs(key = 'audio_courses') and register_audio_course()
-- validates them against that catalog.
DO $$
DECLARE
  v_con RECORD;
BEGIN
  FOR v_con IN
    SELECT con.conname
    FROM pg_constraint con
    JOIN pg_class rel ON rel.oid = con.conrelid
    JOIN pg_namespace nsp ON nsp.oid = rel.relnamespace
    JOIN pg_class ref ON ref.oid = con.confrelid
    JOIN pg_namespace rnsp ON rnsp.oid = ref.relnamespace
    WHERE con.contype = 'f'
      AND nsp.nspname = 'public'
      AND rel.relname = 'audio_course_registrations'
      AND rnsp.nspname = 'public'
      AND ref.relname = 'audio_courses'
  LOOP
    EXECUTE format(
      'ALTER TABLE public.audio_course_registrations DROP CONSTRAINT IF EXISTS %I',
      v_con.conname
    );
  END LOOP;
END;
$$;

-- Legacy rows backfilled with the column default ('Pending'): mark archived ones rejected.
UPDATE public.audio_course_registrations
SET approval_status = 'Rejected'
WHERE status = 'Archived' AND approval_status = 'Pending';

-- Backfill course_id for legacy rows by matching course_interest against catalog.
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

-- 2) Protected credentials & sessions tables ----------------------------------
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

-- 3) Lock down public access to the full audio_courses blob ------------------
DROP POLICY IF EXISTS p_blobs_public_read ON public.cms_blobs;
CREATE POLICY p_blobs_public_read ON public.cms_blobs FOR SELECT
  USING (key <> 'audio_courses' OR public.is_active_admin());

-- Public enrollment now goes ONLY through the SECURITY DEFINER RPC
-- public.register_audio_course(), which validates the course and blocks duplicates.
-- Direct anonymous INSERT/UPDATE/SELECT remains blocked by RLS.
DROP POLICY IF EXISTS p_audio_regs_public_insert ON public.audio_course_registrations;

-- 4) Helper functions ---------------------------------------------------------

-- Harden permission helper: NULL IN (...) evaluates to NULL and PL/pgSQL treats
-- NULL IF-conditions as false, so always coalesce the role check to a boolean.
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

-- Serialize a registration row to camelCase JSON WITHOUT secrets.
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

-- Resolve one audio course JSON object from cms_blobs by id, then by title/code.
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

-- Public catalog metadata ONLY (no episodes, transcripts, or media URLs).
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

-- 5) Public registration + registrant login/session RPCs ---------------------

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

-- 6) Admin review RPC (approve / reject / reset_password) --------------------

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

-- 7) Function privileges ------------------------------------------------------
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

-- Supabase default privileges also grant EXECUTE directly to anon/authenticated,
-- so revoke from PUBLIC AND anon explicitly; only signed-in staff may call it.
REVOKE ALL ON FUNCTION public.admin_review_audio_registration(TEXT, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_review_audio_registration(TEXT, TEXT, TEXT, TEXT, TEXT) TO authenticated;
