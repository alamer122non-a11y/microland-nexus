import { useCallback, useEffect, useState } from 'react';
import { AppProvider, useApp } from './contexts/AppContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { HomePage } from './pages/HomePage';
import { GroupTrackPage } from './pages/GroupTrackPage';
import { EsportsTrackPage } from './pages/EsportsTrackPage';
import { AboutPage } from './pages/AboutPage';
import { LeadershipPage } from './pages/LeadershipPage';
import { AchievementsPage } from './pages/AchievementsPage';
import { ConferencesPage } from './pages/ConferencesPage';
import { NewsroomPage } from './pages/NewsroomPage';
import { NewsDetailPage } from './pages/NewsDetailPage';
import { EventsPage } from './pages/EventsPage';
import { EventDetailPage } from './pages/EventDetailPage';
import { ProjectDetailPage, ProjectsPage } from './pages/ProjectsPage';
import { DomainsPage } from './pages/DomainsPage';
import { MediaPage } from './pages/MediaPage';
import { PartnersPage } from './pages/PartnersPage';
import { ContactPage } from './pages/ContactPage';
import { AudioCoursesPage } from './pages/AudioCoursesPage';
import { OnlineCoursesPage } from './pages/OnlineCoursesPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { ErrorStatusPage } from './pages/ErrorPages';

function RouterShell() {
  const { lang, settings } = useApp();
  const [pathname, setPathname] = useState<string>(() => window.location.pathname || '/');

  const navigate = useCallback((to: string) => {
    if (to !== window.location.pathname) {
      window.history.pushState({}, '', to);
    }
    setPathname(to);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onPop = () => setPathname(window.location.pathname || '/');
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    const isAr = lang === 'ar';
    const rawNameAr = settings.siteNameAr || 'منصة مايكرولاند الرقمية';
    const baseTitle = isAr
      ? rawNameAr.replace(/\s*\|\s*MICRO LAND NEXUS\s*$/i, '').trim() || 'منصة مايكرولاند الرقمية'
      : settings.siteNameEn || 'MICRO LAND NEXUS';
    let routeDesc = isAr
      ? 'المنصة الرقمية الرسمية لمجموعة مايكرولاند: مجموعة مايكرولاند، أكاديمية ونادي مايكرولاند للرياضة والرياضة الإلكترونية، ومؤتمرات وفعاليات مايكرولاند.'
      : settings.seoDescription;

    if (pathname === '/admin' || pathname.startsWith('/admin/') || pathname === '/login') {
      document.title = `${isAr ? 'لوحة التحكم الإدارية' : 'Admin Console'} | ${baseTitle}`;
    } else if (pathname === '/group') {
      document.title = `${isAr ? 'مجموعة مايكرولاند' : 'MICRO LAND GROUP'} | ${baseTitle}`;
    } else if (pathname === '/academy' || pathname === '/esports') {
      document.title = `${isAr ? 'أكاديمية ونادي مايكرولاند للرياضة والرياضة الإلكترونية' : 'MicroLand Sports & Esports Academy & Club'} | ${baseTitle}`;
    } else if (pathname === '/leadership') {
      document.title = `${isAr ? 'القيادة والإنجازات' : 'Leadership & Achievements'} | ${baseTitle}`;
    } else if (pathname === '/achievements') {
      document.title = `${isAr ? 'الإنجازات' : 'Achievements'} | ${baseTitle}`;
    } else if (pathname === '/conferences') {
      document.title = `${isAr ? 'مؤتمرات وفعاليات مايكرولاند' : 'MICRO LAND CONFERENCES'} | ${baseTitle}`;
    } else if (pathname.startsWith('/news')) {
      document.title = `${isAr ? 'مركز الأخبار' : 'Newsroom'} | ${baseTitle}`;
      routeDesc = isAr
        ? 'آخر أخبار وإعلانات وتقارير مجموعة MicroLand.'
        : 'Official newsroom briefings, announcements, and reports from MicroLand Group.';
    } else if (pathname.startsWith('/events')) {
      document.title = `${isAr ? 'الفعاليات والمؤتمرات' : 'Events'} | ${baseTitle}`;
      routeDesc = isAr
        ? 'استكشف المؤتمرات وورش العمل وسجل حضورك الإلكتروني في فعاليات MicroLand.'
        : 'Explore MicroLand summits, workshops, and archive.';
    } else if (pathname.startsWith('/projects')) {
      document.title = `${isAr ? 'المشروعات والمبادرات' : 'Projects'} | ${baseTitle}`;
    } else if (pathname === '/audio-courses') {
      document.title = `${isAr ? 'الدورات المسموعة' : 'Audio Courses'} | ${baseTitle}`;
      routeDesc = isAr
        ? 'نافذة الدورات المسموعة الرسمية من مجموعة مايكرولاند بالتسجيل المسبق.'
        : 'Official MicroLand Audio Courses window with attendee registration access.';
    } else if (pathname === '/online-courses') {
      document.title = `${isAr ? 'الدورات الأونلاين (Google Meet & Zoom)' : 'Online Courses (Google Meet & Zoom)'} | ${baseTitle}`;
      routeDesc = isAr
        ? 'دورات تدريبية مباشرة وتفاعلية عبر Google Meet و Zoom من مجموعة مايكرولاند.'
        : 'Live interactive online courses via Google Meet and Zoom hosted by MicroLand Group.';
    } else if (pathname === '/contact') {
      document.title = `${isAr ? 'تواصل معنا' : 'Contact Us'} | ${baseTitle}`;
    } else if (pathname === '/about') {
      document.title = `${isAr ? 'من نحن' : 'About MicroLand'} | ${baseTitle}`;
    } else if (pathname === '/domains') {
      document.title = `${isAr ? 'مجالات العمل' : 'Work Domains'} | ${baseTitle}`;
    } else if (pathname === '/media') {
      document.title = `${isAr ? 'معرض الوسائط' : 'Media Gallery'} | ${baseTitle}`;
    } else if (pathname === '/partners') {
      document.title = `${isAr ? 'شركاؤنا' : 'Partners'} | ${baseTitle}`;
    } else if (pathname === '/') {
      document.title = isAr
        ? `${baseTitle} – المنصة المؤسسية الرقمية الموحدة`
        : settings.seoTitle || `${baseTitle} – Unified Corporate Digital Platform`;
    } else {
      document.title = `${isAr ? 'الصفحة غير موجودة' : 'Page Not Found'} | ${baseTitle}`;
    }

    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc && routeDesc) {
      metaDesc.setAttribute('content', routeDesc);
    }
  }, [pathname, lang, settings]);

  if (pathname === '/admin' || pathname.startsWith('/admin/') || pathname === '/login') {
    return <AdminDashboardPage navigate={navigate} />;
  }

  let pageView = <ErrorStatusPage code={404} navigate={navigate} />;

  if (pathname === '/') {
    pageView = <HomePage navigate={navigate} />;
  } else if (pathname === '/group') {
    pageView = <GroupTrackPage navigate={navigate} />;
  } else if (pathname === '/academy' || pathname === '/esports') {
    pageView = <EsportsTrackPage navigate={navigate} />;
  } else if (pathname === '/about') {
    pageView = <AboutPage navigate={navigate} />;
  } else if (pathname === '/leadership') {
    pageView = <LeadershipPage navigate={navigate} />;
  } else if (pathname === '/achievements') {
    pageView = <AchievementsPage navigate={navigate} />;
  } else if (pathname === '/conferences') {
    pageView = <ConferencesPage navigate={navigate} />;
  } else if (pathname === '/news') {
    pageView = <NewsroomPage navigate={navigate} />;
  } else if (pathname.startsWith('/news/')) {
    const slug = decodeURIComponent(pathname.slice('/news/'.length));
    pageView = <NewsDetailPage slug={slug} navigate={navigate} />;
  } else if (pathname === '/events') {
    pageView = <EventsPage navigate={navigate} />;
  } else if (pathname.startsWith('/events/')) {
    const slug = decodeURIComponent(pathname.slice('/events/'.length));
    pageView = <EventDetailPage slug={slug} navigate={navigate} />;
  } else if (pathname === '/projects') {
    pageView = <ProjectsPage navigate={navigate} />;
  } else if (pathname.startsWith('/projects/')) {
    const slug = decodeURIComponent(pathname.slice('/projects/'.length));
    pageView = <ProjectDetailPage slug={slug} navigate={navigate} />;
  } else if (pathname === '/domains') {
    pageView = <DomainsPage navigate={navigate} />;
  } else if (pathname === '/media') {
    pageView = <MediaPage />;
  } else if (pathname === '/partners') {
    pageView = <PartnersPage navigate={navigate} />;
  } else if (pathname === '/audio-courses') {
    pageView = <AudioCoursesPage />;
  } else if (pathname === '/online-courses') {
    pageView = <OnlineCoursesPage />;
  } else if (pathname === '/contact') {
    pageView = <ContactPage />;
  } else if (pathname === '/403') {
    pageView = <ErrorStatusPage code={403} navigate={navigate} />;
  } else if (pathname === '/500') {
    pageView = <ErrorStatusPage code={500} navigate={navigate} />;
  }

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#071426] overflow-x-clip">
      <Navbar currentPath={pathname} navigate={navigate} />
      <main className="flex-1 min-w-0">{pageView}</main>
      <Footer navigate={navigate} />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <RouterShell />
      </AppProvider>
    </ErrorBoundary>
  );
}
