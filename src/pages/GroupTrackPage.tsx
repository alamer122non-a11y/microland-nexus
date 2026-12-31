import {
  ArrowLeft,
  ArrowRight,
  Award,
  Briefcase,
  Building2,
  CheckCircle2,
  Compass,
  Cpu,
  GraduationCap,
  Handshake,
  Newspaper,
  Users,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import {
  filterNewsArticles,
  sanitizeExternalUrl,
  translateDateLabel,
  translateProjectStatus,
} from '../utils/nexusLogic';
import { GroupEntitiesShowcase } from '../components/GroupEntitiesShowcase';
import { TrainingCenterDepartments } from '../components/TrainingCenterDepartments';

export function GroupTrackPage({ navigate }: { navigate: (to: string) => void }) {
  const {
    lang,
    pick,
    settings,
    leadershipProfile,
    achievements,
    teamMembers,
    projects,
    domains,
    partners,
    news,
  } = useApp();

  const ArrowIcon = lang === 'ar' ? ArrowLeft : ArrowRight;
  const groupNews = filterNewsArticles(news, { section: 'micro_land_group' }).slice(0, 6);
  const publishedAchievements = achievements.filter((a) => !a.deletedAt && a.status === 'Published');
  const activeTeam = teamMembers.filter((m) => !m.deletedAt && m.isActive).slice(0, 8);
  const activeDomains = domains.filter((d) => d.isActive);
  const groupProjects = projects.filter((p) => !p.section || p.section === 'micro_land_group');
  const activePartners = partners.filter((p) => p.isActive);

  return (
    <div className="bg-white text-[#071426]">
      {/* Track 1 Hero */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#071426] via-[#0B1D36] to-[#102C50] text-white py-16 md:py-22 border-b border-[#D4AF37]/25">
        <div
          className="absolute inset-0 opacity-15 pointer-events-none"
          style={{
            backgroundImage: 'radial-gradient(circle at 80% 20%, rgba(212,175,55,0.42), transparent 45%)',
          }}
        />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-[#D4AF37]">
            <span>{lang === 'ar' ? 'المسار المؤسسي الأول | 01' : 'Institutional Track 01'}</span>
          </div>
          <h1 className="text-3xl sm:text-5xl font-bold tracking-tight max-w-4xl">
            {lang === 'ar' ? 'مجموعة مايكرولاند' : 'MICRO LAND GROUP'}
          </h1>
          <p className="text-lg sm:text-xl text-[#F5D061] font-medium max-w-3xl">
            {lang === 'ar'
              ? 'المؤسسة الأم — القيادة والإدارة، مركز مايكرولاند للتدريب (تأسس 2018)، المبادرات، الشراكات، والإنجازات الموثقة'
              : 'Parent Institution — Leadership, MicroLand Training Center (Est. 2018), Initiatives, Partnerships & Documented Impact'}
          </p>
          <p className="text-sm sm:text-base text-slate-300 max-w-3xl leading-relaxed">
            {pick(settings.aboutEn, settings.aboutAr)}
          </p>

          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              onClick={() => navigate('/leadership')}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-[#D4AF37] text-[#071426] text-sm font-bold hover:bg-[#E5C158] transition-colors cursor-pointer"
            >
              <span>{lang === 'ar' ? 'ملف المهندس نزار حسن حسين أحمد' : 'Eng. Nizar Hassan Profile'}</span>
              <ArrowIcon className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => navigate('/achievements')}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-lg border border-[#D4AF37]/45 text-white text-sm font-semibold hover:bg-white/5 transition-colors cursor-pointer"
            >
              <Award className="w-4 h-4 text-[#D4AF37]" />
              <span>{lang === 'ar' ? 'سجل الإنجازات (>15,000 متدرب)' : 'Achievements (>15,000 Trainees)'}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Founding History, Vision & Mission */}
      <section className="py-16 bg-[#F8FAFC] border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-3">
            <div className="w-10 h-10 rounded-lg bg-[#071426] text-[#D4AF37] flex items-center justify-center">
              <Building2 className="w-5 h-5" />
            </div>
            <h2 className="text-lg font-bold text-[#071426]">
              {lang === 'ar' ? 'تاريخ التأسيس (2018)' : 'Founding Milestone (2018)'}
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              {pick(leadershipProfile.historicalNoteEn, leadershipProfile.historicalNoteAr)}
            </p>
            <p className="text-xs font-bold text-[#8A6A10] pt-1">
              {pick(leadershipProfile.headlineStatEn, leadershipProfile.headlineStatAr)}
            </p>
          </div>

          <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-3">
            <div className="w-10 h-10 rounded-lg bg-[#071426] text-[#D4AF37] flex items-center justify-center">
              <Compass className="w-5 h-5" />
            </div>
            <h2 className="text-lg font-bold text-[#071426]">
              {lang === 'ar' ? 'الرؤية المؤسسية' : 'Institutional Vision'}
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              {pick(settings.visionEn, settings.visionAr)}
            </p>
          </div>

          <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-3">
            <div className="w-10 h-10 rounded-lg bg-[#071426] text-[#D4AF37] flex items-center justify-center">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <h2 className="text-lg font-bold text-[#071426]">
              {lang === 'ar' ? 'الرسالة والأهداف' : 'Mission & Strategic Mandate'}
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              {pick(settings.missionEn, settings.missionAr)}
            </p>
          </div>
        </div>
      </section>

      {/* MicroLand Group Constituent Entities */}
      <GroupEntitiesShowcase navigate={navigate} surface="white" />

      {/* MicroLand Training Center Specialized Departments */}
      <TrainingCenterDepartments navigate={navigate} />

      {/* Executive Leadership & Eng. Nizar Hassan Hussein Ahmed */}
      <section className="py-16 bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center bg-[#071426] text-white rounded-2xl p-6 sm:p-10 border border-[#D4AF37]/30">
            <div className="lg:col-span-4">
              {leadershipProfile.photoUrl ? (
                <img
                  src={leadershipProfile.photoUrl}
                  alt={pick(leadershipProfile.fullNameEn, leadershipProfile.fullNameAr)}
                  className="w-full h-72 object-cover object-top rounded-xl border border-[#D4AF37]/40"
                />
              ) : (
                <div className="w-full h-72 rounded-xl bg-[#102C50] border border-[#D4AF37]/30 flex flex-col items-center justify-center text-[#D4AF37] p-6 text-center">
                  <Users className="w-12 h-12 mb-3" />
                  <p className="font-bold text-white">{pick(leadershipProfile.fullNameEn, leadershipProfile.fullNameAr)}</p>
                </div>
              )}
            </div>
            <div className="lg:col-span-8 space-y-4">
              <p className="text-xs font-bold uppercase tracking-widest text-[#D4AF37]">
                {lang === 'ar' ? 'القيادة المؤسسية العليا' : 'Executive Leadership'}
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold">
                {pick(leadershipProfile.fullNameEn, leadershipProfile.fullNameAr)}
              </h2>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs sm:text-sm text-slate-200">
                {(lang === 'ar' ? leadershipProfile.titlesAr : leadershipProfile.titlesEn).map((title) => (
                  <li key={title} className="flex items-start gap-2">
                    <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-[#D4AF37] shrink-0" />
                    <span>{title}</span>
                  </li>
                ))}
              </ul>
              <p className="text-sm text-slate-300 leading-relaxed line-clamp-4">
                {pick(leadershipProfile.overviewEn, leadershipProfile.overviewAr)}
              </p>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => navigate('/leadership')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#D4AF37] text-[#071426] text-xs font-bold hover:bg-[#E5C158] transition-colors cursor-pointer"
                >
                  <span>{lang === 'ar' ? 'عرض السيرة المهنية التفاعلية الكاملة' : 'View Full Interactive Biography'}</span>
                  <ArrowIcon className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {activeTeam.length > 0 && (
            <div className="space-y-5">
              <h3 className="text-xl font-bold text-[#071426]">
                {lang === 'ar' ? 'الإدارة والهيكل القيادي' : 'Management & Governance Team'}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                {activeTeam.map((member) => (
                  <div key={member.id} className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-5 space-y-2">
                    <p className="text-xs font-bold text-[#8A6A10] uppercase">
                      {pick(member.departmentEn, member.departmentAr)}
                    </p>
                    <h4 className="text-base font-bold text-[#071426]">{pick(member.nameEn, member.nameAr)}</h4>
                    <p className="text-xs font-medium text-slate-600">{pick(member.roleEn, member.roleAr)}</p>
                    {(member.bioEn || member.bioAr) && (
                      <p className="text-xs text-slate-500 leading-relaxed pt-1">
                        {pick(member.bioEn, member.bioAr)}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Documented Achievements */}
      <section className="py-16 bg-[#F8FAFC] border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-[#8A6A10]">
                {lang === 'ar' ? 'سجل الأثر الموثق' : 'Verified Track Record'}
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#071426] mt-1">
                {lang === 'ar' ? 'الإنجازات والريادة المجتمعية' : 'Documented Achievements'}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => navigate('/achievements')}
              className="text-sm font-bold text-[#071426] hover:text-[#8A6A10] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span>{lang === 'ar' ? 'استعراض كافة الإنجازات' : 'All Achievements'}</span>
              <ArrowIcon className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {publishedAchievements.slice(0, 6).map((ach) => (
              <div key={ach.id} className="bg-white rounded-xl border border-slate-200 p-6 space-y-3 shadow-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold px-2.5 py-1 rounded bg-[#071426] text-[#D4AF37]">
                    {ach.yearLabel}
                  </span>
                  {ach.metricValue && (
                    <span className="text-xs font-bold text-[#8A6A10] font-mono-tabular">
                      {translateDateLabel(ach.metricValue, lang)}
                    </span>
                  )}
                </div>
                <h3 className="text-base font-bold text-[#071426]">{pick(ach.titleEn, ach.titleAr)}</h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  {pick(ach.descriptionEn, ach.descriptionAr)}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Training Programs, Initiatives & Work Domains */}
      <section className="py-16 bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-12">
          <div className="space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-[#8A6A10]">
                  {lang === 'ar' ? 'البرامج التدريبية والمشروعات' : 'Training & Strategic Initiatives'}
                </p>
                <h2 className="text-2xl sm:text-3xl font-bold text-[#071426] mt-1">
                  {lang === 'ar' ? 'المبادرات والبرامج ومجالات العمل' : 'Programs, Initiatives & Domains'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => navigate('/projects')}
                className="text-sm font-bold text-[#071426] hover:text-[#8A6A10] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <span>{lang === 'ar' ? 'دليل المشروعات الكامل' : 'Full Projects Catalog'}</span>
                <ArrowIcon className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {groupProjects.map((proj) => (
                <article
                  key={proj.id}
                  className="rounded-xl border border-slate-200 overflow-hidden bg-[#F8FAFC] flex flex-col justify-between"
                >
                  <div>
                    <img
                      src={proj.coverImage}
                      alt={pick(proj.titleEn, proj.titleAr)}
                      className="w-full h-48 object-cover object-top"
                    />
                    <div className="p-6 space-y-2.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-bold text-[#8A6A10] inline-flex items-center gap-1">
                          <GraduationCap className="w-3.5 h-3.5" />
                          {pick(proj.domainEn, proj.domainAr)}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-[#071426] text-[#D4AF37] font-semibold">
                          {translateProjectStatus(proj.status, lang)}
                        </span>
                      </div>
                      <h3 className="text-lg font-bold text-[#071426]">{pick(proj.titleEn, proj.titleAr)}</h3>
                      <p className="text-sm text-slate-600 leading-relaxed">
                        {pick(proj.descriptionEn, proj.descriptionAr)}
                      </p>
                    </div>
                  </div>
                  <div className="px-6 pb-5 pt-2">
                    <button
                      type="button"
                      onClick={() => navigate(`/projects/${proj.slug}`)}
                      className="text-xs font-bold text-[#071426] hover:text-[#8A6A10] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <span>{lang === 'ar' ? 'استعراض المبادرة والنتائج' : 'View Initiative Details'}</span>
                      <ArrowIcon className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </div>

          <div className="space-y-4">
            <h3 className="text-xl font-bold text-[#071426] flex items-center gap-2">
              <Cpu className="w-5 h-5 text-[#8A6A10]" />
              <span>{lang === 'ar' ? 'مجالات العمل والتخصصات' : 'Core Technical & Educational Domains'}</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {activeDomains.map((dom) => (
                <div key={dom.id} className="rounded-xl border border-slate-200 p-5 bg-white hover:border-[#D4AF37] transition-colors">
                  <h4 className="font-bold text-[#071426] text-base">{pick(dom.titleEn, dom.titleAr)}</h4>
                  <p className="text-xs sm:text-sm text-slate-600 mt-1.5 leading-relaxed">
                    {pick(dom.descriptionEn, dom.descriptionAr)}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Partnerships & Group News */}
      <section className="py-16 bg-[#F8FAFC]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-12">
          <div className="space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-bold text-[#071426] flex items-center gap-2">
                <Handshake className="w-6 h-6 text-[#8A6A10]" />
                <span>{lang === 'ar' ? 'الشراكات الاستراتيجية' : 'Strategic Partnerships'}</span>
              </h2>
              <button
                type="button"
                onClick={() => navigate('/partners')}
                className="text-sm font-bold text-[#071426] hover:text-[#8A6A10] cursor-pointer"
              >
                {lang === 'ar' ? 'كل الشركاء' : 'All Partners'}
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {activePartners.map((partner) => {
                const safeHref = sanitizeExternalUrl(partner.websiteUrl);
                return (
                  <div key={partner.id} className="bg-white rounded-xl border border-slate-200 p-5 space-y-2">
                    <div className="text-xs font-bold uppercase tracking-wider text-[#8A6A10]">
                      {pick(partner.partnershipTypeEn, partner.partnershipTypeAr)}
                    </div>
                    <h3 className="font-bold text-[#071426]">{pick(partner.nameEn, partner.nameAr)}</h3>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {pick(partner.descriptionEn, partner.descriptionAr)}
                    </p>
                    {safeHref && (
                      <a
                        href={safeHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-block text-xs font-semibold text-[#071426] underline pt-1"
                      >
                        {lang === 'ar' ? 'الموقع الرسمي' : 'Website'}
                      </a>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-bold text-[#071426] flex items-center gap-2">
                <Newspaper className="w-6 h-6 text-[#8A6A10]" />
                <span>{lang === 'ar' ? 'أخبار مجموعة مايكرولاند' : 'Micro Land Group News'}</span>
              </h2>
              <button
                type="button"
                onClick={() => navigate('/news')}
                className="text-sm font-bold text-[#071426] hover:text-[#8A6A10] cursor-pointer"
              >
                {lang === 'ar' ? 'مركز الأخبار' : 'Newsroom'}
              </button>
            </div>

            {groupNews.length === 0 ? (
              <div className="bg-white rounded-xl border border-slate-200 p-6 text-sm text-slate-500">
                {lang === 'ar'
                  ? 'لا توجد أخبار منشورة حالياً في مسار مجموعة مايكرولاند.'
                  : 'No published news articles in the Micro Land Group track yet.'}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {groupNews.map((article) => (
                  <article
                    key={article.id}
                    className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm flex flex-col justify-between"
                  >
                    <div>
                      <img
                        src={article.coverImage}
                        alt={pick(article.titleEn, article.titleAr)}
                        className="w-full h-44 object-cover object-top"
                      />
                      <div className="p-5 space-y-2">
                        <span className="text-xs font-bold text-[#8A6A10]">
                          {pick(article.categoryEn, article.categoryAr)}
                        </span>
                        <h3 className="text-base font-bold text-[#071426] leading-snug">
                          {pick(article.titleEn, article.titleAr)}
                        </h3>
                        <p className="text-xs text-slate-600 line-clamp-2">
                          {pick(article.subtitleEn, article.subtitleAr)}
                        </p>
                      </div>
                    </div>
                    <div className="px-5 pb-4">
                      <button
                        type="button"
                        onClick={() => navigate(`/news/${article.slug}`)}
                        className="text-xs font-bold text-[#071426] hover:text-[#8A6A10] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <span>{lang === 'ar' ? 'اقرأ التفاصيل' : 'Read More'}</span>
                        <ArrowIcon className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
