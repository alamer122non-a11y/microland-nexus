# MicroLand Nexus — Production Deployment, Database & Recovery Guide

## 1. Architecture Overview
- **Frontend**: React 19 + TypeScript + Vite (`npm run build` -> `dist/`)
- **Hosting & CDN**: Netlify (`netlify.toml` + `public/_redirects` for SPA routing + security headers)
- **Database**: Supabase PostgreSQL (`supabase/schema.sql` — 26 relational tables, foreign keys, indexes, triggers, and strict RLS)
- **Authentication**: Supabase Auth (`auth.users` + `admin_users` RBAC binding via `claim_authorized_staff_session`)
- **File Storage**: Supabase Storage bucket `microland-media` (public read, admin-only upload/delete)
- **CI/CD**: GitHub + GitHub Actions (`.github/workflows/deploy.yml`) + Netlify Auto-Deploy on `main`

---

## 2. Database Schema Summary (`supabase/schema.sql`)
1. **RBAC & Governance**: `admin_roles`, `admin_permissions`, `admin_users`, `admin_activity_logs`
2. **Configuration & Taxonomies**: `cms_blobs` (`site_settings`, `domains`, `projects`, `partners`), `event_categories`
3. **Institutional Content**: `events`, `event_speakers`, `event_sponsors`, `media_albums`, `media_library`, `event_media`, `news`, `leadership_profiles`, `achievements`, `team_members`, `press_coverage`, `esports_profile`, `esports_entities`
4. **Online & Audio Learning**: `online_courses`, `online_course_rooms` (isolated Google Meet / Zoom links & passcodes locked behind RLS + `register_online_course` RPC)
5. **Protected Visitor Registries (Admin Read Only)**: `event_registrations`, `contact_messages`, `subscribers`, `audio_course_registrations`, `online_course_registrations`

---

## 3. Initial Setup Steps (Using Your Own Accounts)

### Step A — Supabase Project Setup
1. Create a new project in [Supabase Dashboard](https://supabase.com/dashboard).
2. Open **SQL Editor -> New Query**, paste the full contents of `supabase/schema.sql`, and click **Run**.
3. Open **Authentication -> Providers -> Email** and ensure **Email/Password** sign-in is enabled.
4. Create your first Super Admin user in **Authentication -> Users -> Add user -> Create new user** (do **not** share your password in chat).
5. Return to **SQL Editor** and run (using the email you created in step 4):
   ```sql
   SELECT public.assign_super_admin_by_email('your-admin@example.com', 'MicroLand Super Admin');
   ```
6. Copy from **Project Settings -> API**:
   - `Project URL` (`VITE_SUPABASE_URL`)
   - `anon public` key (`VITE_SUPABASE_ANON_KEY`)
   > Never copy or expose `service_role` in Vite/Netlify frontend env vars.

### Step B — GitHub Repository Setup
1. Push this entire workspace to your GitHub repository (`main` branch).
2. *(Optional for GitHub Actions deploy job)* Add repository Variables/Secrets in **GitHub Settings -> Secrets and variables -> Actions**:
   - Variables: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_SUPABASE_STORAGE_BUCKET=microland-media`
   - Secrets (only if using GitHub Actions push deploy instead of Netlify Git integration): `NETLIFY_AUTH_TOKEN`, `NETLIFY_SITE_ID`.

### Step C — Netlify Hosting Setup
1. Log in to [Netlify](https://app.netlify.com) and choose **Add new site -> Import an existing project -> GitHub**.
2. Select your repository. Netlify automatically reads `netlify.toml` (`build command: npm run build`, `publish directory: dist`).
3. Open **Site configuration -> Environment variables** and add:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `VITE_SUPABASE_STORAGE_BUCKET` = `microland-media`
4. Trigger **Deploy site**.

---

## 4. Admin Roles & Security Rules
- **Platform Super Admin**: Full access across all 3 tracks, users, roles, audit logs, and site settings.
- **Micro Land Group Manager**: Leadership, achievements, team, domains, projects, partners, audio/online courses, and Group news.
- **Sudan Esports Manager**: Academy & Club profile, tournaments, teams, and esports events/news.
- **Conferences & Events Manager**: Conferences, events, speakers, sponsors, registrations, and press coverage.
- **Content Editor**: News articles and media assets only.
- **Anti-Escalation**: Visitors and ordinary authenticated users cannot access `/admin` workspace data or insert/modify `admin_users` rows. Public endpoints allow only safe submissions (`register_for_event`, `register_online_course`, `contact_messages`, `audio_course_registrations`, `subscribers`).

---

## 5. Updating the Site in the Future
1. Commit and push changes to the GitHub `main` branch (`git push origin main`).
2. GitHub Actions automatically verifies `npm run lint`, `npm test`, and `npm run build`.
3. Netlify automatically rebuilds and publishes the updated `dist/` bundle with zero downtime.

---

## 6. Backup & Disaster Recovery

### Taking a Backup
- **Database**: Use Supabase Dashboard -> **Database -> Backups** (daily automated backups on Pro, or manual logical dump anytime via `pg_dump` using your connection string from Supabase Settings -> Database).
  ```bash
  pg_dump "$SUPABASE_DB_URL" --format=custom --no-owner --file=microland-backup-$(date +%F).dump
  ```
- **Media Storage**: Sync or download the `microland-media` bucket objects from Supabase Storage Dashboard or S3-compatible endpoint.
- **Source Code & Schema**: Always versioned in GitHub (`main` branch + git tags).

### Restoring After an Incident
- **Frontend Rollback (Immediate < 30s)**: Open Netlify -> **Deploys**, select the last healthy production deploy, and click **Publish deploy**.
- **Schema / Data Restore**:
  - From Supabase Dashboard -> **Database -> Backups -> Restore**, OR
  - Re-initialize a fresh project by executing `supabase/schema.sql`, then restoring logical data via `pg_restore` / CSV imports, and updating `VITE_SUPABASE_URL` & `VITE_SUPABASE_ANON_KEY` in Netlify -> Trigger Deploy.
