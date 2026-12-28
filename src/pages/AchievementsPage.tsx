import { Award, CheckCircle2, Users } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { translateDateLabel } from '../utils/nexusLogic';

export function AchievementsPage({ navigate }: { navigate: (to: string) => void }) {
  const { lang, pick, achievements, teamMembers, leadershipProfile } = useApp();

  return (
    <div className="bg-white text-[#071426] min-h-[75vh]">
      <section className="bg-[#071426] text-white py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-4">
          <p className="text-xs font-semibold text-[#D4AF37]">
            {lang === 'ar' ? 'القيادة والإنجازات المؤسسية' : 'MICRO LAND LEADERSHIP & ACHIEVEMENTS'}
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold">
            {lang === 'ar' ? 'الإنجازات المؤسسية ومحطات التوثيق' : 'Documented Achievements & Milestones'}
          </h1>
          <p className="text-base text-slate-300 max-w-3xl leading-relaxed">
            {pick(leadershipProfile.headlineStatEn, leadershipProfile.headlineStatAr)}
          </p>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-12 space-y-12">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {achievements.map((ach) => (
            <article key={ach.id} className="bg-[#F2F5F9] border border-slate-200 rounded-xl p-6 space-y-3">
              <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#102C50]">
                  <Award className="w-4 h-4 text-[#8A6A10]" aria-hidden="true" />
                  {pick(ach.categoryEn, ach.categoryAr)}
                </span>
                <span className="font-mono-tabular font-bold text-[#071426]">{ach.yearLabel}</span>
              </div>
              <h2 className="text-lg font-bold text-[#071426]">{pick(ach.titleEn, ach.titleAr)}</h2>
              {ach.metricValue && (
                <p className="text-2xl font-bold font-mono-tabular text-[#102C50]">
                  {translateDateLabel(ach.metricValue, lang)}
                </p>
              )}
              <p className="text-sm text-slate-700 leading-relaxed">{pick(ach.descriptionEn, ach.descriptionAr)}</p>
              {(ach.sourceNoteEn || ach.sourceNoteAr) && (
                <p className="text-xs text-slate-500 flex items-center gap-1.5 pt-1">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                  <span>{pick(ach.sourceNoteEn, ach.sourceNoteAr)}</span>
                </p>
              )}
            </article>
          ))}
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <p className="text-xs font-semibold text-[#8A6A10]">
              {lang === 'ar' ? 'القيادة الإدارية والفريق' : 'Executive Leadership & Team'}
            </p>
            <h2 className="text-xl font-bold text-[#071426]">
              {pick(leadershipProfile.fullNameEn, leadershipProfile.fullNameAr)}
            </h2>
            <p className="text-sm text-slate-600 flex items-center gap-2">
              <Users className="w-4 h-4 text-[#102C50]" aria-hidden="true" />
              <span>
                {teamMembers.length} {lang === 'ar' ? 'عضو قيادي موثق في السجل' : 'documented leadership profile(s)'}
              </span>
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => navigate('/leadership')}
              className="px-5 py-2.5 bg-[#071426] text-white text-xs font-semibold rounded-lg hover:bg-[#102C50] cursor-pointer"
            >
              {lang === 'ar' ? 'عرض السيرة المهنية الكاملة' : 'View Full Biography'}
            </button>
            <button
              type="button"
              onClick={() => navigate('/conferences')}
              className="px-5 py-2.5 border border-slate-200 text-xs font-semibold rounded-lg hover:bg-[#F2F5F9] cursor-pointer"
            >
              {lang === 'ar' ? 'أرشيف المؤتمرات' : 'Conferences Archive'}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
