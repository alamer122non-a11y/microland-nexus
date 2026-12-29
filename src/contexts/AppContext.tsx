import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { auth, googleAuthProvider } from '../lib/firebase';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import {
  fetchPublicPortalData,
  resolveMyAdminRole,
  seedInitialDataToFirestore,
} from '../services/firestoreService';
import {
  fetchAudioRegistrantSessionApi,
  fetchServerPublicPortal,
  loginAudioRegistrantApi,
  loginStaffApi,
  logoutAudioRegistrantApi,
  submitFirstAdminBootstrap,
  type StaffUserSession,
} from '../services/cmsApiService';
import { getSupabaseStaffSession, signOutSupabaseStaff } from '../services/supabasePortalService';
import {
  EMPTY_ESPORTS_PROFILE,
  EMPTY_LEADERSHIP_PROFILE,
  EMPTY_SITE_SETTINGS,
  EVENT_CATEGORIES,
  isAbortError,
  isSuperAdminRole,
} from '../utils/nexusLogic';
import type {
  AchievementRecord,
  AdminRole,
  AudioCourse,
  AudioCourseRegistration,
  AudioRegistrantLoginResponse,
  CorporateEvent,
  CorporateProject,
  DomainItem,
  EsportsEntityItem,
  EsportsProfile,
  EventCategoryItem,
  Language,
  LeadershipProfile,
  MediaAlbum,
  MediaAsset,
  MicroLandGroupEntity,
  NewsArticle,
  OnlineCourse,
  OnlineCourseJoinDetails,
  OnlineCourseRegistration,
  PartnerOrg,
  PressCoverageItem,
  SiteSettings,
  TeamMember,
} from '../types/nexus';

interface AppContextValue {
  lang: Language;
  setLang: (next: Language) => void;
  toggleLang: () => void;
  pick: (en: string | undefined | null, ar: string | undefined | null) => string;
  user: User | null;
  authReady: boolean;
  adminRole: AdminRole | null;
  staffToken: string | null;
  staffSession: StaffUserSession | null;
  activeActor: { uid: string; email: string; displayName: string; role: AdminRole; authSource: 'google' | 'local' } | null;
  signInWithGoogle: () => Promise<void>;
  loginWithStaffCredentials: (email: string, password: string) => Promise<void>;
  bootstrapFirstSuperAdmin: (email: string, displayName: string, password: string) => Promise<void>;
  signOutUser: () => Promise<void>;
  settings: SiteSettings;
  domains: DomainItem[];
  news: NewsArticle[];
  events: CorporateEvent[];
  projects: CorporateProject[];
  albums: MediaAlbum[];
  media: MediaAsset[];
  partners: PartnerOrg[];
  leadershipProfile: LeadershipProfile;
  achievements: AchievementRecord[];
  teamMembers: TeamMember[];
  pressCoverage: PressCoverageItem[];
  categories: EventCategoryItem[];
  esportsProfile: EsportsProfile;
  esportsEntities: EsportsEntityItem[];
  fromCloud: boolean;
  loading: boolean;
  loadError: string | null;
  refreshPortalData: () => Promise<void>;
  audioAccessRegistration: AudioCourseRegistration | null;
  audioAccessCourse: AudioCourse | null;
  audioRegistrantToken: string | null;
  audioSessionLoading: boolean;
  loginAudioRegistrant: (identifier: string, password: string) => Promise<AudioRegistrantLoginResponse>;
  logoutAudioRegistrant: () => Promise<void>;
  onlineCourses: OnlineCourse[];
  groupEntities: MicroLandGroupEntity[];
  audioCourses: AudioCourse[];
  onlineAccessGrants: Record<string, { registration: OnlineCourseRegistration; joinDetails: OnlineCourseJoinDetails }>;
  grantOnlineCourseAccess: (grant: { registration: OnlineCourseRegistration; joinDetails: OnlineCourseJoinDetails }) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

const LANG_STORAGE_KEY = 'microland-lang';
const AUDIO_REGISTRANT_TOKEN_KEY = 'microland-audio-registrant-token';

function readStoredLanguage(): Language {
  try {
    const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === 'ar' || saved === 'en') return saved;
  } catch {
    // Storage may be unavailable in private browsing contexts.
  }
  return 'ar';
}

function readStoredAudioToken(): string | null {
  try {
    const saved = window.localStorage.getItem(AUDIO_REGISTRANT_TOKEN_KEY);
    return saved && saved.length >= 20 ? saved : null;
  } catch {
    return null;
  }
}

function writeStoredAudioToken(token: string | null) {
  try {
    if (token) {
      window.localStorage.setItem(AUDIO_REGISTRANT_TOKEN_KEY, token);
    } else {
      window.localStorage.removeItem(AUDIO_REGISTRANT_TOKEN_KEY);
    }
  } catch {
    // Ignore storage failures.
  }
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Language>(readStoredLanguage);
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [adminRole, setAdminRole] = useState<AdminRole | null>(null);

  // Security: Local staff token & session strictly kept in React memory ONLY (never localStorage)
  const [staffToken, setStaffToken] = useState<string | null>(null);
  const [staffSession, setStaffSession] = useState<StaffUserSession | null>(null);

  const [settings, setSettings] = useState<SiteSettings>(EMPTY_SITE_SETTINGS);
  const [domains, setDomains] = useState<DomainItem[]>([]);
  const [news, setNews] = useState<NewsArticle[]>([]);
  const [events, setEvents] = useState<CorporateEvent[]>([]);
  const [projects, setProjects] = useState<CorporateProject[]>([]);
  const [albums, setAlbums] = useState<MediaAlbum[]>([]);
  const [media, setMedia] = useState<MediaAsset[]>([]);
  const [partners, setPartners] = useState<PartnerOrg[]>([]);
  const [leadershipProfile, setLeadershipProfile] = useState<LeadershipProfile>(EMPTY_LEADERSHIP_PROFILE);
  const [achievements, setAchievements] = useState<AchievementRecord[]>([]);
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [pressCoverage, setPressCoverage] = useState<PressCoverageItem[]>([]);
  const [categories, setCategories] = useState<EventCategoryItem[]>(EVENT_CATEGORIES);
  const [esportsProfile, setEsportsProfile] = useState<EsportsProfile>(EMPTY_ESPORTS_PROFILE);
  const [esportsEntities, setEsportsEntities] = useState<EsportsEntityItem[]>([]);
  const [audioAccessRegistration, setAudioAccessRegistration] = useState<AudioCourseRegistration | null>(null);
  const [audioAccessCourse, setAudioAccessCourse] = useState<AudioCourse | null>(null);
  const [audioRegistrantToken, setAudioRegistrantToken] = useState<string | null>(null);
  const [audioSessionLoading, setAudioSessionLoading] = useState(true);
  const [onlineCourses, setOnlineCourses] = useState<OnlineCourse[]>([]);
  const [groupEntities, setGroupEntities] = useState<MicroLandGroupEntity[]>([]);
  const [audioCourses, setAudioCourses] = useState<AudioCourse[]>([]);
  const [onlineAccessGrants, setOnlineAccessGrants] = useState<
    Record<string, { registration: OnlineCourseRegistration; joinDetails: OnlineCourseJoinDetails }>
  >({});

  const [fromCloud, setFromCloud] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const mountedRef = useRef(true);
  const portalAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      portalAbortRef.current?.abort();
    };
  }, []);

  const setLang = useCallback((next: Language) => {
    setLangState(next);
    document.documentElement.lang = next;
    document.documentElement.dir = next === 'ar' ? 'rtl' : 'ltr';
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, next);
    } catch {
      // Ignore storage write failures (private browsing / quota).
    }
  }, []);

  const toggleLang = useCallback(() => {
    setLang(lang === 'en' ? 'ar' : 'en');
  }, [lang, setLang]);

  const pick = useCallback(
    (en: string | undefined | null, ar: string | undefined | null) => {
      if (lang === 'ar') return (ar && ar.trim()) || en || '';
      return (en && en.trim()) || ar || '';
    },
    [lang],
  );

  const refreshPortalData = useCallback(async () => {
    portalAbortRef.current?.abort();
    const controller = new AbortController();
    portalAbortRef.current = controller;

    if (mountedRef.current) {
      setLoading(true);
      setLoadError(null);
    }

    try {
      const serverData = await fetchServerPublicPortal(controller.signal).catch((err) => {
        if (isAbortError(err)) throw err;
        return null;
      });
      if (controller.signal.aborted || !mountedRef.current) return;

      const cloudData =
        !isSupabaseConfigured && (!serverData || auth.currentUser)
          ? await fetchPublicPortalData().catch((err) => {
              if (isAbortError(err)) return null;
              return null;
            })
          : null;
      if (controller.signal.aborted || !mountedRef.current) return;

      if (serverData && serverData.settings) {
        setSettings({ ...EMPTY_SITE_SETTINGS, ...serverData.settings });
        if (Array.isArray(serverData.domains)) setDomains(serverData.domains);
        if (Array.isArray(serverData.news)) setNews(serverData.news);
        if (Array.isArray(serverData.events)) setEvents(serverData.events);
        if (Array.isArray(serverData.projects)) setProjects(serverData.projects);
        if (Array.isArray(serverData.media)) setMedia(serverData.media);
        if (Array.isArray(serverData.partners)) setPartners(serverData.partners);
        if (serverData.leadershipProfile) setLeadershipProfile(serverData.leadershipProfile);
        if (Array.isArray(serverData.achievements)) setAchievements(serverData.achievements);
        if (Array.isArray(serverData.teamMembers)) setTeamMembers(serverData.teamMembers);
        if (Array.isArray(serverData.pressCoverage)) setPressCoverage(serverData.pressCoverage);
        setCategories(
          Array.isArray(serverData.categories) && serverData.categories.length > 0
            ? serverData.categories
            : EVENT_CATEGORIES,
        );
        if (serverData.esportsProfile) {
          setEsportsProfile(serverData.esportsProfile);
        }
        setEsportsEntities(Array.isArray(serverData.esportsEntities) ? serverData.esportsEntities : []);
        if (Array.isArray(serverData.onlineCourses)) {
          setOnlineCourses(serverData.onlineCourses);
        }
        if (Array.isArray(serverData.groupEntities)) {
          setGroupEntities(serverData.groupEntities);
        }
        if (Array.isArray(serverData.audioCourses)) {
          setAudioCourses(serverData.audioCourses);
        }
      }
      if (cloudData) {
        if (!serverData && cloudData.fromCloud) {
          if (cloudData.settings) setSettings({ ...EMPTY_SITE_SETTINGS, ...cloudData.settings });
          if (Array.isArray(cloudData.domains)) setDomains(cloudData.domains);
          if (Array.isArray(cloudData.news)) setNews(cloudData.news);
          if (Array.isArray(cloudData.events)) setEvents(cloudData.events);
          if (Array.isArray(cloudData.projects)) setProjects(cloudData.projects);
          if (Array.isArray(cloudData.media)) setMedia(cloudData.media);
          if (Array.isArray(cloudData.partners)) setPartners(cloudData.partners);
        }
        if (Array.isArray(cloudData.albums)) setAlbums(cloudData.albums);
        setFromCloud(cloudData.fromCloud || Boolean(serverData));
      } else {
        setFromCloud(Boolean(serverData));
      }
    } catch (err) {
      if (isAbortError(err) || controller.signal.aborted || !mountedRef.current) {
        return;
      }
      setLoadError(err instanceof Error ? err.message : 'Unable to connect to portal database.');
    } finally {
      if (mountedRef.current && portalAbortRef.current === controller) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);

  useEffect(() => {
    void refreshPortalData();
  }, [refreshPortalData]);

  // Restore an approved audio registrant session (token stored locally after supervisor-issued login).
  useEffect(() => {
    let cancelled = false;
    const storedToken = readStoredAudioToken();
    if (!storedToken) {
      setAudioSessionLoading(false);
      return;
    }
    const restore = async () => {
      try {
        const res = await fetchAudioRegistrantSessionApi(storedToken);
        if (cancelled || !mountedRef.current) return;
        if (res.ok) {
          setAudioRegistrantToken(storedToken);
          setAudioAccessRegistration(res.registration);
          setAudioAccessCourse(res.course);
        } else {
          writeStoredAudioToken(null);
          setAudioRegistrantToken(null);
          setAudioAccessRegistration(null);
          setAudioAccessCourse(null);
        }
      } catch {
        if (!cancelled && mountedRef.current) {
          // Keep the stored token on transient network errors; it can be retried on next visit.
        }
      } finally {
        if (!cancelled && mountedRef.current) setAudioSessionLoading(false);
      }
    };
    void restore();
    return () => {
      cancelled = true;
    };
  }, []);

  const loginAudioRegistrant = useCallback(async (identifier: string, password: string) => {
    const res = await loginAudioRegistrantApi(identifier, password);
    if (res.ok) {
      writeStoredAudioToken(res.token);
      setAudioRegistrantToken(res.token);
      setAudioAccessRegistration(res.registration);
      setAudioAccessCourse(res.course);
    }
    return res;
  }, []);

  const logoutAudioRegistrant = useCallback(async () => {
    const token = audioRegistrantToken;
    writeStoredAudioToken(null);
    setAudioRegistrantToken(null);
    setAudioAccessRegistration(null);
    setAudioAccessCourse(null);
    if (token) {
      try {
        await logoutAudioRegistrantApi(token);
      } catch {
        // Local logout succeeded even if the network call failed.
      }
    }
  }, [audioRegistrantToken]);

  useEffect(() => {
    if (isSupabaseConfigured && supabase) {
      let cancelled = false;
      const syncSupabase = async () => {
        try {
          const staff = await getSupabaseStaffSession();
          if (cancelled || !mountedRef.current) return;
          if (staff) {
            setStaffToken('supabase-session');
            setStaffSession(staff);
            setAdminRole(staff.role);
          } else {
            setStaffToken(null);
            setStaffSession(null);
            setAdminRole(null);
          }
        } catch {
          if (!cancelled && mountedRef.current) {
            setStaffToken(null);
            setStaffSession(null);
            setAdminRole(null);
          }
        } finally {
          if (!cancelled && mountedRef.current) {
            setAuthReady(true);
          }
        }
      };

      void syncSupabase();
      const {
        data: { subscription },
      } = supabase.auth.onAuthStateChange(() => {
        void syncSupabase();
      });

      return () => {
        cancelled = true;
        subscription.unsubscribe();
      };
    }

    let cancelled = false;
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      if (cancelled || !mountedRef.current) return;
      setUser(nextUser);
      setAuthReady(true);

      if (nextUser && nextUser.email) {
        try {
          const role = await resolveMyAdminRole(nextUser.uid, nextUser.email);
          if (cancelled || !mountedRef.current) return;
          setAdminRole(role);
          if (isSuperAdminRole(role)) {
            const seeded = await seedInitialDataToFirestore(nextUser.uid, nextUser.email);
            if (seeded && !cancelled && mountedRef.current) {
              await refreshPortalData();
            }
          }
        } catch (err) {
          if (!isAbortError(err) && !cancelled && mountedRef.current) {
            setAdminRole(null);
          }
        }
      } else {
        setAdminRole(null);
      }
    });
    return () => {
      cancelled = true;
      unsub();
    };
  }, [refreshPortalData]);

  const signInWithGoogle = useCallback(async () => {
    try {
      await signInWithPopup(auth, googleAuthProvider);
    } catch (err) {
      const code = (err as { code?: unknown } | null)?.code;
      if (
        isAbortError(err) ||
        code === 'auth/popup-closed-by-user' ||
        code === 'auth/cancelled-popup-request'
      ) {
        return;
      }
      throw err;
    }
  }, []);

  const loginWithStaffCredentials = useCallback(async (email: string, password: string) => {
    const res = await loginStaffApi(email, password);
    setStaffToken(res.token);
    setStaffSession(res.user);
  }, []);

  const bootstrapFirstSuperAdmin = useCallback(async (email: string, displayName: string, password: string) => {
    const res = await submitFirstAdminBootstrap({ email, displayName, password });
    setStaffToken(res.token);
    setStaffSession(res.user);
  }, []);

  const signOutUser = useCallback(async () => {
    setStaffToken(null);
    setStaffSession(null);
    setAdminRole(null);
    if (isSupabaseConfigured) {
      await signOutSupabaseStaff().catch(() => null);
      return;
    }
    if (auth.currentUser) {
      try {
        await signOut(auth);
      } catch (err) {
        if (!isAbortError(err)) throw err;
      }
    }
  }, []);

  const activeActor = staffSession
    ? staffSession
    : user && adminRole
      ? {
          uid: user.uid,
          email: user.email || '',
          displayName: user.displayName || user.email || 'Staff User',
          role: adminRole,
          authSource: 'google' as const,
        }
      : null;

  const grantOnlineCourseAccess = useCallback(
    (grant: { registration: OnlineCourseRegistration; joinDetails: OnlineCourseJoinDetails }) => {
      setOnlineAccessGrants((prev) => ({
        ...prev,
        [grant.joinDetails.courseId]: grant,
      }));
    },
    [],
  );

  return (
    <AppContext.Provider
      value={{
        lang,
        setLang,
        toggleLang,
        pick,
        user,
        authReady,
        adminRole: activeActor?.role ?? adminRole,
        staffToken,
        staffSession,
        activeActor,
        signInWithGoogle,
        loginWithStaffCredentials,
        bootstrapFirstSuperAdmin,
        signOutUser,
        settings,
        domains,
        news,
        events,
        projects,
        albums,
        media,
        partners,
        leadershipProfile,
        achievements,
        teamMembers,
        pressCoverage,
        categories,
        esportsProfile,
        esportsEntities,
        fromCloud,
        loading,
        loadError,
        refreshPortalData,
        audioAccessRegistration,
        audioAccessCourse,
        audioRegistrantToken,
        audioSessionLoading,
        loginAudioRegistrant,
        logoutAudioRegistrant,
        onlineCourses,
        groupEntities,
        audioCourses,
        onlineAccessGrants,
        grantOnlineCourseAccess,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
