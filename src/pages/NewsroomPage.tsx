import { useMemo, useState } from 'react';
import { ArrowRight, Play, Search } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import {
  PORTAL_SECTIONS,
  filterNewsArticles,
  translateAuthorName,
  translateDateLabel,
} from '../utils/nexusLogic';
import { SafeImage } from '../components/SafeImage';
import type { PortalSection } from '../types/nexus';

const CONTENT_TYPES = [
  { key: 'All', en: 'All', ar: 'الكل' },
  { key: 'Group News', en: 'Group News', ar: 'أخبار المجموعة' },
  { key: 'Official Announcement', en: 'Official Announcement', ar: 'إعلانات رسمية' },
  { key: 'Tech News', en: 'Tech News', ar: 'أخبار تقنية' },
  { key: 'Achievement', en: 'Achievement', ar: 'إنجازات' },
  { key: 'Partnership', en: 'Partnership', ar: 'شراكات' },
  { key: 'Report', en: 'Report', ar: 'تقارير' },
];

export function NewsroomPage({ navigate }: { navigate: (to: string) => void }) {
  const { lang, pick, news } = useApp();
  const [query, setQuery] = useState('');
  const [contentType, setContentType] = useState('All');
  const [section, setSection] = useState<PortalSection | 'All'>('All');

  const filtered = useMemo(
    () => filterNewsArticles(news, { query, contentType, section }),
    [news, query, contentType, section],
  );

  const trackLabel = (sec: PortalSection | undefined) => {
    const found = PORTAL_SECTIONS.find((s) => s.id === (sec || 'micro_land_group'));
    if (!found) return lang === 'ar' ? 'مجموعة مايكرولاند' : 'MICRO LAND GROUP';
    return lang === 'ar' ? found.nameAr : found.nameEn;
  };

  return (
    <div className="bg-white text-[#071426] min-h-[75vh]">
      <section className="bg-gradient-to-br from-[#071426] via-[#0B1D36] to-[#102C50] text-white py-14 border-b border-[#D4AF37]/25">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-3">
          <p className="text-xs font-bold uppercase tracking-widest text-[#D4AF37]">
            {lang === 'ar' ? 'المركز الإعلامي الموحد' : 'Official Newsroom'}
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold">
            {lang === 'ar' ? 'الأخبار والإعلانات والتقارير' : 'News, Bulletins & Technical Reports'}
          </h1>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-6">
        {/* Track Filter Bar */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSection('All')}
            className={`px-3.5 py-2 text-xs font-bold rounded-lg border transition-colors cursor-pointer ${
              section === 'All'
                ? 'bg-[#071426] text-[#D4AF37] border-[#071426]'
                : 'bg-white text-slate-700 border-slate-200 hover:border-[#D4AF37]'
            }`}
          >
            {lang === 'ar' ? 'جميع المسارات' : 'All Tracks'}
          </button>
          {PORTAL_SECTIONS.map((tr) => (
            <button
              key={tr.id}
              type="button"
              onClick={() => setSection(tr.id)}
              className={`px-3.5 py-2 text-xs font-bold rounded-lg border transition-colors cursor-pointer ${
                section === tr.id
                  ? 'bg-[#071426] text-[#D4AF37] border-[#071426]'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-[#D4AF37]'
              }`}
            >
              {lang === 'ar' ? tr.nameAr : tr.nameEn}
            </button>
          ))}
        </div>

        {/* Search & Content Type Filter Toolbar */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-200 pb-6">
          <div className="flex flex-wrap items-center gap-1.5 bg-[#F8FAFC] p-1.5 rounded-lg border border-slate-200">
            {CONTENT_TYPES.map((ct) => (
              <button
                key={ct.key}
                type="button"
                onClick={() => setContentType(ct.key)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  contentType === ct.key
                    ? 'bg-[#071426] text-[#D4AF37]'
                    : 'text-slate-600 hover:text-[#071426]'
                }`}
              >
                {lang === 'ar' ? ct.ar : ct.en}
              </button>
            ))}
          </div>

          <div className="relative w-full lg:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3.5" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={lang === 'ar' ? 'ابحث في الأخبار والتقارير...' : 'Search newsroom...'}
              aria-label={lang === 'ar' ? 'بحث في الأخبار' : 'Search newsroom'}
              className="w-full ps-10 pe-4 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#D4AF37]"
            />
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="p-12 text-center bg-[#F8FAFC] rounded-xl border border-slate-200 space-y-3">
            <p className="text-base font-semibold text-[#071426]">
              {lang === 'ar' ? 'لا توجد مواد إعلامية مطابقة لبحثك' : 'No matching articles found'}
            </p>
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setContentType('All');
                setSection('All');
              }}
              className="px-4 py-2 text-xs font-bold bg-[#071426] text-[#D4AF37] rounded-lg cursor-pointer"
            >
              {lang === 'ar' ? 'إعادة ضبط البحث' : 'Reset Filters'}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {filtered.map((item) => (
              <article
                key={item.id}
                className="border border-slate-200 rounded-xl overflow-hidden bg-white flex flex-col justify-between hover:border-[#D4AF37] transition-colors"
              >
                <div>
                  <div className="relative aspect-[4/3] overflow-hidden bg-slate-100">
                    <SafeImage
                      src={item.coverImage}
                      alt={pick(item.titleEn, item.titleAr)}
                      className="w-full h-full object-cover"
                    />
                    {item.videoUrl && (
                      <span className="absolute top-3 start-3 inline-flex items-center gap-1 rounded-full bg-[#071426]/85 text-white text-[10px] font-bold px-2.5 py-1">
                        <Play className="w-3 h-3 text-[#D4AF37]" aria-hidden="true" />
                        {lang === 'ar' ? 'فيديو' : 'Video'}
                      </span>
                    )}
                  </div>
                  <div className="p-6 space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-bold text-[#8A6A10]">{trackLabel(item.section)}</span>
                      <span className="font-mono-tabular text-slate-500">
                        {translateDateLabel(item.publishedAt, lang)}
                      </span>
                    </div>
                    <h2 className="text-lg font-bold text-[#071426] leading-snug">
                      <a
                        href={`/news/${item.slug}`}
                        onClick={(e) => {
                          e.preventDefault();
                          navigate(`/news/${item.slug}`);
                        }}
                        className="hover:text-[#8A6A10]"
                      >
                        {pick(item.titleEn, item.titleAr)}
                      </a>
                    </h2>
                    <p className="text-sm text-slate-600 line-clamp-2">
                      {pick(item.subtitleEn, item.subtitleAr)}
                    </p>
                  </div>
                </div>
                <div className="px-6 pb-6 pt-2 flex items-center justify-between text-xs text-slate-500">
                  <span>{translateAuthorName(item.authorName, lang)}</span>
                  <button
                    type="button"
                    onClick={() => navigate(`/news/${item.slug}`)}
                    className="inline-flex items-center gap-1 font-bold text-[#071426] hover:text-[#8A6A10] cursor-pointer"
                  >
                    <span>{lang === 'ar' ? 'قراءة' : 'Read'}</span>
                    <ArrowRight className={`w-3.5 h-3.5 ${lang === 'ar' ? 'rotate-180' : ''}`} aria-hidden="true" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
