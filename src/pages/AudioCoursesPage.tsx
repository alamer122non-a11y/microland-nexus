import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Headphones,
  KeyRound,
  Lock,
  LogIn,
  LogOut,
  Mail,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  SkipBack,
  SkipForward,
  Unlock,
  Volume2,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { submitPublicAudioCourseRegistrationApi } from '../services/cmsApiService';
import {
  audioCourseRegistrationSchema,
  audioRegistrantLoginSchema,
  translateDurationLabel,
} from '../utils/nexusLogic';
import {
  formatClock,
  getCourseResourceCounts,
  getEpisodeAudioSource,
  getResourceKindLabel,
} from '../utils/courseMedia';
import { CourseMediaResources } from '../components/CourseMediaResources';
import type { AudioCourse, AudioCourseRegistration, AudioEpisode, Language } from '../types/nexus';

function CourseMediaBadges({ course, lang }: { course: AudioCourse; lang: Language }) {
  const counts = getCourseResourceCounts(course);
  const items = (['video', 'slides', 'pdf', 'download'] as const)
    .filter((kind) => counts[kind] > 0)
    .map((kind) => ({
      kind,
      label: `${getResourceKindLabel(kind, lang)} (${counts[kind]})`,
    }));
  if (items.length === 0 && course.episodeCount) {
    return (
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="inline-flex items-center rounded-md bg-[#071426]/5 border border-[#071426]/10 px-2 py-0.5 text-[10px] font-semibold text-[#071426]">
          {lang === 'ar' ? `${course.episodeCount} حلقة صوتية` : `${course.episodeCount} audio episodes`}
        </span>
      </div>
    );
  }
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

type GateTab = 'register' | 'login';

export function AudioCoursesPage() {
  const {
    lang,
    audioCourses,
    audioAccessRegistration,
    audioAccessCourse,
    audioSessionLoading,
    loginAudioRegistrant,
    logoutAudioRegistrant,
  } = useApp();

  // Gate navigation & just-submitted pending registration
  const [gateTab, setGateTab] = useState<GateTab>('register');
  const [pendingRegistration, setPendingRegistration] = useState<AudioCourseRegistration | null>(null);

  // Registration Form State
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('');
  const [organization, setOrganization] = useState('');
  const [courseId, setCourseId] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Registrant Login Form State
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginSubmitting, setLoginSubmitting] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  // Audio Studio State (only the approved course is visible after login)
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

  const selectedCatalogCourse = useMemo(
    () => audioCourses.find((c) => c.id === courseId) || audioCourses[0],
    [audioCourses, courseId],
  );

  useEffect(() => {
    if (audioCourses.length === 0) return;
    if (!courseId || !audioCourses.some((c) => c.id === courseId)) {
      setCourseId(audioCourses[0].id);
    }
  }, [audioCourses, courseId]);

  const unlockedCourse: AudioCourse | null = audioAccessRegistration && audioAccessCourse ? audioAccessCourse : null;
  const activeEpisode: AudioEpisode | undefined = useMemo(
    () =>
      unlockedCourse?.episodes?.find((ep) => ep.id === selectedEpisodeId) || unlockedCourse?.episodes?.[0],
    [unlockedCourse, selectedEpisodeId],
  );

  useEffect(() => {
    if (!unlockedCourse) return;
    if (!selectedEpisodeId || !unlockedCourse.episodes.some((ep) => ep.id === selectedEpisodeId)) {
      setSelectedEpisodeId(unlockedCourse.episodes[0]?.id || '');
    }
  }, [unlockedCourse, selectedEpisodeId]);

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

  const handleSelectEpisode = (_courseId: string, episodeId: string) => {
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
    setSelectedEpisodeId(episodeId);
  };

  const handleCycleEpisode = (dir: -1 | 1) => {
    if (!unlockedCourse || !activeEpisode || unlockedCourse.episodes.length === 0) return;
    const idx = unlockedCourse.episodes.findIndex((e) => e.id === activeEpisode.id);
    const nextIdx = (idx + dir + unlockedCourse.episodes.length) % unlockedCourse.episodes.length;
    handleSelectEpisode(unlockedCourse.id, unlockedCourse.episodes[nextIdx].id);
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

  const handleLogout = async () => {
    clearTimer();
    stopSpeech();
    const el = audioRef.current;
    if (el) el.pause();
    setIsPlaying(false);
    setSelectedEpisodeId('');
    await logoutAudioRegistrant();
    setGateTab('login');
    setLoginPassword('');
    setLoginError(null);
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const selectedCourse = audioCourses.find((c) => c.id === courseId);
    const courseTitle = selectedCourse
      ? lang === 'ar'
        ? selectedCourse.titleAr || selectedCourse.titleEn
        : selectedCourse.titleEn || selectedCourse.titleAr
      : '';
    const parsed = audioCourseRegistrationSchema.safeParse({
      fullName,
      email,
      phone,
      organization,
      city,
      courseId,
      courseInterest: courseTitle,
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
      setPendingRegistration(saved);
      setLoginIdentifier(saved.email);
      setLoginPassword('');
      setLoginError(null);
    } catch (err) {
      const message = err instanceof Error ? err.message : '';
      if (message === 'EMAIL_ALREADY_REGISTERED') {
        setFormError(
          lang === 'ar'
            ? 'هذا البريد الإلكتروني مسجل مسبقاً في هذه الدورة. إذا كان لديك حساب مفعل فاستخدم زر تسجيل الدخول، أو تواصل مع المشرف.'
            : 'This email is already registered for this course. Use registrant sign-in if you already have an account, or contact the supervisor.',
        );
      } else if (message === 'AUDIO_COURSE_NOT_FOUND') {
        setFormError(
          lang === 'ar'
            ? 'الدورة المختارة غير متاحة حالياً. يرجى اختيار دورة أخرى.'
            : 'The selected course is no longer available. Please choose another course.',
        );
      } else {
        setFormError(
          message ||
            (lang === 'ar'
              ? 'تعذر إتمام التسجيل حالياً. يرجى المحاولة مجدداً.'
              : 'Unable to submit enrollment right now.'),
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    const parsed = audioRegistrantLoginSchema.safeParse({
      identifier: loginIdentifier,
      password: loginPassword,
    });
    if (!parsed.success) {
      setLoginError(
        lang === 'ar'
          ? 'يرجى إدخال البريد الإلكتروني أو رمز التسجيل وكلمة المرور.'
          : 'Enter your email or registration code and your password.',
      );
      return;
    }
    setLoginSubmitting(true);
    try {
      const res = await loginAudioRegistrant(parsed.data.identifier, parsed.data.password);
      if (res.ok) {
        setLoginPassword('');
        setPendingRegistration(null);
        setLoginError(null);
        setSelectedEpisodeId(res.course.episodes?.[0]?.id || '');
        return;
      }
      const messages: Record<string, string> = {
        PENDING:
          lang === 'ar'
            ? 'طلب تسجيلك قيد المراجعة من قبل المشرفين. يمكنك تسجيل الدخول بعد الموافقة واستلام كلمة المرور من المشرف.'
            : 'Your registration is awaiting supervisor approval. You can sign in once approved and given a password.',
        REJECTED:
          lang === 'ar'
            ? 'تم رفض طلب التسجيل. يرجى التواصل مع إدارة المنصة.'
            : 'Your registration request was rejected. Please contact the platform administration.',
        INVALID:
          lang === 'ar'
            ? 'بيانات الدخول غير صحيحة. تأكد من البريد الإلكتروني/رمز التسجيل وكلمة المرور التي زودك بها المشرف.'
            : 'Invalid credentials. Check your email/registration code and the password issued by the supervisor.',
        NO_COURSE:
          lang === 'ar'
            ? 'الدورة المرتبطة بهذا التسجيل غير متاحة حالياً. يرجى التواصل مع الإدارة.'
            : 'The course linked to this registration is not available right now. Please contact administration.',
      };
      setLoginError(messages[res.code] || messages.INVALID);
    } catch (err) {
      setLoginError(
        err instanceof Error
          ? err.message
          : lang === 'ar'
            ? 'تعذر تسجيل الدخول حالياً. يرجى المحاولة مجدداً.'
            : 'Unable to sign in right now. Please try again.',
      );
    } finally {
      setLoginSubmitting(false);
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
            {lang === 'ar' ? 'نافذة الدورات التدريبية المسموعة' : 'MicroLand Audio Courses Window'}
          </h1>
          <p className="text-sm sm:text-base text-slate-300 max-w-3xl leading-relaxed">
            {lang === 'ar'
              ? 'مكتبة صوتية تعليمية متخصصة في التحول الرقمي، الأمن السيبراني، الذكاء الاصطناعي والدرون، وإدارة الأندية والرياضات الإلكترونية. سجّل في الدورة المطلوبة، وبعد موافقة أحد المشرفين واستلام كلمة المرور يمكنك الدخول للدورة التي سجلت فيها فقط.'
              : 'Curated audio modules covering digital transformation, cybersecurity, drones & AI, and sports & esports club management. Register for your course; after supervisor approval and password issuance you can sign in and access only the course you registered for.'}
          </p>
        </div>
      </section>

      {audioSessionLoading ? (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 py-16 text-center text-sm text-slate-600">
          {lang === 'ar' ? 'جارٍ التحقق من جلسة الدخول...' : 'Checking your sign-in session...'}
        </section>
      ) : !audioAccessRegistration || !unlockedCourse ? (
        /* Registration & Registrant Login Gate */
        <section className="max-w-7xl mx-auto px-4 sm:px-6 py-12 lg:py-16">
          {pendingRegistration && gateTab === 'register' ? (
            <div className="max-w-2xl mx-auto bg-[#F8FAFC] border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-5 text-center">
              <div className="w-14 h-14 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center mx-auto">
                <Clock className="w-7 h-7" aria-hidden="true" />
              </div>
              <div className="space-y-2">
                <h2 className="text-xl font-bold text-[#071426]">
                  {lang === 'ar' ? 'تم استلام طلب التسجيل بنجاح' : 'Registration Request Received'}
                </h2>
                <p className="text-sm text-slate-600 leading-relaxed">
                  {lang === 'ar'
                    ? 'طلبك الآن بانتظار موافقة أحد المشرفين. بعد الموافقة سيتم تزويدك بكلمة مرور لتسجيل الدخول، ثم تظهر لك الدورة التي سجلت فيها فقط.'
                    : 'Your request is now awaiting supervisor approval. Once approved, you will receive a password to sign in, and only the course you registered for will be available.'}
                </p>
              </div>
              <div className="rounded-xl bg-white border border-slate-200 p-4 text-start text-xs sm:text-sm space-y-2">
                <p className="flex flex-wrap justify-between gap-2">
                  <span className="text-slate-500">{lang === 'ar' ? 'الاسم:' : 'Name:'}</span>
                  <span className="font-semibold text-[#071426]">{pendingRegistration.fullName}</span>
                </p>
                <p className="flex flex-wrap justify-between gap-2">
                  <span className="text-slate-500">{lang === 'ar' ? 'البريد الإلكتروني:' : 'Email:'}</span>
                  <span className="font-semibold text-[#071426]" dir="ltr">{pendingRegistration.email}</span>
                </p>
                <p className="flex flex-wrap justify-between gap-2">
                  <span className="text-slate-500">{lang === 'ar' ? 'الدورة:' : 'Course:'}</span>
                  <span className="font-semibold text-[#071426]">{pendingRegistration.courseInterest}</span>
                </p>
                <p className="flex flex-wrap justify-between gap-2">
                  <span className="text-slate-500">{lang === 'ar' ? 'رمز التسجيل:' : 'Registration Code:'}</span>
                  <span className="font-mono-tabular font-bold text-[#8A6A10]">{pendingRegistration.registrationCode}</span>
                </p>
                <p className="flex flex-wrap justify-between gap-2">
                  <span className="text-slate-500">{lang === 'ar' ? 'حالة الموافقة:' : 'Approval Status:'}</span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 text-amber-800 px-2.5 py-0.5 text-[11px] font-bold">
                    {lang === 'ar' ? 'بانتظار الموافقة' : 'Pending Approval'}
                  </span>
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setLoginIdentifier(pendingRegistration.email);
                    setLoginPassword('');
                    setLoginError(null);
                    setGateTab('login');
                  }}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#071426] text-[#D4AF37] text-xs sm:text-sm font-bold hover:bg-[#102C50] transition-colors cursor-pointer"
                >
                  <LogIn className="w-4 h-4" aria-hidden="true" />
                  <span>{lang === 'ar' ? 'الانتقال إلى تسجيل الدخول' : 'Go to Registrant Sign-In'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPendingRegistration(null)}
                  className="px-5 py-2.5 rounded-lg border border-slate-300 text-xs sm:text-sm font-semibold text-[#071426] hover:border-[#D4AF37] transition-colors cursor-pointer"
                >
                  {lang === 'ar' ? 'تقديم طلب جديد' : 'Submit Another Request'}
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
              {/* Gate Form Column */}
              <div className="lg:col-span-5 space-y-4">
                <div className="grid grid-cols-2 gap-2 bg-[#F8FAFC] border border-slate-200 p-1 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setGateTab('register')}
                    className={`inline-flex items-center justify-center gap-2 py-2.5 rounded-lg text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
                      gateTab === 'register'
                        ? 'bg-[#071426] text-[#D4AF37]'
                        : 'text-slate-600 hover:text-[#071426]'
                    }`}
                  >
                    <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                    <span>{lang === 'ar' ? 'تسجيل جديد' : 'New Registration'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setGateTab('login');
                      setLoginError(null);
                    }}
                    className={`inline-flex items-center justify-center gap-2 py-2.5 rounded-lg text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
                      gateTab === 'login'
                        ? 'bg-[#071426] text-[#D4AF37]'
                        : 'text-slate-600 hover:text-[#071426]'
                    }`}
                  >
                    <LogIn className="w-4 h-4" aria-hidden="true" />
                    <span>{lang === 'ar' ? 'تسجيل الدخول' : 'Registrant Sign-In'}</span>
                  </button>
                </div>

                {gateTab === 'register' ? (
                  <form
                    onSubmit={handleRegisterSubmit}
                    className="bg-[#F8FAFC] border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-5"
                  >
                    <div className="flex items-center gap-3 border-b border-slate-200 pb-4">
                      <div className="w-10 h-10 rounded-xl bg-[#071426] text-[#D4AF37] flex items-center justify-center shrink-0">
                        <Lock className="w-5 h-5" aria-hidden="true" />
                      </div>
                      <div>
                        <h2 className="text-lg font-bold text-[#071426]">
                          {lang === 'ar' ? 'التسجيل في دورة مسموعة' : 'Register for an Audio Course'}
                        </h2>
                        <p className="text-xs text-slate-600">
                          {lang === 'ar'
                            ? 'اختر الدورة، وسيراجع المشرف طلبك ويوافيك بكلمة مرور للدخول.'
                            : 'Choose your course. A supervisor reviews your request and provides your sign-in password.'}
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
                        value={courseId}
                        onChange={(e) => setCourseId(e.target.value)}
                        className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-[#D4AF37]"
                      >
                        {audioCourses.map((c) => (
                          <option key={c.id} value={c.id}>
                            {lang === 'ar' ? c.titleAr || c.titleEn : c.titleEn || c.titleAr}
                          </option>
                        ))}
                      </select>
                      {selectedCatalogCourse && (
                        <p className="text-[11px] text-slate-500 mt-1.5">{lang === 'ar' ? 'سيتم ربط طلبك بهذه الدورة فقط.' : 'Your request will be linked to this course only.'}</p>
                      )}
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
                      disabled={submitting || audioCourses.length === 0}
                      className="w-full py-3 px-5 rounded-lg bg-[#D4AF37] text-[#071426] font-bold text-sm hover:bg-[#E5C158] disabled:opacity-60 transition-colors cursor-pointer"
                    >
                      {submitting
                        ? lang === 'ar'
                          ? 'جارٍ إرسال طلب التسجيل...'
                          : 'Submitting Registration...'
                        : lang === 'ar'
                          ? 'إرسال طلب التسجيل للمشرف'
                          : 'Submit Registration for Approval'}
                    </button>
                  </form>
                ) : (
                  <form
                    onSubmit={handleLoginSubmit}
                    className="bg-[#F8FAFC] border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-5"
                  >
                    <div className="flex items-center gap-3 border-b border-slate-200 pb-4">
                      <div className="w-10 h-10 rounded-xl bg-[#071426] text-[#D4AF37] flex items-center justify-center shrink-0">
                        <KeyRound className="w-5 h-5" aria-hidden="true" />
                      </div>
                      <div>
                        <h2 className="text-lg font-bold text-[#071426]">
                          {lang === 'ar' ? 'تسجيل دخول المسجلين' : 'Registrant Sign-In'}
                        </h2>
                        <p className="text-xs text-slate-600">
                          {lang === 'ar'
                            ? 'للمسجلين الموافق عليهم فقط، باستخدام البريد الإلكتروني أو رمز التسجيل وكلمة المرور التي وفرها المشرف.'
                            : 'For approved registrants only, using your email or registration code and the password provided by the supervisor.'}
                        </p>
                      </div>
                    </div>

                    {pendingRegistration && (
                      <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800 space-y-1">
                        <p className="font-semibold">
                          {lang === 'ar' ? 'طلبك بانتظار الموافقة.' : 'Your request is pending approval.'}
                        </p>
                        <p>
                          <span className="font-mono-tabular font-bold">{pendingRegistration.registrationCode}</span>
                          <span className="mx-1.5" aria-hidden="true">·</span>
                          <span>{pendingRegistration.email}</span>
                        </p>
                      </div>
                    )}

                    {loginError && (
                      <div role="alert" className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700 flex items-start gap-2">
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                        <span>{loginError}</span>
                      </div>
                    )}

                    <div>
                      <label className="block text-xs font-bold text-[#071426] mb-1.5">
                        {lang === 'ar' ? 'البريد الإلكتروني أو رمز التسجيل *' : 'Email or Registration Code *'}
                      </label>
                      <div className="relative">
                        <Mail className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" aria-hidden="true" />
                        <input
                          type="text"
                          required
                          autoComplete="username"
                          value={loginIdentifier}
                          onChange={(e) => setLoginIdentifier(e.target.value)}
                          placeholder={lang === 'ar' ? 'name@example.com أو AUD-...' : 'name@example.com or AUD-...'}
                          className="w-full ps-9 pe-3.5 py-2.5 bg-white border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-[#D4AF37]"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#071426] mb-1.5">
                        {lang === 'ar' ? 'كلمة المرور *' : 'Password *'}
                      </label>
                      <div className="relative">
                        <Lock className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" aria-hidden="true" />
                        <input
                          type="password"
                          required
                          autoComplete="current-password"
                          value={loginPassword}
                          onChange={(e) => setLoginPassword(e.target.value)}
                          placeholder={lang === 'ar' ? 'كلمة المرور التي زودك بها المشرف' : 'Password provided by the supervisor'}
                          className="w-full ps-9 pe-3.5 py-2.5 bg-white border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-[#D4AF37]"
                          dir="ltr"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={loginSubmitting}
                      className="w-full inline-flex items-center justify-center gap-2 py-3 px-5 rounded-lg bg-[#071426] text-[#D4AF37] font-bold text-sm hover:bg-[#102C50] disabled:opacity-60 transition-colors cursor-pointer"
                    >
                      <LogIn className="w-4 h-4" aria-hidden="true" />
                      <span>
                        {loginSubmitting
                          ? lang === 'ar'
                            ? 'جارٍ تسجيل الدخول...'
                            : 'Signing in...'
                          : lang === 'ar'
                            ? 'تسجيل الدخول إلى دورتي'
                            : 'Sign In to My Course'}
                      </span>
                    </button>

                    <p className="text-[11px] text-slate-500 leading-relaxed">
                      {lang === 'ar'
                        ? 'لم تحصل على كلمة المرور بعد؟ تواصل مع مشرف المنصة بعد إرسال طلب التسجيل. لا تشارك كلمة المرور مع أي شخص.'
                        : 'No password yet? Contact the platform supervisor after submitting your registration request. Never share your password.'}
                    </p>
                  </form>
                )}
              </div>

              {/* Locked Preview Catalog */}
              <div className="lg:col-span-7 space-y-6">
                <div className="flex items-center justify-between border-b border-slate-200 pb-4">
                  <div>
                    <h2 className="text-xl font-bold text-[#071426]">
                      {lang === 'ar' ? 'قائمة الدورات المسموعة المتاحة' : 'Available Audio Courses'}
                    </h2>
                    <p className="text-xs text-slate-600 mt-1">
                      {lang === 'ar'
                        ? 'الدخول لكل دورة محمي: يرى كل مسجل فقط الدورة التي سجل فيها بعد موافقة المشرف وتسجيل الدخول.'
                        : 'Each course is protected: registrants only see the course they registered for after supervisor approval and sign-in.'}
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
                      className={`rounded-xl border bg-white p-6 space-y-3 ${
                        gateTab === 'register' && selectedCatalogCourse?.id === course.id
                          ? 'border-[#D4AF37]'
                          : 'border-slate-200'
                      }`}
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
                      {gateTab === 'register' && (
                        <button
                          type="button"
                          onClick={() => setCourseId(course.id)}
                          className={`text-xs font-bold cursor-pointer ${
                            selectedCatalogCourse?.id === course.id
                              ? 'text-[#8A6A10]'
                              : 'text-[#071426] hover:text-[#8A6A10]'
                          }`}
                        >
                          {selectedCatalogCourse?.id === course.id
                            ? lang === 'ar'
                              ? '✓ الدورة المختارة للطلب'
                              : '✓ Selected for your request'
                            : lang === 'ar'
                              ? 'اختيار هذه الدورة'
                              : 'Select this course'}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </section>
      ) : !activeEpisode ? (
        <section className="max-w-3xl mx-auto px-4 sm:px-6 py-14">
          <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-6 sm:p-8 text-center space-y-4">
            <Headphones className="w-10 h-10 text-[#8A6A10] mx-auto" aria-hidden="true" />
            <h2 className="text-lg font-bold text-[#071426]">
              {lang === 'ar' ? 'لا توجد حلقات صوتية متاحة في دورتك حالياً' : 'No audio episodes available in your course yet'}
            </h2>
            <p className="text-sm text-slate-600">
              {lang === 'ar' ? unlockedCourse.titleAr || unlockedCourse.titleEn : unlockedCourse.titleEn || unlockedCourse.titleAr}
            </p>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#071426] text-[#D4AF37] text-xs font-bold hover:bg-[#102C50] cursor-pointer"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              <span>{lang === 'ar' ? 'تسجيل الخروج' : 'Sign Out'}</span>
            </button>
          </div>
        </section>
      ) : (
        /* Unlocked Audio Studio Window (only the approved course) */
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
                      ? `مرحباً ${audioAccessRegistration.fullName} — تمت الموافقة على تسجيلك`
                      : `Welcome ${audioAccessRegistration.fullName} — Registration Approved`}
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
            <div className="flex flex-wrap items-center gap-3">
              <p className="text-xs text-slate-500 max-w-xs">
                {lang === 'ar'
                  ? 'يمكنك الوصول إلى الدورة المسجل بها فقط. تنزيل PDF متاح، أما الفيديو وPowerPoint فللمشاهدة فقط.'
                  : 'You can access only your registered course. PDF downloads are available; video and PowerPoint are view-only.'}
              </p>
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 text-xs font-bold text-[#071426] hover:border-[#D4AF37] cursor-pointer shrink-0"
              >
                <LogOut className="w-4 h-4" aria-hidden="true" />
                <span>{lang === 'ar' ? 'تسجيل الخروج' : 'Sign Out'}</span>
              </button>
            </div>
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
                    {unlockedCourse.code}
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    {lang === 'ar' ? unlockedCourse.categoryAr : unlockedCourse.categoryEn}
                  </span>
                  <span className="font-mono-tabular inline-flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-[#D4AF37]" aria-hidden="true" />
                    {formatClock(effectiveDuration)}
                  </span>
                </div>

                <div className="space-y-2">
                  <p className="text-xs text-[#F5D061] font-semibold">
                    {lang === 'ar' ? unlockedCourse.titleAr : unlockedCourse.titleEn}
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
              <CourseMediaResources course={unlockedCourse} episode={activeEpisode} lang={lang} />

              {/* Transcript / Study Notes */}
              <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-6 space-y-3">
                <p className="text-xs font-bold text-[#8A6A10]">
                  {lang === 'ar' ? 'النص التعليمي المرافق للدرس الصوتي' : 'Lesson Audio Script & Key Notes'}
                </p>
                <p className="text-sm sm:text-base text-slate-700 leading-relaxed">
                  {lang === 'ar' ? activeEpisode.transcriptAr : activeEpisode.transcriptEn}
                </p>
                <p className="text-xs text-slate-500 pt-2 border-t border-slate-200">
                  {lang === 'ar' ? unlockedCourse.instructorAr : unlockedCourse.instructorEn}
                  <span className="mx-1.5" aria-hidden="true">·</span>
                  {lang === 'ar' ? unlockedCourse.entityAr : unlockedCourse.entityEn}
                </p>
              </div>
            </div>

            {/* Episode Navigator for the approved course only */}
            <div className="lg:col-span-5 space-y-4">
              <h2 className="text-lg font-bold text-[#071426]">
                {lang === 'ar' ? 'حلقات دورتي المسموعة' : 'My Course Audio Episodes'}
              </h2>
              <div className="rounded-xl border border-[#071426] bg-white p-5 space-y-3">
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span className="font-bold text-[#8A6A10]">
                      {unlockedCourse.code}
                      <span className="mx-1.5" aria-hidden="true">·</span>
                      {lang === 'ar' ? unlockedCourse.categoryAr : unlockedCourse.categoryEn}
                    </span>
                    <span className="font-mono-tabular">{translateDurationLabel(unlockedCourse.totalDurationLabel, lang)}</span>
                  </div>
                  <h3 className="text-base font-bold text-[#071426]">
                    {lang === 'ar' ? unlockedCourse.titleAr : unlockedCourse.titleEn}
                  </h3>
                </div>

                <div className="space-y-1.5 pt-2 border-t border-slate-100">
                  {unlockedCourse.episodes.map((ep) => {
                    const selected = ep.id === activeEpisode.id;
                    return (
                      <button
                        key={ep.id}
                        type="button"
                        onClick={() => handleSelectEpisode(unlockedCourse.id, ep.id)}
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
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
