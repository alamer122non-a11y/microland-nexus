import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import bcrypt from 'bcryptjs';
import {
  AUDIO_COURSES_CATALOG,
  INITIAL_ACHIEVEMENTS,
  INITIAL_DOMAINS,
  INITIAL_ESPORTS_ENTITIES,
  INITIAL_ESPORTS_PROFILE,
  INITIAL_EVENTS,
  INITIAL_LEADERSHIP_PROFILE,
  INITIAL_MEDIA,
  INITIAL_NEWS,
  INITIAL_ONLINE_COURSES,
  INITIAL_PARTNERS,
  INITIAL_PRESS_COVERAGE,
  INITIAL_PROJECTS,
  INITIAL_SITE_SETTINGS,
  INITIAL_TEAM_MEMBERS,
  MICROLAND_GROUP_ENTITIES,
} from './bootstrapSeed.ts';
import { EVENT_CATEGORIES, createSlug, generateTrackingCode, sanitizeMeetingUrl } from '../src/utils/nexusLogic.ts';
import type {
  AchievementRecord,
  AdminRole,
  AdminRoleRecord,
  AudioApprovalStatus,
  AudioCourse,
  AudioCourseRegistration,
  AudioRegistrantLoginResponse,
  AudioRegistrantReviewAction,
  AudioRegistrantSessionResponse,
  AudioRegistrationStatus,
  AuditLog,
  ContactMessage,
  CorporateEvent,
  CorporateProject,
  DomainItem,
  EsportsEntityItem,
  EsportsProfile,
  EventRegistration,
  EventSpeaker,
  EventSponsor,
  LeadershipProfile,
  MediaAsset,
  MicroLandGroupEntity,
  NewsArticle,
  OnlineCourse,
  OnlineCourseJoinDetails,
  OnlineCourseRegistration,
  OnlineCourseStatus,
  OnlinePlatform,
  PartnerOrg,
  PortalSection,
  PressCoverageItem,
  SiteSettings,
  TeamMember,
} from '../src/types/nexus.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
fs.mkdirSync(DATA_DIR, { recursive: true });
const DB_PATH = path.join(DATA_DIR, 'nexus.sqlite');

export const sqlite = new DatabaseSync(DB_PATH);
sqlite.exec('PRAGMA journal_mode = WAL;');
sqlite.exec('PRAGMA foreign_keys = ON;');

function ensureColumn(tableName: string, columnName: string, definition: string) {
  const cols = sqlite.prepare(`PRAGMA table_info(${tableName})`).all() as Array<{ name: string }>;
  if (!cols.some((c) => c.name === columnName)) {
    sqlite.exec(`ALTER TABLE ${tableName} ADD COLUMN ${columnName} ${definition};`);
  }
}

function initSchema() {
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS admin_roles (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL UNIQUE,
      description TEXT,
      status TEXT NOT NULL DEFAULT 'Active',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT
    );

    CREATE TABLE IF NOT EXISTS admin_permissions (
      id TEXT PRIMARY KEY,
      role_id TEXT NOT NULL,
      code TEXT NOT NULL,
      description TEXT,
      status TEXT NOT NULL DEFAULT 'Active',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT,
      FOREIGN KEY (role_id) REFERENCES admin_roles(id) ON DELETE CASCADE,
      UNIQUE (role_id, code)
    );

    CREATE TABLE IF NOT EXISTS admin_users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      display_name TEXT NOT NULL,
      role_id TEXT NOT NULL,
      auth_source TEXT NOT NULL DEFAULT 'local',
      is_active INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'Active',
      last_login_at TEXT,
      created_by TEXT,
      updated_by TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT,
      FOREIGN KEY (role_id) REFERENCES admin_roles(id) ON DELETE RESTRICT
    );

    CREATE TABLE IF NOT EXISTS event_categories (
      id TEXT PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      name_en TEXT NOT NULL,
      name_ar TEXT NOT NULL,
      display_order INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'Active',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT
    );

    CREATE TABLE IF NOT EXISTS events (
      id TEXT PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      section TEXT NOT NULL DEFAULT 'micro_land_conferences',
      title_en TEXT NOT NULL,
      title_ar TEXT NOT NULL,
      description_en TEXT NOT NULL,
      description_ar TEXT NOT NULL,
      event_type TEXT NOT NULL,
      category_id TEXT,
      category_slug TEXT,
      is_conference INTEGER NOT NULL DEFAULT 0,
      cover_image TEXT,
      video_url TEXT,
      livestream_url TEXT,
      event_date TEXT NOT NULL,
      display_date_en TEXT,
      display_date_ar TEXT,
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL,
      location_en TEXT NOT NULL,
      location_ar TEXT NOT NULL,
      map_url TEXT,
      organizer_en TEXT NOT NULL,
      organizer_ar TEXT NOT NULL,
      agenda_json TEXT,
      papers_json TEXT,
      attachments_json TEXT,
      gallery_json TEXT,
      outcomes_en TEXT,
      outcomes_ar TEXT,
      recommendations_en TEXT,
      recommendations_ar TEXT,
      capacity INTEGER NOT NULL DEFAULT 100,
      registered_count INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'Upcoming',
      scheduled_at TEXT,
      is_hidden INTEGER NOT NULL DEFAULT 0,
      created_by TEXT,
      updated_by TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT,
      FOREIGN KEY (category_id) REFERENCES event_categories(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS event_speakers (
      id TEXT PRIMARY KEY,
      event_id TEXT NOT NULL,
      name_en TEXT NOT NULL,
      name_ar TEXT NOT NULL,
      role_en TEXT NOT NULL,
      role_ar TEXT NOT NULL,
      organization_en TEXT,
      organization_ar TEXT,
      bio_en TEXT,
      bio_ar TEXT,
      topic_en TEXT,
      topic_ar TEXT,
      photo_url TEXT,
      status TEXT NOT NULL DEFAULT 'Active',
      created_by TEXT,
      updated_by TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT,
      FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS event_sponsors (
      id TEXT PRIMARY KEY,
      event_id TEXT NOT NULL,
      name_en TEXT NOT NULL,
      name_ar TEXT NOT NULL,
      tier_en TEXT,
      tier_ar TEXT,
      website_url TEXT,
      logo_url TEXT,
      status TEXT NOT NULL DEFAULT 'Active',
      created_by TEXT,
      updated_by TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT,
      FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS media_library (
      id TEXT PRIMARY KEY,
      album_id TEXT,
      event_id TEXT,
      section TEXT NOT NULL DEFAULT 'micro_land_group',
      title_en TEXT NOT NULL,
      title_ar TEXT NOT NULL,
      caption_en TEXT,
      caption_ar TEXT,
      media_type TEXT NOT NULL,
      category TEXT NOT NULL,
      url TEXT NOT NULL,
      is_primary INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'Active',
      created_by TEXT,
      updated_by TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT
    );

    CREATE TABLE IF NOT EXISTS event_media (
      id TEXT PRIMARY KEY,
      event_id TEXT NOT NULL,
      media_id TEXT NOT NULL,
      media_role TEXT NOT NULL DEFAULT 'gallery',
      status TEXT NOT NULL DEFAULT 'Active',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT,
      FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE,
      FOREIGN KEY (media_id) REFERENCES media_library(id) ON DELETE CASCADE,
      UNIQUE (event_id, media_id)
    );

    CREATE TABLE IF NOT EXISTS news (
      id TEXT PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      section TEXT NOT NULL DEFAULT 'micro_land_group',
      title_en TEXT NOT NULL,
      title_ar TEXT NOT NULL,
      subtitle_en TEXT,
      subtitle_ar TEXT,
      content_en TEXT NOT NULL,
      content_ar TEXT NOT NULL,
      content_type TEXT NOT NULL,
      category_en TEXT,
      category_ar TEXT,
      cover_image TEXT,
      gallery_json TEXT,
      video_url TEXT,
      author_id TEXT,
      author_name TEXT NOT NULL,
      tags_json TEXT,
      seo_title TEXT,
      seo_description TEXT,
      status TEXT NOT NULL DEFAULT 'Published',
      published_at TEXT,
      scheduled_at TEXT,
      is_hidden INTEGER NOT NULL DEFAULT 0,
      created_by TEXT,
      updated_by TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT,
      FOREIGN KEY (author_id) REFERENCES admin_users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS leadership_profiles (
      id TEXT PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      full_name_en TEXT NOT NULL,
      full_name_ar TEXT NOT NULL,
      overview_en TEXT NOT NULL,
      overview_ar TEXT NOT NULL,
      founded_year TEXT NOT NULL,
      headline_stat_en TEXT NOT NULL,
      headline_stat_ar TEXT NOT NULL,
      profile_json TEXT NOT NULL,
      photo_url TEXT,
      status TEXT NOT NULL DEFAULT 'Published',
      created_by TEXT,
      updated_by TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT
    );

    CREATE TABLE IF NOT EXISTS achievements (
      id TEXT PRIMARY KEY,
      section TEXT NOT NULL DEFAULT 'micro_land_group',
      title_en TEXT NOT NULL,
      title_ar TEXT NOT NULL,
      year_label TEXT NOT NULL,
      category_en TEXT NOT NULL,
      category_ar TEXT NOT NULL,
      metric_value TEXT,
      description_en TEXT NOT NULL,
      description_ar TEXT NOT NULL,
      source_note_en TEXT,
      source_note_ar TEXT,
      status TEXT NOT NULL DEFAULT 'Published',
      created_by TEXT,
      updated_by TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT
    );

    CREATE TABLE IF NOT EXISTS press_coverage (
      id TEXT PRIMARY KEY,
      event_id TEXT,
      section TEXT NOT NULL DEFAULT 'micro_land_group',
      title_en TEXT NOT NULL,
      title_ar TEXT NOT NULL,
      outlet_en TEXT NOT NULL,
      outlet_ar TEXT NOT NULL,
      published_date TEXT NOT NULL,
      summary_en TEXT NOT NULL,
      summary_ar TEXT NOT NULL,
      article_url TEXT,
      image_url TEXT,
      status TEXT NOT NULL DEFAULT 'Published',
      is_published INTEGER NOT NULL DEFAULT 1,
      created_by TEXT,
      updated_by TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT,
      FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS team_members (
      id TEXT PRIMARY KEY,
      name_en TEXT NOT NULL,
      name_ar TEXT NOT NULL,
      role_en TEXT NOT NULL,
      role_ar TEXT NOT NULL,
      department_en TEXT NOT NULL,
      department_ar TEXT NOT NULL,
      bio_en TEXT,
      bio_ar TEXT,
      photo_url TEXT,
      display_order INTEGER NOT NULL DEFAULT 1,
      is_active INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'Active',
      created_by TEXT,
      updated_by TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT
    );

    CREATE TABLE IF NOT EXISTS esports_profile (
      id TEXT PRIMARY KEY,
      federation_name_en TEXT NOT NULL,
      federation_name_ar TEXT NOT NULL,
      overview_en TEXT NOT NULL,
      overview_ar TEXT NOT NULL,
      vision_en TEXT NOT NULL,
      vision_ar TEXT NOT NULL,
      mission_en TEXT NOT NULL,
      mission_ar TEXT NOT NULL,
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
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS esports_entities (
      id TEXT PRIMARY KEY,
      entity_type TEXT NOT NULL,
      title_en TEXT NOT NULL,
      title_ar TEXT NOT NULL,
      subtitle_en TEXT DEFAULT '',
      subtitle_ar TEXT DEFAULT '',
      period TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Active',
      details_en TEXT DEFAULT '',
      details_ar TEXT DEFAULT '',
      image_url TEXT DEFAULT '',
      metadata_json TEXT DEFAULT '{}',
      display_order INTEGER NOT NULL DEFAULT 1,
      is_published INTEGER NOT NULL DEFAULT 1,
      created_by TEXT,
      updated_by TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT
    );

    CREATE TABLE IF NOT EXISTS event_registrations (
      id TEXT PRIMARY KEY,
      event_id TEXT NOT NULL,
      event_title TEXT NOT NULL,
      section TEXT NOT NULL DEFAULT 'micro_land_conferences',
      registration_code TEXT NOT NULL UNIQUE,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT NOT NULL,
      organization TEXT DEFAULT '',
      notes TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Confirmed',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT
    );

    CREATE TABLE IF NOT EXISTS contact_messages (
      id TEXT PRIMARY KEY,
      tracking_code TEXT NOT NULL UNIQUE,
      section TEXT NOT NULL DEFAULT 'micro_land_group',
      full_name TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT DEFAULT '',
      organization TEXT DEFAULT '',
      message_type TEXT NOT NULL,
      subject TEXT NOT NULL,
      details TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'New',
      admin_reply TEXT DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT
    );

    CREATE TABLE IF NOT EXISTS admin_activity_logs (
      id TEXT PRIMARY KEY,
      actor_id TEXT,
      actor_email TEXT NOT NULL,
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT,
      summary TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Recorded',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (actor_id) REFERENCES admin_users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS cms_blobs (
      key TEXT PRIMARY KEY,
      value_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS audio_course_registrations (
      id TEXT PRIMARY KEY,
      registration_code TEXT NOT NULL UNIQUE,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT NOT NULL,
      organization TEXT DEFAULT '',
      city TEXT DEFAULT '',
      course_interest TEXT NOT NULL,
      notes TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Active',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT
    );

    CREATE TABLE IF NOT EXISTS online_courses (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL,
      platform TEXT NOT NULL,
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
      duration_hours REAL NOT NULL DEFAULT 2,
      summary_en TEXT NOT NULL,
      summary_ar TEXT NOT NULL,
      topics_en_json TEXT DEFAULT '[]',
      topics_ar_json TEXT DEFAULT '[]',
      meeting_url TEXT DEFAULT '',
      meeting_passcode TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Upcoming',
      is_hidden INTEGER NOT NULL DEFAULT 0,
      created_by TEXT,
      updated_by TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT
    );

    CREATE TABLE IF NOT EXISTS online_course_registrations (
      id TEXT PRIMARY KEY,
      registration_code TEXT NOT NULL UNIQUE,
      course_id TEXT NOT NULL,
      course_title TEXT NOT NULL,
      platform TEXT NOT NULL,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT NOT NULL,
      organization TEXT DEFAULT '',
      city TEXT DEFAULT '',
      notes TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Confirmed',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT
    );

    CREATE TABLE IF NOT EXISTS audio_registrant_credentials (
      registration_id TEXT PRIMARY KEY,
      password_hash TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (registration_id) REFERENCES audio_course_registrations(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS audio_registrant_sessions (
      token_hash TEXT PRIMARY KEY,
      registration_id TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (registration_id) REFERENCES audio_course_registrations(id) ON DELETE CASCADE
    );
  `);

  // Safe idempotent column migrations for existing databases
  ensureColumn('events', 'section', "TEXT NOT NULL DEFAULT 'micro_land_conferences'");
  ensureColumn('news', 'section', "TEXT NOT NULL DEFAULT 'micro_land_group'");
  ensureColumn('media_library', 'section', "TEXT NOT NULL DEFAULT 'micro_land_group'");
  ensureColumn('achievements', 'section', "TEXT NOT NULL DEFAULT 'micro_land_group'");
  ensureColumn('press_coverage', 'section', "TEXT NOT NULL DEFAULT 'micro_land_group'");
  ensureColumn('audio_course_registrations', 'course_id', "TEXT DEFAULT ''");
  ensureColumn('audio_course_registrations', 'approval_status', "TEXT NOT NULL DEFAULT 'Pending'");
  ensureColumn('audio_course_registrations', 'approved_at', 'TEXT');
  ensureColumn('audio_course_registrations', 'approved_by', 'TEXT');
  ensureColumn('audio_course_registrations', 'password_set_at', 'TEXT');

  // Backfill track tags on known seeded historical rows
  sqlite.exec(`
    UPDATE events SET section = 'sudan_esports' WHERE id = 'ev-hist-esports-anime';
    UPDATE events SET section = 'micro_land_conferences' WHERE is_conference = 1 AND id != 'ev-hist-esports-anime';
    UPDATE news SET section = 'micro_land_conferences' WHERE id IN ('news-drone-conf-2026', 'news-digital-transformation-2024');
    UPDATE achievements SET section = 'micro_land_conferences' WHERE id IN ('ach-record-dt-conf-2024', 'ach-record-drone-conf-2026');
  `);
}

function nowIso(): string {
  return new Date().toISOString();
}

function safeParseJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function seedBaselineIfNeeded() {
  const ts = nowIso();
  const roles = [
    {
      id: 'role-platform-super-admin',
      name: 'Platform Super Admin',
      description: 'Full governance across Micro Land Group, Sudan Esports, Conferences, staff accounts, roles, and audit logs.',
      perms: ['users.manage', 'roles.manage', 'audit.read', 'events.manage_all', 'esports.manage', 'news.manage_all', 'media.manage', 'leadership.manage', 'settings.manage'],
    },
    {
      id: 'role-group-manager',
      name: 'Micro Land Group Manager',
      description: 'Manage Micro Land Group identity, leadership, team, training programs, projects, partners, and group news.',
      perms: ['group.manage', 'leadership.manage', 'news.manage_group', 'media.manage_group'],
    },
    {
      id: 'role-esports-manager',
      name: 'Sudan Esports Manager',
      description: 'Manage Sudan Esports Federation profile, board, tournaments, competitions, teams, and esports events/news.',
      perms: ['esports.manage', 'events.manage_esports', 'news.manage_esports', 'media.manage_esports'],
    },
    {
      id: 'role-conferences-manager',
      name: 'Conferences & Events Manager',
      description: 'Manage Micro Land Conferences, workshops, seminars, speakers, sponsors, registrations, and press coverage.',
      perms: ['events.manage_conferences', 'speakers.manage', 'sponsors.manage', 'registrations.manage'],
    },
    {
      id: 'role-content-editor',
      name: 'Content Editor',
      description: 'Manage news articles and media assets across tracks without altering governance or system settings.',
      perms: ['news.manage_all', 'media.manage'],
    },
    {
      id: 'role-super-admin',
      name: 'Super Admin',
      description: 'Legacy Super Admin role alias with full governance privileges.',
      perms: ['users.manage', 'roles.manage', 'audit.read', 'events.manage_all', 'news.manage_all', 'media.manage', 'leadership.manage', 'settings.manage'],
    },
    {
      id: 'role-content-manager',
      name: 'Content Manager',
      description: 'Manage events, news, media library, leadership, achievements, team, and press.',
      perms: ['events.manage_all', 'news.manage_all', 'media.manage', 'leadership.manage'],
    },
    {
      id: 'role-event-manager',
      name: 'Event Manager',
      description: 'Create conference events, edit own events, attach media/PDFs, and track event status.',
      perms: ['events.create', 'events.edit_own', 'media.upload', 'event_status.update'],
    },
  ];

  for (const r of roles) {
    sqlite
      .prepare(
        `INSERT OR IGNORE INTO admin_roles (id, name, description, status, created_at, updated_at)
         VALUES (?, ?, ?, 'Active', ?, ?)`,
      )
      .run(r.id, r.name, r.description, ts, ts);

    for (const perm of r.perms) {
      sqlite
        .prepare(
          `INSERT OR IGNORE INTO admin_permissions (id, role_id, code, description, status, created_at, updated_at)
           VALUES (?, ?, ?, ?, 'Active', ?, ?)`,
        )
        .run(`${r.id}-${perm}`, r.id, perm, `${perm} permission`, ts, ts);
    }
  }

  for (const cat of EVENT_CATEGORIES) {
    sqlite
      .prepare(
        `INSERT OR IGNORE INTO event_categories (id, slug, name_en, name_ar, display_order, status, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 'Active', ?, ?)`,
      )
      .run(cat.id, cat.slug, cat.nameEn, cat.nameAr, cat.displayOrder, ts, ts);
  }

  // Env-based optional seed ONLY (never hardcoded passwords in source)
  const seedEmail = process.env.ADMIN_SEED_EMAIL?.trim().toLowerCase();
  const seedPassword = process.env.ADMIN_SEED_PASSWORD;
  if (seedEmail && seedPassword && !seedPassword.includes('CHANGE_ME') && seedPassword.length >= 10) {
    const existingUser = sqlite
      .prepare(`SELECT id FROM admin_users WHERE email = ? AND deleted_at IS NULL`)
      .get(seedEmail);
    if (!existingUser) {
      const hash = bcrypt.hashSync(seedPassword, 12);
      sqlite
        .prepare(
          `INSERT INTO admin_users (id, email, password_hash, display_name, role_id, auth_source, is_active, status, created_by, created_at, updated_at)
           VALUES (?, ?, ?, 'MicroLand Super Admin', 'role-super-admin', 'local', 1, 'Active', 'env-seed', ?, ?)`,
        )
        .run(`adm-${crypto.randomUUID().slice(0, 8)}`, seedEmail, hash, ts, ts);
    }
  }

  // Leadership profile seed (Eng. Nizar Hassan Hussein Ahmed)
  const profileCount = (sqlite.prepare(`SELECT COUNT(*) as c FROM leadership_profiles WHERE deleted_at IS NULL`).get() as { c: number }).c;
  if (profileCount === 0) {
    const p = INITIAL_LEADERSHIP_PROFILE;
    sqlite
      .prepare(
        `INSERT INTO leadership_profiles (id, slug, full_name_en, full_name_ar, overview_en, overview_ar, founded_year, headline_stat_en, headline_stat_ar, profile_json, photo_url, status, created_by, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Published', 'system', ?, ?)`,
      )
      .run(
        p.id,
        p.slug,
        p.fullNameEn,
        p.fullNameAr,
        p.overviewEn,
        p.overviewAr,
        p.foundedYear,
        p.headlineStatEn,
        p.headlineStatAr,
        JSON.stringify(p),
        p.photoUrl || '',
        ts,
        ts,
      );
  }

  // Achievements seed
  const achCount = (sqlite.prepare(`SELECT COUNT(*) as c FROM achievements WHERE deleted_at IS NULL`).get() as { c: number }).c;
  if (achCount === 0) {
    for (const a of INITIAL_ACHIEVEMENTS) {
      sqlite
        .prepare(
          `INSERT INTO achievements (id, title_en, title_ar, year_label, category_en, category_ar, metric_value, description_en, description_ar, source_note_en, source_note_ar, status, created_by, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'system', ?, ?)`,
        )
        .run(
          a.id,
          a.titleEn,
          a.titleAr,
          a.yearLabel,
          a.categoryEn,
          a.categoryAr,
          a.metricValue || '',
          a.descriptionEn,
          a.descriptionAr,
          a.sourceNoteEn || '',
          a.sourceNoteAr || '',
          a.status,
          ts,
          ts,
        );
    }
  }

  // Team members seed
  const teamCount = (sqlite.prepare(`SELECT COUNT(*) as c FROM team_members WHERE deleted_at IS NULL`).get() as { c: number }).c;
  if (teamCount === 0) {
    for (const m of INITIAL_TEAM_MEMBERS) {
      sqlite
        .prepare(
          `INSERT INTO team_members (id, name_en, name_ar, role_en, role_ar, department_en, department_ar, bio_en, bio_ar, photo_url, display_order, is_active, status, created_by, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Active', 'system', ?, ?)`,
        )
        .run(
          m.id,
          m.nameEn,
          m.nameAr,
          m.roleEn,
          m.roleAr,
          m.departmentEn,
          m.departmentAr,
          m.bioEn || '',
          m.bioAr || '',
          m.photoUrl || '',
          m.displayOrder,
          m.isActive ? 1 : 0,
          ts,
          ts,
        );
    }
  }

  // Events seed (the 5 documented historical events/conferences)
  const evCount = (sqlite.prepare(`SELECT COUNT(*) as c FROM events WHERE deleted_at IS NULL`).get() as { c: number }).c;
  if (evCount === 0) {
    for (const ev of INITIAL_EVENTS) {
      const cat = sqlite
        .prepare(`SELECT id FROM event_categories WHERE slug = ?`)
        .get(ev.categorySlug || 'conferences') as { id: string } | undefined;
      sqlite
        .prepare(
          `INSERT INTO events (id, slug, section, title_en, title_ar, description_en, description_ar, event_type, category_id, category_slug, is_conference, cover_image, video_url, livestream_url, event_date, display_date_en, display_date_ar, start_time, end_time, location_en, location_ar, map_url, organizer_en, organizer_ar, agenda_json, papers_json, attachments_json, gallery_json, outcomes_en, outcomes_ar, recommendations_en, recommendations_ar, capacity, registered_count, status, is_hidden, created_by, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'system', ?, ?)`,
        )
        .run(
          ev.id,
          ev.slug,
          ev.section || 'micro_land_conferences',
          ev.titleEn,
          ev.titleAr,
          ev.descriptionEn,
          ev.descriptionAr,
          ev.eventType,
          cat?.id || null,
          ev.categorySlug || 'conferences',
          ev.isConference ? 1 : 0,
          ev.coverImage || '',
          ev.videoUrl || '',
          ev.livestreamUrl || '',
          ev.eventDate,
          ev.displayDateEn || '',
          ev.displayDateAr || '',
          ev.startTime,
          ev.endTime,
          ev.locationEn,
          ev.locationAr,
          ev.mapUrl || '',
          ev.organizerEn,
          ev.organizerAr,
          JSON.stringify(ev.agenda || []),
          JSON.stringify(ev.papers || []),
          JSON.stringify(ev.attachments || []),
          JSON.stringify(ev.gallery || []),
          ev.outcomesEn || '',
          ev.outcomesAr || '',
          ev.recommendationsEn || '',
          ev.recommendationsAr || '',
          ev.capacity || 200,
          ev.registeredCount || 0,
          ev.status,
          ts,
          ts,
        );
      for (const sp of ev.sponsors || []) {
        sqlite
          .prepare(
            `INSERT OR IGNORE INTO event_sponsors (id, event_id, name_en, name_ar, tier_en, tier_ar, website_url, logo_url, status, created_by, updated_by, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Active', 'system', 'system', ?, ?)`,
          )
          .run(sp.id || `${ev.id}-sp`, ev.id, sp.nameEn, sp.nameAr, sp.tierEn || '', sp.tierAr || '', sp.websiteUrl || '', sp.logoUrl || '', ts, ts);
      }
    }
  }

  // News seed
  const newsCount = (sqlite.prepare(`SELECT COUNT(*) as c FROM news WHERE deleted_at IS NULL`).get() as { c: number }).c;
  if (newsCount === 0) {
    for (const n of INITIAL_NEWS) {
      sqlite
        .prepare(
          `INSERT INTO news (id, slug, section, title_en, title_ar, subtitle_en, subtitle_ar, content_en, content_ar, content_type, category_en, category_ar, cover_image, gallery_json, video_url, author_name, tags_json, status, published_at, is_hidden, created_by, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'system', ?, ?)`,
        )
        .run(
          n.id,
          n.slug,
          n.section || 'micro_land_group',
          n.titleEn,
          n.titleAr,
          n.subtitleEn || '',
          n.subtitleAr || '',
          n.contentEn,
          n.contentAr,
          n.contentType,
          n.categoryEn,
          n.categoryAr,
          n.coverImage,
          JSON.stringify(n.gallery || []),
          n.videoUrl || '',
          n.authorName,
          JSON.stringify(n.tags || []),
          n.status,
          n.publishedAt,
          ts,
          ts,
        );
    }
  }

  // Media seed
  const mediaCount = (sqlite.prepare(`SELECT COUNT(*) as c FROM media_library WHERE deleted_at IS NULL`).get() as { c: number }).c;
  if (mediaCount === 0) {
    for (const m of INITIAL_MEDIA) {
      sqlite
        .prepare(
          `INSERT INTO media_library (id, album_id, event_id, section, title_en, title_ar, caption_en, caption_ar, media_type, category, url, is_primary, status, created_by, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Active', 'system', ?, ?)`,
        )
        .run(
          m.id,
          m.albumId || null,
          m.eventId || null,
          m.section || 'micro_land_group',
          m.titleEn,
          m.titleAr,
          m.captionEn || '',
          m.captionAr || '',
          m.mediaType,
          m.category,
          m.url,
          m.isPrimary ? 1 : 0,
          ts,
          ts,
        );
    }
  }

  // Press coverage seed
  const pressCount = (sqlite.prepare(`SELECT COUNT(*) as c FROM press_coverage WHERE deleted_at IS NULL`).get() as { c: number }).c;
  if (pressCount === 0) {
    for (const pr of INITIAL_PRESS_COVERAGE) {
      sqlite
        .prepare(
          `INSERT INTO press_coverage (id, event_id, section, title_en, title_ar, outlet_en, outlet_ar, published_date, summary_en, summary_ar, article_url, image_url, status, is_published, created_by, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Published', ?, 'system', ?, ?)`,
        )
        .run(
          pr.id,
          pr.eventId || null,
          pr.section || 'micro_land_group',
          pr.titleEn,
          pr.titleAr,
          pr.outletEn,
          pr.outletAr,
          pr.publishedDate,
          pr.summaryEn,
          pr.summaryAr,
          pr.articleUrl || '',
          pr.imageUrl || '',
          pr.isPublished === false ? 0 : 1,
          ts,
          ts,
        );
    }
  }

  // Sudan Esports profile seed (strictly neutral, no invented president/board/tournament names)
  const esportsRow = sqlite.prepare(`SELECT id FROM esports_profile WHERE id = 'sudan-esports-main'`).get();
  if (!esportsRow) {
    const ep = INITIAL_ESPORTS_PROFILE;
    sqlite
      .prepare(
        `INSERT INTO esports_profile (id, federation_name_en, federation_name_ar, overview_en, overview_ar, vision_en, vision_ar, mission_en, mission_ar, president_name_en, president_name_ar, president_title_en, president_title_ar, president_bio_en, president_bio_ar, president_photo, status_note_en, status_note_ar, updated_by, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'system', ?)`,
      )
      .run(
        ep.id,
        ep.federationNameEn,
        ep.federationNameAr,
        ep.overviewEn,
        ep.overviewAr,
        ep.visionEn,
        ep.visionAr,
        ep.missionEn,
        ep.missionAr,
        ep.presidentNameEn,
        ep.presidentNameAr,
        ep.presidentTitleEn,
        ep.presidentTitleAr,
        ep.presidentBioEn,
        ep.presidentBioAr,
        ep.presidentPhoto || '',
        ep.statusNoteEn,
        ep.statusNoteAr,
        ts,
      );
  }

  // Blob settings / domains / projects / partners / group_entities / audio_courses
  const seedBlobs: Array<[string, unknown]> = [
    ['site_settings', INITIAL_SITE_SETTINGS],
    ['domains', INITIAL_DOMAINS],
    ['projects', INITIAL_PROJECTS],
    ['partners', INITIAL_PARTNERS],
    ['group_entities', MICROLAND_GROUP_ENTITIES],
    ['audio_courses', AUDIO_COURSES_CATALOG],
  ];
  for (const [k, val] of seedBlobs) {
    sqlite
      .prepare(`INSERT OR IGNORE INTO cms_blobs (key, value_json, updated_at) VALUES (?, ?, ?)`)
      .run(k, JSON.stringify(val), ts);
  }

  // Upgrade uncustomized legacy site_settings blob cleanly
  const currentSettingsRow = sqlite.prepare(`SELECT value_json FROM cms_blobs WHERE key = 'site_settings'`).get() as
    | { value_json: string }
    | undefined;
  if (currentSettingsRow) {
    const parsed = safeParseJson<SiteSettings>(currentSettingsRow.value_json, INITIAL_SITE_SETTINGS);
    const needsThemeUpgrade =
      parsed.taglineEn === 'CONNECTING IDEAS. CREATING IMPACT.' || parsed.accentColor === '#00D4FF';
    const needsFacebookSync = !parsed.socialLinks?.facebook;
    const needsStatsUpgrade =
      parsed.stats?.[3]?.value === '5' ||
      parsed.stats?.[3]?.value === '7' ||
      parsed.stats?.[3]?.value === '16';
    const needsAcademyTrackUpgrade =
      (parsed.heroDescAr || '').includes('والاتحاد السوداني للرياضات الإلكترونية') ||
      (parsed.aboutAr || '').includes('الاتحاد السوداني للرياضات الإلكترونية');
    const needsGroupPortfolioUpgrade =
      !(parsed.aboutAr || '').includes('أعمال قصر الندى التجارية') ||
      !(parsed.aboutAr || '').includes('قولد لاند للتنمية');
    if (
      needsThemeUpgrade ||
      needsFacebookSync ||
      needsStatsUpgrade ||
      needsAcademyTrackUpgrade ||
      needsGroupPortfolioUpgrade
    ) {
      sqlite
        .prepare(`UPDATE cms_blobs SET value_json = ?, updated_at = ? WHERE key = 'site_settings'`)
        .run(
          JSON.stringify({
            ...parsed,
            siteNameEn: needsThemeUpgrade ? INITIAL_SITE_SETTINGS.siteNameEn : parsed.siteNameEn,
            siteNameAr: needsThemeUpgrade ? INITIAL_SITE_SETTINGS.siteNameAr : parsed.siteNameAr,
            taglineEn: needsThemeUpgrade ? INITIAL_SITE_SETTINGS.taglineEn : parsed.taglineEn,
            taglineAr: needsThemeUpgrade ? INITIAL_SITE_SETTINGS.taglineAr : parsed.taglineAr,
            heroTitleEn: needsThemeUpgrade ? INITIAL_SITE_SETTINGS.heroTitleEn : parsed.heroTitleEn,
            heroTitleAr: needsThemeUpgrade ? INITIAL_SITE_SETTINGS.heroTitleAr : parsed.heroTitleAr,
            heroDescEn:
              needsThemeUpgrade || needsAcademyTrackUpgrade ? INITIAL_SITE_SETTINGS.heroDescEn : parsed.heroDescEn,
            heroDescAr:
              needsThemeUpgrade || needsAcademyTrackUpgrade ? INITIAL_SITE_SETTINGS.heroDescAr : parsed.heroDescAr,
            aboutEn:
              needsAcademyTrackUpgrade || needsGroupPortfolioUpgrade ? INITIAL_SITE_SETTINGS.aboutEn : parsed.aboutEn,
            aboutAr:
              needsAcademyTrackUpgrade || needsGroupPortfolioUpgrade ? INITIAL_SITE_SETTINGS.aboutAr : parsed.aboutAr,
            visionEn: needsAcademyTrackUpgrade ? INITIAL_SITE_SETTINGS.visionEn : parsed.visionEn,
            visionAr: needsAcademyTrackUpgrade ? INITIAL_SITE_SETTINGS.visionAr : parsed.visionAr,
            missionEn: needsAcademyTrackUpgrade ? INITIAL_SITE_SETTINGS.missionEn : parsed.missionEn,
            missionAr: needsAcademyTrackUpgrade ? INITIAL_SITE_SETTINGS.missionAr : parsed.missionAr,
            seoDescription: needsAcademyTrackUpgrade
              ? INITIAL_SITE_SETTINGS.seoDescription
              : parsed.seoDescription,
            contactEmail:
              parsed.contactEmail === 'connect@microland-nexus.org'
                ? INITIAL_SITE_SETTINGS.contactEmail
                : parsed.contactEmail,
            contactPhone:
              parsed.contactPhone === '+249 00 000 0000'
                ? INITIAL_SITE_SETTINGS.contactPhone
                : parsed.contactPhone,
            addressEn:
              parsed.addressEn === 'MicroLand Group · Unified Institutional Digital Platform'
                ? INITIAL_SITE_SETTINGS.addressEn
                : parsed.addressEn,
            addressAr:
              parsed.addressAr === 'مجموعة مايكرولاند · البوابة الرقمية المؤسسية الموحدة'
                ? INITIAL_SITE_SETTINGS.addressAr
                : parsed.addressAr,
            accentColor: '#D4AF37',
            socialLinks: {
              ...parsed.socialLinks,
              facebook: parsed.socialLinks?.facebook || INITIAL_SITE_SETTINGS.socialLinks?.facebook,
            },
            stats: needsThemeUpgrade || needsStatsUpgrade ? INITIAL_SITE_SETTINGS.stats : parsed.stats,
          }),
          ts,
        );
    }
  }

  // Non-destructive sync: upgrade esports_profile from Federation track to MicroLand Sports & Esports Academy & Club
  const existingEsports = sqlite
    .prepare(
      `SELECT id, federation_name_ar, president_name_en, updated_by FROM esports_profile WHERE id = 'sudan-esports-main'`,
    )
    .get() as
    | { id: string; federation_name_ar: string; president_name_en: string; updated_by: string | null }
    | undefined;
  if (
    existingEsports &&
    ((existingEsports.updated_by === 'system' && !existingEsports.president_name_en) ||
      (existingEsports.federation_name_ar || '').includes('الاتحاد السوداني للرياضات الإلكترونية'))
  ) {
    const ep = INITIAL_ESPORTS_PROFILE;
    sqlite
      .prepare(
        `UPDATE esports_profile
         SET federation_name_en = ?, federation_name_ar = ?, overview_en = ?, overview_ar = ?,
             vision_en = ?, vision_ar = ?, mission_en = ?, mission_ar = ?,
             president_name_en = ?, president_name_ar = ?, president_title_en = ?, president_title_ar = ?,
             president_bio_en = ?, president_bio_ar = ?, president_photo = ?, status_note_en = ?, status_note_ar = ?,
             updated_at = ?
         WHERE id = 'sudan-esports-main'`,
      )
      .run(
        ep.federationNameEn,
        ep.federationNameAr,
        ep.overviewEn,
        ep.overviewAr,
        ep.visionEn,
        ep.visionAr,
        ep.missionEn,
        ep.missionAr,
        ep.presidentNameEn,
        ep.presidentNameAr,
        ep.presidentTitleEn,
        ep.presidentTitleAr,
        ep.presidentBioEn,
        ep.presidentBioAr,
        ep.presidentPhoto || '',
        ep.statusNoteEn,
        ep.statusNoteAr,
        ts,
      );
  }

  for (const ee of INITIAL_ESPORTS_ENTITIES) {
    const existingEntity = sqlite.prepare(`SELECT id FROM esports_entities WHERE id = ?`).get(ee.id);
    if (!existingEntity) {
      sqlite
        .prepare(
          `INSERT INTO esports_entities (id, entity_type, title_en, title_ar, subtitle_en, subtitle_ar, period, status, details_en, details_ar, image_url, metadata_json, display_order, is_published, created_by, updated_by, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'system', 'system', ?, ?)`,
        )
        .run(
          ee.id,
          ee.entityType,
          ee.titleEn,
          ee.titleAr,
          ee.subtitleEn || '',
          ee.subtitleAr || '',
          ee.period || '',
          ee.status || 'Ongoing',
          ee.detailsEn || '',
          ee.detailsAr || '',
          ee.imageUrl || '',
          JSON.stringify(ee.metadata || {}),
          ee.displayOrder || 1,
          ee.isPublished ? 1 : 0,
          ts,
          ts,
        );
    }
  }

  // Non-destructive sync: upgrade baseline leadership profile photo and append newly documented 2026 initiatives/conferences/media
  const lpRow = sqlite
    .prepare(`SELECT id, photo_url, profile_json, updated_by FROM leadership_profiles WHERE id = ? AND deleted_at IS NULL`)
    .get(INITIAL_LEADERSHIP_PROFILE.id) as
    | { id: string; photo_url: string; profile_json: string; updated_by: string | null }
    | undefined;
  if (lpRow) {
    const parsedLp = safeParseJson<LeadershipProfile>(lpRow.profile_json, INITIAL_LEADERSHIP_PROFILE);
    const shouldUpgradePhoto =
      !lpRow.photo_url ||
      lpRow.photo_url.startsWith('/src/assets/images/') ||
      (lpRow.photo_url === '/media/official/drone_conf_alyoumaltali.jpg' && !lpRow.updated_by);

    const mergeBioItems = (
      existing: LeadershipProfile['initiatives'],
      baseline: LeadershipProfile['initiatives'],
    ) => {
      const seen = new Set(existing.map((i) => i.id));
      const added = baseline.filter((i) => !seen.has(i.id));
      return added.length > 0 ? [...existing, ...added] : existing;
    };

    const nextInitiatives = mergeBioItems(parsedLp.initiatives || [], INITIAL_LEADERSHIP_PROFILE.initiatives);
    const nextConferences = mergeBioItems(parsedLp.conferences || [], INITIAL_LEADERSHIP_PROFILE.conferences);
    const nextMediaCov = mergeBioItems(parsedLp.mediaCoverage || [], INITIAL_LEADERSHIP_PROFILE.mediaCoverage);

    if (
      shouldUpgradePhoto ||
      nextInitiatives.length !== (parsedLp.initiatives || []).length ||
      nextConferences.length !== (parsedLp.conferences || []).length ||
      nextMediaCov.length !== (parsedLp.mediaCoverage || []).length
    ) {
      const nextPhoto = shouldUpgradePhoto ? INITIAL_LEADERSHIP_PROFILE.photoUrl || '' : lpRow.photo_url;
      const updatedLp: LeadershipProfile = {
        ...parsedLp,
        photoUrl: nextPhoto,
        initiatives: nextInitiatives,
        conferences: nextConferences,
        mediaCoverage: nextMediaCov,
      };
      sqlite
        .prepare(`UPDATE leadership_profiles SET photo_url = ?, profile_json = ?, updated_at = ? WHERE id = ?`)
        .run(nextPhoto, JSON.stringify(updatedLp), ts, lpRow.id);
    }
  }

  const nizarTeam = sqlite
    .prepare(`SELECT id, photo_url, updated_by FROM team_members WHERE id = 'team-nizar-hassan' AND deleted_at IS NULL`)
    .get() as { id: string; photo_url: string; updated_by: string | null } | undefined;
  if (
    nizarTeam &&
    (!nizarTeam.photo_url ||
      nizarTeam.photo_url.startsWith('/src/assets/images/') ||
      (nizarTeam.photo_url === '/media/official/drone_conf_alyoumaltali.jpg' && !nizarTeam.updated_by))
  ) {
    sqlite
      .prepare(`UPDATE team_members SET photo_url = ?, updated_at = ? WHERE id = ?`)
      .run(INITIAL_TEAM_MEMBERS[0].photoUrl || '', ts, nizarTeam.id);
  }

  for (const ev of INITIAL_EVENTS) {
    const existingEv = sqlite
      .prepare(`SELECT id, cover_image, created_by, updated_by FROM events WHERE id = ?`)
      .get(ev.id) as { id: string; cover_image: string; created_by: string | null; updated_by: string | null } | undefined;

    if (!existingEv) {
      const cat = sqlite
        .prepare(`SELECT id FROM event_categories WHERE slug = ?`)
        .get(ev.categorySlug || 'conferences') as { id: string } | undefined;
      sqlite
        .prepare(
          `INSERT OR IGNORE INTO events (id, slug, section, title_en, title_ar, description_en, description_ar, event_type, category_id, category_slug, is_conference, cover_image, video_url, livestream_url, event_date, display_date_en, display_date_ar, start_time, end_time, location_en, location_ar, map_url, organizer_en, organizer_ar, agenda_json, papers_json, attachments_json, gallery_json, outcomes_en, outcomes_ar, recommendations_en, recommendations_ar, capacity, registered_count, status, is_hidden, created_by, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'system', ?, ?)`,
        )
        .run(
          ev.id,
          ev.slug,
          ev.section || 'micro_land_conferences',
          ev.titleEn,
          ev.titleAr,
          ev.descriptionEn,
          ev.descriptionAr,
          ev.eventType,
          cat?.id || null,
          ev.categorySlug || 'conferences',
          ev.isConference ? 1 : 0,
          ev.coverImage || '',
          ev.videoUrl || '',
          ev.livestreamUrl || '',
          ev.eventDate,
          ev.displayDateEn || '',
          ev.displayDateAr || '',
          ev.startTime,
          ev.endTime,
          ev.locationEn,
          ev.locationAr,
          ev.mapUrl || '',
          ev.organizerEn,
          ev.organizerAr,
          JSON.stringify(ev.agenda || []),
          JSON.stringify(ev.papers || []),
          JSON.stringify(ev.attachments || []),
          JSON.stringify(ev.gallery || []),
          ev.outcomesEn || '',
          ev.outcomesAr || '',
          ev.recommendationsEn || '',
          ev.recommendationsAr || '',
          ev.capacity || 200,
          ev.registeredCount || 0,
          ev.status,
          ts,
          ts,
        );
    } else if (
      !existingEv.cover_image ||
      existingEv.cover_image.startsWith('/src/assets/images/') ||
      (existingEv.created_by === 'system' &&
        !existingEv.updated_by &&
        (ev.id === 'ev-hist-esports-anime' || ev.id === 'ev-hist-dt-aug-2024' || ev.id === 'ev-mlases-academy-2026'))
    ) {
      const cat = sqlite
        .prepare(`SELECT id FROM event_categories WHERE slug = ?`)
        .get(ev.categorySlug || 'conferences') as { id: string } | undefined;
      sqlite
        .prepare(
          `UPDATE events SET category_id = ?, category_slug = ?, cover_image = ?, gallery_json = ?, video_url = ?, event_date = ?, display_date_en = ?, display_date_ar = ?, location_en = ?, location_ar = ?, organizer_en = ?, organizer_ar = ?, description_en = ?, description_ar = ?, papers_json = ?, outcomes_en = ?, outcomes_ar = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL`,
        )
        .run(
          cat?.id || null,
          ev.categorySlug || 'conferences',
          ev.coverImage || '',
          JSON.stringify(ev.gallery || []),
          ev.videoUrl || '',
          ev.eventDate,
          ev.displayDateEn || '',
          ev.displayDateAr || '',
          ev.locationEn,
          ev.locationAr,
          ev.organizerEn,
          ev.organizerAr,
          ev.descriptionEn,
          ev.descriptionAr,
          JSON.stringify(ev.papers || []),
          ev.outcomesEn || '',
          ev.outcomesAr || '',
          ts,
          ev.id,
        );
    }

    for (const sp of ev.sponsors || []) {
      sqlite
        .prepare(
          `INSERT OR IGNORE INTO event_sponsors (id, event_id, name_en, name_ar, tier_en, tier_ar, website_url, logo_url, status, created_by, updated_by, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Active', 'system', 'system', ?, ?)`,
        )
        .run(sp.id || `${ev.id}-sp`, ev.id, sp.nameEn, sp.nameAr, sp.tierEn || '', sp.tierAr || '', sp.websiteUrl || '', sp.logoUrl || '', ts, ts);
    }
    for (const pc of ev.pressCoverage || []) {
      sqlite
        .prepare(
          `INSERT OR IGNORE INTO press_coverage (id, event_id, section, title_en, title_ar, outlet_en, outlet_ar, published_date, summary_en, summary_ar, article_url, image_url, status, is_published, created_by, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Published', ?, 'system', ?, ?)`,
        )
        .run(
          pc.id,
          ev.id,
          ev.section || 'micro_land_conferences',
          pc.titleEn,
          pc.titleAr,
          pc.outletEn,
          pc.outletAr,
          pc.publishedDate,
          pc.summaryEn,
          pc.summaryAr,
          pc.articleUrl || '',
          pc.imageUrl || '',
          pc.isPublished === false ? 0 : 1,
          ts,
          ts,
        );
    }
  }

  for (const n of INITIAL_NEWS) {
    const existingNews = sqlite
      .prepare(`SELECT id, cover_image FROM news WHERE id = ?`)
      .get(n.id) as { id: string; cover_image: string } | undefined;
    if (!existingNews) {
      sqlite
        .prepare(
          `INSERT OR IGNORE INTO news (id, slug, section, title_en, title_ar, subtitle_en, subtitle_ar, content_en, content_ar, content_type, category_en, category_ar, cover_image, gallery_json, video_url, author_name, tags_json, status, published_at, is_hidden, created_by, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'system', ?, ?)`,
        )
        .run(
          n.id,
          n.slug,
          n.section || 'micro_land_group',
          n.titleEn,
          n.titleAr,
          n.subtitleEn || '',
          n.subtitleAr || '',
          n.contentEn,
          n.contentAr,
          n.contentType,
          n.categoryEn,
          n.categoryAr,
          n.coverImage,
          JSON.stringify(n.gallery || []),
          n.videoUrl || '',
          n.authorName,
          JSON.stringify(n.tags || []),
          n.status,
          n.publishedAt,
          ts,
          ts,
        );
    } else if (!existingNews.cover_image || existingNews.cover_image.startsWith('/src/assets/images/')) {
      sqlite
        .prepare(
          `UPDATE news SET cover_image = ?, gallery_json = ?, title_en = ?, title_ar = ?, subtitle_en = ?, subtitle_ar = ?, content_en = ?, content_ar = ?, published_at = ?, updated_at = ? WHERE id = ?`,
        )
        .run(
          n.coverImage,
          JSON.stringify(n.gallery || []),
          n.titleEn,
          n.titleAr,
          n.subtitleEn || '',
          n.subtitleAr || '',
          n.contentEn,
          n.contentAr,
          n.publishedAt,
          ts,
          n.id,
        );
    }
  }

  for (const m of INITIAL_MEDIA) {
    const existingMedia = sqlite
      .prepare(`SELECT id, url, created_by FROM media_library WHERE id = ?`)
      .get(m.id) as { id: string; url: string; created_by: string | null } | undefined;
    if (!existingMedia) {
      sqlite
        .prepare(
          `INSERT OR IGNORE INTO media_library (id, album_id, event_id, section, title_en, title_ar, caption_en, caption_ar, media_type, category, url, is_primary, status, created_by, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Active', 'system', ?, ?)`,
        )
        .run(
          m.id,
          m.albumId || null,
          m.eventId || null,
          m.section || 'micro_land_group',
          m.titleEn,
          m.titleAr,
          m.captionEn || '',
          m.captionAr || '',
          m.mediaType,
          m.category,
          m.url,
          m.isPrimary ? 1 : 0,
          ts,
          ts,
        );
    } else if (existingMedia.created_by === 'system' && (!existingMedia.url || existingMedia.url.startsWith('/src/assets/images/'))) {
      sqlite
        .prepare(
          `UPDATE media_library SET album_id = ?, event_id = ?, section = ?, title_en = ?, title_ar = ?, caption_en = ?, caption_ar = ?, media_type = ?, category = ?, url = ?, is_primary = ?, updated_at = ? WHERE id = ?`,
        )
        .run(
          m.albumId || null,
          m.eventId || null,
          m.section || 'micro_land_group',
          m.titleEn,
          m.titleAr,
          m.captionEn || '',
          m.captionAr || '',
          m.mediaType,
          m.category,
          m.url,
          m.isPrimary ? 1 : 0,
          ts,
          m.id,
        );
    }
  }

  for (const pr of INITIAL_PRESS_COVERAGE) {
    const existingPress = sqlite
      .prepare(`SELECT id, image_url FROM press_coverage WHERE id = ?`)
      .get(pr.id) as { id: string; image_url: string } | undefined;
    if (!existingPress) {
      sqlite
        .prepare(
          `INSERT OR IGNORE INTO press_coverage (id, event_id, section, title_en, title_ar, outlet_en, outlet_ar, published_date, summary_en, summary_ar, article_url, image_url, status, is_published, created_by, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Published', ?, 'system', ?, ?)`,
        )
        .run(
          pr.id,
          pr.eventId || null,
          pr.section || 'micro_land_group',
          pr.titleEn,
          pr.titleAr,
          pr.outletEn,
          pr.outletAr,
          pr.publishedDate,
          pr.summaryEn,
          pr.summaryAr,
          pr.articleUrl || '',
          pr.imageUrl || '',
          pr.isPublished === false ? 0 : 1,
          ts,
          ts,
        );
    } else if (!existingPress.image_url || existingPress.image_url.startsWith('/src/assets/images/')) {
      sqlite
        .prepare(
          `UPDATE press_coverage SET event_id = ?, section = ?, title_en = ?, title_ar = ?, outlet_en = ?, outlet_ar = ?, published_date = ?, summary_en = ?, summary_ar = ?, article_url = ?, image_url = ?, updated_at = ? WHERE id = ?`,
        )
        .run(
          pr.eventId || null,
          pr.section || 'micro_land_group',
          pr.titleEn,
          pr.titleAr,
          pr.outletEn,
          pr.outletAr,
          pr.publishedDate,
          pr.summaryEn,
          pr.summaryAr,
          pr.articleUrl || '',
          pr.imageUrl || '',
          ts,
          pr.id,
        );
    }
  }

  const currentProjectsRow = sqlite.prepare(`SELECT value_json FROM cms_blobs WHERE key = 'projects'`).get() as
    | { value_json: string }
    | undefined;
  if (currentProjectsRow) {
    const parsedProjects = safeParseJson<CorporateProject[]>(currentProjectsRow.value_json, INITIAL_PROJECTS);
    let projectsChanged = false;
    const syncedProjects = parsedProjects.map((proj) => {
      if (!proj.coverImage || proj.coverImage.startsWith('/src/assets/images/')) {
        const match = INITIAL_PROJECTS.find((initProj) => initProj.id === proj.id);
        if (match?.coverImage) {
          projectsChanged = true;
          return { ...proj, coverImage: match.coverImage };
        }
      }
      return proj;
    });
    const existingIds = new Set(syncedProjects.map((p) => p.id));
    for (const initProj of INITIAL_PROJECTS) {
      if (!existingIds.has(initProj.id)) {
        syncedProjects.push(initProj);
        projectsChanged = true;
      }
    }
    if (projectsChanged) {
      sqlite
        .prepare(`UPDATE cms_blobs SET value_json = ?, updated_at = ? WHERE key = 'projects'`)
        .run(JSON.stringify(syncedProjects), ts);
    }
  }

  const currentPartnersRow = sqlite.prepare(`SELECT value_json FROM cms_blobs WHERE key = 'partners'`).get() as
    | { value_json: string }
    | undefined;
  if (currentPartnersRow) {
    const parsedPartners = safeParseJson<PartnerOrg[]>(currentPartnersRow.value_json, INITIAL_PARTNERS);
    let partnersChanged = false;
    const existingPartnerIds = new Set(parsedPartners.map((p) => p.id));
    const mergedPartners = [...parsedPartners];
    for (const initPartner of INITIAL_PARTNERS) {
      if (!existingPartnerIds.has(initPartner.id)) {
        mergedPartners.push(initPartner);
        partnersChanged = true;
      }
    }
    if (partnersChanged) {
      sqlite
        .prepare(`UPDATE cms_blobs SET value_json = ?, updated_at = ? WHERE key = 'partners'`)
        .run(JSON.stringify(mergedPartners), ts);
    }
  }

  for (const oc of INITIAL_ONLINE_COURSES) {
    sqlite
      .prepare(
        `INSERT OR IGNORE INTO online_courses
         (id, code, platform, title_en, title_ar, category_en, category_ar, instructor_en, instructor_ar, entity_en, entity_ar, session_date, time_label, duration_hours, summary_en, summary_ar, topics_en_json, topics_ar_json, meeting_url, meeting_passcode, status, is_hidden, created_by, updated_by, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'system', 'system', ?, ?)`,
      )
      .run(
        oc.id,
        oc.code,
        oc.platform,
        oc.titleEn,
        oc.titleAr,
        oc.categoryEn,
        oc.categoryAr,
        oc.instructorEn,
        oc.instructorAr,
        oc.entityEn,
        oc.entityAr,
        oc.sessionDate,
        oc.timeLabel,
        oc.durationHours,
        oc.summaryEn,
        oc.summaryAr,
        JSON.stringify(oc.topicsEn || []),
        JSON.stringify(oc.topicsAr || []),
        oc.meetingUrl || '',
        oc.meetingPasscode || '',
        oc.status,
        oc.isHidden ? 1 : 0,
        ts,
        ts,
      );
  }
}

initSchema();
seedBaselineIfNeeded();

// --- Auth & Session Helpers ---
const SESSION_SIGNING_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 32
    ? process.env.SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

export interface StaffSession {
  uid: string;
  email: string;
  displayName: string;
  role: AdminRole;
  authSource: 'local' | 'google';
}

export function createStaffSessionToken(staff: StaffSession): string {
  const exp = Date.now() + 8 * 60 * 60 * 1000;
  const payload = Buffer.from(JSON.stringify({ ...staff, exp }), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SIGNING_SECRET)
    .update(payload)
    .digest('base64url');
  return `mlx.${payload}.${sig}`;
}

export function verifyStaffSessionToken(token: string): StaffSession | null {
  if (!token.startsWith('mlx.')) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [, payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SIGNING_SECRET)
    .update(payload)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as StaffSession & { exp: number };
    if (!decoded.exp || decoded.exp < Date.now()) return null;

    // Confirm user still active in database
    const row = sqlite
      .prepare(
        `SELECT u.id, u.email, u.display_name, u.is_active, r.name as role_name
         FROM admin_users u
         JOIN admin_roles r ON u.role_id = r.id
         WHERE u.id = ? AND u.deleted_at IS NULL`,
      )
      .get(decoded.uid) as { id: string; email: string; display_name: string; is_active: number; role_name: AdminRole } | undefined;

    if (!row || row.is_active !== 1) return null;
    return {
      uid: row.id,
      email: row.email,
      displayName: row.display_name,
      role: row.role_name,
      authSource: 'local',
    };
  } catch {
    return null;
  }
}

export function hasActiveSuperAdmin(): boolean {
  const row = sqlite
    .prepare(
      `SELECT COUNT(*) as c
       FROM admin_users u
       JOIN admin_roles r ON u.role_id = r.id
       WHERE r.name IN ('Platform Super Admin', 'Super Admin') AND u.is_active = 1 AND u.deleted_at IS NULL`,
    )
    .get() as { c: number };
  return row.c > 0;
}

export function bootstrapFirstSuperAdmin(input: {
  email: string;
  password: string;
  displayName: string;
}): StaffSession {
  if (hasActiveSuperAdmin()) {
    throw new Error('BOOTSTRAP_LOCKED');
  }
  const ts = nowIso();
  const id = `adm-${crypto.randomUUID().slice(0, 8)}`;
  const hash = bcrypt.hashSync(input.password, 12);
  sqlite
    .prepare(
      `INSERT INTO admin_users (id, email, password_hash, display_name, role_id, auth_source, is_active, status, created_by, created_at, updated_at)
       VALUES (?, ?, ?, ?, 'role-platform-super-admin', 'local', 1, 'Active', 'first-run-bootstrap', ?, ?)`,
    )
    .run(id, input.email.trim().toLowerCase(), hash, input.displayName.trim(), ts, ts);

  recordActivityLog(id, input.email.trim().toLowerCase(), 'BOOTSTRAP_SUPER_ADMIN', 'admin_users', id, 'Initialized first Platform Super Admin account');
  return {
    uid: id,
    email: input.email.trim().toLowerCase(),
    displayName: input.displayName.trim(),
    role: 'Platform Super Admin',
    authSource: 'local',
  };
}

export function authenticateStaffCredentials(email: string, password: string): StaffSession | null {
  const cleanEmail = email.trim().toLowerCase();
  const row = sqlite
    .prepare(
      `SELECT u.id, u.email, u.password_hash, u.display_name, u.is_active, r.name as role_name
       FROM admin_users u
       JOIN admin_roles r ON u.role_id = r.id
       WHERE u.email = ? AND u.deleted_at IS NULL`,
    )
    .get(cleanEmail) as
    | {
        id: string;
        email: string;
        password_hash: string;
        display_name: string;
        is_active: number;
        role_name: AdminRole;
      }
    | undefined;

  if (!row || row.is_active !== 1 || !row.password_hash) return null;
  if (!bcrypt.compareSync(password, row.password_hash)) return null;

  const ts = nowIso();
  sqlite.prepare(`UPDATE admin_users SET last_login_at = ?, updated_at = ? WHERE id = ?`).run(ts, ts, row.id);
  recordActivityLog(row.id, row.email, 'STAFF_LOGIN', 'admin_users', row.id, `Staff sign-in (${row.role_name})`);

  return {
    uid: row.id,
    email: row.email,
    displayName: row.display_name,
    role: row.role_name,
    authSource: 'local',
  };
}

export function changeStaffPassword(uid: string, currentPassword: string, newPassword: string): boolean {
  const row = sqlite
    .prepare(`SELECT id, email, password_hash FROM admin_users WHERE id = ? AND is_active = 1 AND deleted_at IS NULL`)
    .get(uid) as { id: string; email: string; password_hash: string } | undefined;
  if (!row || !bcrypt.compareSync(currentPassword, row.password_hash)) {
    return false;
  }
  const newHash = bcrypt.hashSync(newPassword, 12);
  const ts = nowIso();
  sqlite
    .prepare(`UPDATE admin_users SET password_hash = ?, updated_by = ?, updated_at = ? WHERE id = ?`)
    .run(newHash, uid, ts, uid);
  recordActivityLog(uid, row.email, 'CHANGE_PASSWORD', 'admin_users', uid, 'Updated account password');
  return true;
}

export function resolveGoogleAdminRole(email: string): AdminRole | null {
  const clean = email.trim().toLowerCase();
  if (clean === 'alamer122non@gmail.com') return 'Super Admin';
  const row = sqlite
    .prepare(
      `SELECT u.is_active, r.name as role_name
       FROM admin_users u
       JOIN admin_roles r ON u.role_id = r.id
       WHERE u.email = ? AND u.deleted_at IS NULL`,
    )
    .get(clean) as { is_active: number; role_name: AdminRole } | undefined;
  if (!row || row.is_active !== 1) return null;
  return row.role_name;
}

export function recordActivityLog(
  actorId: string | null,
  actorEmail: string,
  action: string,
  entityType: string,
  entityId: string | null,
  summary: string,
) {
  const ts = nowIso();
  sqlite
    .prepare(
      `INSERT INTO admin_activity_logs (id, actor_id, actor_email, action, entity_type, entity_id, summary, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'Recorded', ?, ?)`,
    )
    .run(`log-${crypto.randomUUID().slice(0, 10)}`, actorId, actorEmail, action, entityType, entityId, summary, ts, ts);
}

// --- Queries & Mutations ---

export function listEvents(includeHiddenAndDraft = false): CorporateEvent[] {
  const rows = sqlite
    .prepare(
      `SELECT * FROM events
       WHERE deleted_at IS NULL
       ${includeHiddenAndDraft ? '' : "AND is_hidden = 0 AND status != 'Draft'"}
       ORDER BY event_date DESC, created_at DESC`,
    )
    .all() as Array<Record<string, unknown>>;

  return rows.map((r) => {
    const id = String(r.id);
    const speakers = sqlite
      .prepare(`SELECT * FROM event_speakers WHERE event_id = ? AND deleted_at IS NULL ORDER BY created_at ASC`)
      .all(id)
      .map((s: Record<string, unknown>): EventSpeaker => ({
        id: String(s.id),
        eventId: String(s.event_id),
        nameEn: String(s.name_en),
        nameAr: String(s.name_ar),
        roleEn: String(s.role_en),
        roleAr: String(s.role_ar),
        organizationEn: String(s.organization_en || ''),
        organizationAr: String(s.organization_ar || ''),
        bioEn: String(s.bio_en || ''),
        bioAr: String(s.bio_ar || ''),
        topicEn: String(s.topic_en || ''),
        topicAr: String(s.topic_ar || ''),
        photoUrl: String(s.photo_url || ''),
      }));

    const sponsors = sqlite
      .prepare(`SELECT * FROM event_sponsors WHERE event_id = ? AND deleted_at IS NULL ORDER BY created_at ASC`)
      .all(id)
      .map((sp: Record<string, unknown>): EventSponsor => ({
        id: String(sp.id),
        eventId: String(sp.event_id),
        nameEn: String(sp.name_en),
        nameAr: String(sp.name_ar),
        tierEn: String(sp.tier_en || ''),
        tierAr: String(sp.tier_ar || ''),
        websiteUrl: String(sp.website_url || ''),
        logoUrl: String(sp.logo_url || ''),
      }));

    const pressCoverage = sqlite
      .prepare(`SELECT * FROM press_coverage WHERE event_id = ? AND deleted_at IS NULL ORDER BY published_date DESC`)
      .all(id)
      .map((p: Record<string, unknown>): PressCoverageItem => ({
        id: String(p.id),
        eventId: p.event_id ? String(p.event_id) : undefined,
        titleEn: String(p.title_en),
        titleAr: String(p.title_ar),
        outletEn: String(p.outlet_en),
        outletAr: String(p.outlet_ar),
        publishedDate: String(p.published_date),
        summaryEn: String(p.summary_en),
        summaryAr: String(p.summary_ar),
        articleUrl: String(p.article_url || ''),
        imageUrl: String(p.image_url || ''),
        isPublished: Number(p.is_published) === 1,
      }));

    return {
      id,
      slug: String(r.slug),
      section: (String(r.section || 'micro_land_conferences') as PortalSection),
      titleEn: String(r.title_en),
      titleAr: String(r.title_ar),
      descriptionEn: String(r.description_en),
      descriptionAr: String(r.description_ar),
      eventType: String(r.event_type),
      categorySlug: String(r.category_slug || 'conferences'),
      isConference: Number(r.is_conference) === 1,
      coverImage: String(r.cover_image || ''),
      videoUrl: String(r.video_url || ''),
      livestreamUrl: String(r.livestream_url || ''),
      eventDate: String(r.event_date),
      displayDateEn: String(r.display_date_en || ''),
      displayDateAr: String(r.display_date_ar || ''),
      startTime: String(r.start_time),
      endTime: String(r.end_time),
      locationEn: String(r.location_en),
      locationAr: String(r.location_ar),
      mapUrl: String(r.map_url || ''),
      organizerEn: String(r.organizer_en),
      organizerAr: String(r.organizer_ar),
      agenda: safeParseJson(r.agenda_json as string, []),
      papers: safeParseJson(r.papers_json as string, []),
      attachments: safeParseJson(r.attachments_json as string, []),
      gallery: safeParseJson(r.gallery_json as string, []),
      speakers,
      sponsors,
      pressCoverage,
      outcomesEn: String(r.outcomes_en || ''),
      outcomesAr: String(r.outcomes_ar || ''),
      recommendationsEn: String(r.recommendations_en || ''),
      recommendationsAr: String(r.recommendations_ar || ''),
      capacity: Number(r.capacity) || 100,
      registeredCount: Number(r.registered_count) || 0,
      status: String(r.status) as CorporateEvent['status'],
      scheduledAt: r.scheduled_at ? String(r.scheduled_at) : undefined,
      isHidden: Number(r.is_hidden) === 1,
      createdBy: r.created_by ? String(r.created_by) : undefined,
      updatedBy: r.updated_by ? String(r.updated_by) : undefined,
    };
  });
}

export function getEventById(id: string): CorporateEvent | null {
  return listEvents(true).find((e) => e.id === id) || null;
}

export function upsertEvent(payload: Partial<CorporateEvent> & { titleEn: string; titleAr: string }, actor: StaffSession): CorporateEvent {
  const ts = nowIso();
  const isNew = !payload.id;
  const id = payload.id || `ev-${crypto.randomUUID().slice(0, 8)}`;
  const slug = (payload.slug && payload.slug.trim()) || createSlug(payload.titleEn, 'event');
  const categorySlug = payload.categorySlug || 'conferences';
  const section: PortalSection = payload.section || 'micro_land_conferences';
  const cat = sqlite.prepare(`SELECT id FROM event_categories WHERE slug = ?`).get(categorySlug) as { id: string } | undefined;

  if (isNew) {
    sqlite
      .prepare(
        `INSERT INTO events (id, slug, section, title_en, title_ar, description_en, description_ar, event_type, category_id, category_slug, is_conference, cover_image, video_url, livestream_url, event_date, display_date_en, display_date_ar, start_time, end_time, location_en, location_ar, map_url, organizer_en, organizer_ar, agenda_json, papers_json, attachments_json, gallery_json, outcomes_en, outcomes_ar, recommendations_en, recommendations_ar, capacity, status, scheduled_at, is_hidden, created_by, updated_by, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        id,
        slug,
        section,
        payload.titleEn,
        payload.titleAr,
        payload.descriptionEn || '',
        payload.descriptionAr || '',
        payload.eventType || 'Conferences',
        cat?.id || null,
        categorySlug,
        payload.isConference || categorySlug === 'conferences' ? 1 : 0,
        payload.coverImage || '',
        payload.videoUrl || '',
        payload.livestreamUrl || '',
        payload.eventDate || ts.slice(0, 10),
        payload.displayDateEn || '',
        payload.displayDateAr || '',
        payload.startTime || '09:00',
        payload.endTime || '17:00',
        payload.locationEn || '',
        payload.locationAr || '',
        payload.mapUrl || '',
        payload.organizerEn || 'MicroLand',
        payload.organizerAr || 'مايكرولاند',
        JSON.stringify(payload.agenda || []),
        JSON.stringify(payload.papers || []),
        JSON.stringify(payload.attachments || []),
        JSON.stringify(payload.gallery || []),
        payload.outcomesEn || '',
        payload.outcomesAr || '',
        payload.recommendationsEn || '',
        payload.recommendationsAr || '',
        Number(payload.capacity) || 150,
        payload.status || 'Upcoming',
        payload.scheduledAt || null,
        payload.isHidden ? 1 : 0,
        actor.uid,
        actor.uid,
        ts,
        ts,
      );
  } else {
    sqlite
      .prepare(
        `UPDATE events SET
          slug = ?, section = ?, title_en = ?, title_ar = ?, description_en = ?, description_ar = ?,
          event_type = ?, category_id = ?, category_slug = ?, is_conference = ?, cover_image = ?,
          video_url = ?, livestream_url = ?, event_date = ?, display_date_en = ?, display_date_ar = ?,
          start_time = ?, end_time = ?, location_en = ?, location_ar = ?, map_url = ?,
          organizer_en = ?, organizer_ar = ?, agenda_json = ?, papers_json = ?, attachments_json = ?,
          gallery_json = ?, outcomes_en = ?, outcomes_ar = ?, recommendations_en = ?, recommendations_ar = ?,
          capacity = ?, status = ?, scheduled_at = ?, is_hidden = ?, updated_by = ?, updated_at = ?
         WHERE id = ? AND deleted_at IS NULL`,
      )
      .run(
        slug,
        section,
        payload.titleEn,
        payload.titleAr,
        payload.descriptionEn || '',
        payload.descriptionAr || '',
        payload.eventType || 'Conferences',
        cat?.id || null,
        categorySlug,
        payload.isConference || categorySlug === 'conferences' ? 1 : 0,
        payload.coverImage || '',
        payload.videoUrl || '',
        payload.livestreamUrl || '',
        payload.eventDate || ts.slice(0, 10),
        payload.displayDateEn || '',
        payload.displayDateAr || '',
        payload.startTime || '09:00',
        payload.endTime || '17:00',
        payload.locationEn || '',
        payload.locationAr || '',
        payload.mapUrl || '',
        payload.organizerEn || 'MicroLand',
        payload.organizerAr || 'مايكرولاند',
        JSON.stringify(payload.agenda || []),
        JSON.stringify(payload.papers || []),
        JSON.stringify(payload.attachments || []),
        JSON.stringify(payload.gallery || []),
        payload.outcomesEn || '',
        payload.outcomesAr || '',
        payload.recommendationsEn || '',
        payload.recommendationsAr || '',
        Number(payload.capacity) || 150,
        payload.status || 'Upcoming',
        payload.scheduledAt || null,
        payload.isHidden ? 1 : 0,
        actor.uid,
        ts,
        id,
      );
  }

  // Sync relational speakers & sponsors if provided in payload
  if (Array.isArray(payload.speakers)) {
    sqlite.prepare(`UPDATE event_speakers SET deleted_at = ? WHERE event_id = ? AND deleted_at IS NULL`).run(ts, id);
    for (const sp of payload.speakers) {
      if (!sp.nameEn && !sp.nameAr) continue;
      const spId = sp.id || `spk-${crypto.randomUUID().slice(0, 8)}`;
      sqlite
        .prepare(
          `INSERT OR REPLACE INTO event_speakers (id, event_id, name_en, name_ar, role_en, role_ar, organization_en, organization_ar, bio_en, bio_ar, topic_en, topic_ar, photo_url, status, created_by, updated_by, created_at, updated_at, deleted_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Active', ?, ?, ?, ?, NULL)`,
        )
        .run(
          spId,
          id,
          sp.nameEn || sp.nameAr,
          sp.nameAr || sp.nameEn,
          sp.roleEn || '',
          sp.roleAr || '',
          sp.organizationEn || '',
          sp.organizationAr || '',
          sp.bioEn || '',
          sp.bioAr || '',
          sp.topicEn || '',
          sp.topicAr || '',
          sp.photoUrl || '',
          actor.uid,
          actor.uid,
          ts,
          ts,
        );
    }
  }

  if (Array.isArray(payload.sponsors)) {
    sqlite.prepare(`UPDATE event_sponsors SET deleted_at = ? WHERE event_id = ? AND deleted_at IS NULL`).run(ts, id);
    for (const sr of payload.sponsors) {
      if (!sr.nameEn && !sr.nameAr) continue;
      const srId = sr.id || `spr-${crypto.randomUUID().slice(0, 8)}`;
      sqlite
        .prepare(
          `INSERT OR REPLACE INTO event_sponsors (id, event_id, name_en, name_ar, tier_en, tier_ar, website_url, logo_url, status, created_by, updated_by, created_at, updated_at, deleted_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Active', ?, ?, ?, ?, NULL)`,
        )
        .run(
          srId,
          id,
          sr.nameEn || sr.nameAr,
          sr.nameAr || sr.nameEn,
          sr.tierEn || '',
          sr.tierAr || '',
          sr.websiteUrl || '',
          sr.logoUrl || '',
          actor.uid,
          actor.uid,
          ts,
          ts,
        );
    }
  }

  recordActivityLog(actor.uid, actor.email, isNew ? 'CREATE_EVENT' : 'UPDATE_EVENT', 'events', id, `${payload.status || 'Upcoming'}: ${payload.titleEn}`);
  return getEventById(id)!;
}

export function softDeleteEvent(id: string, actor: StaffSession) {
  const ts = nowIso();
  sqlite.prepare(`UPDATE events SET deleted_at = ?, updated_by = ?, updated_at = ? WHERE id = ?`).run(ts, actor.uid, ts, id);
  recordActivityLog(actor.uid, actor.email, 'SOFT_DELETE_EVENT', 'events', id, `Soft deleted event ${id}`);
}

export function listNews(includeAll = false): NewsArticle[] {
  const rows = sqlite
    .prepare(
      `SELECT * FROM news
       WHERE deleted_at IS NULL
       ${includeAll ? '' : "AND is_hidden = 0 AND status = 'Published'"}
       ORDER BY published_at DESC, created_at DESC`,
    )
    .all() as Array<Record<string, unknown>>;

  return rows.map((r) => ({
    id: String(r.id),
    slug: String(r.slug),
    section: (String(r.section || 'micro_land_group') as PortalSection),
    titleEn: String(r.title_en),
    titleAr: String(r.title_ar),
    subtitleEn: String(r.subtitle_en || ''),
    subtitleAr: String(r.subtitle_ar || ''),
    contentEn: String(r.content_en),
    contentAr: String(r.content_ar),
    contentType: String(r.content_type) as NewsArticle['contentType'],
    categoryEn: String(r.category_en || 'Corporate'),
    categoryAr: String(r.category_ar || 'أخبار المجموعة'),
    coverImage: String(r.cover_image || ''),
    gallery: safeParseJson(r.gallery_json as string, []),
    videoUrl: String(r.video_url || ''),
    authorName: String(r.author_name || 'MicroLand Editorial'),
    tags: safeParseJson(r.tags_json as string, []),
    seoTitle: String(r.seo_title || ''),
    seoDescription: String(r.seo_description || ''),
    status: String(r.status) as NewsArticle['status'],
    publishedAt: String(r.published_at || ''),
    scheduledAt: r.scheduled_at ? String(r.scheduled_at) : undefined,
    isHidden: Number(r.is_hidden) === 1,
    createdBy: r.created_by ? String(r.created_by) : undefined,
    updatedBy: r.updated_by ? String(r.updated_by) : undefined,
  }));
}

export function getNewsById(id: string): NewsArticle | null {
  return listNews(true).find((n) => n.id === id) || null;
}

export function upsertNews(payload: Partial<NewsArticle> & { titleEn: string; titleAr: string }, actor: StaffSession): NewsArticle {
  const ts = nowIso();
  const isNew = !payload.id;
  const id = payload.id || `news-${crypto.randomUUID().slice(0, 8)}`;
  const slug = (payload.slug && payload.slug.trim()) || createSlug(payload.titleEn, 'news');
  const section: PortalSection = payload.section || 'micro_land_group';

  if (isNew) {
    sqlite
      .prepare(
        `INSERT INTO news (id, slug, section, title_en, title_ar, subtitle_en, subtitle_ar, content_en, content_ar, content_type, category_en, category_ar, cover_image, gallery_json, video_url, author_name, tags_json, seo_title, seo_description, status, published_at, scheduled_at, is_hidden, created_by, updated_by, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        id,
        slug,
        section,
        payload.titleEn,
        payload.titleAr,
        payload.subtitleEn || '',
        payload.subtitleAr || '',
        payload.contentEn || '',
        payload.contentAr || '',
        payload.contentType || 'Group News',
        payload.categoryEn || 'Corporate',
        payload.categoryAr || 'أخبار المجموعة',
        payload.coverImage || '',
        JSON.stringify(payload.gallery || []),
        payload.videoUrl || '',
        payload.authorName || actor.displayName || 'MicroLand Editorial',
        JSON.stringify(payload.tags || []),
        payload.seoTitle || '',
        payload.seoDescription || '',
        payload.status || 'Published',
        payload.publishedAt || ts.slice(0, 10),
        payload.scheduledAt || null,
        payload.isHidden ? 1 : 0,
        actor.uid,
        actor.uid,
        ts,
        ts,
      );
  } else {
    sqlite
      .prepare(
        `UPDATE news SET
          slug = ?, section = ?, title_en = ?, title_ar = ?, subtitle_en = ?, subtitle_ar = ?,
          content_en = ?, content_ar = ?, content_type = ?, category_en = ?, category_ar = ?,
          cover_image = ?, gallery_json = ?, video_url = ?, author_name = ?, tags_json = ?,
          seo_title = ?, seo_description = ?, status = ?, published_at = ?, scheduled_at = ?,
          is_hidden = ?, updated_by = ?, updated_at = ?
         WHERE id = ? AND deleted_at IS NULL`,
      )
      .run(
        slug,
        section,
        payload.titleEn,
        payload.titleAr,
        payload.subtitleEn || '',
        payload.subtitleAr || '',
        payload.contentEn || '',
        payload.contentAr || '',
        payload.contentType || 'Group News',
        payload.categoryEn || 'Corporate',
        payload.categoryAr || 'أخبار المجموعة',
        payload.coverImage || '',
        JSON.stringify(payload.gallery || []),
        payload.videoUrl || '',
        payload.authorName || 'MicroLand Editorial',
        JSON.stringify(payload.tags || []),
        payload.seoTitle || '',
        payload.seoDescription || '',
        payload.status || 'Published',
        payload.publishedAt || ts.slice(0, 10),
        payload.scheduledAt || null,
        payload.isHidden ? 1 : 0,
        actor.uid,
        ts,
        id,
      );
  }

  recordActivityLog(actor.uid, actor.email, isNew ? 'CREATE_NEWS' : 'UPDATE_NEWS', 'news', id, `${payload.status || 'Published'}: ${payload.titleEn}`);
  return listNews(true).find((n) => n.id === id)!;
}

export function softDeleteNews(id: string, actor: StaffSession) {
  const ts = nowIso();
  sqlite.prepare(`UPDATE news SET deleted_at = ?, updated_by = ?, updated_at = ? WHERE id = ?`).run(ts, actor.uid, ts, id);
  recordActivityLog(actor.uid, actor.email, 'SOFT_DELETE_NEWS', 'news', id, `Soft deleted news ${id}`);
}

export function listAllSpeakers(): EventSpeaker[] {
  return sqlite
    .prepare(`SELECT * FROM event_speakers WHERE deleted_at IS NULL ORDER BY created_at DESC`)
    .all()
    .map((s: Record<string, unknown>) => ({
      id: String(s.id),
      eventId: String(s.event_id),
      nameEn: String(s.name_en),
      nameAr: String(s.name_ar),
      roleEn: String(s.role_en),
      roleAr: String(s.role_ar),
      organizationEn: String(s.organization_en || ''),
      organizationAr: String(s.organization_ar || ''),
      bioEn: String(s.bio_en || ''),
      bioAr: String(s.bio_ar || ''),
      topicEn: String(s.topic_en || ''),
      topicAr: String(s.topic_ar || ''),
      photoUrl: String(s.photo_url || ''),
    }));
}

export function upsertSpeaker(payload: EventSpeaker & { eventId: string }, actor: StaffSession): EventSpeaker {
  const ts = nowIso();
  const id = payload.id || `spk-${crypto.randomUUID().slice(0, 8)}`;
  sqlite
    .prepare(
      `INSERT OR REPLACE INTO event_speakers (id, event_id, name_en, name_ar, role_en, role_ar, organization_en, organization_ar, bio_en, bio_ar, topic_en, topic_ar, photo_url, status, created_by, updated_by, created_at, updated_at, deleted_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Active', ?, ?, ?, ?, NULL)`,
    )
    .run(
      id,
      payload.eventId,
      payload.nameEn,
      payload.nameAr,
      payload.roleEn,
      payload.roleAr,
      payload.organizationEn || '',
      payload.organizationAr || '',
      payload.bioEn || '',
      payload.bioAr || '',
      payload.topicEn || '',
      payload.topicAr || '',
      payload.photoUrl || '',
      actor.uid,
      actor.uid,
      ts,
      ts,
    );
  recordActivityLog(actor.uid, actor.email, payload.id ? 'UPDATE_SPEAKER' : 'CREATE_SPEAKER', 'event_speakers', id, payload.nameEn);
  return { ...payload, id };
}

export function softDeleteSpeaker(id: string, actor: StaffSession) {
  const ts = nowIso();
  sqlite.prepare(`UPDATE event_speakers SET deleted_at = ?, updated_by = ?, updated_at = ? WHERE id = ?`).run(ts, actor.uid, ts, id);
  recordActivityLog(actor.uid, actor.email, 'DELETE_SPEAKER', 'event_speakers', id, `Removed speaker ${id}`);
}

export function listAllSponsors(): EventSponsor[] {
  return sqlite
    .prepare(`SELECT * FROM event_sponsors WHERE deleted_at IS NULL ORDER BY created_at DESC`)
    .all()
    .map((s: Record<string, unknown>) => ({
      id: String(s.id),
      eventId: String(s.event_id),
      nameEn: String(s.name_en),
      nameAr: String(s.name_ar),
      tierEn: String(s.tier_en || ''),
      tierAr: String(s.tier_ar || ''),
      websiteUrl: String(s.website_url || ''),
      logoUrl: String(s.logo_url || ''),
    }));
}

export function upsertSponsor(payload: EventSponsor & { eventId: string }, actor: StaffSession): EventSponsor {
  const ts = nowIso();
  const id = payload.id || `spr-${crypto.randomUUID().slice(0, 8)}`;
  sqlite
    .prepare(
      `INSERT OR REPLACE INTO event_sponsors (id, event_id, name_en, name_ar, tier_en, tier_ar, website_url, logo_url, status, created_by, updated_by, created_at, updated_at, deleted_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Active', ?, ?, ?, ?, NULL)`,
    )
    .run(
      id,
      payload.eventId,
      payload.nameEn,
      payload.nameAr,
      payload.tierEn || '',
      payload.tierAr || '',
      payload.websiteUrl || '',
      payload.logoUrl || '',
      actor.uid,
      actor.uid,
      ts,
      ts,
    );
  recordActivityLog(actor.uid, actor.email, payload.id ? 'UPDATE_SPONSOR' : 'CREATE_SPONSOR', 'event_sponsors', id, payload.nameEn);
  return { ...payload, id };
}

export function softDeleteSponsor(id: string, actor: StaffSession) {
  const ts = nowIso();
  sqlite.prepare(`UPDATE event_sponsors SET deleted_at = ?, updated_by = ?, updated_at = ? WHERE id = ?`).run(ts, actor.uid, ts, id);
  recordActivityLog(actor.uid, actor.email, 'DELETE_SPONSOR', 'event_sponsors', id, `Removed sponsor ${id}`);
}

export function listMediaAssets(): MediaAsset[] {
  return sqlite
    .prepare(`SELECT * FROM media_library WHERE deleted_at IS NULL ORDER BY created_at DESC`)
    .all()
    .map((m: Record<string, unknown>) => ({
      id: String(m.id),
      albumId: m.album_id ? String(m.album_id) : undefined,
      eventId: m.event_id ? String(m.event_id) : undefined,
      section: (String(m.section || 'micro_land_group') as PortalSection),
      titleEn: String(m.title_en),
      titleAr: String(m.title_ar),
      captionEn: String(m.caption_en || ''),
      captionAr: String(m.caption_ar || ''),
      mediaType: String(m.media_type) as MediaAsset['mediaType'],
      category: String(m.category),
      url: String(m.url),
      isPrimary: Number(m.is_primary) === 1,
    }));
}

export function getMediaAssetById(id: string): MediaAsset | null {
  return listMediaAssets().find((m) => m.id === id) || null;
}

export function upsertMediaAsset(payload: Partial<MediaAsset> & { titleEn: string; titleAr: string; url: string }, actor: StaffSession): MediaAsset {
  const ts = nowIso();
  const id = payload.id || `med-${crypto.randomUUID().slice(0, 8)}`;
  const section: PortalSection = payload.section || 'micro_land_group';
  sqlite
    .prepare(
      `INSERT OR REPLACE INTO media_library (id, album_id, event_id, section, title_en, title_ar, caption_en, caption_ar, media_type, category, url, is_primary, status, created_by, updated_by, created_at, updated_at, deleted_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Active', ?, ?, ?, ?, NULL)`,
    )
    .run(
      id,
      payload.albumId || null,
      payload.eventId || null,
      section,
      payload.titleEn,
      payload.titleAr,
      payload.captionEn || payload.titleEn,
      payload.captionAr || payload.titleAr,
      payload.mediaType || 'image',
      payload.category || 'Conferences',
      payload.url,
      payload.isPrimary ? 1 : 0,
      actor.uid,
      actor.uid,
      ts,
      ts,
    );
  recordActivityLog(actor.uid, actor.email, 'SAVE_MEDIA', 'media_library', id, payload.titleEn);
  return listMediaAssets().find((x) => x.id === id)!;
}

export function softDeleteMediaAsset(id: string, actor: StaffSession) {
  const ts = nowIso();
  sqlite.prepare(`UPDATE media_library SET deleted_at = ?, updated_by = ?, updated_at = ? WHERE id = ?`).run(ts, actor.uid, ts, id);
  recordActivityLog(actor.uid, actor.email, 'DELETE_MEDIA', 'media_library', id, `Deleted media ${id}`);
}

export function getLeadershipProfile(): LeadershipProfile {
  const row = sqlite
    .prepare(`SELECT profile_json FROM leadership_profiles WHERE deleted_at IS NULL LIMIT 1`)
    .get() as { profile_json: string } | undefined;
  return row ? safeParseJson(row.profile_json, INITIAL_LEADERSHIP_PROFILE) : INITIAL_LEADERSHIP_PROFILE;
}

export function saveLeadershipProfile(profile: LeadershipProfile, actor: StaffSession): LeadershipProfile {
  const ts = nowIso();
  sqlite
    .prepare(
      `INSERT OR REPLACE INTO leadership_profiles (id, slug, full_name_en, full_name_ar, overview_en, overview_ar, founded_year, headline_stat_en, headline_stat_ar, profile_json, photo_url, status, created_by, updated_by, created_at, updated_at, deleted_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Published', ?, ?, ?, ?, NULL)`,
    )
    .run(
      profile.id || INITIAL_LEADERSHIP_PROFILE.id,
      profile.slug || INITIAL_LEADERSHIP_PROFILE.slug,
      profile.fullNameEn,
      profile.fullNameAr,
      profile.overviewEn,
      profile.overviewAr,
      profile.foundedYear || '2018',
      profile.headlineStatEn || '',
      profile.headlineStatAr || '',
      JSON.stringify({ ...profile, updatedBy: actor.email, updatedAt: ts }),
      profile.photoUrl || '',
      actor.uid,
      actor.uid,
      ts,
      ts,
    );
  recordActivityLog(actor.uid, actor.email, 'UPDATE_LEADERSHIP', 'leadership_profiles', profile.id, profile.fullNameEn);
  return getLeadershipProfile();
}

export function listAchievements(includeDraft = false): AchievementRecord[] {
  return sqlite
    .prepare(
      `SELECT * FROM achievements WHERE deleted_at IS NULL ${includeDraft ? '' : "AND status = 'Published'"} ORDER BY year_label DESC`,
    )
    .all()
    .map((r: Record<string, unknown>) => ({
      id: String(r.id),
      section: (String(r.section || 'micro_land_group') as PortalSection),
      titleEn: String(r.title_en),
      titleAr: String(r.title_ar),
      yearLabel: String(r.year_label),
      categoryEn: String(r.category_en),
      categoryAr: String(r.category_ar),
      metricValue: String(r.metric_value || ''),
      descriptionEn: String(r.description_en),
      descriptionAr: String(r.description_ar),
      sourceNoteEn: String(r.source_note_en || ''),
      sourceNoteAr: String(r.source_note_ar || ''),
      status: String(r.status) as AchievementRecord['status'],
    }));
}

export function getAchievementById(id: string): AchievementRecord | null {
  return listAchievements(true).find((a) => a.id === id) || null;
}

export function upsertAchievement(payload: Partial<AchievementRecord> & { titleEn: string; titleAr: string }, actor: StaffSession): AchievementRecord {
  const ts = nowIso();
  const id = payload.id || `ach-${crypto.randomUUID().slice(0, 8)}`;
  const section: PortalSection = payload.section || 'micro_land_group';
  sqlite
    .prepare(
      `INSERT OR REPLACE INTO achievements (id, section, title_en, title_ar, year_label, category_en, category_ar, metric_value, description_en, description_ar, source_note_en, source_note_ar, status, created_by, updated_by, created_at, updated_at, deleted_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
    )
    .run(
      id,
      section,
      payload.titleEn,
      payload.titleAr,
      payload.yearLabel || '2026',
      payload.categoryEn || 'Achievement',
      payload.categoryAr || 'إنجاز',
      payload.metricValue || '',
      payload.descriptionEn || '',
      payload.descriptionAr || '',
      payload.sourceNoteEn || '',
      payload.sourceNoteAr || '',
      payload.status || 'Published',
      actor.uid,
      actor.uid,
      ts,
      ts,
    );
  recordActivityLog(actor.uid, actor.email, 'SAVE_ACHIEVEMENT', 'achievements', id, payload.titleEn);
  return listAchievements(true).find((a) => a.id === id)!;
}

export function softDeleteAchievement(id: string, actor: StaffSession) {
  const ts = nowIso();
  sqlite.prepare(`UPDATE achievements SET deleted_at = ?, updated_by = ?, updated_at = ? WHERE id = ?`).run(ts, actor.uid, ts, id);
  recordActivityLog(actor.uid, actor.email, 'DELETE_ACHIEVEMENT', 'achievements', id, `Deleted achievement ${id}`);
}

export function listTeamMembers(includeInactive = false): TeamMember[] {
  return sqlite
    .prepare(
      `SELECT * FROM team_members WHERE deleted_at IS NULL ${includeInactive ? '' : 'AND is_active = 1'} ORDER BY display_order ASC, created_at ASC`,
    )
    .all()
    .map((r: Record<string, unknown>) => ({
      id: String(r.id),
      nameEn: String(r.name_en),
      nameAr: String(r.name_ar),
      roleEn: String(r.role_en),
      roleAr: String(r.role_ar),
      departmentEn: String(r.department_en),
      departmentAr: String(r.department_ar),
      bioEn: String(r.bio_en || ''),
      bioAr: String(r.bio_ar || ''),
      photoUrl: String(r.photo_url || ''),
      displayOrder: Number(r.display_order) || 1,
      isActive: Number(r.is_active) === 1,
    }));
}

export function upsertTeamMember(payload: Partial<TeamMember> & { nameEn: string; nameAr: string }, actor: StaffSession): TeamMember {
  const ts = nowIso();
  const id = payload.id || `team-${crypto.randomUUID().slice(0, 8)}`;
  sqlite
    .prepare(
      `INSERT OR REPLACE INTO team_members (id, name_en, name_ar, role_en, role_ar, department_en, department_ar, bio_en, bio_ar, photo_url, display_order, is_active, status, created_by, updated_by, created_at, updated_at, deleted_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Active', ?, ?, ?, ?, NULL)`,
    )
    .run(
      id,
      payload.nameEn,
      payload.nameAr,
      payload.roleEn || '',
      payload.roleAr || '',
      payload.departmentEn || 'MicroLand',
      payload.departmentAr || 'مايكرولاند',
      payload.bioEn || '',
      payload.bioAr || '',
      payload.photoUrl || '',
      Number(payload.displayOrder) || 1,
      payload.isActive === false ? 0 : 1,
      actor.uid,
      actor.uid,
      ts,
      ts,
    );
  recordActivityLog(actor.uid, actor.email, 'SAVE_TEAM_MEMBER', 'team_members', id, payload.nameEn);
  return listTeamMembers(true).find((m) => m.id === id)!;
}

export function softDeleteTeamMember(id: string, actor: StaffSession) {
  const ts = nowIso();
  sqlite.prepare(`UPDATE team_members SET deleted_at = ?, updated_by = ?, updated_at = ? WHERE id = ?`).run(ts, actor.uid, ts, id);
  recordActivityLog(actor.uid, actor.email, 'DELETE_TEAM_MEMBER', 'team_members', id, `Removed team member ${id}`);
}

export function listPressCoverage(includeDraft = false): PressCoverageItem[] {
  return sqlite
    .prepare(
      `SELECT * FROM press_coverage WHERE deleted_at IS NULL ${includeDraft ? '' : 'AND is_published = 1'} ORDER BY published_date DESC`,
    )
    .all()
    .map((r: Record<string, unknown>) => ({
      id: String(r.id),
      eventId: r.event_id ? String(r.event_id) : undefined,
      section: (String(r.section || 'micro_land_group') as PortalSection),
      titleEn: String(r.title_en),
      titleAr: String(r.title_ar),
      outletEn: String(r.outlet_en),
      outletAr: String(r.outlet_ar),
      publishedDate: String(r.published_date),
      summaryEn: String(r.summary_en),
      summaryAr: String(r.summary_ar),
      articleUrl: String(r.article_url || ''),
      imageUrl: String(r.image_url || ''),
      isPublished: Number(r.is_published) === 1,
    }));
}

export function getPressCoverageById(id: string): PressCoverageItem | null {
  return listPressCoverage(true).find((p) => p.id === id) || null;
}

export function upsertPressCoverage(payload: Partial<PressCoverageItem> & { titleEn: string; titleAr: string }, actor: StaffSession): PressCoverageItem {
  const ts = nowIso();
  const id = payload.id || `press-${crypto.randomUUID().slice(0, 8)}`;
  const section: PortalSection = payload.section || 'micro_land_group';
  sqlite
    .prepare(
      `INSERT OR REPLACE INTO press_coverage (id, event_id, section, title_en, title_ar, outlet_en, outlet_ar, published_date, summary_en, summary_ar, article_url, image_url, status, is_published, created_by, updated_by, created_at, updated_at, deleted_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Published', ?, ?, ?, ?, ?, NULL)`,
    )
    .run(
      id,
      payload.eventId || null,
      section,
      payload.titleEn,
      payload.titleAr,
      payload.outletEn || 'Press',
      payload.outletAr || 'تغطية إعلامية',
      payload.publishedDate || ts.slice(0, 10),
      payload.summaryEn || '',
      payload.summaryAr || '',
      payload.articleUrl || '',
      payload.imageUrl || '',
      payload.isPublished === false ? 0 : 1,
      actor.uid,
      actor.uid,
      ts,
      ts,
    );
  recordActivityLog(actor.uid, actor.email, 'SAVE_PRESS_COVERAGE', 'press_coverage', id, payload.titleEn);
  return listPressCoverage(true).find((p) => p.id === id)!;
}

export function softDeletePressCoverage(id: string, actor: StaffSession) {
  const ts = nowIso();
  sqlite.prepare(`UPDATE press_coverage SET deleted_at = ?, updated_by = ?, updated_at = ? WHERE id = ?`).run(ts, actor.uid, ts, id);
  recordActivityLog(actor.uid, actor.email, 'DELETE_PRESS_COVERAGE', 'press_coverage', id, `Deleted press coverage ${id}`);
}

export function listAdminUsers(): AdminRoleRecord[] {
  return sqlite
    .prepare(
      `SELECT u.id, u.email, u.display_name, u.is_active, u.auth_source, u.last_login_at, u.created_at, u.updated_at, r.name as role_name
       FROM admin_users u
       JOIN admin_roles r ON u.role_id = r.id
       WHERE u.deleted_at IS NULL
       ORDER BY u.created_at DESC`,
    )
    .all()
    .map((r: Record<string, unknown>) => ({
      uid: String(r.id),
      email: String(r.email),
      displayName: String(r.display_name),
      role: String(r.role_name) as AdminRole,
      isActive: Number(r.is_active) === 1,
      authSource: (String(r.auth_source || 'local') as 'google' | 'local'),
      lastLoginAt: r.last_login_at ? String(r.last_login_at) : undefined,
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
    }));
}

export function createStaffAdminAccount(
  input: { email: string; displayName: string; password: string; role: AdminRole },
  actor: StaffSession,
): AdminRoleRecord {
  const cleanEmail = input.email.trim().toLowerCase();
  const existing = sqlite.prepare(`SELECT id FROM admin_users WHERE email = ? AND deleted_at IS NULL`).get(cleanEmail);
  if (existing) {
    throw new Error('EMAIL_EXISTS');
  }
  const roleRow = sqlite
    .prepare(`SELECT id FROM admin_roles WHERE name = ? AND deleted_at IS NULL`)
    .get(input.role) as { id: string } | undefined;
  if (!roleRow) {
    throw new Error('INVALID_ROLE');
  }
  const ts = nowIso();
  const id = `adm-${crypto.randomUUID().slice(0, 8)}`;
  const hash = bcrypt.hashSync(input.password, 12);
  sqlite
    .prepare(
      `INSERT INTO admin_users (id, email, password_hash, display_name, role_id, auth_source, is_active, status, created_by, updated_by, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 'local', 1, 'Active', ?, ?, ?, ?)`,
    )
    .run(id, cleanEmail, hash, input.displayName.trim(), roleRow.id, actor.uid, actor.uid, ts, ts);

  recordActivityLog(actor.uid, actor.email, 'CREATE_ADMIN_USER', 'admin_users', id, `Created ${input.role}: ${cleanEmail}`);
  return listAdminUsers().find((u) => u.uid === id)!;
}

export function updateStaffAdminAccount(
  uid: string,
  updates: { role?: AdminRole; isActive?: boolean; displayName?: string; newPassword?: string },
  actor: StaffSession,
): AdminRoleRecord | null {
  const ts = nowIso();
  const existing = sqlite.prepare(`SELECT id, email FROM admin_users WHERE id = ? AND deleted_at IS NULL`).get(uid) as
    | { id: string; email: string }
    | undefined;
  if (!existing) return null;

  if (updates.role) {
    const roleRow = sqlite.prepare(`SELECT id FROM admin_roles WHERE name = ?`).get(updates.role) as { id: string } | undefined;
    if (roleRow) {
      sqlite.prepare(`UPDATE admin_users SET role_id = ?, updated_by = ?, updated_at = ? WHERE id = ?`).run(roleRow.id, actor.uid, ts, uid);
    }
  }
  if (typeof updates.isActive === 'boolean') {
    sqlite
      .prepare(`UPDATE admin_users SET is_active = ?, status = ?, updated_by = ?, updated_at = ? WHERE id = ?`)
      .run(updates.isActive ? 1 : 0, updates.isActive ? 'Active' : 'Disabled', actor.uid, ts, uid);
  }
  if (updates.displayName) {
    sqlite.prepare(`UPDATE admin_users SET display_name = ?, updated_by = ?, updated_at = ? WHERE id = ?`).run(updates.displayName.trim(), actor.uid, ts, uid);
  }
  if (updates.newPassword) {
    const hash = bcrypt.hashSync(updates.newPassword, 12);
    sqlite.prepare(`UPDATE admin_users SET password_hash = ?, updated_by = ?, updated_at = ? WHERE id = ?`).run(hash, actor.uid, ts, uid);
  }

  recordActivityLog(actor.uid, actor.email, 'UPDATE_ADMIN_USER', 'admin_users', uid, `Updated permissions/status for ${existing.email}`);
  return listAdminUsers().find((u) => u.uid === uid) || null;
}

export function softDeleteStaffAdminAccount(uid: string, actor: StaffSession) {
  const ts = nowIso();
  sqlite.prepare(`UPDATE admin_users SET is_active = 0, status = 'Deleted', deleted_at = ?, updated_by = ?, updated_at = ? WHERE id = ?`).run(ts, actor.uid, ts, uid);
  recordActivityLog(actor.uid, actor.email, 'DELETE_ADMIN_USER', 'admin_users', uid, `Soft deleted admin user ${uid}`);
}

export function listActivityLogs(limitCount = 80): AuditLog[] {
  return sqlite
    .prepare(`SELECT * FROM admin_activity_logs ORDER BY created_at DESC LIMIT ?`)
    .all(limitCount)
    .map((r: Record<string, unknown>) => ({
      id: String(r.id),
      actorUid: String(r.actor_id || 'system'),
      actorEmail: String(r.actor_email),
      action: String(r.action),
      entityType: String(r.entity_type),
      entityId: r.entity_id ? String(r.entity_id) : undefined,
      summary: String(r.summary),
      createdAt: String(r.created_at),
    }));
}

export function getBlobValue<T>(key: string, fallback: T): T {
  const row = sqlite.prepare(`SELECT value_json FROM cms_blobs WHERE key = ?`).get(key) as { value_json: string } | undefined;
  return row ? safeParseJson(row.value_json, fallback) : fallback;
}

export function setBlobValue(key: string, value: unknown, actor: StaffSession) {
  const ts = nowIso();
  sqlite
    .prepare(`INSERT OR REPLACE INTO cms_blobs (key, value_json, updated_at) VALUES (?, ?, ?)`)
    .run(key, JSON.stringify(value), ts);
  recordActivityLog(actor.uid, actor.email, 'UPDATE_PORTAL_COLLECTION', key, key, `Updated ${key}`);
}

// --- Sudan Esports Track Persistence ---

export function getEsportsProfile(): EsportsProfile {
  const row = sqlite.prepare(`SELECT * FROM esports_profile WHERE id = 'sudan-esports-main'`).get() as
    | Record<string, unknown>
    | undefined;
  if (!row) return INITIAL_ESPORTS_PROFILE;
  return {
    id: String(row.id),
    federationNameEn: String(row.federation_name_en),
    federationNameAr: String(row.federation_name_ar),
    overviewEn: String(row.overview_en),
    overviewAr: String(row.overview_ar),
    visionEn: String(row.vision_en || ''),
    visionAr: String(row.vision_ar || ''),
    missionEn: String(row.mission_en || ''),
    missionAr: String(row.mission_ar || ''),
    presidentNameEn: String(row.president_name_en || ''),
    presidentNameAr: String(row.president_name_ar || ''),
    presidentTitleEn: String(row.president_title_en || ''),
    presidentTitleAr: String(row.president_title_ar || ''),
    presidentBioEn: String(row.president_bio_en || ''),
    presidentBioAr: String(row.president_bio_ar || ''),
    presidentPhoto: String(row.president_photo || ''),
    statusNoteEn: String(row.status_note_en || ''),
    statusNoteAr: String(row.status_note_ar || ''),
    updatedBy: row.updated_by ? String(row.updated_by) : undefined,
    updatedAt: row.updated_at ? String(row.updated_at) : undefined,
  };
}

export function saveEsportsProfile(payload: Partial<EsportsProfile>, actor: StaffSession): EsportsProfile {
  const current = getEsportsProfile();
  const ts = nowIso();
  const next: EsportsProfile = {
    ...current,
    ...payload,
    id: 'sudan-esports-main',
    updatedBy: actor.email,
    updatedAt: ts,
  };
  sqlite
    .prepare(
      `INSERT OR REPLACE INTO esports_profile (id, federation_name_en, federation_name_ar, overview_en, overview_ar, vision_en, vision_ar, mission_en, mission_ar, president_name_en, president_name_ar, president_title_en, president_title_ar, president_bio_en, president_bio_ar, president_photo, status_note_en, status_note_ar, updated_by, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      next.id,
      next.federationNameEn,
      next.federationNameAr,
      next.overviewEn,
      next.overviewAr,
      next.visionEn,
      next.visionAr,
      next.missionEn,
      next.missionAr,
      next.presidentNameEn || '',
      next.presidentNameAr || '',
      next.presidentTitleEn || '',
      next.presidentTitleAr || '',
      next.presidentBioEn || '',
      next.presidentBioAr || '',
      next.presidentPhoto || '',
      next.statusNoteEn || '',
      next.statusNoteAr || '',
      actor.email,
      ts,
    );
  recordActivityLog(actor.uid, actor.email, 'UPDATE_ESPORTS_PROFILE', 'esports_profile', next.id, 'Updated Sudan Esports Federation profile');
  return getEsportsProfile();
}

export function listEsportsEntities(includeUnpublished = false): EsportsEntityItem[] {
  return sqlite
    .prepare(
      `SELECT * FROM esports_entities WHERE deleted_at IS NULL ${includeUnpublished ? '' : 'AND is_published = 1'} ORDER BY display_order ASC, created_at DESC`,
    )
    .all()
    .map((r: Record<string, unknown>) => ({
      id: String(r.id),
      entityType: String(r.entity_type) as EsportsEntityItem['entityType'],
      titleEn: String(r.title_en),
      titleAr: String(r.title_ar),
      subtitleEn: String(r.subtitle_en || ''),
      subtitleAr: String(r.subtitle_ar || ''),
      period: String(r.period || ''),
      status: String(r.status || 'Active'),
      detailsEn: String(r.details_en || ''),
      detailsAr: String(r.details_ar || ''),
      imageUrl: String(r.image_url || ''),
      metadata: safeParseJson<Record<string, string>>(r.metadata_json as string, {}),
      displayOrder: Number(r.display_order) || 1,
      isPublished: Number(r.is_published) === 1,
      createdBy: r.created_by ? String(r.created_by) : undefined,
      updatedBy: r.updated_by ? String(r.updated_by) : undefined,
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
    }));
}

export function upsertEsportsEntity(
  payload: Partial<EsportsEntityItem> & { entityType: EsportsEntityItem['entityType']; titleEn: string; titleAr: string },
  actor: StaffSession,
): EsportsEntityItem {
  const ts = nowIso();
  const isNew = !payload.id;
  const id = payload.id || `esp-${crypto.randomUUID().slice(0, 8)}`;
  sqlite
    .prepare(
      `INSERT OR REPLACE INTO esports_entities (id, entity_type, title_en, title_ar, subtitle_en, subtitle_ar, period, status, details_en, details_ar, image_url, metadata_json, display_order, is_published, created_by, updated_by, created_at, updated_at, deleted_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, COALESCE((SELECT created_at FROM esports_entities WHERE id = ?), ?), ?, NULL)`,
    )
    .run(
      id,
      payload.entityType,
      payload.titleEn,
      payload.titleAr,
      payload.subtitleEn || '',
      payload.subtitleAr || '',
      payload.period || '',
      payload.status || 'Active',
      payload.detailsEn || '',
      payload.detailsAr || '',
      payload.imageUrl || '',
      JSON.stringify(payload.metadata || {}),
      Number(payload.displayOrder) || 1,
      payload.isPublished === false ? 0 : 1,
      actor.uid,
      actor.uid,
      id,
      ts,
      ts,
    );
  recordActivityLog(actor.uid, actor.email, isNew ? 'CREATE_ESPORTS_ENTITY' : 'UPDATE_ESPORTS_ENTITY', 'esports_entities', id, `${payload.entityType}: ${payload.titleEn}`);
  return listEsportsEntities(true).find((item) => item.id === id)!;
}

export function softDeleteEsportsEntity(id: string, actor: StaffSession) {
  const ts = nowIso();
  sqlite.prepare(`UPDATE esports_entities SET deleted_at = ?, updated_by = ?, updated_at = ? WHERE id = ?`).run(ts, actor.uid, ts, id);
  recordActivityLog(actor.uid, actor.email, 'DELETE_ESPORTS_ENTITY', 'esports_entities', id, `Deleted esports entity ${id}`);
}

// --- Event Registrations & Contact Messages (SQLite Canonical Persistence) ---

export function createPublicRegistration(payload: {
  eventId: string;
  eventTitle: string;
  section?: PortalSection;
  fullName: string;
  email: string;
  phone: string;
  organization?: string;
  notes?: string;
}): EventRegistration {
  const ts = nowIso();
  const id = `reg-${crypto.randomUUID().slice(0, 10)}`;
  const registrationCode = generateTrackingCode('MLN');
  const linkedEvent = getEventById(payload.eventId);
  const section: PortalSection = payload.section || linkedEvent?.section || 'micro_land_conferences';

  sqlite
    .prepare(
      `INSERT INTO event_registrations (id, event_id, event_title, section, registration_code, full_name, email, phone, organization, notes, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Confirmed', ?, ?)`,
    )
    .run(
      id,
      payload.eventId,
      payload.eventTitle,
      section,
      registrationCode,
      payload.fullName,
      payload.email,
      payload.phone,
      payload.organization || '',
      payload.notes || '',
      ts,
      ts,
    );

  if (linkedEvent) {
    sqlite
      .prepare(`UPDATE events SET registered_count = COALESCE(registered_count, 0) + 1, updated_at = ? WHERE id = ?`)
      .run(ts, payload.eventId);
  }

  recordActivityLog(null, payload.email, 'PUBLIC_EVENT_REGISTRATION', 'event_registrations', id, `${registrationCode}: ${payload.eventTitle}`);
  return {
    id,
    eventId: payload.eventId,
    eventTitle: payload.eventTitle,
    section,
    registrationCode,
    fullName: payload.fullName,
    email: payload.email,
    phone: payload.phone,
    organization: payload.organization || '',
    notes: payload.notes || '',
    status: 'Confirmed',
    createdAt: ts,
  };
}

export function listEventRegistrations(sectionFilter?: PortalSection[]): EventRegistration[] {
  const rows = sqlite
    .prepare(`SELECT * FROM event_registrations WHERE deleted_at IS NULL ORDER BY created_at DESC`)
    .all() as Array<Record<string, unknown>>;

  return rows
    .map((r) => ({
      id: String(r.id),
      eventId: String(r.event_id),
      eventTitle: String(r.event_title),
      section: (String(r.section || 'micro_land_conferences') as PortalSection),
      registrationCode: String(r.registration_code),
      fullName: String(r.full_name),
      email: String(r.email),
      phone: String(r.phone),
      organization: String(r.organization || ''),
      notes: String(r.notes || ''),
      status: String(r.status) as EventRegistration['status'],
      createdAt: String(r.created_at),
    }))
    .filter((reg) => !sectionFilter || sectionFilter.includes(reg.section || 'micro_land_conferences'));
}

export function updateRegistrationStatusServer(
  id: string,
  status: EventRegistration['status'],
  notes: string,
  actor: StaffSession,
): EventRegistration | null {
  const ts = nowIso();
  const existing = listEventRegistrations().find((r) => r.id === id);
  if (!existing) return null;
  sqlite
    .prepare(`UPDATE event_registrations SET status = ?, notes = ?, updated_at = ? WHERE id = ?`)
    .run(status, notes, ts, id);
  recordActivityLog(actor.uid, actor.email, 'UPDATE_REGISTRATION_STATUS', 'event_registrations', id, `${existing.registrationCode} -> ${status}`);
  return listEventRegistrations().find((r) => r.id === id) || null;
}

export function createPublicContactMessage(payload: {
  section?: PortalSection;
  fullName: string;
  email: string;
  phone?: string;
  organization?: string;
  messageType: ContactMessage['messageType'];
  subject: string;
  details: string;
}): ContactMessage {
  const ts = nowIso();
  const id = `msg-${crypto.randomUUID().slice(0, 10)}`;
  const trackingCode = generateTrackingCode('MSG');
  const section: PortalSection = payload.section || 'micro_land_group';

  sqlite
    .prepare(
      `INSERT INTO contact_messages (id, tracking_code, section, full_name, email, phone, organization, message_type, subject, details, status, admin_reply, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'New', '', ?, ?)`,
    )
    .run(
      id,
      trackingCode,
      section,
      payload.fullName,
      payload.email,
      payload.phone || '',
      payload.organization || '',
      payload.messageType,
      payload.subject,
      payload.details,
      ts,
      ts,
    );

  recordActivityLog(null, payload.email, 'PUBLIC_CONTACT_MESSAGE', 'contact_messages', id, `${trackingCode}: ${payload.subject}`);
  return {
    id,
    trackingCode,
    section,
    fullName: payload.fullName,
    email: payload.email,
    phone: payload.phone || '',
    organization: payload.organization || '',
    messageType: payload.messageType,
    subject: payload.subject,
    details: payload.details,
    status: 'New',
    adminReply: '',
    createdAt: ts,
    updatedAt: ts,
  };
}

export function listContactMessages(sectionFilter?: PortalSection[]): ContactMessage[] {
  const rows = sqlite
    .prepare(`SELECT * FROM contact_messages WHERE deleted_at IS NULL ORDER BY created_at DESC`)
    .all() as Array<Record<string, unknown>>;

  return rows
    .map((r) => ({
      id: String(r.id),
      trackingCode: String(r.tracking_code),
      section: (String(r.section || 'micro_land_group') as PortalSection),
      fullName: String(r.full_name),
      email: String(r.email),
      phone: String(r.phone || ''),
      organization: String(r.organization || ''),
      messageType: String(r.message_type) as ContactMessage['messageType'],
      subject: String(r.subject),
      details: String(r.details),
      status: String(r.status) as ContactMessage['status'],
      adminReply: String(r.admin_reply || ''),
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
    }))
    .filter((msg) => !sectionFilter || sectionFilter.includes(msg.section || 'micro_land_group'));
}

export function updateContactMessageStatusServer(
  id: string,
  status: ContactMessage['status'],
  adminReply: string,
  actor: StaffSession,
): ContactMessage | null {
  const ts = nowIso();
  const existing = listContactMessages().find((m) => m.id === id);
  if (!existing) return null;
  sqlite
    .prepare(`UPDATE contact_messages SET status = ?, admin_reply = ?, updated_at = ? WHERE id = ?`)
    .run(status, adminReply, ts, id);
  recordActivityLog(actor.uid, actor.email, 'UPDATE_MESSAGE_STATUS', 'contact_messages', id, `${existing.trackingCode} -> ${status}`);
  return listContactMessages().find((m) => m.id === id) || null;
}

// --- Audio Courses & Registrations (Admin-Only Read, Approved Registrant Access) ---

const AUDIO_REGISTRANT_SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const AUDIO_REGISTRANT_MAX_SESSIONS_DELETE_EXPIRED = true;

function listStoredAudioCourses(): AudioCourse[] {
  return getBlobValue<AudioCourse[]>('audio_courses', AUDIO_COURSES_CATALOG);
}

/** Full course content (episodes, transcripts, media) for approved registrants and admins only. */
export function listAudioCourses(): AudioCourse[] {
  return listStoredAudioCourses();
}

/** Public catalog metadata: hides episodes, transcripts and media URLs until approval + login. */
export function listPublicAudioCourseCatalog(): AudioCourse[] {
  return listStoredAudioCourses().map((course) => ({
    ...course,
    episodeCount: Array.isArray(course.episodes) ? course.episodes.length : 0,
    episodes: [],
    resources: undefined,
  }));
}

function audioCourseTitle(course: AudioCourse): string {
  return (course.titleAr || course.titleEn || course.id || '').trim();
}

function resolveAudioCourse(courseId?: string, courseInterest?: string): AudioCourse | null {
  const courses = listStoredAudioCourses();
  const id = (courseId || '').trim();
  if (id) {
    const byId = courses.find((c) => c.id === id);
    if (byId) return byId;
  }
  const interest = (courseInterest || '').trim();
  if (interest) {
    const byTitle = courses.find(
      (c) => c.titleAr === interest || c.titleEn === interest || c.id === interest || c.code === interest,
    );
    if (byTitle) return byTitle;
  }
  return null;
}

function mapAudioRegistrationRow(r: Record<string, unknown>): AudioCourseRegistration {
  const passwordSetAt = r.password_set_at ? String(r.password_set_at) : undefined;
  return {
    id: String(r.id),
    registrationCode: String(r.registration_code),
    fullName: String(r.full_name),
    email: String(r.email),
    phone: String(r.phone),
    organization: String(r.organization || ''),
    city: String(r.city || ''),
    courseId: String(r.course_id || ''),
    courseInterest: String(r.course_interest),
    notes: String(r.notes || ''),
    status: String(r.status || 'Active') as AudioRegistrationStatus,
    approvalStatus: String(r.approval_status || 'Pending') as AudioApprovalStatus,
    approvedAt: r.approved_at ? String(r.approved_at) : undefined,
    approvedBy: r.approved_by ? String(r.approved_by) : undefined,
    passwordSetAt,
    hasPassword:
      r.has_password !== undefined && r.has_password !== null
        ? Boolean(Number(r.has_password))
        : Boolean(passwordSetAt),
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  };
}

const AUDIO_REGISTRATION_SELECT = `
  SELECT r.*,
         EXISTS(SELECT 1 FROM audio_registrant_credentials c WHERE c.registration_id = r.id) AS has_password
  FROM audio_course_registrations r
`;

function findAudioRegistrationRow(id: string): Record<string, unknown> | undefined {
  return sqlite
    .prepare(`${AUDIO_REGISTRATION_SELECT} WHERE r.id = ? AND r.deleted_at IS NULL LIMIT 1`)
    .get(id) as Record<string, unknown> | undefined;
}

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

export function createAudioCourseRegistration(payload: {
  fullName: string;
  email: string;
  phone: string;
  organization?: string;
  city?: string;
  courseId?: string;
  courseInterest: string;
  notes?: string;
}): AudioCourseRegistration {
  const course = resolveAudioCourse(payload.courseId, payload.courseInterest);
  if (!course) throw new Error('AUDIO_COURSE_NOT_FOUND');

  const normalizedEmail = payload.email.trim().toLowerCase();
  const courseTitle = audioCourseTitle(course);
  const duplicate = sqlite
    .prepare(
      `SELECT id FROM audio_course_registrations
       WHERE deleted_at IS NULL
         AND lower(email) = lower(?)
         AND (course_id = ? OR course_interest = ?)
       LIMIT 1`,
    )
    .get(normalizedEmail, course.id, courseTitle) as { id: string } | undefined;
  if (duplicate) throw new Error('EMAIL_ALREADY_REGISTERED');

  const ts = nowIso();
  const id = `aud-${crypto.randomUUID().slice(0, 10)}`;
  const registrationCode = generateTrackingCode('AUD');

  sqlite
    .prepare(
      `INSERT INTO audio_course_registrations
       (id, registration_code, full_name, email, phone, organization, city, course_id, course_interest, notes, status, approval_status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Active', 'Pending', ?, ?)`,
    )
    .run(
      id,
      registrationCode,
      payload.fullName.trim(),
      normalizedEmail,
      payload.phone.trim(),
      payload.organization || '',
      payload.city || '',
      course.id,
      courseTitle,
      payload.notes || '',
      ts,
      ts,
    );

  recordActivityLog(null, normalizedEmail, 'AUDIO_COURSE_ENROLLMENT', 'audio_course_registrations', id, `${registrationCode}: ${courseTitle}`);
  const saved = findAudioRegistrationRow(id);
  if (!saved) throw new Error('AUDIO_REGISTRATION_FAILED');
  return mapAudioRegistrationRow(saved);
}

export function listAudioCourseRegistrations(): AudioCourseRegistration[] {
  const rows = sqlite
    .prepare(`${AUDIO_REGISTRATION_SELECT} WHERE r.deleted_at IS NULL ORDER BY r.created_at DESC`)
    .all() as Array<Record<string, unknown>>;
  return rows.map(mapAudioRegistrationRow);
}

export function updateAudioCourseRegistrationStatus(
  id: string,
  status: AudioRegistrationStatus,
  notes: string,
  actor: StaffSession,
): AudioCourseRegistration | null {
  const existing = listAudioCourseRegistrations().find((r) => r.id === id);
  if (!existing) return null;
  sqlite
    .prepare(`UPDATE audio_course_registrations SET status = ?, notes = ?, updated_at = ? WHERE id = ?`)
    .run(status, notes, nowIso(), id);
  recordActivityLog(actor.uid, actor.email, 'UPDATE_AUDIO_REG_STATUS', 'audio_course_registrations', id, `${existing.registrationCode} -> ${status}`);
  return listAudioCourseRegistrations().find((r) => r.id === id) || null;
}

export function reviewAudioCourseRegistration(
  id: string,
  action: AudioRegistrantReviewAction,
  options: { password?: string; courseId?: string; notes?: string },
  actor: StaffSession,
): { registration: AudioCourseRegistration; password?: string } | null {
  if (!['approve', 'reject', 'reset_password'].includes(action)) {
    throw new Error('INVALID_ACTION');
  }
  const row = findAudioRegistrationRow(id);
  if (!row) return null;
  const existing = mapAudioRegistrationRow(row);
  const ts = nowIso();
  const notesInput = typeof options.notes === 'string' ? options.notes : null;

  if (action === 'reject') {
    sqlite
      .prepare(
        `UPDATE audio_course_registrations
         SET approval_status = 'Rejected',
             approved_at = NULL,
             approved_by = ?,
             password_set_at = NULL,
             status = 'Archived',
             notes = COALESCE(?, notes),
             updated_at = ?
         WHERE id = ?`,
      )
      .run(actor.email, notesInput, ts, id);
    sqlite.prepare(`DELETE FROM audio_registrant_credentials WHERE registration_id = ?`).run(id);
    sqlite.prepare(`DELETE FROM audio_registrant_sessions WHERE registration_id = ?`).run(id);
    recordActivityLog(actor.uid, actor.email, 'AUDIO_REG_REJECT', 'audio_course_registrations', id, `Rejected audio registrant ${existing.registrationCode}`);
    const updated = findAudioRegistrationRow(id);
    if (!updated) return null;
    return { registration: mapAudioRegistrationRow(updated) };
  }

  let course: AudioCourse | null = null;
  const requestedCourseId = (options.courseId || '').trim();
  if (requestedCourseId) {
    course = resolveAudioCourse(requestedCourseId, undefined);
    if (!course) throw new Error('COURSE_NOT_FOUND');
  } else {
    course = resolveAudioCourse(existing.courseId, existing.courseInterest);
  }
  if (action === 'approve' && !course) throw new Error('COURSE_REQUIRED');
  if (action === 'reset_password' && existing.approvalStatus !== 'Approved') {
    throw new Error('NOT_APPROVED');
  }

  let password = (options.password || '').trim();
  if (!password) {
    password = `ML-${crypto.randomBytes(5).toString('hex').toUpperCase()}`;
  } else if (password.length < 6) {
    throw new Error('PASSWORD_TOO_SHORT');
  } else if (password.length > 128) {
    throw new Error('PASSWORD_TOO_LONG');
  }
  const passwordHash = bcrypt.hashSync(password, 10);

  sqlite
    .prepare(
      `INSERT INTO audio_registrant_credentials (registration_id, password_hash, updated_at)
       VALUES (?, ?, ?)
       ON CONFLICT(registration_id) DO UPDATE SET
         password_hash = excluded.password_hash,
         updated_at = excluded.updated_at`,
    )
    .run(id, passwordHash, ts);

  if (action === 'approve' && course) {
    sqlite
      .prepare(
        `UPDATE audio_course_registrations
         SET approval_status = 'Approved',
             approved_at = ?,
             approved_by = ?,
             password_set_at = ?,
             status = 'Reviewed',
             course_id = ?,
             course_interest = ?,
             notes = COALESCE(?, notes),
             updated_at = ?
         WHERE id = ?`,
      )
      .run(ts, actor.email, ts, course.id, audioCourseTitle(course), notesInput, ts, id);
    recordActivityLog(actor.uid, actor.email, 'AUDIO_REG_APPROVE', 'audio_course_registrations', id, `Approved audio registrant ${existing.registrationCode}`);
  } else {
    sqlite
      .prepare(
        `UPDATE audio_course_registrations
         SET password_set_at = ?,
             notes = COALESCE(?, notes),
             updated_at = ?
         WHERE id = ?`,
      )
      .run(ts, notesInput, ts, id);
    recordActivityLog(actor.uid, actor.email, 'AUDIO_REG_RESET_PASSWORD', 'audio_course_registrations', id, `Reset password for audio registrant ${existing.registrationCode}`);
  }

  sqlite.prepare(`DELETE FROM audio_registrant_sessions WHERE registration_id = ?`).run(id);
  const updated = findAudioRegistrationRow(id);
  if (!updated) return null;
  return { registration: mapAudioRegistrationRow(updated), password };
}

export function loginAudioRegistrant(identifier: string, password: string): AudioRegistrantLoginResponse {
  const ident = (identifier || '').trim();
  const pass = password || '';
  if (ident.length < 3 || pass.length === 0) return { ok: false, code: 'INVALID' };

  const row = sqlite
    .prepare(
      `${AUDIO_REGISTRATION_SELECT}
       WHERE r.deleted_at IS NULL
         AND (lower(r.email) = lower(?) OR upper(r.registration_code) = upper(?))
       ORDER BY CASE WHEN r.approval_status = 'Approved' THEN 0 ELSE 1 END, r.created_at DESC
       LIMIT 1`,
    )
    .get(ident, ident) as Record<string, unknown> | undefined;
  if (!row) return { ok: false, code: 'INVALID' };

  const approval = String(row.approval_status || 'Pending');
  if (approval !== 'Approved') {
    return { ok: false, code: approval === 'Rejected' ? 'REJECTED' : 'PENDING' };
  }

  const credential = sqlite
    .prepare(`SELECT password_hash FROM audio_registrant_credentials WHERE registration_id = ?`)
    .get(String(row.id)) as { password_hash: string } | undefined;
  if (!credential) return { ok: false, code: 'PENDING' };
  if (!bcrypt.compareSync(pass, credential.password_hash)) return { ok: false, code: 'INVALID' };

  const registration = mapAudioRegistrationRow(row);
  const course = resolveAudioCourse(registration.courseId, registration.courseInterest);
  if (!course) return { ok: false, code: 'NO_COURSE' };

  const ts = nowIso();
  if (!registration.courseId) {
    const title = audioCourseTitle(course);
    sqlite
      .prepare(`UPDATE audio_course_registrations SET course_id = ?, course_interest = ?, updated_at = ? WHERE id = ?`)
      .run(course.id, title, ts, registration.id);
    registration.courseId = course.id;
    registration.courseInterest = title;
  }

  if (AUDIO_REGISTRANT_MAX_SESSIONS_DELETE_EXPIRED) {
    sqlite.prepare(`DELETE FROM audio_registrant_sessions WHERE expires_at <= ?`).run(ts);
  }
  const token = crypto.randomBytes(32).toString('hex');
  const tokenHash = sha256Hex(token);
  const expiresAt = new Date(Date.now() + AUDIO_REGISTRANT_SESSION_TTL_MS).toISOString();
  sqlite
    .prepare(
      `INSERT INTO audio_registrant_sessions (token_hash, registration_id, expires_at, created_at)
       VALUES (?, ?, ?, ?)`,
    )
    .run(tokenHash, registration.id, expiresAt, ts);

  return { ok: true, token, expiresAt, registration, course };
}

export function getAudioRegistrantSession(token: string): AudioRegistrantSessionResponse {
  const rawToken = (token || '').trim();
  if (rawToken.length < 20) return { ok: false, code: 'UNAUTHORIZED' };
  const tokenHash = sha256Hex(rawToken);
  const row = sqlite
    .prepare(
      `${AUDIO_REGISTRATION_SELECT}
       JOIN audio_registrant_sessions s ON s.registration_id = r.id
       WHERE s.token_hash = ? AND s.expires_at > ? AND r.deleted_at IS NULL
       LIMIT 1`,
    )
    .get(tokenHash, nowIso()) as Record<string, unknown> | undefined;
  if (!row) return { ok: false, code: 'UNAUTHORIZED' };

  const approval = String(row.approval_status || 'Pending');
  const registration = mapAudioRegistrationRow(row);
  if (approval !== 'Approved' || !registration.hasPassword) {
    sqlite.prepare(`DELETE FROM audio_registrant_sessions WHERE registration_id = ?`).run(registration.id);
    return { ok: false, code: approval === 'Rejected' ? 'REJECTED' : 'PENDING' };
  }

  const course = resolveAudioCourse(registration.courseId, registration.courseInterest);
  if (!course) return { ok: false, code: 'NO_COURSE' };
  return { ok: true, registration, course };
}

export function logoutAudioRegistrant(token: string): void {
  const rawToken = (token || '').trim();
  if (rawToken.length < 20) return;
  sqlite.prepare(`DELETE FROM audio_registrant_sessions WHERE token_hash = ?`).run(sha256Hex(rawToken));
}

export function softDeleteAudioCourseRegistration(id: string, actor: StaffSession) {
  const ts = nowIso();
  sqlite.prepare(`DELETE FROM audio_registrant_credentials WHERE registration_id = ?`).run(id);
  sqlite.prepare(`DELETE FROM audio_registrant_sessions WHERE registration_id = ?`).run(id);
  sqlite
    .prepare(`UPDATE audio_course_registrations SET deleted_at = ?, updated_at = ? WHERE id = ?`)
    .run(ts, ts, id);
  recordActivityLog(actor.uid, actor.email, 'DELETE_AUDIO_REG', 'audio_course_registrations', id, `Archived audio registration ${id}`);
}

// --- Online Courses (Google Meet & Zoom) ---

function mapOnlineCourseRow(r: Record<string, unknown>, includeSecrets: boolean): OnlineCourse {
  const rawUrl = sanitizeMeetingUrl(String(r.meeting_url || ''));
  const rawPasscode = String(r.meeting_passcode || '');
  return {
    id: String(r.id),
    code: String(r.code || 'ONL-01'),
    platform: (String(r.platform) === 'Zoom' ? 'Zoom' : 'Google Meet') as OnlinePlatform,
    titleEn: String(r.title_en),
    titleAr: String(r.title_ar),
    categoryEn: String(r.category_en || ''),
    categoryAr: String(r.category_ar || ''),
    instructorEn: String(r.instructor_en),
    instructorAr: String(r.instructor_ar),
    entityEn: String(r.entity_en || ''),
    entityAr: String(r.entity_ar || ''),
    sessionDate: String(r.session_date),
    timeLabel: String(r.time_label),
    durationHours: Number(r.duration_hours || 2),
    summaryEn: String(r.summary_en),
    summaryAr: String(r.summary_ar),
    topicsEn: safeParseJson<string[]>(r.topics_en_json as string, []),
    topicsAr: safeParseJson<string[]>(r.topics_ar_json as string, []),
    meetingUrl: includeSecrets ? rawUrl : undefined,
    meetingPasscode: includeSecrets ? rawPasscode : undefined,
    hasMeetingLink: Boolean(rawUrl),
    status: String(r.status || 'Upcoming') as OnlineCourseStatus,
    isHidden: Boolean(r.is_hidden),
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  };
}

export function listOnlineCourses(includeHidden = false): OnlineCourse[] {
  const sql = includeHidden
    ? `SELECT * FROM online_courses WHERE deleted_at IS NULL ORDER BY session_date ASC, created_at DESC`
    : `SELECT * FROM online_courses WHERE deleted_at IS NULL AND is_hidden = 0 ORDER BY session_date ASC, created_at DESC`;
  const rows = sqlite.prepare(sql).all() as Array<Record<string, unknown>>;
  return rows.map((r) => mapOnlineCourseRow(r, true));
}

export function listPublicOnlineCourses(): OnlineCourse[] {
  const rows = sqlite
    .prepare(`SELECT * FROM online_courses WHERE deleted_at IS NULL AND is_hidden = 0 ORDER BY session_date ASC, created_at DESC`)
    .all() as Array<Record<string, unknown>>;
  return rows.map((r) => mapOnlineCourseRow(r, false));
}

export function upsertOnlineCourse(
  payload: Omit<OnlineCourse, 'id' | 'hasMeetingLink' | 'createdAt' | 'updatedAt'> & { id?: string },
  actor: StaffSession,
): OnlineCourse {
  const ts = nowIso();
  const id = payload.id && payload.id.trim() ? payload.id.trim() : `onl-${crypto.randomUUID().slice(0, 8)}`;
  const existing = sqlite
    .prepare(`SELECT id FROM online_courses WHERE id = ? AND deleted_at IS NULL`)
    .get(id) as { id: string } | undefined;

  const safeUrl = sanitizeMeetingUrl(payload.meetingUrl || '');

  if (existing) {
    sqlite
      .prepare(
        `UPDATE online_courses SET
         code = ?, platform = ?, title_en = ?, title_ar = ?, category_en = ?, category_ar = ?,
         instructor_en = ?, instructor_ar = ?, entity_en = ?, entity_ar = ?,
         session_date = ?, time_label = ?, duration_hours = ?,
         summary_en = ?, summary_ar = ?, topics_en_json = ?, topics_ar_json = ?,
         meeting_url = ?, meeting_passcode = ?, status = ?, is_hidden = ?,
         updated_by = ?, updated_at = ?
         WHERE id = ?`,
      )
      .run(
        payload.code || 'ONL-01',
        payload.platform,
        payload.titleEn,
        payload.titleAr,
        payload.categoryEn || '',
        payload.categoryAr || '',
        payload.instructorEn,
        payload.instructorAr,
        payload.entityEn || '',
        payload.entityAr || '',
        payload.sessionDate,
        payload.timeLabel,
        Number(payload.durationHours || 2),
        payload.summaryEn,
        payload.summaryAr,
        JSON.stringify(payload.topicsEn || []),
        JSON.stringify(payload.topicsAr || []),
        safeUrl,
        payload.meetingPasscode || '',
        payload.status || 'Upcoming',
        payload.isHidden ? 1 : 0,
        actor.uid,
        ts,
        id,
      );
    recordActivityLog(actor.uid, actor.email, 'UPDATE_ONLINE_COURSE', 'online_courses', id, `Updated ${payload.platform} course: ${payload.titleEn}`);
  } else {
    sqlite
      .prepare(
        `INSERT INTO online_courses
         (id, code, platform, title_en, title_ar, category_en, category_ar, instructor_en, instructor_ar, entity_en, entity_ar, session_date, time_label, duration_hours, summary_en, summary_ar, topics_en_json, topics_ar_json, meeting_url, meeting_passcode, status, is_hidden, created_by, updated_by, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        id,
        payload.code || 'ONL-01',
        payload.platform,
        payload.titleEn,
        payload.titleAr,
        payload.categoryEn || '',
        payload.categoryAr || '',
        payload.instructorEn,
        payload.instructorAr,
        payload.entityEn || '',
        payload.entityAr || '',
        payload.sessionDate,
        payload.timeLabel,
        Number(payload.durationHours || 2),
        payload.summaryEn,
        payload.summaryAr,
        JSON.stringify(payload.topicsEn || []),
        JSON.stringify(payload.topicsAr || []),
        safeUrl,
        payload.meetingPasscode || '',
        payload.status || 'Upcoming',
        payload.isHidden ? 1 : 0,
        actor.uid,
        actor.uid,
        ts,
        ts,
      );
    recordActivityLog(actor.uid, actor.email, 'CREATE_ONLINE_COURSE', 'online_courses', id, `Created ${payload.platform} course: ${payload.titleEn}`);
  }

  return listOnlineCourses(true).find((c) => c.id === id)!;
}

export function softDeleteOnlineCourse(id: string, actor: StaffSession) {
  const ts = nowIso();
  sqlite.prepare(`UPDATE online_courses SET deleted_at = ?, updated_by = ?, updated_at = ? WHERE id = ?`).run(ts, actor.uid, ts, id);
  recordActivityLog(actor.uid, actor.email, 'DELETE_ONLINE_COURSE', 'online_courses', id, `Archived online course ${id}`);
}

export function createOnlineCourseRegistration(payload: {
  courseId: string;
  courseTitle: string;
  platform: OnlinePlatform;
  fullName: string;
  email: string;
  phone: string;
  organization?: string;
  city?: string;
  notes?: string;
}): { registration: OnlineCourseRegistration; joinDetails: OnlineCourseJoinDetails } | null {
  const row = sqlite
    .prepare(`SELECT * FROM online_courses WHERE id = ? AND deleted_at IS NULL AND is_hidden = 0`)
    .get(payload.courseId) as Record<string, unknown> | undefined;

  if (!row) return null;

  const course = mapOnlineCourseRow(row, true);
  const ts = nowIso();
  const id = `onlreg-${crypto.randomUUID().slice(0, 10)}`;
  const registrationCode = generateTrackingCode('ONL');

  sqlite
    .prepare(
      `INSERT INTO online_course_registrations
       (id, registration_code, course_id, course_title, platform, full_name, email, phone, organization, city, notes, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Confirmed', ?, ?)`,
    )
    .run(
      id,
      registrationCode,
      course.id,
      course.titleAr || payload.courseTitle,
      course.platform,
      payload.fullName,
      payload.email,
      payload.phone,
      payload.organization || '',
      payload.city || '',
      payload.notes || '',
      ts,
      ts,
    );

  recordActivityLog(null, payload.email, 'ONLINE_COURSE_ENROLLMENT', 'online_course_registrations', id, `${registrationCode}: ${course.platform} - ${course.titleEn}`);

  return {
    registration: {
      id,
      registrationCode,
      courseId: course.id,
      courseTitle: course.titleAr || payload.courseTitle,
      platform: course.platform,
      fullName: payload.fullName,
      email: payload.email,
      phone: payload.phone,
      organization: payload.organization || '',
      city: payload.city || '',
      notes: payload.notes || '',
      status: 'Confirmed',
      createdAt: ts,
      updatedAt: ts,
    },
    joinDetails: {
      courseId: course.id,
      platform: course.platform,
      meetingUrl: sanitizeMeetingUrl(course.meetingUrl || ''),
      meetingPasscode: course.meetingPasscode || '',
      sessionDate: course.sessionDate,
      timeLabel: course.timeLabel,
    },
  };
}

export function listOnlineCourseRegistrations(): OnlineCourseRegistration[] {
  const rows = sqlite
    .prepare(`SELECT * FROM online_course_registrations WHERE deleted_at IS NULL ORDER BY created_at DESC`)
    .all() as Array<Record<string, unknown>>;

  return rows.map((r) => ({
    id: String(r.id),
    registrationCode: String(r.registration_code),
    courseId: String(r.course_id),
    courseTitle: String(r.course_title),
    platform: (String(r.platform) === 'Zoom' ? 'Zoom' : 'Google Meet') as OnlinePlatform,
    fullName: String(r.full_name),
    email: String(r.email),
    phone: String(r.phone),
    organization: String(r.organization || ''),
    city: String(r.city || ''),
    notes: String(r.notes || ''),
    status: String(r.status || 'Confirmed') as OnlineCourseRegistration['status'],
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  }));
}

export function updateOnlineCourseRegistrationStatus(
  id: string,
  status: OnlineCourseRegistration['status'],
  notes: string,
  actor: StaffSession,
): OnlineCourseRegistration | null {
  const ts = nowIso();
  const existing = listOnlineCourseRegistrations().find((r) => r.id === id);
  if (!existing) return null;
  sqlite
    .prepare(`UPDATE online_course_registrations SET status = ?, notes = ?, updated_at = ? WHERE id = ?`)
    .run(status, notes, ts, id);
  recordActivityLog(actor.uid, actor.email, 'UPDATE_ONLINE_REG_STATUS', 'online_course_registrations', id, `${existing.registrationCode} -> ${status}`);
  return listOnlineCourseRegistrations().find((r) => r.id === id) || null;
}

export function softDeleteOnlineCourseRegistration(id: string, actor: StaffSession) {
  const ts = nowIso();
  sqlite
    .prepare(`UPDATE online_course_registrations SET deleted_at = ?, updated_at = ? WHERE id = ?`)
    .run(ts, ts, id);
  recordActivityLog(actor.uid, actor.email, 'DELETE_ONLINE_REG', 'online_course_registrations', id, `Archived online registration ${id}`);
}

export function getPublicPortalSnapshot(): {
  settings: SiteSettings;
  domains: DomainItem[];
  news: NewsArticle[];
  events: CorporateEvent[];
  projects: CorporateProject[];
  media: MediaAsset[];
  partners: PartnerOrg[];
  leadershipProfile: LeadershipProfile;
  achievements: AchievementRecord[];
  teamMembers: TeamMember[];
  pressCoverage: PressCoverageItem[];
  esportsProfile: EsportsProfile;
  esportsEntities: EsportsEntityItem[];
  onlineCourses: OnlineCourse[];
  groupEntities: MicroLandGroupEntity[];
  audioCourses: AudioCourse[];
  categories: typeof EVENT_CATEGORIES;
} {
  return {
    settings: getBlobValue<SiteSettings>('site_settings', INITIAL_SITE_SETTINGS),
    domains: getBlobValue<DomainItem[]>('domains', INITIAL_DOMAINS),
    news: listNews(false),
    events: listEvents(false),
    projects: getBlobValue<CorporateProject[]>('projects', INITIAL_PROJECTS),
    media: listMediaAssets(),
    partners: getBlobValue<PartnerOrg[]>('partners', INITIAL_PARTNERS),
    leadershipProfile: getLeadershipProfile(),
    achievements: listAchievements(false),
    teamMembers: listTeamMembers(false),
    pressCoverage: listPressCoverage(false),
    esportsProfile: getEsportsProfile(),
    esportsEntities: listEsportsEntities(false),
    onlineCourses: listPublicOnlineCourses(),
    groupEntities: getBlobValue<MicroLandGroupEntity[]>('group_entities', MICROLAND_GROUP_ENTITIES),
    audioCourses: listPublicAudioCourseCatalog(),
    categories: EVENT_CATEGORIES,
  };
}

