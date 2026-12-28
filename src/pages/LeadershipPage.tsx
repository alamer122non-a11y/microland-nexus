import { useState } from 'react';
import {
  Award,
  BookOpen,
  Briefcase,
  CalendarDays,
  ExternalLink,
  FileText,
  GraduationCap,
  Layers,
  Newspaper,
  Users,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { SafeImage } from '../components/SafeImage';
import { sanitizeExternalUrl, translateDateLabel } from '../utils/nexusLogic';
import type { LeadershipBioSectionItem } from '../types/nexus';

type BioTab =
  | 'overview'
  | 'qualifications'
  | 'experience'
  | 'initiatives'
  | 'conferences'
  | 'achievements'
  | 'media';

export function LeadershipPage({ navigate }: { navigate: (to: string) => void }) {
  const { lang, pick, settings, leadershipProfile, achievements, teamMembers, pressCoverage } = useApp();
  const [activeTab, setActiveTab] = useState<BioTab>('overview');

  const tabs: Array<{ id: BioTab; en: string; ar: string; icon: any }> = [
    { id: 'overview', en: 'Overview', ar: '1. النبذة التعريفية', icon: BookOpen },
    { id: 'qualifications', en: 'Academic Qualifications', ar: '2. المؤهلات العلمية', icon: GraduationCap },
    { id: 'experience', en: 'Professional Experience', ar: '3. الخبرات المهنية', icon: Briefcase },
    { id: 'initiatives', en: 'Initiatives & Projects', ar: '4. المبادرات والمشروعات', icon: Layers },
    { id: 'conferences', en: 'Conferences & Participations', ar: '5. المؤتمرات والمشاركات', icon: CalendarDays },
    { id: 'achievements', en: 'Achievements', ar: '6. الإنجازات', icon: Award },
    { id: 'media', en: 'Media & Press Coverage', ar: '7. الصور والتغطيات الإعلامية', icon: Newspaper },
  ];

  const titles = lang === 'ar' ? leadershipProfile.titlesAr : leadershipProfile.titlesEn;

  const renderBioCards = (items: LeadershipBioSectionItem[]) => {
    if (!items || items.length === 0) {
      return (
        <div className="p-8 bg-[#F2F5F9] rounded-xl border border-slate-200 text-sm text-slate-600">
          {lang === 'ar'
            ? 'لا توجد عناصر إضافية مسجلة حالياً في هذا القسم؛ يمكن للمشرفين الإضافة والتحديث من لوحة التحكم.'
            : 'No additional entries documented yet; authorized administrators can add and update records from the Admin Console.'}
        </div>
      );
    }
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {items.map((item) => (
          <div key={item.id} className="bg-white border border-slate-200 rounded-xl p-6 space-y-2.5">
            <div className="flex items-start justify-between gap-3">
              <h3 className="text-base font-bold text-[#071426]">{pick(item.titleEn, item.titleAr)}</h3>
              {item.period && (
                <span className="text-xs font-mono-tabular font-semibold text-[#8A6A10] shrink-0">
                  {translateDateLabel(item.period, lang)}
                </span>
              )}
            </div>
            {(item.subtitleEn || item.subtitleAr) && (
              <p className="text-xs font-semibold text-[#102C50]">
                {pick(item.subtitleEn, item.subtitleAr)}
              </p>
            )}
            <p className="text-sm text-slate-600 leading-relaxed">{pick(item.detailsEn, item.detailsAr)}</p>
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className="bg-white text-[#071426]">
      {/* Section Header */}
      <section className="bg-[#071426] text-white py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
          <p className="text-xs font-semibold tracking-wider text-[#D4AF37]">
            {lang === 'ar' ? 'القيادة والإنجازات المؤسسية' : 'MICRO LAND LEADERSHIP & ACHIEVEMENTS'}
          </p>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-8 space-y-4">
              <h1 className="text-3xl sm:text-4xl font-bold leading-tight">
                {pick(leadershipProfile.fullNameEn, leadershipProfile.fullNameAr)}
              </h1>
              <ul className="space-y-1.5 text-sm sm:text-base text-slate-200">
                {titles.map((t) => (
                  <li key={t} className="flex items-start gap-2">
                    <span className="text-[#D4AF37] mt-1">·</span>
                    <span>{t}</span>
                  </li>
                ))}
              </ul>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3">
                <div className="p-4 rounded-xl bg-[#102C50]/70 border border-white/10">
                  <p className="text-xs text-[#D4AF37]">
                    {lang === 'ar' ? 'تأسيس مركز مايكرولاند للتدريب' : 'MicroLand Training Center Founding'}
                  </p>
                  <p className="text-2xl font-bold font-mono-tabular mt-1">{leadershipProfile.foundedYear}</p>
                </div>
                <div className="p-4 rounded-xl bg-[#102C50]/70 border border-white/10">
                  <p className="text-xs text-[#D4AF37]">
                    {lang === 'ar' ? 'إنجاز تدريبي موثق (حوار صحفي 2024)' : 'Documented Training Milestone (2024)'}
                  </p>
                  <p className="text-sm font-semibold mt-1.5 leading-snug">
                    {pick(leadershipProfile.headlineStatEn, leadershipProfile.headlineStatAr)}
                  </p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-4">
              <div className="aspect-square rounded-xl overflow-hidden border border-[#D4AF37]/30 bg-[#102C50]">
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

      {/* Interactive 7-Section Biography */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-12 space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <h2 className="text-xl font-bold text-[#071426]">
              {lang === 'ar' ? 'السيرة المهنية التفاعلية' : 'Interactive Executive Biography'}
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              {pick(leadershipProfile.historicalNoteEn, leadershipProfile.historicalNoteAr)}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {sanitizeExternalUrl(settings.socialLinks?.facebook || 'https://www.facebook.com/nazarhassanhessan') && (
              <a
                href={sanitizeExternalUrl(settings.socialLinks?.facebook || 'https://www.facebook.com/nazarhassanhessan')}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold border border-[#D4AF37]/60 text-[#071426] bg-[#FFFDF5] rounded-lg hover:bg-[#D4AF37]/15 transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5 text-[#8A6A10]" aria-hidden="true" />
                <span>{lang === 'ar' ? 'الصفحة الرسمية على فيسبوك' : 'Official Facebook Page'}</span>
              </a>
            )}
            <button
              type="button"
              onClick={() => navigate('/conferences')}
              className="px-4 py-2 text-xs font-semibold border border-slate-200 rounded-lg hover:bg-[#F2F5F9] cursor-pointer"
            >
              {lang === 'ar' ? 'مؤتمرات وفعاليات مايكرولاند' : 'Events & Conferences'}
            </button>
            <button
              type="button"
              onClick={() => navigate('/achievements')}
              className="px-4 py-2 text-xs font-semibold bg-[#071426] text-white rounded-lg hover:bg-[#102C50] cursor-pointer"
            >
              {lang === 'ar' ? 'سجل الإنجازات' : 'Achievements Archive'}
            </button>
          </div>
        </div>

        {/* 7 Section Tabs */}
        <div className="flex flex-wrap gap-2 bg-[#F2F5F9] p-2 rounded-xl border border-slate-200">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                  active ? 'bg-[#071426] text-white' : 'text-slate-700 hover:bg-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{lang === 'ar' ? tab.ar : tab.en}</span>
              </button>
            );
          })}
        </div>

        {/* Active Biography Content */}
        <div>
          {activeTab === 'overview' && (
            <div className="bg-[#F2F5F9] border border-slate-200 rounded-xl p-6 sm:p-8 space-y-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#102C50]">
                <FileText className="w-4 h-4" />
                <span>{lang === 'ar' ? 'النبذة التعريفية الموثقة' : 'Verified Executive Summary'}</span>
              </div>
              <p className="text-base text-[#071426] leading-relaxed">
                {pick(leadershipProfile.overviewEn, leadershipProfile.overviewAr)}
              </p>
            </div>
          )}

          {activeTab === 'qualifications' && renderBioCards(leadershipProfile.qualifications)}
          {activeTab === 'experience' && renderBioCards(leadershipProfile.experiences)}
          {activeTab === 'initiatives' && renderBioCards(leadershipProfile.initiatives)}
          {activeTab === 'conferences' && renderBioCards(leadershipProfile.conferences)}
          {activeTab === 'achievements' && (
            <div className="space-y-6">
              {renderBioCards(leadershipProfile.achievementsList)}
              {achievements.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2">
                  {achievements.map((ach) => (
                    <div key={ach.id} className="bg-[#F2F5F9] border border-slate-200 rounded-xl p-5 space-y-2">
                      <div className="flex items-center justify-between text-xs text-slate-500">
                        <span>{pick(ach.categoryEn, ach.categoryAr)}</span>
                        <span className="font-mono-tabular font-semibold text-[#8A6A10]">{ach.yearLabel}</span>
                      </div>
                      <h4 className="text-sm font-bold text-[#071426]">{pick(ach.titleEn, ach.titleAr)}</h4>
                      <p className="text-xs text-slate-600 leading-relaxed">{pick(ach.descriptionEn, ach.descriptionAr)}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'media' && (
            <div className="space-y-6">
              {renderBioCards(leadershipProfile.mediaCoverage)}
              {pressCoverage.length > 0 && (
                <div className="space-y-4">
                  <h3 className="text-base font-bold text-[#071426]">
                    {lang === 'ar' ? 'التغطيات الصحفية والإعلامية' : 'Published Press Coverage'}
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    {pressCoverage.map((pr) => (
                      <div key={pr.id} className="bg-[#F2F5F9] border border-slate-200 rounded-xl p-5 space-y-2">
                        <div className="flex items-center justify-between text-xs text-slate-500">
                          <span>{pick(pr.outletEn, pr.outletAr)}</span>
                          <span className="font-mono-tabular">{pr.publishedDate}</span>
                        </div>
                        <h4 className="text-sm font-bold text-[#071426]">{pick(pr.titleEn, pr.titleAr)}</h4>
                        <p className="text-xs text-slate-600 leading-relaxed">{pick(pr.summaryEn, pr.summaryAr)}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* MicroLand Team Members Section */}
      <section className="py-14 bg-[#F2F5F9] border-t border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 text-[#102C50]" aria-hidden="true" />
            <h2 className="text-2xl font-bold text-[#071426]">
              {lang === 'ar' ? 'فريق قيادة وكوادر مايكرولاند' : 'MicroLand Leadership & Team Directory'}
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {teamMembers.map((member) => (
              <div key={member.id} className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
                <h3 className="text-base font-bold text-[#071426]">{pick(member.nameEn, member.nameAr)}</h3>
                <p className="text-xs font-semibold text-[#8A6A10]">{pick(member.roleEn, member.roleAr)}</p>
                <p className="text-xs text-slate-500">{pick(member.departmentEn, member.departmentAr)}</p>
                {(member.bioEn || member.bioAr) && (
                  <p className="text-sm text-slate-600 leading-relaxed pt-1">{pick(member.bioEn, member.bioAr)}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
