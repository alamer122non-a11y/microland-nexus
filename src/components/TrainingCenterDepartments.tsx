import {
  ArrowLeft,
  ArrowRight,
  BrainCircuit,
  GraduationCap,
  Layers,
  Plane,
  Sprout,
  Users,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { resolveTrainingCenterDepartments } from '../utils/nexusLogic';

const DEPARTMENT_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  drones: Plane,
  trainers: GraduationCap,
  'ai-cybersecurity': BrainCircuit,
  'agricultural-training': Sprout,
};

const SUBSECTION_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  operators: Users,
};

interface TrainingCenterDepartmentsProps {
  navigate: (to: string) => void;
}

export function TrainingCenterDepartments({ navigate }: TrainingCenterDepartmentsProps) {
  const { lang, groupEntities } = useApp();
  const ArrowIcon = lang === 'ar' ? ArrowLeft : ArrowRight;
  const departments = resolveTrainingCenterDepartments(groupEntities);

  if (departments.length === 0) return null;

  return (
    <section className="py-16 bg-white border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 border-b border-slate-200 pb-5">
          <div className="space-y-2 max-w-3xl">
            <p className="text-xs font-bold text-[#8A6A10]">
              {lang === 'ar' ? 'مركز مايكرولاند للتدريب · الأقسام التخصصية' : 'MicroLand Training Center · Specialized Departments'}
            </p>
            <h2
              className="text-2xl sm:text-3xl font-bold text-[#071426] leading-tight"
              style={{ textWrap: 'balance' }}
            >
              {lang === 'ar' ? 'أقسام مركز مايكرولاند للتدريب' : 'MicroLand Training Center Departments'}
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              {lang === 'ar'
                ? 'أقسام تدريبية متخصصة تغطي طائرات الدرون وتأهيل المشغلين، وإعداد المدربين والمدربين الرقميين، والذكاء الاصطناعي والأمن السيبراني، والتدريب الزراعي.'
                : 'Specialized training departments covering drones and operator qualification, trainers and digital trainers, artificial intelligence and cybersecurity, and agricultural training.'}
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => navigate('/online-courses')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#071426] text-[#D4AF37] text-xs font-bold hover:bg-[#102C50] transition-colors cursor-pointer"
            >
              <span>{lang === 'ar' ? 'الدورات الأونلاين' : 'Online Courses'}</span>
              <ArrowIcon className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => navigate('/audio-courses')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#D4AF37]/60 text-[#8A6A10] text-xs font-bold hover:bg-[#FFF9E8] transition-colors cursor-pointer"
            >
              <span>{lang === 'ar' ? 'الدورات المسموعة' : 'Audio Courses'}</span>
              <ArrowIcon className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {departments.map((dept, index) => {
            const Icon = DEPARTMENT_ICONS[dept.id] || Layers;
            const hasSubsections = Boolean(dept.subsections?.length);
            return (
              <article
                key={dept.id}
                className={`rounded-2xl border border-slate-200 bg-[#F8FAFC] p-6 space-y-4 ${
                  hasSubsections ? 'md:col-span-2' : ''
                }`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3.5">
                    <div className="w-11 h-11 rounded-xl bg-[#071426] text-[#D4AF37] flex items-center justify-center shrink-0">
                      <Icon className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <div className="space-y-1">
                      <h3 className="text-lg font-bold text-[#071426] leading-snug">
                        {lang === 'ar' ? dept.titleAr : dept.titleEn}
                      </h3>
                      <p className="text-xs font-semibold text-[#8A6A10]" dir={lang === 'ar' ? 'ltr' : 'rtl'}>
                        {lang === 'ar' ? dept.titleEn : dept.titleAr}
                      </p>
                    </div>
                  </div>
                  <span className="font-mono-tabular text-xs font-bold text-[#8A6A10] shrink-0">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                </div>

                <p className="text-sm text-slate-600 leading-relaxed">
                  {lang === 'ar' ? dept.descAr : dept.descEn}
                </p>

                {hasSubsections && (
                  <div className="rounded-xl border border-[#D4AF37]/40 bg-[#FFF9E8] p-4 sm:p-5 space-y-3">
                    <p className="text-[11px] font-bold text-[#8A6A10]">
                      {lang === 'ar' ? 'قسم فرعي تابع لهذا القسم' : 'Sub-department under this department'}
                    </p>
                    <div className="space-y-3">
                      {dept.subsections?.map((sub) => {
                        const SubIcon = SUBSECTION_ICONS[sub.id] || Layers;
                        return (
                          <div key={sub.id} className="flex items-start gap-3">
                            <div className="w-9 h-9 rounded-lg bg-white border border-[#D4AF37]/50 text-[#8A6A10] flex items-center justify-center shrink-0">
                              <SubIcon className="w-4 h-4" aria-hidden="true" />
                            </div>
                            <div className="space-y-1">
                              <h4 className="text-sm font-bold text-[#071426]">
                                {lang === 'ar' ? sub.titleAr : sub.titleEn}
                              </h4>
                              <p className="text-xs text-slate-600 leading-relaxed">
                                {lang === 'ar' ? sub.descAr : sub.descEn}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
