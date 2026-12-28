-- ============================================================================
-- MicroLand Nexus - Audio Courses Media & Storage Fix (ASCII-only, safe copy)
-- Date: 2026-12-28
-- Apply in Supabase SQL Editor (production project tvxoexjjnksjsvcuukvx).
-- 1) Expands microland-media bucket to accept MP3/WAV/M4A audio and PPT/PPTX
--    presentations and raises the size limit to 100 MB.
-- 2) Lets authorized academic/content roles save audio_courses media metadata.
-- 3) Links every existing episode to its real generated Arabic/English MP3
--    file under /media/courses/audio/ and corrects real durations.
-- Does NOT rewrite any Arabic text; only updates media URL/duration fields.
-- ============================================================================

-- 1) Storage bucket allowed types & size limit -------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'microland-media',
  'microland-media',
  TRUE,
  104857600,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm', 'audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/x-wav', 'audio/mp4', 'audio/x-m4a', 'audio/aac', 'audio/ogg', 'application/pdf', 'application/vnd.ms-powerpoint', 'application/vnd.openxmlformats-officedocument.presentationml.presentation']
)
ON CONFLICT (id) DO UPDATE
SET public = TRUE,
    file_size_limit = 104857600,
    allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm', 'audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/x-wav', 'audio/mp4', 'audio/x-m4a', 'audio/aac', 'audio/ogg', 'application/pdf', 'application/vnd.ms-powerpoint', 'application/vnd.openxmlformats-officedocument.presentationml.presentation'];

-- 2) Allow audio_courses blob updates by academic managers -------------------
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

-- 3) Link generated Arabic/English audio files & real durations ---------------
WITH ep_media(id, ar_url, en_url, duration_sec, duration_label) AS (
  VALUES
    ('ep-dt-1', '/media/courses/audio/ep-dt-1-ar.mp3', '/media/courses/audio/ep-dt-1-en.mp3', 32, '00:32'),
    ('ep-dt-2', '/media/courses/audio/ep-dt-2-ar.mp3', '/media/courses/audio/ep-dt-2-en.mp3', 27, '00:27'),
    ('ep-dt-3', '/media/courses/audio/ep-dt-3-ar.mp3', '/media/courses/audio/ep-dt-3-en.mp3', 27, '00:27'),
    ('ep-sec-1', '/media/courses/audio/ep-sec-1-ar.mp3', '/media/courses/audio/ep-sec-1-en.mp3', 29, '00:29'),
    ('ep-sec-2', '/media/courses/audio/ep-sec-2-ar.mp3', '/media/courses/audio/ep-sec-2-en.mp3', 28, '00:28'),
    ('ep-dr-1', '/media/courses/audio/ep-dr-1-ar.mp3', '/media/courses/audio/ep-dr-1-en.mp3', 26, '00:26'),
    ('ep-dr-2', '/media/courses/audio/ep-dr-2-ar.mp3', '/media/courses/audio/ep-dr-2-en.mp3', 26, '00:26'),
    ('ep-sp-1', '/media/courses/audio/ep-sp-1-ar.mp3', '/media/courses/audio/ep-sp-1-en.mp3', 25, '00:25'),
    ('ep-sp-2', '/media/courses/audio/ep-sp-2-ar.mp3', '/media/courses/audio/ep-sp-2-en.mp3', 26, '00:26'),
    ('ep-sp-3', '/media/courses/audio/ep-sp-3-ar.mp3', '/media/courses/audio/ep-sp-3-en.mp3', 28, '00:28')
),
updated AS (
  SELECT jsonb_agg(
    c || jsonb_build_object(
      'episodes',
      COALESCE(
        (
          SELECT jsonb_agg(
            CASE
              WHEN m.id IS NULL THEN e
              ELSE e || jsonb_build_object(
                'audioUrlAr', m.ar_url,
                'audioUrlEn', m.en_url,
                'durationSec', m.duration_sec,
                'durationLabel', m.duration_label
              )
            END
            ORDER BY eo.ord
          )
          FROM jsonb_array_elements(c->'episodes') WITH ORDINALITY AS eo(e, ord)
          LEFT JOIN ep_media m ON m.id = eo.e->>'id'
        ),
        c->'episodes'
      ),
      'totalDurationLabel',
      CASE c->>'id'
          WHEN 'aud-digital-transformation-essentials' THEN '1 min ' || chr(183) || ' 3 Episodes'
          WHEN 'aud-cybersecurity-resilience' THEN '1 min ' || chr(183) || ' 2 Episodes'
          WHEN 'aud-drones-applied-ai' THEN '1 min ' || chr(183) || ' 2 Episodes'
          WHEN 'aud-sports-esports-club' THEN '1 min ' || chr(183) || ' 3 Episodes'
          ELSE c->>'totalDurationLabel'
      END
    )
    ORDER BY co.ord
  ) AS value_json
  FROM jsonb_array_elements(
    (SELECT value_json FROM public.cms_blobs WHERE key = 'audio_courses')
  ) WITH ORDINALITY AS co(c, ord)
)
UPDATE public.cms_blobs
SET value_json = (SELECT value_json FROM updated),
    updated_at = NOW()
WHERE key = 'audio_courses';
