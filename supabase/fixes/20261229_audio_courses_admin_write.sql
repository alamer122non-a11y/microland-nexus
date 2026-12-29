-- ============================================================================
-- MicroLand Nexus - Audio Courses admin save fix (ASCII-only, safe copy)
-- Date: 2026-12-29
-- Apply in Supabase SQL Editor (production project tvxoexjjnksjsvcuukvx).
--
-- Why:
--   Saving the audio_courses blob from the admin dashboard must work for every
--   staff role that can open the "Audio Courses & Media" section, even if the
--   older media-storage policy patch was not applied yet.
--
-- This patch:
--   1) Re-applies the cms_blobs write policy that allows all academic/content
--      roles to save the audio_courses key.
--   2) Adds a SECURITY DEFINER RPC admin_save_audio_courses(jsonb) that verifies
--      the caller is an active admin with an allowed role before writing, so
--      the dashboard can save new/edited courses reliably.
-- ============================================================================

-- 1) Refresh cms_blobs admin write policy -------------------------------------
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
  );

-- 2) Safe RPC to save the audio_courses blob ----------------------------------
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
