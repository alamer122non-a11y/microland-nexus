import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Bot,
  Briefcase,
  Building2,
  Dumbbell,
  Globe,
  GraduationCap,
  Landmark,
  Trophy,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { GROUP_ENTITY_SECTORS, PORTAL_SECTIONS } from '../utils/nexusLogic';
import type { GroupEntitySector, MicroLandGroupEntity } from '../types/nexus';
import { PosterLightbox } from './PosterLightbox';

const ENTITY_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  'entity-microland-tech-drones-ai': Bot,
  'entity-microland-edu-org': GraduationCap,
  'entity-goldland-development': Globe,
  'entity-sudanese-esports-investment': Trophy,
  'entity-microland-sports-academy': Landmark,
  'entity-microland-sports-club': Dumbbell,
  'entity-qasr-alnada-commerce': Briefcase,
  'entity-microland-training-center': BookOpen,
};

interface GroupEntitiesShowcaseProps {
  navigate: (to: string) => void;
  surface?: 'white' | 'slate';
}

export function GroupEntitiesShowcase({ navigate, surface = 'slate' }: GroupEntitiesShowcaseProps) {
  const { lang, groupEntities } = useApp();
  const [activeSector, setActiveSector] = useState<GroupEntitySector>('all');
  const [selectedId, setSelectedId] = useState<string>('');
  const [posterPreview, setPosterPreview] = useState<{ url: string; title: string } | null>(null);

  useEffect(() => {
    if (groupEntities.length > 0 && !groupEntities.some((item) => item.id === selectedId)) {
      setSelectedId(groupEntities[0].id);
    }
  }, [groupEntities, selectedId]);

  if (groupEntities.length === 0) return null;

  const ArrowIcon = lang === 'ar' ? ArrowLeft : ArrowRight;

  const filtered = groupEntities.filter(
    (item) => activeSector === 'all' || item.sector === activeSector,
  );

  const selectedEntity: MicroLandGroupEntity =
    filtered.find((e) => e.id === selectedId) || filtered[0] || groupEntities[0];

  const SelectedIcon = ENTITY_ICONS[selectedEntity.id] || Building2;
  const bgClass = surface === 'white' ? 'bg-white' : 'bg-[#F8FAFC]';

  const handleSectorChange = (sector: GroupEntitySector) => {
    setActiveSector(sector);
    const nextList = groupEntities.filter((item) => sector === 'all' || item.sector === sector);
    if (nextList.length > 0 && !nextList.some((item) => item.id === selectedId)) {
      setSelectedId(nextList[0].id);
    }
  };

  return (
    <section className={`py-16 lg:py-20 ${bgClass} border-b border-slate-200`}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
        {/* Header & Sector Filter Control */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-slate-200 pb-6">
          <div className="space-y-2 max-w-3xl">
            <p className="text-xs font-bold text-[#8A6A10]">
              {lang === 'ar'
                ? `منظومة مجموعة مايكرولاند القابضة · ${groupEntities.length} كيانات متكاملة`
                : `MicroLand Group Constellation · ${groupEntities.length} Integrated Entities`}
            </p>
            <h2
              className="text-2xl sm:text-3xl font-bold text-[#071426] leading-tight"
              style={{ textWrap: 'balance' }}
            >
              {lang === 'ar'
                ? 'المنظمات والشركات والأكاديميات التابعة لمجموعة مايكرولاند'
                : 'Organizations, Companies, Academy & Commercial Arms'}
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              {lang === 'ar'
                ? 'هيكل مؤسسي واستثماري متكامل يجمع بين التحول الرقمي والدرون والذكاء الاصطناعي، والتعليم والتنمية المستدامة، والرياضة والرياضة الإلكترونية، والأعمال التجارية.'
                : 'An integrated corporate constellation spanning digital transformation, drones & AI investment, sustainable education, community development, sports & esports, and commercial trade.'}
            </p>
          </div>

          <div
            role="tablist"
            aria-label={lang === 'ar' ? 'تصفية كيانات مجموعة مايكرولاند' : 'Filter MicroLand Group entities'}
            className="flex flex-wrap items-center gap-1.5 bg-white border border-slate-200 p-1.5 rounded-xl w-fit"
          >
            {GROUP_ENTITY_SECTORS.map((sec) => {
              const isActive = activeSector === sec.id;
              return (
                <button
                  key={sec.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => handleSectorChange(sec.id)}
                  className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'bg-[#071426] text-[#D4AF37]'
                      : 'text-slate-600 hover:text-[#071426] hover:bg-slate-100'
                  }`}
                >
                  {lang === 'ar' ? sec.labelAr : sec.labelEn}
                </button>
              );
            })}
          </div>
        </div>

        {/* Asymmetric Editorial Spotlight + Bento Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left/Primary Spotlight Dossier */}
          <div className="lg:col-span-5 rounded-2xl bg-[#071426] text-white border border-[#D4AF37]/30 p-7 sm:p-8 space-y-6">
            <div className="flex items-center justify-between gap-4 border-b border-white/10 pb-5">
              <div className="flex items-center gap-3">
                {selectedEntity.logoUrl ? (
                  <div className="w-16 h-16 rounded-full bg-white border-2 border-[#D4AF37]/50 p-1 flex items-center justify-center shrink-0 overflow-hidden shadow-sm">
                    <img
                      src={selectedEntity.logoUrl}
                      alt={lang === 'ar' ? selectedEntity.nameAr : selectedEntity.nameEn}
                      className="w-full h-full object-contain"
                      loading="lazy"
                    />
                  </div>
                ) : (
                  <div className="w-11 h-11 rounded-xl bg-[#102C50] border border-[#D4AF37]/35 flex items-center justify-center text-[#D4AF37] shrink-0">
                    <SelectedIcon className="w-5 h-5" aria-hidden="true" />
                  </div>
                )}
                {selectedEntity.logoAltUrl && (
                  <div className="w-12 h-12 rounded-full bg-white border border-[#D4AF37]/35 p-1 flex items-center justify-center shrink-0 overflow-hidden">
                    <img
                      src={selectedEntity.logoAltUrl}
                      alt={
                        lang === 'ar'
                          ? `${selectedEntity.nameAr} — الشعار البديل`
                          : `${selectedEntity.nameEn} — alternate emblem`
                      }
                      className="w-full h-full object-contain"
                      loading="lazy"
                    />
                  </div>
                )}
                <div className="text-xs text-slate-300 space-y-0.5">
                  <p className="font-semibold text-[#D4AF37]">
                    {lang === 'ar' ? selectedEntity.legalFormAr : selectedEntity.legalFormEn}
                  </p>
                  <p>{lang === 'ar' ? selectedEntity.sectorLabelAr : selectedEntity.sectorLabelEn}</p>
                </div>
              </div>
              <div className="text-end shrink-0">
                <span className="font-mono-tabular text-2xl font-bold text-[#D4AF37] block">
                  {selectedEntity.code}
                </span>
                <span className="text-[11px] text-slate-300">
                  {(() => {
                    const tr = PORTAL_SECTIONS.find((s) => s.id === selectedEntity.trackId);
                    if (!tr) return '';
                    return lang === 'ar' ? `المسار ${tr.code} · ${tr.nameAr}` : `Track ${tr.code} · ${tr.nameEn}`;
                  })()}
                </span>
              </div>
            </div>

            <div className="space-y-3">
              <h3 className="text-xl sm:text-2xl font-bold leading-snug text-white" style={{ textWrap: 'balance' }}>
                {lang === 'ar' ? selectedEntity.nameAr : selectedEntity.nameEn}
              </h3>
              <p className="text-xs font-medium text-slate-300 tracking-wide">
                {lang === 'ar' ? selectedEntity.nameEn : selectedEntity.nameAr}
              </p>
              <p className="text-sm text-slate-200 leading-relaxed pt-1">
                {lang === 'ar' ? selectedEntity.summaryAr : selectedEntity.summaryEn}
              </p>
            </div>

            {(selectedEntity.visionAr ||
              selectedEntity.visionEn ||
              selectedEntity.missionAr ||
              selectedEntity.missionEn) && (
              <div className="space-y-3 border-t border-white/10 pt-5 text-xs sm:text-sm">
                {(selectedEntity.visionAr || selectedEntity.visionEn) && (
                  <div className="space-y-1">
                    <p className="text-xs font-bold text-[#D4AF37]">
                      {lang === 'ar' ? 'الرؤية' : 'Vision'}
                    </p>
                    <p className="text-slate-200 leading-relaxed">
                      {lang === 'ar' ? selectedEntity.visionAr : selectedEntity.visionEn}
                    </p>
                  </div>
                )}
                {(selectedEntity.missionAr || selectedEntity.missionEn) && (
                  <div className="space-y-1">
                    <p className="text-xs font-bold text-[#D4AF37]">
                      {lang === 'ar' ? 'الرسالة' : 'Mission'}
                    </p>
                    <p className="text-slate-200 leading-relaxed">
                      {lang === 'ar' ? selectedEntity.missionAr : selectedEntity.missionEn}
                    </p>
                  </div>
                )}
              </div>
            )}

            <div className="space-y-3 border-t border-white/10 pt-5">
              <p className="text-xs font-bold text-[#D4AF37]">
                {lang === 'ar' ? 'نطاق العمل والمهام الأساسية' : 'Core Mandate & Operations'}
              </p>
              <ul className="space-y-2.5 text-xs sm:text-sm text-slate-200 leading-relaxed">
                {(lang === 'ar' ? selectedEntity.mandatesAr : selectedEntity.mandatesEn).map((m, idx) => (
                  <li key={m} className="flex items-start gap-2.5">
                    <span className="font-mono-tabular text-[#D4AF37] font-bold shrink-0">
                      {String(idx + 1).padStart(2, '0')}.
                    </span>
                    <span>{m}</span>
                  </li>
                ))}
              </ul>
            </div>

            {(selectedEntity.goalsAr?.length || selectedEntity.goalsEn?.length) ? (
              <div className="space-y-3 border-t border-white/10 pt-5">
                <p className="text-xs font-bold text-[#D4AF37]">
                  {lang === 'ar' ? 'الأهداف الاستراتيجية' : 'Strategic Goals'}
                </p>
                <ul className="space-y-2 text-xs sm:text-sm text-slate-200 leading-relaxed">
                  {(lang === 'ar' ? selectedEntity.goalsAr : selectedEntity.goalsEn)?.map((goal) => (
                    <li key={goal} className="flex items-start gap-2.5">
                      <span className="text-[#D4AF37] shrink-0 mt-0.5" aria-hidden="true">•</span>
                      <span>{goal}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {selectedEntity.posterUrl && (
              <button
                type="button"
                onClick={() =>
                  setPosterPreview({
                    url: selectedEntity.posterUrl!,
                    title:
                      lang === 'ar'
                        ? `البوستر التعريفي — ${selectedEntity.nameAr}`
                        : `Identity Poster — ${selectedEntity.nameEn}`,
                  })
                }
                className="w-full flex items-center gap-3 rounded-xl border border-[#D4AF37]/30 bg-white/5 hover:bg-white/10 p-2.5 text-start transition-colors cursor-pointer"
              >
                <img
                  src={selectedEntity.posterUrl}
                  alt={lang === 'ar' ? `بوستر ${selectedEntity.nameAr}` : `${selectedEntity.nameEn} poster`}
                  className="w-12 h-20 object-cover object-top rounded-lg border border-white/15 shrink-0"
                  loading="lazy"
                />
                <span className="space-y-0.5">
                  <span className="block text-xs font-bold text-[#D4AF37]">
                    {lang === 'ar' ? 'البوستر التعريفي للجهة' : 'Entity Identity Poster'}
                  </span>
                  <span className="block text-[11px] text-slate-300">
                    {lang === 'ar' ? 'اضغط لعرض البوستر بالكامل' : 'Click to view the full poster'}
                  </span>
                </span>
              </button>
            )}

            <div className="pt-2 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => navigate(selectedEntity.primaryRoute)}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#D4AF37] text-[#071426] text-xs font-bold hover:bg-[#E5C158] transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>{lang === 'ar' ? selectedEntity.ctaLabelAr : selectedEntity.ctaLabelEn}</span>
                <ArrowIcon className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => navigate('/contact')}
                className="inline-flex items-center justify-center px-4 py-2.5 rounded-lg border border-white/25 text-white text-xs font-semibold hover:border-[#D4AF37] hover:bg-white/5 transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {lang === 'ar' ? 'التواصل المؤسسي' : 'Institutional Inquiry'}
              </button>
            </div>
          </div>

          {/* Right Bento Mosaic Selector Grid */}
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {filtered.map((entity) => {
              const Icon = ENTITY_ICONS[entity.id] || Building2;
              const isSelected = entity.id === selectedEntity.id;
              const spanFullOnAll = activeSector === 'all' && entity.featuredSpan ? 'sm:col-span-2' : '';

              return (
                <button
                  key={entity.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setSelectedId(entity.id)}
                  className={`${spanFullOnAll} text-start rounded-xl p-5 border transition-colors duration-150 flex flex-col justify-between gap-4 cursor-pointer ${
                    isSelected
                      ? 'bg-white border-[#071426] shadow-sm ring-1 ring-[#071426]'
                      : 'bg-white border-slate-200 hover:border-[#D4AF37]'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-xs text-slate-500">
                        <span className="font-mono-tabular font-bold text-[#8A6A10]">{entity.code}</span>
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <span>{lang === 'ar' ? entity.legalFormAr : entity.legalFormEn}</span>
                      </span>
                      {entity.logoUrl ? (
                        <div
                          className={`w-12 h-12 rounded-full bg-white border p-1 flex items-center justify-center shrink-0 overflow-hidden transition-colors duration-150 ${
                            isSelected ? 'border-[#071426] ring-2 ring-[#D4AF37]/40' : 'border-slate-200'
                          }`}
                        >
                          <img
                            src={entity.logoUrl}
                            alt={lang === 'ar' ? entity.nameAr : entity.nameEn}
                            className="w-full h-full object-contain"
                            loading="lazy"
                          />
                        </div>
                      ) : (
                        <div
                          className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 transition-colors duration-150 ${
                            isSelected
                              ? 'bg-[#071426] text-[#D4AF37]'
                              : 'bg-[#F8FAFC] border border-slate-200 text-[#071426]'
                          }`}
                        >
                          <Icon className="w-4 h-4" aria-hidden="true" />
                        </div>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <h3 className="text-base font-bold text-[#071426] leading-snug">
                        {lang === 'ar' ? entity.nameAr : entity.nameEn}
                      </h3>
                      <p className="text-xs text-slate-600 leading-relaxed line-clamp-2">
                        {lang === 'ar' ? entity.summaryAr : entity.summaryEn}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100 text-xs">
                    <span className="text-slate-500 truncate">
                      {(() => {
                        const tr = PORTAL_SECTIONS.find((s) => s.id === entity.trackId);
                        const trackTitle = tr ? (lang === 'ar' ? `المسار ${tr.code}` : `Track ${tr.code}`) : '';
                        const secTitle = lang === 'ar' ? entity.sectorLabelAr : entity.sectorLabelEn;
                        return trackTitle ? `${trackTitle} · ${secTitle}` : secTitle;
                      })()}
                    </span>
                    <span className="font-bold text-[#071426] shrink-0">
                      {isSelected
                        ? lang === 'ar'
                          ? 'محدد'
                          : 'Selected'
                        : lang === 'ar'
                          ? 'عرض التفاصيل'
                          : 'Inspect'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {posterPreview && (
        <PosterLightbox
          url={posterPreview.url}
          title={posterPreview.title}
          onClose={() => setPosterPreview(null)}
          closeLabel={lang === 'ar' ? 'إغلاق' : 'Close'}
        />
      )}
    </section>
  );
}
