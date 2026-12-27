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
import { getGroupEntitiesForTrack } from '../utils/nexusLogic';
import type { MicroLandGroupEntity, PortalSection } from '../types/nexus';
import { PosterLightbox } from './PosterLightbox';

const TRACK_ENTITY_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  'entity-microland-tech-drones-ai': Bot,
  'entity-microland-edu-org': GraduationCap,
  'entity-goldland-development': Globe,
  'entity-sudanese-esports-investment': Trophy,
  'entity-microland-sports-academy': Landmark,
  'entity-microland-sports-club': Dumbbell,
  'entity-qasr-alnada-commerce': Briefcase,
  'entity-microland-training-center': BookOpen,
};

interface TrackGroupEntitiesSectionProps {
  trackId: PortalSection;
  navigate: (to: string) => void;
  surface?: 'white' | 'slate';
}

export function TrackGroupEntitiesSection({
  trackId,
  navigate,
  surface = 'white',
}: TrackGroupEntitiesSectionProps) {
  const { lang, groupEntities } = useApp();
  const entities = getGroupEntitiesForTrack(groupEntities, trackId);
  const [expandedId, setExpandedId] = useState<string>('');
  const [posterPreview, setPosterPreview] = useState<{ url: string; title: string } | null>(null);

  useEffect(() => {
    if (entities.length > 0 && !entities.some((e) => e.id === expandedId)) {
      setExpandedId(entities[0].id);
    }
  }, [entities, expandedId]);

  if (entities.length === 0) return null;

  const ArrowIcon = lang === 'ar' ? ArrowLeft : ArrowRight;
  const bgClass = surface === 'white' ? 'bg-white' : 'bg-[#F8FAFC]';

  const headings: Record<PortalSection, { kickerAr: string; kickerEn: string; titleAr: string; titleEn: string; descAr: string; descEn: string }> = {
    micro_land_group: {
      kickerAr: 'عناصر مجموعة مايكرولاند · المسار الأول',
      kickerEn: 'MicroLand Group Entities · Track 01',
      titleAr: 'الكيانات والمنظمات المكوّنة لمجموعة مايكرولاند',
      titleEn: 'MicroLand Group Constituent Entities',
      descAr: 'المنظومة الكاملة للشركات والمنظمات والأكاديميات التابعة للمجموعة.',
      descEn: 'Complete portfolio of companies, organizations, academy, and club under MicroLand Group.',
    },
    sudan_esports: {
      kickerAr: 'عناصر المجموعة في هذا المسار · المسار الثاني',
      kickerEn: 'Group Entities Operating in Track 02',
      titleAr: 'كيانات المجموعة للرياضة والرياضة الإلكترونية',
      titleEn: 'Group Sports & Esports Companies, Academy & Club',
      descAr:
        'تتكامل في مسار أكاديمية ونادي مايكرولاند للرياضة والرياضة الإلكترونية ثلاثة كيانات رئيسية من مجموعة مايكرولاند في الاستثمار الرياضي والتدريب الاحترافي والنشاط الميداني والتنافسي.',
      descEn:
        'Track 02 integrates three core MicroLand Group entities uniting sports investment, specialized training academy operations, and physical & esports club competition.',
    },
    micro_land_conferences: {
      kickerAr: 'عناصر المجموعة في هذا المسار · المسار الثالث',
      kickerEn: 'Group Entities Powering Track 03',
      titleAr: 'كيانات المجموعة المنفذة للمؤتمرات والملتقيات التقنية والتنموية',
      titleEn: 'Group Technology, Education, Development & Commercial Arms',
      descAr:
        'تقود هذه الكيانات من مجموعة مايكرولاند تنظيم المؤتمرات العلمية والتقنية، الورش التعليمية، مبادرات التنمية المستدامة، والمعارض والتجهيزات التجارية المصاحبة.',
      descEn:
        'These MicroLand Group entities power Track 03 scientific conferences, drone & AI showcases, digital education workshops, development forums, and exhibition logistics.',
    },
  };

  const copy = headings[trackId];
  const gridColsClass =
    entities.length === 3
      ? 'grid-cols-1 lg:grid-cols-3'
      : 'grid-cols-1 md:grid-cols-2';

  return (
    <section className={`py-14 lg:py-16 ${bgClass} border-b border-slate-200`}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200 pb-5">
          <div className="space-y-2 max-w-3xl">
            <p className="text-xs font-bold text-[#8A6A10]">
              {lang === 'ar' ? copy.kickerAr : copy.kickerEn}
            </p>
            <h2
              className="text-2xl sm:text-3xl font-bold text-[#071426] leading-tight"
              style={{ textWrap: 'balance' }}
            >
              {lang === 'ar' ? copy.titleAr : copy.titleEn}
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              {lang === 'ar' ? copy.descAr : copy.descEn}
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/group')}
            className="inline-flex items-center gap-2 text-xs font-bold text-[#071426] hover:text-[#8A6A10] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>
              {lang === 'ar'
                ? `عرض جميع عناصر المجموعة (${String(groupEntities.length).padStart(2, '0')})`
                : `View All Group Entities (${String(groupEntities.length).padStart(2, '0')})`}
            </span>
            <ArrowIcon className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        <div className={`grid ${gridColsClass} gap-6`}>
          {entities.map((entity: MicroLandGroupEntity) => {
            const Icon = TRACK_ENTITY_ICONS[entity.id] || Building2;
            const isSelected = expandedId === entity.id;

            return (
              <article
                key={entity.id}
                className={`rounded-xl border transition-colors duration-150 p-6 flex flex-col justify-between gap-5 ${
                  isSelected
                    ? 'bg-[#071426] text-white border-[#D4AF37]'
                    : 'bg-white text-[#071426] border-slate-200 hover:border-[#D4AF37]'
                }`}
              >
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    {entity.logoUrl ? (
                      <div className="w-14 h-14 rounded-full bg-white border border-slate-200 p-1.5 flex items-center justify-center shrink-0 overflow-hidden shadow-sm">
                        <img
                          src={entity.logoUrl}
                          alt={lang === 'ar' ? entity.nameAr : entity.nameEn}
                          className="w-full h-full object-contain"
                          loading="lazy"
                        />
                      </div>
                    ) : (
                      <div
                        className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
                          isSelected
                            ? 'bg-[#102C50] border border-[#D4AF37]/40 text-[#D4AF37]'
                            : 'bg-[#F8FAFC] border border-slate-200 text-[#071426]'
                        }`}
                      >
                        <Icon className="w-5 h-5" aria-hidden="true" />
                      </div>
                    )}
                    <div className="text-end text-xs">
                      <span className="font-mono-tabular font-bold text-[#D4AF37]">
                        {entity.code}
                      </span>
                      <span className={`mx-1.5 ${isSelected ? 'text-slate-400' : 'text-slate-300'}`} aria-hidden="true">
                        ·
                      </span>
                      <span className={isSelected ? 'text-slate-300' : 'text-slate-500'}>
                        {lang === 'ar' ? entity.legalFormAr : entity.legalFormEn}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <h3
                      className={`text-lg font-bold leading-snug ${
                        isSelected ? 'text-white' : 'text-[#071426]'
                      }`}
                    >
                      {lang === 'ar' ? entity.nameAr : entity.nameEn}
                    </h3>
                    <p
                      className={`text-xs ${
                        isSelected ? 'text-[#F5D061]' : 'text-[#8A6A10]'
                      }`}
                    >
                      {lang === 'ar' ? entity.sectorLabelAr : entity.sectorLabelEn}
                    </p>
                    <p
                      className={`text-sm leading-relaxed ${
                        isSelected ? 'text-slate-200' : 'text-slate-600'
                      }`}
                    >
                      {lang === 'ar' ? entity.summaryAr : entity.summaryEn}
                    </p>
                    {entity.posterUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          setPosterPreview({
                            url: entity.posterUrl!,
                            title:
                              lang === 'ar'
                                ? `البوستر التعريفي — ${entity.nameAr}`
                                : `Identity Poster — ${entity.nameEn}`,
                          })
                        }
                        className={`mt-2 inline-flex items-center gap-2.5 rounded-lg border p-1.5 pe-3 transition-colors cursor-pointer ${
                          isSelected
                            ? 'border-white/20 bg-white/5 hover:bg-white/10 text-slate-100'
                            : 'border-slate-200 bg-slate-50 hover:bg-slate-100 text-[#071426]'
                        }`}
                      >
                        <img
                          src={entity.posterUrl}
                          alt=""
                          className="w-8 h-12 object-cover object-top rounded shrink-0"
                          loading="lazy"
                        />
                        <span className="text-[11px] font-bold">
                          {lang === 'ar' ? 'عرض البوستر التعريفي' : 'View identity poster'}
                        </span>
                      </button>
                    )}
                  </div>

                  <ul
                    className={`space-y-2 pt-3 border-t text-xs leading-relaxed ${
                      isSelected ? 'border-white/10 text-slate-200' : 'border-slate-100 text-slate-600'
                    }`}
                  >
                    {(lang === 'ar' ? entity.mandatesAr : entity.mandatesEn).map((mandate, idx) => (
                      <li key={mandate} className="flex items-start gap-2">
                        <span className="font-mono-tabular font-bold text-[#D4AF37] shrink-0">
                          {String(idx + 1).padStart(2, '0')}.
                        </span>
                        <span>{mandate}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div
                  className={`flex items-center justify-between gap-3 pt-3 border-t ${
                    isSelected ? 'border-white/10' : 'border-slate-100'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setExpandedId(entity.id)}
                    className={`text-xs font-bold cursor-pointer ${
                      isSelected
                        ? 'text-[#D4AF37]'
                        : 'text-[#071426] hover:text-[#8A6A10]'
                    }`}
                  >
                    {isSelected
                      ? lang === 'ar'
                        ? 'العنصر المحدد حالياً'
                        : 'Selected Entity'
                      : lang === 'ar'
                        ? 'تحديد واستعراض الدور'
                        : 'Focus Entity'}
                  </button>

                  <button
                    type="button"
                    onClick={() => navigate('/contact')}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isSelected
                        ? 'bg-[#D4AF37] text-[#071426] hover:bg-[#E5C158]'
                        : 'bg-[#071426] text-white hover:bg-[#102C50]'
                    }`}
                  >
                    <span>{lang === 'ar' ? 'تواصل مع الكيان' : 'Inquire'}</span>
                    <ArrowIcon className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </article>
            );
          })}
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
