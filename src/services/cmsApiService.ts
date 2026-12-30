import { auth } from '../lib/firebase';
import { isSupabaseConfigured } from '../lib/supabase';
import {
  changeSupabaseStaffPassword,
  createSupabaseStaffAccount,
  deleteSupabaseAchievement,
  deleteSupabaseAudioRegistration,
  deleteSupabaseContactMessage,
  deleteSupabaseEsportsEntity,
  deleteSupabaseEvent,
  deleteSupabaseMedia,
  deleteSupabaseNews,
  deleteSupabaseOnlineCourse,
  deleteSupabaseOnlineRegistration,
  deleteSupabasePress,
  deleteSupabaseSpeaker,
  deleteSupabaseSponsor,
  deleteSupabaseStaffUser,
  deleteSupabaseTeamMember,
  activateSupabaseEventConferenceLink,
  createSupabaseEventConferenceLink,
  deleteSupabaseEventConferenceLink,
  fetchSupabaseAdminWorkspace,
  fetchSupabaseAudioRegistrantSession,
  fetchSupabaseAudioRegistrations,
  fetchSupabaseEventConferenceAccess,
  fetchSupabaseEventConferenceLinks,
  fetchSupabasePublicPortal,
  loginSupabaseAudioRegistrant,
  loginSupabaseStaff,
  logoutSupabaseAudioRegistrant,
  reviewSupabaseAudioRegistration,
  revokeSupabaseEventConferenceLink,
  saveSupabaseAchievement,
  saveSupabaseBlob,
  saveSupabaseEsportsEntity,
  saveSupabaseEsportsProfile,
  saveSupabaseEvent,
  saveSupabaseLeadership,
  saveSupabaseMedia,
  saveSupabaseNews,
  saveSupabaseOnlineCourse,
  saveSupabasePress,
  saveSupabaseSpeaker,
  saveSupabaseSponsor,
  saveSupabaseTeamMember,
  submitSupabaseAudioRegistration,
  submitSupabaseContactMessage,
  submitSupabaseEventRegistration,
  submitSupabaseOnlineCourseRegistration,
  submitSupabaseSubscriber,
  updateSupabaseAudioRegistration,
  updateSupabaseContactMessage,
  updateSupabaseEventRegistration,
  updateSupabaseOnlineRegistration,
  updateSupabaseStaffUser,
  uploadSupabaseStorageFile,
} from './supabasePortalService';
import { isAbortError } from '../utils/nexusLogic';
import type {
  AchievementRecord,
  AdminRole,
  AdminRoleRecord,
  AudioCourse,
  AudioCourseRegistration,
  AudioRegistrantLoginResponse,
  AudioRegistrantReviewAction,
  AudioRegistrantSessionResponse,
  AudioRegistrationStatus,
  AuditLog,
  ContactMessage,
  CorporateEvent,
  EsportsEntityItem,
  EsportsProfile,
  EventCategoryItem,
  EventConferenceAccessResponse,
  EventConferenceLink,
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
  PressCoverageItem,
  SiteSettings,
  TeamMember,
  CorporateProject,
  DomainItem,
  PartnerOrg,
} from '../types/nexus';

export interface StaffUserSession {
  uid: string;
  email: string;
  displayName: string;
  role: AdminRole;
  authSource: 'local' | 'google';
}

export interface PublicPortalPayload {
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
  categories: EventCategoryItem[];
  esportsProfile: EsportsProfile;
  esportsEntities: EsportsEntityItem[];
  onlineCourses?: OnlineCourse[];
  groupEntities?: MicroLandGroupEntity[];
  audioCourses?: AudioCourse[];
}

export interface AdminWorkspacePayload extends PublicPortalPayload {
  speakers: EventSpeaker[];
  sponsors: EventSponsor[];
  registrations: EventRegistration[];
  messages: ContactMessage[];
  audioCourseRegistrations?: AudioCourseRegistration[];
  onlineCourseRegistrations?: OnlineCourseRegistration[];
  admins: AdminRoleRecord[];
  activityLogs: AuditLog[];
}

export async function resolveBearerHeader(staffToken: string | null): Promise<Record<string, string>> {
  if (staffToken && staffToken !== 'supabase-session') {
    return { Authorization: `Bearer ${staffToken}` };
  }
  if (!isSupabaseConfigured && auth.currentUser) {
    try {
      const idToken = await auth.currentUser.getIdToken();
      return { Authorization: `Bearer ${idToken}` };
    } catch (err) {
      if (isAbortError(err)) {
        return {};
      }
      return {};
    }
  }
  return {};
}

async function apiJson<T>(url: string, options: RequestInit = {}, staffToken: string | null = null): Promise<T> {
  const authHeaders = await resolveBearerHeader(staffToken);
  const res = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders,
      ...(options.headers || {}),
    },
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export async function fetchServerPublicPortal(signal?: AbortSignal): Promise<PublicPortalPayload> {
  if (isSupabaseConfigured) {
    return fetchSupabasePublicPortal();
  }
  const res = await fetch('/api/public/portal', {
    method: 'GET',
    headers: { 'Content-Type': 'application/json' },
    signal,
  });
  if (!res.ok) {
    throw new Error(`Request failed (${res.status})`);
  }
  const contentType = res.headers.get('content-type') || '';
  if (!contentType.toLowerCase().includes('application/json')) {
    throw new Error('Portal API returned a non-JSON response');
  }
  const data = (await res.json().catch(() => null)) as PublicPortalPayload | null;
  if (!data || typeof data !== 'object' || !data.settings || typeof data.settings !== 'object') {
    throw new Error('Portal API returned an invalid payload');
  }
  return data;
}

export async function fetchBootstrapStatus(signal?: AbortSignal): Promise<{ bootstrapRequired: boolean }> {
  if (isSupabaseConfigured) {
    return { bootstrapRequired: false };
  }
  return apiJson<{ bootstrapRequired: boolean }>('/api/admin/bootstrap-status', { method: 'GET', signal });
}

export async function submitFirstAdminBootstrap(payload: {
  email: string;
  displayName: string;
  password: string;
}): Promise<{ token: string; user: StaffUserSession }> {
  if (isSupabaseConfigured) {
    throw new Error('Self-service Super Admin bootstrap is disabled on production Supabase. Assign admin roles inside Supabase SQL Editor.');
  }
  return apiJson<{ token: string; user: StaffUserSession }>('/api/admin/bootstrap', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function loginStaffApi(email: string, password: string): Promise<{ token: string; user: StaffUserSession }> {
  if (isSupabaseConfigured) {
    const user = await loginSupabaseStaff(email, password);
    return { token: 'supabase-session', user };
  }
  return apiJson<{ token: string; user: StaffUserSession }>('/api/admin/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}

export async function changeStaffPasswordApi(
  currentPassword: string,
  newPassword: string,
  staffToken: string | null,
): Promise<{ ok: boolean }> {
  if (isSupabaseConfigured) {
    await changeSupabaseStaffPassword(newPassword);
    return { ok: true };
  }
  return apiJson<{ ok: boolean }>(
    '/api/admin/change-password',
    {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    },
    staffToken,
  );
}

export async function fetchAdminWorkspaceApi(
  staffToken: string | null,
  signal?: AbortSignal,
): Promise<AdminWorkspacePayload> {
  if (isSupabaseConfigured) {
    return fetchSupabaseAdminWorkspace();
  }
  return apiJson<AdminWorkspacePayload>('/api/cms/workspace', { method: 'GET', signal }, staffToken);
}

export async function saveCmsEventApi(payload: Partial<CorporateEvent>, staffToken: string | null): Promise<CorporateEvent> {
  if (isSupabaseConfigured) return saveSupabaseEvent(payload);
  const res = await apiJson<{ event: CorporateEvent }>(
    '/api/cms/events',
    { method: 'POST', body: JSON.stringify(payload) },
    staffToken,
  );
  return res.event;
}

export async function deleteCmsEventApi(id: string, staffToken: string | null): Promise<void> {
  if (isSupabaseConfigured) return deleteSupabaseEvent(id);
  await apiJson(`/api/cms/events/${encodeURIComponent(id)}`, { method: 'DELETE' }, staffToken);
}

export async function fetchCmsEventConferenceLinksApi(
  eventId: string,
  staffToken: string | null,
): Promise<EventConferenceLink[]> {
  if (isSupabaseConfigured) return fetchSupabaseEventConferenceLinks(eventId);
  const res = await apiJson<{ links: EventConferenceLink[] }>(
    `/api/cms/events/${encodeURIComponent(eventId)}/conference-links`,
    { method: 'GET' },
    staffToken,
  );
  return res.links || [];
}

export async function createCmsEventConferenceLinkApi(
  payload: { eventId: string; url: string; label?: string; activate?: boolean },
  staffToken: string | null,
): Promise<EventConferenceLink> {
  if (isSupabaseConfigured) return createSupabaseEventConferenceLink(payload);
  const res = await apiJson<{ link: EventConferenceLink }>(
    `/api/cms/events/${encodeURIComponent(payload.eventId)}/conference-links`,
    { method: 'POST', body: JSON.stringify(payload) },
    staffToken,
  );
  return res.link;
}

export async function activateCmsEventConferenceLinkApi(
  linkId: string,
  staffToken: string | null,
): Promise<EventConferenceLink> {
  if (isSupabaseConfigured) return activateSupabaseEventConferenceLink(linkId);
  const res = await apiJson<{ link: EventConferenceLink }>(
    `/api/cms/conference-links/${encodeURIComponent(linkId)}/activate`,
    { method: 'POST' },
    staffToken,
  );
  return res.link;
}

export async function revokeCmsEventConferenceLinkApi(
  linkId: string,
  staffToken: string | null,
): Promise<EventConferenceLink> {
  if (isSupabaseConfigured) return revokeSupabaseEventConferenceLink(linkId);
  const res = await apiJson<{ link: EventConferenceLink }>(
    `/api/cms/conference-links/${encodeURIComponent(linkId)}/revoke`,
    { method: 'POST' },
    staffToken,
  );
  return res.link;
}

export async function deleteCmsEventConferenceLinkApi(
  linkId: string,
  staffToken: string | null,
): Promise<void> {
  if (isSupabaseConfigured) return deleteSupabaseEventConferenceLink(linkId);
  await apiJson(`/api/cms/conference-links/${encodeURIComponent(linkId)}`, { method: 'DELETE' }, staffToken);
}

export async function saveCmsNewsApi(payload: Partial<NewsArticle>, staffToken: string | null): Promise<NewsArticle> {
  if (isSupabaseConfigured) return saveSupabaseNews(payload);
  const res = await apiJson<{ article: NewsArticle }>(
    '/api/cms/news',
    { method: 'POST', body: JSON.stringify(payload) },
    staffToken,
  );
  return res.article;
}

export async function deleteCmsNewsApi(id: string, staffToken: string | null): Promise<void> {
  if (isSupabaseConfigured) return deleteSupabaseNews(id);
  await apiJson(`/api/cms/news/${encodeURIComponent(id)}`, { method: 'DELETE' }, staffToken);
}

export async function saveCmsSpeakerApi(payload: EventSpeaker & { eventId: string }, staffToken: string | null): Promise<EventSpeaker> {
  if (isSupabaseConfigured) return saveSupabaseSpeaker(payload);
  const res = await apiJson<{ speaker: EventSpeaker }>(
    '/api/cms/speakers',
    { method: 'POST', body: JSON.stringify(payload) },
    staffToken,
  );
  return res.speaker;
}

export async function deleteCmsSpeakerApi(id: string, staffToken: string | null): Promise<void> {
  if (isSupabaseConfigured) return deleteSupabaseSpeaker(id);
  await apiJson(`/api/cms/speakers/${encodeURIComponent(id)}`, { method: 'DELETE' }, staffToken);
}

export async function saveCmsSponsorApi(payload: EventSponsor & { eventId: string }, staffToken: string | null): Promise<EventSponsor> {
  if (isSupabaseConfigured) return saveSupabaseSponsor(payload);
  const res = await apiJson<{ sponsor: EventSponsor }>(
    '/api/cms/sponsors',
    { method: 'POST', body: JSON.stringify(payload) },
    staffToken,
  );
  return res.sponsor;
}

export async function deleteCmsSponsorApi(id: string, staffToken: string | null): Promise<void> {
  if (isSupabaseConfigured) return deleteSupabaseSponsor(id);
  await apiJson(`/api/cms/sponsors/${encodeURIComponent(id)}`, { method: 'DELETE' }, staffToken);
}

export async function saveCmsMediaApi(payload: Partial<MediaAsset>, staffToken: string | null): Promise<MediaAsset> {
  if (isSupabaseConfigured) return saveSupabaseMedia(payload);
  const res = await apiJson<{ asset: MediaAsset }>(
    '/api/cms/media',
    { method: 'POST', body: JSON.stringify(payload) },
    staffToken,
  );
  return res.asset;
}

export async function deleteCmsMediaApi(id: string, staffToken: string | null): Promise<void> {
  if (isSupabaseConfigured) return deleteSupabaseMedia(id);
  await apiJson(`/api/cms/media/${encodeURIComponent(id)}`, { method: 'DELETE' }, staffToken);
}

export async function saveCmsLeadershipApi(payload: LeadershipProfile, staffToken: string | null): Promise<LeadershipProfile> {
  if (isSupabaseConfigured) return saveSupabaseLeadership(payload);
  const res = await apiJson<{ profile: LeadershipProfile }>(
    '/api/cms/leadership',
    { method: 'PUT', body: JSON.stringify(payload) },
    staffToken,
  );
  return res.profile;
}

export async function saveCmsAchievementApi(payload: Partial<AchievementRecord>, staffToken: string | null): Promise<AchievementRecord> {
  if (isSupabaseConfigured) return saveSupabaseAchievement(payload);
  const res = await apiJson<{ achievement: AchievementRecord }>(
    '/api/cms/achievements',
    { method: 'POST', body: JSON.stringify(payload) },
    staffToken,
  );
  return res.achievement;
}

export async function deleteCmsAchievementApi(id: string, staffToken: string | null): Promise<void> {
  if (isSupabaseConfigured) return deleteSupabaseAchievement(id);
  await apiJson(`/api/cms/achievements/${encodeURIComponent(id)}`, { method: 'DELETE' }, staffToken);
}

export async function saveCmsTeamMemberApi(payload: Partial<TeamMember>, staffToken: string | null): Promise<TeamMember> {
  if (isSupabaseConfigured) return saveSupabaseTeamMember(payload);
  const res = await apiJson<{ member: TeamMember }>(
    '/api/cms/team',
    { method: 'POST', body: JSON.stringify(payload) },
    staffToken,
  );
  return res.member;
}

export async function deleteCmsTeamMemberApi(id: string, staffToken: string | null): Promise<void> {
  if (isSupabaseConfigured) return deleteSupabaseTeamMember(id);
  await apiJson(`/api/cms/team/${encodeURIComponent(id)}`, { method: 'DELETE' }, staffToken);
}

export async function saveCmsPressApi(payload: Partial<PressCoverageItem>, staffToken: string | null): Promise<PressCoverageItem> {
  if (isSupabaseConfigured) return saveSupabasePress(payload);
  const res = await apiJson<{ press: PressCoverageItem }>(
    '/api/cms/press',
    { method: 'POST', body: JSON.stringify(payload) },
    staffToken,
  );
  return res.press;
}

export async function deleteCmsPressApi(id: string, staffToken: string | null): Promise<void> {
  if (isSupabaseConfigured) return deleteSupabasePress(id);
  await apiJson(`/api/cms/press/${encodeURIComponent(id)}`, { method: 'DELETE' }, staffToken);
}

export async function saveCmsBlobApi(
  key: 'site_settings' | 'domains' | 'projects' | 'partners' | 'group_entities' | 'audio_courses',
  value: unknown,
  staffToken: string | null,
): Promise<void> {
  if (isSupabaseConfigured) return saveSupabaseBlob(key, value);
  await apiJson(`/api/cms/blobs/${key}`, { method: 'PUT', body: JSON.stringify(value) }, staffToken);
}

export async function createStaffUserApi(
  payload: { email: string; displayName: string; password: string; role: AdminRole },
  staffToken: string | null,
): Promise<AdminRoleRecord> {
  if (isSupabaseConfigured) {
    return createSupabaseStaffAccount({
      email: payload.email,
      displayName: payload.displayName,
      role: payload.role,
      password: payload.password,
    });
  }
  const res = await apiJson<{ user: AdminRoleRecord }>(
    '/api/admin/users',
    { method: 'POST', body: JSON.stringify(payload) },
    staffToken,
  );
  return res.user;
}

export async function updateStaffUserApi(
  uid: string,
  payload: { role?: AdminRole; isActive?: boolean; displayName?: string; newPassword?: string },
  staffToken: string | null,
): Promise<AdminRoleRecord> {
  if (isSupabaseConfigured) {
    return updateSupabaseStaffUser(uid, {
      role: payload.role,
      isActive: payload.isActive,
      displayName: payload.displayName,
    });
  }
  const res = await apiJson<{ user: AdminRoleRecord }>(
    `/api/admin/users/${encodeURIComponent(uid)}`,
    { method: 'PATCH', body: JSON.stringify(payload) },
    staffToken,
  );
  return res.user;
}

export async function deleteStaffUserApi(uid: string, staffToken: string | null): Promise<void> {
  if (isSupabaseConfigured) return deleteSupabaseStaffUser(uid);
  await apiJson(`/api/admin/users/${encodeURIComponent(uid)}`, { method: 'DELETE' }, staffToken);
}

export async function saveCmsEsportsProfileApi(
  payload: Partial<EsportsProfile>,
  staffToken: string | null,
): Promise<EsportsProfile> {
  if (isSupabaseConfigured) return saveSupabaseEsportsProfile(payload);
  const res = await apiJson<{ profile: EsportsProfile }>(
    '/api/cms/esports/profile',
    { method: 'PUT', body: JSON.stringify(payload) },
    staffToken,
  );
  return res.profile;
}

export async function saveCmsEsportsEntityApi(
  payload: Partial<EsportsEntityItem>,
  staffToken: string | null,
): Promise<EsportsEntityItem> {
  if (isSupabaseConfigured) return saveSupabaseEsportsEntity(payload);
  const res = await apiJson<{ entity: EsportsEntityItem }>(
    '/api/cms/esports/entities',
    { method: 'POST', body: JSON.stringify(payload) },
    staffToken,
  );
  return res.entity;
}

export async function deleteCmsEsportsEntityApi(id: string, staffToken: string | null): Promise<void> {
  if (isSupabaseConfigured) return deleteSupabaseEsportsEntity(id);
  await apiJson(`/api/cms/esports/entities/${encodeURIComponent(id)}`, { method: 'DELETE' }, staffToken);
}

export async function submitPublicRegistrationApi(payload: {
  eventId: string;
  eventTitle: string;
  section?: string;
  fullName: string;
  email: string;
  phone: string;
  organization?: string;
  notes?: string;
}): Promise<EventRegistrationWithAccess> {
  if (isSupabaseConfigured) return submitSupabaseEventRegistration(payload);
  const res = await apiJson<{ registration: EventRegistration }>('/api/public/registrations', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return {
    ...res.registration,
    conferenceUrl: '',
    conferenceLabel: '',
    conferenceLinkManaged: false,
  };
}

export async function fetchEventConferenceAccessApi(
  eventId: string,
  registrationCode: string,
): Promise<EventConferenceAccessResponse> {
  if (isSupabaseConfigured) return fetchSupabaseEventConferenceAccess(eventId, registrationCode);
  return { ok: false };
}

export async function updateCmsRegistrationStatusApi(
  id: string,
  status: 'Confirmed' | 'Pending' | 'Cancelled',
  notes: string,
  staffToken: string | null,
): Promise<EventRegistration> {
  if (isSupabaseConfigured) return updateSupabaseEventRegistration(id, status, notes);
  const res = await apiJson<{ registration: EventRegistration }>(
    `/api/cms/registrations/${encodeURIComponent(id)}`,
    { method: 'PATCH', body: JSON.stringify({ status, notes }) },
    staffToken,
  );
  return res.registration;
}

export async function submitPublicContactApi(payload: {
  section?: string;
  fullName: string;
  email: string;
  phone?: string;
  organization?: string;
  messageType: string;
  subject: string;
  details: string;
}): Promise<ContactMessage> {
  if (isSupabaseConfigured) return submitSupabaseContactMessage(payload);
  const res = await apiJson<{ message: ContactMessage }>('/api/public/messages', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return res.message;
}

export async function updateCmsMessageStatusApi(
  id: string,
  status: MessageStatus,
  adminReply: string,
  staffToken: string | null,
): Promise<ContactMessage> {
  if (isSupabaseConfigured) return updateSupabaseContactMessage(id, status, adminReply);
  const res = await apiJson<{ message: ContactMessage }>(
    `/api/cms/messages/${encodeURIComponent(id)}`,
    { method: 'PATCH', body: JSON.stringify({ status, adminReply }) },
    staffToken,
  );
  return res.message;
}

export async function deleteCmsMessageApi(id: string, staffToken: string | null): Promise<void> {
  if (isSupabaseConfigured) return deleteSupabaseContactMessage(id);
  await apiJson(`/api/cms/messages/${encodeURIComponent(id)}`, { method: 'DELETE' }, staffToken);
}

export async function submitPublicAudioCourseRegistrationApi(payload: {
  fullName: string;
  email: string;
  phone: string;
  organization?: string;
  city?: string;
  courseId: string;
  courseInterest: string;
  notes?: string;
}): Promise<AudioCourseRegistration> {
  if (isSupabaseConfigured) {
    return submitSupabaseAudioRegistration(payload);
  }
  const res = await apiJson<{ registration: AudioCourseRegistration }>('/api/public/audio-courses/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return res.registration;
}

export async function fetchAudioRegistrationsApi(
  staffToken: string | null,
): Promise<AudioCourseRegistration[]> {
  if (isSupabaseConfigured) return fetchSupabaseAudioRegistrations();
  const ws = await fetchAdminWorkspaceApi(staffToken);
  return ws.audioCourseRegistrations || [];
}

export async function loginAudioRegistrantApi(
  identifier: string,
  password: string,
): Promise<AudioRegistrantLoginResponse> {
  if (isSupabaseConfigured) return loginSupabaseAudioRegistrant(identifier, password);
  return apiJson<AudioRegistrantLoginResponse>('/api/public/audio-courses/login', {
    method: 'POST',
    body: JSON.stringify({ identifier, password }),
  });
}

export async function fetchAudioRegistrantSessionApi(
  token: string,
): Promise<AudioRegistrantSessionResponse> {
  if (isSupabaseConfigured) return fetchSupabaseAudioRegistrantSession(token);
  return apiJson<AudioRegistrantSessionResponse>('/api/public/audio-courses/session', {
    method: 'POST',
    body: JSON.stringify({ token }),
  });
}

export async function logoutAudioRegistrantApi(token: string): Promise<void> {
  if (isSupabaseConfigured) return logoutSupabaseAudioRegistrant(token);
  await apiJson<{ ok: boolean }>('/api/public/audio-courses/logout', {
    method: 'POST',
    body: JSON.stringify({ token }),
  });
}

export async function reviewCmsAudioRegistrationApi(
  id: string,
  action: AudioRegistrantReviewAction,
  options: { password?: string; courseId?: string; notes?: string },
  staffToken: string | null,
): Promise<{ registration: AudioCourseRegistration; password?: string }> {
  if (isSupabaseConfigured) return reviewSupabaseAudioRegistration(id, action, options);
  const res = await apiJson<{ registration: AudioCourseRegistration; password?: string }>(
    `/api/cms/audio-courses/registrations/${encodeURIComponent(id)}/review`,
    { method: 'POST', body: JSON.stringify({ action, ...options }) },
    staffToken,
  );
  return res;
}

export async function updateCmsAudioRegistrationApi(
  id: string,
  status: AudioRegistrationStatus,
  notes: string,
  staffToken: string | null,
): Promise<AudioCourseRegistration> {
  if (isSupabaseConfigured) return updateSupabaseAudioRegistration(id, status, notes);
  const res = await apiJson<{ registration: AudioCourseRegistration }>(
    `/api/cms/audio-courses/registrations/${encodeURIComponent(id)}`,
    { method: 'PATCH', body: JSON.stringify({ status, notes }) },
    staffToken,
  );
  return res.registration;
}

export async function deleteCmsAudioRegistrationApi(
  id: string,
  staffToken: string | null,
): Promise<void> {
  if (isSupabaseConfigured) return deleteSupabaseAudioRegistration(id);
  await apiJson(`/api/cms/audio-courses/registrations/${encodeURIComponent(id)}`, { method: 'DELETE' }, staffToken);
}

export async function submitPublicOnlineCourseRegistrationApi(payload: {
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
  if (isSupabaseConfigured) return submitSupabaseOnlineCourseRegistration(payload);
  return apiJson<{ registration: OnlineCourseRegistration; joinDetails: OnlineCourseJoinDetails }>(
    '/api/public/online-courses/register',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
  );
}

export async function submitPublicSubscriberApi(email: string, locale: 'en' | 'ar'): Promise<void> {
  if (isSupabaseConfigured) {
    return submitSupabaseSubscriber(email, locale);
  }
}

export async function saveCmsOnlineCourseApi(
  payload: Partial<OnlineCourse>,
  staffToken: string | null,
): Promise<OnlineCourse> {
  if (isSupabaseConfigured) return saveSupabaseOnlineCourse(payload);
  const res = await apiJson<{ course: OnlineCourse }>(
    '/api/cms/online-courses',
    { method: 'POST', body: JSON.stringify(payload) },
    staffToken,
  );
  return res.course;
}

export async function deleteCmsOnlineCourseApi(id: string, staffToken: string | null): Promise<void> {
  if (isSupabaseConfigured) return deleteSupabaseOnlineCourse(id);
  await apiJson(`/api/cms/online-courses/${encodeURIComponent(id)}`, { method: 'DELETE' }, staffToken);
}

export async function updateCmsOnlineRegistrationApi(
  id: string,
  status: OnlineCourseRegistration['status'],
  notes: string,
  staffToken: string | null,
): Promise<OnlineCourseRegistration> {
  if (isSupabaseConfigured) return updateSupabaseOnlineRegistration(id, status, notes);
  const res = await apiJson<{ registration: OnlineCourseRegistration }>(
    `/api/cms/online-courses/registrations/${encodeURIComponent(id)}`,
    { method: 'PATCH', body: JSON.stringify({ status, notes }) },
    staffToken,
  );
  return res.registration;
}

export async function deleteCmsOnlineRegistrationApi(
  id: string,
  staffToken: string | null,
): Promise<void> {
  if (isSupabaseConfigured) return deleteSupabaseOnlineRegistration(id);
  await apiJson(`/api/cms/online-courses/registrations/${encodeURIComponent(id)}`, { method: 'DELETE' }, staffToken);
}

export async function uploadProtectedFileApi(
  file: File,
  staffToken: string | null,
): Promise<{ url: string; filename: string; mimeType: string; size: number }> {
  if (isSupabaseConfigured) {
    return uploadSupabaseStorageFile(file);
  }
  const authHeaders = await resolveBearerHeader(staffToken);
  const body = new FormData();
  body.append('file', file);
  const res = await fetch('/api/upload', {
    method: 'POST',
    headers: { ...authHeaders },
    body,
  });
  const json = (await res.json().catch(() => ({}))) as {
    url?: string;
    filename?: string;
    mimeType?: string;
    size?: number;
    error?: string;
  };
  if (!res.ok || !json.url) {
    throw new Error(json.error || 'File upload failed');
  }
  return {
    url: json.url,
    filename: json.filename || file.name,
    mimeType: json.mimeType || file.type,
    size: json.size || file.size,
  };
}
