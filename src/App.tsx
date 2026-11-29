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
    const baseTitle = lang === 'ar' ? settings.siteNameAr : settings.siteNameEn;
    let routeDesc = settings.seoDescription;
    if (pathname === '/admin' || pathname.startsWith('/admin/') || pathname === '/login') {
      document.title = `Admin Console | ${baseTitle}`;
    } else if (pathname === '/group') {
      document.title = `MICRO LAND GROUP | ${baseTitle}`;
    } else if (pathname === '/academy' || pathname === '/esports') {
      document.title = `${lang === 'ar' ? 'أكاديمية ونادي مايكرولاند للرياضة والرياضة الإلكترونية' : 'MicroLand Sports & Esports Academy & Club'} | ${baseTitle}`;
    } else if (pathname === '/leadership') {
      document.title = `Leadership & Achievements | ${baseTitle}`;
    } else if (pathname === '/achievements') {
      document.title = `${lang === 'ar' ? 'الإنجازات' : 'Achievements'} | ${baseTitle}`;
    } else if (pathname === '/conferences') {
      document.title = `MICRO LAND CONFERENCES | ${baseTitle}`;
    } else if (pathname.startsWith('/news')) {
      document.title = `${lang === 'ar' ? 'مركز الأخبار' : 'Newsroom'} | ${baseTitle}`;
      routeDesc =
        lang === 'ar'
          ? 'آخر أخبار وإعلانات وتقارير مجموعة MicroLand.'
          : 'Official newsroom briefings, announcements, and reports from MicroLand Group.';
    } else if (pathname.startsWith('/events')) {
      document.title = `${lang === 'ar' ? 'الفعاليات' : 'Events'} | ${baseTitle}`;
      routeDesc =
        lang === 'ar'
          ? 'استكشف المؤتمرات وورش العمل وسجل حضورك الإلكتروني في فعاليات MicroLand.'
          : 'Explore MicroLand summits, workshops, and archive.';
    } else if (pathname.startsWith('/projects')) {
      document.title = `${lang === 'ar' ? 'المشروعات' : 'Projects'} | ${baseTitle}`;
    } else if (pathname === '/audio-courses') {
      document.title = `${lang === 'ar' ? 'الدورات المسموعة' : 'Audio Courses'} | ${baseTitle}`;
      routeDesc =
        lang === 'ar'
          ? 'نافذة الدورات المسموعة الرسمية من مجموعة مايكرولاند بالتسجيل المسبق.'
          : 'Official MicroLand Audio Courses window with attendee registration access.';
    } else if (pathname === '/online-courses') {
      document.title = `${lang === 'ar' ? 'الدورات الأونلاين (Google Meet & Zoom)' : 'Online Courses (Google Meet & Zoom)'} | ${baseTitle}`;
      routeDesc =
        lang === 'ar'
          ? 'دورات تدريبية مباشرة وتفاعلية عبر Google Meet و Zoom من مجموعة مايكرولاند.'
          : 'Live interactive online courses via Google Meet and Zoom hosted by MicroLand Group.';
    } else if (pathname === '/contact') {
      document.title = `${lang === 'ar' ? 'تواصل معنا' : 'Contact Us'} | ${baseTitle}`;
    } else {
      document.title = settings.seoTitle || `${baseTitle} – Technology | Innovation | Education | Esports`;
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
