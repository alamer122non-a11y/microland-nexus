-- ============================================================================
-- MicroLand Nexus - Audio registration FK fix (ASCII-only, safe copy)
-- Date: 2026-12-29
-- Apply in Supabase SQL Editor (production project tvxoexjjnksjsvcuukvx).
--
-- Why:
--   The production database still has a legacy foreign key from
--   public.audio_course_registrations(course_id) to the old public.audio_courses
--   table. New audio courses are stored in public.cms_blobs(key = 'audio_courses')
--   and validated by register_audio_course(), so the stale FK rejects every
--   registration for a newly created course with:
--     audio_course_registrations_course_id_fkey
--
-- Fix:
--   Drop any foreign key on public.audio_course_registrations that references
--   public.audio_courses. Course existence continues to be enforced by
--   public.register_audio_course() using the current cms_blobs catalog.
-- ============================================================================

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
    RAISE NOTICE 'Dropped legacy FK constraint: %', v_con.conname;
  END LOOP;
END;
$$;
