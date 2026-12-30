import {
  ArrowLeft,
  ArrowRight,
  Award,
  Calendar,
  Flag,
  Gamepad2,
  Image as ImageIcon,
  MapPin,
  Newspaper,
  ShieldCheck,
  Trophy,
  Users,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { TrackGroupEntitiesSection } from '../components/TrackGroupEntitiesSection';
import type { EsportsEntityType } from '../types/nexus';
import {
  filterEvents,
  filterNewsArticles,
  stripConferenceLinks,
  translateDateLabel,
  translateEsportsStatus,
} from '../utils/nexusLogic';

export function EsportsTrackPage({ navigate }: { navigate: (to: string) => void }) {
  const { lang, pick, esportsProfile, esportsEntities, events, news, media } = useApp();
  const ArrowIcon = lang === 'ar' ? ArrowLeft : ArrowRight;

  const publishedEntities = esportsEntities.filter((e) => e.isPublished && !e.deletedAt);
  const byType = (type: EsportsEntityType) => publishedEntities.filter((e) => e.entityType === type);

  const boardMembers = byType('board_member');
  const tournaments = byType('tournament');
  const competitions = byType('competition');
  const teams = byType('team');
  const participations = byType('participation');

  const esportsEvents = filterEvents(events, { section: 'sudan_esports' });
  const esportsNews = filterNewsArticles(news, { section: 'sudan_esports' });
  const esportsMedia = media.filter(
    (m) => !m.deletedAt && (m.section === 'sudan_esports' || m.eventId === 'ev-hist-esports-anime'),
  );

  const hasPresidentName = Boolean(
    esportsProfile.presidentNameEn.trim() || esportsProfile.presidentNameAr.trim(),
  );

  const renderEmptyNotice = (titleAr: string, titleEn: string) => (
    <div className="rounded-xl border border-dashed border-slate-300 bg-[#F8FAFC] p-6 text-sm text-slate-600 space-y-1">
      <p className="font-semibold text-[#071426]">{lang === 'ar' ? titleAr : titleEn}</p>
      <p className="text-xs text-slate-500">
        {lang === 'ar'
          ? 'سيتم عرض البيانات المعتمدة هنا فور إدخالها وتوثيقها من قبل إدارة أكاديمية ونادي مايكرولاند في لوحة التحكم، دون أي أسماء أو نتائج افتراضية.'
          : 'Verified records appear here once published by MicroLand Sports & Esports Academy & Club management. Zero placeholder names or results are displayed.'}
      </p>
    </div>
  );

  return (
    <div className="bg-white text-[#071426]">
      {/* Track 2 Hero */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#071426] via-[#0B1D36] to-[#102C50] text-white py-16 md:py-22 border-b border-[#D4AF37]/25">
        <div
          className="absolute inset-0 opacity-15 pointer-events-none"
          style={{
            backgroundImage: 'radial-gradient(circle at 20% 20%, rgba(212,175,55,0.45), transparent 45%)',
          }}
        />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 space-y-5">
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-[#D4AF37]">
            <Gamepad2 className="w-4 h-4" />
            <span>{lang === 'ar' ? 'المسار المؤسسي الثاني | 02' : 'Institutional Track 02'}</span>
          </div>
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight" style={{ textWrap: 'balance' }}>
            {lang === 'ar'
              ? 'أكاديمية ونادي مايكرولاند للرياضة والرياضة الإلكترونية'
              : 'MicroLand Academy & Club for Sports and Esports'}
          </h1>
          <p className="text-lg sm:text-xl text-[#F5D061] font-medium max-w-3xl">
            {pick(esportsProfile.federationNameEn, esportsProfile.federationNameAr)}
          </p>
          <p className="text-sm sm:text-base text-slate-300 max-w-3xl leading-relaxed">
            {pick(esportsProfile.overviewEn, esportsProfile.overviewAr)}
          </p>

          <div className="bg-white/5 border border-[#D4AF37]/30 rounded-xl p-4 max-w-3xl text-xs text-slate-200 flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-[#D4AF37] shrink-0 mt-0.5" />
            <span>{pick(esportsProfile.statusNoteEn, esportsProfile.statusNoteAr)}</span>
          </div>
        </div>
      </section>

      {/* Vision & Mission + Federation President */}
      <section className="py-16 bg-[#F8FAFC] border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-2">
              <h2 className="text-lg font-bold text-[#071426]">
                {lang === 'ar' ? 'رؤية الأكاديمية والنادي' : 'Academy & Club Vision'}
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                {pick(esportsProfile.visionEn, esportsProfile.visionAr)}
              </p>
            </div>
            <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-2">
              <h2 className="text-lg font-bold text-[#071426]">
                {lang === 'ar' ? 'رسالة الأكاديمية والنادي' : 'Academy & Club Mission'}
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                {pick(esportsProfile.missionEn, esportsProfile.missionAr)}
              </p>
            </div>
          </div>

          {/* Academy & Club Leadership Slot */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#8A6A10] mb-4">
              <Award className="w-4 h-4" />
              <span>{lang === 'ar' ? 'رئيس ومدير الأكاديمية والنادي' : 'Academy & Club President'}</span>
            </div>

            {hasPresidentName ? (
              <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
                {esportsProfile.presidentPhoto && (
                  <div className="md:col-span-3">
                    <img
                      src={esportsProfile.presidentPhoto}
                      alt={pick(esportsProfile.presidentNameEn, esportsProfile.presidentNameAr)}
                      className="w-full h-56 object-cover object-top rounded-xl border border-[#D4AF37]/40"
                    />
                  </div>
                )}
                <div className={esportsProfile.presidentPhoto ? 'md:col-span-9 space-y-2' : 'md:col-span-12 space-y-2'}>
                  <h3 className="text-2xl font-bold text-[#071426]">
                    {pick(esportsProfile.presidentNameEn, esportsProfile.presidentNameAr)}
                  </h3>
                  {(esportsProfile.presidentTitleEn || esportsProfile.presidentTitleAr) && (
                    <p className="text-sm font-semibold text-[#8A6A10]">
                      {pick(esportsProfile.presidentTitleEn, esportsProfile.presidentTitleAr)}
                    </p>
                  )}
                  {(esportsProfile.presidentBioEn || esportsProfile.presidentBioAr) && (
                    <p className="text-sm text-slate-600 leading-relaxed pt-1">
                      {pick(esportsProfile.presidentBioEn, esportsProfile.presidentBioAr)}
                    </p>
                  )}
                </div>
              </div>
            ) : (
              renderEmptyNotice(
                'لم يتم إدراج اسم رئيس الأكاديمية والنادي رسمياً في النظام بعد.',
                'Academy & Club President profile has not yet been published in the official CMS.',
              )
            )}
          </div>

          {/* Board of Directors */}
          <div className="space-y-4">
            <h2 className="text-2xl font-bold text-[#071426] flex items-center gap-2">
              <Users className="w-6 h-6 text-[#8A6A10]" />
              <span>{lang === 'ar' ? 'مجلس الإدارة' : 'Board of Directors'}</span>
            </h2>
            {boardMembers.length === 0 ? (
              renderEmptyNotice(
                'قائمة أعضاء مجلس الإدارة قيد التوثيق والنشر الرسمي.',
                'Board of Directors roster is pending verified CMS publication.',
              )
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {boardMembers.map((member) => (
                  <div key={member.id} className="bg-white rounded-xl border border-slate-200 p-5 space-y-2 shadow-sm">
                    {member.imageUrl && (
                      <img
                        src={member.imageUrl}
                        alt={pick(member.titleEn, member.titleAr)}
                        className="w-full h-44 object-cover object-top rounded-lg mb-2"
                      />
                    )}
                    <h3 className="font-bold text-base text-[#071426]">{pick(member.titleEn, member.titleAr)}</h3>
                    {(member.subtitleEn || member.subtitleAr) && (
                      <p className="text-xs font-semibold text-[#8A6A10]">
                        {pick(member.subtitleEn, member.subtitleAr)}
                      </p>
                    )}
                    {(member.detailsEn || member.detailsAr) && (
                      <p className="text-xs text-slate-600 leading-relaxed">{pick(member.detailsEn, member.detailsAr)}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Group Entities Operating in Track 02 */}
      <TrackGroupEntitiesSection trackId="sudan_esports" navigate={navigate} surface="white" />

      {/* MicroLand Esports & Anime Festival (Single Source of Truth from Events) */}
      <section className="py-16 bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-[#8A6A10]">
              {lang === 'ar' ? 'مهرجانات موثقة' : 'Flagship Festival Archive'}
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#071426] mt-1">
              {lang === 'ar'
                ? 'مهرجان مايكرولاند للرياضات الإلكترونية والأنمي'
                : 'MicroLand Esports & Anime Festival'}
            </h2>
          </div>

          {esportsEvents.length === 0 ? (
            renderEmptyNotice(
              'لا توجد مهرجانات أو فعاليات رياضية وإلكترونية منشورة حالياً.',
              'No Academy & Club sports or esports events published yet.',
            )
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {esportsEvents.map((ev) => (
                <article
                  key={ev.id}
                  className="rounded-2xl border border-slate-200 overflow-hidden bg-[#071426] text-white shadow-md flex flex-col justify-between"
                >
                  <div>
                    <img src={ev.coverImage} alt={pick(ev.titleEn, ev.titleAr)} className="w-full h-56 object-cover object-top" />
                    <div className="p-6 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="px-2.5 py-1 rounded bg-[#D4AF37] text-[#071426] font-bold">
                          {ev.displayDateAr && lang === 'ar' ? ev.displayDateAr : ev.displayDateEn || ev.eventDate}
                        </span>
                        <span className="text-slate-300 inline-flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-[#D4AF37]" />
                          {pick(ev.locationEn, ev.locationAr)}
                        </span>
                      </div>
                      <h3 className="text-xl font-bold">{pick(ev.titleEn, ev.titleAr)}</h3>
                      <p className="text-sm text-slate-300 leading-relaxed line-clamp-3">
                        {stripConferenceLinks(pick(ev.descriptionEn, ev.descriptionAr))}
                      </p>
                    </div>
                  </div>
                  <div className="px-6 pb-6 pt-2">
                    <button
                      type="button"
                      onClick={() => navigate(`/events/${ev.slug}`)}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#D4AF37] text-[#071426] text-xs font-bold hover:bg-[#E5C158] transition-colors cursor-pointer"
                    >
                      <span>{lang === 'ar' ? 'استعراض التغطية والتفاصيل' : 'View Event Details'}</span>
                      <ArrowIcon className="w-4 h-4" />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Tournaments, Competitions, Teams & Participations */}
      <section className="py-16 bg-[#F8FAFC] border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-12">
          {/* Tournaments & Competitions */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <div className="space-y-4">
              <h2 className="text-xl font-bold text-[#071426] flex items-center gap-2">
                <Trophy className="w-5 h-5 text-[#8A6A10]" />
                <span>{lang === 'ar' ? 'البطولات المعتمدة' : 'Official Tournaments'}</span>
              </h2>
              {tournaments.length === 0 ? (
                renderEmptyNotice('لم تُسجل بطولات رسمية منشورة بعد.', 'No official tournaments published yet.')
              ) : (
                <div className="space-y-3">
                  {tournaments.map((item) => (
                    <div key={item.id} className="bg-white rounded-xl border border-slate-200 p-5 space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-bold text-[#8A6A10]">
                          {translateDateLabel(item.period, lang) || translateEsportsStatus(item.status, lang)}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-[#071426] text-[#D4AF37] font-semibold">
                          {translateEsportsStatus(item.status, lang)}
                        </span>
                      </div>
                      <h3 className="font-bold text-[#071426]">{pick(item.titleEn, item.titleAr)}</h3>
                      <p className="text-xs text-slate-600 leading-relaxed">{pick(item.detailsEn, item.detailsAr)}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-4">
              <h2 className="text-xl font-bold text-[#071426] flex items-center gap-2">
                <Calendar className="w-5 h-5 text-[#8A6A10]" />
                <span>{lang === 'ar' ? 'المسابقات' : 'Competitions'}</span>
              </h2>
              {competitions.length === 0 ? (
                renderEmptyNotice('لا توجد مسابقات منشورة حالياً.', 'No competitions published yet.')
              ) : (
                <div className="space-y-3">
                  {competitions.map((item) => (
                    <div key={item.id} className="bg-white rounded-xl border border-slate-200 p-5 space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-bold text-[#8A6A10]">
                          {translateDateLabel(item.period, lang) || translateEsportsStatus(item.status, lang)}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-[#071426] text-[#D4AF37] font-semibold">
                          {translateEsportsStatus(item.status, lang)}
                        </span>
                      </div>
                      <h3 className="font-bold text-[#071426]">{pick(item.titleEn, item.titleAr)}</h3>
                      <p className="text-xs text-slate-600 leading-relaxed">{pick(item.detailsEn, item.detailsAr)}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Teams & Participations */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <div className="space-y-4">
              <h2 className="text-xl font-bold text-[#071426] flex items-center gap-2">
                <Users className="w-5 h-5 text-[#8A6A10]" />
                <span>{lang === 'ar' ? 'الفرق والمشاركون' : 'Teams & Participants'}</span>
              </h2>
              {teams.length === 0 ? (
                renderEmptyNotice('سجل الفرق والمشاركين قيد الاعتماد.', 'Teams & participants registry pending verification.')
              ) : (
                <div className="space-y-3">
                  {teams.map((item) => (
                    <div key={item.id} className="bg-white rounded-xl border border-slate-200 p-5 space-y-1">
                      <h3 className="font-bold text-[#071426]">{pick(item.titleEn, item.titleAr)}</h3>
                      {(item.subtitleEn || item.subtitleAr) && (
                        <p className="text-xs font-semibold text-[#8A6A10]">{pick(item.subtitleEn, item.subtitleAr)}</p>
                      )}
                      <p className="text-xs text-slate-600">{pick(item.detailsEn, item.detailsAr)}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-4">
              <h2 className="text-xl font-bold text-[#071426] flex items-center gap-2">
                <Flag className="w-5 h-5 text-[#8A6A10]" />
                <span>{lang === 'ar' ? 'المشاركات والتمثيل' : 'Official Participations'}</span>
              </h2>
              {participations.length === 0 ? (
                renderEmptyNotice('لم تُدرج مشاركات خارجية أو إقليمية بعد.', 'No official participations published yet.')
              ) : (
                <div className="space-y-3">
                  {participations.map((item) => (
                    <div key={item.id} className="bg-white rounded-xl border border-slate-200 p-5 space-y-1">
                      <div className="text-xs font-bold text-[#8A6A10]">{translateDateLabel(item.period, lang)}</div>
                      <h3 className="font-bold text-[#071426]">{pick(item.titleEn, item.titleAr)}</h3>
                      <p className="text-xs text-slate-600">{pick(item.detailsEn, item.detailsAr)}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Academy & Club News & Media Gallery */}
      <section className="py-16 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-12">
          <div className="space-y-4">
            <h2 className="text-2xl font-bold text-[#071426] flex items-center gap-2">
              <Newspaper className="w-6 h-6 text-[#8A6A10]" />
              <span>
                {lang === 'ar'
                  ? 'أخبار أكاديمية ونادي مايكرولاند للرياضة والرياضة الإلكترونية'
                  : 'Academy & Club News'}
              </span>
            </h2>
            {esportsNews.length === 0 ? (
              renderEmptyNotice(
                'لا توجد أخبار منشورة حالياً ضمن مسار أكاديمية ونادي مايكرولاند.',
                'No news articles published under MicroLand Sports & Esports Club yet.',
              )
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {esportsNews.map((article) => (
                  <article key={article.id} className="rounded-xl border border-slate-200 overflow-hidden bg-[#F8FAFC]">
                    <img
                      src={article.coverImage}
                      alt={pick(article.titleEn, article.titleAr)}
                      className="w-full h-44 object-cover object-top"
                    />
                    <div className="p-5 space-y-2">
                      <h3 className="font-bold text-[#071426]">{pick(article.titleEn, article.titleAr)}</h3>
                      <p className="text-xs text-slate-600 line-clamp-2">{pick(article.subtitleEn, article.subtitleAr)}</p>
                      <button
                        type="button"
                        onClick={() => navigate(`/news/${article.slug}`)}
                        className="text-xs font-bold text-[#8A6A10] hover:text-[#071426] inline-flex items-center gap-1 pt-1 cursor-pointer"
                      >
                        <span>{lang === 'ar' ? 'قراءة الخبر' : 'Read Briefing'}</span>
                        <ArrowIcon className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-bold text-[#071426] flex items-center gap-2">
                <ImageIcon className="w-6 h-6 text-[#8A6A10]" />
                <span>{lang === 'ar' ? 'معرض وسائط الرياضات الإلكترونية' : 'Esports Media Gallery'}</span>
              </h2>
              <button
                type="button"
                onClick={() => navigate('/media')}
                className="text-xs font-bold text-[#071426] hover:text-[#8A6A10] cursor-pointer"
              >
                {lang === 'ar' ? 'معرض المنصة الكامل' : 'Full Gallery'}
              </button>
            </div>
            {esportsMedia.length === 0 ? (
              renderEmptyNotice('لا توجد وسائط مخصصة لهذا المسار حالياً.', 'No esports media assets uploaded yet.')
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {esportsMedia.map((item) => (
                  <div key={item.id} className="rounded-xl border border-slate-200 overflow-hidden bg-white shadow-sm">
                    {item.mediaType === 'image' && (
                      <img src={item.url} alt={pick(item.titleEn, item.titleAr)} className="w-full h-48 object-cover object-top" />
                    )}
                    <div className="p-4">
                      <h3 className="font-bold text-sm text-[#071426]">{pick(item.titleEn, item.titleAr)}</h3>
                      <p className="text-xs text-slate-500 mt-1">{pick(item.captionEn, item.captionAr)}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
