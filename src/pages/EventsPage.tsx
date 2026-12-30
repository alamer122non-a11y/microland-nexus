import { useMemo, useState } from 'react';
import { ArrowRight, Calendar, MapPin, Search, Users } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import {
  filterEvents,
  filterNewsArticles,
  stripConferenceLinks,
  translateDateLabel,
  translateEventStatus,
  translateEventType,
  translateNewsContentType,
} from '../utils/nexusLogic';
import { SafeImage } from '../components/SafeImage';

const VIEW_TABS = [
  { key: 'All', en: 'All Events', ar: 'جميع الفعاليات' },
  { key: 'Upcoming', en: 'Upcoming Events', ar: 'الفعاليات القادمة' },
  { key: 'Archive', en: 'Past Archive', ar: 'أرشيف الفعاليات السابقة' },
  { key: 'Conferences', en: 'Conferences', ar: 'المؤتمرات' },
];

export function EventsPage({ navigate }: { navigate: (to: string) => void }) {
  const { lang, pick, events, news, categories } = useApp();
  const [query, setQuery] = useState('');
  const [viewTab, setViewTab] = useState('All');
  const [categorySlug, setCategorySlug] = useState('All');

  const filteredEvents = useMemo(
    () =>
      filterEvents(events, {
        query,
        categorySlug: categorySlug === 'All' ? undefined : categorySlug,
        upcomingOnly: viewTab === 'Upcoming',
        archiveOnly: viewTab === 'Archive',
        conferencesOnly: viewTab === 'Conferences',
      }),
    [events, query, categorySlug, viewTab],
  );

  const matchingNews = useMemo(() => {
    if (!query.trim()) return [];
    return filterNewsArticles(news, { query });
  }, [news, query]);

  return (
    <div className="bg-white text-[#071426] min-h-[75vh]">
      <section className="bg-[#071426] text-white py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-3">
          <p className="text-xs font-semibold text-[#D4AF37]">
            {lang === 'ar' ? 'فعاليات ومؤتمرات مايكرولاند' : 'MICRO LAND EVENTS & CONFERENCES'}
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold">
            {lang === 'ar' ? 'الفعاليات والمؤتمرات والأرشيف' : 'Events, Conferences & Past Archive'}
          </h1>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-200 pb-6">
          <div className="flex flex-wrap items-center gap-1.5 bg-[#F2F5F9] p-1.5 rounded-lg">
            {VIEW_TABS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setViewTab(tab.key)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  viewTab === tab.key
                    ? 'bg-[#071426] text-white'
                    : 'text-slate-600 hover:text-[#071426]'
                }`}
              >
                {lang === 'ar' ? tab.ar : tab.en}
              </button>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row gap-3 w-full lg:w-auto">
            <select
              aria-label={lang === 'ar' ? 'تصفية حسب التصنيف' : 'Filter by category'}
              value={categorySlug}
              onChange={(e) => setCategorySlug(e.target.value)}
              className="px-3 py-2 text-xs font-semibold border border-slate-200 rounded-lg bg-white"
            >
              <option value="All">{lang === 'ar' ? 'كل التصنيفات (9)' : 'All Categories (9)'}</option>
              {categories.map((cat) => (
                <option key={cat.slug} value={cat.slug}>
                  {lang === 'ar' ? cat.nameAr : cat.nameEn}
                </option>
              ))}
            </select>

            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3.5" aria-hidden="true" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={lang === 'ar' ? 'ابحث في الفعاليات والأخبار...' : 'Search events & news...'}
                aria-label={lang === 'ar' ? 'بحث في الفعاليات والأخبار' : 'Search events and news'}
                className="w-full ps-10 pe-4 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#102C50]"
              />
            </div>
          </div>
        </div>

        {filteredEvents.length === 0 ? (
          <div className="p-12 text-center bg-[#F2F5F9] rounded-xl border border-slate-200">
            <p className="text-base font-semibold">
              {lang === 'ar' ? 'لا توجد فعاليات مطابقة للتصفية الحالية' : 'No matching events found for the selected filter'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {filteredEvents.map((ev) => (
              <div
                key={ev.id}
                className="border border-slate-200 rounded-xl overflow-hidden bg-white flex flex-col justify-between"
              >
                <div>
                  <div className="aspect-[16/9] overflow-hidden bg-slate-100">
                    <SafeImage src={ev.coverImage} alt={pick(ev.titleEn, ev.titleAr)} />
                  </div>
                  <div className="p-6 space-y-3">
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span>{translateEventType(ev.eventType, lang)}</span>
                      <span aria-hidden="true">·</span>
                      <span>{translateEventStatus(ev.status, lang)}</span>
                    </div>
                    <h2 className="text-lg font-bold text-[#071426]">{pick(ev.titleEn, ev.titleAr)}</h2>
                    <p className="text-sm text-slate-600 line-clamp-2">
                      {stripConferenceLinks(pick(ev.descriptionEn, ev.descriptionAr))}
                    </p>
                    <div className="space-y-1.5 text-xs text-slate-600 pt-1">
                      <p className="flex items-center gap-2">
                        <Calendar className="w-3.5 h-3.5 text-[#102C50]" aria-hidden="true" />
                        <span className="font-mono-tabular">
                          {pick(ev.displayDateEn, ev.displayDateAr) || ev.eventDate}
                        </span>
                      </p>
                      <p className="flex items-center gap-2">
                        <MapPin className="w-3.5 h-3.5 text-[#102C50]" aria-hidden="true" />
                        <span>{pick(ev.locationEn, ev.locationAr)}</span>
                      </p>
                      <p className="flex items-center gap-2">
                        <Users className="w-3.5 h-3.5 text-[#102C50]" aria-hidden="true" />
                        <span className="font-mono-tabular">
                          {ev.capacity} {lang === 'ar' ? 'مقعد' : 'seats'}
                        </span>
                      </p>
                    </div>
                  </div>
                </div>
                <div className="px-6 pb-6 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => navigate(`/events/${ev.slug}`)}
                    className="w-full py-2.5 bg-[#071426] text-white text-xs font-semibold rounded-lg hover:bg-[#102C50] transition-colors cursor-pointer"
                  >
                    {ev.status === 'Upcoming' || ev.status === 'Ongoing'
                      ? lang === 'ar'
                        ? 'عرض التفاصيل والتسجيل'
                        : 'View Details & Register'
                      : lang === 'ar'
                        ? 'عرض ملف الفعالية'
                        : 'View Event Dossier'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Dual Search News Results when query active */}
        {matchingNews.length > 0 && (
          <div className="pt-6 border-t border-slate-200 space-y-4">
            <h2 className="text-lg font-bold text-[#071426]">
              {lang === 'ar' ? 'نتائج الأخبار المطابقة للبحث' : 'Matching Newsroom Articles'} ({matchingNews.length})
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {matchingNews.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigate(`/news/${item.slug}`)}
                  className="text-start p-4 rounded-xl border border-slate-200 bg-[#F2F5F9] hover:border-[#102C50] flex items-center justify-between gap-4 cursor-pointer"
                >
                  <div>
                    <p className="text-xs text-slate-500">
                      {translateNewsContentType(item.contentType, lang)} · {translateDateLabel(item.publishedAt, lang)}
                    </p>
                    <p className="text-sm font-bold text-[#071426] mt-0.5">{pick(item.titleEn, item.titleAr)}</p>
                  </div>
                  <ArrowRight className={`w-4 h-4 text-[#102C50] shrink-0 ${lang === 'ar' ? 'rotate-180' : ''}`} />
                </button>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
