import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import { EMPTY_SITE_SETTINGS, isAbortError, isFirestoreOfflineError } from '../utils/nexusLogic';
import type {
  AdminRole,
  AdminRoleRecord,
  AuditLog,
  ContactMessage,
  CorporateEvent,
  CorporateProject,
  DomainItem,
  EventRegistration,
  MediaAlbum,
  MediaAsset,
  NewsArticle,
  PartnerOrg,
  SiteSettings,
} from '../types/nexus';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

function makeDocId(prefix: string): string {
  const rand = Math.random().toString(36).substring(2, 10);
  return `${prefix}-${Date.now()}-${rand}`;
}

export async function fetchSiteSettings(): Promise<SiteSettings> {
  const path = 'site_settings/main';
  try {
    const snap = await getDoc(doc(db, 'site_settings', 'main'));
    if (snap.exists()) {
      return { id: snap.id, ...(snap.data() as SiteSettings) };
    }
    return EMPTY_SITE_SETTINGS;
  } catch (error) {
    if (isAbortError(error) || isFirestoreOfflineError(error)) {
      return EMPTY_SITE_SETTINGS;
    }
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveSiteSettings(settings: SiteSettings): Promise<void> {
  const path = 'site_settings/main';
  try {
    const { id: _ignored, ...rest } = settings;
    await setDoc(doc(db, 'site_settings', 'main'), {
      ...rest,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchPublicPortalData(): Promise<{
  settings: SiteSettings;
  domains: DomainItem[];
  news: NewsArticle[];
  events: CorporateEvent[];
  projects: CorporateProject[];
  albums: MediaAlbum[];
  media: MediaAsset[];
  partners: PartnerOrg[];
  fromCloud: boolean;
}> {
  try {
    const [settingsSnap, domainsSnap, newsSnap, eventsSnap, projectsSnap, albumsSnap, mediaSnap, partnersSnap] =
      await Promise.all([
        getDoc(doc(db, 'site_settings', 'main')),
        getDocs(query(collection(db, 'domains'), where('isActive', '==', true))),
        getDocs(query(collection(db, 'news'), where('status', '==', 'Published'))),
        getDocs(collection(db, 'events')),
        getDocs(collection(db, 'projects')),
        getDocs(collection(db, 'albums')),
        getDocs(collection(db, 'media')),
        getDocs(query(collection(db, 'partners'), where('isActive', '==', true))),
      ]);

    const hasCloudData =
      settingsSnap.exists() ||
      !domainsSnap.empty ||
      !newsSnap.empty ||
      !eventsSnap.empty ||
      !projectsSnap.empty;

    const domains = domainsSnap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<DomainItem, 'id'>) }))
      .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));

    const news = newsSnap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<NewsArticle, 'id'>) }))
      .sort((a, b) => (b.publishedAt || '').localeCompare(a.publishedAt || ''));

    const events = eventsSnap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<CorporateEvent, 'id'>) }))
      .sort((a, b) => (a.eventDate || '').localeCompare(b.eventDate || ''));

    const projects = projectsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CorporateProject, 'id'>) }));
    const albums = albumsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<MediaAlbum, 'id'>) }));
    const media = mediaSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<MediaAsset, 'id'>) }));
    const partners = partnersSnap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<PartnerOrg, 'id'>) }))
      .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));

    return {
      settings: settingsSnap.exists()
        ? { id: settingsSnap.id, ...(settingsSnap.data() as SiteSettings) }
        : EMPTY_SITE_SETTINGS,
      domains,
      news,
      events,
      projects,
      albums,
      media,
      partners,
      fromCloud: hasCloudData,
    };
  } catch (error) {
    if (isAbortError(error) || isFirestoreOfflineError(error)) {
      return {
        settings: EMPTY_SITE_SETTINGS,
        domains: [],
        news: [],
        events: [],
        projects: [],
        albums: [],
        media: [],
        partners: [],
        fromCloud: false,
      };
    }
    handleFirestoreError(error, OperationType.LIST, 'public_portal');
  }
}

export async function createEventRegistration(
  payload: Omit<EventRegistration, 'id' | 'createdAt'>,
): Promise<string> {
  const id = makeDocId('reg');
  const path = `event_registrations/${id}`;
  try {
    // Ensure event exists in Firestore before registering if cloud events are seeded;
    // if cloud events aren't seeded yet, throw informative error or handle cleanly.
    await setDoc(doc(db, 'event_registrations', id), {
      ...payload,
      status: 'Confirmed',
      createdAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function createContactMessage(
  payload: Omit<ContactMessage, 'id' | 'createdAt' | 'updatedAt'>,
): Promise<string> {
  const id = makeDocId('msg');
  const path = `contact_messages/${id}`;
  try {
    await setDoc(doc(db, 'contact_messages', id), {
      ...payload,
      status: 'New',
      createdAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function createSubscriber(email: string, locale: 'en' | 'ar'): Promise<void> {
  const id = makeDocId('sub');
  const path = `subscribers/${id}`;
  try {
    await setDoc(doc(db, 'subscribers', id), {
      email,
      locale,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

// --- Admin Operations ---

export async function resolveMyAdminRole(uid: string, email: string): Promise<AdminRole | null> {
  if (email.toLowerCase() === 'alamer122non@gmail.com') {
    return 'Super Admin';
  }
  const path = `admins/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    if (!snap.exists()) return null;
    const data = snap.data() as AdminRoleRecord;
    return data.isActive ? data.role : null;
  } catch (error) {
    if (isAbortError(error) || isFirestoreOfflineError(error)) {
      return null;
    }
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function seedInitialDataToFirestore(actorUid: string, actorEmail: string): Promise<boolean> {
  try {
    const adminRef = doc(db, 'admins', actorUid);
    const adminSnap = await getDoc(adminRef);
    if (adminSnap.exists()) {
      return false;
    }

    const batch = writeBatch(db);
    batch.set(adminRef, {
      uid: actorUid,
      email: actorEmail,
      displayName: 'Super Administrator',
      role: 'Super Admin',
      isActive: true,
      updatedAt: serverTimestamp(),
    });

    const logId = makeDocId('log');
    batch.set(doc(db, 'audit_logs', logId), {
      actorUid,
      actorEmail,
      action: 'REGISTER_SUPER_ADMIN',
      entityType: 'system',
      summary: 'Verified bootstrap super administrator access in Firestore',
      createdAt: serverTimestamp(),
    });

    await batch.commit();
    return true;
  } catch (error) {
    if (isAbortError(error) || isFirestoreOfflineError(error)) {
      return false;
    }
    return false;
  }
}

export async function logAuditAction(
  actorUid: string,
  actorEmail: string,
  action: string,
  entityType: string,
  summary: string,
  entityId?: string,
): Promise<void> {
  const id = makeDocId('log');
  try {
    await setDoc(doc(db, 'audit_logs', id), {
      actorUid,
      actorEmail,
      action,
      entityType,
      ...(entityId ? { entityId } : {}),
      summary,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    if (!isAbortError(error)) {
      console.error('Audit log write warning:', error);
    }
  }
}

export async function fetchAdminDashboardCollections(role: AdminRole): Promise<{
  settings: SiteSettings;
  domains: DomainItem[];
  news: NewsArticle[];
  events: CorporateEvent[];
  projects: CorporateProject[];
  albums: MediaAlbum[];
  media: MediaAsset[];
  partners: PartnerOrg[];
  registrations: EventRegistration[];
  messages: ContactMessage[];
  admins: AdminRoleRecord[];
  auditLogs: AuditLog[];
}> {
  const canReadSensitive = role === 'Super Admin' || role === 'Administrator';
  const canReadRegs = canReadSensitive || role === 'Events Manager';

  try {
    const [
      settingsSnap,
      domainsSnap,
      newsSnap,
      eventsSnap,
      projectsSnap,
      albumsSnap,
      mediaSnap,
      partnersSnap,
      regsSnap,
      msgsSnap,
      adminsSnap,
      logsSnap,
    ] = await Promise.all([
      getDoc(doc(db, 'site_settings', 'main')),
      getDocs(collection(db, 'domains')),
      getDocs(collection(db, 'news')),
      getDocs(collection(db, 'events')),
      getDocs(collection(db, 'projects')),
      getDocs(collection(db, 'albums')),
      getDocs(collection(db, 'media')),
      getDocs(collection(db, 'partners')),
      canReadRegs ? getDocs(collection(db, 'event_registrations')) : Promise.resolve(null),
      canReadSensitive ? getDocs(collection(db, 'contact_messages')) : Promise.resolve(null),
      role !== 'Viewer' ? getDocs(collection(db, 'admins')) : Promise.resolve(null),
      canReadSensitive
        ? getDocs(query(collection(db, 'audit_logs'), orderBy('createdAt', 'desc'), limit(40)))
        : Promise.resolve(null),
    ]);

    return {
      settings: settingsSnap.exists()
        ? { id: settingsSnap.id, ...(settingsSnap.data() as SiteSettings) }
        : EMPTY_SITE_SETTINGS,
      domains: domainsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DomainItem, 'id'>) })),
      news: newsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<NewsArticle, 'id'>) })),
      events: eventsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CorporateEvent, 'id'>) })),
      projects: projectsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CorporateProject, 'id'>) })),
      albums: albumsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<MediaAlbum, 'id'>) })),
      media: mediaSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<MediaAsset, 'id'>) })),
      partners: partnersSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PartnerOrg, 'id'>) })),
      registrations: regsSnap
        ? regsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<EventRegistration, 'id'>) }))
        : [],
      messages: msgsSnap
        ? msgsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ContactMessage, 'id'>) }))
        : [],
      admins: adminsSnap ? adminsSnap.docs.map((d) => ({ ...(d.data() as AdminRoleRecord) })) : [],
      auditLogs: logsSnap
        ? logsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AuditLog, 'id'>) }))
        : [],
    };
  } catch (error) {
    if (isAbortError(error)) {
      throw error;
    }
    handleFirestoreError(error, OperationType.LIST, 'admin_dashboard');
  }
}

export async function saveEntityDoc<T extends Record<string, unknown>>(
  collectionName: string,
  id: string | null,
  payload: T,
  isNew: boolean,
): Promise<string> {
  const targetId = id || makeDocId(collectionName.slice(0, 4));
  const path = `${collectionName}/${targetId}`;
  try {
    const clean = Object.fromEntries(Object.entries(payload).filter(([, v]) => v !== undefined));
    await setDoc(doc(db, collectionName, targetId), {
      ...clean,
      ...(isNew ? { createdAt: serverTimestamp() } : {}),
      updatedAt: serverTimestamp(),
    });
    return targetId;
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteEntityDoc(collectionName: string, id: string): Promise<void> {
  const path = `${collectionName}/${id}`;
  try {
    await deleteDoc(doc(db, collectionName, id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function updateMessageStatus(
  id: string,
  status: ContactMessage['status'],
  adminReply: string,
): Promise<void> {
  const path = `contact_messages/${id}`;
  try {
    await updateDoc(doc(db, 'contact_messages', id), {
      status,
      adminReply,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateRegistrationStatus(
  id: string,
  status: EventRegistration['status'],
  notes: string,
): Promise<void> {
  const path = `event_registrations/${id}`;
  try {
    await updateDoc(doc(db, 'event_registrations', id), {
      status,
      notes,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveAdminRole(record: AdminRoleRecord): Promise<void> {
  const path = `admins/${record.uid}`;
  try {
    await setDoc(doc(db, 'admins', record.uid), {
      ...record,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
