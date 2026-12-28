import React, { useMemo, useState } from 'react';
import {
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  KeyRound,
  Lock,
  Search,
  Unlock,
  UserCheck,
  Video,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { submitPublicOnlineCourseRegistrationApi } from '../services/cmsApiService';
import type { OnlineCourse, OnlineCourseStatus, OnlinePlatform } from '../types/nexus';
import {
  onlineCourseRegistrationSchema,
  sanitizeMeetingUrl,
  translateTimeLabel,
} from '../utils/nexusLogic';

export function OnlineCoursesPage() {
  const { lang, pick, onlineCourses, onlineAccessGrants, grantOnlineCourseAccess } = useApp();

  const visibleCourses = useMemo(
    () => onlineCourses.filter((c) => !c.isHidden),
    [onlineCourses],
  );

  const [platformFilter, setPlatformFilter] = useState<'All' | OnlinePlatform>('All');
  const [statusFilter, setStatusFilter] = useState<'All' | OnlineCourseStatus>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCourseId, setSelectedCourseId] = useState<string>(visibleCourses[0]?.id || '');

  // Registration state
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('');
  const [organization, setOrganization] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [reopenFormForCourseId, setReopenFormForCourseId] = useState<string | null>(null);

  const filteredCourses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return visibleCourses.filter((c) => {
      if (platformFilter !== 'All' && c.platform !== platformFilter) return false;
      if (statusFilter !== 'All' && c.status !== statusFilter) return false;
      if (!q) return true;
      return (
        c.titleEn.toLowerCase().includes(q) ||
        c.titleAr.toLowerCase().includes(q) ||
        c.instructorEn.toLowerCase().includes(q) ||
        c.instructorAr.toLowerCase().includes(q) ||
        c.entityEn.toLowerCase().includes(q) ||
        c.entityAr.toLowerCase().includes(q) ||
        c.categoryEn.toLowerCase().includes(q) ||
        c.categoryAr.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q)
      );
    });
  }, [visibleCourses, platformFilter, statusFilter, searchQuery]);

  const activeCourse: OnlineCourse | undefined = useMemo(
    () =>
      filteredCourses.find((c) => c.id === selectedCourseId) ||
      visibleCourses.find((c) => c.id === selectedCourseId) ||
      filteredCourses[0] ||
      visibleCourses[0],
    [filteredCourses, visibleCourses, selectedCourseId],
  );

  const activeGrant = activeCourse ? onlineAccessGrants[activeCourse.id] : undefined;
  const showJoinCard = Boolean(activeGrant && reopenFormForCourseId !== activeCourse?.id);
  const safeJoinUrl = activeGrant ? sanitizeMeetingUrl(activeGrant.joinDetails.meetingUrl) : '';

  const meetCount = visibleCourses.filter((c) => c.platform === 'Google Meet').length;
  const zoomCount = visibleCourses.filter((c) => c.platform === 'Zoom').length;
  const liveCount = visibleCourses.filter((c) => c.status === 'Live Now').length;

  const statusLabel = (status: OnlineCourseStatus) => {
    if (lang === 'ar') {
      if (status === 'Live Now') return 'مباشر الآن';
      if (status === 'Upcoming') return 'قادمة قريباً';
      if (status === 'Recording Available') return 'متاح للتسجيل والمراجعة';
      return 'مكتملة';
    }
    return status;
  };

  const statusTextColor = (status: OnlineCourseStatus) => {
    if (status === 'Live Now') return 'text-emerald-400';
    if (status === 'Upcoming') return 'text-[#D4AF37]';
    if (status === 'Recording Available') return 'text-sky-400';
    return 'text-slate-400';
  };

  const handleCopy = async (key: string, value: string) => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      // Clipboard blocked in restricted context
    }
  };

  const handleSubmitRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCourse) return;
    setFormError(null);

    const parsed = onlineCourseRegistrationSchema.safeParse({
      courseId: activeCourse.id,
      courseTitle: pick(activeCourse.titleEn, activeCourse.titleAr),
      platform: activeCourse.platform,
      fullName,
      email,
      phone,
      organization,
      city,
      notes,
    });

    if (!parsed.success) {
      setFormError(
        lang === 'ar'
          ? 'يرجى التحقق من صحة الاسم، البريد الإلكتروني، ورقم الهاتف قبل المتابعة.'
          : parsed.error.issues[0]?.message || 'Please complete all required registration fields.',
      );
      return;
    }

    setSubmitting(true);
    try {
      const result = await submitPublicOnlineCourseRegistrationApi(parsed.data);
      grantOnlineCourseAccess(result);
      setReopenFormForCourseId(null);
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : lang === 'ar'
            ? 'تعذر إتمام التسجيل حالياً. يرجى المحاولة لاحقاً.'
            : 'Unable to complete registration. Please retry.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-[#0B0F17] text-slate-100 min-h-screen">
      {/* Compact Virtual Classroom Studio Header */}
      <section className="relative overflow-hidden border-b border-slate-800 bg-gradient-to-b from-[#071426] via-[#0B0F17] to-[#0B0F17]">
        <div
          className="absolute inset-0 opacity-20 pointer-events-none"
          style={{
            backgroundImage:
              'radial-gradient(circle at 20% 25%, rgba(16,185,129,0.22), transparent 45%), radial-gradient(circle at 82% 20%, rgba(59,130,246,0.22), transparent 45%)',
          }}
          aria-hidden="true"
        />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 py-12 lg:py-16 space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="space-y-3 max-w-3xl">
              <div className="flex items-center gap-2 text-xs font-mono-tabular uppercase tracking-widest text-[#D4AF37]">
                <Video className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>
                  {lang === 'ar'
                    ? 'الفصول التفاعلية المباشرة · GOOGLE MEET & ZOOM'
                    : 'LIVE VIRTUAL CLASSROOM HUB · GOOGLE MEET & ZOOM'}
                </span>
              </div>
              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-white leading-tight">
                {lang === 'ar'
                  ? 'الدورات التدريبية المباشرة أونلاين عبر Google Meet و Zoom'
                  : 'Interactive Online Courses via Google Meet & Zoom'}
              </h1>
              <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                {lang === 'ar'
                  ? 'احضر برامج مجموعة مايكرولاند التدريبية مباشرة عن بُعد عبر غرف Google Meet و Zoom المعتمدة. اختر الدورة وسجّل بياناتك ليتم إصدار رمز مقعدك وإظهار رابط الانضمام وكلمة مرور الغرفة فوراً.'
                  : 'Join MicroLand Group live remote programs on official Google Meet and Zoom classrooms. Select a session and register to receive your seat code, room link, and session passcode immediately.'}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-3 sm:gap-4 shrink-0">
              <div className="bg-slate-900/90 border border-slate-800 rounded-xl px-4 py-3 text-center">
                <p className="text-xl sm:text-2xl font-bold font-mono-tabular text-emerald-400">{meetCount}</p>
                <p className="text-[11px] text-slate-400">Google Meet</p>
              </div>
              <div className="bg-slate-900/90 border border-slate-800 rounded-xl px-4 py-3 text-center">
                <p className="text-xl sm:text-2xl font-bold font-mono-tabular text-sky-400">{zoomCount}</p>
                <p className="text-[11px] text-slate-400">Zoom</p>
              </div>
              <div className="bg-slate-900/90 border border-slate-800 rounded-xl px-4 py-3 text-center">
                <p className="text-xl sm:text-2xl font-bold font-mono-tabular text-[#D4AF37]">{liveCount}</p>
                <p className="text-[11px] text-slate-400">{lang === 'ar' ? 'مباشر الآن' : 'Live Now'}</p>
              </div>
            </div>
          </div>

          {/* Filter & Search Toolbar */}
          <div className="pt-2 flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
            <div className="flex flex-wrap items-center gap-2">
              {(['All', 'Google Meet', 'Zoom'] as const).map((plat) => (
                <button
                  key={plat}
                  type="button"
                  onClick={() => setPlatformFilter(plat)}
                  className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer border ${
                    platformFilter === plat
                      ? plat === 'Google Meet'
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50'
                        : plat === 'Zoom'
                          ? 'bg-sky-500/20 text-sky-300 border-sky-500/50'
                          : 'bg-[#D4AF37] text-[#071426] border-[#D4AF37]'
                      : 'bg-slate-900/80 text-slate-300 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  {plat === 'All'
                    ? lang === 'ar'
                      ? 'كل المنصات'
                      : 'All Platforms'
                    : plat}
                </button>
              ))}

              <span className="hidden sm:inline-block h-5 w-px bg-slate-800 mx-1" aria-hidden="true" />

              {(['All', 'Live Now', 'Upcoming', 'Recording Available'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer border ${
                    statusFilter === st
                      ? 'bg-slate-800 text-white border-[#D4AF37]/60'
                      : 'bg-slate-900/50 text-slate-400 border-slate-800 hover:text-white'
                  }`}
                >
                  {st === 'All' ? (lang === 'ar' ? 'كل الحالات' : 'All Statuses') : statusLabel(st)}
                </button>
              ))}
            </div>

            <div className="relative w-full lg:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" aria-hidden="true" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={lang === 'ar' ? 'ابحث باسم الدورة، المدرب، أو الكيان...' : 'Search courses, instructors, entities...'}
                className="w-full ps-9 pe-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#D4AF37]"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Two-Zone Studio Workspace: Course Catalog + Registration / Join Room Desk */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-10 lg:py-12">
        <div className="grid lg:grid-cols-12 gap-8 items-start">
          {/* Course Directory (Left 7 cols) */}
          <div className="lg:col-span-7 space-y-5">
            {filteredCourses.length === 0 ? (
              <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-10 text-center space-y-2">
                <Video className="w-9 h-9 text-slate-600 mx-auto" aria-hidden="true" />
                <p className="text-sm font-semibold text-white">
                  {lang === 'ar' ? 'لا توجد دورات أونلاين مطابقة لخيارات البحث الحالية.' : 'No online courses match the active filters.'}
                </p>
              </div>
            ) : (
              filteredCourses.map((course) => {
                const isSelected = activeCourse?.id === course.id;
                const isUnlocked = Boolean(onlineAccessGrants[course.id]);
                const topics = lang === 'ar' ? course.topicsAr : course.topicsEn;

                return (
                  <article
                    key={course.id}
                    onClick={() => {
                      setSelectedCourseId(course.id);
                      setFormError(null);
                    }}
                    className={`rounded-2xl border p-6 transition-all cursor-pointer space-y-4 ${
                      isSelected
                        ? 'bg-slate-900 border-[#D4AF37]/70 shadow-lg shadow-black/30'
                        : 'bg-slate-900/50 border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
                      <div className="flex flex-wrap items-center gap-3 text-xs">
                        <span className="font-mono-tabular font-bold text-[#D4AF37]">{course.code}</span>
                        <span aria-hidden="true" className="text-slate-600">·</span>
                        <span
                          className={`font-bold ${
                            course.platform === 'Google Meet' ? 'text-emerald-400' : 'text-sky-400'
                          }`}
                        >
                          {course.platform}
                        </span>
                        <span aria-hidden="true" className="text-slate-600">·</span>
                        <span className={`font-semibold ${statusTextColor(course.status)}`}>
                          {statusLabel(course.status)}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 text-xs font-semibold">
                        {isUnlocked ? (
                          <span className="inline-flex items-center gap-1 text-emerald-400">
                            <Unlock className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{lang === 'ar' ? 'الغرفة مفتوحة' : 'Room Unlocked'}</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-slate-400">
                            <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{lang === 'ar' ? 'تسجيل مطلوب' : 'Register to Join'}</span>
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <p className="text-xs font-semibold text-slate-400">
                        {pick(course.entityEn, course.entityAr)}
                      </p>
                      <h2 className="text-lg sm:text-xl font-bold text-white leading-snug">
                        {pick(course.titleEn, course.titleAr)}
                      </h2>
                      <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                        {pick(course.summaryEn, course.summaryAr)}
                      </p>
                    </div>

                    <div className="grid sm:grid-cols-3 gap-2.5 text-xs text-slate-300 pt-1">
                      <div className="flex items-center gap-2 bg-slate-950/60 border border-slate-800/80 rounded-lg px-3 py-2">
                        <Calendar className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" aria-hidden="true" />
                        <span className="font-mono-tabular">{course.sessionDate}</span>
                      </div>
                      <div className="flex items-center gap-2 bg-slate-950/60 border border-slate-800/80 rounded-lg px-3 py-2">
                        <Clock className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" aria-hidden="true" />
                        <span className="font-mono-tabular truncate">{translateTimeLabel(course.timeLabel, lang)}</span>
                      </div>
                      <div className="flex items-center gap-2 bg-slate-950/60 border border-slate-800/80 rounded-lg px-3 py-2">
                        <UserCheck className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" aria-hidden="true" />
                        <span className="truncate">{pick(course.instructorEn, course.instructorAr)}</span>
                      </div>
                    </div>

                    {topics.length > 0 && (
                      <div className="pt-2 border-t border-slate-800/80 space-y-1.5">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                          {lang === 'ar' ? 'محاور الجلسة التدريبية' : 'Session Curriculum'}
                        </p>
                        <ul className="space-y-1 text-xs text-slate-300">
                          {topics.map((topic, idx) => (
                            <li key={`${course.id}-t-${idx}`} className="leading-relaxed">
                              {topic}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </article>
                );
              })
            )}
          </div>

          {/* Sticky Access & Registration Panel (Right 5 cols) */}
          <div className="lg:col-span-5 lg:sticky lg:top-24">
            {activeCourse ? (
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 sm:p-7 space-y-5 shadow-xl shadow-black/40">
                <div className="border-b border-slate-800 pb-4 space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span
                      className={`font-bold ${
                        activeCourse.platform === 'Google Meet' ? 'text-emerald-400' : 'text-sky-400'
                      }`}
                    >
                      {activeCourse.platform === 'Google Meet'
                        ? lang === 'ar'
                          ? 'غرفة Google Meet تفاعلية'
                          : 'Google Meet Live Room'
                        : lang === 'ar'
                          ? 'اجتماع Zoom مباشر'
                          : 'Zoom Live Meeting'}
                    </span>
                    <span className="font-mono-tabular text-slate-400">
                      {activeCourse.durationHours} {lang === 'ar' ? 'ساعات' : 'hrs'}
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-white leading-snug">
                    {pick(activeCourse.titleEn, activeCourse.titleAr)}
                  </h3>
                  <p className="text-xs text-slate-400">
                    {pick(activeCourse.instructorEn, activeCourse.instructorAr)} ·{' '}
                    <span className="font-mono-tabular">{activeCourse.sessionDate}</span>
                  </p>
                </div>

                {showJoinCard && activeGrant ? (
                  <div className="space-y-5">
                    <div className="bg-emerald-950/40 border border-emerald-500/40 rounded-xl p-4 space-y-2">
                      <div className="flex items-center gap-2 text-emerald-300 text-sm font-bold">
                        <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>
                          {lang === 'ar'
                            ? 'تم تأكيد تسجيلك وفتح غرفة البث المباشر!'
                            : 'Registration Confirmed — Virtual Room Unlocked!'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-300">
                        {lang === 'ar'
                          ? `رمز مقعدك المعتمد: ${activeGrant.registration.registrationCode} — باسم ${activeGrant.registration.fullName}`
                          : `Seat Code: ${activeGrant.registration.registrationCode} — ${activeGrant.registration.fullName}`}
                      </p>
                    </div>

                    <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-4 space-y-3">
                      <div className="flex items-center justify-between gap-3 text-xs">
                        <span className="text-slate-400">{lang === 'ar' ? 'المنصة المعتمدة' : 'Platform'}</span>
                        <span
                          className={`font-bold ${
                            activeGrant.joinDetails.platform === 'Google Meet' ? 'text-emerald-400' : 'text-sky-400'
                          }`}
                        >
                          {activeGrant.joinDetails.platform}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-3 text-xs">
                        <span className="text-slate-400">{lang === 'ar' ? 'موعد الجلسة' : 'Session Time'}</span>
                        <span className="font-mono-tabular text-slate-200">
                          {activeGrant.joinDetails.sessionDate} · {translateTimeLabel(activeGrant.joinDetails.timeLabel, lang)}
                        </span>
                      </div>

                      {activeGrant.joinDetails.meetingPasscode && (
                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-800">
                          <div className="flex items-center gap-2 text-xs">
                            <KeyRound className="w-3.5 h-3.5 text-[#D4AF37]" aria-hidden="true" />
                            <span className="text-slate-400">{lang === 'ar' ? 'رمز الدخول:' : 'Passcode:'}</span>
                            <span className="font-mono-tabular font-bold text-white">
                              {activeGrant.joinDetails.meetingPasscode}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => void handleCopy(activeCourse.id, activeGrant.joinDetails.meetingPasscode)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[11px] font-semibold text-slate-200 cursor-pointer"
                          >
                            {copiedKey === activeCourse.id ? (
                              <>
                                <Check className="w-3 h-3 text-emerald-400" aria-hidden="true" />
                                <span>{lang === 'ar' ? 'تم النسخ' : 'Copied'}</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3" aria-hidden="true" />
                                <span>{lang === 'ar' ? 'نسخ' : 'Copy'}</span>
                              </>
                            )}
                          </button>
                        </div>
                      )}
                    </div>

                    {safeJoinUrl ? (
                      <a
                        href={safeJoinUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-bold text-sm transition-colors ${
                          activeGrant.joinDetails.platform === 'Google Meet'
                            ? 'bg-emerald-500 hover:bg-emerald-400 text-[#041810]'
                            : 'bg-sky-500 hover:bg-sky-400 text-[#041326]'
                        }`}
                      >
                        <ExternalLink className="w-4 h-4" aria-hidden="true" />
                        <span>
                          {activeGrant.joinDetails.platform === 'Google Meet'
                            ? lang === 'ar'
                              ? 'الدخول الآن عبر Google Meet'
                              : 'Join via Google Meet'
                            : lang === 'ar'
                              ? 'الدخول الآن عبر Zoom'
                              : 'Join via Zoom'}
                        </span>
                      </a>
                    ) : (
                      <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 text-xs text-slate-300">
                        {lang === 'ar'
                          ? 'سيقوم فريق الإشراف بتفعيل رابط الغرفة قريباً ومشاركته معك عبر البريد والهاتف المسجلين.'
                          : 'Supervisors will publish the live room link shortly and share it directly via your registered email.'}
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => setReopenFormForCourseId(activeCourse.id)}
                      className="w-full py-2 text-xs text-slate-400 hover:text-white underline cursor-pointer"
                    >
                      {lang === 'ar' ? 'تسجيل مشارك آخر في هذه الدورة' : 'Register another attendee for this session'}
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleSubmitRegistration} className="space-y-4">
                    <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3.5 flex items-start gap-2.5 text-xs text-slate-300">
                      <Lock className="w-4 h-4 text-[#D4AF37] shrink-0 mt-0.5" aria-hidden="true" />
                      <span>
                        {lang === 'ar'
                          ? `سجّل بياناتك الآن لإظهار رابط ${activeCourse.platform} وكلمة المرور وتثبيت مقعدك في قوائم المشرفين.`
                          : `Complete registration below to unlock the verified ${activeCourse.platform} link and passcode.`}
                      </span>
                    </div>

                    {formError && (
                      <div className="bg-rose-950/50 border border-rose-500/40 rounded-lg px-3.5 py-2.5 text-xs text-rose-200">
                        {formError}
                      </div>
                    )}

                    <div className="space-y-1.5">
                      <label htmlFor="onl-fullname" className="block text-xs font-semibold text-slate-300">
                        {lang === 'ar' ? 'الاسم الكامل *' : 'Full Name *'}
                      </label>
                      <input
                        id="onl-fullname"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder={lang === 'ar' ? 'مثال: سارة الطيب محمد' : 'e.g. Sara Al-Tayeb'}
                        className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white focus:outline-none focus:border-[#D4AF37]"
                      />
                    </div>

                    <div className="grid sm:grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <label htmlFor="onl-email" className="block text-xs font-semibold text-slate-300">
                          {lang === 'ar' ? 'البريد الإلكتروني *' : 'Email Address *'}
                        </label>
                        <input
                          id="onl-email"
                          type="email"
                          required
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="name@example.com"
                          className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white focus:outline-none focus:border-[#D4AF37]"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label htmlFor="onl-phone" className="block text-xs font-semibold text-slate-300">
                          {lang === 'ar' ? 'رقم الهاتف / واتساب *' : 'Phone / WhatsApp *'}
                        </label>
                        <input
                          id="onl-phone"
                          required
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="+249..."
                          className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white font-mono-tabular focus:outline-none focus:border-[#D4AF37]"
                        />
                      </div>
                    </div>

                    <div className="grid sm:grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <label htmlFor="onl-city" className="block text-xs font-semibold text-slate-300">
                          {lang === 'ar' ? 'المدينة' : 'City'}
                        </label>
                        <input
                          id="onl-city"
                          value={city}
                          onChange={(e) => setCity(e.target.value)}
                          placeholder={lang === 'ar' ? 'دنقلا / الخرطوم...' : 'Dongola / Khartoum'}
                          className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white focus:outline-none focus:border-[#D4AF37]"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label htmlFor="onl-org" className="block text-xs font-semibold text-slate-300">
                          {lang === 'ar' ? 'الجهة / المؤسسة' : 'Organization'}
                        </label>
                        <input
                          id="onl-org"
                          value={organization}
                          onChange={(e) => setOrganization(e.target.value)}
                          placeholder={lang === 'ar' ? 'اختياري' : 'Optional'}
                          className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white focus:outline-none focus:border-[#D4AF37]"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="onl-notes" className="block text-xs font-semibold text-slate-300">
                        {lang === 'ar' ? 'أسئلة أو ملاحظات للمحاضر (اختياري)' : 'Questions / Notes (Optional)'}
                      </label>
                      <textarea
                        id="onl-notes"
                        rows={2}
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        className="w-full px-3.5 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white focus:outline-none focus:border-[#D4AF37]"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full py-3 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-[#071426] font-bold text-sm transition-colors disabled:opacity-60 cursor-pointer"
                    >
                      {submitting
                        ? lang === 'ar'
                          ? 'جاري تأكيد التسجيل...'
                          : 'Confirming registration...'
                        : lang === 'ar'
                          ? `تسجيل وإظهار رابط ${activeCourse.platform}`
                          : `Register & Unlock ${activeCourse.platform} Link`}
                    </button>
                  </form>
                )}
              </div>
            ) : (
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center text-xs text-slate-400">
                {lang === 'ar' ? 'اختر دورة من القائمة لعرض تفاصيلها والتسجيل.' : 'Select a course from the catalog to view details and register.'}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
