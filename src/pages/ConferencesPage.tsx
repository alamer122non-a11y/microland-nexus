import { useMemo, useState } from 'react';
import { Award, BookOpen, Calendar, MapPin, Mic2, Newspaper, Search, Users } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { filterEvents, stripConferenceLinks, translateEventStatus, translateEventType } from '../utils/nexusLogic';
import { SafeImage } from '../components/SafeImage';
import { TrackGroupEntitiesSection } from '../components/TrackGroupEntitiesSection';

type ConferenceTab = 'all' | 'past' | 'upcoming' | 'exhibitions' | 'workshops' | 'seminars';

export function ConferencesPage({ navigate }: { navigate: (to: string) => void }) {
  const { lang, pick, events, pressCoverage } = useApp();
  const [query, setQuery] = useState('');
  const [activeTab, setActiveTab] = useState<ConferenceTab>('all');

  const trackEvents = useMemo(
    () => filterEvents(events, { section: 'micro_land_conferences' }),
    [events],
  );

  const items = useMemo(() => {
    let base = trackEvents;
    if (activeTab === 'past') {
      base = trackEvents.filter((e) => e.status === 'Completed' || e.status === 'Cancelled');
    } else if (activeTab === 'upcoming') {
      base = trackEvents.filter((e) => e.status === 'Upcoming' || e.status === 'Ongoing');
    } else if (activeTab === 'exhibitions') {
      base = trackEvents.filter((e) => e.categorySlug === 'exhibitions');
    } else if (activeTab === 'workshops') {
      base = trackEvents.filter((e) => e.categorySlug === 'workshops');
    } else if (activeTab === 'seminars') {
      base = trackEvents.filter((e) => e.categorySlug === 'seminars');
    }
    const q = query.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (ev) =>
        ev.titleEn.toLowerCase().includes(q) ||
        ev.titleAr.toLowerCase().includes(q) ||
        ev.descriptionEn.toLowerCase().includes(q) ||
        ev.descriptionAr.toLowerCase().includes(q),
    );
  }, [trackEvents, activeTab, query]);

  const allSpeakers = useMemo(
    () => trackEvents.flatMap((ev) => (ev.speakers || []).map((sp) => ({ ...sp, eventTitle: pick(ev.titleEn, ev.titleAr), eventSlug: ev.slug }))),
    [trackEvents, pick],
  );
  const allSponsors = useMemo(
    () => trackEvents.flatMap((ev) => (ev.sponsors || []).map((sr) => ({ ...sr, eventTitle: pick(ev.titleEn, ev.titleAr) }))),
    [trackEvents, pick],
  );
  const allPapers = useMemo(
    () => trackEvents.flatMap((ev) => (ev.papers || []).map((pp) => ({ ...pp, eventSlug: ev.slug }))),
    [trackEvents],
  );
  const confPress = useMemo(
    () => pressCoverage.filter((p) => !p.deletedAt && (!p.section || p.section === 'micro_land_conferences')),
    [pressCoverage],
  );

  const tabs: Array<{ id: ConferenceTab; en: string; ar: string }> = [
    { id: 'all', en: 'All Track 3', ar: 'كافة الأنشطة' },
    { id: 'past', en: 'Past Conferences', ar: 'المؤتمرات السابقة' },
    { id: 'upcoming', en: 'Upcoming', ar: 'المؤتمرات والفعاليات القادمة' },
    { id: 'exhibitions', en: 'Exhibitions', ar: 'المعارض' },
    { id: 'workshops', en: 'Workshops', ar: 'الورش' },
    { id: 'seminars', en: 'Seminars', ar: 'الندوات' },
  ];

  return (
    <div className="bg-white text-[#071426] min-h-[75vh]">
      <section className="bg-gradient-to-br from-[#071426] via-[#0B1D36] to-[#102C50] text-white py-16 border-b border-[#D4AF37]/25">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-4">
          <div className="inline-flex items-center gap-2 text-xs font-bold tracking-[0.18em] uppercase text-[#D4AF37]">
            <Mic2 className="w-4 h-4" />
            <span>{lang === 'ar' ? 'المسار المؤسسي الثالث | 03' : 'Institutional Track 03'}</span>
          </div>
          <h1 className="text-3xl sm:text-5xl font-bold tracking-tight">
            {lang === 'ar' ? 'مؤتمرات وفعاليات مايكرولاند' : 'MICRO LAND CONFERENCES'}
          </h1>
          <p className="text-sm sm:text-base text-slate-300 max-w-3xl leading-relaxed">
            {lang === 'ar'
              ? 'البوابة الرسمية للمؤتمرات السابقة والقادمة، الفعاليات، المعارض، الورش، الندوات، المتحدثين، الأوراق العلمية، الشركاء والرعاة، التسجيل الإلكتروني، والتغطيات الإعلامية.'
              : 'Dedicated hub for past and upcoming conferences, events, exhibitions, workshops, seminars, speakers, scientific papers, sponsors, attendee registration, and press coverage.'}
          </p>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-200 pb-6">
          <div className="flex flex-wrap items-center gap-1.5 bg-[#F8FAFC] p-1.5 rounded-xl border border-slate-200">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3.5 py-2 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
                  activeTab === tab.id ? 'bg-[#071426] text-[#D4AF37]' : 'text-slate-600 hover:text-[#071426]'
                }`}
              >
                {lang === 'ar' ? tab.ar : tab.en}
              </button>
            ))}
          </div>

          <div className="relative w-full lg:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3.5" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={lang === 'ar' ? 'ابحث في المؤتمرات والورش...' : 'Search conferences & events...'}
              className="w-full ps-10 pe-4 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#D4AF37]"
            />
          </div>
        </div>

        {items.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-[#F8FAFC] p-10 text-center text-sm text-slate-600">
            {lang === 'ar'
              ? 'لا توجد فعاليات مطابقة لهذا التصنيف حالياً. يمكن لمدير المؤتمرات إضافتها من لوحة التحكم.'
              : 'No records currently match this filter. Conference Managers can publish new items from the Admin Console.'}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {items.map((ev) => (
              <article
                key={ev.id}
                className="border border-slate-200 rounded-xl overflow-hidden bg-white flex flex-col justify-between hover:border-[#D4AF37] transition-colors"
              >
                <div>
                  <div className="aspect-[16/9] overflow-hidden bg-slate-100">
                    <SafeImage src={ev.coverImage} alt={pick(ev.titleEn, ev.titleAr)} className="w-full h-full object-cover object-top" />
                  </div>
                  <div className="p-6 space-y-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-[#8A6A10]">{translateEventType(ev.eventType, lang)}</span>
                      <span className="px-2 py-0.5 rounded bg-[#071426] text-[#D4AF37] font-semibold">
                        {translateEventStatus(ev.status, lang)}
                      </span>
                    </div>
                    <h2 className="text-lg font-bold text-[#071426] leading-snug">
                      {pick(ev.titleEn, ev.titleAr)}
                    </h2>
                    <p className="text-sm text-slate-600 line-clamp-3 leading-relaxed">
                      {stripConferenceLinks(pick(ev.descriptionEn, ev.descriptionAr))}
                    </p>
                    <div className="space-y-1.5 text-xs text-slate-600 pt-1">
                      <p className="flex items-center gap-2">
                        <Calendar className="w-3.5 h-3.5 text-[#8A6A10]" aria-hidden="true" />
                        <span className="font-mono-tabular">
                          {pick(ev.displayDateEn, ev.displayDateAr) || ev.eventDate}
                        </span>
                      </p>
                      <p className="flex items-center gap-2">
                        <MapPin className="w-3.5 h-3.5 text-[#8A6A10]" aria-hidden="true" />
                        <span>{pick(ev.locationEn, ev.locationAr)}</span>
                      </p>
                    </div>
                  </div>
                </div>
                <div className="px-6 pb-6 pt-3 border-t border-slate-100 flex gap-2">
                  <button
                    type="button"
                    onClick={() => navigate(`/events/${ev.slug}`)}
                    className="flex-1 py-2.5 bg-[#071426] text-white text-xs font-bold rounded-lg hover:bg-[#102C50] transition-colors cursor-pointer"
                  >
                    {ev.status === 'Upcoming' || ev.status === 'Ongoing'
                      ? lang === 'ar'
                        ? 'التفاصيل والتسجيل'
                        : 'Dossier & Register'
                      : lang === 'ar'
                        ? 'عرض ملف المؤتمر'
                        : 'Open Dossier'}
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Group Entities Operating in Track 03 */}
      <TrackGroupEntitiesSection trackId="micro_land_conferences" navigate={navigate} surface="slate" />

      {/* Speakers, Scientific Papers, Sponsors & Press Coverage Directory */}
      <section className="bg-[#F8FAFC] border-t border-slate-200 py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-12">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
              <h3 className="font-bold text-base text-[#071426] flex items-center gap-2">
                <Users className="w-5 h-5 text-[#8A6A10]" />
                <span>{lang === 'ar' ? 'المتحدثون المعتمدون' : 'Conference Speakers'}</span>
              </h3>
              {allSpeakers.length === 0 ? (
                <p className="text-xs text-slate-500">
                  {lang === 'ar' ? 'تُضاف ملفات المتحدثين عبر لوحة إدارة المؤتمرات.' : 'Speakers are published per conference dossier.'}
                </p>
              ) : (
                <ul className="space-y-3">
                  {allSpeakers.slice(0, 6).map((sp, i) => (
                    <li key={`${sp.id || i}`} className="border-b border-slate-100 pb-2 last:border-0">
                      <p className="text-sm font-bold text-[#071426]">{pick(sp.nameEn, sp.nameAr)}</p>
                      <p className="text-xs text-[#8A6A10]">{pick(sp.roleEn, sp.roleAr)}</p>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
              <h3 className="font-bold text-base text-[#071426] flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-[#8A6A10]" />
                <span>{lang === 'ar' ? 'الأوراق العلمية' : 'Scientific Papers'}</span>
              </h3>
              {allPapers.length === 0 ? (
                <p className="text-xs text-slate-500">
                  {lang === 'ar' ? 'الأوراق العلمية والملخصات تُعرض داخل ملف كل مؤتمر.' : 'Scientific papers are archived inside each conference dossier.'}
                </p>
              ) : (
                <ul className="space-y-3">
                  {allPapers.slice(0, 6).map((pp, i) => (
                    <li key={`${pp.id || i}`} className="border-b border-slate-100 pb-2 last:border-0">
                      <button
                        type="button"
                        onClick={() => navigate(`/events/${pp.eventSlug}`)}
                        className="text-start text-sm font-bold text-[#071426] hover:text-[#8A6A10] cursor-pointer"
                      >
                        {pick(pp.titleEn, pp.titleAr)}
                      </button>
                      {(pp.authorEn || pp.authorAr) && (
                        <p className="text-xs text-slate-500">{pick(pp.authorEn, pp.authorAr)}</p>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
              <h3 className="font-bold text-base text-[#071426] flex items-center gap-2">
                <Award className="w-5 h-5 text-[#8A6A10]" />
                <span>{lang === 'ar' ? 'الشركاء والرعاة' : 'Sponsors & Partners'}</span>
              </h3>
              {allSponsors.length === 0 ? (
                <p className="text-xs text-slate-500">
                  {lang === 'ar' ? 'تُدرج جهات الرعاية والشراكة ضمن بيانات كل فعالية.' : 'Event sponsors are listed inside active conference dossiers.'}
                </p>
              ) : (
                <ul className="space-y-3">
                  {allSponsors.slice(0, 6).map((sr, i) => (
                    <li key={`${sr.id || i}`} className="border-b border-slate-100 pb-2 last:border-0">
                      <p className="text-sm font-bold text-[#071426]">{pick(sr.nameEn, sr.nameAr)}</p>
                      <p className="text-xs text-[#8A6A10]">{pick(sr.tierEn, sr.tierAr)}</p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {confPress.length > 0 && (
            <div className="space-y-4">
              <h2 className="text-xl font-bold text-[#071426] flex items-center gap-2">
                <Newspaper className="w-5 h-5 text-[#8A6A10]" />
                <span>{lang === 'ar' ? 'التغطيات الإعلامية والصحفية' : 'Media & Press Coverage'}</span>
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {confPress.map((pc) => (
                  <div key={pc.id} className="bg-white rounded-xl border border-slate-200 p-5 space-y-1.5">
                    <p className="text-xs font-bold text-[#8A6A10]">
                      {pick(pc.outletEn, pc.outletAr)} · {pc.publishedDate}
                    </p>
                    <h3 className="font-bold text-[#071426]">{pick(pc.titleEn, pc.titleAr)}</h3>
                    <p className="text-xs text-slate-600 leading-relaxed">{pick(pc.summaryEn, pc.summaryAr)}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
