import { SUPABASE_STORAGE_BUCKET, supabase } from '../lib/supabase';
import {
  EMPTY_ESPORTS_PROFILE,
  EMPTY_LEADERSHIP_PROFILE,
  EMPTY_SITE_SETTINGS,
  EVENT_CATEGORIES,
  audioCourseRegistrationSchema,
  contactFormSchema,
  createSlug,
  esportsEntitySchema,
  esportsProfileSchema,
  generateTrackingCode,
  normalizeRole,
  onlineCourseRegistrationSchema,
  onlineCourseSchema,
  registrationFormSchema,
  sanitizeMeetingUrl,
  subscriberSchema,
} from '../utils/nexusLogic';
import type {
  AchievementRecord,
  AdminRole,
  AdminRoleRecord,
  AudioCourse,
  AudioCourseRegistration,
  AudioRegistrationStatus,
  AuditLog,
  ContactMessage,
  CorporateEvent,
  CorporateProject,
  DomainItem,
  EsportsEntityItem,
  EsportsProfile,
  EventAgendaItem,
  EventAttachment,
  EventCategoryItem,
  EventPaper,
  EventRegistration,
  EventSpeaker,
  EventSponsor,
  LeadershipProfile,
  MediaAsset,
  MessageStatus,
  MicroLandGroupEntity,
  NewsArticle,
  OnlineCourse,
  OnlineCourseJoinDetails,
  OnlineCourseRegistration,
  OnlinePlatform,
  PartnerOrg,
  PortalSection,
  PressCoverageItem,
  SiteSettings,
  TeamMember,
} from '../types/nexus';
import type { AdminWorkspacePayload, PublicPortalPayload, StaffUserSession } from './cmsApiService';

function requireSupabase() {
  if (!supabase) {
    throw new Error('Supabase client is not configured.');
  }
  return supabase;
}

function asArray<T>(val: unknown, fallback: T[] = []): T[] {
  return Array.isArray(val) ? (val as T[]) : fallback;
}

function asRecord(val: unknown): Record<string, string> {
  if (val && typeof val === 'object' && !Array.isArray(val)) {
    return val as Record<string, string>;
  }
  return {};
}

function mapEventRow(row: Record<string, any>): CorporateEvent {
  return {
    id: row.id,
    slug: row.slug,
    section: (row.section || 'micro_land_conferences') as PortalSection,
    titleEn: row.title_en,
    titleAr: row.title_ar,
    descriptionEn: row.description_en || '',
    descriptionAr: row.description_ar || '',
    eventType: row.event_type || 'Conference',
    categorySlug: row.category_slug || 'conferences',
    isConference: Boolean(row.is_conference),
    coverImage: row.cover_image || '',
    gallery: asArray<string>(row.gallery),
    videoUrl: row.video_url || '',
    livestreamUrl: row.livestream_url || '',
    eventDate: row.event_date,
    displayDateEn: row.display_date_en || '',
    displayDateAr: row.display_date_ar || '',
    startTime: row.start_time || '09:00',
    endTime: row.end_time || '17:00',
    locationEn: row.location_en || '',
    locationAr: row.location_ar || '',
    mapUrl: row.map_url || '',
    organizerEn: row.organizer_en || 'MicroLand Group',
    organizerAr: row.organizer_ar || 'مجموعة مايكرولاند',
    agenda: asArray<EventAgendaItem>(row.agenda),
    papers: asArray<EventPaper>(row.papers),
    attachments: asArray<EventAttachment>(row.attachments),
    outcomesEn: row.outcomes_en || '',
    outcomesAr: row.outcomes_ar || '',
    recommendationsEn: row.recommendations_en || '',
    recommendationsAr: row.recommendations_ar || '',
    capacity: Number(row.capacity || 200),
    registeredCount: Number(row.registered_count || 0),
    status: row.status || 'Upcoming',
    scheduledAt: row.scheduled_at || undefined,
    isHidden: Boolean(row.is_hidden),
    createdBy: row.created_by || undefined,
    updatedBy: row.updated_by || undefined,
    deletedAt: row.deleted_at || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapNewsRow(row: Record<string, any>): NewsArticle {
  return {
    id: row.id,
    slug: row.slug,
    section: (row.section || 'micro_land_group') as PortalSection,
    titleEn: row.title_en,
    titleAr: row.title_ar,
    subtitleEn: row.subtitle_en || '',
    subtitleAr: row.subtitle_ar || '',
    contentEn: row.content_en || '',
    contentAr: row.content_ar || '',
    contentType: row.content_type || 'Group News',
    categoryEn: row.category_en || 'Corporate',
    categoryAr: row.category_ar || 'أخبار المجموعة',
    coverImage: row.cover_image || '',
    gallery: asArray<string>(row.gallery),
    videoUrl: row.video_url || '',
    authorName: row.author_name || 'MicroLand Editorial',
    tags: asArray<string>(row.tags),
    seoTitle: row.seo_title || '',
    seoDescription: row.seo_description || '',
    status: row.status || 'Published',
    publishedAt: row.published_at || '',
    scheduledAt: row.scheduled_at || undefined,
    isHidden: Boolean(row.is_hidden),
    createdBy: row.created_by || undefined,
    updatedBy: row.updated_by || undefined,
    deletedAt: row.deleted_at || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapSpeakerRow(row: Record<string, any>): EventSpeaker {
  return {
    id: row.id,
    eventId: row.event_id,
    nameEn: row.name_en,
    nameAr: row.name_ar,
    roleEn: row.role_en,
    roleAr: row.role_ar,
    organizationEn: row.organization_en || '',
    organizationAr: row.organization_ar || '',
    bioEn: row.bio_en || '',
    bioAr: row.bio_ar || '',
    photoUrl: row.photo_url || '',
    topicEn: row.topic_en || '',
    topicAr: row.topic_ar || '',
  };
}

function mapSponsorRow(row: Record<string, any>): EventSponsor {
  return {
    id: row.id,
    eventId: row.event_id,
    nameEn: row.name_en,
    nameAr: row.name_ar,
    tierEn: row.tier_en || '',
    tierAr: row.tier_ar || '',
    websiteUrl: row.website_url || '',
    logoUrl: row.logo_url || '',
  };
}

function mapMediaRow(row: Record<string, any>): MediaAsset {
  return {
    id: row.id,
    albumId: row.album_id || undefined,
    eventId: row.event_id || undefined,
    section: (row.section || 'micro_land_group') as PortalSection,
    titleEn: row.title_en,
    titleAr: row.title_ar,
    captionEn: row.caption_en || '',
    captionAr: row.caption_ar || '',
    mediaType: row.media_type || 'image',
    category: row.category || 'Conferences',
    url: row.url,
    isPrimary: Boolean(row.is_primary),
    deletedAt: row.deleted_at || null,
    createdAt: row.created_at,
  };
}

function mapLeadershipRow(row: Record<string, any> | null | undefined): LeadershipProfile {
  if (!row) return EMPTY_LEADERSHIP_PROFILE;
  const json = (row.profile_data || {}) as Partial<LeadershipProfile>;
  return {
    ...EMPTY_LEADERSHIP_PROFILE,
    ...json,
    id: row.id,
    slug: row.slug,
    fullNameEn: row.full_name_en,
    fullNameAr: row.full_name_ar,
    overviewEn: row.overview_en,
    overviewAr: row.overview_ar,
    foundedYear: row.founded_year,
    headlineStatEn: row.headline_stat_en,
    headlineStatAr: row.headline_stat_ar,
    photoUrl: row.photo_url || json.photoUrl || EMPTY_LEADERSHIP_PROFILE.photoUrl,
  };
}

function mapAchievementRow(row: Record<string, any>): AchievementRecord {
  return {
    id: row.id,
    section: (row.section || 'micro_land_group') as PortalSection,
    titleEn: row.title_en,
    titleAr: row.title_ar,
    yearLabel: row.year_label,
    categoryEn: row.category_en,
    categoryAr: row.category_ar,
    metricValue: row.metric_value || '',
    descriptionEn: row.description_en,
    descriptionAr: row.description_ar,
    sourceNoteEn: row.source_note_en || '',
    sourceNoteAr: row.source_note_ar || '',
    status: row.status || 'Published',
    deletedAt: row.deleted_at || null,
  };
}

function mapTeamRow(row: Record<string, any>): TeamMember {
  return {
    id: row.id,
    nameEn: row.name_en,
    nameAr: row.name_ar,
    roleEn: row.role_en,
    roleAr: row.role_ar,
    departmentEn: row.department_en,
    departmentAr: row.department_ar,
    bioEn: row.bio_en || '',
    bioAr: row.bio_ar || '',
    photoUrl: row.photo_url || '',
    displayOrder: Number(row.display_order || 1),
    isActive: Boolean(row.is_active),
    deletedAt: row.deleted_at || null,
  };
}

function mapPressRow(row: Record<string, any>): PressCoverageItem {
  return {
    id: row.id,
    eventId: row.event_id || undefined,
    section: (row.section || 'micro_land_group') as PortalSection,
    titleEn: row.title_en,
    titleAr: row.title_ar,
    outletEn: row.outlet_en,
    outletAr: row.outlet_ar,
    publishedDate: row.published_date,
    summaryEn: row.summary_en,
    summaryAr: row.summary_ar,
    articleUrl: row.article_url || '',
    imageUrl: row.image_url || '',
    isPublished: Boolean(row.is_published),
    deletedAt: row.deleted_at || null,
  };
}

function mapCategoryRow(row: Record<string, any>): EventCategoryItem {
  return {
    id: row.id,
    slug: row.slug,
    nameEn: row.name_en,
    nameAr: row.name_ar,
    displayOrder: Number(row.display_order || 1),
  };
}

function mapEsportsProfileRow(row: Record<string, any> | null | undefined): EsportsProfile {
  if (!row) return EMPTY_ESPORTS_PROFILE;
  return {
    id: row.id,
    federationNameEn: row.federation_name_en,
    federationNameAr: row.federation_name_ar,
    overviewEn: row.overview_en,
    overviewAr: row.overview_ar,
    visionEn: row.vision_en || '',
    visionAr: row.vision_ar || '',
    missionEn: row.mission_en || '',
    missionAr: row.mission_ar || '',
    presidentNameEn: row.president_name_en || '',
    presidentNameAr: row.president_name_ar || '',
    presidentTitleEn: row.president_title_en || '',
    presidentTitleAr: row.president_title_ar || '',
    presidentBioEn: row.president_bio_en || '',
    presidentBioAr: row.president_bio_ar || '',
    presidentPhoto: row.president_photo || '',
    statusNoteEn: row.status_note_en || '',
    statusNoteAr: row.status_note_ar || '',
    updatedBy: row.updated_by || undefined,
    updatedAt: row.updated_at || undefined,
  };
}

function mapEsportsEntityRow(row: Record<string, any>): EsportsEntityItem {
  return {
    id: row.id,
    entityType: row.entity_type,
    titleEn: row.title_en,
    titleAr: row.title_ar,
    subtitleEn: row.subtitle_en || '',
    subtitleAr: row.subtitle_ar || '',
    period: row.period || '',
    status: row.status || 'Active',
    detailsEn: row.details_en || '',
    detailsAr: row.details_ar || '',
    imageUrl: row.image_url || '',
    metadata: asRecord(row.metadata),
    displayOrder: Number(row.display_order || 1),
    isPublished: Boolean(row.is_published),
    createdBy: row.created_by || undefined,
    updatedBy: row.updated_by || undefined,
    deletedAt: row.deleted_at || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapOnlineCourseRow(
  row: Record<string, any>,
  room?: Record<string, any> | null,
): OnlineCourse {
  return {
    id: row.id,
    code: row.code,
    platform: row.platform as OnlinePlatform,
    titleEn: row.title_en,
    titleAr: row.title_ar,
    categoryEn: row.category_en || '',
    categoryAr: row.category_ar || '',
    instructorEn: row.instructor_en,
    instructorAr: row.instructor_ar,
    entityEn: row.entity_en || '',
    entityAr: row.entity_ar || '',
    sessionDate: row.session_date,
    timeLabel: row.time_label,
    durationHours: Number(row.duration_hours || 2),
    summaryEn: row.summary_en,
    summaryAr: row.summary_ar,
    topicsEn: asArray<string>(row.topics_en),
    topicsAr: asArray<string>(row.topics_ar),
    meetingUrl: room?.meeting_url || '',
    meetingPasscode: room?.meeting_passcode || '',
    hasMeetingLink: Boolean(row.has_meeting_link || room?.meeting_url),
    status: row.status || 'Upcoming',
    isHidden: Boolean(row.is_hidden),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapEventRegistrationRow(row: Record<string, any>): EventRegistration {
  return {
    id: row.id,
    eventId: row.event_id,
    eventTitle: row.event_title,
    section: (row.section || 'micro_land_conferences') as PortalSection,
    registrationCode: row.registration_code,
    fullName: row.full_name,
    email: row.email,
    phone: row.phone,
    organization: row.organization || '',
    notes: row.notes || '',
    status: row.status || 'Confirmed',
    createdAt: row.created_at,
  };
}

function mapContactMessageRow(row: Record<string, any>): ContactMessage {
  return {
    id: row.id,
    trackingCode: row.tracking_code,
    section: (row.section || 'micro_land_group') as PortalSection,
    fullName: row.full_name,
    email: row.email,
    phone: row.phone || '',
    organization: row.organization || '',
    messageType: row.message_type,
    subject: row.subject,
    details: row.details,
    status: row.status || 'New',
    adminReply: row.admin_reply || '',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapAudioRegistrationRow(row: Record<string, any>): AudioCourseRegistration {
  return {
    id: row.id,
    registrationCode: row.registration_code,
    fullName: row.full_name,
    email: row.email,
    phone: row.phone,
    organization: row.organization || '',
    city: row.city || '',
    courseInterest: row.course_interest,
    notes: row.notes || '',
    status: (row.status || 'Active') as AudioRegistrationStatus,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapOnlineRegistrationRow(row: Record<string, any>): OnlineCourseRegistration {
  return {
    id: row.id,
    registrationCode: row.registration_code,
    courseId: row.course_id,
    courseTitle: row.course_title,
    platform: row.platform as OnlinePlatform,
    fullName: row.full_name,
    email: row.email,
    phone: row.phone,
    organization: row.organization || '',
    city: row.city || '',
    notes: row.notes || '',
    status: row.status || 'Confirmed',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapAuditRow(row: Record<string, any>): AuditLog {
  return {
    id: row.id,
    actorUid: row.actor_id || '',
    actorEmail: row.actor_email || '',
    action: row.action,
    entityType: row.entity_type,
    entityId: row.entity_id || undefined,
    summary: row.summary,
    createdAt: row.created_at,
  };
}

async function writeSupabaseAudit(action: string, entityType: string, entityId: string, summary: string) {
  const sb = requireSupabase();
  const {
    data: { session },
  } = await sb.auth.getSession();
  if (!session?.user) return;
  await sb.from('admin_activity_logs').insert({
    id: `log-${crypto.randomUUID().slice(0, 12)}`,
    actor_email: session.user.email || 'staff@microland.org',
    action,
    entity_type: entityType,
    entity_id: entityId,
    summary,
  });
}

// =========================================================================
// 1. PUBLIC PORTAL QUERIES & REGISTRATIONS (RLS enforced at PostgreSQL)
// =========================================================================

export async function fetchSupabasePublicPortal(): Promise<PublicPortalPayload> {
  const sb = requireSupabase();

  const [
    blobsRes,
    newsRes,
    eventsRes,
    speakersRes,
    sponsorsRes,
    mediaRes,
    leadershipRes,
    achievementsRes,
    teamRes,
    pressRes,
    categoriesRes,
    esportsProfileRes,
    esportsEntitiesRes,
    onlineCoursesRes,
  ] = await Promise.all([
    sb.from('cms_blobs').select('key, value_json'),
    sb
      .from('news')
      .select('*')
      .is('deleted_at', null)
      .eq('is_hidden', false)
      .order('published_at', { ascending: false }),
    sb
      .from('events')
      .select('*')
      .is('deleted_at', null)
      .eq('is_hidden', false)
      .order('event_date', { ascending: false }),
    sb.from('event_speakers').select('*').is('deleted_at', null),
    sb.from('event_sponsors').select('*').is('deleted_at', null),
    sb
      .from('media_library')
      .select('*')
      .is('deleted_at', null)
      .order('created_at', { ascending: false }),
    sb.from('leadership_profiles').select('*').is('deleted_at', null).limit(1).maybeSingle(),
    sb
      .from('achievements')
      .select('*')
      .is('deleted_at', null)
      .eq('status', 'Published')
      .order('year_label', { ascending: false }),
    sb
      .from('team_members')
      .select('*')
      .is('deleted_at', null)
      .eq('is_active', true)
      .order('display_order', { ascending: true }),
    sb
      .from('press_coverage')
      .select('*')
      .is('deleted_at', null)
      .eq('is_published', true)
      .order('published_date', { ascending: false }),
    sb.from('event_categories').select('*').is('deleted_at', null).order('display_order', { ascending: true }),
    sb.from('esports_profile').select('*').limit(1).maybeSingle(),
    sb
      .from('esports_entities')
      .select('*')
      .is('deleted_at', null)
      .eq('is_published', true)
      .order('display_order', { ascending: true }),
    sb
      .from('online_courses')
      .select('*')
      .is('deleted_at', null)
      .eq('is_hidden', false)
      .order('session_date', { ascending: true }),
  ]);

  if (eventsRes.error) throw new Error(eventsRes.error.message);

  const blobMap = new Map<string, unknown>();
  for (const row of blobsRes.data || []) {
    blobMap.set(row.key, row.value_json);
  }

  const speakers = (speakersRes.data || []).map(mapSpeakerRow);
  const sponsors = (sponsorsRes.data || []).map(mapSponsorRow);
  const pressCoverage = (pressRes.data || []).map(mapPressRow);

  const events = (eventsRes.data || []).map((row) => {
    const ev = mapEventRow(row);
    return {
      ...ev,
      speakers: speakers.filter((s) => s.eventId === ev.id),
      sponsors: sponsors.filter((sp) => sp.eventId === ev.id),
      pressCoverage: pressCoverage.filter((p) => p.eventId === ev.id),
    };
  });

  return {
    settings: (blobMap.get('site_settings') as SiteSettings | undefined) || EMPTY_SITE_SETTINGS,
    domains: (blobMap.get('domains') as DomainItem[] | undefined) || [],
    projects: (blobMap.get('projects') as CorporateProject[] | undefined) || [],
    partners: (blobMap.get('partners') as PartnerOrg[] | undefined) || [],
    news: (newsRes.data || []).map(mapNewsRow),
    events,
    media: (mediaRes.data || []).map(mapMediaRow),
    leadershipProfile: mapLeadershipRow(leadershipRes.data),
    achievements: (achievementsRes.data || []).map(mapAchievementRow),
    teamMembers: (teamRes.data || []).map(mapTeamRow),
    pressCoverage,
    categories: (categoriesRes.data || []).length
      ? (categoriesRes.data || []).map(mapCategoryRow)
      : EVENT_CATEGORIES,
    esportsProfile: mapEsportsProfileRow(esportsProfileRes.data),
    esportsEntities: (esportsEntitiesRes.data || []).map(mapEsportsEntityRow),
    onlineCourses: (onlineCoursesRes.data || []).map((row) => mapOnlineCourseRow(row)),
    groupEntities: (blobMap.get('group_entities') as MicroLandGroupEntity[] | undefined) || [],
    audioCourses: (blobMap.get('audio_courses') as AudioCourse[] | undefined) || [],
  };
}

export async function submitSupabaseEventRegistration(payload: {
  eventId: string;
  eventTitle: string;
  section?: string;
  fullName: string;
  email: string;
  phone: string;
  organization?: string;
  notes?: string;
}): Promise<EventRegistration> {
  const sb = requireSupabase();
  const parsed = registrationFormSchema.parse(payload);
  const code = generateTrackingCode('MLN');
  const id = `reg-${crypto.randomUUID().slice(0, 10)}`;

  const { data, error } = await sb.rpc('register_for_event', {
    p_id: id,
    p_event_id: parsed.eventId,
    p_event_title: parsed.eventTitle,
    p_section: parsed.section || 'micro_land_conferences',
    p_registration_code: code,
    p_full_name: parsed.fullName,
    p_email: parsed.email,
    p_phone: parsed.phone,
    p_organization: parsed.organization || '',
    p_notes: parsed.notes || '',
  });

  if (error) throw new Error(error.message);
  return mapEventRegistrationRow((data || {}) as Record<string, any>);
}

export async function submitSupabaseContactMessage(payload: {
  section?: string;
  fullName: string;
  email: string;
  phone?: string;
  organization?: string;
  messageType: string;
  subject: string;
  details: string;
}): Promise<ContactMessage> {
  const sb = requireSupabase();
  const parsed = contactFormSchema.parse(payload);
  const code = generateTrackingCode('MSG');
  const id = `msg-${crypto.randomUUID().slice(0, 10)}`;

  const row = {
    id,
    tracking_code: code,
    section: parsed.section || 'micro_land_group',
    full_name: parsed.fullName,
    email: parsed.email,
    phone: parsed.phone || '',
    organization: parsed.organization || '',
    message_type: parsed.messageType,
    subject: parsed.subject,
    details: parsed.details,
    status: 'New',
    admin_reply: '',
  };

  const { error } = await sb.from('contact_messages').insert(row);
  if (error) throw new Error(error.message);

  return {
    id,
    trackingCode: code,
    section: row.section as PortalSection,
    fullName: row.full_name,
    email: row.email,
    phone: row.phone,
    organization: row.organization,
    messageType: row.message_type,
    subject: row.subject,
    details: row.details,
    status: 'New',
    adminReply: '',
    createdAt: new Date().toISOString(),
  };
}

export async function submitSupabaseAudioRegistration(payload: {
  fullName: string;
  email: string;
  phone: string;
  organization?: string;
  city?: string;
  courseInterest: string;
  notes?: string;
}): Promise<AudioCourseRegistration> {
  const sb = requireSupabase();
  const parsed = audioCourseRegistrationSchema.parse(payload);
  const code = generateTrackingCode('AUD');
  const id = `aud-${crypto.randomUUID().slice(0, 10)}`;

  const row = {
    id,
    registration_code: code,
    full_name: parsed.fullName,
    email: parsed.email,
    phone: parsed.phone,
    organization: parsed.organization || '',
    city: parsed.city || '',
    course_interest: parsed.courseInterest,
    notes: parsed.notes || '',
    status: 'Active',
  };

  const { error } = await sb.from('audio_course_registrations').insert(row);
  if (error) throw new Error(error.message);

  return {
    id,
    registrationCode: code,
    fullName: row.full_name,
    email: row.email,
    phone: row.phone,
    organization: row.organization,
    city: row.city,
    courseInterest: row.course_interest,
    notes: row.notes,
    status: 'Active',
    createdAt: new Date().toISOString(),
  };
}

export async function submitSupabaseOnlineCourseRegistration(payload: {
  courseId: string;
  courseTitle: string;
  platform: OnlinePlatform;
  fullName: string;
  email: string;
  phone: string;
  organization?: string;
  city?: string;
  notes?: string;
}): Promise<{ registration: OnlineCourseRegistration; joinDetails: OnlineCourseJoinDetails }> {
  const sb = requireSupabase();
  const parsed = onlineCourseRegistrationSchema.parse(payload);
  const code = generateTrackingCode('ONL');
  const id = `onr-${crypto.randomUUID().slice(0, 10)}`;

  const { data, error } = await sb.rpc('register_online_course', {
    p_id: id,
    p_registration_code: code,
    p_course_id: parsed.courseId,
    p_course_title: parsed.courseTitle,
    p_platform: parsed.platform,
    p_full_name: parsed.fullName,
    p_email: parsed.email,
    p_phone: parsed.phone,
    p_organization: parsed.organization || '',
    p_city: parsed.city || '',
    p_notes: parsed.notes || '',
  });

  if (error) throw new Error(error.message);
  const res = (data || {}) as {
    registration: Record<string, any>;
    joinDetails: OnlineCourseJoinDetails;
  };
  return {
    registration: mapOnlineRegistrationRow(res.registration),
    joinDetails: res.joinDetails,
  };
}

export async function submitSupabaseSubscriber(email: string, locale: 'en' | 'ar'): Promise<void> {
  const sb = requireSupabase();
  const parsed = subscriberSchema.parse({ email, locale });
  const id = parsed.email.toLowerCase().replace(/[^a-z0-9]/g, '_');
  const { error } = await sb.from('subscribers').insert({
    id,
    email: parsed.email.toLowerCase(),
    locale: parsed.locale,
    status: 'Active',
  });
  if (error && error.code !== '23505') {
    throw new Error(error.message);
  }
}

// =========================================================================
// 2. SUPABASE AUTH & SERVER-VERIFIED STAFF RBAC
// =========================================================================

export async function getSupabaseStaffSession(): Promise<StaffUserSession | null> {
  if (!supabase) return null;
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session?.user) return null;

  const { data, error } = await supabase.rpc('claim_authorized_staff_session');
  if (error || !data) {
    return null;
  }
  const staff = data as {
    id: string;
    email: string;
    display_name: string;
    role_name: string;
    is_active: boolean;
  };
  const role = normalizeRole(staff.role_name);
  if (!staff.is_active || !role) return null;

  return {
    uid: staff.id,
    email: staff.email,
    displayName: staff.display_name,
    role,
    authSource: 'local',
  };
}

export async function loginSupabaseStaff(email: string, password: string): Promise<StaffUserSession> {
  const sb = requireSupabase();
  const { error } = await sb.auth.signInWithPassword({
    email: email.trim(),
    password,
  });
  if (error) throw new Error(error.message);

  const staff = await getSupabaseStaffSession();
  if (!staff) {
    await sb.auth.signOut().catch(() => null);
    throw new Error('Authenticated account does not hold an active administrative role.');
  }
  return staff;
}

export async function signOutSupabaseStaff(): Promise<void> {
  if (!supabase) return;
  await supabase.auth.signOut();
}

export async function changeSupabaseStaffPassword(newPassword: string): Promise<void> {
  const sb = requireSupabase();
  const { error } = await sb.auth.updateUser({ password: newPassword });
  if (error) throw new Error(error.message);
}

// =========================================================================
// 3. ADMIN WORKSPACE & REAL DATABASE MUTATIONS
// =========================================================================

export async function fetchSupabaseAdminWorkspace(): Promise<AdminWorkspacePayload> {
  const sb = requireSupabase();

  const [
    blobsRes,
    newsRes,
    eventsRes,
    speakersRes,
    sponsorsRes,
    mediaRes,
    leadershipRes,
    achievementsRes,
    teamRes,
    pressRes,
    categoriesRes,
    esportsProfileRes,
    esportsEntitiesRes,
    onlineCoursesRes,
    onlineRoomsRes,
    registrationsRes,
    messagesRes,
    audioRegsRes,
    onlineRegsRes,
    adminsRes,
    rolesRes,
    logsRes,
  ] = await Promise.all([
    sb.from('cms_blobs').select('key, value_json'),
    sb.from('news').select('*').is('deleted_at', null).order('updated_at', { ascending: false }),
    sb.from('events').select('*').is('deleted_at', null).order('event_date', { ascending: false }),
    sb.from('event_speakers').select('*').is('deleted_at', null),
    sb.from('event_sponsors').select('*').is('deleted_at', null),
    sb.from('media_library').select('*').is('deleted_at', null).order('created_at', { ascending: false }),
    sb.from('leadership_profiles').select('*').is('deleted_at', null).limit(1).maybeSingle(),
    sb.from('achievements').select('*').is('deleted_at', null).order('year_label', { ascending: false }),
    sb.from('team_members').select('*').is('deleted_at', null).order('display_order', { ascending: true }),
    sb.from('press_coverage').select('*').is('deleted_at', null).order('published_date', { ascending: false }),
    sb.from('event_categories').select('*').is('deleted_at', null).order('display_order', { ascending: true }),
    sb.from('esports_profile').select('*').limit(1).maybeSingle(),
    sb.from('esports_entities').select('*').is('deleted_at', null).order('display_order', { ascending: true }),
    sb.from('online_courses').select('*').is('deleted_at', null).order('session_date', { ascending: true }),
    sb.from('online_course_rooms').select('*'),
    sb.from('event_registrations').select('*').is('deleted_at', null).order('created_at', { ascending: false }),
    sb.from('contact_messages').select('*').is('deleted_at', null).order('created_at', { ascending: false }),
    sb.from('audio_course_registrations').select('*').is('deleted_at', null).order('created_at', { ascending: false }),
    sb.from('online_course_registrations').select('*').is('deleted_at', null).order('created_at', { ascending: false }),
    sb.from('admin_users').select('*').is('deleted_at', null).order('created_at', { ascending: false }),
    sb.from('admin_roles').select('*').is('deleted_at', null),
    sb.from('admin_activity_logs').select('*').order('created_at', { ascending: false }).limit(120),
  ]);

  const blobMap = new Map<string, unknown>();
  for (const row of blobsRes.data || []) {
    blobMap.set(row.key, row.value_json);
  }

  const roleMap = new Map<string, string>();
  for (const r of rolesRes.data || []) {
    roleMap.set(r.id, r.name);
  }

  const roomMap = new Map<string, Record<string, any>>();
  for (const room of onlineRoomsRes.data || []) {
    roomMap.set(room.course_id, room);
  }

  const speakers = (speakersRes.data || []).map(mapSpeakerRow);
  const sponsors = (sponsorsRes.data || []).map(mapSponsorRow);
  const pressCoverage = (pressRes.data || []).map(mapPressRow);
  const events = (eventsRes.data || []).map((row) => {
    const ev = mapEventRow(row);
    return {
      ...ev,
      speakers: speakers.filter((s) => s.eventId === ev.id),
      sponsors: sponsors.filter((sp) => sp.eventId === ev.id),
      pressCoverage: pressCoverage.filter((p) => p.eventId === ev.id),
    };
  });

  const admins: AdminRoleRecord[] = (adminsRes.data || []).map((u) => ({
    uid: u.id,
    email: u.email,
    displayName: u.display_name,
    role: (normalizeRole(roleMap.get(u.role_id)) || 'Content Editor') as AdminRole,
    isActive: Boolean(u.is_active),
    authSource: 'local',
    lastLoginAt: u.last_login_at || undefined,
    createdAt: u.created_at,
    updatedAt: u.updated_at,
  }));

  return {
    settings: (blobMap.get('site_settings') as SiteSettings | undefined) || EMPTY_SITE_SETTINGS,
    domains: (blobMap.get('domains') as DomainItem[] | undefined) || [],
    projects: (blobMap.get('projects') as CorporateProject[] | undefined) || [],
    partners: (blobMap.get('partners') as PartnerOrg[] | undefined) || [],
    news: (newsRes.data || []).map(mapNewsRow),
    events,
    media: (mediaRes.data || []).map(mapMediaRow),
    leadershipProfile: mapLeadershipRow(leadershipRes.data),
    achievements: (achievementsRes.data || []).map(mapAchievementRow),
    teamMembers: (teamRes.data || []).map(mapTeamRow),
    pressCoverage,
    categories: (categoriesRes.data || []).length
      ? (categoriesRes.data || []).map(mapCategoryRow)
      : EVENT_CATEGORIES,
    esportsProfile: mapEsportsProfileRow(esportsProfileRes.data),
    esportsEntities: (esportsEntitiesRes.data || []).map(mapEsportsEntityRow),
    onlineCourses: (onlineCoursesRes.data || []).map((row) => mapOnlineCourseRow(row, roomMap.get(row.id))),
    groupEntities: (blobMap.get('group_entities') as MicroLandGroupEntity[] | undefined) || [],
    audioCourses: (blobMap.get('audio_courses') as AudioCourse[] | undefined) || [],
    speakers,
    sponsors,
    registrations: (registrationsRes.data || []).map(mapEventRegistrationRow),
    messages: (messagesRes.data || []).map(mapContactMessageRow),
    audioCourseRegistrations: (audioRegsRes.data || []).map(mapAudioRegistrationRow),
    onlineCourseRegistrations: (onlineRegsRes.data || []).map(mapOnlineRegistrationRow),
    admins,
    activityLogs: (logsRes.data || []).map(mapAuditRow),
  };
}

export async function saveSupabaseEvent(payload: Partial<CorporateEvent>): Promise<CorporateEvent> {
  const sb = requireSupabase();
  const id = payload.id || `ev-${crypto.randomUUID().slice(0, 10)}`;
  const slug = payload.slug || createSlug(payload.titleEn || payload.titleAr || id, 'event');

  const row = {
    id,
    slug,
    section: payload.section || 'micro_land_conferences',
    title_en: payload.titleEn || '',
    title_ar: payload.titleAr || '',
    description_en: payload.descriptionEn || '',
    description_ar: payload.descriptionAr || '',
    event_type: payload.eventType || 'Conference',
    category_slug: payload.categorySlug || 'conferences',
    is_conference: Boolean(payload.isConference),
    cover_image: payload.coverImage || '',
    gallery: payload.gallery || [],
    video_url: payload.videoUrl || '',
    livestream_url: payload.livestreamUrl || '',
    event_date: payload.eventDate || new Date().toISOString().slice(0, 10),
    display_date_en: payload.displayDateEn || '',
    display_date_ar: payload.displayDateAr || '',
    start_time: payload.startTime || '09:00',
    end_time: payload.endTime || '17:00',
    location_en: payload.locationEn || '',
    location_ar: payload.locationAr || '',
    map_url: payload.mapUrl || '',
    organizer_en: payload.organizerEn || 'MicroLand Group',
    organizer_ar: payload.organizerAr || 'مجموعة مايكرولاند',
    agenda: payload.agenda || [],
    papers: payload.papers || [],
    attachments: payload.attachments || [],
    outcomes_en: payload.outcomesEn || '',
    outcomes_ar: payload.outcomesAr || '',
    recommendations_en: payload.recommendationsEn || '',
    recommendations_ar: payload.recommendationsAr || '',
    capacity: Number(payload.capacity || 200),
    status: payload.status || 'Upcoming',
    scheduled_at: payload.scheduledAt || null,
    is_hidden: Boolean(payload.isHidden),
    deleted_at: null,
  };

  const { data, error } = await sb.from('events').upsert(row).select('*').single();
  if (error) throw new Error(error.message);

  // Sync speakers/sponsors if supplied via event wizard
  if (Array.isArray(payload.speakers) && payload.speakers.length > 0) {
    for (const sp of payload.speakers) {
      await sb.from('event_speakers').upsert({
        id: sp.id || `spk-${crypto.randomUUID().slice(0, 8)}`,
        event_id: id,
        name_en: sp.nameEn,
        name_ar: sp.nameAr,
        role_en: sp.roleEn,
        role_ar: sp.roleAr,
        organization_en: sp.organizationEn || '',
        organization_ar: sp.organizationAr || '',
        bio_en: sp.bioEn || '',
        bio_ar: sp.bioAr || '',
        topic_en: sp.topicEn || '',
        topic_ar: sp.topicAr || '',
        photo_url: sp.photoUrl || '',
        deleted_at: null,
      });
    }
  }
  if (Array.isArray(payload.sponsors) && payload.sponsors.length > 0) {
    for (const s of payload.sponsors) {
      await sb.from('event_sponsors').upsert({
        id: s.id || `spn-${crypto.randomUUID().slice(0, 8)}`,
        event_id: id,
        name_en: s.nameEn,
        name_ar: s.nameAr,
        tier_en: s.tierEn || '',
        tier_ar: s.tierAr || '',
        website_url: s.websiteUrl || '',
        logo_url: s.logoUrl || '',
        deleted_at: null,
      });
    }
  }

  await writeSupabaseAudit(payload.id ? 'UPDATE_EVENT' : 'CREATE_EVENT', 'events', id, `Saved event: ${row.title_en}`);
  return mapEventRow(data);
}

export async function deleteSupabaseEvent(id: string): Promise<void> {
  const sb = requireSupabase();
  const { error } = await sb.from('events').update({ deleted_at: new Date().toISOString() }).eq('id', id);
  if (error) throw new Error(error.message);
  await writeSupabaseAudit('DELETE_EVENT', 'events', id, `Archived event ${id}`);
}

export async function saveSupabaseNews(payload: Partial<NewsArticle>): Promise<NewsArticle> {
  const sb = requireSupabase();
  const id = payload.id || `news-${crypto.randomUUID().slice(0, 10)}`;
  const slug = payload.slug || createSlug(payload.titleEn || payload.titleAr || id, 'news');

  const row = {
    id,
    slug,
    section: payload.section || 'micro_land_group',
    title_en: payload.titleEn || '',
    title_ar: payload.titleAr || '',
    subtitle_en: payload.subtitleEn || '',
    subtitle_ar: payload.subtitleAr || '',
    content_en: payload.contentEn || '',
    content_ar: payload.contentAr || '',
    content_type: payload.contentType || 'Group News',
    category_en: payload.categoryEn || 'Corporate',
    category_ar: payload.categoryAr || 'المجموعة',
    cover_image: payload.coverImage || '',
    gallery: payload.gallery || [],
    video_url: payload.videoUrl || '',
    author_name: payload.authorName || 'MicroLand Editorial',
    tags: payload.tags || [],
    seo_title: payload.seoTitle || '',
    seo_description: payload.seoDescription || '',
    status: payload.status || 'Published',
    published_at: payload.publishedAt || new Date().toISOString().slice(0, 10),
    scheduled_at: payload.scheduledAt || null,
    is_hidden: Boolean(payload.isHidden),
    deleted_at: null,
  };

  const { data, error } = await sb.from('news').upsert(row).select('*').single();
  if (error) throw new Error(error.message);
  await writeSupabaseAudit(payload.id ? 'UPDATE_NEWS' : 'CREATE_NEWS', 'news', id, `Saved news: ${row.title_en}`);
  return mapNewsRow(data);
}

export async function deleteSupabaseNews(id: string): Promise<void> {
  const sb = requireSupabase();
  const { error } = await sb.from('news').update({ deleted_at: new Date().toISOString() }).eq('id', id);
  if (error) throw new Error(error.message);
  await writeSupabaseAudit('DELETE_NEWS', 'news', id, `Archived news ${id}`);
}

export async function saveSupabaseSpeaker(payload: EventSpeaker & { eventId: string }): Promise<EventSpeaker> {
  const sb = requireSupabase();
  const id = payload.id || `spk-${crypto.randomUUID().slice(0, 10)}`;
  const { data, error } = await sb
    .from('event_speakers')
    .upsert({
      id,
      event_id: payload.eventId,
      name_en: payload.nameEn,
      name_ar: payload.nameAr,
      role_en: payload.roleEn,
      role_ar: payload.roleAr,
      organization_en: payload.organizationEn || '',
      organization_ar: payload.organizationAr || '',
      bio_en: payload.bioEn || '',
      bio_ar: payload.bioAr || '',
      topic_en: payload.topicEn || '',
      topic_ar: payload.topicAr || '',
      photo_url: payload.photoUrl || '',
      deleted_at: null,
    })
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  await writeSupabaseAudit('SAVE_SPEAKER', 'event_speakers', id, `Saved speaker ${payload.nameEn}`);
  return mapSpeakerRow(data);
}

export async function deleteSupabaseSpeaker(id: string): Promise<void> {
  const sb = requireSupabase();
  const { error } = await sb.from('event_speakers').update({ deleted_at: new Date().toISOString() }).eq('id', id);
  if (error) throw new Error(error.message);
}

export async function saveSupabaseSponsor(payload: EventSponsor & { eventId: string }): Promise<EventSponsor> {
  const sb = requireSupabase();
  const id = payload.id || `spn-${crypto.randomUUID().slice(0, 10)}`;
  const { data, error } = await sb
    .from('event_sponsors')
    .upsert({
      id,
      event_id: payload.eventId,
      name_en: payload.nameEn,
      name_ar: payload.nameAr,
      tier_en: payload.tierEn || '',
      tier_ar: payload.tierAr || '',
      website_url: payload.websiteUrl || '',
      logo_url: payload.logoUrl || '',
      deleted_at: null,
    })
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  await writeSupabaseAudit('SAVE_SPONSOR', 'event_sponsors', id, `Saved sponsor ${payload.nameEn}`);
  return mapSponsorRow(data);
}

export async function deleteSupabaseSponsor(id: string): Promise<void> {
  const sb = requireSupabase();
  const { error } = await sb.from('event_sponsors').update({ deleted_at: new Date().toISOString() }).eq('id', id);
  if (error) throw new Error(error.message);
}

export async function saveSupabaseMedia(payload: Partial<MediaAsset>): Promise<MediaAsset> {
  const sb = requireSupabase();
  const id = payload.id || `med-${crypto.randomUUID().slice(0, 10)}`;
  const { data, error } = await sb
    .from('media_library')
    .upsert({
      id,
      album_id: payload.albumId || null,
      event_id: payload.eventId || null,
      section: payload.section || 'micro_land_group',
      title_en: payload.titleEn || '',
      title_ar: payload.titleAr || '',
      caption_en: payload.captionEn || '',
      caption_ar: payload.captionAr || '',
      media_type: payload.mediaType || 'image',
      category: payload.category || 'Conferences',
      url: payload.url || '',
      is_primary: Boolean(payload.isPrimary),
      deleted_at: null,
    })
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  await writeSupabaseAudit('SAVE_MEDIA', 'media_library', id, `Saved media ${payload.titleEn}`);
  return mapMediaRow(data);
}

export async function deleteSupabaseMedia(id: string): Promise<void> {
  const sb = requireSupabase();
  const { error } = await sb.from('media_library').update({ deleted_at: new Date().toISOString() }).eq('id', id);
  if (error) throw new Error(error.message);
  await writeSupabaseAudit('DELETE_MEDIA', 'media_library', id, `Deleted media ${id}`);
}

export async function saveSupabaseLeadership(payload: LeadershipProfile): Promise<LeadershipProfile> {
  const sb = requireSupabase();
  const { data, error } = await sb
    .from('leadership_profiles')
    .upsert({
      id: payload.id || 'nizar-hassan',
      slug: payload.slug || 'nizar-hassan',
      full_name_en: payload.fullNameEn,
      full_name_ar: payload.fullNameAr,
      overview_en: payload.overviewEn,
      overview_ar: payload.overviewAr,
      founded_year: payload.foundedYear || '2018',
      headline_stat_en: payload.headlineStatEn || '',
      headline_stat_ar: payload.headlineStatAr || '',
      photo_url: payload.photoUrl || '',
      profile_data: payload,
      deleted_at: null,
    })
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  await writeSupabaseAudit('UPDATE_LEADERSHIP', 'leadership_profiles', data.id, `Updated leadership profile`);
  return mapLeadershipRow(data);
}

export async function saveSupabaseAchievement(payload: Partial<AchievementRecord>): Promise<AchievementRecord> {
  const sb = requireSupabase();
  const id = payload.id || `ach-${crypto.randomUUID().slice(0, 10)}`;
  const { data, error } = await sb
    .from('achievements')
    .upsert({
      id,
      section: payload.section || 'micro_land_group',
      title_en: payload.titleEn || '',
      title_ar: payload.titleAr || '',
      year_label: payload.yearLabel || '2026',
      category_en: payload.categoryEn || 'Achievement',
      category_ar: payload.categoryAr || 'إنجاز',
      metric_value: payload.metricValue || '',
      description_en: payload.descriptionEn || '',
      description_ar: payload.descriptionAr || '',
      source_note_en: payload.sourceNoteEn || '',
      source_note_ar: payload.sourceNoteAr || '',
      status: payload.status || 'Published',
      deleted_at: null,
    })
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  await writeSupabaseAudit('SAVE_ACHIEVEMENT', 'achievements', id, `Saved achievement ${payload.titleEn}`);
  return mapAchievementRow(data);
}

export async function deleteSupabaseAchievement(id: string): Promise<void> {
  const sb = requireSupabase();
  const { error } = await sb.from('achievements').update({ deleted_at: new Date().toISOString() }).eq('id', id);
  if (error) throw new Error(error.message);
}

export async function saveSupabaseTeamMember(payload: Partial<TeamMember>): Promise<TeamMember> {
  const sb = requireSupabase();
  const id = payload.id || `team-${crypto.randomUUID().slice(0, 10)}`;
  const { data, error } = await sb
    .from('team_members')
    .upsert({
      id,
      name_en: payload.nameEn || '',
      name_ar: payload.nameAr || '',
      role_en: payload.roleEn || '',
      role_ar: payload.roleAr || '',
      department_en: payload.departmentEn || '',
      department_ar: payload.departmentAr || '',
      bio_en: payload.bioEn || '',
      bio_ar: payload.bioAr || '',
      photo_url: payload.photoUrl || '',
      display_order: Number(payload.displayOrder || 1),
      is_active: payload.isActive ?? true,
      deleted_at: null,
    })
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  await writeSupabaseAudit('SAVE_TEAM', 'team_members', id, `Saved team member ${payload.nameEn}`);
  return mapTeamRow(data);
}

export async function deleteSupabaseTeamMember(id: string): Promise<void> {
  const sb = requireSupabase();
  const { error } = await sb.from('team_members').update({ deleted_at: new Date().toISOString() }).eq('id', id);
  if (error) throw new Error(error.message);
}

export async function saveSupabasePress(payload: Partial<PressCoverageItem>): Promise<PressCoverageItem> {
  const sb = requireSupabase();
  const id = payload.id || `prs-${crypto.randomUUID().slice(0, 10)}`;
  const { data, error } = await sb
    .from('press_coverage')
    .upsert({
      id,
      event_id: payload.eventId || null,
      section: payload.section || 'micro_land_group',
      title_en: payload.titleEn || '',
      title_ar: payload.titleAr || '',
      outlet_en: payload.outletEn || '',
      outlet_ar: payload.outletAr || '',
      published_date: payload.publishedDate || new Date().toISOString().slice(0, 10),
      summary_en: payload.summaryEn || '',
      summary_ar: payload.summaryAr || '',
      article_url: payload.articleUrl || '',
      image_url: payload.imageUrl || '',
      is_published: payload.isPublished ?? true,
      deleted_at: null,
    })
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  await writeSupabaseAudit('SAVE_PRESS', 'press_coverage', id, `Saved press ${payload.titleEn}`);
  return mapPressRow(data);
}

export async function deleteSupabasePress(id: string): Promise<void> {
  const sb = requireSupabase();
  const { error } = await sb.from('press_coverage').update({ deleted_at: new Date().toISOString() }).eq('id', id);
  if (error) throw new Error(error.message);
}

export async function saveSupabaseBlob(
  key: 'site_settings' | 'domains' | 'projects' | 'partners',
  value: unknown,
): Promise<void> {
  const sb = requireSupabase();
  const { error } = await sb.from('cms_blobs').upsert({
    key,
    value_json: value,
    updated_at: new Date().toISOString(),
  });
  if (error) throw new Error(error.message);
  await writeSupabaseAudit('UPDATE_BLOB', 'cms_blobs', key, `Updated ${key}`);
}

export async function saveSupabaseEsportsProfile(payload: Partial<EsportsProfile>): Promise<EsportsProfile> {
  const sb = requireSupabase();
  const parsed = esportsProfileSchema.parse(payload);
  const { data, error } = await sb
    .from('esports_profile')
    .upsert({
      id: payload.id || 'mlases-club',
      federation_name_en: parsed.federationNameEn,
      federation_name_ar: parsed.federationNameAr,
      overview_en: parsed.overviewEn,
      overview_ar: parsed.overviewAr,
      vision_en: parsed.visionEn,
      vision_ar: parsed.visionAr,
      mission_en: parsed.missionEn,
      mission_ar: parsed.missionAr,
      president_name_en: parsed.presidentNameEn,
      president_name_ar: parsed.presidentNameAr,
      president_title_en: parsed.presidentTitleEn,
      president_title_ar: parsed.presidentTitleAr,
      president_bio_en: parsed.presidentBioEn,
      president_bio_ar: parsed.presidentBioAr,
      president_photo: parsed.presidentPhoto,
      status_note_en: parsed.statusNoteEn,
      status_note_ar: parsed.statusNoteAr,
    })
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  await writeSupabaseAudit('UPDATE_ESPORTS_PROFILE', 'esports_profile', data.id, `Updated academy & club profile`);
  return mapEsportsProfileRow(data);
}

export async function saveSupabaseEsportsEntity(payload: Partial<EsportsEntityItem>): Promise<EsportsEntityItem> {
  const sb = requireSupabase();
  const parsed = esportsEntitySchema.parse(payload);
  const id = payload.id || `esp-${crypto.randomUUID().slice(0, 10)}`;
  const { data, error } = await sb
    .from('esports_entities')
    .upsert({
      id,
      entity_type: parsed.entityType,
      title_en: parsed.titleEn,
      title_ar: parsed.titleAr,
      subtitle_en: parsed.subtitleEn,
      subtitle_ar: parsed.subtitleAr,
      period: parsed.period,
      status: parsed.status,
      details_en: parsed.detailsEn,
      details_ar: parsed.detailsAr,
      image_url: parsed.imageUrl,
      metadata: parsed.metadata,
      display_order: parsed.displayOrder,
      is_published: parsed.isPublished,
      deleted_at: null,
    })
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  await writeSupabaseAudit('SAVE_ESPORTS_ENTITY', 'esports_entities', id, `Saved ${parsed.entityType}: ${parsed.titleEn}`);
  return mapEsportsEntityRow(data);
}

export async function deleteSupabaseEsportsEntity(id: string): Promise<void> {
  const sb = requireSupabase();
  const { error } = await sb.from('esports_entities').update({ deleted_at: new Date().toISOString() }).eq('id', id);
  if (error) throw new Error(error.message);
  await writeSupabaseAudit('DELETE_ESPORTS_ENTITY', 'esports_entities', id, `Archived esports entity ${id}`);
}

export async function updateSupabaseEventRegistration(
  id: string,
  status: 'Confirmed' | 'Pending' | 'Cancelled',
  notes: string,
): Promise<EventRegistration> {
  const sb = requireSupabase();
  const { data, error } = await sb
    .from('event_registrations')
    .update({ status, notes })
    .eq('id', id)
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  await writeSupabaseAudit('UPDATE_REGISTRATION', 'event_registrations', id, `Updated registration status -> ${status}`);
  return mapEventRegistrationRow(data);
}

export async function updateSupabaseContactMessage(
  id: string,
  status: MessageStatus,
  adminReply: string,
): Promise<ContactMessage> {
  const sb = requireSupabase();
  const { data, error } = await sb
    .from('contact_messages')
    .update({ status, admin_reply: adminReply })
    .eq('id', id)
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  await writeSupabaseAudit('UPDATE_MESSAGE', 'contact_messages', id, `Updated inquiry status -> ${status}`);
  return mapContactMessageRow(data);
}

export async function updateSupabaseAudioRegistration(
  id: string,
  status: AudioRegistrationStatus,
  notes: string,
): Promise<AudioCourseRegistration> {
  const sb = requireSupabase();
  const { data, error } = await sb
    .from('audio_course_registrations')
    .update({ status, notes })
    .eq('id', id)
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  await writeSupabaseAudit('UPDATE_AUDIO_REG', 'audio_course_registrations', id, `Updated audio registrant -> ${status}`);
  return mapAudioRegistrationRow(data);
}

export async function deleteSupabaseAudioRegistration(id: string): Promise<void> {
  const sb = requireSupabase();
  const { error } = await sb
    .from('audio_course_registrations')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', id);
  if (error) throw new Error(error.message);
  await writeSupabaseAudit('DELETE_AUDIO_REG', 'audio_course_registrations', id, `Archived audio registrant ${id}`);
}

export async function saveSupabaseOnlineCourse(payload: Partial<OnlineCourse>): Promise<OnlineCourse> {
  const sb = requireSupabase();
  const parsed = onlineCourseSchema.parse(payload);
  const id = parsed.id || `onl-${crypto.randomUUID().slice(0, 10)}`;
  const safeUrl = sanitizeMeetingUrl(parsed.meetingUrl);

  const { data: courseRow, error: courseError } = await sb
    .from('online_courses')
    .upsert({
      id,
      code: parsed.code,
      platform: parsed.platform,
      title_en: parsed.titleEn,
      title_ar: parsed.titleAr,
      category_en: parsed.categoryEn,
      category_ar: parsed.categoryAr,
      instructor_en: parsed.instructorEn,
      instructor_ar: parsed.instructorAr,
      entity_en: parsed.entityEn,
      entity_ar: parsed.entityAr,
      session_date: parsed.sessionDate,
      time_label: parsed.timeLabel,
      duration_hours: parsed.durationHours,
      summary_en: parsed.summaryEn,
      summary_ar: parsed.summaryAr,
      topics_en: parsed.topicsEn,
      topics_ar: parsed.topicsAr,
      has_meeting_link: Boolean(safeUrl),
      status: parsed.status,
      is_hidden: parsed.isHidden,
      deleted_at: null,
    })
    .select('*')
    .single();

  if (courseError) throw new Error(courseError.message);

  const { data: roomRow, error: roomError } = await sb
    .from('online_course_rooms')
    .upsert({
      course_id: id,
      meeting_url: safeUrl,
      meeting_passcode: parsed.meetingPasscode || '',
    })
    .select('*')
    .single();

  if (roomError) throw new Error(roomError.message);

  await writeSupabaseAudit('SAVE_ONLINE_COURSE', 'online_courses', id, `Saved online course ${parsed.titleEn}`);
  return mapOnlineCourseRow(courseRow, roomRow);
}

export async function deleteSupabaseOnlineCourse(id: string): Promise<void> {
  const sb = requireSupabase();
  const { error } = await sb
    .from('online_courses')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', id);
  if (error) throw new Error(error.message);
  await writeSupabaseAudit('DELETE_ONLINE_COURSE', 'online_courses', id, `Archived online course ${id}`);
}

export async function updateSupabaseOnlineRegistration(
  id: string,
  status: OnlineCourseRegistration['status'],
  notes: string,
): Promise<OnlineCourseRegistration> {
  const sb = requireSupabase();
  const { data, error } = await sb
    .from('online_course_registrations')
    .update({ status, notes })
    .eq('id', id)
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  await writeSupabaseAudit('UPDATE_ONLINE_REG', 'online_course_registrations', id, `Updated online registrant -> ${status}`);
  return mapOnlineRegistrationRow(data);
}

export async function deleteSupabaseOnlineRegistration(id: string): Promise<void> {
  const sb = requireSupabase();
  const { error } = await sb
    .from('online_course_registrations')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', id);
  if (error) throw new Error(error.message);
  await writeSupabaseAudit('DELETE_ONLINE_REG', 'online_course_registrations', id, `Archived online registrant ${id}`);
}

export async function createSupabasePreauthorizedStaff(payload: {
  email: string;
  displayName: string;
  role: AdminRole;
}): Promise<AdminRoleRecord> {
  const sb = requireSupabase();
  const cleanEmail = payload.email.trim().toLowerCase();
  const { data: roleRow, error: roleError } = await sb
    .from('admin_roles')
    .select('id, name')
    .eq('name', payload.role)
    .maybeSingle();

  if (roleError || !roleRow) {
    throw new Error(`Role not found in database: ${payload.role}`);
  }

  const id = `adm-${crypto.randomUUID().slice(0, 10)}`;
  const { data, error } = await sb
    .from('admin_users')
    .insert({
      id,
      email: cleanEmail,
      display_name: payload.displayName.trim(),
      role_id: roleRow.id,
      is_active: true,
    })
    .select('*')
    .single();

  if (error) throw new Error(error.message);
  await writeSupabaseAudit('AUTHORIZE_STAFF', 'admin_users', id, `Pre-authorized ${cleanEmail} as ${payload.role}`);

  return {
    uid: data.id,
    email: data.email,
    displayName: data.display_name,
    role: payload.role,
    isActive: true,
    authSource: 'local',
    createdAt: data.created_at,
  };
}

export async function updateSupabaseStaffUser(
  uid: string,
  payload: { role?: AdminRole; isActive?: boolean; displayName?: string },
): Promise<AdminRoleRecord> {
  const sb = requireSupabase();
  const patch: Record<string, unknown> = {};

  if (payload.role) {
    const { data: roleRow, error: roleError } = await sb
      .from('admin_roles')
      .select('id')
      .eq('name', payload.role)
      .maybeSingle();
    if (roleError || !roleRow) throw new Error(`Unknown role: ${payload.role}`);
    patch.role_id = roleRow.id;
  }
  if (typeof payload.isActive === 'boolean') {
    patch.is_active = payload.isActive;
  }
  if (payload.displayName) {
    patch.display_name = payload.displayName.trim();
  }

  const { data, error } = await sb.from('admin_users').update(patch).eq('id', uid).select('*').single();
  if (error) throw new Error(error.message);

  const { data: roleRow } = await sb.from('admin_roles').select('name').eq('id', data.role_id).maybeSingle();
  await writeSupabaseAudit('UPDATE_STAFF', 'admin_users', uid, `Updated staff account ${data.email}`);

  return {
    uid: data.id,
    email: data.email,
    displayName: data.display_name,
    role: (normalizeRole(roleRow?.name) || 'Content Editor') as AdminRole,
    isActive: Boolean(data.is_active),
    authSource: 'local',
    createdAt: data.created_at,
  };
}

export async function deleteSupabaseStaffUser(uid: string): Promise<void> {
  const sb = requireSupabase();
  const { error } = await sb
    .from('admin_users')
    .update({ deleted_at: new Date().toISOString(), is_active: false })
    .eq('id', uid);
  if (error) throw new Error(error.message);
  await writeSupabaseAudit('DELETE_STAFF', 'admin_users', uid, `Revoked staff access for ${uid}`);
}

export async function uploadSupabaseStorageFile(
  file: File,
): Promise<{ url: string; filename: string; mimeType: string; size: number }> {
  const sb = requireSupabase();
  const ALLOWED_MIMES = new Set([
    'image/jpeg',
    'image/png',
    'image/webp',
    'video/mp4',
    'video/webm',
    'application/pdf',
  ]);
  if (!ALLOWED_MIMES.has(file.type)) {
    throw new Error('Unsupported file type. Allowed: JPEG, PNG, WEBP, MP4, WEBM, PDF.');
  }
  if (file.size > 25 * 1024 * 1024) {
    throw new Error('File exceeds maximum allowed size of 25 MB.');
  }

  const rawExt = file.name.split('.').pop()?.toLowerCase().replace(/[^a-z0-9]/g, '') || 'bin';
  const monthPrefix = new Date().toISOString().slice(0, 7);
  const objectPath = `uploads/${monthPrefix}/${crypto.randomUUID()}.${rawExt}`;

  const { error: uploadError } = await sb.storage.from(SUPABASE_STORAGE_BUCKET).upload(objectPath, file, {
    contentType: file.type,
    upsert: false,
  });
  if (uploadError) throw new Error(uploadError.message);

  const { data } = sb.storage.from(SUPABASE_STORAGE_BUCKET).getPublicUrl(objectPath);
  if (!data?.publicUrl) {
    throw new Error('Uploaded file public URL could not be resolved.');
  }

  await writeSupabaseAudit('UPLOAD_MEDIA_FILE', 'storage', objectPath, `Uploaded ${file.name} (${file.type})`);
  return {
    url: data.publicUrl,
    filename: objectPath,
    mimeType: file.type,
    size: file.size,
  };
}
