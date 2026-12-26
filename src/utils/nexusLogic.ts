import { z } from 'zod';
import type {
  AdminRole,
  CorporateEvent,
  EsportsEntityItem,
  EsportsProfile,
  EventCategoryItem,
  EventRegistration,
  GroupEntitySector,
  LeadershipProfile,
  MicroLandGroupEntity,
  NewsArticle,
  PortalSection,
  SiteSettings,
} from '../types/nexus';

export const EMPTY_SITE_SETTINGS: SiteSettings = {
  id: 'main',
  siteNameEn: 'MICRO LAND NEXUS',
  siteNameAr: 'منصة مايكرولاند الرقمية | MICRO LAND NEXUS',
  taglineEn: '',
  taglineAr: '',
  heroTitleEn: 'MICRO LAND NEXUS',
  heroTitleAr: 'منصة مايكرولاند الرقمية',
  heroDescEn: '',
  heroDescAr: '',
  aboutEn: '',
  aboutAr: '',
  visionEn: '',
  visionAr: '',
  missionEn: '',
  missionAr: '',
  contactEmail: '',
  contactPhone: '',
  addressEn: '',
  addressAr: '',
  primaryColor: '#071426',
  accentColor: '#D4AF37',
  seoTitle: 'MICRO LAND NEXUS',
  seoDescription: '',
  socialLinks: {},
  stats: [],
};

export const EMPTY_LEADERSHIP_PROFILE: LeadershipProfile = {
  id: 'nizar-hassan-hussein-ahmed',
  slug: 'eng-nizar-hassan-hussein-ahmed',
  fullNameEn: '',
  fullNameAr: '',
  titlesEn: [],
  titlesAr: [],
  foundedYear: '2018',
  headlineStatEn: '',
  headlineStatAr: '',
  historicalNoteEn: '',
  historicalNoteAr: '',
  overviewEn: '',
  overviewAr: '',
  photoUrl: '',
  qualifications: [],
  experiences: [],
  initiatives: [],
  conferences: [],
  achievementsList: [],
  mediaCoverage: [],
};

export const EMPTY_ESPORTS_PROFILE: EsportsProfile = {
  id: 'main',
  federationNameEn: '',
  federationNameAr: '',
  overviewEn: '',
  overviewAr: '',
  visionEn: '',
  visionAr: '',
  missionEn: '',
  missionAr: '',
  presidentNameEn: '',
  presidentNameAr: '',
  presidentTitleEn: '',
  presidentTitleAr: '',
  presidentBioEn: '',
  presidentBioAr: '',
  presidentPhoto: '',
  statusNoteEn: '',
  statusNoteAr: '',
};

export const GROUP_ENTITY_SECTORS: Array<{
  id: GroupEntitySector;
  labelAr: string;
  labelEn: string;
}> = [
  { id: 'all', labelAr: 'كافة الكيانات (07)', labelEn: 'All Entities (07)' },
  { id: 'technology', labelAr: 'الذكاء الاصطناعي والدرون', labelEn: 'Drones & AI Tech' },
  { id: 'education', labelAr: 'التعليم والتنمية', labelEn: 'Education & Development' },
  { id: 'sports', labelAr: 'الرياضة والإلكترونية', labelEn: 'Sports & Esports' },
  { id: 'commerce', labelAr: 'الأعمال التجارية', labelEn: 'Commercial Works' },
];

export function getGroupEntitiesForTrack(
  entities: MicroLandGroupEntity[],
  trackId: PortalSection,
): MicroLandGroupEntity[] {
  return entities.filter((entity) => entity.tracks.includes(trackId));
}

export type AdminSection =
  | 'overview'
  | 'esports'
  | 'event_wizard'
  | 'events'
  | 'registrations'
  | 'add_news'
  | 'news'
  | 'media'
  | 'conferences'
  | 'speakers'
  | 'sponsors'
  | 'team'
  | 'leadership'
  | 'projects'
  | 'domains'
  | 'partners'
  | 'messages'
  | 'audio_registrations'
  | 'online_courses'
  | 'users'
  | 'settings'
  | 'audit';

export const PORTAL_SECTIONS: Array<{
  id: PortalSection;
  route: string;
  code: string;
  nameEn: string;
  nameAr: string;
  subtitleEn: string;
  subtitleAr: string;
}> = [
  {
    id: 'micro_land_group',
    route: '/group',
    code: '01',
    nameEn: 'MICRO LAND GROUP',
    nameAr: 'مجموعة مايكرولاند',
    subtitleEn: 'Parent Institution, Leadership, Training Center (Est. 2018), Initiatives & Strategic Partnerships',
    subtitleAr: 'المؤسسة الأم، القيادة والإدارة، مركز مايكرولاند للتدريب (2018)، الإنجازات والشراكات',
  },
  {
    id: 'sudan_esports',
    route: '/academy',
    code: '02',
    nameEn: 'MICROLAND SPORTS & ESPORTS CLUB',
    nameAr: 'أكاديمية ونادي مايكرولاند للرياضة والرياضة الإلكترونية',
    subtitleEn: 'MicroLand Academy & Club for Sports and Esports (M.L.A.S.E.S), Management, Teams, Championships & Youth Festivals',
    subtitleAr: 'أكاديمية ونادي مايكرولاند للرياضة والرياضة الإلكترونية، الإدارة والمدربين، البطولات والفرق والناشئين والمهرجانات',
  },
  {
    id: 'micro_land_conferences',
    route: '/conferences',
    code: '03',
    nameEn: 'MICRO LAND CONFERENCES',
    nameAr: 'مؤتمرات وفعاليات مايكرولاند',
    subtitleEn: 'Conferences, Exhibitions, Workshops, Seminars, Scientific Papers & Online Registration',
    subtitleAr: 'المؤتمرات السابقة والقادمة، المعارض والورش والندوات، المتحدثين والأوراق العلمية والتسجيل',
  },
];

export const EVENT_CATEGORIES: EventCategoryItem[] = [
  { id: 'cat-conferences', slug: 'conferences', nameEn: 'Conferences', nameAr: 'مؤتمرات', displayOrder: 1 },
  { id: 'cat-workshops', slug: 'workshops', nameEn: 'Workshops', nameAr: 'ورش عمل', displayOrder: 2 },
  { id: 'cat-training', slug: 'training-courses', nameEn: 'Training Courses', nameAr: 'دورات تدريبية', displayOrder: 3 },
  { id: 'cat-festivals', slug: 'festivals', nameEn: 'Festivals', nameAr: 'مهرجانات', displayOrder: 4 },
  { id: 'cat-exhibitions', slug: 'exhibitions', nameEn: 'Exhibitions', nameAr: 'معارض', displayOrder: 5 },
  { id: 'cat-competitions', slug: 'competitions', nameEn: 'Competitions', nameAr: 'مسابقات', displayOrder: 6 },
  { id: 'cat-seminars', slug: 'seminars', nameEn: 'Seminars', nameAr: 'ندوات', displayOrder: 7 },
  { id: 'cat-community', slug: 'community-initiatives', nameEn: 'Community Initiatives', nameAr: 'مبادرات مجتمعية', displayOrder: 8 },
  { id: 'cat-tech', slug: 'tech-events', nameEn: 'Tech Events', nameAr: 'فعاليات تقنية', displayOrder: 9 },
];

const ALL_ADMIN_SECTIONS: AdminSection[] = [
  'overview',
  'esports',
  'event_wizard',
  'events',
  'registrations',
  'add_news',
  'news',
  'media',
  'conferences',
  'speakers',
  'sponsors',
  'team',
  'leadership',
  'projects',
  'domains',
  'partners',
  'messages',
  'audio_registrations',
  'online_courses',
  'users',
  'settings',
  'audit',
];

export const ROLE_SECTIONS: Record<AdminRole, AdminSection[]> = {
  'Platform Super Admin': ALL_ADMIN_SECTIONS,
  'Super Admin': ALL_ADMIN_SECTIONS,
  'Micro Land Group Manager': [
    'overview',
    'add_news',
    'news',
    'media',
    'leadership',
    'team',
    'projects',
    'domains',
    'partners',
    'sponsors',
    'messages',
    'audio_registrations',
    'online_courses',
  ],
  'Sudan Esports Manager': [
    'overview',
    'esports',
    'event_wizard',
    'events',
    'registrations',
    'audio_registrations',
    'online_courses',
    'add_news',
    'news',
    'media',
  ],
  'Conferences & Events Manager': [
    'overview',
    'event_wizard',
    'events',
    'registrations',
    'audio_registrations',
    'online_courses',
    'conferences',
    'speakers',
    'sponsors',
    'add_news',
    'news',
    'media',
  ],
  'Content Editor': ['overview', 'add_news', 'news', 'media'],
  'Content Manager': [
    'overview',
    'event_wizard',
    'events',
    'registrations',
    'audio_registrations',
    'online_courses',
    'add_news',
    'news',
    'media',
    'conferences',
    'speakers',
    'sponsors',
    'team',
    'leadership',
    'projects',
    'domains',
    'partners',
  ],
  'Event Manager': [
    'overview',
    'event_wizard',
    'events',
    'registrations',
    'online_courses',
    'conferences',
    'speakers',
    'sponsors',
    'media',
  ],
  Administrator: [
    'overview',
    'esports',
    'event_wizard',
    'events',
    'registrations',
    'audio_registrations',
    'online_courses',
    'add_news',
    'news',
    'media',
    'conferences',
    'speakers',
    'sponsors',
    'team',
    'leadership',
    'projects',
    'domains',
    'partners',
    'messages',
    'settings',
    'audit',
  ],
  Editor: ['overview', 'add_news', 'news', 'media', 'leadership', 'projects', 'domains'],
  'Media Manager': ['overview', 'media'],
  'Events Manager': ['overview', 'event_wizard', 'events', 'registrations', 'online_courses', 'conferences', 'speakers', 'sponsors'],
  Viewer: ['overview'],
};

const ALL_TRACKS: PortalSection[] = ['micro_land_group', 'sudan_esports', 'micro_land_conferences'];

export const ROLE_ALLOWED_TRACKS: Record<AdminRole, PortalSection[]> = {
  'Platform Super Admin': ALL_TRACKS,
  'Super Admin': ALL_TRACKS,
  Administrator: ALL_TRACKS,
  'Micro Land Group Manager': ['micro_land_group'],
  'Sudan Esports Manager': ['sudan_esports'],
  'Conferences & Events Manager': ['micro_land_conferences'],
  'Content Editor': ALL_TRACKS,
  'Content Manager': ALL_TRACKS,
  'Event Manager': ['micro_land_conferences'],
  'Events Manager': ['micro_land_conferences'],
  Editor: ALL_TRACKS,
  'Media Manager': ALL_TRACKS,
  Viewer: [],
};

export function normalizeRole(role: string | null | undefined): AdminRole | null {
  if (!role) return null;
  if (role in ROLE_SECTIONS) return role as AdminRole;
  const upper = role.trim().toUpperCase().replace(/\s+/g, '_');
  if (upper === 'PLATFORM_SUPER_ADMIN' || upper === 'SUPER_ADMIN') return 'Platform Super Admin';
  if (upper === 'MICRO_LAND_GROUP_MANAGER' || upper === 'GROUP_MANAGER') return 'Micro Land Group Manager';
  if (upper === 'SUDAN_ESPORTS_MANAGER' || upper === 'ESPORTS_MANAGER') return 'Sudan Esports Manager';
  if (upper === 'CONFERENCES_&_EVENTS_MANAGER' || upper === 'CONFERENCES_EVENTS_MANAGER') {
    return 'Conferences & Events Manager';
  }
  if (upper === 'CONTENT_EDITOR') return 'Content Editor';
  if (upper === 'CONTENT_MANAGER') return 'Content Manager';
  if (upper === 'EVENT_MANAGER') return 'Event Manager';
  if (upper === 'ADMINISTRATOR') return 'Administrator';
  if (upper === 'EDITOR') return 'Editor';
  if (upper === 'MEDIA_MANAGER') return 'Media Manager';
  if (upper === 'EVENTS_MANAGER') return 'Events Manager';
  if (upper === 'VIEWER') return 'Viewer';
  return null;
}

export function isSuperAdminRole(role: string | null | undefined): boolean {
  const normalized = normalizeRole(role);
  return normalized === 'Platform Super Admin' || normalized === 'Super Admin';
}

export function getRoleAllowedTracks(role: AdminRole | string | null | undefined): PortalSection[] {
  const normalized = normalizeRole(role);
  if (!normalized) return [];
  return ROLE_ALLOWED_TRACKS[normalized] ?? [];
}

export function getDefaultTrackForRole(role: AdminRole | string | null | undefined): PortalSection {
  const tracks = getRoleAllowedTracks(role);
  return tracks[0] ?? 'micro_land_group';
}

export function canAccessTrack(
  role: AdminRole | string | null | undefined,
  section: PortalSection | undefined | null,
): boolean {
  const normalized = normalizeRole(role);
  if (!normalized) return false;
  const targetSection: PortalSection = section || 'micro_land_group';
  return ROLE_ALLOWED_TRACKS[normalized]?.includes(targetSection) ?? false;
}

export function canAccessSection(role: AdminRole | string | null | undefined, section: AdminSection): boolean {
  const normalized = normalizeRole(role);
  if (!normalized) return false;
  return ROLE_SECTIONS[normalized]?.includes(section) ?? false;
}

export function canEditEventRecord(
  role: AdminRole | string | null | undefined,
  actorId: string | null | undefined,
  event: Pick<CorporateEvent, 'createdBy' | 'section'>,
): boolean {
  const normalized = normalizeRole(role);
  if (!normalized) return false;
  if (normalized === 'Platform Super Admin' || normalized === 'Super Admin' || normalized === 'Administrator') {
    return true;
  }
  if (!canAccessTrack(normalized, event.section || 'micro_land_conferences')) {
    return false;
  }
  if (normalized === 'Content Manager' || normalized === 'Sudan Esports Manager') {
    return true;
  }
  if (
    normalized === 'Conferences & Events Manager' ||
    normalized === 'Event Manager' ||
    normalized === 'Events Manager'
  ) {
    // Legacy records were created with the default 'system' actor before
    // created_by was populated from the authenticated staff account.
    if (!event.createdBy || event.createdBy === 'system' || !actorId) return true;
    return event.createdBy === actorId;
  }
  return false;
}

export function canPublishContent(role: AdminRole | string | null | undefined): boolean {
  const normalized = normalizeRole(role);
  return Boolean(normalized && normalized !== 'Viewer');
}

export function createSlug(input: string, fallbackPrefix = 'item'): string {
  const cleaned = input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 120);
  if (cleaned.length >= 2) {
    return cleaned;
  }
  const randomSuffix = Math.random().toString(36).slice(2, 8);
  return `${fallbackPrefix}-${randomSuffix}`;
}

export function isValidSlug(slug: string): boolean {
  return /^[a-z0-9-]{2,140}$/.test(slug);
}

export function generateTrackingCode(prefix: 'MLN' | 'MSG' | 'AUD' | 'ONL'): string {
  const datePart = new Date().toISOString().slice(2, 10).replace(/-/g, '');
  const randPart = Math.random().toString(36).substring(2, 7).toUpperCase();
  return `${prefix}-${datePart}-${randPart}`;
}

export function sanitizeExternalUrl(url: string | undefined | null): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/')) {
    return trimmed.startsWith('//') ? '' : trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

export function buildSocialShareUrls(targetUrl: string, title: string): {
  whatsapp: string;
  facebook: string;
} {
  const safeUrl = sanitizeExternalUrl(targetUrl) || 'https://microland-nexus.org';
  const encodedUrl = encodeURIComponent(safeUrl);
  const encodedText = encodeURIComponent(`${title}\n${safeUrl}`);
  return {
    whatsapp: `https://wa.me/?text=${encodedText}`,
    facebook: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`,
  };
}

export function neutralizeCsvCell(value: unknown): string {
  const str = String(value ?? '').replace(/\r?\n/g, ' ');
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  const escaped = safe.replace(/"/g, '""');
  return `"${escaped}"`;
}

export function buildRegistrationsCsv(registrations: EventRegistration[]): string {
  const headers = [
    'Registration Code',
    'Event',
    'Full Name',
    'Email',
    'Phone',
    'Organization',
    'Status',
    'Notes',
  ];
  const rows = registrations.map((r) =>
    [
      r.registrationCode,
      r.eventTitle,
      r.fullName,
      r.email,
      r.phone,
      r.organization,
      r.status,
      r.notes,
    ]
      .map(neutralizeCsvCell)
      .join(','),
  );
  return [headers.map(neutralizeCsvCell).join(','), ...rows].join('\n');
}

export function buildAudioRegistrationsCsv(
  registrations: Array<{
    registrationCode: string;
    fullName: string;
    email: string;
    phone: string;
    city?: string;
    organization?: string;
    courseInterest: string;
    status: string;
    notes?: string;
    createdAt?: string;
  }>,
): string {
  const headers = [
    'Registration Code',
    'Full Name',
    'Email',
    'Phone',
    'City',
    'Organization',
    'Course Interest',
    'Status',
    'Notes',
    'Created At',
  ];
  const rows = registrations.map((r) =>
    [
      r.registrationCode,
      r.fullName,
      r.email,
      r.phone,
      r.city || '',
      r.organization || '',
      r.courseInterest,
      r.status,
      r.notes || '',
      r.createdAt || '',
    ]
      .map(neutralizeCsvCell)
      .join(','),
  );
  return [headers.map(neutralizeCsvCell).join(','), ...rows].join('\n');
}

export function buildOnlineRegistrationsCsv(
  registrations: Array<{
    registrationCode: string;
    platform: string;
    courseTitle: string;
    fullName: string;
    email: string;
    phone: string;
    city?: string;
    organization?: string;
    status: string;
    notes?: string;
    createdAt?: string;
  }>,
): string {
  const headers = [
    'Registration Code',
    'Platform',
    'Course Title',
    'Full Name',
    'Email',
    'Phone',
    'City',
    'Organization',
    'Status',
    'Notes',
    'Created At',
  ];
  const rows = registrations.map((r) =>
    [
      r.registrationCode,
      r.platform,
      r.courseTitle,
      r.fullName,
      r.email,
      r.phone,
      r.city || '',
      r.organization || '',
      r.status,
      r.notes || '',
      r.createdAt || '',
    ]
      .map(neutralizeCsvCell)
      .join(','),
  );
  return [headers.map(neutralizeCsvCell).join(','), ...rows].join('\n');
}

export function isNewsPubliclyVisible(article: NewsArticle, nowIso = new Date().toISOString()): boolean {
  if (article.deletedAt) return false;
  if (article.isHidden) return false;
  if (article.status === 'Published') return true;
  if (article.status === 'Scheduled' && article.scheduledAt) {
    return article.scheduledAt <= nowIso;
  }
  return false;
}

export function isEventPubliclyVisible(ev: CorporateEvent, nowIso = new Date().toISOString()): boolean {
  if (ev.deletedAt) return false;
  if (ev.isHidden) return false;
  if (ev.status === 'Draft') return false;
  if (ev.scheduledAt && ev.scheduledAt > nowIso) return false;
  return true;
}

export function filterNewsArticles(
  articles: NewsArticle[],
  options: {
    query?: string;
    contentType?: string;
    section?: PortalSection | 'All';
    includeNonPublished?: boolean;
    nowIso?: string;
  },
): NewsArticle[] {
  const q = (options.query ?? '').trim().toLowerCase();
  return articles.filter((item) => {
    if (!options.includeNonPublished && !isNewsPubliclyVisible(item, options.nowIso)) {
      return false;
    }
    if (item.deletedAt && !options.includeNonPublished) {
      return false;
    }
    if (options.section && options.section !== 'All' && (item.section || 'micro_land_group') !== options.section) {
      return false;
    }
    if (options.contentType && options.contentType !== 'All' && item.contentType !== options.contentType) {
      return false;
    }
    if (!q) return true;
    return (
      item.titleEn.toLowerCase().includes(q) ||
      item.titleAr.toLowerCase().includes(q) ||
      item.subtitleEn.toLowerCase().includes(q) ||
      item.subtitleAr.toLowerCase().includes(q) ||
      item.categoryEn.toLowerCase().includes(q) ||
      item.categoryAr.toLowerCase().includes(q)
    );
  });
}

export function filterEvents(
  events: CorporateEvent[],
  options: {
    query?: string;
    status?: string;
    eventType?: string;
    categorySlug?: string;
    section?: PortalSection | 'All';
    archiveOnly?: boolean;
    upcomingOnly?: boolean;
    conferencesOnly?: boolean;
    includeHidden?: boolean;
    nowIso?: string;
  },
): CorporateEvent[] {
  const q = (options.query ?? '').trim().toLowerCase();
  return events.filter((ev) => {
    if (!options.includeHidden && !isEventPubliclyVisible(ev, options.nowIso)) {
      return false;
    }
    if (options.section && options.section !== 'All' && (ev.section || 'micro_land_conferences') !== options.section) {
      return false;
    }
    if (options.conferencesOnly && !ev.isConference && ev.categorySlug !== 'conferences' && ev.eventType !== 'Conference') {
      return false;
    }
    if (options.upcomingOnly && ev.status !== 'Upcoming' && ev.status !== 'Ongoing' && ev.status !== 'Postponed') {
      return false;
    }
    if (options.archiveOnly && ev.status !== 'Completed' && ev.status !== 'Cancelled') {
      return false;
    }
    if (options.status && options.status !== 'All' && ev.status !== options.status) {
      return false;
    }
    if (options.categorySlug && options.categorySlug !== 'All' && ev.categorySlug !== options.categorySlug) {
      return false;
    }
    if (options.eventType && options.eventType !== 'All' && ev.eventType !== options.eventType) {
      return false;
    }
    if (!q) return true;
    return (
      ev.titleEn.toLowerCase().includes(q) ||
      ev.titleAr.toLowerCase().includes(q) ||
      ev.descriptionEn.toLowerCase().includes(q) ||
      ev.descriptionAr.toLowerCase().includes(q) ||
      ev.locationEn.toLowerCase().includes(q) ||
      ev.locationAr.toLowerCase().includes(q)
    );
  });
}

export function searchPlatformContent(
  events: CorporateEvent[],
  news: NewsArticle[],
  query: string,
  esportsEntities: EsportsEntityItem[] = [],
): { events: CorporateEvent[]; news: NewsArticle[]; esports: EsportsEntityItem[] } {
  const q = query.trim();
  const qLower = q.toLowerCase();
  if (!q) return { events: [], news: [], esports: [] };
  return {
    events: filterEvents(events, { query: q }),
    news: filterNewsArticles(news, { query: q }),
    esports: esportsEntities.filter(
      (item) =>
        item.isPublished &&
        !item.deletedAt &&
        (item.titleEn.toLowerCase().includes(qLower) ||
          item.titleAr.toLowerCase().includes(qLower) ||
          item.detailsEn.toLowerCase().includes(qLower) ||
          item.detailsAr.toLowerCase().includes(qLower)),
    ),
  };
}

export const portalSectionSchema = z.enum(['micro_land_group', 'sudan_esports', 'micro_land_conferences']);

export const contactFormSchema = z.object({
  section: portalSectionSchema.optional().default('micro_land_group'),
  fullName: z.string().trim().min(2).max(140),
  email: z.string().trim().email().max(160),
  phone: z.string().trim().max(40).optional().default(''),
  organization: z.string().trim().max(160).optional().default(''),
  messageType: z.enum([
    'General Inquiry',
    'Collaboration Request',
    'Strategic Partnership',
    'Service Request',
    'Participation Invitation',
    'Media Inquiry',
    'Feedback',
  ]),
  subject: z.string().trim().min(3).max(220),
  details: z.string().trim().min(10).max(5000),
});

export const registrationFormSchema = z.object({
  eventId: z.string().trim().min(1).max(128),
  eventTitle: z.string().trim().min(2).max(220),
  section: portalSectionSchema.optional(),
  fullName: z.string().trim().min(2).max(140),
  email: z.string().trim().email().max(160),
  phone: z.string().trim().min(5).max(40),
  organization: z.string().trim().max(160).optional().default(''),
  notes: z.string().trim().max(1000).optional().default(''),
});

export const audioCourseRegistrationSchema = z.object({
  fullName: z.string().trim().min(2).max(140),
  email: z.string().trim().email().max(160),
  phone: z.string().trim().min(5).max(40),
  organization: z.string().trim().max(160).optional().default(''),
  city: z.string().trim().max(120).optional().default(''),
  courseInterest: z.string().trim().min(2).max(160),
  notes: z.string().trim().max(1000).optional().default(''),
});

export function sanitizeMeetingUrl(url: string | undefined | null): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return '';
    return parsed.toString();
  } catch {
    return '';
  }
}

export const onlineCourseSchema = z.object({
  id: z.string().trim().max(128).optional(),
  code: z.string().trim().min(2).max(32).optional().default('ONL-01'),
  platform: z.enum(['Google Meet', 'Zoom']),
  titleEn: z.string().trim().min(2).max(220),
  titleAr: z.string().trim().min(2).max(220),
  categoryEn: z.string().trim().min(2).max(120).optional().default('Technology & Training'),
  categoryAr: z.string().trim().min(2).max(120).optional().default('التقنية والتدريب'),
  instructorEn: z.string().trim().min(2).max(160),
  instructorAr: z.string().trim().min(2).max(160),
  entityEn: z.string().trim().max(200).optional().default('MicroLand Group'),
  entityAr: z.string().trim().max(200).optional().default('مجموعة مايكرولاند'),
  sessionDate: z.string().trim().min(4).max(60),
  timeLabel: z.string().trim().min(2).max(120),
  durationHours: z.number().min(0.5).max(120).optional().default(2),
  summaryEn: z.string().trim().min(5).max(2000),
  summaryAr: z.string().trim().min(5).max(2000),
  topicsEn: z.array(z.string().trim().max(240)).max(20).optional().default([]),
  topicsAr: z.array(z.string().trim().max(240)).max(20).optional().default([]),
  meetingUrl: z
    .string()
    .trim()
    .max(500)
    .optional()
    .default('')
    .refine((val) => !val || Boolean(sanitizeMeetingUrl(val)), {
      message: 'Meeting URL must be a valid https:// link.',
    }),
  meetingPasscode: z.string().trim().max(80).optional().default(''),
  status: z.enum(['Live Now', 'Upcoming', 'Recording Available', 'Completed']).optional().default('Upcoming'),
  isHidden: z.boolean().optional().default(false),
});

export const onlineCourseRegistrationSchema = z.object({
  courseId: z.string().trim().min(2).max(128),
  courseTitle: z.string().trim().min(2).max(220),
  platform: z.enum(['Google Meet', 'Zoom']),
  fullName: z.string().trim().min(2).max(140),
  email: z.string().trim().email().max(160),
  phone: z.string().trim().min(5).max(40),
  organization: z.string().trim().max(160).optional().default(''),
  city: z.string().trim().max(120).optional().default(''),
  notes: z.string().trim().max(1000).optional().default(''),
});

export const esportsProfileSchema = z.object({
  federationNameEn: z.string().trim().min(2).max(200),
  federationNameAr: z.string().trim().min(2).max(200),
  overviewEn: z.string().trim().min(10).max(6000),
  overviewAr: z.string().trim().min(10).max(6000),
  visionEn: z.string().trim().max(2000).optional().default(''),
  visionAr: z.string().trim().max(2000).optional().default(''),
  missionEn: z.string().trim().max(2000).optional().default(''),
  missionAr: z.string().trim().max(2000).optional().default(''),
  presidentNameEn: z.string().trim().max(200).optional().default(''),
  presidentNameAr: z.string().trim().max(200).optional().default(''),
  presidentTitleEn: z.string().trim().max(200).optional().default(''),
  presidentTitleAr: z.string().trim().max(200).optional().default(''),
  presidentBioEn: z.string().trim().max(4000).optional().default(''),
  presidentBioAr: z.string().trim().max(4000).optional().default(''),
  presidentPhoto: z.string().trim().max(600).optional().default(''),
  statusNoteEn: z.string().trim().max(1000).optional().default(''),
  statusNoteAr: z.string().trim().max(1000).optional().default(''),
});

export const esportsEntitySchema = z.object({
  id: z.string().trim().max(128).optional(),
  entityType: z.enum(['board_member', 'tournament', 'competition', 'team', 'participation']),
  titleEn: z.string().trim().min(2).max(220),
  titleAr: z.string().trim().min(2).max(220),
  subtitleEn: z.string().trim().max(220).optional().default(''),
  subtitleAr: z.string().trim().max(220).optional().default(''),
  period: z.string().trim().max(80).optional().default(''),
  status: z.string().trim().min(1).max(60).default('Active'),
  detailsEn: z.string().trim().max(4000).optional().default(''),
  detailsAr: z.string().trim().max(4000).optional().default(''),
  imageUrl: z.string().trim().max(600).optional().default(''),
  metadata: z.record(z.string(), z.string()).optional().default({}),
  displayOrder: z.number().int().min(0).max(9999).optional().default(1),
  isPublished: z.boolean().optional().default(true),
});

export const subscriberSchema = z.object({
  email: z.string().trim().email().max(160),
  locale: z.enum(['en', 'ar']),
});

export const strongPasswordSchema = z
  .string()
  .min(10, 'Password must be at least 10 characters.')
  .max(128)
  .regex(/[A-Z]/, 'Include at least one uppercase letter.')
  .regex(/[a-z]/, 'Include at least one lowercase letter.')
  .regex(/[0-9]/, 'Include at least one digit.');

export interface InlineSegment {
  text: string;
  bold: boolean;
}

export type ContentBlock =
  | { type: 'paragraph'; segments: InlineSegment[] }
  | { type: 'list'; items: InlineSegment[][] };

export function parseInlineBold(input: string): InlineSegment[] {
  const parts = input.split(/(\*\*[^*]+\*\*)/g).filter(Boolean);
  return parts.map((part) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return { text: part.slice(2, -2), bold: true };
    }
    return { text: part, bold: false };
  });
}

export function parseStructuredContent(content: string): ContentBlock[] {
  const blocks = content
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean);

  return blocks.map((block) => {
    const lines = block
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    const isList = lines.length > 0 && lines.every((l) => l.startsWith('- '));
    if (isList) {
      return {
        type: 'list',
        items: lines.map((l) => parseInlineBold(l.slice(2).trim())),
      };
    }
    return {
      type: 'paragraph',
      segments: parseInlineBold(lines.join(' ')),
    };
  });
}

export function isAbortError(error: unknown): boolean {
  if (!error) return false;
  const record = error as { name?: unknown; code?: unknown; message?: unknown };
  if (record.name === 'AbortError') return true;
  if (record.code === 'aborted' || record.code === 'cancelled' || record.code === 'ABORT_ERR') {
    return true;
  }
  const msg = (error instanceof Error ? error.message : String(error)).toLowerCase();
  return (
    msg.includes('aborterror') ||
    msg.includes('the user aborted a request') ||
    msg.includes('the operation was aborted') ||
    msg.includes('signal is aborted') ||
    msg.includes('request was aborted') ||
    msg.includes('transaction was aborted') ||
    msg.includes('fetch is aborted')
  );
}

export function isFirestoreOfflineError(error: unknown): boolean {
  const code = (error as { code?: unknown } | null)?.code;
  if (code === 'unavailable') return true;
  const msg = (error instanceof Error ? error.message : String(error ?? '')).toLowerCase();
  return (
    msg.includes('client is offline') ||
    msg.includes('could not reach cloud firestore backend') ||
    msg.includes('network error') ||
    msg.includes('failed to get document because the client is offline')
  );
}
