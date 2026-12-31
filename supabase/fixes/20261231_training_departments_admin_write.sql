-- Allow Micro Land Group Manager and Editor to update training center
-- departments stored inside the group_entities cms_blobs record.
-- Paste this file in Supabase SQL Editor.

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
