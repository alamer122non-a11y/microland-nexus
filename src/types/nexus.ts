export type Language = 'en' | 'ar';

export type PortalSection = 'micro_land_group' | 'sudan_esports' | 'micro_land_conferences';

export type AdminRole =
  | 'Platform Super Admin'
  | 'Micro Land Group Manager'
  | 'Sudan Esports Manager'
  | 'Conferences & Events Manager'
  | 'Content Editor'
  | 'Super Admin'
  | 'Content Manager'
  | 'Event Manager'
  | 'Administrator'
  | 'Editor'
  | 'Media Manager'
  | 'Events Manager'
  | 'Viewer';

export type EventCategorySlug =
  | 'conferences'
  | 'workshops'
  | 'training-courses'
  | 'festivals'
  | 'exhibitions'
  | 'competitions'
  | 'seminars'
  | 'community-initiatives'
  | 'tech-events';

export type NewsContentType =
  | 'Group News'
  | 'Official Announcement'
  | 'Initiative'
  | 'Achievement'
  | 'Report'
  | 'Article'
  | 'Tech News'
  | 'Partnership';

export type NewsStatus =
  | 'Draft'
  | 'Pending Review'
  | 'Published'
  | 'Scheduled'
  | 'Archived';

export type EventStatus =
  | 'Upcoming'
  | 'Ongoing'
  | 'Completed'
  | 'Postponed'
  | 'Cancelled'
  | 'Draft';

export type ProjectStatus = 'Active' | 'Completed' | 'Planned';

export type MessageType =
  | 'General Inquiry'
  | 'Collaboration Request'
  | 'Strategic Partnership'
  | 'Service Request'
  | 'Participation Invitation'
  | 'Media Inquiry'
  | 'Feedback';

export type MessageStatus = 'New' | 'In Progress' | 'Replied' | 'Closed';

export interface SiteSettings {
  id?: string;
  siteNameEn: string;
  siteNameAr: string;
  taglineEn: string;
  taglineAr: string;
  heroTitleEn: string;
  heroTitleAr: string;
  heroDescEn: string;
  heroDescAr: string;
  aboutEn: string;
  aboutAr: string;
  visionEn: string;
  visionAr: string;
  missionEn: string;
  missionAr: string;
  contactEmail: string;
  contactPhone: string;
  addressEn: string;
  addressAr: string;
  primaryColor: string;
  accentColor: string;
  seoTitle: string;
  seoDescription: string;
  socialLinks: {
    facebook?: string;
    linkedin?: string;
    x?: string;
    youtube?: string;
    github?: string;
  };
  stats: Array<{
    value: string;
    labelEn: string;
    labelAr: string;
  }>;
  updatedAt?: unknown;
}

export interface DomainItem {
  id: string;
  slug: string;
  section?: PortalSection;
  titleEn: string;
  titleAr: string;
  descriptionEn: string;
  descriptionAr: string;
  iconName: string;
  displayOrder: number;
  isActive: boolean;
  updatedAt?: unknown;
}

export interface NewsArticle {
  id: string;
  slug: string;
  section?: PortalSection;
  titleEn: string;
  titleAr: string;
  subtitleEn: string;
  subtitleAr: string;
  contentEn: string;
  contentAr: string;
  contentType: NewsContentType;
  categoryEn: string;
  categoryAr: string;
  coverImage: string;
  gallery?: string[];
  videoUrl?: string;
  authorName: string;
  tags?: string[];
  seoTitle?: string;
  seoDescription?: string;
  status: NewsStatus;
  publishedAt: string;
  scheduledAt?: string;
  isHidden?: boolean;
  createdBy?: string;
  updatedBy?: string;
  deletedAt?: string | null;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface EventSpeaker {
  id?: string;
  eventId?: string;
  nameEn: string;
  nameAr: string;
  roleEn: string;
  roleAr: string;
  organizationEn?: string;
  organizationAr?: string;
  bioEn?: string;
  bioAr?: string;
  photoUrl?: string;
  topicEn?: string;
  topicAr?: string;
}

export interface EventSponsor {
  id?: string;
  eventId?: string;
  nameEn: string;
  nameAr: string;
  tierEn?: string;
  tierAr?: string;
  websiteUrl?: string;
  logoUrl?: string;
}

export interface EventPaper {
  id?: string;
  titleEn: string;
  titleAr: string;
  authorEn?: string;
  authorAr?: string;
  abstractEn?: string;
  abstractAr?: string;
  pdfUrl?: string;
}

export interface EventAttachment {
  id?: string;
  titleEn: string;
  titleAr: string;
  fileUrl: string;
  fileType: 'pdf' | 'doc' | 'link';
}

export interface PressCoverageItem {
  id: string;
  eventId?: string;
  section?: PortalSection;
  titleEn: string;
  titleAr: string;
  outletEn: string;
  outletAr: string;
  publishedDate: string;
  summaryEn: string;
  summaryAr: string;
  articleUrl?: string;
  imageUrl?: string;
  isPublished?: boolean;
  deletedAt?: string | null;
}

export interface EventAgendaItem {
  time: string;
  titleEn: string;
  titleAr: string;
}

export interface EventCategoryItem {
  id: string;
  slug: EventCategorySlug;
  nameEn: string;
  nameAr: string;
  displayOrder: number;
}

export interface CorporateEvent {
  id: string;
  slug: string;
  section?: PortalSection;
  titleEn: string;
  titleAr: string;
  descriptionEn: string;
  descriptionAr: string;
  eventType: string;
  categorySlug?: EventCategorySlug | string;
  isConference?: boolean;
  coverImage: string;
  gallery?: string[];
  videoUrl?: string;
  livestreamUrl?: string;
  eventDate: string;
  displayDateEn?: string;
  displayDateAr?: string;
  startTime: string;
  endTime: string;
  locationEn: string;
  locationAr: string;
  mapUrl?: string;
  organizerEn: string;
  organizerAr: string;
  agenda?: EventAgendaItem[];
  speakers?: EventSpeaker[];
  sponsors?: EventSponsor[];
  papers?: EventPaper[];
  attachments?: EventAttachment[];
  pressCoverage?: PressCoverageItem[];
  outcomesEn?: string;
  outcomesAr?: string;
  recommendationsEn?: string;
  recommendationsAr?: string;
  capacity: number;
  registeredCount?: number;
  status: EventStatus;
  scheduledAt?: string;
  isHidden?: boolean;
  createdBy?: string;
  updatedBy?: string;
  deletedAt?: string | null;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface EventRegistration {
  id: string;
  eventId: string;
  eventTitle: string;
  section?: PortalSection;
  registrationCode: string;
  fullName: string;
  email: string;
  phone: string;
  organization: string;
  notes: string;
  status: 'Confirmed' | 'Pending' | 'Cancelled';
  createdAt?: unknown;
}

export interface EventConferenceAccess {
  conferenceUrl: string;
  conferenceLabel: string;
  conferenceLinkManaged: boolean;
}

export interface EventRegistrationWithAccess extends EventRegistration, EventConferenceAccess {}

export interface EventConferenceLink {
  id: string;
  eventId: string;
  label: string;
  url: string;
  isActive: boolean;
  revokedAt?: string | null;
  createdBy?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface EventConferenceAccessResponse {
  ok: boolean;
  registrationCode?: string;
  conferenceUrl?: string;
  conferenceLabel?: string;
  conferenceLinkManaged?: boolean;
}

export type AudioRegistrationStatus = 'Active' | 'Reviewed' | 'Archived';

export type AudioApprovalStatus = 'Pending' | 'Approved' | 'Rejected';

export type AudioRegistrantReviewAction = 'approve' | 'reject' | 'reset_password';

export interface AudioCourseRegistration {
  id: string;
  registrationCode: string;
  fullName: string;
  email: string;
  phone: string;
  organization: string;
  city: string;
  courseId: string;
  courseInterest: string;
  notes: string;
  status: AudioRegistrationStatus;
  approvalStatus: AudioApprovalStatus;
  approvedAt?: string;
  approvedBy?: string;
  passwordSetAt?: string;
  hasPassword?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export type AudioRegistrantAccessErrorCode =
  | 'INVALID'
  | 'PENDING'
  | 'REJECTED'
  | 'UNAUTHORIZED'
  | 'NO_COURSE';

export type AudioRegistrantLoginResponse =
  | {
      ok: true;
      token: string;
      expiresAt?: string;
      registration: AudioCourseRegistration;
      course: AudioCourse;
    }
  | { ok: false; code: AudioRegistrantAccessErrorCode };

export type AudioRegistrantSessionResponse =
  | {
      ok: true;
      registration: AudioCourseRegistration;
      course: AudioCourse;
    }
  | { ok: false; code: AudioRegistrantAccessErrorCode };

export type OnlinePlatform = 'Google Meet' | 'Zoom';

export type OnlineCourseStatus = 'Live Now' | 'Upcoming' | 'Recording Available' | 'Completed';

export interface OnlineCourse {
  id: string;
  code: string;
  platform: OnlinePlatform;
  titleEn: string;
  titleAr: string;
  categoryEn: string;
  categoryAr: string;
  instructorEn: string;
  instructorAr: string;
  entityEn: string;
  entityAr: string;
  sessionDate: string;
  timeLabel: string;
  durationHours: number;
  summaryEn: string;
  summaryAr: string;
  topicsEn: string[];
  topicsAr: string[];
  meetingUrl?: string;
  meetingPasscode?: string;
  hasMeetingLink?: boolean;
  status: OnlineCourseStatus;
  isHidden?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface OnlineCourseJoinDetails {
  courseId: string;
  platform: OnlinePlatform;
  meetingUrl: string;
  meetingPasscode: string;
  sessionDate: string;
  timeLabel: string;
}

export interface OnlineCourseRegistration {
  id: string;
  registrationCode: string;
  courseId: string;
  courseTitle: string;
  platform: OnlinePlatform;
  fullName: string;
  email: string;
  phone: string;
  organization: string;
  city: string;
  notes: string;
  status: 'Confirmed' | 'Pending' | 'Cancelled';
  createdAt?: string;
  updatedAt?: string;
}

export interface CorporateProject {
  id: string;
  slug: string;
  section?: PortalSection;
  titleEn: string;
  titleAr: string;
  descriptionEn: string;
  descriptionAr: string;
  domainEn: string;
  domainAr: string;
  coverImage: string;
  gallery?: string[];
  videoUrl?: string;
  startDate: string;
  status: ProjectStatus;
  outcomesEn: string;
  outcomesAr: string;
  partners?: string[];
  externalUrl?: string;
  featured: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MediaAlbum {
  id: string;
  titleEn: string;
  titleAr: string;
  descriptionEn: string;
  descriptionAr: string;
  category: string;
  coverImage: string;
  createdAt?: unknown;
}

export interface MediaAsset {
  id: string;
  albumId?: string;
  eventId?: string;
  section?: PortalSection;
  titleEn: string;
  titleAr: string;
  captionEn: string;
  captionAr: string;
  mediaType: 'image' | 'video' | 'pdf';
  category: string;
  url: string;
  isPrimary?: boolean;
  deletedAt?: string | null;
  createdAt?: unknown;
}

export interface PartnerOrg {
  id: string;
  section?: PortalSection;
  nameEn: string;
  nameAr: string;
  descriptionEn: string;
  descriptionAr: string;
  partnershipTypeEn: string;
  partnershipTypeAr: string;
  websiteUrl?: string;
  logoText: string;
  logoUrl?: string;
  isActive: boolean;
  displayOrder?: number;
}

export interface ContactMessage {
  id: string;
  trackingCode: string;
  section?: PortalSection;
  fullName: string;
  email: string;
  phone: string;
  organization: string;
  messageType: MessageType;
  subject: string;
  details: string;
  status: MessageStatus;
  adminReply?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AdminRoleRecord {
  uid: string;
  email: string;
  displayName: string;
  role: AdminRole;
  isActive: boolean;
  authSource?: 'google' | 'local';
  lastLoginAt?: string;
  createdAt?: string;
  updatedAt?: unknown;
}

export interface AuditLog {
  id: string;
  actorUid: string;
  actorEmail: string;
  action: string;
  entityType: string;
  entityId?: string;
  summary: string;
  createdAt?: unknown;
}

export interface LeadershipBioSectionItem {
  id: string;
  titleEn: string;
  titleAr: string;
  subtitleEn?: string;
  subtitleAr?: string;
  period?: string;
  detailsEn: string;
  detailsAr: string;
}

export interface LeadershipProfile {
  id: string;
  slug: string;
  fullNameEn: string;
  fullNameAr: string;
  titlesEn: string[];
  titlesAr: string[];
  foundedYear: string;
  headlineStatEn: string;
  headlineStatAr: string;
  historicalNoteEn: string;
  historicalNoteAr: string;
  overviewEn: string;
  overviewAr: string;
  photoUrl?: string;
  qualifications: LeadershipBioSectionItem[];
  experiences: LeadershipBioSectionItem[];
  initiatives: LeadershipBioSectionItem[];
  conferences: LeadershipBioSectionItem[];
  achievementsList: LeadershipBioSectionItem[];
  mediaCoverage: LeadershipBioSectionItem[];
  updatedBy?: string;
  updatedAt?: unknown;
}

export interface AchievementRecord {
  id: string;
  section?: PortalSection;
  titleEn: string;
  titleAr: string;
  yearLabel: string;
  categoryEn: string;
  categoryAr: string;
  metricValue?: string;
  descriptionEn: string;
  descriptionAr: string;
  sourceNoteEn?: string;
  sourceNoteAr?: string;
  status: 'Published' | 'Draft';
  deletedAt?: string | null;
  updatedAt?: unknown;
}

export interface TeamMember {
  id: string;
  nameEn: string;
  nameAr: string;
  roleEn: string;
  roleAr: string;
  departmentEn: string;
  departmentAr: string;
  bioEn?: string;
  bioAr?: string;
  photoUrl?: string;
  displayOrder: number;
  isActive: boolean;
  deletedAt?: string | null;
}

export type EsportsEntityType =
  | 'board_member'
  | 'tournament'
  | 'competition'
  | 'team'
  | 'participation';

export interface EsportsProfile {
  id: string;
  federationNameEn: string;
  federationNameAr: string;
  overviewEn: string;
  overviewAr: string;
  visionEn: string;
  visionAr: string;
  missionEn: string;
  missionAr: string;
  presidentNameEn: string;
  presidentNameAr: string;
  presidentTitleEn: string;
  presidentTitleAr: string;
  presidentBioEn: string;
  presidentBioAr: string;
  presidentPhoto?: string;
  statusNoteEn: string;
  statusNoteAr: string;
  updatedBy?: string;
  updatedAt?: unknown;
}

export interface EsportsEntityItem {
  id: string;
  entityType: EsportsEntityType;
  titleEn: string;
  titleAr: string;
  subtitleEn?: string;
  subtitleAr?: string;
  period?: string;
  status: string;
  detailsEn: string;
  detailsAr: string;
  imageUrl?: string;
  metadata?: Record<string, string>;
  displayOrder: number;
  isPublished: boolean;
  createdBy?: string;
  updatedBy?: string;
  deletedAt?: string | null;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type GroupEntitySector =
  | 'all'
  | 'technology'
  | 'education'
  | 'sports'
  | 'commerce';

export interface TrainingCenterSubsection {
  id: string;
  titleAr: string;
  titleEn: string;
  descAr: string;
  descEn: string;
  isActive?: boolean;
}

export interface TrainingCenterDepartment {
  id: string;
  titleAr: string;
  titleEn: string;
  descAr: string;
  descEn: string;
  isActive?: boolean;
  subsections?: TrainingCenterSubsection[];
}

export interface MicroLandGroupEntity {
  id: string;
  code: string;
  sector: Exclude<GroupEntitySector, 'all'>;
  trackId: PortalSection;
  tracks: PortalSection[];
  nameAr: string;
  nameEn: string;
  legalFormAr: string;
  legalFormEn: string;
  sectorLabelAr: string;
  sectorLabelEn: string;
  summaryAr: string;
  summaryEn: string;
  mandatesAr: string[];
  mandatesEn: string[];
  primaryRoute: string;
  ctaLabelAr: string;
  ctaLabelEn: string;
  featuredSpan?: boolean;
  logoUrl?: string;
  logoAltUrl?: string;
  posterUrl?: string;
  visionAr?: string;
  visionEn?: string;
  missionAr?: string;
  missionEn?: string;
  goalsAr?: string[];
  goalsEn?: string[];
  /** Managed training center departments (stored on the training center entity). */
  trainingDepartments?: TrainingCenterDepartment[];
}

export type CourseResourceKind = 'video' | 'slides' | 'pdf' | 'audio' | 'download' | 'link';

export interface CourseResource {
  id: string;
  kind: CourseResourceKind;
  titleAr: string;
  titleEn: string;
  url: string;
  fileName?: string;
  mimeType?: string;
  sizeBytes?: number;
  /** Media duration in seconds (used to enforce the 30-minute inline video limit). */
  durationSec?: number;
}

export interface AudioEpisode {
  id: string;
  number: string;
  titleEn: string;
  titleAr: string;
  durationLabel: string;
  durationSec: number;
  summaryEn: string;
  summaryAr: string;
  transcriptEn: string;
  transcriptAr: string;
  /** Shared audio file URL (used for both languages when no language-specific URL is set). */
  audioUrl?: string;
  /** Arabic narration audio file URL (MP3/WAV/M4A). */
  audioUrlAr?: string;
  /** English narration audio file URL (MP3/WAV/M4A). */
  audioUrlEn?: string;
  /** Optional episode-level media (in addition to course-level resources). */
  videoUrl?: string;
  slidesUrl?: string;
  presentationUrl?: string;
  pdfUrl?: string;
  resources?: CourseResource[];
}

export interface AudioCourse {
  id: string;
  code: string;
  categoryEn: string;
  categoryAr: string;
  titleEn: string;
  titleAr: string;
  descriptionEn: string;
  descriptionAr: string;
  instructorEn: string;
  instructorAr: string;
  entityEn: string;
  entityAr: string;
  totalDurationLabel: string;
  episodes: AudioEpisode[];
  /** Populated on the public catalog metadata (episodes are hidden until approved login). */
  episodeCount?: number;
  /** Course-level media shown inside the audio courses studio (videos, PowerPoint/PDF ...). */
  videoUrl?: string;
  slidesUrl?: string;
  presentationUrl?: string;
  pdfUrl?: string;
  resources?: CourseResource[];
}
