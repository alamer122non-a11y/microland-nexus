import { SUPABASE_STORAGE_BUCKET, supabase } from '../lib/supabase';
import {
  EMPTY_ESPORTS_PROFILE,
  EMPTY_LEADERSHIP_PROFILE,
  EMPTY_SITE_SETTINGS,
  EVENT_CATEGORIES,
  audioCourseRegistrationSchema,
  audioRegistrantLoginSchema,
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
import { normalizeUploadMimeType } from '../utils/courseMedia';
import type {
  AchievementRecord,
  AdminRole,
  AdminRoleRecord,
  AudioApprovalStatus,
  AudioCourse,
  AudioCourseRegistration,
  AudioRegistrantAccessErrorCode,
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
  EventAgendaItem,
  EventAttachment,
  EventCategoryItem,
  EventConferenceAccessResponse,
  EventConferenceLink,
  EventPaper,
  EventRegistration,
  EventRegistrationWithAccess,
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

async function getSupabaseActorContext(): Promise<{
  authUid: string;
  adminId: string | null;
  email: string;
}> {
  const sb = requireSupabase();
  const {
    data: { session },
  } = await sb.auth.getSession();
  if (!session?.user) {
    throw new Error('No active staff session. Please sign in again.');
  }

  const { data: staffRow, error } = await sb
    .from('admin_users')
    .select('id')
    .eq('auth_uid', session.user.id)
    .is('deleted_at', null)
    .maybeSingle();

  if (error) {
    throw new Error(`Unable to resolve staff profile: ${error.message}`);
  }

  return {
    authUid: session.user.id,
    adminId: (staffRow?.id as string | undefined) || null,
    email: session.user.email || '',
  };
}

async function getExistingRow(table: string, id: string | undefined): Promise<Record<string, any> | null> {
  if (!id) return null;
  const sb = requireSupabase();
  const { data, error } = await sb.from(table).select('*').eq('id', id).maybeSingle();
  if (error) throw new Error(error.message);
  return (data as Record<string, any> | null) || null;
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

function mapEventConferenceLinkRow(row: Record<string, any>): EventConferenceLink {
  return {
    id: String(row.id || ''),
    eventId: String(row.eventId ?? row.event_id ?? ''),
    label: String(row.label || ''),
    url: String(row.url || ''),
    isActive: Boolean(row.isActive ?? row.is_active ?? false),
    revokedAt: row.revokedAt ?? row.revoked_at ?? null,
    createdBy: row.createdBy ?? row.created_by ?? undefined,
    createdAt: row.createdAt ?? row.created_at ?? undefined,
    updatedAt: row.updatedAt ?? row.updated_at ?? undefined,
  };
}

function mapEventRegistrationWithAccess(row: Record<string, any>): EventRegistrationWithAccess {
  const registration = mapEventRegistrationRow(row);
  return {
    ...registration,
    conferenceUrl: String(row.conferenceUrl ?? row.conference_url ?? ''),
    conferenceLabel: String(row.conferenceLabel ?? row.conference_label ?? ''),
    conferenceLinkManaged: Boolean(row.conferenceLinkManaged ?? row.conference_link_managed ?? false),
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
  const passwordSetAt = row.passwordSetAt ?? row.password_set_at ?? undefined;
  return {
    id: row.id,
    registrationCode: row.registrationCode ?? row.registration_code ?? '',
    fullName: row.fullName ?? row.full_name ?? '',
    email: row.email ?? '',
    phone: row.phone ?? '',
    organization: row.organization ?? '',
    city: row.city ?? '',
    courseId: row.courseId ?? row.course_id ?? '',
    courseInterest: row.courseInterest ?? row.course_interest ?? '',
    notes: row.notes ?? '',
    status: (row.status || 'Active') as AudioRegistrationStatus,
    approvalStatus: (row.approvalStatus ?? row.approval_status ?? 'Pending') as AudioApprovalStatus,
    approvedAt: row.approvedAt ?? row.approved_at ?? undefined,
    approvedBy: row.approvedBy ?? row.approved_by ?? undefined,
    passwordSetAt: passwordSetAt || undefined,
    hasPassword: Boolean(row.hasPassword ?? passwordSetAt),
    createdAt: row.createdAt ?? row.created_at,
    updatedAt: row.updatedAt ?? row.updated_at,
  };
}

function normalizeAudioCourse(raw: any): AudioCourse {
  return {
    ...(raw || {}),
    id: String(raw?.id || ''),
    code: String(raw?.code || ''),
    categoryEn: String(raw?.categoryEn || ''),
    categoryAr: String(raw?.categoryAr || ''),
    titleEn: String(raw?.titleEn || ''),
    titleAr: String(raw?.titleAr || ''),
    descriptionEn: String(raw?.descriptionEn || ''),
    descriptionAr: String(raw?.descriptionAr || ''),
    instructorEn: String(raw?.instructorEn || ''),
    instructorAr: String(raw?.instructorAr || ''),
    entityEn: String(raw?.entityEn || ''),
    entityAr: String(raw?.entityAr || ''),
    totalDurationLabel: String(raw?.totalDurationLabel || ''),
    episodes: Array.isArray(raw?.episodes) ? raw.episodes : [],
    resources: Array.isArray(raw?.resources) ? raw.resources : undefined,
  } as AudioCourse;
}

function mapPublicCatalogCourse(row: Record<string, any>): AudioCourse {
  return {
    id: String(row?.id || ''),
    code: String(row?.code || ''),
    categoryEn: String(row?.categoryEn || ''),
    categoryAr: String(row?.categoryAr || ''),
    titleEn: String(row?.titleEn || ''),
    titleAr: String(row?.titleAr || ''),
    descriptionEn: String(row?.descriptionEn || ''),
    descriptionAr: String(row?.descriptionAr || ''),
    instructorEn: String(row?.instructorEn || ''),
    instructorAr: String(row?.instructorAr || ''),
    entityEn: String(row?.entityEn || ''),
    entityAr: String(row?.entityAr || ''),
    totalDurationLabel: String(row?.totalDurationLabel || ''),
    episodeCount: Number(row?.episodeCount || 0),
    episodes: [],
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
  try {
    const actor = await getSupabaseActorContext();
    const { error } = await sb.from('admin_activity_logs').insert({
      id: `log-${crypto.randomUUID().slice(0, 12)}`,
      actor_id: actor.adminId,
      actor_email: actor.email || 'staff@microland.org',
      action,
      entity_type: entityType,
      entity_id: entityId,
      summary,
    });
    if (error) {
      console.warn(`[audit] Failed to record ${action}: ${error.message}`);
    }
  } catch (err) {
    console.warn(`[audit] Failed to record ${action}:`, err);
  }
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
    audioCatalogRes,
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
    sb.rpc('get_public_audio_courses_catalog'),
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

  let audioCourses: AudioCourse[] = [];
  if (!audioCatalogRes.error && Array.isArray(audioCatalogRes.data)) {
    audioCourses = (audioCatalogRes.data as Array<Record<string, any>>).map(mapPublicCatalogCourse);
  } else {
    // Pre-migration fallback (before get_public_audio_courses_catalog exists).
    audioCourses = ((blobMap.get('audio_courses') as AudioCourse[] | undefined) || []).map(
      (course) => ({
        ...course,
        episodeCount: Array.isArray(course.episodes) ? course.episodes.length : 0,
        episodes: [],
        resources: undefined,
      }),
    );
  }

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
    audioCourses,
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
}): Promise<EventRegistrationWithAccess> {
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
  return mapEventRegistrationWithAccess((data || {}) as Record<string, any>);
}

export async function fetchSupabaseEventConferenceAccess(
  eventId: string,
  registrationCode: string,
): Promise<EventConferenceAccessResponse> {
  const sb = requireSupabase();
  const { data, error } = await sb.rpc('get_event_conference_access', {
    p_event_id: eventId,
    p_registration_code: registrationCode,
  });
  if (error) throw new Error(error.message);
  const raw = (data || {}) as Record<string, any>;
  return {
    ok: Boolean(raw.ok),
    registrationCode: raw.registrationCode ?? raw.registration_code ?? undefined,
    conferenceUrl: String(raw.conferenceUrl ?? raw.conference_url ?? ''),
    conferenceLabel: String(raw.conferenceLabel ?? raw.conference_label ?? ''),
    conferenceLinkManaged: Boolean(raw.conferenceLinkManaged ?? raw.conference_link_managed ?? false),
  };
}

export async function fetchSupabaseEventConferenceLinks(eventId: string): Promise<EventConferenceLink[]> {
  const sb = requireSupabase();
  const { data, error } = await sb.rpc('admin_list_event_conference_links', {
    p_event_id: eventId,
  });
  if (error) throw new Error(error.message);
  const rows = Array.isArray(data) ? data : [];
  return rows.map((row) => mapEventConferenceLinkRow((row || {}) as Record<string, any>));
}

export async function createSupabaseEventConferenceLink(payload: {
  eventId: string;
  url: string;
  label?: string;
  activate?: boolean;
}): Promise<EventConferenceLink> {
  const sb = requireSupabase();
  const { data, error } = await sb.rpc('admin_create_event_conference_link', {
    p_event_id: payload.eventId,
    p_url: payload.url,
    p_label: payload.label || '',
    p_activate: payload.activate !== false,
  });
  if (error) throw new Error(error.message);
  return mapEventConferenceLinkRow((data || {}) as Record<string, any>);
}

export async function activateSupabaseEventConferenceLink(linkId: string): Promise<EventConferenceLink> {
  const sb = requireSupabase();
  const { data, error } = await sb.rpc('admin_activate_event_conference_link', {
    p_link_id: linkId,
  });
  if (error) throw new Error(error.message);
  return mapEventConferenceLinkRow((data || {}) as Record<string, any>);
}

export async function revokeSupabaseEventConferenceLink(linkId: string): Promise<EventConferenceLink> {
  const sb = requireSupabase();
  const { data, error } = await sb.rpc('admin_revoke_event_conference_link', {
    p_link_id: linkId,
  });
  if (error) throw new Error(error.message);
  return mapEventConferenceLinkRow((data || {}) as Record<string, any>);
}

export async function deleteSupabaseEventConferenceLink(linkId: string): Promise<void> {
  const sb = requireSupabase();
  const { error } = await sb.rpc('admin_delete_event_conference_link', {
    p_link_id: linkId,
  });
  if (error) throw new Error(error.message);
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
  courseId: string;
  courseInterest: string;
  notes?: string;
}): Promise<AudioCourseRegistration> {
  const sb = requireSupabase();
  const parsed = audioCourseRegistrationSchema.parse(payload);
  const code = generateTrackingCode('AUD');
  const id = `aud-${crypto.randomUUID().slice(0, 10)}`;

  const { data, error } = await sb.rpc('register_audio_course', {
    p_id: id,
    p_registration_code: code,
    p_full_name: parsed.fullName,
    p_email: parsed.email.trim().toLowerCase(),
    p_phone: parsed.phone,
    p_organization: parsed.organization || '',
    p_city: parsed.city || '',
    p_course_id: parsed.courseId,
    p_notes: parsed.notes || '',
  });

  if (error) {
    if (/EMAIL_ALREADY_REGISTERED/i.test(error.message)) {
      throw new Error('EMAIL_ALREADY_REGISTERED');
    }
    if (/AUDIO_COURSE_NOT_FOUND/i.test(error.message)) {
      throw new Error('AUDIO_COURSE_NOT_FOUND');
    }
    if (/register_audio_course|schema cache/i.test(error.message)) {
      throw new Error(
        'Audio course registration service is not ready yet. Apply the latest Supabase access-control SQL migration first.',
      );
    }
    throw new Error(error.message);
  }

  if (!data || typeof data !== 'object') {
    throw new Error('Audio course registration returned an empty response.');
  }
  return mapAudioRegistrationRow(data as Record<string, any>);
}

export async function loginSupabaseAudioRegistrant(
  identifier: string,
  password: string,
): Promise<AudioRegistrantLoginResponse> {
  const sb = requireSupabase();
  const parsed = audioRegistrantLoginSchema.safeParse({ identifier, password });
  if (!parsed.success) return { ok: false, code: 'INVALID' };
  const { data, error } = await sb.rpc('audio_registrant_login', {
    p_identifier: parsed.data.identifier,
    p_password: parsed.data.password,
  });
  if (error) {
    if (/audio_registrant_login|schema cache/i.test(error.message)) {
      throw new Error(
        'Registrant login service is not ready yet. Apply the latest Supabase access-control SQL migration first.',
      );
    }
    throw new Error(error.message);
  }
  const payload = (data || {}) as Record<string, any>;
  if (!payload.ok) {
    return {
      ok: false,
      code: ((payload.code as AudioRegistrantAccessErrorCode) || 'INVALID'),
    };
  }
  if (typeof payload.token !== 'string' || payload.token.length < 20) {
    return { ok: false, code: 'INVALID' };
  }
  const course = normalizeAudioCourse(payload.course);
  if (!course.id) {
    return { ok: false, code: 'NO_COURSE' };
  }
  return {
    ok: true,
    token: String(payload.token || ''),
    expiresAt: payload.expiresAt || payload.expires_at || undefined,
    registration: mapAudioRegistrationRow(payload.registration || {}),
    course,
  };
}

export async function fetchSupabaseAudioRegistrantSession(
  token: string,
): Promise<AudioRegistrantSessionResponse> {
  const sb = requireSupabase();
  if (!token || token.length < 20) return { ok: false, code: 'UNAUTHORIZED' };
  const { data, error } = await sb.rpc('audio_registrant_me', { p_token: token });
  if (error) {
    if (/audio_registrant_me|schema cache/i.test(error.message)) {
      return { ok: false, code: 'UNAUTHORIZED' };
    }
    throw new Error(error.message);
  }
  const payload = (data || {}) as Record<string, any>;
  if (!payload.ok) {
    return {
      ok: false,
      code: ((payload.code as AudioRegistrantAccessErrorCode) || 'UNAUTHORIZED'),
    };
  }
  const course = normalizeAudioCourse(payload.course);
  if (!course.id) {
    return { ok: false, code: 'NO_COURSE' };
  }
  return {
    ok: true,
    registration: mapAudioRegistrationRow(payload.registration || {}),
    course,
  };
}

export async function logoutSupabaseAudioRegistrant(token: string): Promise<void> {
  const sb = requireSupabase();
  if (!token || token.length < 20) return;
  try {
    await sb.rpc('audio_registrant_logout', { p_token: token });
  } catch {
    // Local logout still proceeds even if the server call fails.
  }
}

export async function fetchSupabaseAudioRegistrations(): Promise<AudioCourseRegistration[]> {
  const sb = requireSupabase();
  const { data, error } = await sb
    .from('audio_course_registrations')
    .select('*')
    .is('deleted_at', null)
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return (data || []).map(mapAudioRegistrationRow);
}

export async function reviewSupabaseAudioRegistration(
  id: string,
  action: AudioRegistrantReviewAction,
  options: { password?: string; courseId?: string; notes?: string } = {},
): Promise<{ registration: AudioCourseRegistration; password?: string }> {
  const sb = requireSupabase();
  const { data, error } = await sb.rpc('admin_review_audio_registration', {
    p_id: id,
    p_action: action,
    p_password: options.password?.trim() || null,
    p_course_id: options.courseId?.trim() || null,
    p_notes: typeof options.notes === 'string' ? options.notes : null,
  });
  if (error) {
    if (/PASSWORD_TOO_SHORT/.test(error.message)) {
      throw new Error('Password must be at least 6 characters long.');
    }
    if (/FORBIDDEN/.test(error.message)) {
      throw new Error('You do not have permission to review audio course registrations.');
    }
    throw new Error(error.message);
  }
  const payload = (data || {}) as Record<string, any>;
  if (!payload.ok) {
    if (payload.code === 'NOT_FOUND') throw new Error('Registration not found.');
    if (payload.code === 'COURSE_NOT_FOUND') throw new Error('Selected course was not found.');
    if (payload.code === 'COURSE_REQUIRED') throw new Error('Please select a course before approving.');
    if (payload.code === 'NOT_APPROVED') throw new Error('Registrant is not approved yet.');
    throw new Error(String(payload.code || 'Unable to review registration.'));
  }
  return {
    registration: mapAudioRegistrationRow(payload.registration || {}),
    password: typeof payload.password === 'string' && payload.password ? payload.password : undefined,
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
  if (error) {
    throw new Error(`Unable to verify staff session: ${error.message}`);
  }
  if (!data) return null;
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

  let staff: StaffUserSession | null = null;
  try {
    staff = await getSupabaseStaffSession();
  } catch (err) {
    await sb.auth.signOut().catch(() => null);
    throw err;
  }
  if (!staff) {
    await sb.auth.signOut().catch(() => null);
    throw new Error(
      'Authenticated account does not hold an active administrative role. Ensure the email is pre-authorized in Admin Users and confirmed in Supabase Auth.',
    );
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
  const failedQueries = [
    ['cms_blobs', blobsRes],
    ['news', newsRes],
    ['events', eventsRes],
    ['event_speakers', speakersRes],
    ['event_sponsors', sponsorsRes],
    ['media_library', mediaRes],
    ['leadership_profiles', leadershipRes],
    ['achievements', achievementsRes],
    ['team_members', teamRes],
    ['press_coverage', pressRes],
    ['event_categories', categoriesRes],
    ['esports_profile', esportsProfileRes],
    ['esports_entities', esportsEntitiesRes],
    ['online_courses', onlineCoursesRes],
    ['online_course_rooms', onlineRoomsRes],
    ['event_registrations', registrationsRes],
    ['contact_messages', messagesRes],
    ['audio_course_registrations', audioRegsRes],
    ['online_course_registrations', onlineRegsRes],
    ['admin_users', adminsRes],
    ['admin_roles', rolesRes],
    ['admin_activity_logs', logsRes],
  ]
    .filter(([, res]) => Boolean((res as { error?: { message?: string } | null }).error))
    .map(([name, res]) => {
      const err = (res as { error?: { message?: string } }).error;
      return `${name}: ${err?.message || 'query failed'}`;
    });

  if (failedQueries.length > 0) {
    throw new Error(`Unable to load admin workspace. ${failedQueries.join(' | ')}`);
  }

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
  const actor = await getSupabaseActorContext();
  const actorId = actor.adminId || actor.authUid;
  const existing = await getExistingRow('events', payload.id);
  const id = payload.id || `ev-${crypto.randomUUID().slice(0, 10)}`;
  const slug = payload.slug || existing?.slug || createSlug(payload.titleEn || payload.titleAr || id, 'event');

  const row = {
    id,
    slug,
    section: payload.section ?? existing?.section ?? 'micro_land_conferences',
    title_en: payload.titleEn ?? existing?.title_en ?? '',
    title_ar: payload.titleAr ?? existing?.title_ar ?? '',
    description_en: payload.descriptionEn ?? existing?.description_en ?? '',
    description_ar: payload.descriptionAr ?? existing?.description_ar ?? '',
    event_type: payload.eventType ?? existing?.event_type ?? 'Conference',
    category_slug: payload.categorySlug ?? existing?.category_slug ?? 'conferences',
    is_conference: payload.isConference ?? existing?.is_conference ?? false,
    cover_image: payload.coverImage ?? existing?.cover_image ?? '',
    gallery: payload.gallery ?? existing?.gallery ?? [],
    video_url: payload.videoUrl ?? existing?.video_url ?? '',
    livestream_url: payload.livestreamUrl ?? existing?.livestream_url ?? '',
    event_date: payload.eventDate ?? existing?.event_date ?? new Date().toISOString().slice(0, 10),
    display_date_en: payload.displayDateEn ?? existing?.display_date_en ?? '',
    display_date_ar: payload.displayDateAr ?? existing?.display_date_ar ?? '',
    start_time: payload.startTime ?? existing?.start_time ?? '09:00',
    end_time: payload.endTime ?? existing?.end_time ?? '17:00',
    location_en: payload.locationEn ?? existing?.location_en ?? '',
    location_ar: payload.locationAr ?? existing?.location_ar ?? '',
    map_url: payload.mapUrl ?? existing?.map_url ?? '',
    organizer_en: payload.organizerEn ?? existing?.organizer_en ?? 'MicroLand Group',
    organizer_ar: payload.organizerAr ?? existing?.organizer_ar ?? 'مجموعة مايكرولاند',
    // Preserve agenda when a caller (e.g. wizard) does not submit it.
    agenda: payload.agenda ?? existing?.agenda ?? [],
    papers: payload.papers ?? existing?.papers ?? [],
    attachments: payload.attachments ?? existing?.attachments ?? [],
    outcomes_en: payload.outcomesEn ?? existing?.outcomes_en ?? '',
    outcomes_ar: payload.outcomesAr ?? existing?.outcomes_ar ?? '',
    recommendations_en: payload.recommendationsEn ?? existing?.recommendations_en ?? '',
    recommendations_ar: payload.recommendationsAr ?? existing?.recommendations_ar ?? '',
    capacity: payload.capacity !== undefined ? Number(payload.capacity) : existing?.capacity ?? 200,
    status: payload.status ?? existing?.status ?? 'Upcoming',
    scheduled_at: payload.scheduledAt !== undefined ? payload.scheduledAt || null : existing?.scheduled_at ?? null,
    is_hidden: payload.isHidden ?? existing?.is_hidden ?? false,
    created_by: existing?.created_by || actorId,
    updated_by: actorId,
    deleted_at: null,
  };

  const { data, error } = await sb.from('events').upsert(row).select('*').single();
  if (error) throw new Error(error.message);

  // Sync speakers/sponsors when supplied via the event wizard or edit form.
  if (Array.isArray(payload.speakers)) {
    const keepIds = new Set<string>();
    for (const sp of payload.speakers) {
      const spId = sp.id || `spk-${crypto.randomUUID().slice(0, 8)}`;
      keepIds.add(spId);
      const { error: spError } = await sb.from('event_speakers').upsert({
        id: spId,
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
      if (spError) {
        throw new Error(`Event saved, but syncing speakers failed: ${spError.message}`);
      }
    }
    let removeQuery = sb
      .from('event_speakers')
      .update({ deleted_at: new Date().toISOString() })
      .eq('event_id', id)
      .is('deleted_at', null);
    if (keepIds.size > 0) {
      removeQuery = removeQuery.not('id', 'in', `(${Array.from(keepIds).join(',')})`);
    }
    const { error: removeError } = await removeQuery;
    if (removeError) {
      throw new Error(`Event saved, but removing old speakers failed: ${removeError.message}`);
    }
  }
  if (Array.isArray(payload.sponsors)) {
    const keepIds = new Set<string>();
    for (const s of payload.sponsors) {
      const spnId = s.id || `spn-${crypto.randomUUID().slice(0, 8)}`;
      keepIds.add(spnId);
      const { error: spError } = await sb.from('event_sponsors').upsert({
        id: spnId,
        event_id: id,
        name_en: s.nameEn,
        name_ar: s.nameAr,
        tier_en: s.tierEn || '',
        tier_ar: s.tierAr || '',
        website_url: s.websiteUrl || '',
        logo_url: s.logoUrl || '',
        deleted_at: null,
      });
      if (spError) {
        throw new Error(`Event saved, but syncing sponsors failed: ${spError.message}`);
      }
    }
    let removeQuery = sb
      .from('event_sponsors')
      .update({ deleted_at: new Date().toISOString() })
      .eq('event_id', id)
      .is('deleted_at', null);
    if (keepIds.size > 0) {
      removeQuery = removeQuery.not('id', 'in', `(${Array.from(keepIds).join(',')})`);
    }
    const { error: removeError } = await removeQuery;
    if (removeError) {
      throw new Error(`Event saved, but removing old sponsors failed: ${removeError.message}`);
    }
  }

  await writeSupabaseAudit(existing ? 'UPDATE_EVENT' : 'CREATE_EVENT', 'events', id, `Saved event: ${row.title_en}`);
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
  const actor = await getSupabaseActorContext();
  const actorId = actor.adminId || actor.authUid;
  const existing = await getExistingRow('news', payload.id);
  const id = payload.id || `news-${crypto.randomUUID().slice(0, 10)}`;
  const slug = payload.slug || existing?.slug || createSlug(payload.titleEn || payload.titleAr || id, 'news');

  const row = {
    id,
    slug,
    section: payload.section ?? existing?.section ?? 'micro_land_group',
    title_en: payload.titleEn ?? existing?.title_en ?? '',
    title_ar: payload.titleAr ?? existing?.title_ar ?? '',
    subtitle_en: payload.subtitleEn ?? existing?.subtitle_en ?? '',
    subtitle_ar: payload.subtitleAr ?? existing?.subtitle_ar ?? '',
    content_en: payload.contentEn ?? existing?.content_en ?? '',
    content_ar: payload.contentAr ?? existing?.content_ar ?? '',
    content_type: payload.contentType ?? existing?.content_type ?? 'Group News',
    category_en: payload.categoryEn ?? existing?.category_en ?? 'Corporate',
    category_ar: payload.categoryAr ?? existing?.category_ar ?? 'المجموعة',
    cover_image: payload.coverImage ?? existing?.cover_image ?? '',
    gallery: payload.gallery ?? existing?.gallery ?? [],
    video_url: payload.videoUrl ?? existing?.video_url ?? '',
    author_id: existing?.author_id ?? null,
    author_name: payload.authorName ?? existing?.author_name ?? 'MicroLand Editorial',
    tags: payload.tags ?? existing?.tags ?? [],
    seo_title: payload.seoTitle ?? existing?.seo_title ?? '',
    seo_description: payload.seoDescription ?? existing?.seo_description ?? '',
    status: payload.status ?? existing?.status ?? 'Published',
    published_at: payload.publishedAt || existing?.published_at || new Date().toISOString().slice(0, 10),
    scheduled_at: payload.scheduledAt !== undefined ? payload.scheduledAt || null : existing?.scheduled_at ?? null,
    is_hidden: payload.isHidden ?? existing?.is_hidden ?? false,
    created_by: existing?.created_by || actorId,
    updated_by: actorId,
    deleted_at: null,
  };

  const { data, error } = await sb.from('news').upsert(row).select('*').single();
  if (error) throw new Error(error.message);
  await writeSupabaseAudit(existing ? 'UPDATE_NEWS' : 'CREATE_NEWS', 'news', id, `Saved news: ${row.title_en}`);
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
  await writeSupabaseAudit('DELETE_SPEAKER', 'event_speakers', id, `Archived speaker ${id}`);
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
  await writeSupabaseAudit('DELETE_SPONSOR', 'event_sponsors', id, `Archived sponsor ${id}`);
}

export async function saveSupabaseMedia(payload: Partial<MediaAsset>): Promise<MediaAsset> {
  const sb = requireSupabase();
  const actor = await getSupabaseActorContext();
  const actorId = actor.adminId || actor.authUid;
  const existing = await getExistingRow('media_library', payload.id);
  const id = payload.id || `med-${crypto.randomUUID().slice(0, 10)}`;
  const { data, error } = await sb
    .from('media_library')
    .upsert({
      id,
      album_id: payload.albumId ?? existing?.album_id ?? null,
      event_id: payload.eventId !== undefined ? payload.eventId || null : existing?.event_id ?? null,
      section: payload.section ?? existing?.section ?? 'micro_land_group',
      title_en: payload.titleEn ?? existing?.title_en ?? '',
      title_ar: payload.titleAr ?? existing?.title_ar ?? '',
      caption_en: payload.captionEn ?? existing?.caption_en ?? '',
      caption_ar: payload.captionAr ?? existing?.caption_ar ?? '',
      media_type: payload.mediaType ?? existing?.media_type ?? 'image',
      category: payload.category ?? existing?.category ?? 'Conferences',
      url: payload.url ?? existing?.url ?? '',
      is_primary: payload.isPrimary ?? existing?.is_primary ?? false,
      created_by: existing?.created_by || actorId,
      updated_by: actorId,
      deleted_at: null,
    })
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  await writeSupabaseAudit(existing ? 'UPDATE_MEDIA' : 'CREATE_MEDIA', 'media_library', id, `Saved media ${payload.titleEn}`);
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
  const actor = await getSupabaseActorContext();
  const actorId = actor.adminId || actor.authUid;
  const existing = await getExistingRow('leadership_profiles', payload.id || 'nizar-hassan');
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
      created_by: existing?.created_by || actorId,
      updated_by: actorId,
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
  const actor = await getSupabaseActorContext();
  const actorId = actor.adminId || actor.authUid;
  const existing = await getExistingRow('achievements', payload.id);
  const id = payload.id || `ach-${crypto.randomUUID().slice(0, 10)}`;
  const { data, error } = await sb
    .from('achievements')
    .upsert({
      id,
      section: payload.section ?? existing?.section ?? 'micro_land_group',
      title_en: payload.titleEn ?? existing?.title_en ?? '',
      title_ar: payload.titleAr ?? existing?.title_ar ?? '',
      year_label: payload.yearLabel ?? existing?.year_label ?? '2026',
      category_en: payload.categoryEn ?? existing?.category_en ?? 'Achievement',
      category_ar: payload.categoryAr ?? existing?.category_ar ?? 'إنجاز',
      metric_value: payload.metricValue ?? existing?.metric_value ?? '',
      description_en: payload.descriptionEn ?? existing?.description_en ?? '',
      description_ar: payload.descriptionAr ?? existing?.description_ar ?? '',
      source_note_en: payload.sourceNoteEn ?? existing?.source_note_en ?? '',
      source_note_ar: payload.sourceNoteAr ?? existing?.source_note_ar ?? '',
      status: payload.status ?? existing?.status ?? 'Published',
      created_by: existing?.created_by || actorId,
      updated_by: actorId,
      deleted_at: null,
    })
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  await writeSupabaseAudit(existing ? 'UPDATE_ACHIEVEMENT' : 'CREATE_ACHIEVEMENT', 'achievements', id, `Saved achievement ${payload.titleEn}`);
  return mapAchievementRow(data);
}

export async function deleteSupabaseAchievement(id: string): Promise<void> {
  const sb = requireSupabase();
  const { error } = await sb.from('achievements').update({ deleted_at: new Date().toISOString() }).eq('id', id);
  if (error) throw new Error(error.message);
  await writeSupabaseAudit('DELETE_ACHIEVEMENT', 'achievements', id, `Archived achievement ${id}`);
}

export async function saveSupabaseTeamMember(payload: Partial<TeamMember>): Promise<TeamMember> {
  const sb = requireSupabase();
  const actor = await getSupabaseActorContext();
  const actorId = actor.adminId || actor.authUid;
  const existing = await getExistingRow('team_members', payload.id);
  const id = payload.id || `team-${crypto.randomUUID().slice(0, 10)}`;
  const { data, error } = await sb
    .from('team_members')
    .upsert({
      id,
      name_en: payload.nameEn ?? existing?.name_en ?? '',
      name_ar: payload.nameAr ?? existing?.name_ar ?? '',
      role_en: payload.roleEn ?? existing?.role_en ?? '',
      role_ar: payload.roleAr ?? existing?.role_ar ?? '',
      department_en: payload.departmentEn ?? existing?.department_en ?? '',
      department_ar: payload.departmentAr ?? existing?.department_ar ?? '',
      bio_en: payload.bioEn ?? existing?.bio_en ?? '',
      bio_ar: payload.bioAr ?? existing?.bio_ar ?? '',
      photo_url: payload.photoUrl ?? existing?.photo_url ?? '',
      display_order: payload.displayOrder !== undefined ? Number(payload.displayOrder) : existing?.display_order ?? 1,
      is_active: payload.isActive ?? existing?.is_active ?? true,
      created_by: existing?.created_by || actorId,
      updated_by: actorId,
      deleted_at: null,
    })
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  await writeSupabaseAudit(existing ? 'UPDATE_TEAM' : 'CREATE_TEAM', 'team_members', id, `Saved team member ${payload.nameEn}`);
  return mapTeamRow(data);
}

export async function deleteSupabaseTeamMember(id: string): Promise<void> {
  const sb = requireSupabase();
  const { error } = await sb.from('team_members').update({ deleted_at: new Date().toISOString() }).eq('id', id);
  if (error) throw new Error(error.message);
  await writeSupabaseAudit('DELETE_TEAM', 'team_members', id, `Archived team member ${id}`);
}

export async function saveSupabasePress(payload: Partial<PressCoverageItem>): Promise<PressCoverageItem> {
  const sb = requireSupabase();
  const actor = await getSupabaseActorContext();
  const actorId = actor.adminId || actor.authUid;
  const existing = await getExistingRow('press_coverage', payload.id);
  const id = payload.id || `prs-${crypto.randomUUID().slice(0, 10)}`;
  const { data, error } = await sb
    .from('press_coverage')
    .upsert({
      id,
      event_id: payload.eventId !== undefined ? payload.eventId || null : existing?.event_id ?? null,
      section: payload.section ?? existing?.section ?? 'micro_land_group',
      title_en: payload.titleEn ?? existing?.title_en ?? '',
      title_ar: payload.titleAr ?? existing?.title_ar ?? '',
      outlet_en: payload.outletEn ?? existing?.outlet_en ?? '',
      outlet_ar: payload.outletAr ?? existing?.outlet_ar ?? '',
      published_date: payload.publishedDate ?? existing?.published_date ?? new Date().toISOString().slice(0, 10),
      summary_en: payload.summaryEn ?? existing?.summary_en ?? '',
      summary_ar: payload.summaryAr ?? existing?.summary_ar ?? '',
      article_url: payload.articleUrl ?? existing?.article_url ?? '',
      image_url: payload.imageUrl ?? existing?.image_url ?? '',
      is_published: payload.isPublished ?? existing?.is_published ?? true,
      created_by: existing?.created_by || actorId,
      updated_by: actorId,
      deleted_at: null,
    })
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  await writeSupabaseAudit(existing ? 'UPDATE_PRESS' : 'CREATE_PRESS', 'press_coverage', id, `Saved press ${payload.titleEn}`);
  return mapPressRow(data);
}

export async function deleteSupabasePress(id: string): Promise<void> {
  const sb = requireSupabase();
  const { error } = await sb.from('press_coverage').update({ deleted_at: new Date().toISOString() }).eq('id', id);
  if (error) throw new Error(error.message);
  await writeSupabaseAudit('DELETE_PRESS', 'press_coverage', id, `Archived press item ${id}`);
}

export async function saveSupabaseBlob(
  key: 'site_settings' | 'domains' | 'projects' | 'partners' | 'group_entities' | 'audio_courses',
  value: unknown,
): Promise<void> {
  const sb = requireSupabase();
  if (key === 'audio_courses') {
    const { error: rpcError } = await sb.rpc('admin_save_audio_courses', { p_courses: value });
    if (!rpcError) {
      await writeSupabaseAudit('UPDATE_BLOB', 'cms_blobs', key, `Updated ${key}`);
      return;
    }
    const rpcMissing =
      rpcError.code === 'PGRST202' ||
      rpcError.code === '404' ||
      /could not find the function|function .* does not exist/i.test(rpcError.message || '');
    if (!rpcMissing) {
      const message = /row-level security|permission denied/i.test(rpcError.message || '')
        ? 'ليس لحساب المشرف الحالي صلاحية حفظ الدورات المسموعة. طبّق ملف supabase/fixes/20261229_audio_courses_admin_write.sql في Supabase SQL Editor.'
        : rpcError.message;
      throw new Error(message);
    }
    // Fallback for databases that have not applied 20261229_audio_courses_admin_write.sql yet.
  }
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
  const actor = await getSupabaseActorContext();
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
      updated_by: actor.adminId || actor.authUid,
    })
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  await writeSupabaseAudit('UPDATE_ESPORTS_PROFILE', 'esports_profile', data.id, `Updated academy & club profile`);
  return mapEsportsProfileRow(data);
}

export async function saveSupabaseEsportsEntity(payload: Partial<EsportsEntityItem>): Promise<EsportsEntityItem> {
  const sb = requireSupabase();
  const actor = await getSupabaseActorContext();
  const actorId = actor.adminId || actor.authUid;
  const existing = await getExistingRow('esports_entities', payload.id);
  const parsed = esportsEntitySchema.parse({
    ...payload,
    metadata: payload.metadata ?? existing?.metadata ?? {},
    displayOrder: payload.displayOrder ?? existing?.display_order ?? 1,
  });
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
      created_by: existing?.created_by || actorId,
      updated_by: actorId,
      deleted_at: null,
    })
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  await writeSupabaseAudit(existing ? 'UPDATE_ESPORTS_ENTITY' : 'CREATE_ESPORTS_ENTITY', 'esports_entities', id, `Saved ${parsed.entityType}: ${parsed.titleEn}`);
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

export async function deleteSupabaseContactMessage(id: string): Promise<void> {
  const sb = requireSupabase();
  const { error } = await sb
    .from('contact_messages')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', id);
  if (error) throw new Error(error.message);
  await writeSupabaseAudit('DELETE_MESSAGE', 'contact_messages', id, `Archived inquiry ${id}`);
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
  const actor = await getSupabaseActorContext();
  const actorId = actor.adminId || actor.authUid;
  const parsed = onlineCourseSchema.parse(payload);
  const existingCourse = await getExistingRow('online_courses', parsed.id);
  let previousRoom: Record<string, any> | null = null;
  if (parsed.id) {
    const { data: roomData, error: roomLookupError } = await sb
      .from('online_course_rooms')
      .select('*')
      .eq('course_id', parsed.id)
      .maybeSingle();
    if (roomLookupError) throw new Error(roomLookupError.message);
    previousRoom = (roomData as Record<string, any> | null) || null;
  }

  const id = parsed.id || `onl-${crypto.randomUUID().slice(0, 10)}`;
  const safeUrl = sanitizeMeetingUrl(parsed.meetingUrl);

  const courseValues = {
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
    created_by: existingCourse?.created_by || actorId,
    updated_by: actorId,
    deleted_at: null,
  };

  const { data: courseRow, error: courseError } = await sb
    .from('online_courses')
    .upsert(courseValues)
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

  if (roomError) {
    // Compensate so a failed room write never leaves a half-saved course.
    const rollbackProblems: string[] = [];
    if (existingCourse) {
      const { error: restoreCourseError } = await sb.from('online_courses').upsert(existingCourse);
      if (restoreCourseError) rollbackProblems.push(`course restore failed: ${restoreCourseError.message}`);
      if (previousRoom) {
        const { error: restoreRoomError } = await sb.from('online_course_rooms').upsert(previousRoom);
        if (restoreRoomError) rollbackProblems.push(`room restore failed: ${restoreRoomError.message}`);
      }
    } else {
      const { error: archiveError } = await sb
        .from('online_courses')
        .update({ deleted_at: new Date().toISOString() })
        .eq('id', id);
      if (archiveError) rollbackProblems.push(`new course cleanup failed: ${archiveError.message}`);
    }
    if (rollbackProblems.length > 0) {
      console.error('[online-courses] Rollback failed:', rollbackProblems);
      throw new Error(
        `Course room could not be saved and rollback was incomplete (${rollbackProblems.join('; ')}). Original error: ${roomError.message}`,
      );
    }
    throw new Error(`Course room could not be saved; changes were rolled back. ${roomError.message}`);
  }

  await writeSupabaseAudit(existingCourse ? 'UPDATE_ONLINE_COURSE' : 'CREATE_ONLINE_COURSE', 'online_courses', id, `Saved online course ${parsed.titleEn}`);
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

export async function createSupabaseStaffAccount(payload: {
  email: string;
  displayName: string;
  role: AdminRole;
  password: string;
}): Promise<AdminRoleRecord> {
  const sb = requireSupabase();
  const { data, error } = await sb.functions.invoke('admin-create-staff', {
    body: {
      email: payload.email.trim().toLowerCase(),
      displayName: payload.displayName.trim(),
      role: payload.role,
      password: payload.password,
    },
  });

  if (error) {
    let message = error.message || 'Unable to create staff account.';
    const context = (error as { context?: Response }).context;
    if (context && typeof context.json === 'function') {
      let serverMessage: string | undefined;
      try {
        const body = (await context.clone().json()) as { error?: string; message?: string };
        serverMessage = body?.error || body?.message;
      } catch {
        // Non-JSON error response (for example when the function is not deployed).
      }
      if (context.status === 404) {
        message =
          'Staff creation service is not deployed yet. Deploy the admin-create-staff Edge Function first.';
      } else if (serverMessage) {
        message = serverMessage;
      }
    }
    throw new Error(message);
  }

  if (!data || !data.user) {
    throw new Error(
      (data as { error?: string } | null)?.error || 'Staff creation service returned no user.',
    );
  }

  return data.user as AdminRoleRecord;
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

export const MAX_STORAGE_UPLOAD_BYTES = 100 * 1024 * 1024;

const STORAGE_MIME_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'video/mp4': 'mp4',
  'video/webm': 'webm',
  'audio/mpeg': 'mp3',
  'audio/mp3': 'mp3',
  'audio/wav': 'wav',
  'audio/x-wav': 'wav',
  'audio/mp4': 'm4a',
  'audio/x-m4a': 'm4a',
  'audio/aac': 'aac',
  'audio/ogg': 'ogg',
  'application/pdf': 'pdf',
  'application/vnd.ms-powerpoint': 'ppt',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'pptx',
};

export async function uploadSupabaseStorageFile(
  file: File,
): Promise<{ url: string; filename: string; mimeType: string; size: number }> {
  const sb = requireSupabase();
  const resolvedMime = normalizeUploadMimeType(file.name, file.type);
  if (!STORAGE_MIME_EXT[resolvedMime]) {
    throw new Error(
      'Unsupported file type. Allowed: JPEG, PNG, WEBP, MP4, WEBM, MP3, WAV, M4A, PDF, PPT, PPTX.',
    );
  }
  if (file.size > MAX_STORAGE_UPLOAD_BYTES) {
    throw new Error('File exceeds maximum allowed size of 100 MB.');
  }

  const nameExt = file.name.split('.').pop()?.toLowerCase().replace(/[^a-z0-9]/g, '') || '';
  const rawExt = STORAGE_MIME_EXT[resolvedMime] || nameExt || 'bin';
  const monthPrefix = new Date().toISOString().slice(0, 7);
  const objectPath = `uploads/${monthPrefix}/${crypto.randomUUID()}.${rawExt}`;

  const { error: uploadError } = await sb.storage.from(SUPABASE_STORAGE_BUCKET).upload(objectPath, file, {
    contentType: resolvedMime,
    cacheControl: '31536000',
    upsert: false,
  });
  if (uploadError) throw new Error(uploadError.message);

  const { data } = sb.storage.from(SUPABASE_STORAGE_BUCKET).getPublicUrl(objectPath);
  if (!data?.publicUrl) {
    throw new Error('Uploaded file public URL could not be resolved.');
  }

  await writeSupabaseAudit('UPLOAD_MEDIA_FILE', 'storage', objectPath, `Uploaded ${file.name} (${resolvedMime})`);
  return {
    url: data.publicUrl,
    filename: objectPath,
    mimeType: resolvedMime,
    size: file.size,
  };
}
