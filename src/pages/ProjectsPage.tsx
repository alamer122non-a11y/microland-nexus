import { useState } from 'react';
import { ArrowLeft, ArrowRight, ExternalLink } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { sanitizeExternalUrl, translateProjectStatus } from '../utils/nexusLogic';
import { SafeImage } from '../components/SafeImage';

export function ProjectsPage({ navigate }: { navigate: (to: string) => void }) {
  const { lang, pick, projects } = useApp();
  const [statusFilter, setStatusFilter] = useState('All');

  const visible = projects.filter((p) => statusFilter === 'All' || p.status === statusFilter);

  return (
    <div className="bg-white text-[#071426] min-h-[75vh]">
      <section className="bg-[#071426] text-white py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-3">
          <p className="text-xs font-semibold text-[#D4AF37]">
            {lang === 'ar' ? 'المشروعات والمبادرات' : 'Projects & Initiatives'}
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold">
            {lang === 'ar' ? 'مشروعات MicroLand الاستراتيجية' : 'Flagship Deployments & Strategic Initiatives'}
          </h1>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
        <div className="flex flex-wrap items-center gap-1.5 bg-[#F2F5F9] p-1.5 rounded-lg w-fit">
          {['All', 'Active', 'Completed', 'Planned'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                statusFilter === st ? 'bg-[#071426] text-white' : 'text-slate-600 hover:text-[#071426]'
              }`}
            >
              {st === 'All' ? (lang === 'ar' ? 'الكل' : 'All') : translateProjectStatus(st, lang)}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {visible.map((proj) => (
            <div
              key={proj.id}
              className="border border-slate-200 rounded-xl overflow-hidden bg-white flex flex-col justify-between"
            >
              <div>
                <div className="aspect-[4/3] overflow-hidden bg-slate-100">
                  <SafeImage src={proj.coverImage} alt={pick(proj.titleEn, proj.titleAr)} />
                </div>
                <div className="p-6 space-y-3">
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span>{pick(proj.domainEn, proj.domainAr)}</span>
                    <span aria-hidden="true">·</span>
                    <span>{translateProjectStatus(proj.status, lang)}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">{proj.startDate}</span>
                  </div>
                  <h2 className="text-lg font-bold text-[#071426]">{pick(proj.titleEn, proj.titleAr)}</h2>
                  <p className="text-sm text-slate-600 line-clamp-3 leading-relaxed">
                    {pick(proj.descriptionEn, proj.descriptionAr)}
                  </p>
                  <p className="text-xs font-medium text-[#102C50] pt-1">
                    {pick(proj.outcomesEn, proj.outcomesAr)}
                  </p>
                </div>
              </div>
              <div className="px-6 pb-6 pt-2 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => navigate(`/projects/${proj.slug}`)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#102C50] hover:text-[#8A6A10] cursor-pointer"
                >
                  <span>{lang === 'ar' ? 'تفاصيل المشروع' : 'View Dossier'}</span>
                  <ArrowRight className={`w-3.5 h-3.5 ${lang === 'ar' ? 'rotate-180' : ''}`} aria-hidden="true" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export function ProjectDetailPage({ slug, navigate }: { slug: string; navigate: (to: string) => void }) {
  const { lang, pick, projects } = useApp();
  const project = projects.find((p) => p.slug === slug);

  if (!project) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="text-2xl font-bold">{lang === 'ar' ? 'المشروع غير موجود' : 'Project Not Found'}</h1>
        <button
          type="button"
          onClick={() => navigate('/projects')}
          className="px-5 py-2.5 bg-[#071426] text-white text-sm font-semibold rounded-lg cursor-pointer"
        >
          {lang === 'ar' ? 'العودة للمشروعات' : 'Back to Projects'}
        </button>
      </div>
    );
  }

  const safeUrl = sanitizeExternalUrl(project.externalUrl);

  return (
    <div className="bg-white text-[#071426] py-12">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 space-y-8">
        <button
          type="button"
          onClick={() => navigate('/projects')}
          className="inline-flex items-center gap-2 text-sm font-semibold text-[#102C50] hover:text-[#8A6A10] cursor-pointer"
        >
          <ArrowLeft className={`w-4 h-4 ${lang === 'ar' ? 'rotate-180' : ''}`} aria-hidden="true" />
          <span>{lang === 'ar' ? 'العودة للمشروعات' : 'Back to Projects'}</span>
        </button>

        <div className="space-y-3">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span>{pick(project.domainEn, project.domainAr)}</span>
            <span aria-hidden="true">·</span>
            <span>{translateProjectStatus(project.status, lang)}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-tabular">{project.startDate}</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold">{pick(project.titleEn, project.titleAr)}</h1>
        </div>

        <div className="aspect-video rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
          <SafeImage src={project.coverImage} alt={pick(project.titleEn, project.titleAr)} />
        </div>

        <div className="space-y-4">
          <h2 className="text-xl font-bold">{lang === 'ar' ? 'نطاق المشروع' : 'Project Scope'}</h2>
          <p className="text-base text-slate-700 leading-relaxed">
            {pick(project.descriptionEn, project.descriptionAr)}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="p-6 rounded-xl bg-[#F2F5F9] border border-slate-200 space-y-2">
            <h3 className="text-sm font-bold text-[#071426]">
              {lang === 'ar' ? 'النتائج والإنجازات' : 'Key Outcomes & Impact'}
            </h3>
            <p className="text-sm text-slate-700 leading-relaxed">
              {pick(project.outcomesEn, project.outcomesAr)}
            </p>
          </div>
          <div className="p-6 rounded-xl bg-[#F2F5F9] border border-slate-200 space-y-2">
            <h3 className="text-sm font-bold text-[#071426]">
              {lang === 'ar' ? 'الشركاء المشاركون' : 'Collaborating Partners'}
            </h3>
            <p className="text-sm text-slate-700">
              {project.partners?.length ? project.partners.join(' · ') : 'MicroLand Engineering Group'}
            </p>
          </div>
        </div>

        {safeUrl && (
          <div>
            <a
              href={safeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#071426] text-white text-sm font-semibold rounded-lg hover:bg-[#102C50] transition-colors"
            >
              <span>{lang === 'ar' ? 'زيارة بوابة المشروع' : 'Visit Project Reference'}</span>
              <ExternalLink className="w-4 h-4" aria-hidden="true" />
            </a>
          </div>
        )}
      </div>
    </div>
  );
}
