import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Bell,
  Briefcase,
  CalendarDays,
  CalendarPlus,
  CheckCircle2,
  FilePlus2,
  Gamepad2,
  Globe,
  GraduationCap,
  Handshake,
  Headphones,
  History,
  Image as ImageIcon,
  KeyRound,
  Layers,
  LayoutDashboard,
  Lock,
  LogOut,
  MessageSquare,
  Mic,
  Newspaper,
  Settings,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  Users,
  Video,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import {
  fetchAdminWorkspaceApi,
  fetchAudioRegistrationsApi,
  fetchBootstrapStatus,
  type AdminWorkspacePayload,
} from '../services/cmsApiService';
import { fetchAdminDashboardCollections } from '../services/firestoreService';
import { isSupabaseConfigured } from '../lib/supabase';
import { canAccessSection, isAbortError, type AdminSection } from '../utils/nexusLogic';
import { NexusLogo } from '../components/NexusLogo';
import { AdminOverview } from '../components/admin/AdminOverview';
import { AdminNewsManager } from '../components/admin/AdminNewsManager';
import { AdminEventsManager } from '../components/admin/AdminEventsManager';
import { AdminEventWizard } from '../components/admin/AdminEventWizard';
import {
  AdminDomainsManager,
  AdminMediaManager,
  AdminProjectsManager,
  AdminSpeakersManager,
  AdminSponsorsManager,
} from '../components/admin/AdminCatalogManagers';
import { AdminLeadershipTeamManager } from '../components/admin/AdminLeadershipTeamManager';
import {
  AdminActivityLogsView,
  AdminMessagesManager,
  AdminSettingsManager,
  AdminUsersManager,
} from '../components/admin/AdminMessagesAndGovernance';
import { AdminEsportsManager } from '../components/admin/AdminEsportsManager';
import { AdminAudioRegistrationsManager } from '../components/admin/AdminAudioRegistrationsManager';
import { AdminAudioCoursesManager } from '../components/admin/AdminAudioCoursesManager';
import { AdminOnlineCoursesManager } from '../components/admin/AdminOnlineCoursesManager';
import { AdminTrainingDepartmentsManager } from '../components/admin/AdminTrainingDepartmentsManager';
import type { ContactMessage, EventRegistration } from '../types/nexus';

const AUDIO_ALERTS_MUTED_KEY = 'nexus_audio_alerts_muted';

function playAdminAlertChime() {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.setValueAtTime(1175, ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.08, ctx.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.32);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.34);
    osc.onended = () => {
      void ctx.close().catch(() => undefined);
    };
  } catch {
    // Browsers may block audio until the user interacts with the page.
  }
}

export function AdminDashboardPage({ navigate }: { navigate: (to: string) => void }) {
  const {
    lang,
    toggleLang,
    user,
    authReady,
    adminRole,
    staffToken,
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
    media,
    partners,
    leadershipProfile,
    achievements,
    teamMembers,
    pressCoverage,
    categories,
    esportsProfile,
    esportsEntities,
    refreshPortalData,
  } = useApp();

  const [section, setSection] = useState<AdminSection>('overview');
  const [loadingAdmin, setLoadingAdmin] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [audioBellOpen, setAudioBellOpen] = useState(false);
  const [audioAlertsMuted, setAudioAlertsMuted] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(AUDIO_ALERTS_MUTED_KEY) === '1';
    } catch {
      return false;
    }
  });

  // Admin Login Console Gate state
  const [adminConsoleOpen, setAdminConsoleOpen] = useState(false);
  const [bootstrapRequired, setBootstrapRequired] = useState<boolean | null>(null);
  const [authMode, setAuthMode] = useState<'login' | 'bootstrap'>('login');
  const [emailInput, setEmailInput] = useState('');
  const [nameInput, setNameInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSubmitting, setAuthSubmitting] = useState(false);

  const [workspace, setWorkspace] = useState<AdminWorkspacePayload>({
    settings,
    domains,
    news,
    events,
    projects,
    media,
    partners,
    leadershipProfile,
    achievements,
    teamMembers,
    pressCoverage,
    categories,
    esportsProfile,
    esportsEntities,
    registrations: [],
    audioCourseRegistrations: [],
    onlineCourses: [],
    onlineCourseRegistrations: [],
    messages: [],
    speakers: [],
    sponsors: [],
    admins: [],
    activityLogs: [],
  });
  const [registrations, setRegistrations] = useState<EventRegistration[]>([]);
  const [messages, setMessages] = useState<ContactMessage[]>([]);

  const adminAbortRef = useRef<AbortController | null>(null);
  const mountedRef = useRef(true);
  const toastTimerRef = useRef<number | null>(null);
  const knownPendingAudioIdsRef = useRef<Set<string>>(new Set());
  const audioPollReadyRef = useRef(false);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      adminAbortRef.current?.abort();
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      if (mountedRef.current) setToast(null);
    }, 4500);
  }, []);

  const canViewAudioRegistrations = canAccessSection(activeActor?.role ?? adminRole, 'audio_registrations');
  const pendingAudioRegistrations = useMemo(
    () => (workspace.audioCourseRegistrations || []).filter((r) => r.approvalStatus === 'Pending'),
    [workspace.audioCourseRegistrations],
  );
  const pendingAudioCount = pendingAudioRegistrations.length;

  useEffect(() => {
    const controller = new AbortController();
    fetchBootstrapStatus(controller.signal)
      .then((res) => {
        if (controller.signal.aborted || !mountedRef.current) return;
        setBootstrapRequired(res.bootstrapRequired);
        if (res.bootstrapRequired) {
          setAuthMode('bootstrap');
        }
      })
      .catch((err) => {
        if (isAbortError(err) || controller.signal.aborted || !mountedRef.current) return;
        setBootstrapRequired(false);
      });
    return () => controller.abort();
  }, []);

  const loadAdmin = useCallback(async () => {
    if (!activeActor) return;
    adminAbortRef.current?.abort();
    const controller = new AbortController();
    adminAbortRef.current = controller;

    setLoadingAdmin(true);
    try {
      const [ws, fsData] = await Promise.all([
        fetchAdminWorkspaceApi(staffToken, controller.signal),
        !isSupabaseConfigured && user && !staffToken
          ? fetchAdminDashboardCollections(activeActor.role).catch(() => null)
          : Promise.resolve(null),
      ]);
      if (controller.signal.aborted || !mountedRef.current) return;
      setWorkspace(ws);
      knownPendingAudioIdsRef.current = new Set(
        (ws.audioCourseRegistrations || [])
          .filter((r) => r.approvalStatus === 'Pending')
          .map((r) => r.id),
      );
      audioPollReadyRef.current = true;
      setRegistrations(ws.registrations?.length ? ws.registrations : fsData?.registrations || []);
      setMessages(ws.messages?.length ? ws.messages : fsData?.messages || []);
      await refreshPortalData();
    } catch (err) {
      if (isAbortError(err) || controller.signal.aborted || !mountedRef.current) return;
      notify(err instanceof Error ? err.message : 'Unable to load admin records');
    } finally {
      if (mountedRef.current && adminAbortRef.current === controller) {
        setLoadingAdmin(false);
      }
    }
  }, [activeActor, staffToken, user, refreshPortalData]);

  useEffect(() => {
    if (activeActor) {
      void loadAdmin();
    }
  }, [activeActor, loadAdmin]);

  useEffect(() => {
    if (!activeActor) {
      knownPendingAudioIdsRef.current = new Set();
      audioPollReadyRef.current = false;
      setAudioBellOpen(false);
      return;
    }

    let cancelled = false;
    let inFlight = false;

    const pollAudioRegistrations = async () => {
      if (cancelled || inFlight) return;
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      inFlight = true;
      try {
        const list = await fetchAudioRegistrationsApi(staffToken);
        if (cancelled || !mountedRef.current) return;
        const pending = list.filter((r) => r.approvalStatus === 'Pending');
        const fresh = audioPollReadyRef.current
          ? pending.filter((r) => !knownPendingAudioIdsRef.current.has(r.id))
          : [];
        knownPendingAudioIdsRef.current = new Set(pending.map((r) => r.id));
        audioPollReadyRef.current = true;
        setWorkspace((prev) => ({ ...prev, audioCourseRegistrations: list }));
        if (fresh.length > 0 && canViewAudioRegistrations) {
          const first = fresh[0];
          const courseLabel = first.courseInterest || first.courseId || '';
          notify(
            lang === 'ar'
              ? `طلب تسجيل جديد في الدورات المسموعة: ${first.fullName}${courseLabel ? ` — ${courseLabel}` : ''}`
              : `New audio course registration: ${first.fullName}${courseLabel ? ` — ${courseLabel}` : ''}`,
          );
          if (!audioAlertsMuted) playAdminAlertChime();
        }
      } catch {
        // Keep the last loaded data; transient polling failures stay silent.
      } finally {
        inFlight = false;
      }
    };

    const timer = window.setInterval(() => {
      void pollAudioRegistrations();
    }, 30000);
    const handleWake = () => {
      if (document.visibilityState === 'visible') void pollAudioRegistrations();
    };
    document.addEventListener('visibilitychange', handleWake);
    window.addEventListener('focus', handleWake);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', handleWake);
      window.removeEventListener('focus', handleWake);
    };
  }, [activeActor, staffToken, canViewAudioRegistrations, lang, notify, audioAlertsMuted]);

  useEffect(() => {
    const role = activeActor?.role ?? adminRole;
    if (activeActor && role && !canAccessSection(role, section)) {
      setSection('overview');
    }
  }, [activeActor, adminRole, section]);

  const handleStaffSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthSubmitting(true);
    try {
      if (authMode === 'bootstrap') {
        await bootstrapFirstSuperAdmin(emailInput.trim(), nameInput.trim(), passwordInput);
        setBootstrapRequired(false);
        notify(lang === 'ar' ? 'تم إنشاء حساب Super Admin وتفعيل الجلسة بنجاح' : 'Super Admin initialized');
      } else {
        await loginWithStaffCredentials(emailInput.trim(), passwordInput);
        notify(lang === 'ar' ? 'تم تسجيل دخول المشرف بنجاح' : 'Admin session authenticated');
      }
      setPasswordInput('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setAuthSubmitting(false);
    }
  };

  if (!authReady && !activeActor) {
    return (
      <div className="min-h-screen bg-[#071426] text-white flex items-center justify-center">
        <p className="text-sm text-slate-300">
          {lang === 'ar' ? 'جارٍ التحقق من الجلسة الأمنية...' : 'Verifying security session...'}
        </p>
      </div>
    );
  }

  // Unauthenticated -> Show Nexus Gate with Prominent "دخول المشرفين | ADMIN ACCESS" Button & Console
  if (!activeActor && !user) {
    return (
      <div className="min-h-screen bg-[#071426] text-white flex items-center justify-center p-6">
        <div className="max-w-lg w-full bg-[#102C50]/65 border border-white/15 rounded-2xl p-8 space-y-6 shadow-2xl">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <NexusLogo className="w-10 h-10" />
              <div>
                <h1 className="text-xl font-bold">MICRO LAND NEXUS</h1>
                <p className="text-xs text-[#D4AF37]">
                  {lang === 'ar' ? 'بوابة الدخول المؤسسية ولوحة القيادة' : 'Corporate Portal & Executive Console'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={toggleLang}
              className="px-3 py-1.5 border border-white/15 rounded-lg text-xs font-semibold hover:bg-white/10 cursor-pointer"
            >
              {lang === 'ar' ? 'EN' : 'العربية'}
            </button>
          </div>

          {!adminConsoleOpen ? (
            <div className="space-y-4">
              <p className="text-sm text-slate-300 leading-relaxed">
                {lang === 'ar'
                  ? 'مرحباً بك في بوابة MicroLand Nexus. الدخول إلى إدارة الفعاليات والأخبار وملف القيادة مقصور على المشرفين المعتمدين.'
                  : 'Welcome to MicroLand Nexus. Administrative access to events, newsroom, leadership profile, and system governance is restricted to authorized staff.'}
              </p>

              <button
                type="button"
                data-testid="admin-access-btn"
                onClick={() => setAdminConsoleOpen(true)}
                className="w-full py-3.5 px-4 bg-[#D4AF37] text-[#071426] font-bold text-sm rounded-xl hover:bg-[#E5C158] transition-colors flex items-center justify-center gap-2.5 shadow-lg cursor-pointer"
              >
                <ShieldCheck className="w-5 h-5" />
                <span>دخول المشرفين | ADMIN ACCESS</span>
              </button>

              <button
                type="button"
                onClick={() => navigate('/')}
                className="w-full py-2.5 border border-white/15 rounded-xl text-xs font-semibold text-slate-200 hover:bg-white/5 cursor-pointer"
              >
                {lang === 'ar' ? 'العودة إلى الموقع العام للزوار' : 'Return to Public Visitor Portal'}
              </button>
            </div>
          ) : (
            <div className="space-y-5 pt-2 border-t border-white/10">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Lock className="w-4 h-4 text-[#D4AF37]" />
                  <h2 className="text-sm font-bold">
                    {authMode === 'bootstrap'
                      ? lang === 'ar'
                        ? 'إعداد أول مشرف عام (Platform Super Admin)'
                        : 'First-Run Platform Super Admin Setup'
                      : lang === 'ar'
                        ? 'واجهة دخول المشرفين'
                        : 'Admin Console Authentication'}
                  </h2>
                </div>
                {bootstrapRequired === true && (
                  <button
                    type="button"
                    onClick={() => setAuthMode((m) => (m === 'bootstrap' ? 'login' : 'bootstrap'))}
                    className="text-[11px] text-[#D4AF37] hover:underline cursor-pointer"
                  >
                    {authMode === 'bootstrap'
                      ? lang === 'ar'
                        ? 'لدي حساب مسبق؟'
                        : 'Use Login'
                      : lang === 'ar'
                        ? 'إعداد أول مشرف'
                        : 'First-Run Setup'}
                  </button>
                )}
              </div>

              {authError && (
                <div className="p-3 bg-rose-500/20 border border-rose-400/40 rounded-lg text-xs text-rose-100">
                  {authError}
                </div>
              )}

              <form onSubmit={handleStaffSubmit} className="space-y-3.5">
                {authMode === 'bootstrap' && (
                  <div>
                    <label className="block text-xs text-slate-300 mb-1">
                      {lang === 'ar' ? 'الاسم الكامل للمشرف العام' : 'Super Admin Display Name'}
                    </label>
                    <input
                      required
                      value={nameInput}
                      onChange={(e) => setNameInput(e.target.value)}
                      placeholder={lang === 'ar' ? 'المشرف العام - مايكرولاند' : 'MicroLand Super Admin'}
                      className="w-full px-3.5 py-2.5 bg-[#071426] border border-white/20 rounded-lg text-sm text-white focus:border-[#D4AF37] outline-none"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs text-slate-300 mb-1">
                    {lang === 'ar' ? 'البريد الإلكتروني الرسمي' : 'Staff Email'}
                  </label>
                  <input
                    required
                    type="email"
                    dir="ltr"
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    placeholder="admin@microland.org"
                    className="w-full px-3.5 py-2.5 bg-[#071426] border border-white/20 rounded-lg text-sm text-white focus:border-[#D4AF37] outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs text-slate-300 mb-1">
                    {lang === 'ar' ? 'كلمة المرور' : 'Password'}
                  </label>
                  <input
                    required
                    type="password"
                    dir="ltr"
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    placeholder="••••••••••••"
                    className="w-full px-3.5 py-2.5 bg-[#071426] border border-white/20 rounded-lg text-sm text-white focus:border-[#D4AF37] outline-none"
                  />
                  {authMode === 'bootstrap' && (
                    <p className="text-[11px] text-slate-400 mt-1">
                      {lang === 'ar'
                        ? 'يجب أن تتكون كلمة المرور من 10 خانات على الأقل وتتضمن حرفاً كبيراً وصغيراً ورقماً.'
                        : 'Must be at least 10 characters with uppercase, lowercase, and a digit.'}
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={authSubmitting}
                  className="w-full py-3 bg-[#D4AF37] text-[#071426] font-bold text-sm rounded-xl hover:bg-[#E5C158] transition-colors cursor-pointer disabled:opacity-50"
                >
                  {authSubmitting
                    ? '...'
                    : authMode === 'bootstrap'
                      ? lang === 'ar'
                        ? 'إنشاء أول مشرف عام والدخول'
                        : 'Initialize Super Admin & Enter'
                      : lang === 'ar'
                        ? 'تسجيل الدخول للوحة الإدارة'
                        : 'Sign In to Admin Console'}
                </button>
              </form>

              {!isSupabaseConfigured && (
                <>
                  <div className="relative flex items-center py-1">
                    <div className="flex-grow border-t border-white/10" />
                    <span className="shrink mx-3 text-[11px] text-slate-400">
                      {lang === 'ar' ? 'أو' : 'OR'}
                    </span>
                    <div className="flex-grow border-t border-white/10" />
                  </div>

                  <button
                    type="button"
                    onClick={async () => {
                      setAuthError(null);
                      try {
                        await signInWithGoogle();
                      } catch (err) {
                        if (!isAbortError(err)) {
                          setAuthError(err instanceof Error ? err.message : 'Google Sign-In failed');
                        }
                      }
                    }}
                    className="w-full py-2.5 bg-white/10 border border-white/15 text-white font-semibold text-xs rounded-xl hover:bg-white/15 transition-colors cursor-pointer"
                  >
                    {lang === 'ar' ? 'دخول الموظفين المعتمدين عبر Google' : 'Staff Sign-In with Google'}
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={() => setAdminConsoleOpen(false)}
                className="w-full py-2 text-xs text-slate-400 hover:text-white cursor-pointer"
              >
                {lang === 'ar' ? 'إلغاء والعودة' : 'Back'}
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Signed into Google without active staff role
  if (!activeActor && user) {
    return (
      <div className="min-h-screen bg-[#071426] text-white flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-[#102C50]/60 border border-white/15 rounded-xl p-8 text-center space-y-4">
          <ShieldAlert className="w-10 h-10 text-amber-400 mx-auto" />
          <h1 className="text-xl font-bold">403 · {lang === 'ar' ? 'غير مصرح بالدخول' : 'Access Restricted'}</h1>
          <p className="text-sm text-slate-300">
            {lang === 'ar'
              ? `الحساب ${user.email} لا يملك صلاحية إدارية نشطة حالياً.`
              : `Account ${user.email} does not hold an active administrative role.`}
          </p>
          <div className="flex justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => void signOutUser().catch(() => null)}
              className="px-4 py-2 border border-white/20 rounded-lg text-xs font-semibold cursor-pointer"
            >
              {lang === 'ar' ? 'تسجيل الخروج' : 'Sign Out'}
            </button>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="px-4 py-2 bg-[#D4AF37] text-[#071426] rounded-lg text-xs font-semibold cursor-pointer"
            >
              {lang === 'ar' ? 'الموقع العام' : 'Public Portal'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Unified Institutional Tracks & Governance Navigation
  const navItems: Array<{ id: AdminSection; en: string; ar: string; icon: any }> = [
    { id: 'overview', en: 'Dashboard Overview', ar: 'لوحة المعلومات والمؤشرات', icon: LayoutDashboard },
    { id: 'esports', en: 'Academy & Club', ar: 'أكاديمية ونادي مايكرولاند', icon: Gamepad2 },
    { id: 'event_wizard', en: 'Add New Event', ar: 'إضافة فعالية جديدة', icon: CalendarPlus },
    { id: 'events', en: 'Manage Events', ar: 'إدارة الفعاليات', icon: CalendarDays },
    { id: 'add_news', en: 'Add New News', ar: 'إضافة خبر جديد', icon: FilePlus2 },
    { id: 'news', en: 'Manage News', ar: 'إدارة الأخبار', icon: Newspaper },
    { id: 'media', en: 'Photos, Videos & PDFs', ar: 'إدارة الصور والفيديوهات', icon: ImageIcon },
    { id: 'conferences', en: 'Manage Conferences', ar: 'إدارة المؤتمرات', icon: Award },
    { id: 'speakers', en: 'Manage Speakers', ar: 'إدارة المتحدثين', icon: Mic },
    { id: 'sponsors', en: 'Sponsors & Partners', ar: 'إدارة الرعاة والشركاء', icon: Handshake },
    { id: 'team', en: 'MicroLand Team Members', ar: 'إدارة أعضاء فريق مايكرولاند', icon: Users },
    { id: 'leadership', en: 'Profile, Bio & Achievements', ar: 'إدارة القيادة والإنجازات والصحافة', icon: UserCheck },
    { id: 'projects', en: 'Projects', ar: 'المشروعات والمبادرات', icon: Briefcase },
    { id: 'domains', en: 'Domains', ar: 'مجالات العمل', icon: Layers },
    { id: 'training_departments', en: 'Training Center Departments', ar: 'أقسام مركز التدريب', icon: GraduationCap },
    { id: 'online_courses', en: 'Online Courses (Meet & Zoom)', ar: 'الدورات الأونلاين (Meet & Zoom)', icon: Video },
    { id: 'audio_courses', en: 'Audio Courses & Media', ar: 'الدورات المسموعة ووسائطها', icon: Headphones },
    { id: 'audio_registrations', en: 'Audio Registrants', ar: 'المسجلون في الدورات المسموعة', icon: Headphones },
    { id: 'messages', en: 'Visitor Inquiries', ar: 'رسائل الزوار', icon: MessageSquare },
    { id: 'users', en: 'Admin Accounts & Password', ar: 'إدارة حسابات المشرفين', icon: KeyRound },
    { id: 'audit', en: 'Admin Activity Logs', ar: 'سجل أنشطة المشرفين', icon: History },
    { id: 'settings', en: 'Site Settings', ar: 'إعدادات الموقع', icon: Settings },
  ];

  const allowedNav = navItems.filter((item) => canAccessSection(activeActor?.role ?? adminRole, item.id));
  const currentRole = activeActor?.role ?? adminRole;
  const sponsorsMode: 'both' | 'sponsors' | 'partners' =
    currentRole === 'Micro Land Group Manager'
      ? 'partners'
      : canAccessSection(currentRole, 'partners')
        ? 'both'
        : 'sponsors';

  const toggleAudioAlertsMuted = () => {
    setAudioAlertsMuted((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(AUDIO_ALERTS_MUTED_KEY, next ? '1' : '0');
      } catch {
        // Ignore storage failures (private browsing, etc.).
      }
      return next;
    });
  };

  return (
    <div className="min-h-screen bg-[#F2F5F9] flex flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className="w-full lg:w-72 bg-[#071426] text-white shrink-0 flex flex-col justify-between border-b lg:border-b-0 lg:border-e border-white/10">
        <div>
          <div className="p-5 border-b border-white/10 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <NexusLogo className="w-8 h-8" />
              <div>
                <p className="text-sm font-bold">MICRO LAND NEXUS</p>
                <p className="text-[11px] text-[#D4AF37]">{activeActor?.role}</p>
              </div>
            </div>
          </div>

          <nav className="p-3 flex lg:flex-col gap-1 overflow-x-auto">
            {allowedNav.map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active ? 'bg-[#102C50] text-[#D4AF37]' : 'text-slate-300 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{lang === 'ar' ? item.ar : item.en}</span>
                  {item.id === 'audio_registrations' && pendingAudioCount > 0 && (
                    <span className="ms-auto inline-flex min-w-5 h-5 px-1.5 items-center justify-center rounded-full bg-[#D4AF37] text-[#071426] text-[10px] font-bold font-mono-tabular">
                      {pendingAudioCount > 99 ? '99+' : pendingAudioCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-white/10 space-y-2 hidden lg:block">
          <p className="text-xs font-semibold text-white truncate">{activeActor?.displayName}</p>
          <p className="text-[11px] text-slate-400 truncate">{activeActor?.email}</p>
          <button
            type="button"
            onClick={() => void signOutUser().catch(() => null)}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold text-rose-300 hover:bg-white/5 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>{lang === 'ar' ? 'تسجيل الخروج' : 'Sign Out'}</span>
          </button>
        </div>
      </aside>

      {/* Workspace Main */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-slate-200 px-6 flex items-center justify-between gap-4">
          <p className="text-sm font-semibold text-[#071426] truncate">
            {lang === 'ar' ? 'لوحة إدارة MicroLand Nexus' : 'MicroLand Nexus Admin Console'} / {section}
          </p>
          <div className="flex items-center gap-3 shrink-0">
            {canViewAudioRegistrations && (
              <div className="relative">
                <button
                  type="button"
                  aria-label={lang === 'ar' ? 'إشعارات الدورات المسموعة' : 'Audio course notifications'}
                  aria-expanded={audioBellOpen}
                  onClick={() => setAudioBellOpen((open) => !open)}
                  className={`relative inline-flex items-center justify-center w-9 h-9 rounded-lg border transition-colors cursor-pointer ${
                    pendingAudioCount > 0
                      ? 'border-[#D4AF37] bg-amber-50 text-[#071426] hover:bg-amber-100'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <Bell className="w-4 h-4" aria-hidden="true" />
                  {pendingAudioCount > 0 && (
                    <span className="absolute -top-1.5 -end-1.5 min-w-5 h-5 px-1 rounded-full bg-[#071426] text-[#D4AF37] text-[10px] font-bold flex items-center justify-center font-mono-tabular">
                      {pendingAudioCount > 99 ? '99+' : pendingAudioCount}
                    </span>
                  )}
                </button>
                {audioBellOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-30"
                      onClick={() => setAudioBellOpen(false)}
                      aria-hidden="true"
                    />
                    <div className="absolute end-0 top-full mt-2 w-80 max-w-[calc(100vw-2rem)] bg-white border border-slate-200 rounded-xl shadow-2xl z-40 overflow-hidden">
                      <div className="bg-[#071426] text-white px-4 py-3 flex items-start justify-between gap-2">
                        <div>
                          <p className="text-xs font-bold text-[#D4AF37]">
                            {lang === 'ar' ? 'إشعارات الدورات المسموعة' : 'Audio Course Notifications'}
                          </p>
                          <p className="text-[11px] text-slate-300 mt-0.5">
                            {pendingAudioCount > 0
                              ? lang === 'ar'
                                ? `${pendingAudioCount} طلب بانتظار الموافقة`
                                : `${pendingAudioCount} pending approval`
                              : lang === 'ar'
                                ? 'لا توجد طلبات معلقة'
                                : 'No pending requests'}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={toggleAudioAlertsMuted}
                          title={
                            audioAlertsMuted
                              ? lang === 'ar'
                                ? 'تشغيل صوت التنبيه'
                                : 'Enable alert sound'
                              : lang === 'ar'
                                ? 'كتم صوت التنبيه'
                                : 'Mute alert sound'
                          }
                          aria-label={
                            audioAlertsMuted
                              ? lang === 'ar'
                                ? 'تشغيل صوت التنبيه'
                                : 'Enable alert sound'
                              : lang === 'ar'
                                ? 'كتم صوت التنبيه'
                                : 'Mute alert sound'
                          }
                          className="p-1.5 rounded-lg text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer shrink-0"
                        >
                          {audioAlertsMuted ? (
                            <VolumeX className="w-4 h-4" aria-hidden="true" />
                          ) : (
                            <Volume2 className="w-4 h-4" aria-hidden="true" />
                          )}
                        </button>
                      </div>
                      {pendingAudioRegistrations.length === 0 ? (
                        <p className="p-4 text-xs text-slate-500">
                          {lang === 'ar'
                            ? 'لا توجد طلبات تسجيل جديدة حالياً.'
                            : 'No new registration requests right now.'}
                        </p>
                      ) : (
                        <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                          {pendingAudioRegistrations.slice(0, 5).map((reg) => (
                            <button
                              key={reg.id}
                              type="button"
                              onClick={() => {
                                setSection('audio_registrations');
                                setAudioBellOpen(false);
                              }}
                              className="w-full text-start px-4 py-3 hover:bg-amber-50/60 transition-colors cursor-pointer space-y-1"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-bold text-[#071426] truncate">
                                  {reg.fullName || reg.email}
                                </span>
                                <span className="text-[10px] font-mono-tabular text-slate-500 shrink-0">
                                  {reg.registrationCode}
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-600 truncate">
                                {reg.courseInterest || reg.courseId || '-'}
                              </p>
                              {reg.createdAt && (
                                <p className="text-[10px] text-slate-400">
                                  {new Date(reg.createdAt).toLocaleString(lang === 'ar' ? 'ar-SD' : 'en-GB', {
                                    dateStyle: 'medium',
                                    timeStyle: 'short',
                                  })}
                                </p>
                              )}
                            </button>
                          ))}
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setSection('audio_registrations');
                          setAudioBellOpen(false);
                        }}
                        className="w-full px-4 py-2.5 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-[#8A6A10] border-t border-slate-200 cursor-pointer"
                      >
                        {lang === 'ar' ? 'فتح قسم المسجلين في الدورات المسموعة' : 'Open Audio Registrants'}
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}
            <button
              type="button"
              onClick={toggleLang}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-slate-200 rounded-lg text-xs font-semibold cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>{lang === 'en' ? 'العربية' : 'EN'}</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="px-3.5 py-1.5 bg-[#071426] text-white text-xs font-semibold rounded-lg cursor-pointer"
            >
              {lang === 'ar' ? 'الموقع العام' : 'Public Site'}
            </button>
          </div>
        </header>

        <main className="p-6 flex-1 space-y-6">
          {toast && (
            <div className="bg-[#071426] text-white px-4 py-3 rounded-lg text-xs font-semibold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#D4AF37]" />
              <span>{toast}</span>
            </div>
          )}

          {loadingAdmin ? (
            <div className="p-12 text-center text-sm text-slate-500">
              {lang === 'ar' ? 'جارٍ تحميل بيانات لوحة التحكم...' : 'Loading administrative workspace...'}
            </div>
          ) : (
            <>
              {section === 'overview' && (
                <AdminOverview
                  news={workspace.news}
                  events={workspace.events}
                  projects={workspace.projects}
                  registrations={registrations}
                  messages={messages}
                  auditLogs={workspace.activityLogs}
                  audioPendingCount={canViewAudioRegistrations ? pendingAudioCount : 0}
                  onNavigateSection={setSection}
                />
              )}
              {section === 'esports' && (
                <AdminEsportsManager
                  lang={lang}
                  staffToken={staffToken}
                  profile={workspace.esportsProfile}
                  entities={workspace.esportsEntities}
                  onRefresh={loadAdmin}
                  notify={notify}
                />
              )}
              {section === 'event_wizard' && (
                <AdminEventWizard
                  notify={notify}
                  onCancel={() => setSection('events')}
                  onSaved={async () => {
                    await loadAdmin();
                    setSection('events');
                  }}
                />
              )}
              {section === 'events' && (
                <AdminEventsManager
                  events={workspace.events}
                  registrations={registrations}
                  onRefresh={loadAdmin}
                  notify={notify}
                />
              )}
              {section === 'conferences' && (
                <AdminEventsManager
                  events={workspace.events}
                  registrations={registrations}
                  onRefresh={loadAdmin}
                  notify={notify}
                  filterConferencesOnly
                />
              )}
              {section === 'add_news' && (
                <AdminNewsManager news={workspace.news} onRefresh={loadAdmin} notify={notify} defaultOpenNew />
              )}
              {section === 'news' && (
                <AdminNewsManager news={workspace.news} onRefresh={loadAdmin} notify={notify} />
              )}
              {section === 'media' && (
                <AdminMediaManager
                  media={workspace.media}
                  events={workspace.events}
                  onRefresh={loadAdmin}
                  notify={notify}
                />
              )}
              {section === 'speakers' && (
                <AdminSpeakersManager
                  speakers={workspace.speakers}
                  events={workspace.events}
                  onRefresh={loadAdmin}
                  notify={notify}
                />
              )}
              {(section === 'sponsors' || section === 'partners') && (
                <AdminSponsorsManager
                  sponsors={workspace.sponsors}
                  partners={workspace.partners}
                  events={workspace.events}
                  onRefresh={loadAdmin}
                  notify={notify}
                  mode={sponsorsMode}
                />
              )}
              {section === 'team' && (
                <AdminLeadershipTeamManager
                  profile={workspace.leadershipProfile}
                  achievements={workspace.achievements}
                  teamMembers={workspace.teamMembers}
                  pressCoverage={workspace.pressCoverage}
                  onRefresh={loadAdmin}
                  notify={notify}
                  defaultSubTab="team"
                />
              )}
              {section === 'leadership' && (
                <AdminLeadershipTeamManager
                  profile={workspace.leadershipProfile}
                  achievements={workspace.achievements}
                  teamMembers={workspace.teamMembers}
                  pressCoverage={workspace.pressCoverage}
                  onRefresh={loadAdmin}
                  notify={notify}
                  defaultSubTab="profile"
                />
              )}
              {section === 'projects' && (
                <AdminProjectsManager projects={workspace.projects} onRefresh={loadAdmin} notify={notify} />
              )}
              {section === 'domains' && (
                <AdminDomainsManager domains={workspace.domains} onRefresh={loadAdmin} notify={notify} />
              )}
              {section === 'training_departments' && (
                <AdminTrainingDepartmentsManager
                  groupEntities={workspace.groupEntities || []}
                  onRefresh={loadAdmin}
                  notify={notify}
                />
              )}
              {section === 'online_courses' && (
                <AdminOnlineCoursesManager
                  courses={workspace.onlineCourses || []}
                  registrations={workspace.onlineCourseRegistrations || []}
                  onRefresh={loadAdmin}
                  notify={notify}
                />
              )}
              {section === 'audio_courses' && (
                <AdminAudioCoursesManager
                  courses={workspace.audioCourses || []}
                  onRefresh={loadAdmin}
                  notify={notify}
                />
              )}
              {section === 'audio_registrations' && (
                <AdminAudioRegistrationsManager
                  registrations={workspace.audioCourseRegistrations || []}
                  onRefresh={loadAdmin}
                  notify={notify}
                />
              )}
              {section === 'messages' && (
                <AdminMessagesManager messages={messages} onRefresh={loadAdmin} notify={notify} />
              )}
              {section === 'users' && (
                <AdminUsersManager admins={workspace.admins} onRefresh={loadAdmin} notify={notify} />
              )}
              {section === 'audit' && <AdminActivityLogsView auditLogs={workspace.activityLogs} />}
              {section === 'settings' && (
                <AdminSettingsManager initialSettings={workspace.settings} onRefresh={loadAdmin} notify={notify} />
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
