import { z } from 'zod';
import type {
  AdminRole,
  CorporateEvent,
  EsportsEntityItem,
  EsportsProfile,
  EventCategoryItem,
  EventRegistration,
  EventStatus,
  GroupEntitySector,
  Language,
  LeadershipProfile,
  MicroLandGroupEntity,
  NewsArticle,
  NewsContentType,
  OnlineCourseStatus,
  PortalSection,
  ProjectStatus,
  SiteSettings,
  TrainingCenterDepartment,
  TrainingCenterSubsection,
} from '../types/nexus';

export const EMPTY_SITE_SETTINGS: SiteSettings = {
  id: 'main',
  siteNameEn: 'MICRO LAND NEXUS',
  siteNameAr: 'منصة مايكرولاند الرقمية | MICRO LAND NEXUS',
  taglineEn: '',
  taglineAr: '',
  heroTitleEn: 'MICRO LAND NEXUS',
  heroTitleAr: 'منصة مايكرولاند الرقمية',
  heroDescEn: '',
  heroDescAr: '',
  aboutEn: '',
  aboutAr: '',
  visionEn: '',
  visionAr: '',
  missionEn: '',
  missionAr: '',
  contactEmail: '',
  contactPhone: '',
  addressEn: '',
  addressAr: '',
  primaryColor: '#071426',
  accentColor: '#D4AF37',
  seoTitle: 'MICRO LAND NEXUS',
  seoDescription: '',
  socialLinks: {},
  stats: [],
};

export const EMPTY_LEADERSHIP_PROFILE: LeadershipProfile = {
  id: 'nizar-hassan-hussein-ahmed',
  slug: 'eng-nizar-hassan-hussein-ahmed',
  fullNameEn: '',
  fullNameAr: '',
  titlesEn: [],
  titlesAr: [],
  foundedYear: '2018',
  headlineStatEn: '',
  headlineStatAr: '',
  historicalNoteEn: '',
  historicalNoteAr: '',
  overviewEn: '',
  overviewAr: '',
  photoUrl: '',
  qualifications: [],
  experiences: [],
  initiatives: [],
  conferences: [],
  achievementsList: [],
  mediaCoverage: [],
};

export const EMPTY_ESPORTS_PROFILE: EsportsProfile = {
  id: 'main',
  federationNameEn: '',
  federationNameAr: '',
  overviewEn: '',
  overviewAr: '',
  visionEn: '',
  visionAr: '',
  missionEn: '',
  missionAr: '',
  presidentNameEn: '',
  presidentNameAr: '',
  presidentTitleEn: '',
  presidentTitleAr: '',
  presidentBioEn: '',
  presidentBioAr: '',
  presidentPhoto: '',
  statusNoteEn: '',
  statusNoteAr: '',
};

export const GROUP_ENTITY_SECTORS: Array<{
  id: GroupEntitySector;
  labelAr: string;
  labelEn: string;
}> = [
  { id: 'all', labelAr: 'كافة الكيانات', labelEn: 'All Entities' },
  { id: 'technology', labelAr: 'الذكاء الاصطناعي والدرون', labelEn: 'Drones & AI Tech' },
  { id: 'education', labelAr: 'التعليم والتنمية', labelEn: 'Education & Development' },
  { id: 'sports', labelAr: 'الرياضة والإلكترونية', labelEn: 'Sports & Esports' },
  { id: 'commerce', labelAr: 'الأعمال التجارية', labelEn: 'Commercial Works' },
];

export function getGroupEntitiesForTrack(
  entities: MicroLandGroupEntity[],
  trackId: PortalSection,
): MicroLandGroupEntity[] {
  return entities.filter((entity) => entity.tracks.includes(trackId));
}

export type AdminSection =
  | 'overview'
  | 'esports'
  | 'event_wizard'
  | 'events'
  | 'registrations'
  | 'add_news'
  | 'news'
  | 'media'
  | 'conferences'
  | 'speakers'
  | 'sponsors'
  | 'team'
  | 'leadership'
  | 'projects'
  | 'domains'
  | 'partners'
  | 'messages'
  | 'audio_courses'
  | 'audio_registrations'
  | 'online_courses'
  | 'training_departments'
  | 'users'
  | 'settings'
  | 'audit';

export const PORTAL_SECTIONS: Array<{
  id: PortalSection;
  route: string;
  code: string;
  nameEn: string;
  nameAr: string;
  subtitleEn: string;
  subtitleAr: string;
}> = [
  {
    id: 'micro_land_group',
    route: '/group',
    code: '01',
    nameEn: 'MICRO LAND GROUP',
    nameAr: 'مجموعة مايكرولاند',
    subtitleEn: 'Parent Institution, Leadership, Training Center (Est. 2018), Initiatives & Strategic Partnerships',
    subtitleAr: 'المؤسسة الأم، القيادة والإدارة، مركز مايكرولاند للتدريب (2018)، الإنجازات والشراكات',
  },
  {
    id: 'sudan_esports',
    route: '/academy',
    code: '02',
    nameEn: 'MICROLAND SPORTS & ESPORTS CLUB',
    nameAr: 'أكاديمية ونادي مايكرولاند للرياضة والرياضة الإلكترونية',
    subtitleEn: 'MicroLand Academy & Club for Sports and Esports (M.L.A.S.E.S), Management, Teams, Championships & Youth Festivals',
    subtitleAr: 'أكاديمية ونادي مايكرولاند للرياضة والرياضة الإلكترونية، الإدارة والمدربين، البطولات والفرق والناشئين والمهرجانات',
  },
  {
    id: 'micro_land_conferences',
    route: '/conferences',
    code: '03',
    nameEn: 'MICRO LAND CONFERENCES',
    nameAr: 'مؤتمرات وفعاليات مايكرولاند',
    subtitleEn: 'Conferences, Exhibitions, Workshops, Seminars, Scientific Papers & Online Registration',
    subtitleAr: 'المؤتمرات السابقة والقادمة، المعارض والورش والندوات، المتحدثين والأوراق العلمية والتسجيل',
  },
];

export const TRAINING_CENTER_DEPARTMENTS: TrainingCenterDepartment[] = [
  {
    id: 'drones',
    titleAr: 'قسم طائرات الدرون',
    titleEn: 'Drones Department',
    descAr:
      'برامج تشغيل وصيانة وتطبيقات طائرات الدرون المدنية والسلمية، مع مسار متخصص لتأهيل المشغلين.',
    descEn:
      'Civil and peaceful drone operations, maintenance, and applications, with a dedicated track for qualifying operators.',
    subsections: [
      {
        id: 'operators',
        titleAr: 'قسم المشغلين',
        titleEn: 'Operators Section',
        descAr:
          'تدريب وتأهيل المشغلين على القيادة الآمنة والتحكم والتشغيل الميداني لطائرات الدرون وفق الضوابط المهنية.',
        descEn:
          'Training and qualifying drone operators in safe piloting, controls, and field operations under professional standards.',
      },
    ],
  },
  {
    id: 'trainers',
    titleAr: 'قسم المدربين والمدربين الرقميين',
    titleEn: 'Trainers & Digital Trainers Department',
    descAr:
      'إعداد وتأهيل المدربين والمدربين الرقميين في مهارات التدريب الحديثة، وإدارة المحتوى، وبيئات التعليم الإلكتروني.',
    descEn:
      'Preparing and qualifying trainers and digital trainers in modern training skills, content management, and e-learning environments.',
  },
  {
    id: 'ai-cybersecurity',
    titleAr: 'قسم الذكاء الاصطناعي والأمن السيبراني',
    titleEn: 'Artificial Intelligence & Cybersecurity Department',
    descAr:
      'برامج الذكاء الاصطناعي التطبيقي والأمن السيبراني، وحماية الأنظمة والشبكات، وبناء القدرات الرقمية الآمنة.',
    descEn:
      'Applied artificial intelligence, cybersecurity, systems and network protection, and resilient digital capacity building.',
  },
  {
    id: 'agricultural-training',
    titleAr: 'قسم التدريب الزراعي',
    titleEn: 'Agricultural Training Department',
    descAr:
      'برامج التدريب الزراعي والزراعة الذكية، وتوظيف تقنيات الاستشعار والدرون والري الحديث في الإنتاج الزراعي.',
    descEn:
      'Agricultural and smart-farming training, applying sensing, drone technology, and modern irrigation to agricultural production.',
  },
];

export function resolveTrainingCenterDepartments(
  entities: MicroLandGroupEntity[],
): TrainingCenterDepartment[] {
  const trainingCenter = entities.find((e) => e.id === 'entity-microland-training-center');
  const managed = trainingCenter?.trainingDepartments;
  const source = Array.isArray(managed) ? managed : TRAINING_CENTER_DEPARTMENTS;
  return source
    .filter((dept): dept is TrainingCenterDepartment => Boolean(dept && (dept.titleAr || dept.titleEn)))
    .filter((dept) => dept.isActive !== false)
    .map((dept) => ({
      ...dept,
      subsections: Array.isArray(dept.subsections)
        ? dept.subsections
            .filter((sub): sub is TrainingCenterSubsection => Boolean(sub && (sub.titleAr || sub.titleEn)))
            .filter((sub) => sub.isActive !== false)
        : undefined,
    }));
}

export const EVENT_CATEGORIES: EventCategoryItem[] = [
  { id: 'cat-conferences', slug: 'conferences', nameEn: 'Conferences', nameAr: 'مؤتمرات', displayOrder: 1 },
  { id: 'cat-workshops', slug: 'workshops', nameEn: 'Workshops', nameAr: 'ورش عمل', displayOrder: 2 },
  { id: 'cat-training', slug: 'training-courses', nameEn: 'Training Courses', nameAr: 'دورات تدريبية', displayOrder: 3 },
  { id: 'cat-festivals', slug: 'festivals', nameEn: 'Festivals', nameAr: 'مهرجانات', displayOrder: 4 },
  { id: 'cat-exhibitions', slug: 'exhibitions', nameEn: 'Exhibitions', nameAr: 'معارض', displayOrder: 5 },
  { id: 'cat-competitions', slug: 'competitions', nameEn: 'Competitions', nameAr: 'مسابقات', displayOrder: 6 },
  { id: 'cat-seminars', slug: 'seminars', nameEn: 'Seminars', nameAr: 'ندوات', displayOrder: 7 },
  { id: 'cat-community', slug: 'community-initiatives', nameEn: 'Community Initiatives', nameAr: 'مبادرات مجتمعية', displayOrder: 8 },
  { id: 'cat-tech', slug: 'tech-events', nameEn: 'Tech Events', nameAr: 'فعاليات تقنية', displayOrder: 9 },
];

const EVENT_STATUS_AR: Record<EventStatus, string> = {
  Upcoming: 'قادمة',
  Ongoing: 'جارية الآن',
  Completed: 'مكتملة',
  Postponed: 'مؤجلة',
  Cancelled: 'ملغاة',
  Draft: 'مسودة',
};

const PROJECT_STATUS_AR: Record<ProjectStatus, string> = {
  Active: 'قيد التنفيذ',
  Completed: 'مكتمل',
  Planned: 'مخطط له',
};

const ONLINE_COURSE_STATUS_AR: Record<OnlineCourseStatus, string> = {
  'Live Now': 'مباشر الآن',
  Upcoming: 'قادمة قريباً',
  'Recording Available': 'متاح للتسجيل والمراجعة',
  Completed: 'مكتملة',
};

const NEWS_CONTENT_TYPE_AR: Record<string, string> = {
  'Group News': 'أخبار المجموعة',
  'Official Announcement': 'إعلان رسمي',
  'Tech News': 'أخبار تقنية',
  Achievement: 'إنجاز',
  Partnership: 'شراكة',
  Report: 'تقرير',
  Initiative: 'مبادرة',
};

const EVENT_TYPE_AR: Record<string, string> = {
  Conference: 'مؤتمر',
  Conferences: 'مؤتمرات',
  Workshop: 'ورشة عمل',
  Workshops: 'ورش عمل',
  'Training Course': 'دورة تدريبية',
  'Training Courses': 'دورات تدريبية',
  Festival: 'مهرجان',
  Festivals: 'مهرجانات',
  Exhibition: 'معرض',
  Exhibitions: 'معارض',
  Competition: 'مسابقة',
  Competitions: 'مسابقات',
  Seminar: 'ندوة',
  Seminars: 'ندوات',
  'TV Seminar': 'ندوة تلفزيونية',
  'Community Initiative': 'مبادرة مجتمعية',
  'Community Initiatives': 'مبادرات مجتمعية',
  'Tech Event': 'فعالية تقنية',
  'Tech Events': 'فعاليات تقنية',
  Webinar: 'ندوة عبر الإنترنت',
  Tournament: 'بطولة',
  'Sports Festival': 'مهرجان رياضي',
};

const MEDIA_CATEGORY_AR: Record<string, string> = {
  All: 'الكل',
  Conferences: 'مؤتمرات',
  Festivals: 'مهرجانات',
  Training: 'تدريب',
  'Sudan Esports': 'الرياضة الإلكترونية السودانية',
  Leadership: 'القيادة',
  Corporate: 'مؤسسي',
  Exhibitions: 'معارض',
  'Dongola Events': 'فعاليات دنقلا',
  Community: 'مجتمعي',
  Workshops: 'ورش عمل',
  Awareness: 'توعية',
  Media: 'إعلام',
  Sports: 'رياضة',
  Esports: 'رياضة إلكترونية',
  Technology: 'تقنية',
  Education: 'تعليم',
};

const ESPORTS_STATUS_AR: Record<string, string> = {
  Active: 'نشط',
  Ongoing: 'جارٍ',
  Upcoming: 'قادم',
  Completed: 'مكتمل',
  Planned: 'مخطط له',
  Cancelled: 'ملغي',
  Postponed: 'مؤجل',
  Draft: 'مسودة',
  'In Progress': 'قيد التنفيذ',
  Published: 'منشور',
};

const ESPORTS_ENTITY_TYPE_AR: Record<string, string> = {
  board_member: 'عضو مجلس الإدارة',
  tournament: 'بطولة',
  competition: 'مسابقة',
  team: 'فريق',
  participation: 'مشاركة',
};

function translateLookup(value: string | undefined | null, map: Record<string, string>, lang: Language): string {
  const text = (value ?? '').trim();
  if (!text) return '';
  if (lang !== 'ar') return text;
  return map[text] || text;
}

export function translateEventStatus(status: string | undefined | null, lang: Language): string {
  return translateLookup(status, EVENT_STATUS_AR, lang);
}

export function translateProjectStatus(status: string | undefined | null, lang: Language): string {
  return translateLookup(status, PROJECT_STATUS_AR, lang);
}

export function translateOnlineCourseStatus(status: string | undefined | null, lang: Language): string {
  return translateLookup(status, ONLINE_COURSE_STATUS_AR, lang);
}

export function translateNewsContentType(contentType: string | undefined | null, lang: Language): string {
  return translateLookup(contentType, NEWS_CONTENT_TYPE_AR, lang);
}

export function translateEventType(eventType: string | undefined | null, lang: Language): string {
  return translateLookup(eventType, EVENT_TYPE_AR, lang);
}

export function translateMediaCategory(category: string | undefined | null, lang: Language): string {
  return translateLookup(category, MEDIA_CATEGORY_AR, lang);
}

export function translateEsportsStatus(status: string | undefined | null, lang: Language): string {
  return translateLookup(status, ESPORTS_STATUS_AR, lang);
}

export function translateEsportsEntityType(entityType: string | undefined | null, lang: Language): string {
  return translateLookup(entityType, ESPORTS_ENTITY_TYPE_AR, lang);
}

function arabicEpisodesLabel(count: number): string {
  if (count === 1) return 'حلقة واحدة';
  if (count === 2) return 'حلقتان';
  if (count >= 3 && count <= 10) return `${count} حلقات`;
  return `${count} حلقة`;
}

export function translateDurationLabel(label: string | undefined | null, lang: Language): string {
  const text = (label ?? '').trim();
  if (!text || lang !== 'ar') return text;
  return text
    .replace(/(\d+)\s*min\b/gi, (_, n: string) => `${n} دقيقة`)
    .replace(/(\d+)\s*Episodes?\b/gi, (_, n: string) => arabicEpisodesLabel(Number(n)));
}

export function translateTimeLabel(label: string | undefined | null, lang: Language): string {
  const text = (label ?? '').trim();
  if (!text || lang !== 'ar') return text;
  return text.replace(/Sudan\s*Time/gi, 'بتوقيت السودان');
}

const ARABIC_MONTHS = [
  'يناير',
  'فبراير',
  'مارس',
  'أبريل',
  'مايو',
  'يونيو',
  'يوليو',
  'أغسطس',
  'سبتمبر',
  'أكتوبر',
  'نوفمبر',
  'ديسمبر',
];

const ENGLISH_MONTH_INDEX: Record<string, number> = {
  jan: 0,
  january: 0,
  feb: 1,
  february: 1,
  mar: 2,
  march: 2,
  apr: 3,
  april: 3,
  may: 4,
  jun: 5,
  june: 5,
  jul: 6,
  july: 6,
  aug: 7,
  august: 7,
  sep: 8,
  sept: 8,
  september: 8,
  oct: 9,
  october: 9,
  nov: 10,
  november: 10,
  dec: 11,
  december: 11,
};

function monthIndex(token: string): number | null {
  const idx = ENGLISH_MONTH_INDEX[token.toLowerCase()];
  return typeof idx === 'number' ? idx : null;
}

export function translateDateLabel(label: string | undefined | null, lang: Language): string {
  const text = (label ?? '').trim();
  if (!text || lang !== 'ar') return text;

  const iso = text.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (iso) {
    const idx = Number(iso[2]) - 1;
    if (idx >= 0 && idx < 12) {
      return `${Number(iso[3])} ${ARABIC_MONTHS[idx]} ${iso[1]}`;
    }
    return text;
  }

  let match = text.match(
    /^([A-Za-z]+)\.?\s+(\d{1,2})\s*[–—-]\s*(?:([A-Za-z]+)\.?\s+)?(\d{1,2}),?\s*(\d{4})$/,
  );
  if (match) {
    const firstIdx = monthIndex(match[1]);
    const secondIdx = match[3] ? monthIndex(match[3]) : firstIdx;
    if (firstIdx !== null && secondIdx !== null) {
      if (firstIdx === secondIdx) {
        return `${Number(match[2])} – ${Number(match[4])} ${ARABIC_MONTHS[firstIdx]} ${match[5]}`;
      }
      return `${Number(match[2])} ${ARABIC_MONTHS[firstIdx]} – ${Number(match[4])} ${ARABIC_MONTHS[secondIdx]} ${match[5]}`;
    }
  }

  match = text.match(/^([A-Za-z]+)\.?\s+(\d{1,2}),?\s+(\d{4})$/);
  if (match) {
    const idx = monthIndex(match[1]);
    if (idx !== null) return `${Number(match[2])} ${ARABIC_MONTHS[idx]} ${match[3]}`;
  }

  match = text.match(/^([A-Za-z]+)\.?\s+(\d{4})$/);
  if (match) {
    const idx = monthIndex(match[1]);
    if (idx !== null) return `${ARABIC_MONTHS[idx]} ${match[2]}`;
  }

  return text
    .replace(/\b([A-Za-z]+)\b/g, (token) => {
      const idx = monthIndex(token);
      return idx !== null ? ARABIC_MONTHS[idx] : token;
    })
    .replace(/\bSince\b/gi, 'منذ')
    .replace(/\bPresent\b/gi, 'حتى الآن');
}

const AUTHOR_NAME_AR: Record<string, string> = {
  'Eng. Nizar Hassan Hussein': 'م. نزار حسن حسين',
  'Sudan Esports Media Desk': 'المكتب الإعلامي للرياضة الإلكترونية السودانية',
  'MicroLand Media Desk': 'المكتب الإعلامي لمايكرولاند',
  'MicroLand Editorial': 'هيئة تحرير مايكرولاند',
  'MicroLand Group': 'مجموعة مايكرولاند',
  'MicroLand Conferences Office': 'مكتب مؤتمرات مايكرولاند',
  'MicroLand Academic Desk': 'المكتب الأكاديمي لمايكرولاند',
  'Eng. Ismail Babiker · Asdaa Sudania': 'م. إسماعيل بابكر · أصداء سودانية',
  'MicroLand Training Center': 'مركز مايكرولاند للتدريب',
  'MicroLand Archive Team': 'فريق أرشيف مايكرولاند',
};

const AUTHOR_KEYS_BY_LENGTH = Object.keys(AUTHOR_NAME_AR).sort((a, b) => b.length - a.length);

export function translateAuthorName(name: string | undefined | null, lang: Language): string {
  const text = (name ?? '').trim();
  if (!text || lang !== 'ar') return text;
  let out = text;
  for (const key of AUTHOR_KEYS_BY_LENGTH) {
    if (out.includes(key)) {
      out = out.split(key).join(AUTHOR_NAME_AR[key]);
    }
  }
  return out;
}

const NEWS_TAG_AR: Record<string, string> = {
  Leadership: 'القيادة',
  'Sudan Esports': 'الرياضة الإلكترونية السودانية',
  'Republic Championship 2026': 'بطولة الجمهورية 2026',
  Omdurman: 'أم درمان',
  'Sudan Food Expo 2026': 'معرض السودان للأغذية 2026',
  'Khartoum International Fair': 'معرض الخرطوم الدولي',
  'University of Technology': 'جامعة التكنولوجيا',
  'MicroLand Group': 'مجموعة مايكرولاند',
  'Khartoum TV': 'تلفزيون الخرطوم',
  'Sudan Esports League': 'دوري الرياضة الإلكترونية السوداني',
  Academy: 'الأكاديمية',
  'Khartoum State': 'ولاية الخرطوم',
  'Human Development': 'التنمية البشرية',
  Partnerships: 'الشراكات',
  Festival: 'مهرجان',
  Dongola: 'دنقلا',
  'Northern State': 'الولاية الشمالية',
  'Sada Al-Shamal': 'صدى الشمال',
  'Digital Transformation': 'التحول الرقمي',
  Drones: 'الطائرات المسيرة',
  'Technical Sciences': 'العلوم التقنية',
  'MicroLand Nexus': 'منصة مايكرولاند الرقمية',
  Corporate: 'مؤسسي',
  Archive: 'الأرشيف',
  Khartoum: 'الخرطوم',
  'Karary University': 'جامعة كرري',
  Workshops: 'ورش عمل',
  Cybersecurity: 'الأمن السيبراني',
  AI: 'الذكاء الاصطناعي',
  CyberSecurity: 'الأمن السيبراني',
  MicroLand: 'مايكرولاند',
  'Training Courses': 'دورات تدريبية',
  'Computer Fundamentals': 'أساسيات الحاسوب',
  'Ministry of Production': 'وزارة الإنتاج',
  'Smart Dashboards': 'لوحات المعلومات الذكية',
  'Qasr Al-Nada': 'قصر الندى',
  LiqaaAlwafa: 'لقاء الوفاء',
};

export function translateNewsTag(tag: string | undefined | null, lang: Language): string {
  const text = (tag ?? '').trim();
  if (!text || lang !== 'ar') return text;
  if (NEWS_TAG_AR[text]) return NEWS_TAG_AR[text];
  return translateDateLabel(text, lang);
}

const ALL_ADMIN_SECTIONS: AdminSection[] = [
  'overview',
  'esports',
  'event_wizard',
  'events',
  'registrations',
  'add_news',
  'news',
  'media',
  'conferences',
  'speakers',
  'sponsors',
  'team',
  'leadership',
  'projects',
  'domains',
  'partners',
  'messages',
  'audio_courses',
  'audio_registrations',
  'online_courses',
  'training_departments',
  'users',
  'settings',
  'audit',
];

export const ROLE_SECTIONS: Record<AdminRole, AdminSection[]> = {
  'Platform Super Admin': ALL_ADMIN_SECTIONS,
  'Super Admin': ALL_ADMIN_SECTIONS,
  'Micro Land Group Manager': [
    'overview',
    'add_news',
    'news',
    'media',
    'leadership',
    'team',
    'projects',
    'domains',
    'partners',
    'sponsors',
    'messages',
    'audio_courses',
    'audio_registrations',
    'online_courses',
    'training_departments',
  ],
  'Sudan Esports Manager': [
    'overview',
    'esports',
    'event_wizard',
    'events',
    'registrations',
    'audio_courses',
    'audio_registrations',
    'online_courses',
    'add_news',
    'news',
    'media',
  ],
  'Conferences & Events Manager': [
    'overview',
    'event_wizard',
    'events',
    'registrations',
    'audio_courses',
    'audio_registrations',
    'online_courses',
    'conferences',
    'speakers',
    'sponsors',
    'add_news',
    'news',
    'media',
  ],
  'Content Editor': ['overview', 'add_news', 'news', 'media'],
  'Content Manager': [
    'overview',
    'event_wizard',
    'events',
    'registrations',
    'audio_courses',
    'audio_registrations',
    'online_courses',
    'add_news',
    'news',
    'media',
    'conferences',
    'speakers',
    'sponsors',
    'team',
    'leadership',
    'projects',
    'domains',
    'partners',
    'training_departments',
  ],
  'Event Manager': [
    'overview',
    'event_wizard',
    'events',
    'registrations',
    'online_courses',
    'conferences',
    'speakers',
    'sponsors',
    'media',
  ],
  Administrator: [
    'overview',
    'esports',
    'event_wizard',
    'events',
    'registrations',
    'audio_courses',
    'audio_registrations',
    'online_courses',
    'training_departments',
    'add_news',
    'news',
    'media',
    'conferences',
    'speakers',
    'sponsors',
    'team',
    'leadership',
    'projects',
    'domains',
    'partners',
    'messages',
    'settings',
    'audit',
  ],
  Editor: ['overview', 'add_news', 'news', 'media', 'leadership', 'projects', 'domains', 'training_departments'],
  'Media Manager': ['overview', 'media'],
  'Events Manager': ['overview', 'event_wizard', 'events', 'registrations', 'online_courses', 'conferences', 'speakers', 'sponsors'],
  Viewer: ['overview'],
};

const ALL_TRACKS: PortalSection[] = ['micro_land_group', 'sudan_esports', 'micro_land_conferences'];

export const ROLE_ALLOWED_TRACKS: Record<AdminRole, PortalSection[]> = {
  'Platform Super Admin': ALL_TRACKS,
  'Super Admin': ALL_TRACKS,
  Administrator: ALL_TRACKS,
  'Micro Land Group Manager': ['micro_land_group'],
  'Sudan Esports Manager': ['sudan_esports'],
  'Conferences & Events Manager': ['micro_land_conferences'],
  'Content Editor': ALL_TRACKS,
  'Content Manager': ALL_TRACKS,
  'Event Manager': ['micro_land_conferences'],
  'Events Manager': ['micro_land_conferences'],
  Editor: ALL_TRACKS,
  'Media Manager': ALL_TRACKS,
  Viewer: [],
};

export function normalizeRole(role: string | null | undefined): AdminRole | null {
  if (!role) return null;
  if (role in ROLE_SECTIONS) return role as AdminRole;
  const upper = role.trim().toUpperCase().replace(/\s+/g, '_');
  if (upper === 'PLATFORM_SUPER_ADMIN' || upper === 'SUPER_ADMIN') return 'Platform Super Admin';
  if (upper === 'MICRO_LAND_GROUP_MANAGER' || upper === 'GROUP_MANAGER') return 'Micro Land Group Manager';
  if (upper === 'SUDAN_ESPORTS_MANAGER' || upper === 'ESPORTS_MANAGER') return 'Sudan Esports Manager';
  if (upper === 'CONFERENCES_&_EVENTS_MANAGER' || upper === 'CONFERENCES_EVENTS_MANAGER') {
    return 'Conferences & Events Manager';
  }
  if (upper === 'CONTENT_EDITOR') return 'Content Editor';
  if (upper === 'CONTENT_MANAGER') return 'Content Manager';
  if (upper === 'EVENT_MANAGER') return 'Event Manager';
  if (upper === 'ADMINISTRATOR') return 'Administrator';
  if (upper === 'EDITOR') return 'Editor';
  if (upper === 'MEDIA_MANAGER') return 'Media Manager';
  if (upper === 'EVENTS_MANAGER') return 'Events Manager';
  if (upper === 'VIEWER') return 'Viewer';
  return null;
}

export function isSuperAdminRole(role: string | null | undefined): boolean {
  const normalized = normalizeRole(role);
  return normalized === 'Platform Super Admin' || normalized === 'Super Admin';
}

export function getRoleAllowedTracks(role: AdminRole | string | null | undefined): PortalSection[] {
  const normalized = normalizeRole(role);
  if (!normalized) return [];
  return ROLE_ALLOWED_TRACKS[normalized] ?? [];
}

export function getDefaultTrackForRole(role: AdminRole | string | null | undefined): PortalSection {
  const tracks = getRoleAllowedTracks(role);
  return tracks[0] ?? 'micro_land_group';
}

export function canAccessTrack(
  role: AdminRole | string | null | undefined,
  section: PortalSection | undefined | null,
): boolean {
  const normalized = normalizeRole(role);
  if (!normalized) return false;
  const targetSection: PortalSection = section || 'micro_land_group';
  return ROLE_ALLOWED_TRACKS[normalized]?.includes(targetSection) ?? false;
}

export function canAccessSection(role: AdminRole | string | null | undefined, section: AdminSection): boolean {
  const normalized = normalizeRole(role);
  if (!normalized) return false;
  return ROLE_SECTIONS[normalized]?.includes(section) ?? false;
}

export function canEditEventRecord(
  role: AdminRole | string | null | undefined,
  actorId: string | null | undefined,
  event: Pick<CorporateEvent, 'createdBy' | 'section'>,
): boolean {
  const normalized = normalizeRole(role);
  if (!normalized) return false;
  if (normalized === 'Platform Super Admin' || normalized === 'Super Admin' || normalized === 'Administrator') {
    return true;
  }
  if (!canAccessTrack(normalized, event.section || 'micro_land_conferences')) {
    return false;
  }
  if (normalized === 'Content Manager' || normalized === 'Sudan Esports Manager') {
    return true;
  }
  if (
    normalized === 'Conferences & Events Manager' ||
    normalized === 'Event Manager' ||
    normalized === 'Events Manager'
  ) {
    // Legacy records were created with the default 'system' actor before
    // created_by was populated from the authenticated staff account.
    if (!event.createdBy || event.createdBy === 'system' || !actorId) return true;
    return event.createdBy === actorId;
  }
  return false;
}

export function canPublishContent(role: AdminRole | string | null | undefined): boolean {
  const normalized = normalizeRole(role);
  return Boolean(normalized && normalized !== 'Viewer');
}

export function createSlug(input: string, fallbackPrefix = 'item'): string {
  const cleaned = input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 120);
  if (cleaned.length >= 2) {
    return cleaned;
  }
  const randomSuffix = Math.random().toString(36).slice(2, 8);
  return `${fallbackPrefix}-${randomSuffix}`;
}

export function isValidSlug(slug: string): boolean {
  return /^[a-z0-9-]{2,140}$/.test(slug);
}

export function generateTrackingCode(prefix: 'MLN' | 'MSG' | 'AUD' | 'ONL'): string {
  const datePart = new Date().toISOString().slice(2, 10).replace(/-/g, '');
  const randPart = Math.random().toString(36).substring(2, 7).toUpperCase();
  return `${prefix}-${datePart}-${randPart}`;
}

export function sanitizeExternalUrl(url: string | undefined | null): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/')) {
    return trimmed.startsWith('//') ? '' : trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

const CONFERENCE_MEETING_DOMAINS = [
  'meet.google.com',
  'zoom.us',
  'teams.microsoft.com',
  'teams.live.com',
  'webex.com',
  'meet.jit.si',
  'jit.si',
  'whereby.com',
];

export function isConferenceMeetingUrl(url: string | undefined | null): boolean {
  const safe = sanitizeExternalUrl(url);
  if (!safe) return false;
  try {
    const host = new URL(safe).hostname.toLowerCase();
    return CONFERENCE_MEETING_DOMAINS.some((domain) => host === domain || host.endsWith(`.${domain}`));
  } catch {
    return false;
  }
}

export function extractConferenceUrls(text: string | undefined | null): string[] {
  if (!text) return [];
  const found: string[] = [];
  const add = (raw: string | undefined | null) => {
    const cleaned = (raw || '').trim().replace(/[),.;!?]+$/g, '');
    const safe = sanitizeExternalUrl(cleaned);
    if (safe && isConferenceMeetingUrl(safe) && !found.includes(safe)) {
      found.push(safe);
    }
  };
  for (const match of text.matchAll(/<a\b[^>]*href=["']([^"']+)["'][^>]*>/gi)) {
    add(match[1]);
  }
  for (const match of text.matchAll(/https?:\/\/[^\s<>"']+/gi)) {
    add(match[0]);
  }
  return found;
}

export function stripConferenceLinks(text: string | undefined | null): string {
  if (!text) return '';
  const lines = text.split(/\r?\n/);
  const kept: string[] = [];
  for (const originalLine of lines) {
    let line = originalLine;
    const hadConferenceLink =
      extractConferenceUrls(originalLine).length > 0;
    if (hadConferenceLink) {
      line = line.replace(/<a\b[^>]*href=["']([^"']+)["'][^>]*>[\s\S]*?<\/a>/gi, (full, href) =>
        isConferenceMeetingUrl(href) ? '' : full,
      );
      line = line.replace(/https?:\/\/[^\s<>"']+/gi, (raw) =>
        isConferenceMeetingUrl(raw.replace(/[),.;!?]+$/g, '')) ? '' : raw,
      );
      line = line.replace(/[ \t]{2,}/g, ' ').trim();
      const markerOnly = line
        .replace(/rehearsal\s*link/gi, '')
        .replace(/رابط\s*(?:البروفة|المؤتمر|الاجتماع|البث|الدخول)/g, '')
        .replace(/conference\s*link|join\s*link|meeting\s*link/gi, '');
      const hasReadableContent = /[A-Za-z0-9\u0600-\u06FF]/.test(markerOnly);
      if (!hasReadableContent) {
        continue;
      }
    }
    kept.push(line.replace(/[ \t]+$/g, ''));
  }
  return kept.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

export function resolveEventConferenceLink(event: {
  livestreamUrl?: string;
  descriptionEn?: string;
  descriptionAr?: string;
}): string {
  const direct = sanitizeExternalUrl(event.livestreamUrl);
  if (direct) return direct;
  const fromDescription = [
    ...extractConferenceUrls(event.descriptionAr),
    ...extractConferenceUrls(event.descriptionEn),
  ];
  return fromDescription[0] || '';
}

export function generateConferenceRoomLink(eventSlug?: string, token?: string): string {
  const slugPart =
    (eventSlug || 'conference')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 32) || 'conference';
  let suffix = '';
  if (token) {
    suffix = token.replace(/[^a-zA-Z0-9]/g, '').slice(0, 12);
  } else {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
    const bytes = new Uint8Array(10);
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      crypto.getRandomValues(bytes);
    } else {
      for (let i = 0; i < bytes.length; i += 1) bytes[i] = Math.floor(Math.random() * 256);
    }
    suffix = Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
  }
  return `https://meet.jit.si/MicroLand-${slugPart}-${suffix}`;
}

export function buildSocialShareUrls(targetUrl: string, title: string): {
  whatsapp: string;
  facebook: string;
} {
  const safeUrl = sanitizeExternalUrl(targetUrl) || 'https://microland-nexus.org';
  const encodedUrl = encodeURIComponent(safeUrl);
  const encodedText = encodeURIComponent(`${title}\n${safeUrl}`);
  return {
    whatsapp: `https://wa.me/?text=${encodedText}`,
    facebook: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`,
  };
}

export function neutralizeCsvCell(value: unknown): string {
  const str = String(value ?? '').replace(/\r?\n/g, ' ');
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  const escaped = safe.replace(/"/g, '""');
  return `"${escaped}"`;
}

export function buildRegistrationsCsv(registrations: EventRegistration[]): string {
  const headers = [
    'Registration Code',
    'Event',
    'Full Name',
    'Email',
    'Phone',
    'Organization',
    'Status',
    'Notes',
  ];
  const rows = registrations.map((r) =>
    [
      r.registrationCode,
      r.eventTitle,
      r.fullName,
      r.email,
      r.phone,
      r.organization,
      r.status,
      r.notes,
    ]
      .map(neutralizeCsvCell)
      .join(','),
  );
  return [headers.map(neutralizeCsvCell).join(','), ...rows].join('\n');
}

export function buildAudioRegistrationsCsv(
  registrations: Array<{
    registrationCode: string;
    fullName: string;
    email: string;
    phone: string;
    city?: string;
    organization?: string;
    courseInterest: string;
    status: string;
    approvalStatus?: string;
    notes?: string;
    createdAt?: string;
  }>,
): string {
  const headers = [
    'Registration Code',
    'Full Name',
    'Email',
    'Phone',
    'City',
    'Organization',
    'Course Interest',
    'Status',
    'Approval Status',
    'Notes',
    'Created At',
  ];
  const rows = registrations.map((r) =>
    [
      r.registrationCode,
      r.fullName,
      r.email,
      r.phone,
      r.city || '',
      r.organization || '',
      r.courseInterest,
      r.status,
      r.approvalStatus || '',
      r.notes || '',
      r.createdAt || '',
    ]
      .map(neutralizeCsvCell)
      .join(','),
  );
  return [headers.map(neutralizeCsvCell).join(','), ...rows].join('\n');
}

export function buildOnlineRegistrationsCsv(
  registrations: Array<{
    registrationCode: string;
    platform: string;
    courseTitle: string;
    fullName: string;
    email: string;
    phone: string;
    city?: string;
    organization?: string;
    status: string;
    notes?: string;
    createdAt?: string;
  }>,
): string {
  const headers = [
    'Registration Code',
    'Platform',
    'Course Title',
    'Full Name',
    'Email',
    'Phone',
    'City',
    'Organization',
    'Status',
    'Notes',
    'Created At',
  ];
  const rows = registrations.map((r) =>
    [
      r.registrationCode,
      r.platform,
      r.courseTitle,
      r.fullName,
      r.email,
      r.phone,
      r.city || '',
      r.organization || '',
      r.status,
      r.notes || '',
      r.createdAt || '',
    ]
      .map(neutralizeCsvCell)
      .join(','),
  );
  return [headers.map(neutralizeCsvCell).join(','), ...rows].join('\n');
}

export function isNewsPubliclyVisible(article: NewsArticle, nowIso = new Date().toISOString()): boolean {
  if (article.deletedAt) return false;
  if (article.isHidden) return false;
  if (article.status === 'Published') return true;
  if (article.status === 'Scheduled' && article.scheduledAt) {
    return article.scheduledAt <= nowIso;
  }
  return false;
}

export function isEventPubliclyVisible(ev: CorporateEvent, nowIso = new Date().toISOString()): boolean {
  if (ev.deletedAt) return false;
  if (ev.isHidden) return false;
  if (ev.status === 'Draft') return false;
  if (ev.scheduledAt && ev.scheduledAt > nowIso) return false;
  return true;
}

export function filterNewsArticles(
  articles: NewsArticle[],
  options: {
    query?: string;
    contentType?: string;
    section?: PortalSection | 'All';
    includeNonPublished?: boolean;
    nowIso?: string;
  },
): NewsArticle[] {
  const q = (options.query ?? '').trim().toLowerCase();
  return articles.filter((item) => {
    if (!options.includeNonPublished && !isNewsPubliclyVisible(item, options.nowIso)) {
      return false;
    }
    if (item.deletedAt && !options.includeNonPublished) {
      return false;
    }
    if (options.section && options.section !== 'All' && (item.section || 'micro_land_group') !== options.section) {
      return false;
    }
    if (options.contentType && options.contentType !== 'All' && item.contentType !== options.contentType) {
      return false;
    }
    if (!q) return true;
    return (
      item.titleEn.toLowerCase().includes(q) ||
      item.titleAr.toLowerCase().includes(q) ||
      item.subtitleEn.toLowerCase().includes(q) ||
      item.subtitleAr.toLowerCase().includes(q) ||
      item.categoryEn.toLowerCase().includes(q) ||
      item.categoryAr.toLowerCase().includes(q)
    );
  });
}

export function filterEvents(
  events: CorporateEvent[],
  options: {
    query?: string;
    status?: string;
    eventType?: string;
    categorySlug?: string;
    section?: PortalSection | 'All';
    archiveOnly?: boolean;
    upcomingOnly?: boolean;
    conferencesOnly?: boolean;
    includeHidden?: boolean;
    nowIso?: string;
  },
): CorporateEvent[] {
  const q = (options.query ?? '').trim().toLowerCase();
  return events.filter((ev) => {
    if (!options.includeHidden && !isEventPubliclyVisible(ev, options.nowIso)) {
      return false;
    }
    if (options.section && options.section !== 'All' && (ev.section || 'micro_land_conferences') !== options.section) {
      return false;
    }
    if (options.conferencesOnly && !ev.isConference && ev.categorySlug !== 'conferences' && ev.eventType !== 'Conference') {
      return false;
    }
    if (options.upcomingOnly && ev.status !== 'Upcoming' && ev.status !== 'Ongoing' && ev.status !== 'Postponed') {
      return false;
    }
    if (options.archiveOnly && ev.status !== 'Completed' && ev.status !== 'Cancelled') {
      return false;
    }
    if (options.status && options.status !== 'All' && ev.status !== options.status) {
      return false;
    }
    if (options.categorySlug && options.categorySlug !== 'All' && ev.categorySlug !== options.categorySlug) {
      return false;
    }
    if (options.eventType && options.eventType !== 'All' && ev.eventType !== options.eventType) {
      return false;
    }
    if (!q) return true;
    return (
      ev.titleEn.toLowerCase().includes(q) ||
      ev.titleAr.toLowerCase().includes(q) ||
      ev.descriptionEn.toLowerCase().includes(q) ||
      ev.descriptionAr.toLowerCase().includes(q) ||
      ev.locationEn.toLowerCase().includes(q) ||
      ev.locationAr.toLowerCase().includes(q)
    );
  });
}

export function searchPlatformContent(
  events: CorporateEvent[],
  news: NewsArticle[],
  query: string,
  esportsEntities: EsportsEntityItem[] = [],
): { events: CorporateEvent[]; news: NewsArticle[]; esports: EsportsEntityItem[] } {
  const q = query.trim();
  const qLower = q.toLowerCase();
  if (!q) return { events: [], news: [], esports: [] };
  return {
    events: filterEvents(events, { query: q }),
    news: filterNewsArticles(news, { query: q }),
    esports: esportsEntities.filter(
      (item) =>
        item.isPublished &&
        !item.deletedAt &&
        (item.titleEn.toLowerCase().includes(qLower) ||
          item.titleAr.toLowerCase().includes(qLower) ||
          item.detailsEn.toLowerCase().includes(qLower) ||
          item.detailsAr.toLowerCase().includes(qLower)),
    ),
  };
}

export const portalSectionSchema = z.enum(['micro_land_group', 'sudan_esports', 'micro_land_conferences']);

export const contactFormSchema = z.object({
  section: portalSectionSchema.optional().default('micro_land_group'),
  fullName: z.string().trim().min(2).max(140),
  email: z.string().trim().email().max(160),
  phone: z.string().trim().max(40).optional().default(''),
  organization: z.string().trim().max(160).optional().default(''),
  messageType: z.enum([
    'General Inquiry',
    'Collaboration Request',
    'Strategic Partnership',
    'Service Request',
    'Participation Invitation',
    'Media Inquiry',
    'Feedback',
  ]),
  subject: z.string().trim().min(3).max(220),
  details: z.string().trim().min(10).max(5000),
});

export const registrationFormSchema = z.object({
  eventId: z.string().trim().min(1).max(128),
  eventTitle: z.string().trim().min(2).max(220),
  section: portalSectionSchema.optional(),
  fullName: z.string().trim().min(2).max(140),
  email: z.string().trim().email().max(160),
  phone: z.string().trim().min(5).max(40),
  organization: z.string().trim().max(160).optional().default(''),
  notes: z.string().trim().max(1000).optional().default(''),
});

export const audioCourseRegistrationSchema = z.object({
  fullName: z.string().trim().min(2).max(140),
  email: z.string().trim().email().max(160),
  phone: z.string().trim().min(5).max(40),
  organization: z.string().trim().max(160).optional().default(''),
  city: z.string().trim().max(120).optional().default(''),
  courseId: z.string().trim().min(1).max(160),
  courseInterest: z.string().trim().min(2).max(160),
  notes: z.string().trim().max(1000).optional().default(''),
});

export const AUDIO_REGISTRANT_PASSWORD_MIN_LENGTH = 6;

export const audioRegistrantLoginSchema = z.object({
  identifier: z.string().trim().min(3).max(160),
  password: z.string().min(1).max(128),
});

export function sanitizeMeetingUrl(url: string | undefined | null): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return '';
    return parsed.toString();
  } catch {
    return '';
  }
}

export const onlineCourseSchema = z.object({
  id: z.string().trim().max(128).optional(),
  code: z.string().trim().min(2).max(32).optional().default('ONL-01'),
  platform: z.enum(['Google Meet', 'Zoom']),
  titleEn: z.string().trim().min(2).max(220),
  titleAr: z.string().trim().min(2).max(220),
  categoryEn: z.string().trim().min(2).max(120).optional().default('Technology & Training'),
  categoryAr: z.string().trim().min(2).max(120).optional().default('التقنية والتدريب'),
  instructorEn: z.string().trim().min(2).max(160),
  instructorAr: z.string().trim().min(2).max(160),
  entityEn: z.string().trim().max(200).optional().default('MicroLand Group'),
  entityAr: z.string().trim().max(200).optional().default('مجموعة مايكرولاند'),
  sessionDate: z.string().trim().min(4).max(60),
  timeLabel: z.string().trim().min(2).max(120),
  durationHours: z.number().min(0.5).max(120).optional().default(2),
  summaryEn: z.string().trim().min(5).max(2000),
  summaryAr: z.string().trim().min(5).max(2000),
  topicsEn: z.array(z.string().trim().max(240)).max(20).optional().default([]),
  topicsAr: z.array(z.string().trim().max(240)).max(20).optional().default([]),
  meetingUrl: z
    .string()
    .trim()
    .max(500)
    .optional()
    .default('')
    .refine((val) => !val || Boolean(sanitizeMeetingUrl(val)), {
      message: 'Meeting URL must be a valid https:// link.',
    }),
  meetingPasscode: z.string().trim().max(80).optional().default(''),
  status: z.enum(['Live Now', 'Upcoming', 'Recording Available', 'Completed']).optional().default('Upcoming'),
  isHidden: z.boolean().optional().default(false),
});

export const onlineCourseRegistrationSchema = z.object({
  courseId: z.string().trim().min(2).max(128),
  courseTitle: z.string().trim().min(2).max(220),
  platform: z.enum(['Google Meet', 'Zoom']),
  fullName: z.string().trim().min(2).max(140),
  email: z.string().trim().email().max(160),
  phone: z.string().trim().min(5).max(40),
  organization: z.string().trim().max(160).optional().default(''),
  city: z.string().trim().max(120).optional().default(''),
  notes: z.string().trim().max(1000).optional().default(''),
});

export const esportsProfileSchema = z.object({
  federationNameEn: z.string().trim().min(2).max(200),
  federationNameAr: z.string().trim().min(2).max(200),
  overviewEn: z.string().trim().min(10).max(6000),
  overviewAr: z.string().trim().min(10).max(6000),
  visionEn: z.string().trim().max(2000).optional().default(''),
  visionAr: z.string().trim().max(2000).optional().default(''),
  missionEn: z.string().trim().max(2000).optional().default(''),
  missionAr: z.string().trim().max(2000).optional().default(''),
  presidentNameEn: z.string().trim().max(200).optional().default(''),
  presidentNameAr: z.string().trim().max(200).optional().default(''),
  presidentTitleEn: z.string().trim().max(200).optional().default(''),
  presidentTitleAr: z.string().trim().max(200).optional().default(''),
  presidentBioEn: z.string().trim().max(4000).optional().default(''),
  presidentBioAr: z.string().trim().max(4000).optional().default(''),
  presidentPhoto: z.string().trim().max(600).optional().default(''),
  statusNoteEn: z.string().trim().max(1000).optional().default(''),
  statusNoteAr: z.string().trim().max(1000).optional().default(''),
});

export const esportsEntitySchema = z.object({
  id: z.string().trim().max(128).optional(),
  entityType: z.enum(['board_member', 'tournament', 'competition', 'team', 'participation']),
  titleEn: z.string().trim().min(2).max(220),
  titleAr: z.string().trim().min(2).max(220),
  subtitleEn: z.string().trim().max(220).optional().default(''),
  subtitleAr: z.string().trim().max(220).optional().default(''),
  period: z.string().trim().max(80).optional().default(''),
  status: z.string().trim().min(1).max(60).default('Active'),
  detailsEn: z.string().trim().max(4000).optional().default(''),
  detailsAr: z.string().trim().max(4000).optional().default(''),
  imageUrl: z.string().trim().max(600).optional().default(''),
  metadata: z.record(z.string(), z.string()).optional().default({}),
  displayOrder: z.number().int().min(0).max(9999).optional().default(1),
  isPublished: z.boolean().optional().default(true),
});

export const subscriberSchema = z.object({
  email: z.string().trim().email().max(160),
  locale: z.enum(['en', 'ar']),
});

export const strongPasswordSchema = z
  .string()
  .min(10, 'Password must be at least 10 characters.')
  .max(128)
  .regex(/[A-Z]/, 'Include at least one uppercase letter.')
  .regex(/[a-z]/, 'Include at least one lowercase letter.')
  .regex(/[0-9]/, 'Include at least one digit.');

export interface InlineSegment {
  text: string;
  bold: boolean;
}

export type ContentBlock =
  | { type: 'paragraph'; segments: InlineSegment[] }
  | { type: 'list'; items: InlineSegment[][] };

export function parseInlineBold(input: string): InlineSegment[] {
  const parts = input.split(/(\*\*[^*]+\*\*)/g).filter(Boolean);
  return parts.map((part) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return { text: part.slice(2, -2), bold: true };
    }
    return { text: part, bold: false };
  });
}

export function parseStructuredContent(content: string): ContentBlock[] {
  const blocks = content
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean);

  return blocks.map((block) => {
    const lines = block
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    const isList = lines.length > 0 && lines.every((l) => l.startsWith('- '));
    if (isList) {
      return {
        type: 'list',
        items: lines.map((l) => parseInlineBold(l.slice(2).trim())),
      };
    }
    return {
      type: 'paragraph',
      segments: parseInlineBold(lines.join(' ')),
    };
  });
}

export function isAbortError(error: unknown): boolean {
  if (!error) return false;
  const record = error as { name?: unknown; code?: unknown; message?: unknown };
  if (record.name === 'AbortError') return true;
  if (record.code === 'aborted' || record.code === 'cancelled' || record.code === 'ABORT_ERR') {
    return true;
  }
  const msg = (error instanceof Error ? error.message : String(error)).toLowerCase();
  return (
    msg.includes('aborterror') ||
    msg.includes('the user aborted a request') ||
    msg.includes('the operation was aborted') ||
    msg.includes('signal is aborted') ||
    msg.includes('request was aborted') ||
    msg.includes('transaction was aborted') ||
    msg.includes('fetch is aborted')
  );
}

export function isFirestoreOfflineError(error: unknown): boolean {
  const code = (error as { code?: unknown } | null)?.code;
  if (code === 'unavailable') return true;
  const msg = (error instanceof Error ? error.message : String(error ?? '')).toLowerCase();
  return (
    msg.includes('client is offline') ||
    msg.includes('could not reach cloud firestore backend') ||
    msg.includes('network error') ||
    msg.includes('failed to get document because the client is offline')
  );
}
