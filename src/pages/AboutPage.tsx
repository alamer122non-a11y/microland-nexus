import { Award, Compass, ShieldCheck, Target } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { SafeImage } from '../components/SafeImage';
import { GroupEntitiesShowcase } from '../components/GroupEntitiesShowcase';

export function AboutPage({ navigate }: { navigate?: (to: string) => void }) {
  const { lang, pick, settings, leadershipProfile, teamMembers } = useApp();

  const values = [
    {
      icon: ShieldCheck,
      titleEn: 'Engineering Trust & Security',
      titleAr: 'الثقة الهندسية والأمن السيبراني',
      descEn: 'Every platform is architected with zero-trust principles, audited data protection, and verifiable reliability.',
      descAr: 'تصميم كل منظومة وفق معايير الثقة الصفرية وحماية البيانات والاعتمادية التشغيلية القابلة للقياس.',
    },
    {
      icon: Target,
      titleEn: 'Verified Training Impact',
      titleAr: 'أثر تدريبي ومجتمعي موثق',
      descEn: 'MicroLand Training Center founded in 2018 reported over 15,000 trainees in a 2024 press interview.',
      descAr: 'تأسس مركز مايكرولاند للتدريب عام 2018 ودرب أكثر من 15 ألف متدرب وفق تصريح المدير العام في حوار صحفي عام 2024.',
    },
    {
      icon: Compass,
      titleEn: 'Conferences & Scientific Exchange',
      titleAr: 'المؤتمرات والتبادل العلمي والتقني',
      descEn: 'Organizing specialized conferences in digital transformation, cybersecurity, digital education, and peaceful drones.',
      descAr: 'تنظيم المؤتمرات المتخصصة في التحول الرقمي والأمن السيبراني والتعليم الرقمي وطائرات الدرون للأغراض السلمية.',
    },
    {
      icon: Award,
      titleEn: 'Institutional Continuity',
      titleAr: 'الاستمرارية المؤسسية',
      descEn: 'Transparent institutional memory preserved and maintained via the MicroLand Nexus CMS.',
      descAr: 'حفظ الذاكرة المؤسسية والأنشطة والوثائق بصورة موثوقة ومحدثة عبر نظام إدارة المحتوى.',
    },
  ];

  const milestones = [
    {
      year: '2018',
      titleEn: 'Establishment of MicroLand Training Center',
      titleAr: 'تأسيس مركز مايكرولاند للتدريب',
      descEn: 'Founded in 2018 to advance computer training and applied technical capacity building.',
      descAr: 'تأسس مركز مايكرولاند للتدريب عام 2018 لتقديم برامج التدريب الحاسوبي وبناء القدرات.',
    },
    {
      year: '2024',
      titleEn: 'Surpassing 15,000 Trainees & Digital Transformation Conference',
      titleAr: 'تجاوز 15 ألف متدرب ومؤتمر التحول الرقمي (أغسطس 2024)',
      descEn: 'Reported in a 2024 press interview (>15,000 trainees) alongside the August 2024 Digital Transformation Conference.',
      descAr: 'تصريح صحفي عام 2024 بتدريب أكثر من 15 ألف متدرب، وانعقاد مؤتمر مايكرولاند للتحول الرقمي في أغسطس 2024.',
    },
    {
      year: '2026',
      titleEn: 'Drones for Peaceful Purposes Conference (Jan 2026) & MicroLand Nexus',
      titleAr: 'مؤتمر طائرات الدرون للأغراض السلمية (يناير 2026) ومنصة Nexus',
      descEn: 'Hosted the January 2026 Drones & Technical Sciences Conference and launched MicroLand Nexus.',
      descAr: 'انعقاد مؤتمر مايكرولاند لطائرات الدرون للأغراض السلمية والعلوم التقنية في يناير 2026 وإطلاق منصة MicroLand Nexus.',
    },
  ];

  return (
    <div className="bg-white text-[#071426]">
      <section className="bg-[#071426] text-white py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-4">
          <p className="text-xs font-semibold text-[#D4AF37]">
            {lang === 'ar' ? 'الملف المؤسسي' : 'Corporate Profile'}
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold max-w-2xl" style={{ textWrap: 'balance' }}>
            {lang === 'ar' ? 'من نحن — مجموعة MicroLand' : 'About MicroLand Group'}
          </h1>
          <p className="text-base text-slate-300 max-w-3xl leading-relaxed">
            {pick(settings.aboutEn, settings.aboutAr)}
          </p>
        </div>
      </section>

      <section className="py-16 bg-[#F2F5F9] border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 space-y-6">
            <div className="bg-white p-6 rounded-xl border border-slate-200 space-y-2">
              <h2 className="text-lg font-bold text-[#071426]">
                {lang === 'ar' ? 'الرؤية المؤسسية' : 'Our Vision'}
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                {pick(settings.visionEn, settings.visionAr)}
              </p>
            </div>
            <div className="bg-white p-6 rounded-xl border border-slate-200 space-y-2">
              <h2 className="text-lg font-bold text-[#071426]">
                {lang === 'ar' ? 'الرسالة والأهداف' : 'Mission & Strategic Objectives'}
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                {pick(settings.missionEn, settings.missionAr)}
              </p>
            </div>
            {navigate && (
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => navigate('/leadership')}
                  className="px-5 py-2.5 bg-[#071426] text-white text-xs font-semibold rounded-lg hover:bg-[#102C50] cursor-pointer"
                >
                  {lang === 'ar' ? 'ملف القيادة والسيرة المهنية' : 'Leadership & Biography'}
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/conferences')}
                  className="px-5 py-2.5 border border-slate-300 bg-white text-xs font-semibold rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  {lang === 'ar' ? 'سجل المؤتمرات والفعاليات' : 'Conferences Archive'}
                </button>
              </div>
            )}
          </div>
          <div className="lg:col-span-6">
            <div className="aspect-[4/3] rounded-xl overflow-hidden border border-slate-200 bg-white">
              <SafeImage
                src="/media/official/karary_workshop_official.jpg"
                alt={lang === 'ar' ? 'مركز مايكرولاند للتدريب والابتكار' : 'MicroLand Center'}
              />
            </div>
          </div>
        </div>
      </section>

      {navigate && <GroupEntitiesShowcase navigate={navigate} surface="white" />}

      <section className="py-16 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
          <h2 className="text-2xl font-bold text-[#071426]">
            {lang === 'ar' ? 'القيم المؤسسية' : 'Corporate Values'}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {values.map((v) => {
              const Icon = v.icon;
              return (
                <div key={v.titleEn} className="p-6 rounded-xl border border-slate-200 bg-[#F2F5F9]/50 space-y-3">
                  <Icon className="w-6 h-6 text-[#102C50]" aria-hidden="true" />
                  <h3 className="text-base font-bold">{lang === 'ar' ? v.titleAr : v.titleEn}</h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    {lang === 'ar' ? v.descAr : v.descEn}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section className="py-16 bg-[#F2F5F9] border-t border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-2 gap-12">
          <div className="space-y-6">
            <h2 className="text-2xl font-bold text-[#071426]">
              {lang === 'ar' ? 'المحطات التاريخية الموثقة' : 'Documented Historical Milestones'}
            </h2>
            <div className="space-y-4">
              {milestones.map((m) => (
                <div key={m.year} className="bg-white p-5 rounded-xl border border-slate-200 flex gap-4">
                  <span className="font-mono-tabular text-sm font-bold text-[#8A6A10] shrink-0">{m.year}</span>
                  <div>
                    <h3 className="text-sm font-bold text-[#071426]">{lang === 'ar' ? m.titleAr : m.titleEn}</h3>
                    <p className="text-sm text-slate-600 mt-1">{lang === 'ar' ? m.descAr : m.descEn}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-6">
            <h2 className="text-2xl font-bold text-[#071426]">
              {lang === 'ar' ? 'القيادة المؤسسية وفريق مايكرولاند' : 'Institutional Leadership & Team'}
            </h2>
            <div className="space-y-4">
              {teamMembers.map((m) => (
                <div key={m.id} className="bg-white p-5 rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-[#071426]">{pick(m.nameEn, m.nameAr)}</h3>
                    <p className="text-xs text-slate-600 mt-0.5">{pick(m.roleEn, m.roleAr)}</p>
                  </div>
                  <span className="text-xs font-medium text-[#102C50]">
                    {pick(m.departmentEn, m.departmentAr)}
                  </span>
                </div>
              ))}
              {navigate && (
                <button
                  type="button"
                  onClick={() => navigate('/leadership')}
                  className="text-xs font-semibold text-[#102C50] hover:text-[#8A6A10] underline cursor-pointer"
                >
                  {lang === 'ar'
                    ? `عرض السيرة المهنية للمهندس ${leadershipProfile.fullNameAr}`
                    : `View Biography: ${leadershipProfile.fullNameEn}`}
                </button>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
