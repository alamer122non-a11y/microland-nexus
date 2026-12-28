import { useState } from 'react';
import { Globe, Menu, X } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { NexusLogo } from './NexusLogo';

interface NavbarProps {
  currentPath: string;
  navigate: (to: string) => void;
}

export function Navbar({ currentPath, navigate }: NavbarProps) {
  const { lang, toggleLang, pick, settings } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    { path: '/', en: 'Home', ar: 'الرئيسية' },
    { path: '/group', en: 'Group', ar: 'مايكرولاند' },
    { path: '/academy', en: 'Academy & Club', ar: 'الأكاديمية والنادي' },
    { path: '/conferences', en: 'Conferences', ar: 'المؤتمرات' },
    { path: '/online-courses', en: 'Online Courses', ar: 'دورات أونلاين' },
    { path: '/audio-courses', en: 'Audio Courses', ar: 'دورات مسموعة' },
    { path: '/leadership', en: 'Leadership', ar: 'القيادة' },
    { path: '/news', en: 'Newsroom', ar: 'الأخبار' },
  ];

  const handleNav = (to: string) => {
    setMobileOpen(false);
    navigate(to);
  };

  return (
    <header className="sticky top-0 z-40 h-16 bg-[#071426]/95 backdrop-blur-md border-b border-[#D4AF37]/20 text-white">
      <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-2 sm:gap-4">
        {/* Zone 1: Brand Wordmark */}
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            handleNav('/');
          }}
          className="min-w-0 flex items-center gap-2 sm:gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37] rounded-md"
        >
          <NexusLogo className="w-8 h-8 shrink-0" />
          <span className="text-sm sm:text-base lg:text-lg font-bold tracking-tight text-white truncate">
            {pick(settings.siteNameEn, settings.siteNameAr)}
          </span>
        </a>

        {/* Zone 2: Concise Single-Line Track & Core Links */}
        <nav
          aria-label={lang === 'ar' ? 'التنقل الرئيسي' : 'Primary navigation'}
          className="hidden lg:flex items-center gap-2.5 xl:gap-4 text-xs xl:text-sm font-medium"
        >
          {navItems.map((item) => {
            const active =
              item.path === '/'
                ? currentPath === '/'
                : item.path === '/academy'
                  ? currentPath === '/academy' || currentPath === '/esports' || currentPath.startsWith('/academy/')
                  : currentPath === item.path || currentPath.startsWith(`${item.path}/`);
            return (
              <a
                key={item.path}
                href={item.path}
                onClick={(e) => {
                  e.preventDefault();
                  handleNav(item.path);
                }}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors duration-150 ${
                  active
                    ? 'text-[#D4AF37] border-[#D4AF37]'
                    : 'text-slate-200 border-transparent hover:text-white hover:border-[#D4AF37]/50'
                }`}
              >
                {lang === 'ar' ? item.ar : item.en}
              </a>
            );
          })}
        </nav>

        {/* Zone 3: Language Switch + Primary CTA */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={toggleLang}
            aria-label={lang === 'en' ? 'Switch to Arabic' : 'التبديل إلى الإنجليزية'}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-200 hover:text-white rounded-lg border border-white/15 hover:border-[#D4AF37]/50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Globe className="w-3.5 h-3.5 text-[#D4AF37]" aria-hidden="true" />
            <span>{lang === 'en' ? 'العربية' : 'English'}</span>
          </button>

          <a
            href="/contact"
            onClick={(e) => {
              e.preventDefault();
              handleNav('/contact');
            }}
            className="hidden sm:inline-flex items-center px-4 py-2 text-xs font-bold bg-[#D4AF37] text-[#071426] rounded-lg hover:bg-[#E5C158] transition-colors whitespace-nowrap shrink-0"
          >
            {lang === 'ar' ? 'تواصل معنا' : 'Contact Us'}
          </a>

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label={
              lang === 'ar'
                ? mobileOpen
                  ? 'إغلاق قائمة التنقل'
                  : 'فتح قائمة التنقل'
                : mobileOpen
                  ? 'Close navigation menu'
                  : 'Open navigation menu'
            }
            aria-expanded={mobileOpen}
            className="lg:hidden p-2 rounded-lg text-slate-200 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden bg-[#071426] border-b border-[#D4AF37]/20 px-4 py-4 space-y-1.5 shadow-xl max-h-[82vh] overflow-y-auto">
          {[
            ...navItems,
            { path: '/about', en: 'About MicroLand', ar: 'من نحن' },
            { path: '/achievements', en: 'Achievements', ar: 'الإنجازات الموثقة' },
            { path: '/events', en: 'All Events', ar: 'كل الفعاليات' },
            { path: '/projects', en: 'Projects & Programs', ar: 'المشروعات والمبادرات' },
            { path: '/domains', en: 'Work Domains', ar: 'مجالات العمل' },
            { path: '/media', en: 'Media Gallery', ar: 'معرض الوسائط' },
            { path: '/partners', en: 'Partners', ar: 'شركاؤنا' },
            { path: '/contact', en: 'Contact Us', ar: 'تواصل معنا' },
            { path: '/admin', en: 'Admin Access', ar: 'دخول المشرفين' },
          ].map((item) => (
            <a
              key={item.path}
              href={item.path}
              onClick={(e) => {
                e.preventDefault();
                handleNav(item.path);
              }}
              className={`block px-3 py-2.5 rounded-lg text-sm font-medium ${
                currentPath === item.path
                  ? 'bg-[#102C50] text-[#D4AF37]'
                  : 'text-slate-200 hover:bg-white/5 hover:text-white'
              }`}
            >
              {lang === 'ar' ? item.ar : item.en}
            </a>
          ))}
        </div>
      )}
    </header>
  );
}
