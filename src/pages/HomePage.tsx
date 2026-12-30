import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  Award,
  Building2,
  Calendar,
  CheckCircle2,
  Compass,
  Gamepad2,
  Globe,
  Headphones,
  MapPin,
  Mic2,
  Play,
  Search,
  Share2,
  Video,
  X,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { createSubscriber } from '../services/firestoreService';
import { submitPublicSubscriberApi } from '../services/cmsApiService';
import { isSupabaseConfigured } from '../lib/supabase';
import {
  PORTAL_SECTIONS,
  filterEvents,
  filterNewsArticles,
  getGroupEntitiesForTrack,
  sanitizeExternalUrl,
  searchPlatformContent,
  stripConferenceLinks,
  subscriberSchema,
  translateEsportsEntityType,
  translateDateLabel,
  translateEventStatus,
  translateMediaCategory,
} from '../utils/nexusLogic';
import { NexusNetworkCanvas } from '../components/NexusNetworkCanvas';
import { SafeImage } from '../components/SafeImage';
import { GroupEntitiesShowcase } from '../components/GroupEntitiesShowcase';
import type { MediaAsset, PortalSection } from '../types/nexus';

export function HomePage({ navigate }: { navigate: (to: string) => void }) {
  const {
    lang,
    pick,
    settings,
    news,
    events,
    media,
    partners,
    leadershipProfile,
    esportsEntities,
    onlineCourses,
    groupEntities,
    loading,
  } = useApp();

  const [lightboxItem, setLightboxItem] = useState<MediaAsset | null>(null);
  const [subEmail, setSubEmail] = useState('');
  const [subState, setSubState] = useState<'idle' | 'submitting' | 'done' | 'error'>('idle');
  const [subMsg, setSubMsg] = useState('');
  const [globalQuery, setGlobalQuery] = useState('');

  const latestNews = useMemo(() => filterNewsArticles(news, {}).slice(0, 6), [news]);
  const upcomingEvents = useMemo(
    () => filterEvents(events, { upcomingOnly: true }).slice(0, 6),
    [events],
  );
  const pastConferences = useMemo(
    () => filterEvents(events, { section: 'micro_land_conferences', archiveOnly: true }).slice(0, 4),
    [events],
  );

  const searchResults = useMemo(
    () => searchPlatformContent(events, news, globalQuery, esportsEntities),
    [events, news, globalQuery, esportsEntities],
  );

  const matchingGroupEntities = useMemo(() => {
    const q = globalQuery.trim().toLowerCase();
    if (!q) return [];
    return groupEntities.filter(
      (entity) =>
        entity.nameAr.toLowerCase().includes(q) ||
        entity.nameEn.toLowerCase().includes(q) ||
        entity.summaryAr.toLowerCase().includes(q) ||
        entity.summaryEn.toLowerCase().includes(q) ||
        entity.sectorLabelAr.toLowerCase().includes(q) ||
        entity.sectorLabelEn.toLowerCase().includes(q),
    );
  }, [globalQuery, groupEntities]);

  const trackLabel = (section: PortalSection | undefined) => {
    const found = PORTAL_SECTIONS.find((s) => s.id === (section || 'micro_land_group'));
    if (!found) return lang === 'ar' ? 'مجموعة مايكرولاند' : 'MICRO LAND GROUP';
    return lang === 'ar' ? found.nameAr : found.nameEn;
  };

  const trackIcons: Record<PortalSection, React.ComponentType<{ className?: string }>> = {
    micro_land_group: Building2,
    sudan_esports: Gamepad2,
    micro_land_conferences: Mic2,
  };

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = subscriberSchema.safeParse({ email: subEmail, locale: lang });
    if (!parsed.success) {
      setSubState('error');
      setSubMsg(lang === 'ar' ? 'يرجى إدخال بريد إلكتروني صحيح.' : 'Please enter a valid email address.');
      return;
    }
    setSubState('submitting');
    try {
      if (isSupabaseConfigured) {
        await submitPublicSubscriberApi(parsed.data.email, lang);
      } else {
        await createSubscriber(parsed.data.email, lang).catch(() => null);
      }
      setSubState('done');
      setSubEmail('');
      setSubMsg(
        lang === 'ar'
          ? 'تم تسجيل اشتراكك في النشرة البريدية لمجموعة MicroLand بنجاح.'
          : 'Subscribed to MicroLand Nexus briefings successfully.',
      );
    } catch {
      setSubState('error');
      setSubMsg(
        lang === 'ar'
          ? 'تعذر إتمام الاشتراك حالياً. يرجى المحاولة لاحقاً.'
          : 'Unable to complete subscription right now. Please try again.',
      );
    }
  };

  const totalSearchHits =
    searchResults.events.length +
    searchResults.news.length +
    searchResults.esports.length +
    matchingGroupEntities.length;

  return (
    <div className="bg-white text-[#071426]">
      {/* 1. HERO SECTION */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#071426] via-[#0B1D36] to-[#102C50] text-white">
        <NexusNetworkCanvas />
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 py-16 lg:py-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45 }}
              className="lg:col-span-7 flex flex-col justify-center space-y-6"
            >
              <p className="text-xs font-bold tracking-[0.18em] uppercase text-[#D4AF37]">
                {pick(settings.taglineEn, settings.taglineAr)}
              </p>

              <h1
                className="font-bold tracking-tight text-white leading-[1.12] max-w-2xl"
                style={{ fontSize: 'clamp(2.25rem, 4.2vw, 3.6rem)', textWrap: 'balance' }}
              >
                {pick(settings.heroTitleEn, settings.heroTitleAr)}
              </h1>

              <p className="text-base sm:text-lg text-slate-300 leading-relaxed max-w-xl">
                {pick(settings.heroDescEn, settings.heroDescAr)}
              </p>

              <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 sm:gap-4 pt-2">
                <button
                  type="button"
                  onClick={() => navigate('/group')}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 bg-[#D4AF37] text-[#071426] font-bold text-sm rounded-lg hover:bg-[#E5C158] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>{lang === 'ar' ? 'استكشف مسارات المنظومة' : 'Explore Institutional Tracks'}</span>
                  <ArrowRight className={`w-4 h-4 ${lang === 'ar' ? 'rotate-180' : ''}`} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/conferences')}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 border border-[#D4AF37]/45 text-white font-semibold text-sm rounded-lg hover:bg-white/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>{lang === 'ar' ? 'المؤتمرات والفعاليات' : 'Micro Land Conferences'}</span>
                </button>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5 }}
              className="lg:col-span-5"
            >
              <div className="h-full min-h-[280px] lg:min-h-[400px] rounded-xl overflow-hidden border border-[#D4AF37]/30 bg-[#102C50] shadow-2xl">
                <SafeImage
                  src="/assets/aistudio/MIC_3186_46a56cdd.JPG"
                  alt={lang === 'ar' ? 'فريق مركز مايكرولاند للتدريب في الواجهة الرسمية للمنصة' : 'MicroLand Training Center Team & Official Exhibition Showcase'}
                  className="w-full h-full object-cover object-top"
                  fallbackTitle="MICRO LAND NEXUS"
                />
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* STATS STRIP + UNIFIED GLOBAL SEARCH */}
      <section className="bg-[#0B1D36] text-white border-t border-[#D4AF37]/20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-8">
            {(settings.stats || []).map((stat) => (
              <div key={stat.labelEn} className="space-y-1">
                <p className="text-2xl sm:text-3xl font-bold font-mono-tabular text-[#D4AF37]">
                  {stat.value}
                </p>
                <p className="text-xs sm:text-sm text-slate-200">
                  {pick(stat.labelEn, stat.labelAr)}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-white border-b border-slate-200 py-6">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 space-y-4">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-4" aria-hidden="true" />
            <input
              type="search"
              value={globalQuery}
              onChange={(e) => setGlobalQuery(e.target.value)}
              placeholder={
                lang === 'ar'
                  ? 'ابحث في المسارات الثلاثة: المجموعة، أكاديمية ونادي مايكرولاند، والمؤتمرات والفعاليات...'
                  : 'Search across all 3 tracks: Group News, Academy & Club, and Conferences...'
              }
              aria-label={lang === 'ar' ? 'بحث موحد داخل المنصة' : 'Search platform content'}
              className="w-full ps-11 pe-4 py-3 bg-[#F8FAFC] border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-[#D4AF37]"
            />
          </div>

          {globalQuery.trim() && (
            <div className="bg-[#F8FAFC] border border-slate-200 rounded-xl p-5 space-y-4">
              <p className="text-xs font-bold text-[#071426]">
                {lang === 'ar'
                  ? `نتائج البحث: ${matchingGroupEntities.length} كيان بالمجموعة · ${searchResults.events.length} فعالية · ${searchResults.news.length} خبر · ${searchResults.esports.length} سجل الأكاديمية والنادي`
                  : `Results: ${matchingGroupEntities.length} Group Entity(s) · ${searchResults.events.length} Event(s) · ${searchResults.news.length} Article(s) · ${searchResults.esports.length} Academy & Club record(s)`}
              </p>
              {totalSearchHits === 0 ? (
                <p className="text-sm text-slate-500">
                  {lang === 'ar' ? 'لم يتم العثور على نتائج مطابقة.' : 'No matching records found across tracks.'}
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {searchResults.events.map((ev) => (
                    <button
                      key={ev.id}
                      type="button"
                      onClick={() => navigate(`/events/${ev.slug}`)}
                      className="text-start bg-white p-3.5 rounded-lg border border-slate-200 hover:border-[#D4AF37] cursor-pointer"
                    >
                      <span className="text-[11px] font-bold text-[#8A6A10]">{trackLabel(ev.section)}</span>
                      <p className="text-sm font-bold text-[#071426] mt-0.5">{pick(ev.titleEn, ev.titleAr)}</p>
                    </button>
                  ))}
                  {searchResults.news.map((art) => (
                    <button
                      key={art.id}
                      type="button"
                      onClick={() => navigate(`/news/${art.slug}`)}
                      className="text-start bg-white p-3.5 rounded-lg border border-slate-200 hover:border-[#D4AF37] cursor-pointer"
                    >
                      <span className="text-[11px] font-bold text-[#8A6A10]">{trackLabel(art.section)}</span>
                      <p className="text-sm font-bold text-[#071426] mt-0.5">{pick(art.titleEn, art.titleAr)}</p>
                    </button>
                  ))}
                  {matchingGroupEntities.map((entity) => (
                    <button
                      key={entity.id}
                      type="button"
                      onClick={() => navigate(entity.primaryRoute)}
                      className="text-start bg-white p-3.5 rounded-lg border border-slate-200 hover:border-[#D4AF37] cursor-pointer"
                    >
                      <span className="text-[11px] font-bold text-[#8A6A10]">
                        {lang === 'ar' ? `مجموعة مايكرولاند · ${entity.legalFormAr}` : `MICROLAND GROUP · ${entity.legalFormEn}`}
                      </span>
                      <p className="text-sm font-bold text-[#071426] mt-0.5">
                        {lang === 'ar' ? entity.nameAr : entity.nameEn}
                      </p>
                    </button>
                  ))}
                  {searchResults.esports.map((esp) => (
                    <button
                      key={esp.id}
                      type="button"
                      onClick={() => navigate('/academy')}
                      className="text-start bg-white p-3.5 rounded-lg border border-slate-200 hover:border-[#D4AF37] cursor-pointer"
                    >
                      <span className="text-[11px] font-bold text-[#8A6A10]">
                        {lang === 'ar' ? 'أكاديمية ونادي مايكرولاند' : 'MICROLAND ACADEMY & CLUB'} · {translateEsportsEntityType(esp.entityType, lang)}
                      </span>
                      <p className="text-sm font-bold text-[#071426] mt-0.5">{pick(esp.titleEn, esp.titleAr)}</p>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* 2. BRIEF GROUP OVERVIEW */}
      <section className="py-14 bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-4">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#8A6A10]">
              {lang === 'ar' ? 'نبذة عن المجموعة' : 'About MicroLand Group'}
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#071426]">
              {lang === 'ar'
                ? 'مجموعة مايكرولاند: من التأسيس عام 2018 إلى منظومة رقمية متكاملة'
                : 'MicroLand Group: From 2018 Founding to a Unified Digital Ecosystem'}
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              {pick(settings.aboutEn, settings.aboutAr)}
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-1">
              <button
                type="button"
                onClick={() => navigate('/about')}
                className="inline-flex items-center gap-2 text-xs font-bold text-[#071426] hover:text-[#8A6A10] cursor-pointer"
              >
                <span>{lang === 'ar' ? 'قراءة الملف المؤسسي الكامل' : 'Read Full Group Profile'}</span>
                <ArrowRight className={`w-3.5 h-3.5 ${lang === 'ar' ? 'rotate-180' : ''}`} />
              </button>
              <button
                type="button"
                onClick={() => navigate('/online-courses')}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#102C50] text-white border border-[#D4AF37]/40 text-xs font-bold hover:bg-[#071426] transition-colors cursor-pointer"
              >
                <Video className="w-3.5 h-3.5 text-[#D4AF37]" aria-hidden="true" />
                <span>{lang === 'ar' ? 'الدورات الأونلاين (Meet & Zoom)' : 'Online Courses (Meet & Zoom)'}</span>
              </button>
              <button
                type="button"
                onClick={() => navigate('/audio-courses')}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#071426] text-[#D4AF37] text-xs font-bold hover:bg-[#102C50] transition-colors cursor-pointer"
              >
                <Headphones className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{lang === 'ar' ? 'نافذة الدورات المسموعة' : 'Audio Courses Window'}</span>
              </button>
            </div>
          </div>
          <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-5 space-y-2">
              <Compass className="w-5 h-5 text-[#8A6A10]" />
              <h3 className="text-sm font-bold text-[#071426]">{lang === 'ar' ? 'الرؤية' : 'Vision'}</h3>
              <p className="text-xs text-slate-600 leading-relaxed line-clamp-4">
                {pick(settings.visionEn, settings.visionAr)}
              </p>
            </div>
            <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-5 space-y-2">
              <Award className="w-5 h-5 text-[#8A6A10]" />
              <h3 className="text-sm font-bold text-[#071426]">{lang === 'ar' ? 'الرسالة' : 'Mission'}</h3>
              <p className="text-xs text-slate-600 leading-relaxed line-clamp-4">
                {pick(settings.missionEn, settings.missionAr)}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 2A. LIVE ONLINE COURSES STRIP (GOOGLE MEET & ZOOM) */}
      {onlineCourses.length > 0 && (
        <section className="py-12 bg-[#F8FAFC] border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="space-y-1">
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#8A6A10]">
                  {lang === 'ar' ? 'الفصول التفاعلية المباشرة' : 'Live Virtual Classrooms'}
                </p>
                <h2 className="text-xl sm:text-2xl font-bold text-[#071426]">
                  {lang === 'ar'
                    ? 'دورات أونلاين مباشرة عبر Google Meet و Zoom'
                    : 'Live Online Courses via Google Meet & Zoom'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => navigate('/online-courses')}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#071426] text-[#D4AF37] text-xs font-bold hover:bg-[#102C50] transition-colors cursor-pointer"
              >
                <span>{lang === 'ar' ? 'فتح بوابة الدورات الأونلاين' : 'Open Online Courses Hub'}</span>
                <ArrowRight className={`w-3.5 h-3.5 ${lang === 'ar' ? 'rotate-180' : ''}`} aria-hidden="true" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {onlineCourses.slice(0, 4).map((oc) => (
                <button
                  key={oc.id}
                  type="button"
                  onClick={() => navigate('/online-courses')}
                  className="text-start bg-white border border-slate-200 hover:border-[#D4AF37] rounded-xl p-5 space-y-3 transition-colors cursor-pointer flex flex-col justify-between"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
                      <span
                        className={
                          oc.platform === 'Google Meet' ? 'text-emerald-700' : 'text-sky-700'
                        }
                      >
                        {oc.platform}
                      </span>
                      <span className="font-mono-tabular text-slate-500">{oc.sessionDate}</span>
                    </div>
                    <h3 className="text-sm font-bold text-[#071426] leading-snug line-clamp-2">
                      {pick(oc.titleEn, oc.titleAr)}
                    </h3>
                    <p className="text-xs text-slate-600 line-clamp-2">
                      {pick(oc.instructorEn, oc.instructorAr)}
                    </p>
                  </div>
                  <p className="text-[11px] font-bold text-[#8A6A10] pt-2 border-t border-slate-100">
                    {lang === 'ar' ? 'سجّل للحصول على رابط الغرفة ←' : 'Register to unlock link →'}
                  </p>
                </button>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 2B. MICROLAND GROUP ENTITIES & ORGANIZATIONS */}
      <GroupEntitiesShowcase navigate={navigate} surface="slate" />

      {/* 3. THREE TRACK CARDS (UNIFIED INSTITUTIONAL ARCHITECTURE) */}
      <section className="py-16 lg:py-20 bg-[#071426] text-white border-b border-[#D4AF37]/20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-white/10 pb-6">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#D4AF37] mb-1">
                {lang === 'ar' ? 'الهيكل المؤسسي الموحد' : 'Unified Institutional Architecture'}
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold">
                {lang === 'ar'
                  ? 'ثلاثة مسارات رئيسية مستقلة إدارياً ومترابطة مؤسسياً'
                  : 'Three Administratively Independent, Connected Tracks'}
              </h2>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-7">
            {PORTAL_SECTIONS.map((track) => {
              const Icon = trackIcons[track.id];
              const trackEntities = getGroupEntitiesForTrack(groupEntities, track.id);
              return (
                <div
                  key={track.id}
                  className="rounded-2xl bg-[#0B1D36] border border-[#D4AF37]/25 hover:border-[#D4AF37] p-7 flex flex-col justify-between space-y-6 transition-colors"
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-mono-tabular font-bold text-[#D4AF37]">
                        {lang === 'ar' ? `المسار ${track.code}` : `TRACK ${track.code}`}
                      </span>
                      <div className="w-10 h-10 rounded-lg bg-[#102C50] border border-[#D4AF37]/30 flex items-center justify-center text-[#D4AF37]">
                        <Icon className="w-5 h-5" />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <h3 className="text-xl font-bold text-white tracking-tight">
                        {lang === 'ar' ? track.nameAr : track.nameEn}
                      </h3>
                      <p className="text-sm font-semibold text-[#F5D061]">
                        {lang === 'ar' ? track.nameEn : track.nameAr}
                      </p>
                    </div>
                    <p className="text-sm text-slate-300 leading-relaxed">
                      {lang === 'ar' ? track.subtitleAr : track.subtitleEn}
                    </p>

                    <div className="pt-3 border-t border-white/10 space-y-2.5">
                      <p className="text-xs font-bold text-[#D4AF37]">
                        {lang === 'ar'
                          ? `عناصر المجموعة في هذا المسار (${trackEntities.length})`
                          : `Group Entities in Track (${trackEntities.length})`}
                      </p>
                      <ul className="space-y-1.5 text-xs text-slate-200 leading-relaxed">
                        {trackEntities.map((entity) => (
                          <li key={entity.id} className="flex items-start gap-2">
                            <span className="font-mono-tabular font-bold text-[#D4AF37] shrink-0">
                              {entity.code}.
                            </span>
                            <span>{lang === 'ar' ? entity.nameAr : entity.nameEn}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate(track.route)}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-lg bg-[#D4AF37] text-[#071426] text-xs font-bold hover:bg-[#E5C158] transition-colors cursor-pointer"
                  >
                    <span>{lang === 'ar' ? `الدخول إلى مسار ${track.nameAr}` : `Open ${track.nameEn}`}</span>
                    <ArrowRight className={`w-4 h-4 ${lang === 'ar' ? 'rotate-180' : ''}`} />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 4. FOUNDER & LEADERSHIP SPOTLIGHT */}
      <section className="py-16 lg:py-20 bg-[#F8FAFC] border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7 space-y-5">
              <p className="text-xs font-bold uppercase tracking-widest text-[#8A6A10]">
                {lang === 'ar' ? 'القيادة والإنجازات المؤسسية' : 'MICRO LAND LEADERSHIP & ACHIEVEMENTS'}
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#071426] leading-tight" style={{ textWrap: 'balance' }}>
                {pick(leadershipProfile.fullNameEn, leadershipProfile.fullNameAr)}
              </h2>
              <p className="text-base text-slate-700 leading-relaxed">
                {pick(leadershipProfile.overviewEn, leadershipProfile.overviewAr)}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-1">
                  <p className="text-xs font-bold text-[#8A6A10] flex items-center gap-1.5">
                    <Award className="w-4 h-4" />
                    <span>{lang === 'ar' ? 'تأسيس مركز مايكرولاند' : 'Center Founded'}</span>
                  </p>
                  <p className="text-lg font-bold font-mono-tabular text-[#071426]">
                    {leadershipProfile.foundedYear}
                  </p>
                </div>
                <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-1">
                  <p className="text-xs font-bold text-[#8A6A10]">
                    {lang === 'ar' ? 'أثر التدريب (حوار 2024)' : 'Training Impact (2024)'}
                  </p>
                  <p className="text-xs font-semibold text-slate-700">
                    {pick(leadershipProfile.headlineStatEn, leadershipProfile.headlineStatAr)}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => navigate('/leadership')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#071426] text-white text-xs font-bold rounded-lg hover:bg-[#102C50] cursor-pointer"
                >
                  <span>{lang === 'ar' ? 'السيرة المهنية التفاعلية الكاملة' : 'Open Interactive Biography'}</span>
                  <ArrowRight className={`w-4 h-4 ${lang === 'ar' ? 'rotate-180' : ''}`} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/achievements')}
                  className="px-5 py-2.5 border border-[#D4AF37] bg-white text-[#071426] text-xs font-bold rounded-lg hover:bg-[#D4AF37]/10 cursor-pointer"
                >
                  {lang === 'ar' ? 'سجل الإنجازات الموثقة' : 'View Achievements'}
                </button>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="aspect-square max-w-md mx-auto rounded-xl overflow-hidden border border-[#D4AF37]/30 bg-white shadow-md">
                <SafeImage
                  src={leadershipProfile.photoUrl || '/media/official/nizar_fb_portrait.jpg'}
                  alt={pick(leadershipProfile.fullNameEn, leadershipProfile.fullNameAr)}
                  className="w-full h-full object-cover object-top"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. LATEST NEWS (TAGGED BY TRACK) */}
      <section className="py-16 lg:py-20 bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-6">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-[#8A6A10] mb-1">
                {lang === 'ar' ? 'المركز الإعلامي الموحد' : 'Unified Newsroom'}
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#071426]">
                {lang === 'ar' ? 'أحدث الأخبار والتغطيات عبر المسارات' : 'Latest News Across All Tracks'}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => navigate('/news')}
              className="text-sm font-bold text-[#071426] hover:text-[#8A6A10] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {lang === 'ar' ? 'تصفح جميع الأخبار' : 'View All News'}
            </button>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {[1, 2, 3].map((s) => (
                <div key={s} className="h-80 rounded-xl bg-slate-100 animate-pulse" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {latestNews.map((item) => (
                <article
                  key={item.id}
                  className="group border border-slate-200 rounded-xl overflow-hidden bg-white flex flex-col hover:border-[#D4AF37] transition-colors"
                >
                  <div className="aspect-[4/3] overflow-hidden bg-slate-100">
                    <SafeImage
                      src={item.coverImage}
                      alt={pick(item.titleEn, item.titleAr)}
                      className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                    />
                  </div>
                  <div className="p-6 flex-1 flex flex-col justify-between space-y-4">
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-bold text-[#8A6A10]">{trackLabel(item.section)}</span>
                        <span className="font-mono-tabular text-slate-500">
                          {translateDateLabel(item.publishedAt, lang)}
                        </span>
                      </div>
                      <h3 className="text-lg font-bold text-[#071426] leading-snug">
                        <a
                          href={`/news/${item.slug}`}
                          onClick={(e) => {
                            e.preventDefault();
                            navigate(`/news/${item.slug}`);
                          }}
                          className="hover:text-[#8A6A10] transition-colors"
                        >
                          {pick(item.titleEn, item.titleAr)}
                        </a>
                      </h3>
                      <p className="text-sm text-slate-600 line-clamp-2 leading-relaxed">
                        {pick(item.subtitleEn, item.subtitleAr)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigate(`/news/${item.slug}`)}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-[#071426] hover:text-[#8A6A10] cursor-pointer"
                    >
                      <span>{lang === 'ar' ? 'اقرأ التفاصيل' : 'Read Briefing'}</span>
                      <ArrowRight className={`w-3.5 h-3.5 ${lang === 'ar' ? 'rotate-180' : ''}`} aria-hidden="true" />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 6. UPCOMING EVENTS */}
      <section className="py-16 bg-[#F8FAFC] border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-[#8A6A10] mb-1">
                {lang === 'ar' ? 'الأجندة والتسجيل الإلكتروني' : 'Schedule & Registration'}
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#071426]">
                {lang === 'ar' ? 'الفعاليات والدورات الجارية والقادمة' : 'Active Programs & Upcoming Events'}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => navigate('/events')}
              className="text-sm font-bold text-[#071426] hover:text-[#8A6A10] cursor-pointer"
            >
              {lang === 'ar' ? 'استعراض كافة الفعاليات' : 'All Events Center'}
            </button>
          </div>

          {upcomingEvents.length === 0 ? (
            <div className="bg-white rounded-xl border border-slate-200 p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <h3 className="font-bold text-base text-[#071426]">
                  {lang === 'ar'
                    ? 'الأجندة القادمة قيد التحديث من لوحة الإدارة'
                    : 'Upcoming Event Schedule Managed Live via Admin Console'}
                </h3>
                <p className="text-sm text-slate-600">
                  {lang === 'ar'
                    ? 'تُنشر الفعاليات القادمة والمؤتمرات والورش الجديدة فور اعتمادها، ويمكنك استعراض الأرشيف الكامل الآن.'
                    : 'Newly scheduled summits, workshops, and tournaments publish here automatically once approved.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('/conferences')}
                className="px-5 py-2.5 rounded-lg bg-[#071426] text-white text-xs font-bold hover:bg-[#102C50] shrink-0 cursor-pointer"
              >
                {lang === 'ar' ? 'تصفح أرشيف المؤتمرات' : 'Browse Conferences'}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {upcomingEvents.map((ev) => (
                <article
                  key={ev.id}
                  className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col justify-between"
                >
                  <div>
                    <div className="aspect-[16/9] overflow-hidden bg-slate-100">
                      <SafeImage src={ev.coverImage} alt={pick(ev.titleEn, ev.titleAr)} className="w-full h-full object-cover object-top" />
                    </div>
                    <div className="p-6 space-y-2.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-[#8A6A10]">{trackLabel(ev.section)}</span>
                        <span className="px-2 py-0.5 rounded bg-[#071426] text-[#D4AF37] font-semibold">
                          {translateEventStatus(ev.status, lang)}
                        </span>
                      </div>
                      <h3 className="text-lg font-bold text-[#071426]">{pick(ev.titleEn, ev.titleAr)}</h3>
                      <p className="text-xs text-slate-600 line-clamp-2">{stripConferenceLinks(pick(ev.descriptionEn, ev.descriptionAr))}</p>
                      <div className="text-xs text-slate-500 pt-1 space-y-1">
                        <p className="flex items-center gap-1.5 font-mono-tabular">
                          <Calendar className="w-3.5 h-3.5 text-[#8A6A10]" />
                          {pick(ev.displayDateEn, ev.displayDateAr) || ev.eventDate}
                        </p>
                        <p className="flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-[#8A6A10]" />
                          {pick(ev.locationEn, ev.locationAr)}
                        </p>
                      </div>
                    </div>
                  </div>
                  <div className="px-6 pb-5 pt-2">
                    <button
                      type="button"
                      onClick={() => navigate(`/events/${ev.slug}`)}
                      className="w-full py-2.5 rounded-lg bg-[#D4AF37] text-[#071426] text-xs font-bold hover:bg-[#E5C158] transition-colors cursor-pointer"
                    >
                      {lang === 'ar' ? 'التفاصيل والتسجيل الإلكتروني' : 'Details & Registration'}
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 7. TOP PAST CONFERENCES */}
      <section className="py-16 lg:py-20 bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-6">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-[#8A6A10] mb-1">
                {lang === 'ar' ? 'مؤتمرات وفعاليات مايكرولاند' : 'MICRO LAND CONFERENCES'}
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#071426]">
                {lang === 'ar' ? 'أبرز المؤتمرات السابقة والأرشيف الموثق' : 'Top Past Conferences'}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => navigate('/conferences')}
              className="text-sm font-bold text-[#071426] hover:text-[#8A6A10] cursor-pointer"
            >
              {lang === 'ar' ? 'بوابة المؤتمرات الكاملة' : 'Open Conferences Hub'}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {pastConferences.map((ev) => (
              <article
                key={ev.id}
                className="border border-slate-200 rounded-xl overflow-hidden bg-[#F8FAFC] flex flex-col justify-between hover:border-[#D4AF37] transition-colors"
              >
                <div>
                  <div className="aspect-[16/10] overflow-hidden bg-slate-100">
                    <SafeImage src={ev.coverImage} alt={pick(ev.titleEn, ev.titleAr)} className="w-full h-full object-cover" />
                  </div>
                  <div className="p-5 space-y-2">
                    <span className="text-[11px] font-bold text-[#8A6A10] font-mono-tabular">
                      {pick(ev.displayDateEn, ev.displayDateAr) || ev.eventDate}
                    </span>
                    <h3 className="text-base font-bold text-[#071426] leading-snug">
                      {pick(ev.titleEn, ev.titleAr)}
                    </h3>
                    <p className="text-xs text-slate-600 line-clamp-2">{stripConferenceLinks(pick(ev.descriptionEn, ev.descriptionAr))}</p>
                  </div>
                </div>
                <div className="px-5 pb-5">
                  <button
                    type="button"
                    onClick={() => navigate(`/events/${ev.slug}`)}
                    className="w-full py-2 rounded-lg bg-[#071426] text-white text-xs font-bold hover:bg-[#102C50] transition-colors cursor-pointer"
                  >
                    {lang === 'ar' ? 'ملف المؤتمر' : 'Conference Dossier'}
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 8. PHOTO GALLERY PREVIEW */}
      <section className="py-16 lg:py-20 bg-[#F8FAFC] border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-[#8A6A10] mb-1">
                {lang === 'ar' ? 'معرض الصور والفيديوهات' : 'Visual Documentation'}
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#071426]">
                {lang === 'ar' ? 'مختارات من معرض الصور والتغطيات' : 'Photo Gallery Preview'}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => navigate('/media')}
              className="text-sm font-bold text-[#071426] hover:text-[#8A6A10] cursor-pointer"
            >
              {lang === 'ar' ? 'فتح المكتبة الرقمية' : 'Open Media Library'}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {media.slice(0, 4).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setLightboxItem(item)}
                className="group relative aspect-[4/3] rounded-xl overflow-hidden border border-slate-200 bg-[#071426] text-start cursor-pointer"
              >
                <SafeImage
                  src={item.url}
                  alt={pick(item.titleEn, item.titleAr)}
                  className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-300"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent flex flex-col justify-end p-4 text-white">
                  <span className="text-[11px] font-bold text-[#D4AF37]">
                    {translateMediaCategory(item.category, lang)}
                  </span>
                  <span className="text-sm font-semibold line-clamp-1">{pick(item.titleEn, item.titleAr)}</span>
                  {item.mediaType === 'video' && <Play className="w-5 h-5 text-white mt-1" aria-hidden="true" />}
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* 9. PARTNERS SHOWCASE */}
      <section className="py-14 bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-[#8A6A10] mb-1">
                {lang === 'ar' ? 'الشراكات والمؤسسات' : 'Institutional Ecosystem'}
              </p>
              <h2 className="text-2xl font-bold text-[#071426]">
                {lang === 'ar' ? 'الشركاء والجهات الداعمة' : 'Partners & Institutional Entities'}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => navigate('/partners')}
              className="text-sm font-bold text-[#071426] hover:text-[#8A6A10] cursor-pointer"
            >
              {lang === 'ar' ? 'عرض جميع الشركاء' : 'View Partners Directory'}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {partners.map((p) => (
              <div
                key={p.id}
                className="p-5 rounded-xl border border-slate-200 bg-[#F8FAFC] flex flex-col justify-between space-y-3"
              >
                <div className="text-xs font-bold tracking-wider text-[#8A6A10] font-mono-tabular">
                  {p.logoText}
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#071426]">{pick(p.nameEn, p.nameAr)}</h3>
                  <p className="text-xs text-slate-600 mt-1">{pick(p.partnershipTypeEn, p.partnershipTypeAr)}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 10. SOCIAL MEDIA & COMMUNICATION CHANNELS */}
      <section className="py-16 bg-[#071426] text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-6 space-y-5">
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#D4AF37]">
                <Share2 className="w-4 h-4" />
                <span>{lang === 'ar' ? 'قنوات التواصل والشبكات الاجتماعية' : 'Social & Official Channels'}</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold leading-tight">
                {lang === 'ar'
                  ? 'تواصل مباشرة مع منظومة MicroLand Nexus'
                  : 'Connect Directly with MicroLand Nexus'}
              </h2>
              <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                {lang === 'ar'
                  ? 'للاستفسارات المؤسسية، الرعايات، الشراكات التدريبية، فعاليات أكاديمية ونادي مايكرولاند للرياضة والرياضة الإلكترونية، أو التغطيات الإعلامية.'
                  : 'Reach our institutional desk for training partnerships, MicroLand Sports & Esports Club coordination, sponsorships, or press inquiries.'}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => navigate('/contact')}
                  className="px-6 py-3 bg-[#D4AF37] text-[#071426] font-bold text-sm rounded-lg hover:bg-[#E5C158] transition-colors cursor-pointer"
                >
                  {lang === 'ar' ? 'بوابة التواصل المؤسسي' : 'Open Contact Desk'}
                </button>
                {settings.socialLinks?.facebook && sanitizeExternalUrl(settings.socialLinks.facebook) && (
                  <a
                    href={sanitizeExternalUrl(settings.socialLinks.facebook)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-3 rounded-lg border border-white/20 text-xs font-semibold hover:border-[#D4AF37] transition-colors"
                  >
                    <Globe className="w-3.5 h-3.5 text-[#D4AF37]" />
                    <span>Facebook</span>
                  </a>
                )}
                {settings.socialLinks?.linkedin && sanitizeExternalUrl(settings.socialLinks.linkedin) && (
                  <a
                    href={sanitizeExternalUrl(settings.socialLinks.linkedin)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-3 rounded-lg border border-white/20 text-xs font-semibold hover:border-[#D4AF37] transition-colors"
                  >
                    <Globe className="w-3.5 h-3.5 text-[#D4AF37]" />
                    <span>LinkedIn</span>
                  </a>
                )}
                {settings.socialLinks?.x && sanitizeExternalUrl(settings.socialLinks.x) && (
                  <a
                    href={sanitizeExternalUrl(settings.socialLinks.x)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-3 rounded-lg border border-white/20 text-xs font-semibold hover:border-[#D4AF37] transition-colors"
                  >
                    <span>X</span>
                  </a>
                )}
                {settings.socialLinks?.youtube && sanitizeExternalUrl(settings.socialLinks.youtube) && (
                  <a
                    href={sanitizeExternalUrl(settings.socialLinks.youtube)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-3 rounded-lg border border-white/20 text-xs font-semibold hover:border-[#D4AF37] transition-colors"
                  >
                    <span>YouTube</span>
                  </a>
                )}
              </div>
            </div>

            <div className="lg:col-span-6 bg-[#0B1D36] border border-[#D4AF37]/25 rounded-xl p-6 sm:p-8 space-y-4">
              <h3 className="text-lg font-bold text-white">
                {lang === 'ar' ? 'النشرة البريدية المؤسسية' : 'Subscribe to MicroLand Briefings'}
              </h3>
              <p className="text-sm text-slate-300">
                {lang === 'ar'
                  ? 'احصل على آخر الإعلانات الرسمية ومواعيد المؤتمرات والبطولات.'
                  : 'Receive official announcements and upcoming conference & tournament dates.'}
              </p>
              <form onSubmit={handleSubscribe} className="flex flex-col sm:flex-row gap-3">
                <label htmlFor="newsletter-email" className="sr-only">
                  {lang === 'ar' ? 'البريد الإلكتروني' : 'Email address'}
                </label>
                <input
                  id="newsletter-email"
                  type="email"
                  required
                  value={subEmail}
                  onChange={(e) => setSubEmail(e.target.value)}
                  placeholder="name@organization.com"
                  className="flex-1 px-4 py-2.5 rounded-lg bg-[#071426] border border-white/20 text-white text-sm placeholder:text-slate-400 focus:outline-none focus:border-[#D4AF37]"
                />
                <button
                  type="submit"
                  disabled={subState === 'submitting'}
                  className="px-5 py-2.5 bg-[#D4AF37] text-[#071426] font-bold text-sm rounded-lg hover:bg-[#E5C158] transition-colors disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {subState === 'submitting'
                    ? lang === 'ar'
                      ? 'جارٍ الاشتراك...'
                      : 'Saving...'
                    : lang === 'ar'
                      ? 'اشتراك'
                      : 'Subscribe'}
                </button>
              </form>
              {subMsg && (
                <p
                  className={`text-xs flex items-center gap-1.5 ${
                    subState === 'done' ? 'text-[#D4AF37]' : 'text-rose-300'
                  }`}
                >
                  {subState === 'done' && <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />}
                  <span>{subMsg}</span>
                </p>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Lightbox Modal */}
      {lightboxItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={pick(lightboxItem.titleEn, lightboxItem.titleAr)}
          className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4"
        >
          <div className="max-w-4xl w-full bg-[#071426] border border-[#D4AF37]/30 rounded-xl overflow-hidden text-white">
            <div className="flex items-center justify-between px-5 py-3 border-b border-white/10">
              <div>
                <p className="text-sm font-bold">{pick(lightboxItem.titleEn, lightboxItem.titleAr)}</p>
                <p className="text-xs text-[#D4AF37]">{lightboxItem.category}</p>
              </div>
              <button
                type="button"
                onClick={() => setLightboxItem(null)}
                aria-label={lang === 'ar' ? 'إغلاق العرض' : 'Close media viewer'}
                className="p-2 rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="aspect-video bg-black">
              {lightboxItem.mediaType === 'video' ? (
                <video src={lightboxItem.url} controls className="w-full h-full" />
              ) : (
                <SafeImage
                  src={lightboxItem.url}
                  alt={pick(lightboxItem.titleEn, lightboxItem.titleAr)}
                  className="w-full h-full object-contain"
                />
              )}
            </div>
            <div className="px-5 py-3 text-xs text-slate-300">
              {pick(lightboxItem.captionEn, lightboxItem.captionAr)}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
