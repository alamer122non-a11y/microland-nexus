import { useApp } from '../contexts/AppContext';
import { sanitizeExternalUrl } from '../utils/nexusLogic';
import { NexusLogo } from './NexusLogo';

export function Footer({ navigate }: { navigate: (to: string) => void }) {
  const { lang, pick, settings } = useApp();

  const linkCols = [
    {
      titleEn: 'Institutional Tracks',
      titleAr: 'المسارات المؤسسية الثلاثة',
      links: [
        { to: '/', en: 'Home', ar: 'الرئيسية' },
        { to: '/group', en: 'MICRO LAND GROUP', ar: 'مجموعة مايكرولاند' },
        { to: '/academy', en: 'MICROLAND SPORTS & ESPORTS CLUB', ar: 'أكاديمية ونادي مايكرولاند للرياضة والرياضة الإلكترونية' },
        { to: '/conferences', en: 'MICRO LAND CONFERENCES', ar: 'مؤتمرات وفعاليات مايكرولاند' },
        { to: '/leadership', en: 'Leadership & Bio', ar: 'القيادة والسيرة المهنية' },
      ],
    },
    {
      titleEn: 'Portal & Archive',
      titleAr: 'الأنشطة والإعلام',
      links: [
        { to: '/achievements', en: 'Achievements', ar: 'الإنجازات الموثقة' },
        { to: '/events', en: 'Events Center', ar: 'الفعاليات والأنشطة' },
        { to: '/online-courses', en: 'Online Courses (Meet & Zoom)', ar: 'الدورات الأونلاين (Meet & Zoom)' },
        { to: '/audio-courses', en: 'Audio Courses', ar: 'الدورات المسموعة' },
        { to: '/news', en: 'Newsroom', ar: 'مركز الأخبار' },
        { to: '/media', en: 'Media Gallery', ar: 'معرض الوسائط' },
        { to: '/projects', en: 'Projects & Programs', ar: 'المشروعات والمبادرات' },
      ],
    },
    {
      titleEn: 'Governance',
      titleAr: 'الحوكمة والتواصل',
      links: [
        { to: '/domains', en: 'Work Domains', ar: 'مجالات العمل' },
        { to: '/partners', en: 'Partners', ar: 'شركاؤنا' },
        { to: '/about', en: 'About MicroLand', ar: 'من نحن' },
        { to: '/contact', en: 'Contact Us', ar: 'تواصل معنا' },
        { to: '/admin', en: 'Admin Access', ar: 'دخول المشرفين | لوحة التحكم' },
      ],
    },
  ];

  return (
    <footer className="bg-[#071426] text-slate-300 border-t border-[#D4AF37]/20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-14">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-10 border-b border-white/10">
          <div className="md:col-span-5 space-y-4">
            <div className="flex items-center gap-3">
              <NexusLogo className="w-9 h-9" />
              <div>
                <p className="text-lg font-bold text-white">
                  {pick(settings.siteNameEn, settings.siteNameAr)}
                </p>
                <p className="text-xs text-[#D4AF37] tracking-wide font-semibold">
                  {pick(settings.taglineEn, settings.taglineAr)}
                </p>
              </div>
            </div>
            <p className="text-sm text-slate-400 leading-relaxed max-w-md">
              {pick(settings.aboutEn, settings.aboutAr)}
            </p>
            <div className="text-xs text-slate-400 space-y-1 pt-1">
              <p>{settings.contactEmail}</p>
              <p className="font-mono-tabular">{settings.contactPhone}</p>
              <p>{pick(settings.addressEn, settings.addressAr)}</p>
            </div>
          </div>

          <div className="md:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-8">
            {linkCols.map((col) => (
              <div key={col.titleEn} className="space-y-3">
                <h2 className="text-xs font-semibold text-[#D4AF37] tracking-wider uppercase">
                  {lang === 'ar' ? col.titleAr : col.titleEn}
                </h2>
                <ul className="space-y-2.5 text-sm">
                  {col.links.map((l) => (
                    <li key={l.to}>
                      <a
                        href={l.to}
                        onClick={(e) => {
                          e.preventDefault();
                          navigate(l.to);
                        }}
                        className="text-slate-400 hover:text-[#D4AF37] transition-colors"
                      >
                        {lang === 'ar' ? l.ar : l.en}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
          <p>
            © {new Date().getFullYear()}{' '}
            {lang === 'ar' ? 'مجموعة مايكرولاند. جميع الحقوق محفوظة.' : 'MicroLand Group. All rights reserved.'}
          </p>
          <div className="flex items-center gap-5">
            {settings.socialLinks?.facebook && sanitizeExternalUrl(settings.socialLinks.facebook) && (
              <a
                href={sanitizeExternalUrl(settings.socialLinks.facebook)}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-white transition-colors"
              >
                Facebook
              </a>
            )}
            {settings.socialLinks?.linkedin && sanitizeExternalUrl(settings.socialLinks.linkedin) && (
              <a
                href={sanitizeExternalUrl(settings.socialLinks.linkedin)}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-white transition-colors"
              >
                LinkedIn
              </a>
            )}
            {settings.socialLinks?.x && sanitizeExternalUrl(settings.socialLinks.x) && (
              <a
                href={sanitizeExternalUrl(settings.socialLinks.x)}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-white transition-colors"
              >
                X
              </a>
            )}
            {settings.socialLinks?.youtube && sanitizeExternalUrl(settings.socialLinks.youtube) && (
              <a
                href={sanitizeExternalUrl(settings.socialLinks.youtube)}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-white transition-colors"
              >
                YouTube
              </a>
            )}
          </div>
        </div>
      </div>
    </footer>
  );
}
