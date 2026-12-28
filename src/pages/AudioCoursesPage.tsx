import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Headphones,
  Lock,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  Unlock,
  Volume2,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { submitPublicAudioCourseRegistrationApi } from '../services/cmsApiService';
import { audioCourseRegistrationSchema, translateDurationLabel } from '../utils/nexusLogic';
import {
  formatClock,
  getCourseResourceCounts,
  getEpisodeAudioSource,
  getResourceKindLabel,
} from '../utils/courseMedia';
import { CourseMediaResources } from '../components/CourseMediaResources';
import type { AudioCourse, AudioEpisode, Language } from '../types/nexus';

function CourseMediaBadges({ course, lang }: { course: AudioCourse; lang: Language }) {
  const counts = getCourseResourceCounts(course);
  const items = (['video', 'slides', 'pdf', 'download'] as const)
    .filter((kind) => counts[kind] > 0)
    .map((kind) => ({
      kind,
      label: `${getResourceKindLabel(kind, lang)} (${counts[kind]})`,
    }));
  if (items.length === 0) return null;
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {items.map((item) => (
        <span
          key={item.kind}
          className="inline-flex items-center rounded-md bg-[#071426]/5 border border-[#071426]/10 px-2 py-0.5 text-[10px] font-semibold text-[#071426]"
        >
          {item.label}
        </span>
      ))}
    </div>
  );
}

export function AudioCoursesPage() {
  const { lang, audioCourses, audioAccessRegistration, setAudioAccessRegistration } = useApp();

  // Registration Gate Form State
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('');
  const [organization, setOrganization] = useState('');
  const [courseInterest, setCourseInterest] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Audio Studio State (unlocked after registration)
  const [selectedCourseId, setSelectedCourseId] = useState<string>('');
  const [selectedEpisodeId, setSelectedEpisodeId] = useState<string>('');
  const [isPlaying, setIsPlaying] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [audioDurationSec, setAudioDurationSec] = useState(0);
  const [playbackRate, setPlaybackRate] = useState<1 | 1.25 | 1.5>(1);
  const [audioError, setAudioError] = useState(false);
  const [ttsFallback, setTtsFallback] = useState(false);
  const [audioLoading, setAudioLoading] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const timerRef = useRef<number | null>(null);
  const ttsAvailable = typeof window !== 'undefined' && 'speechSynthesis' in window;

  useEffect(() => {
    if (audioCourses.length === 0) return;
    if (!courseInterest) {
      setCourseInterest(lang === 'ar' ? audioCourses[0].titleAr : audioCourses[0].titleEn);
    }
    if (!selectedCourseId || !audioCourses.some((c) => c.id === selectedCourseId)) {
      setSelectedCourseId(audioCourses[0].id);
      setSelectedEpisodeId(audioCourses[0].episodes[0]?.id || '');
    }
  }, [audioCourses, courseInterest, lang, selectedCourseId]);

  const activeCourse: AudioCourse | undefined = useMemo(
    () => audioCourses.find((c) => c.id === selectedCourseId) || audioCourses[0],
    [audioCourses, selectedCourseId],
  );

  const activeEpisode: AudioEpisode | undefined = useMemo(
    () => activeCourse?.episodes.find((ep) => ep.id === selectedEpisodeId) || activeCourse?.episodes[0],
    [activeCourse, selectedEpisodeId],
  );

  useEffect(() => {
    if (!activeCourse) return;
    if (!selectedEpisodeId || !activeCourse.episodes.some((ep) => ep.id === selectedEpisodeId)) {
      setSelectedEpisodeId(activeCourse.episodes[0]?.id || '');
    }
  }, [activeCourse, selectedEpisodeId]);

  const audioSrc = useMemo(() => getEpisodeAudioSource(activeEpisode, lang), [activeEpisode, lang]);

  const clearTimer = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  const stopSpeech = () => {
    try {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    } catch {
      // Ignore speech cleanup errors in unsupported environments
    }
  };

  const startSpeechFallback = (ep: AudioEpisode, rate: number) => {
    if (!ttsAvailable) return false;
    try {
      window.speechSynthesis.cancel();
      const text =
        lang === 'ar'
          ? `${ep.titleAr}. ${ep.summaryAr}. ${ep.transcriptAr}`
          : `${ep.titleEn}. ${ep.summaryEn}. ${ep.transcriptEn}`;
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = lang === 'ar' ? 'ar-SA' : 'en-US';
      utter.rate = rate;
      utter.onend = () => {
        setIsPlaying(false);
        clearTimer();
        setElapsedSec(ep.durationSec);
      };
      utter.onerror = () => {
        setIsPlaying(false);
        clearTimer();
      };
      window.speechSynthesis.speak(utter);
      return true;
    } catch {
      return false;
    }
  };

  useEffect(() => {
    clearTimer();
    stopSpeech();
    setIsPlaying(false);
    setElapsedSec(0);
    setAudioDurationSec(activeEpisode?.durationSec || 0);
    setAudioError(false);
    setTtsFallback(false);
    setAudioLoading(Boolean(audioSrc));
    const el = audioRef.current;
    if (el) {
      el.pause();
      el.currentTime = 0;
      el.load();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [audioSrc, activeEpisode?.id, lang]);

  useEffect(() => {
    if (!ttsFallback || !isPlaying || !activeEpisode) {
      clearTimer();
      return;
    }

    timerRef.current = window.setInterval(() => {
      setElapsedSec((prev) => {
        const limit = Math.max(1, activeEpisode.durationSec);
        const next = prev + playbackRate;
        if (next >= limit) {
          clearTimer();
          stopSpeech();
          setIsPlaying(false);
          return limit;
        }
        return next;
      });
    }, 1000);

    return clearTimer;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ttsFallback, isPlaying, playbackRate, activeEpisode]);

  useEffect(() => {
    return () => {
      clearTimer();
      stopSpeech();
      const el = audioRef.current;
      if (el) el.pause();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const effectiveDuration = audioDurationSec > 0 ? audioDurationSec : activeEpisode?.durationSec || 0;

  const switchToSpeechFallback = (autoStart: boolean) => {
    if (!activeEpisode) return;
    setAudioError(true);
    setTtsFallback(true);
    setIsPlaying(false);
    setAudioLoading(false);
    if (autoStart && ttsAvailable) {
      setElapsedSec(0);
      const started = startSpeechFallback(activeEpisode, playbackRate);
      if (started) setIsPlaying(true);
    }
  };

  const handleAudioError = () => {
    if (!audioSrc) return;
    // Do not auto-start speech on preload failure; wait for an explicit click.
    switchToSpeechFallback(false);
  };

  const handleTogglePlay = () => {
    if (!activeEpisode) return;
    if (ttsFallback) {
      if (isPlaying) {
        stopSpeech();
        clearTimer();
        setIsPlaying(false);
      } else if (ttsAvailable) {
        if (elapsedSec >= Math.max(1, activeEpisode.durationSec) - 0.5) {
          setElapsedSec(0);
        }
        const started = startSpeechFallback(activeEpisode, playbackRate);
        setIsPlaying(started);
      }
      return;
    }
    const el = audioRef.current;
    if (!el) return;
    if (!el.paused) {
      el.pause();
      setIsPlaying(false);
      return;
    }
    try {
      el.playbackRate = playbackRate;
      const playPromise = el.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          switchToSpeechFallback(true);
        });
      }
    } catch {
      switchToSpeechFallback(true);
    }
  };

  const handleSelectEpisode = (courseId: string, episodeId: string) => {
    const el = audioRef.current;
    if (el) {
      el.pause();
      el.currentTime = 0;
    }
    clearTimer();
    stopSpeech();
    setIsPlaying(false);
    setElapsedSec(0);
    setAudioError(false);
    setTtsFallback(false);
    setSelectedCourseId(courseId);
    setSelectedEpisodeId(episodeId);
  };

  const handleCycleEpisode = (dir: -1 | 1) => {
    if (!activeCourse || !activeEpisode || activeCourse.episodes.length === 0) return;
    const idx = activeCourse.episodes.findIndex((e) => e.id === activeEpisode.id);
    const nextIdx = (idx + dir + activeCourse.episodes.length) % activeCourse.episodes.length;
    handleSelectEpisode(activeCourse.id, activeCourse.episodes[nextIdx].id);
  };

  const handleRestart = () => {
    if (ttsFallback) {
      stopSpeech();
      clearTimer();
      setElapsedSec(0);
      if (isPlaying && activeEpisode) {
        const started = startSpeechFallback(activeEpisode, playbackRate);
        setIsPlaying(started);
      }
      return;
    }
    const el = audioRef.current;
    if (el) {
      el.currentTime = 0;
      setElapsedSec(0);
    }
  };

  const handleSeek = (value: number) => {
    setElapsedSec(value);
    if (!ttsFallback && audioRef.current) {
      const max = Number.isFinite(audioRef.current.duration) ? audioRef.current.duration : effectiveDuration;
      audioRef.current.currentTime = Math.min(Math.max(0, value), Math.max(0, max));
    }
  };

  const handleRateChange = (rate: 1 | 1.25 | 1.5) => {
    setPlaybackRate(rate);
    if (!ttsFallback && audioRef.current) {
      audioRef.current.playbackRate = rate;
    } else if (ttsFallback && isPlaying && activeEpisode) {
      const started = startSpeechFallback(activeEpisode, rate);
      setIsPlaying(started);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const parsed = audioCourseRegistrationSchema.safeParse({
      fullName,
      email,
      phone,
      organization,
      city,
      courseInterest,
      notes,
    });
    if (!parsed.success) {
      setFormError(
        lang === 'ar'
          ? 'يرجى التحقق من صحة الاسم، البريد الإلكتروني، رقم الهاتف، والدورة المختارة.'
          : parsed.error.issues[0]?.message || 'Please complete all required registration fields.',
      );
      return;
    }
    setSubmitting(true);
    try {
      const saved = await submitPublicAudioCourseRegistrationApi(parsed.data);
      setAudioAccessRegistration(saved);
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : lang === 'ar'
            ? 'تعذر إتمام التسجيل حالياً. يرجى المحاولة مجدداً.'
            : 'Unable to submit enrollment right now.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const progressPct =
    activeEpisode && effectiveDuration > 0
      ? Math.min(100, Math.round((elapsedSec / Math.max(1, effectiveDuration)) * 100))
      : 0;

  return (
    <div className="bg-white text-[#071426] min-h-[80vh]">
      {/* Header Banner */}
      <section className="bg-gradient-to-br from-[#071426] via-[#0B1D36] to-[#102C50] text-white py-14 border-b border-[#D4AF37]/25">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-4">
          <div className="flex items-center gap-2 text-xs font-bold text-[#D4AF37]">
            <Headphones className="w-4 h-4" aria-hidden="true" />
            <span>
              {lang === 'ar'
                ? 'منظومة التعليم المستدام · الدورات المسموعة'
                : 'MicroLand Sustainable Learning · Audio Courses Window'}
            </span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold leading-tight max-w-3xl" style={{ textWrap: 'balance' }}>
            {lang === 'ar'
              ? 'نافذة الدورات التدريبية المسموعة'
              : 'MicroLand Audio Courses Window'}
          </h1>
          <p className="text-sm sm:text-base text-slate-300 max-w-3xl leading-relaxed">
            {lang === 'ar'
              ? 'مكتبة صوتية تعليمية متخصصة في التحول الرقمي، الأمن السيبراني، الذكاء الاصطناعي والدرون، وإدارة الأندية والرياضات الإلكترونية. يتاح الدخول والاستماع مباشرة بعد التسجيل بالبريد الإلكتروني والبيانات الشخصية.'
              : 'Curated audio modules covering digital transformation, cybersecurity, drones & AI, and sports & esports club management. Access unlocks immediately after email and participant registration.'}
          </p>
        </div>
      </section>

      {!audioAccessRegistration ? (
        /* Registration Gate Before Entering Audio Studio */
        <section className="max-w-7xl mx-auto px-4 sm:px-6 py-12 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            {/* Enrollment Form */}
            <form
              onSubmit={handleRegisterSubmit}
              className="lg:col-span-5 bg-[#F8FAFC] border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-5"
            >
              <div className="flex items-center gap-3 border-b border-slate-200 pb-4">
                <div className="w-10 h-10 rounded-xl bg-[#071426] text-[#D4AF37] flex items-center justify-center shrink-0">
                  <Lock className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-[#071426]">
                    {lang === 'ar' ? 'التسجيل للدخول إلى الدورات المسموعة' : 'Register to Unlock Audio Courses'}
                  </h2>
                  <p className="text-xs text-slate-600">
                    {lang === 'ar'
                      ? 'سجّل بياناتك وبريدك الإلكتروني لفتح المشغل الصوتي بالكامل.'
                      : 'Enter your details and email to unlock all audio lessons.'}
                  </p>
                </div>
              </div>

              {formError && (
                <div role="alert" className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
                  {formError}
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-[#071426] mb-1.5">
                  {lang === 'ar' ? 'الاسم الكامل *' : 'Full Name *'}
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder={lang === 'ar' ? 'الاسم الرباعي' : 'Your full name'}
                  className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-[#D4AF37]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#071426] mb-1.5">
                  {lang === 'ar' ? 'البريد الإلكتروني (الإيميل) *' : 'Email Address *'}
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-[#D4AF37]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-[#071426] mb-1.5">
                    {lang === 'ar' ? 'رقم الهاتف / واتساب *' : 'Phone / WhatsApp *'}
                  </label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="012xxxxxxx"
                    className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#071426] mb-1.5">
                    {lang === 'ar' ? 'المدينة / الولاية' : 'City / State'}
                  </label>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder={lang === 'ar' ? 'أم درمان / الخرطوم / دنقلا...' : 'Omdurman / Khartoum...'}
                    className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#071426] mb-1.5">
                  {lang === 'ar' ? 'الجهة / الجامعة / المؤسسة' : 'Organization / University'}
                </label>
                <input
                  type="text"
                  value={organization}
                  onChange={(e) => setOrganization(e.target.value)}
                  placeholder={lang === 'ar' ? 'اختياري' : 'Optional'}
                  className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-[#D4AF37]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#071426] mb-1.5">
                  {lang === 'ar' ? 'الدورة المسموعة المطلوبة *' : 'Preferred Audio Course *'}
                </label>
                <select
                  value={courseInterest}
                  onChange={(e) => setCourseInterest(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-[#D4AF37]"
                >
                  {audioCourses.map((c) => (
                    <option key={c.id} value={lang === 'ar' ? c.titleAr : c.titleEn}>
                      {lang === 'ar' ? c.titleAr : c.titleEn}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#071426] mb-1.5">
                  {lang === 'ar' ? 'ملاحظات أو استفسار تدريبي' : 'Training Notes (Optional)'}
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={lang === 'ar' ? 'اذكر أهدافك من الاستماع للدورة...' : 'Optional goals or questions...'}
                  className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-[#D4AF37]"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 px-5 rounded-lg bg-[#D4AF37] text-[#071426] font-bold text-sm hover:bg-[#E5C158] disabled:opacity-60 transition-colors cursor-pointer"
              >
                {submitting
                  ? lang === 'ar'
                    ? 'جارٍ التسجيل وفتح النافذة...'
                    : 'Registering & Unlocking...'
                  : lang === 'ar'
                    ? 'تسجيل البيانات والدخول للدورات المسموعة'
                    : 'Register & Enter Audio Courses'}
              </button>
            </form>

            {/* Locked Preview Catalog */}
            <div className="lg:col-span-7 space-y-6">
              <div className="flex items-center justify-between border-b border-slate-200 pb-4">
                <div>
                  <h2 className="text-xl font-bold text-[#071426]">
                    {lang === 'ar' ? 'قائمة الدورات المسموعة المتاحة' : 'Available Audio Courses'}
                  </h2>
                  <p className="text-xs text-slate-600 mt-1">
                    {lang === 'ar'
                      ? 'تُفتح كافة الحلقات الصوتية والنصوص المرافقة تلقائياً فور إتمام التسجيل.'
                      : 'All audio episodes and synchronized study notes open immediately upon enrollment.'}
                  </p>
                </div>
                <span className="font-mono-tabular text-xs font-bold text-[#8A6A10]">
                  {audioCourses.length} {lang === 'ar' ? 'دورات' : 'Courses'}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-4">
                {audioCourses.map((course, idx) => (
                  <div
                    key={course.id}
                    className="rounded-xl border border-slate-200 bg-white p-6 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                      <span className="font-semibold text-[#8A6A10]">
                        <span className="font-mono-tabular">{String(idx + 1).padStart(2, '0')}</span>
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <span>{lang === 'ar' ? course.categoryAr : course.categoryEn}</span>
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-slate-600 font-medium">
                        <Lock className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                        <span>{translateDurationLabel(course.totalDurationLabel, lang)}</span>
                      </span>
                    </div>
                    <h3 className="text-lg font-bold text-[#071426]">
                      {lang === 'ar' ? course.titleAr : course.titleEn}
                    </h3>
                    <p className="text-sm text-slate-600 leading-relaxed">
                      {lang === 'ar' ? course.descriptionAr : course.descriptionEn}
                    </p>
                    <CourseMediaBadges course={course} lang={lang} />
                    <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                      <span>{lang === 'ar' ? course.entityAr : course.entityEn}</span>
                      <span className="font-medium text-[#071426]">
                        {lang === 'ar' ? course.instructorAr : course.instructorEn}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      ) : !activeCourse || !activeEpisode ? (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 py-12 text-center text-sm text-slate-600">
          {lang === 'ar' ? 'جارٍ تحميل الدورات المسموعة من قاعدة البيانات...' : 'Loading audio courses from database...'}
        </section>
      ) : (
        /* Unlocked Audio Studio Window */
        <section className="max-w-7xl mx-auto px-4 sm:px-6 py-10 lg:py-14 space-y-8">
          {/* Enrolled Confirmation Strip */}
          <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-[#071426] text-[#D4AF37] flex items-center justify-center shrink-0">
                <Unlock className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="text-xs sm:text-sm space-y-0.5">
                <p className="font-bold text-[#071426] flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
                  <span>
                    {lang === 'ar'
                      ? `مرحباً ${audioAccessRegistration.fullName} — نافذة الدورات المسموعة مفتوحة`
                      : `Welcome ${audioAccessRegistration.fullName} — Audio Studio Unlocked`}
                  </span>
                </p>
                <p className="text-slate-600">
                  {audioAccessRegistration.email}
                  <span className="mx-2" aria-hidden="true">·</span>
                  <span className="font-mono-tabular font-semibold text-[#8A6A10]">
                    {audioAccessRegistration.registrationCode}
                  </span>
                </p>
              </div>
            </div>
            <p className="text-xs text-slate-500">
              {lang === 'ar'
                ? 'بيانات تسجيلك محفوظة لدى إدارة المنصة.'
                : 'Your enrollment record is archived with administration.'}
            </p>
          </div>

          {/* Two-Zone Audio Studio */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Active Audio Player Deck */}
            <div className="lg:col-span-7 space-y-6">
              <div className="rounded-2xl bg-[#071426] text-white border border-[#D4AF37]/30 p-6 sm:p-8 space-y-6">
                <audio
                  ref={audioRef}
                  src={audioSrc || undefined}
                  preload="metadata"
                  className="sr-only"
                  onLoadedMetadata={(e) => {
                    setAudioLoading(false);
                    const d = e.currentTarget.duration;
                    if (Number.isFinite(d) && d > 0) setAudioDurationSec(d);
                  }}
                  onDurationChange={(e) => {
                    const d = e.currentTarget.duration;
                    if (Number.isFinite(d) && d > 0) setAudioDurationSec(d);
                  }}
                  onCanPlay={() => setAudioLoading(false)}
                  onWaiting={() => setAudioLoading(true)}
                  onPlaying={() => {
                    setAudioLoading(false);
                    setAudioError(false);
                    setTtsFallback(false);
                    setIsPlaying(true);
                  }}
                  onPlay={() => setIsPlaying(true)}
                  onPause={() => setIsPlaying(false)}
                  onEnded={() => {
                    setIsPlaying(false);
                    setElapsedSec(effectiveDuration || activeEpisode.durationSec);
                  }}
                  onTimeUpdate={(e) => setElapsedSec(e.currentTarget.currentTime)}
                  onError={handleAudioError}
                />

                <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-300 border-b border-white/10 pb-4">
                  <span className="font-bold text-[#D4AF37]">
                    {activeCourse.code}
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    {lang === 'ar' ? activeCourse.categoryAr : activeCourse.categoryEn}
                  </span>
                  <span className="font-mono-tabular inline-flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-[#D4AF37]" aria-hidden="true" />
                    {formatClock(effectiveDuration)}
                  </span>
                </div>

                <div className="space-y-2">
                  <p className="text-xs text-[#F5D061] font-semibold">
                    {lang === 'ar' ? activeCourse.titleAr : activeCourse.titleEn}
                  </p>
                  <h2 className="text-2xl font-bold leading-snug" style={{ textWrap: 'balance' }}>
                    <span className="font-mono-tabular text-[#D4AF37] me-2">{activeEpisode.number}.</span>
                    {lang === 'ar' ? activeEpisode.titleAr : activeEpisode.titleEn}
                  </h2>
                  <p className="text-sm text-slate-300 leading-relaxed">
                    {lang === 'ar' ? activeEpisode.summaryAr : activeEpisode.summaryEn}
                  </p>
                </div>

                {/* Scrubber */}
                <div className="space-y-2">
                  <input
                    type="range"
                    min={0}
                    max={Math.max(1, effectiveDuration)}
                    step={0.1}
                    value={Math.min(elapsedSec, Math.max(1, effectiveDuration))}
                    aria-label={lang === 'ar' ? 'شريط التقدم الصوتي' : 'Audio playback progress'}
                    onChange={(e) => handleSeek(Number(e.target.value))}
                    className="w-full accent-[#D4AF37] cursor-pointer"
                  />
                  <div className="flex items-center justify-between text-xs font-mono-tabular text-slate-300">
                    <span>{formatClock(elapsedSec)}</span>
                    <span>{progressPct}%</span>
                    <span>{formatClock(effectiveDuration)}</span>
                  </div>
                </div>

                {audioError && (
                  <div
                    role="alert"
                    className="rounded-lg bg-amber-400/10 border border-amber-400/40 p-3 text-xs text-amber-100 flex items-start gap-2"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#F5D061]" aria-hidden="true" />
                    <span>
                      {ttsFallback && ttsAvailable
                        ? lang === 'ar'
                          ? 'تعذر تشغيل ملف الصوت المرفق. اضغط زر التشغيل لتشغيل القارئ الصوتي البديل للنص.'
                          : 'The attached audio file could not be loaded. Press Play to use the built-in speech reader instead.'
                        : lang === 'ar'
                          ? 'تعذر تشغيل ملف الصوت المرفق حالياً. يرجى المحاولة مرة أخرى أو التحقق من الاتصال.'
                          : 'The attached audio file could not be played. Please try again or check your connection.'}
                    </span>
                  </div>
                )}

                {/* Playback Controls */}
                <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => handleCycleEpisode(-1)}
                      aria-label={lang === 'ar' ? 'الحلقة السابقة' : 'Previous episode'}
                      className="p-2.5 rounded-lg border border-white/15 hover:border-[#D4AF37] text-white transition-colors cursor-pointer"
                    >
                      <SkipBack className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={handleTogglePlay}
                      className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#D4AF37] text-[#071426] font-bold text-sm hover:bg-[#E5C158] transition-colors cursor-pointer"
                    >
                      {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                      <span>
                        {isPlaying
                          ? lang === 'ar'
                            ? 'إيقاف مؤقت'
                            : 'Pause'
                          : audioLoading
                            ? lang === 'ar'
                              ? 'جارٍ تحميل الصوت...'
                              : 'Loading audio...'
                            : ttsFallback
                              ? lang === 'ar'
                                ? 'تشغيل القارئ الصوتي'
                                : 'Play Speech Reader'
                              : lang === 'ar'
                                ? 'تشغيل الدرس المسموع'
                                : 'Play Lesson'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleCycleEpisode(1)}
                      aria-label={lang === 'ar' ? 'الحلقة التالية' : 'Next episode'}
                      className="p-2.5 rounded-lg border border-white/15 hover:border-[#D4AF37] text-white transition-colors cursor-pointer"
                    >
                      <SkipForward className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={handleRestart}
                      aria-label={lang === 'ar' ? 'إعادة من البداية' : 'Restart episode'}
                      className="p-2.5 rounded-lg border border-white/15 hover:border-[#D4AF37] text-white transition-colors cursor-pointer"
                    >
                      <RotateCcw className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Playback Speed */}
                  <div className="flex items-center gap-1.5 bg-[#0B1D36] border border-white/10 p-1 rounded-lg">
                    <Volume2 className="w-3.5 h-3.5 text-[#D4AF37] mx-1.5" aria-hidden="true" />
                    {([1, 1.25, 1.5] as const).map((rate) => (
                      <button
                        key={rate}
                        type="button"
                        onClick={() => handleRateChange(rate)}
                        className={`px-2.5 py-1 text-xs font-mono-tabular font-bold rounded transition-colors cursor-pointer ${
                          playbackRate === rate
                            ? 'bg-[#D4AF37] text-[#071426]'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        {rate}x
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Uploaded Course Media: Videos, Presentations & PDFs */}
              <CourseMediaResources course={activeCourse} episode={activeEpisode} lang={lang} />

              {/* Transcript / Study Notes */}
              <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-6 space-y-3">
                <p className="text-xs font-bold text-[#8A6A10]">
                  {lang === 'ar' ? 'النص التعليمي المرافق للدرس الصوتي' : 'Lesson Audio Script & Key Notes'}
                </p>
                <p className="text-sm sm:text-base text-slate-700 leading-relaxed">
                  {lang === 'ar' ? activeEpisode.transcriptAr : activeEpisode.transcriptEn}
                </p>
                <p className="text-xs text-slate-500 pt-2 border-t border-slate-200">
                  {lang === 'ar' ? activeCourse.instructorAr : activeCourse.instructorEn}
                  <span className="mx-1.5" aria-hidden="true">·</span>
                  {lang === 'ar' ? activeCourse.entityAr : activeCourse.entityEn}
                </p>
              </div>
            </div>

            {/* Course & Episode Navigator */}
            <div className="lg:col-span-5 space-y-4">
              <h2 className="text-lg font-bold text-[#071426]">
                {lang === 'ar' ? 'مسارات الدورات والحلقات المسموعة' : 'Audio Courses & Episodes'}
              </h2>
              <div className="space-y-4">
                {audioCourses.map((course) => {
                  const isCourseActive = course.id === activeCourse.id;
                  return (
                    <div
                      key={course.id}
                      className={`rounded-xl border p-5 space-y-3 transition-colors ${
                        isCourseActive ? 'border-[#071426] bg-white' : 'border-slate-200 bg-[#F8FAFC]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleSelectEpisode(course.id, course.episodes[0].id)}
                        className="w-full text-start space-y-1 cursor-pointer"
                      >
                        <div className="flex items-center justify-between text-xs text-slate-500">
                          <span className="font-bold text-[#8A6A10]">
                            {course.code}
                            <span className="mx-1.5" aria-hidden="true">·</span>
                            {lang === 'ar' ? course.categoryAr : course.categoryEn}
                          </span>
                          <span className="font-mono-tabular">{translateDurationLabel(course.totalDurationLabel, lang)}</span>
                        </div>
                        <h3 className="text-base font-bold text-[#071426]">
                          {lang === 'ar' ? course.titleAr : course.titleEn}
                        </h3>
                        <CourseMediaBadges course={course} lang={lang} />
                      </button>

                      <div className="space-y-1.5 pt-2 border-t border-slate-100">
                        {course.episodes.map((ep) => {
                          const selected = ep.id === activeEpisode.id;
                          return (
                            <button
                              key={ep.id}
                              type="button"
                              onClick={() => handleSelectEpisode(course.id, ep.id)}
                              className={`w-full text-start px-3 py-2.5 rounded-lg text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                                selected
                                  ? 'bg-[#071426] text-[#D4AF37] font-bold'
                                  : 'bg-white border border-slate-200 text-slate-700 hover:border-[#D4AF37]'
                              }`}
                            >
                              <span className="truncate">
                                <span className="font-mono-tabular me-1.5">{ep.number}.</span>
                                {lang === 'ar' ? ep.titleAr : ep.titleEn}
                              </span>
                              <span className="font-mono-tabular shrink-0">{ep.durationLabel}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
