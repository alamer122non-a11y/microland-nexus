import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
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
import type { AudioCourse, AudioEpisode } from '../types/nexus';

function formatSeconds(sec: number): string {
  const clamped = Math.max(0, Math.floor(sec));
  const m = Math.floor(clamped / 60);
  const s = clamped % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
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
  const [playbackRate, setPlaybackRate] = useState<1 | 1.25 | 1.5>(1);
  const timerRef = useRef<number | null>(null);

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

  const stopSpeech = () => {
    try {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    } catch {
      // Ignore speech cleanup errors in unsupported environments
    }
  };

  const playChime = () => {
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(523.25, ctx.currentTime);
      gain.gain.setValueAtTime(0.04, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.35);
      setTimeout(() => {
        ctx.close().catch(() => null);
      }, 500);
    } catch {
      // Ignore AudioContext block
    }
  };

  const speakEpisode = (ep: AudioEpisode, rate: number) => {
    try {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
      window.speechSynthesis.cancel();
      const text = lang === 'ar'
        ? `${ep.titleAr}. ${ep.summaryAr}. ${ep.transcriptAr}`
        : `${ep.titleEn}. ${ep.summaryEn}. ${ep.transcriptEn}`;
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = lang === 'ar' ? 'ar-SA' : 'en-US';
      utter.rate = rate;
      utter.onend = () => setIsPlaying(false);
      window.speechSynthesis.speak(utter);
    } catch {
      // Fall back gracefully to visual timeline playback
    }
  };

  useEffect(() => {
    if (!isPlaying || !activeEpisode) {
      if (timerRef.current) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
      return;
    }

    timerRef.current = window.setInterval(() => {
      setElapsedSec((prev) => {
        const next = prev + playbackRate;
        if (next >= activeEpisode.durationSec) {
          setIsPlaying(false);
          stopSpeech();
          return activeEpisode.durationSec;
        }
        return next;
      });
    }, 1000);

    return () => {
      if (timerRef.current) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [isPlaying, playbackRate, activeEpisode]);

  useEffect(() => {
    return () => stopSpeech();
  }, []);

  const handleTogglePlay = () => {
    if (!activeEpisode) return;
    if (isPlaying) {
      setIsPlaying(false);
      stopSpeech();
    } else {
      playChime();
      setIsPlaying(true);
      speakEpisode(activeEpisode, playbackRate);
    }
  };

  const handleSelectEpisode = (courseId: string, episodeId: string) => {
    stopSpeech();
    setIsPlaying(false);
    setElapsedSec(0);
    setSelectedCourseId(courseId);
    setSelectedEpisodeId(episodeId);
  };

  const handleCycleEpisode = (dir: -1 | 1) => {
    if (!activeCourse || !activeEpisode || activeCourse.episodes.length === 0) return;
    const idx = activeCourse.episodes.findIndex((e) => e.id === activeEpisode.id);
    const nextIdx = (idx + dir + activeCourse.episodes.length) % activeCourse.episodes.length;
    handleSelectEpisode(activeCourse.id, activeCourse.episodes[nextIdx].id);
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

  const progressPct = activeEpisode
    ? Math.min(100, Math.round((elapsedSec / Math.max(1, activeEpisode.durationSec)) * 100))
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
                <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-300 border-b border-white/10 pb-4">
                  <span className="font-bold text-[#D4AF37]">
                    {activeCourse.code}
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    {lang === 'ar' ? activeCourse.categoryAr : activeCourse.categoryEn}
                  </span>
                  <span className="font-mono-tabular inline-flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-[#D4AF37]" aria-hidden="true" />
                    {activeEpisode.durationLabel}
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
                    max={activeEpisode.durationSec}
                    value={elapsedSec}
                    aria-label={lang === 'ar' ? 'شريط التقدم الصوتي' : 'Audio playback progress'}
                    onChange={(e) => setElapsedSec(Number(e.target.value))}
                    className="w-full accent-[#D4AF37] cursor-pointer"
                  />
                  <div className="flex items-center justify-between text-xs font-mono-tabular text-slate-300">
                    <span>{formatSeconds(elapsedSec)}</span>
                    <span>{progressPct}%</span>
                    <span>{formatSeconds(activeEpisode.durationSec)}</span>
                  </div>
                </div>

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
                      onClick={() => {
                        stopSpeech();
                        setIsPlaying(false);
                        setElapsedSec(0);
                      }}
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
                        onClick={() => {
                          setPlaybackRate(rate);
                          if (isPlaying) speakEpisode(activeEpisode, rate);
                        }}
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
