import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import multer from 'multer';
import { createServer as createViteServer } from 'vite';
import { z } from 'zod';
import firebaseConfig from './firebase-applet-config.json' with { type: 'json' };
import {
  authenticateStaffCredentials,
  bootstrapFirstSuperAdmin,
  changeStaffPassword,
  createAudioCourseRegistration,
  createOnlineCourseRegistration,
  createPublicContactMessage,
  createPublicRegistration,
  createStaffAdminAccount,
  createStaffSessionToken,
  getAchievementById,
  getAudioRegistrantSession,
  getEsportsProfile,
  getEventById,
  getLeadershipProfile,
  getMediaAssetById,
  getNewsById,
  getPressCoverageById,
  getPublicPortalSnapshot,
  hasActiveSuperAdmin,
  listAchievements,
  listActivityLogs,
  listAdminUsers,
  listAllSpeakers,
  listAllSponsors,
  listAudioCourseRegistrations,
  listAudioCourses,
  loginAudioRegistrant,
  listContactMessages,
  listEsportsEntities,
  listEventRegistrations,
  listEvents,
  listMediaAssets,
  listNews,
  listOnlineCourseRegistrations,
  listOnlineCourses,
  listPressCoverage,
  listTeamMembers,
  logoutAudioRegistrant,
  recordActivityLog,
  resolveGoogleAdminRole,
  reviewAudioCourseRegistration,
  saveEsportsProfile,
  saveLeadershipProfile,
  setBlobValue,
  softDeleteAchievement,
  softDeleteAudioCourseRegistration,
  softDeleteEsportsEntity,
  softDeleteEvent,
  softDeleteMediaAsset,
  softDeleteNews,
  softDeleteOnlineCourse,
  softDeleteOnlineCourseRegistration,
  softDeletePressCoverage,
  softDeleteSpeaker,
  softDeleteSponsor,
  softDeleteStaffAdminAccount,
  softDeleteTeamMember,
  updateAudioCourseRegistrationStatus,
  updateContactMessageStatusServer,
  updateOnlineCourseRegistrationStatus,
  updateRegistrationStatusServer,
  updateStaffAdminAccount,
  upsertAchievement,
  upsertEsportsEntity,
  upsertEvent,
  upsertMediaAsset,
  upsertNews,
  upsertOnlineCourse,
  upsertPressCoverage,
  upsertSpeaker,
  upsertSponsor,
  upsertTeamMember,
  verifyStaffSessionToken,
  type StaffSession,
} from './server/adminDb.ts';
import {
  audioCourseRegistrationSchema,
  audioRegistrantLoginSchema,
  buildRegistrationsCsv,
  canAccessSection,
  canAccessTrack,
  canEditEventRecord,
  contactFormSchema,
  esportsEntitySchema,
  esportsProfileSchema,
  getDefaultTrackForRole,
  getRoleAllowedTracks,
  isSuperAdminRole,
  normalizeRole,
  neutralizeCsvCell,
  onlineCourseRegistrationSchema,
  onlineCourseSchema,
  registrationFormSchema,
  strongPasswordSchema,
} from './src/utils/nexusLogic.ts';
import type { AdminRole, PortalSection } from './src/types/nexus.ts';

dotenv.config();

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';
const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const ALLOWED_MIME_EXT: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'video/mp4': '.mp4',
  'video/webm': '.webm',
  'audio/mpeg': '.mp3',
  'audio/mp3': '.mp3',
  'audio/wav': '.wav',
  'audio/x-wav': '.wav',
  'audio/mp4': '.m4a',
  'audio/x-m4a': '.m4a',
  'audio/aac': '.aac',
  'audio/ogg': '.ogg',
  'application/pdf': '.pdf',
  'application/vnd.ms-powerpoint': '.ppt',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': '.pptx',
};

const uploadStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
  filename: (_req, file, cb) => {
    const ext = ALLOWED_MIME_EXT[file.mimetype] || '.bin';
    cb(null, `${crypto.randomUUID()}${ext}`);
  },
});

const upload = multer({
  storage: uploadStorage,
  limits: { fileSize: 100 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME_EXT[file.mimetype]) {
      cb(new Error('Unsupported file format. Allowed: JPEG, PNG, WEBP, MP4, WEBM, MP3, WAV, M4A, PDF, PPT, PPTX.'));
      return;
    }
    cb(null, true);
  },
});

async function resolveAuthenticatedStaff(req: express.Request): Promise<StaffSession | null> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token || token.length > 4096) return null;

  // 1. Check signed server staff token
  if (token.startsWith('mlx.')) {
    return verifyStaffSessionToken(token);
  }

  // 2. Otherwise verify Google Firebase ID token via Identity Toolkit
  try {
    const resp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseConfig.apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: token }),
        signal: AbortSignal.timeout(8000),
      },
    );
    if (!resp.ok) return null;
    const data = (await resp.json()) as {
      users?: Array<{ localId?: string; email?: string; displayName?: string; emailVerified?: boolean }>;
    };
    const user = data.users?.[0];
    if (!user?.localId || !user.email || !user.emailVerified) {
      return null;
    }
    const role = resolveGoogleAdminRole(user.email);
    if (!role) return null;
    return {
      uid: user.localId,
      email: user.email,
      displayName: user.displayName || user.email,
      role,
      authSource: 'google',
    };
  } catch {
    return null;
  }
}

function hasAnyRole(staff: StaffSession | null, allowed: AdminRole[]): boolean {
  if (!staff) return false;
  const normalized = normalizeRole(staff.role);
  return !!normalized && allowed.includes(normalized);
}

const SUPER_ROLES: AdminRole[] = ['Platform Super Admin', 'Super Admin'];
const GROUP_ROLES: AdminRole[] = ['Platform Super Admin', 'Super Admin', 'Micro Land Group Manager', 'Content Manager', 'Administrator'];
const ESPORTS_ROLES: AdminRole[] = ['Platform Super Admin', 'Super Admin', 'Sudan Esports Manager', 'Administrator'];
const EVENT_ROLES: AdminRole[] = [
  'Platform Super Admin',
  'Super Admin',
  'Sudan Esports Manager',
  'Conferences & Events Manager',
  'Content Manager',
  'Event Manager',
  'Administrator',
  'Events Manager',
];
const NEWS_ROLES: AdminRole[] = [
  'Platform Super Admin',
  'Super Admin',
  'Micro Land Group Manager',
  'Sudan Esports Manager',
  'Conferences & Events Manager',
  'Content Editor',
  'Content Manager',
  'Administrator',
  'Editor',
];
const MEDIA_ROLES: AdminRole[] = [
  'Platform Super Admin',
  'Super Admin',
  'Micro Land Group Manager',
  'Sudan Esports Manager',
  'Conferences & Events Manager',
  'Content Editor',
  'Content Manager',
  'Event Manager',
  'Administrator',
  'Editor',
  'Media Manager',
  'Events Manager',
];

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);

  app.use(
    helmet({
      contentSecurityPolicy: false,
      frameguard: false,
      crossOriginEmbedderPolicy: false,
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );

  app.use(express.json({ limit: '2mb' }));

  const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 300,
    standardHeaders: true,
    legacyHeaders: false,
  });

  const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 10,
    message: { error: 'Too many authentication attempts. Please wait 15 minutes before retrying.' },
    standardHeaders: true,
    legacyHeaders: false,
  });

  app.use('/api/', apiLimiter);

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'MicroLand Nexus',
      timestamp: new Date().toISOString(),
    });
  });

  // Public portal snapshot (SQLite relational content merged on client with Firestore)
  app.get('/api/public/portal', (_req, res) => {
    res.json(getPublicPortalSnapshot());
  });

  app.post('/api/public/registrations', (req, res) => {
    const parsed = registrationFormSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid registration data.' });
    }
    const created = createPublicRegistration(parsed.data);
    res.status(201).json({ registration: created });
  });

  app.post('/api/public/messages', (req, res) => {
    const parsed = contactFormSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid message payload.' });
    }
    const created = createPublicContactMessage(parsed.data);
    res.status(201).json({ message: created });
  });

  app.post('/api/public/audio-courses/register', (req, res) => {
    const parsed = audioCourseRegistrationSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid audio course registration.' });
    }
    try {
      const created = createAudioCourseRegistration(parsed.data);
      res.status(201).json({ registration: created });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to submit audio course registration.';
      if (message === 'AUDIO_COURSE_NOT_FOUND') {
        return res.status(404).json({ error: 'Selected audio course was not found.' });
      }
      if (message === 'EMAIL_ALREADY_REGISTERED') {
        return res.status(409).json({
          error: 'This email is already registered for this course. Please sign in or contact the supervisor.',
        });
      }
      res.status(500).json({ error: 'Unable to submit audio course registration.' });
    }
  });

  app.post('/api/public/audio-courses/login', loginLimiter, (req, res) => {
    const parsed = audioRegistrantLoginSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.json({ ok: false, code: 'INVALID' });
    }
    res.json(loginAudioRegistrant(parsed.data.identifier, parsed.data.password));
  });

  app.post('/api/public/audio-courses/session', (req, res) => {
    res.json(getAudioRegistrantSession(String(req.body?.token || '')));
  });

  app.post('/api/public/audio-courses/logout', (req, res) => {
    logoutAudioRegistrant(String(req.body?.token || ''));
    res.json({ ok: true });
  });

  app.post('/api/public/online-courses/register', (req, res) => {
    const parsed = onlineCourseRegistrationSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid online course registration.' });
    }
    const created = createOnlineCourseRegistration(parsed.data);
    if (!created) {
      return res.status(404).json({ error: 'Selected online course is no longer available.' });
    }
    res.status(201).json(created);
  });

  // --- Admin Auth & Bootstrap ---
  app.get('/api/admin/bootstrap-status', (_req, res) => {
    res.json({ bootstrapRequired: !hasActiveSuperAdmin() });
  });

  const bootstrapSchema = z.object({
    email: z.string().trim().email().max(160),
    displayName: z.string().trim().min(2).max(120),
    password: strongPasswordSchema,
  });

  app.post('/api/admin/bootstrap', loginLimiter, (req, res) => {
    const parsed = bootstrapSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid setup payload.' });
      return;
    }
    try {
      const staff = bootstrapFirstSuperAdmin(parsed.data);
      const token = createStaffSessionToken(staff);
      res.status(201).json({ token, user: staff });
    } catch (err) {
      if (err instanceof Error && err.message === 'BOOTSTRAP_LOCKED') {
        res.status(403).json({ error: 'Initial Super Admin already configured.' });
        return;
      }
      res.status(500).json({ error: 'Unable to initialize Super Admin.' });
    }
  });

  const loginSchema = z.object({
    email: z.string().trim().email().max(160),
    password: z.string().min(1).max(128),
  });

  app.post('/api/admin/login', loginLimiter, (req, res) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Valid email and password are required.' });
      return;
    }
    const staff = authenticateStaffCredentials(parsed.data.email, parsed.data.password);
    if (!staff) {
      res.status(401).json({ error: 'Invalid credentials or inactive admin account.' });
      return;
    }
    const token = createStaffSessionToken(staff);
    res.json({ token, user: staff });
  });

  app.get('/api/admin/me', async (req, res) => {
    const staff = await resolveAuthenticatedStaff(req);
    if (!staff) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    res.json({ user: staff });
  });

  const changePasswordSchema = z.object({
    currentPassword: z.string().min(1).max(128),
    newPassword: strongPasswordSchema,
  });

  app.post('/api/admin/change-password', async (req, res) => {
    const staff = await resolveAuthenticatedStaff(req);
    if (!staff || staff.authSource !== 'local') {
      res.status(401).json({ error: 'Local staff authentication required.' });
      return;
    }
    const parsed = changePasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid password payload.' });
      return;
    }
    const ok = changeStaffPassword(staff.uid, parsed.data.currentPassword, parsed.data.newPassword);
    if (!ok) {
      res.status(403).json({ error: 'Current password is incorrect.' });
      return;
    }
    res.json({ ok: true });
  });

  // --- Super Admin User Governance & Activity Logs ---
  app.get('/api/admin/users', async (req, res) => {
    const staff = await resolveAuthenticatedStaff(req);
    if (!staff) return res.status(401).json({ error: 'Unauthorized' });
    if (!hasAnyRole(staff, SUPER_ROLES)) return res.status(403).json({ error: 'Super Admin role required.' });
    res.json({ users: listAdminUsers() });
  });

  const ADMIN_ROLE_ENUM = z.enum([
    'Platform Super Admin',
    'Micro Land Group Manager',
    'Sudan Esports Manager',
    'Conferences & Events Manager',
    'Content Editor',
    'Super Admin',
    'Content Manager',
    'Event Manager',
  ]);

  const createStaffSchema = z.object({
    email: z.string().trim().email().max(160),
    displayName: z.string().trim().min(2).max(120),
    password: strongPasswordSchema,
    role: ADMIN_ROLE_ENUM,
  });

  app.post('/api/admin/users', async (req, res) => {
    const staff = await resolveAuthenticatedStaff(req);
    if (!staff) return res.status(401).json({ error: 'Unauthorized' });
    if (!hasAnyRole(staff, SUPER_ROLES)) return res.status(403).json({ error: 'Platform Super Admin role required.' });
    const parsed = createStaffSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid admin user payload.' });
    }
    try {
      const created = createStaffAdminAccount(parsed.data, staff);
      res.status(201).json({ user: created });
    } catch (err) {
      if (err instanceof Error && err.message === 'EMAIL_EXISTS') {
        return res.status(409).json({ error: 'An admin account with this email already exists.' });
      }
      res.status(400).json({ error: 'Unable to create admin user.' });
    }
  });

  const updateStaffSchema = z.object({
    role: ADMIN_ROLE_ENUM.optional(),
    isActive: z.boolean().optional(),
    displayName: z.string().trim().min(2).max(120).optional(),
    newPassword: strongPasswordSchema.optional(),
  });

  app.patch('/api/admin/users/:uid', async (req, res) => {
    const staff = await resolveAuthenticatedStaff(req);
    if (!staff) return res.status(401).json({ error: 'Unauthorized' });
    if (!hasAnyRole(staff, SUPER_ROLES)) return res.status(403).json({ error: 'Platform Super Admin role required.' });
    const parsed = updateStaffSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid update payload.' });
    if (req.params.uid === staff.uid && parsed.data.isActive === false) {
      return res.status(400).json({ error: 'You cannot deactivate your own active Super Admin session.' });
    }
    const updated = updateStaffAdminAccount(req.params.uid, parsed.data, staff);
    if (!updated) return res.status(404).json({ error: 'Admin user not found.' });
    res.json({ user: updated });
  });

  app.delete('/api/admin/users/:uid', async (req, res) => {
    const staff = await resolveAuthenticatedStaff(req);
    if (!staff) return res.status(401).json({ error: 'Unauthorized' });
    if (!hasAnyRole(staff, SUPER_ROLES)) return res.status(403).json({ error: 'Platform Super Admin role required.' });
    if (req.params.uid === staff.uid) return res.status(400).json({ error: 'Cannot delete own active account.' });
    softDeleteStaffAdminAccount(req.params.uid, staff);
    res.json({ ok: true });
  });

  app.get('/api/admin/activity-logs', async (req, res) => {
    const staff = await resolveAuthenticatedStaff(req);
    if (!staff) return res.status(401).json({ error: 'Unauthorized' });
    if (!hasAnyRole(staff, SUPER_ROLES)) return res.status(403).json({ error: 'Platform Super Admin role required.' });
    res.json({ logs: listActivityLogs(120) });
  });

  // --- Full Admin Workspace Snapshot (track-scoped by actor role) ---
  app.get('/api/cms/workspace', async (req, res) => {
    const staff = await resolveAuthenticatedStaff(req);
    if (!staff) return res.status(401).json({ error: 'Unauthorized' });
    const isSuper = isSuperAdminRole(staff.role);
    const allowedTracks = getRoleAllowedTracks(staff.role);
    const canReadRegs = canAccessSection(staff.role, 'registrations') || canAccessSection(staff.role, 'events');
    const canReadMsgs = canAccessSection(staff.role, 'messages');
    const snap = getPublicPortalSnapshot();
    res.json({
      ...snap,
      audioCourses: canAccessSection(staff.role, 'audio_courses') ? listAudioCourses() : [],
      events: listEvents(true),
      news: listNews(true),
      media: listMediaAssets(),
      speakers: listAllSpeakers(),
      sponsors: listAllSponsors(),
      achievements: listAchievements(true),
      teamMembers: listTeamMembers(true),
      pressCoverage: listPressCoverage(true),
      esportsProfile: getEsportsProfile(),
      esportsEntities: listEsportsEntities(true),
      onlineCourses: canAccessSection(staff.role, 'online_courses') ? listOnlineCourses(true) : snap.onlineCourses,
      registrations: canReadRegs ? listEventRegistrations(isSuper ? undefined : allowedTracks) : [],
      messages: canReadMsgs ? listContactMessages(isSuper ? undefined : allowedTracks) : [],
      audioCourseRegistrations: canAccessSection(staff.role, 'audio_registrations') ? listAudioCourseRegistrations() : [],
      onlineCourseRegistrations: canAccessSection(staff.role, 'online_courses') ? listOnlineCourseRegistrations() : [],
      admins: isSuper ? listAdminUsers() : [],
      activityLogs: isSuper ? listActivityLogs(80) : [],
    });
  });

  // --- CMS Events (with RBAC Track Isolation & Ownership Protection) ---
  app.post('/api/cms/events', async (req, res) => {
    const staff = await resolveAuthenticatedStaff(req);
    if (!staff) return res.status(401).json({ error: 'Unauthorized' });
    if (!hasAnyRole(staff, EVENT_ROLES)) return res.status(403).json({ error: 'Event permissions required.' });
    const body = req.body as Record<string, unknown>;
    if (!body?.titleEn || !body?.titleAr) {
      return res.status(400).json({ error: 'Bilingual titleEn and titleAr are required.' });
    }
    const targetSection = (body.section as PortalSection | undefined) || getDefaultTrackForRole(staff.role);
    if (!canAccessTrack(staff.role, targetSection)) {
      return res.status(403).json({ error: `Role ${staff.role} cannot create or edit events in track ${targetSection}.` });
    }
    if (body.id) {
      const existing = getEventById(String(body.id));
      if (existing && !canEditEventRecord(staff.role, staff.uid, existing)) {
        return res.status(403).json({ error: 'Insufficient track or ownership permissions to modify this event.' });
      }
    }
    const saved = upsertEvent({ ...(body as any), section: targetSection }, staff);
    res.status(body.id ? 200 : 201).json({ event: saved });
  });

  app.delete('/api/cms/events/:id', async (req, res) => {
    const staff = await resolveAuthenticatedStaff(req);
    if (!staff) return res.status(401).json({ error: 'Unauthorized' });
    if (!hasAnyRole(staff, EVENT_ROLES)) return res.status(403).json({ error: 'Event permissions required.' });
    const existing = getEventById(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Event not found.' });
    if (!canEditEventRecord(staff.role, staff.uid, existing)) {
      return res.status(403).json({ error: 'Insufficient track or ownership permissions to delete this event.' });
    }
    softDeleteEvent(req.params.id, staff);
    res.json({ ok: true });
  });

  // --- CMS News (Track-Enforced) ---
  app.post('/api/cms/news', async (req, res) => {
    const staff = await resolveAuthenticatedStaff(req);
    if (!staff) return res.status(401).json({ error: 'Unauthorized' });
    if (!hasAnyRole(staff, NEWS_ROLES)) return res.status(403).json({ error: 'Editorial permissions required.' });
    const body = req.body as Record<string, unknown>;
    if (!body?.titleEn || !body?.titleAr) {
      return res.status(400).json({ error: 'Bilingual titleEn and titleAr are required.' });
    }
    const targetSection = (body.section as PortalSection | undefined) || getDefaultTrackForRole(staff.role);
    if (!canAccessTrack(staff.role, targetSection)) {
      return res.status(403).json({ error: `Role ${staff.role} cannot publish news in track ${targetSection}.` });
    }
    if (body.id) {
      const existing = getNewsById(String(body.id));
      if (existing && !canAccessTrack(staff.role, existing.section || 'micro_land_group')) {
        return res.status(403).json({ error: 'Cross-track news modification forbidden.' });
      }
    }
    const saved = upsertNews({ ...(body as any), section: targetSection }, staff);
    res.status(body.id ? 200 : 201).json({ article: saved });
  });

  app.delete('/api/cms/news/:id', async (req, res) => {
    const staff = await resolveAuthenticatedStaff(req);
    if (!staff) return res.status(401).json({ error: 'Unauthorized' });
    if (!hasAnyRole(staff, NEWS_ROLES)) return res.status(403).json({ error: 'Editorial permissions required.' });
    const existing = getNewsById(req.params.id);
    if (existing && !canAccessTrack(staff.role, existing.section || 'micro_land_group')) {
      return res.status(403).json({ error: 'Cross-track news deletion forbidden.' });
    }
    softDeleteNews(req.params.id, staff);
    res.json({ ok: true });
  });

  // --- CMS Speakers & Sponsors (Track-Enforced via Parent Event) ---
  app.post('/api/cms/speakers', async (req, res) => {
    const staff = await resolveAuthenticatedStaff(req);
    if (!staff) return res.status(401).json({ error: 'Unauthorized' });
    if (!hasAnyRole(staff, EVENT_ROLES)) return res.status(403).json({ error: 'Event permissions required.' });
    const ev = req.body?.eventId ? getEventById(String(req.body.eventId)) : null;
    if (ev && !canAccessTrack(staff.role, ev.section || 'micro_land_conferences')) {
      return res.status(403).json({ error: 'Cross-track speaker modification forbidden.' });
    }
    const saved = upsertSpeaker(req.body, staff);
    res.status(201).json({ speaker: saved });
  });

  app.delete('/api/cms/speakers/:id', async (req, res) => {
    const staff = await resolveAuthenticatedStaff(req);
    if (!staff) return res.status(401).json({ error: 'Unauthorized' });
    if (!hasAnyRole(staff, EVENT_ROLES)) return res.status(403).json({ error: 'Event permissions required.' });
    softDeleteSpeaker(req.params.id, staff);
    res.json({ ok: true });
  });

  app.post('/api/cms/sponsors', async (req, res) => {
    const staff = await resolveAuthenticatedStaff(req);
    if (!staff) return res.status(401).json({ error: 'Unauthorized' });
    if (!hasAnyRole(staff, EVENT_ROLES)) return res.status(403).json({ error: 'Event permissions required.' });
    const ev = req.body?.eventId ? getEventById(String(req.body.eventId)) : null;
    if (ev && !canAccessTrack(staff.role, ev.section || 'micro_land_conferences')) {
      return res.status(403).json({ error: 'Cross-track sponsor modification forbidden.' });
    }
    const saved = upsertSponsor(req.body, staff);
    res.status(201).json({ sponsor: saved });
  });

  app.delete('/api/cms/sponsors/:id', async (req, res) => {
    const staff = await resolveAuthenticatedStaff(req);
    if (!staff) return res.status(401).json({ error: 'Unauthorized' });
    if (!hasAnyRole(staff, EVENT_ROLES)) return res.status(403).json({ error: 'Event permissions required.' });
    softDeleteSponsor(req.params.id, staff);
    res.json({ ok: true });
  });

  // --- CMS Media (Track-Enforced) ---
  app.post('/api/cms/media', async (req, res) => {
    const staff = await resolveAuthenticatedStaff(req);
    if (!staff) return res.status(401).json({ error: 'Unauthorized' });
    if (!hasAnyRole(staff, MEDIA_ROLES)) return res.status(403).json({ error: 'Media permissions required.' });
    const body = req.body as Record<string, unknown>;
    const targetSection = (body.section as PortalSection | undefined) || getDefaultTrackForRole(staff.role);
    if (!canAccessTrack(staff.role, targetSection)) {
      return res.status(403).json({ error: 'Cross-track media upload forbidden.' });
    }
    const saved = upsertMediaAsset({ ...(body as any), section: targetSection }, staff);
    res.status(201).json({ asset: saved });
  });

  app.delete('/api/cms/media/:id', async (req, res) => {
    const staff = await resolveAuthenticatedStaff(req);
    if (!staff) return res.status(401).json({ error: 'Unauthorized' });
    if (!hasAnyRole(staff, MEDIA_ROLES)) return res.status(403).json({ error: 'Media permissions required.' });
    const existing = getMediaAssetById(req.params.id);
    if (existing && !canAccessTrack(staff.role, existing.section || 'micro_land_group')) {
      return res.status(403).json({ error: 'Cross-track media deletion forbidden.' });
    }
    softDeleteMediaAsset(req.params.id, staff);
    res.json({ ok: true });
  });

  // --- CMS Sudan Esports Track ---
  app.put('/api/cms/esports/profile', async (req, res) => {
    const staff = await resolveAuthenticatedStaff(req);
    if (!staff) return res.status(401).json({ error: 'Unauthorized' });
    if (!hasAnyRole(staff, ESPORTS_ROLES)) {
      return res.status(403).json({ error: 'Sudan Esports Manager or Platform Super Admin role required.' });
    }
    const parsed = esportsProfileSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid Sudan Esports profile payload.' });
    }
    res.json({ profile: saveEsportsProfile(parsed.data, staff) });
  });

  app.post('/api/cms/esports/entities', async (req, res) => {
    const staff = await resolveAuthenticatedStaff(req);
    if (!staff) return res.status(401).json({ error: 'Unauthorized' });
    if (!hasAnyRole(staff, ESPORTS_ROLES)) {
      return res.status(403).json({ error: 'Sudan Esports Manager or Platform Super Admin role required.' });
    }
    const parsed = esportsEntitySchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid Sudan Esports item payload.' });
    }
    const saved = upsertEsportsEntity(parsed.data, staff);
    res.status(parsed.data.id ? 200 : 201).json({ entity: saved });
  });

  app.delete('/api/cms/esports/entities/:id', async (req, res) => {
    const staff = await resolveAuthenticatedStaff(req);
    if (!staff) return res.status(401).json({ error: 'Unauthorized' });
    if (!hasAnyRole(staff, ESPORTS_ROLES)) {
      return res.status(403).json({ error: 'Sudan Esports Manager or Platform Super Admin role required.' });
    }
    softDeleteEsportsEntity(req.params.id, staff);
    res.json({ ok: true });
  });

  // --- CMS Event Registrations & Contact Messages ---
  app.patch('/api/cms/registrations/:id', async (req, res) => {
    const staff = await resolveAuthenticatedStaff(req);
    if (!staff) return res.status(401).json({ error: 'Unauthorized' });
    if (!hasAnyRole(staff, EVENT_ROLES)) return res.status(403).json({ error: 'Event permissions required.' });
    const existing = listEventRegistrations().find((r) => r.id === req.params.id);
    if (!existing) return res.status(404).json({ error: 'Registration not found.' });
    if (!canAccessTrack(staff.role, existing.section || 'micro_land_conferences')) {
      return res.status(403).json({ error: 'Cross-track registration update forbidden.' });
    }
    const status = (req.body?.status || 'Confirmed') as 'Confirmed' | 'Pending' | 'Cancelled';
    const notes = String(req.body?.notes || '');
    const updated = updateRegistrationStatusServer(req.params.id, status, notes, staff);
    res.json({ registration: updated });
  });

  app.patch('/api/cms/messages/:id', async (req, res) => {
    const staff = await resolveAuthenticatedStaff(req);
    if (!staff) return res.status(401).json({ error: 'Unauthorized' });
    if (!canAccessSection(staff.role, 'messages')) return res.status(403).json({ error: 'Message management permissions required.' });
    const status = (req.body?.status || 'Replied') as 'New' | 'In Progress' | 'Replied' | 'Closed';
    const adminReply = String(req.body?.adminReply || '');
    const updated = updateContactMessageStatusServer(req.params.id, status, adminReply, staff);
    if (!updated) return res.status(404).json({ error: 'Message not found.' });
    res.json({ message: updated });
  });

  // --- Admin-Only Audio Course Registrations ---
  app.get('/api/cms/audio-courses/registrations', async (req, res) => {
    const staff = await resolveAuthenticatedStaff(req);
    if (!staff) return res.status(401).json({ error: 'Unauthorized' });
    if (!canAccessSection(staff.role, 'audio_registrations')) {
      return res.status(403).json({ error: 'Admin permissions required to view audio course registrants.' });
    }
    res.json({ registrations: listAudioCourseRegistrations() });
  });

  app.patch('/api/cms/audio-courses/registrations/:id', async (req, res) => {
    const staff = await resolveAuthenticatedStaff(req);
    if (!staff) return res.status(401).json({ error: 'Unauthorized' });
    if (!canAccessSection(staff.role, 'audio_registrations')) {
      return res.status(403).json({ error: 'Admin permissions required.' });
    }
    const status = String(req.body?.status || 'Active');
    if (!['Active', 'Reviewed', 'Archived'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status value.' });
    }
    const notes = String(req.body?.notes || '').slice(0, 1000);
    const updated = updateAudioCourseRegistrationStatus(
      req.params.id,
      status as 'Active' | 'Reviewed' | 'Archived',
      notes,
      staff,
    );
    if (!updated) return res.status(404).json({ error: 'Registration not found.' });
    res.json({ registration: updated });
  });

  app.post('/api/cms/audio-courses/registrations/:id/review', async (req, res) => {
    const staff = await resolveAuthenticatedStaff(req);
    if (!staff) return res.status(401).json({ error: 'Unauthorized' });
    if (!canAccessSection(staff.role, 'audio_registrations')) {
      return res.status(403).json({ error: 'Admin permissions required.' });
    }
    const action = String(req.body?.action || '');
    if (!['approve', 'reject', 'reset_password'].includes(action)) {
      return res.status(400).json({ error: 'Invalid review action.' });
    }
    try {
      const result = reviewAudioCourseRegistration(
        req.params.id,
        action as 'approve' | 'reject' | 'reset_password',
        {
          password: typeof req.body?.password === 'string' ? req.body.password : undefined,
          courseId: typeof req.body?.courseId === 'string' ? req.body.courseId : undefined,
          notes: typeof req.body?.notes === 'string' ? req.body.notes.slice(0, 1000) : undefined,
        },
        staff,
      );
      if (!result) return res.status(404).json({ error: 'Registration not found.' });
      res.json(result);
    } catch (err) {
      const message = err instanceof Error ? err.message : '';
      if (message === 'PASSWORD_TOO_SHORT') return res.status(400).json({ error: 'Password must be at least 6 characters long.' });
      if (message === 'PASSWORD_TOO_LONG') return res.status(400).json({ error: 'Password is too long.' });
      if (message === 'COURSE_REQUIRED') return res.status(400).json({ error: 'Please select a course before approving.' });
      if (message === 'COURSE_NOT_FOUND') return res.status(400).json({ error: 'Selected course was not found.' });
      if (message === 'NOT_APPROVED') return res.status(400).json({ error: 'Registrant is not approved yet.' });
      res.status(500).json({ error: 'Unable to review registration.' });
    }
  });

  app.delete('/api/cms/audio-courses/registrations/:id', async (req, res) => {
    const staff = await resolveAuthenticatedStaff(req);
    if (!staff) return res.status(401).json({ error: 'Unauthorized' });
    if (!canAccessSection(staff.role, 'audio_registrations')) {
      return res.status(403).json({ error: 'Admin permissions required.' });
    }
    softDeleteAudioCourseRegistration(req.params.id, staff);
    res.json({ ok: true });
  });

  app.post('/api/export/audio-registrations.csv', async (req, res) => {
    const staff = await resolveAuthenticatedStaff(req);
    if (!staff) return res.status(401).json({ error: 'Unauthorized' });
    if (!canAccessSection(staff.role, 'audio_registrations')) {
      return res.status(403).json({ error: 'Admin permissions required.' });
    }
    const rows = listAudioCourseRegistrations();
    const header = [
      'Registration Code',
      'Full Name',
      'Email',
      'Phone',
      'City',
      'Organization',
      'Course Track',
      'Notes',
      'Status',
      'Approval Status',
      'Registered At',
    ];
    const lines = rows.map((r) =>
      [
        r.registrationCode,
        r.fullName,
        r.email,
        r.phone,
        r.city,
        r.organization,
        r.courseInterest,
        r.notes,
        r.status,
        r.approvalStatus,
        r.createdAt || '',
      ]
        .map(neutralizeCsvCell)
        .join(','),
    );
    const csv = [header.join(','), ...lines].join('\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="microland-audio-registrants.csv"');
    res.send(`\uFEFF${csv}`);
  });

  // --- Admin-Only Online Courses (Google Meet & Zoom) & Registrants ---
  app.get('/api/cms/online-courses', async (req, res) => {
    const staff = await resolveAuthenticatedStaff(req);
    if (!staff) return res.status(401).json({ error: 'Unauthorized' });
    if (!canAccessSection(staff.role, 'online_courses')) {
      return res.status(403).json({ error: 'Admin permissions required to manage online courses.' });
    }
    res.json({ courses: listOnlineCourses(true) });
  });

  app.post('/api/cms/online-courses', async (req, res) => {
    const staff = await resolveAuthenticatedStaff(req);
    if (!staff) return res.status(401).json({ error: 'Unauthorized' });
    if (!canAccessSection(staff.role, 'online_courses')) {
      return res.status(403).json({ error: 'Admin permissions required to save online courses.' });
    }
    const parsed = onlineCourseSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid online course payload.' });
    }
    const saved = upsertOnlineCourse(parsed.data, staff);
    res.status(parsed.data.id ? 200 : 201).json({ course: saved });
  });

  app.delete('/api/cms/online-courses/:id', async (req, res) => {
    const staff = await resolveAuthenticatedStaff(req);
    if (!staff) return res.status(401).json({ error: 'Unauthorized' });
    if (!canAccessSection(staff.role, 'online_courses')) {
      return res.status(403).json({ error: 'Admin permissions required.' });
    }
    softDeleteOnlineCourse(req.params.id, staff);
    res.json({ ok: true });
  });

  app.get('/api/cms/online-courses/registrations', async (req, res) => {
    const staff = await resolveAuthenticatedStaff(req);
    if (!staff) return res.status(401).json({ error: 'Unauthorized' });
    if (!canAccessSection(staff.role, 'online_courses')) {
      return res.status(403).json({ error: 'Admin permissions required.' });
    }
    res.json({ registrations: listOnlineCourseRegistrations() });
  });

  app.patch('/api/cms/online-courses/registrations/:id', async (req, res) => {
    const staff = await resolveAuthenticatedStaff(req);
    if (!staff) return res.status(401).json({ error: 'Unauthorized' });
    if (!canAccessSection(staff.role, 'online_courses')) {
      return res.status(403).json({ error: 'Admin permissions required.' });
    }
    const status = String(req.body?.status || 'Confirmed');
    if (!['Confirmed', 'Pending', 'Cancelled'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status value.' });
    }
    const notes = String(req.body?.notes || '').slice(0, 1000);
    const updated = updateOnlineCourseRegistrationStatus(
      req.params.id,
      status as 'Confirmed' | 'Pending' | 'Cancelled',
      notes,
      staff,
    );
    if (!updated) return res.status(404).json({ error: 'Registration not found.' });
    res.json({ registration: updated });
  });

  app.delete('/api/cms/online-courses/registrations/:id', async (req, res) => {
    const staff = await resolveAuthenticatedStaff(req);
    if (!staff) return res.status(401).json({ error: 'Unauthorized' });
    if (!canAccessSection(staff.role, 'online_courses')) {
      return res.status(403).json({ error: 'Admin permissions required.' });
    }
    softDeleteOnlineCourseRegistration(req.params.id, staff);
    res.json({ ok: true });
  });

  app.post('/api/export/online-registrations.csv', async (req, res) => {
    const staff = await resolveAuthenticatedStaff(req);
    if (!staff) return res.status(401).json({ error: 'Unauthorized' });
    if (!canAccessSection(staff.role, 'online_courses')) {
      return res.status(403).json({ error: 'Admin permissions required.' });
    }
    const rows = listOnlineCourseRegistrations();
    const header = [
      'Registration Code',
      'Platform',
      'Course Title',
      'Full Name',
      'Email',
      'Phone',
      'City',
      'Organization',
      'Notes',
      'Status',
      'Registered At',
    ];
    const lines = rows.map((r) =>
      [
        r.registrationCode,
        r.platform,
        r.courseTitle,
        r.fullName,
        r.email,
        r.phone,
        r.city,
        r.organization,
        r.notes,
        r.status,
        r.createdAt || '',
      ]
        .map(neutralizeCsvCell)
        .join(','),
    );
    const csv = [header.join(','), ...lines].join('\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="microland-online-registrants.csv"');
    res.send(`\uFEFF${csv}`);
  });

  // --- CMS Group Leadership, Achievements, Team Members, Press Coverage, Blobs ---
  app.put('/api/cms/leadership', async (req, res) => {
    const staff = await resolveAuthenticatedStaff(req);
    if (!staff) return res.status(401).json({ error: 'Unauthorized' });
    if (!hasAnyRole(staff, GROUP_ROLES)) return res.status(403).json({ error: 'Micro Land Group Manager role required.' });
    res.json({ profile: saveLeadershipProfile(req.body, staff) });
  });

  app.post('/api/cms/achievements', async (req, res) => {
    const staff = await resolveAuthenticatedStaff(req);
    if (!staff) return res.status(401).json({ error: 'Unauthorized' });
    if (!hasAnyRole(staff, GROUP_ROLES)) return res.status(403).json({ error: 'Micro Land Group Manager role required.' });
    res.status(201).json({ achievement: upsertAchievement(req.body, staff) });
  });

  app.delete('/api/cms/achievements/:id', async (req, res) => {
    const staff = await resolveAuthenticatedStaff(req);
    if (!staff) return res.status(401).json({ error: 'Unauthorized' });
    if (!hasAnyRole(staff, GROUP_ROLES)) return res.status(403).json({ error: 'Micro Land Group Manager role required.' });
    const existing = getAchievementById(req.params.id);
    if (existing && !canAccessTrack(staff.role, existing.section || 'micro_land_group')) {
      return res.status(403).json({ error: 'Cross-track achievement deletion forbidden.' });
    }
    softDeleteAchievement(req.params.id, staff);
    res.json({ ok: true });
  });

  app.post('/api/cms/team', async (req, res) => {
    const staff = await resolveAuthenticatedStaff(req);
    if (!staff) return res.status(401).json({ error: 'Unauthorized' });
    if (!hasAnyRole(staff, GROUP_ROLES)) return res.status(403).json({ error: 'Micro Land Group Manager role required.' });
    res.status(201).json({ member: upsertTeamMember(req.body, staff) });
  });

  app.delete('/api/cms/team/:id', async (req, res) => {
    const staff = await resolveAuthenticatedStaff(req);
    if (!staff) return res.status(401).json({ error: 'Unauthorized' });
    if (!hasAnyRole(staff, GROUP_ROLES)) return res.status(403).json({ error: 'Micro Land Group Manager role required.' });
    softDeleteTeamMember(req.params.id, staff);
    res.json({ ok: true });
  });

  app.post('/api/cms/press', async (req, res) => {
    const staff = await resolveAuthenticatedStaff(req);
    if (!staff) return res.status(401).json({ error: 'Unauthorized' });
    if (!hasAnyRole(staff, [...GROUP_ROLES, 'Conferences & Events Manager'])) {
      return res.status(403).json({ error: 'Press coverage permissions required.' });
    }
    const targetSection = (req.body?.section as PortalSection | undefined) || getDefaultTrackForRole(staff.role);
    if (!canAccessTrack(staff.role, targetSection)) {
      return res.status(403).json({ error: 'Cross-track press coverage forbidden.' });
    }
    res.status(201).json({ press: upsertPressCoverage({ ...req.body, section: targetSection }, staff) });
  });

  app.delete('/api/cms/press/:id', async (req, res) => {
    const staff = await resolveAuthenticatedStaff(req);
    if (!staff) return res.status(401).json({ error: 'Unauthorized' });
    if (!hasAnyRole(staff, [...GROUP_ROLES, 'Conferences & Events Manager'])) {
      return res.status(403).json({ error: 'Press coverage permissions required.' });
    }
    const existing = getPressCoverageById(req.params.id);
    if (existing && !canAccessTrack(staff.role, existing.section || 'micro_land_group')) {
      return res.status(403).json({ error: 'Cross-track press deletion forbidden.' });
    }
    softDeletePressCoverage(req.params.id, staff);
    res.json({ ok: true });
  });

  app.put('/api/cms/blobs/:key', async (req, res) => {
    const staff = await resolveAuthenticatedStaff(req);
    if (!staff) return res.status(401).json({ error: 'Unauthorized' });
    const key = req.params.key;
    const allowedKeys = ['site_settings', 'domains', 'projects', 'partners', 'group_entities', 'audio_courses'];
    if (!allowedKeys.includes(key)) {
      return res.status(400).json({ error: 'Invalid settings key.' });
    }
    if (key === 'site_settings' && !hasAnyRole(staff, SUPER_ROLES)) {
      return res.status(403).json({ error: 'Only Platform Super Admin can update global site settings.' });
    }
    if (key === 'audio_courses') {
      if (!hasAnyRole(staff, [...GROUP_ROLES, ...SUPER_ROLES, 'Sudan Esports Manager', 'Conferences & Events Manager'])) {
        return res.status(403).json({ error: 'Audio courses management permissions required.' });
      }
    } else if (!hasAnyRole(staff, GROUP_ROLES)) {
      return res.status(403).json({ error: 'Micro Land Group Manager or Super Admin role required.' });
    }
    setBlobValue(key, req.body, staff);
    res.json({ ok: true });
  });

  // --- Upload Endpoint (Images, Videos, PDFs) ---
  app.post('/api/upload', async (req, res) => {
    const staff = await resolveAuthenticatedStaff(req);
    if (!staff || !hasAnyRole(staff, MEDIA_ROLES)) {
      res.status(401).json({ error: 'Staff authentication required for file upload.' });
      return;
    }
    upload.single('file')(req, res, (err) => {
      if (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'Upload rejected.' });
        return;
      }
      if (!req.file) {
        res.status(400).json({ error: 'No file attached.' });
        return;
      }
      recordActivityLog(staff.uid, staff.email, 'UPLOAD_FILE', 'uploads', req.file.filename, `Uploaded ${req.file.mimetype} (${req.file.size} bytes)`);
      res.status(201).json({
        url: `/uploads/${req.file.filename}`,
        filename: req.file.filename,
        mimeType: req.file.mimetype,
        size: req.file.size,
      });
    });
  });

  app.get('/uploads/:filename', (req, res) => {
    const safeName = path.basename(req.params.filename || '');
    const resolved = path.resolve(UPLOADS_DIR, safeName);
    if (!resolved.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).json({ error: 'File not found' });
      return;
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (safeName.endsWith('.pdf')) {
      res.setHeader('Content-Disposition', `inline; filename="${safeName}"`);
    }
    res.sendFile(resolved);
  });

  const exportSchema = z.object({
    registrations: z
      .array(
        z.object({
          id: z.string(),
          eventId: z.string(),
          eventTitle: z.string(),
          registrationCode: z.string(),
          fullName: z.string(),
          email: z.string(),
          phone: z.string(),
          organization: z.string().default(''),
          notes: z.string().default(''),
          status: z.enum(['Confirmed', 'Pending', 'Cancelled']),
        }),
      )
      .max(5000),
  });

  app.post('/api/export/registrations.csv', async (req, res) => {
    const staff = await resolveAuthenticatedStaff(req);
    if (!staff) {
      res.status(401).json({ error: 'Authentication required for attendee export.' });
      return;
    }
    const parsed = exportSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid registration payload.' });
      return;
    }
    const csv = buildRegistrationsCsv(parsed.data.registrations);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="microland-registrations.csv"');
    res.send(`\uFEFF${csv}`);
  });

  app.get('/robots.txt', (req, res) => {
    const baseUrl = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
    res.type('text/plain').send(
      [
        'User-agent: *',
        'Allow: /',
        'Disallow: /admin',
        `Sitemap: ${baseUrl}/sitemap.xml`,
      ].join('\n'),
    );
  });

  app.get('/sitemap.xml', (req, res) => {
    const baseUrl = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
    const routes = [
      '/',
      '/group',
      '/academy',
      '/esports',
      '/conferences',
      '/audio-courses',
      '/online-courses',
      '/about',
      '/leadership',
      '/achievements',
      '/news',
      '/events',
      '/projects',
      '/domains',
      '/media',
      '/partners',
      '/contact',
    ];
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${routes
  .map(
    (route) => `  <url>
    <loc>${baseUrl}${route}</loc>
    <changefreq>weekly</changefreq>
  </url>`,
  )
  .join('\n')}
</urlset>`;
    res.type('application/xml').send(xml);
  });

  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir, { maxAge: '7d' }));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error('Server error:', err);
    res.status(500).json({ error: 'Internal server error' });
  });

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MicroLand Nexus server running on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
