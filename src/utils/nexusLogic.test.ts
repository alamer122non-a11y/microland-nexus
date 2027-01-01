import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EVENT_CATEGORIES,
  GROUP_ENTITY_SECTORS,
  PORTAL_SECTIONS,
  audioCourseRegistrationSchema,
  audioRegistrantLoginSchema,
  buildAudioRegistrationsCsv,
  buildOnlineRegistrationsCsv,
  buildRegistrationsCsv,
  buildSocialShareUrls,
  canAccessSection,
  canAccessTrack,
  canEditEventRecord,
  contactFormSchema,
  createSlug,
  esportsEntitySchema,
  esportsProfileSchema,
  extractConferenceUrls,
  filterEvents,
  filterNewsArticles,
  generateConferenceRoomLink,
  generateTrackingCode,
  getDefaultTrackForRole,
  getGroupEntitiesForTrack,
  getRoleAllowedTracks,
  isAbortError,
  isConferenceMeetingUrl,
  isEventPubliclyVisible,
  isFirestoreOfflineError,
  isSuperAdminRole,
  isValidSlug,
  neutralizeCsvCell,
  normalizeRole,
  onlineCourseRegistrationSchema,
  onlineCourseSchema,
  parseStructuredContent,
  registrationFormSchema,
  resolveEventConferenceLink,
  resolveTrainingCenterDepartments,
  sanitizeExternalUrl,
  sanitizeMeetingUrl,
  searchPlatformContent,
  stripConferenceLinks,
  strongPasswordSchema,
  TRAINING_CENTER_DEPARTMENTS,
  translateAuthorName,
  translateDateLabel,
  translateDurationLabel,
  translateEsportsEntityType,
  translateEventStatus,
  translateEventType,
  translateMediaCategory,
  translateNewsContentType,
  translateNewsTag,
  translateProjectStatus,
  translateTimeLabel,
} from './nexusLogic';
import { INITIAL_ONLINE_COURSES, MICROLAND_GROUP_ENTITIES } from '../../server/bootstrapSeed';
import { isCourseResourceDownloadAllowed } from './courseMedia';
import type { CorporateEvent, EsportsEntityItem, NewsArticle } from '../types/nexus';

test('RBAC permissions enforce least privilege across admin roles', () => {
  assert.equal(canAccessSection('Super Admin', 'users'), true);
  assert.equal(canAccessSection('Super Admin', 'settings'), true);
  assert.equal(canAccessSection('Editor', 'news'), true);
  assert.equal(canAccessSection('Editor', 'users'), false);
  assert.equal(canAccessSection('Editor', 'messages'), false);
  assert.equal(canAccessSection('Media Manager', 'media'), true);
  assert.equal(canAccessSection('Media Manager', 'events'), false);
  assert.equal(canAccessSection('Events Manager', 'events'), true);
  assert.equal(canAccessSection('Viewer', 'overview'), true);
  assert.equal(canAccessSection('Viewer', 'news'), false);
  assert.equal(canAccessSection(null, 'overview'), false);
});

test('createSlug produces clean lowercase SEO slugs and falls back cleanly for non-ASCII input', () => {
  assert.equal(createSlug('MicroLand AI Summit 2026!'), 'microland-ai-summit-2026');
  assert.equal(isValidSlug('microland-ai-summit-2026'), true);
  const arabicFallback = createSlug('قمة مايكرولاند للتكنولوجيا', 'news');
  assert.equal(isValidSlug(arabicFallback), true);
  assert.equal(arabicFallback.startsWith('news-'), true);
});

test('sanitizeExternalUrl blocks dangerous schemes and allows safe URLs', () => {
  assert.equal(sanitizeExternalUrl('javascript:alert(1)'), '');
  assert.equal(sanitizeExternalUrl('data:text/html,<script>alert(1)</script>'), '');
  assert.equal(sanitizeExternalUrl('//evil.example.com'), '');
  assert.equal(sanitizeExternalUrl('https://microland.group/projects'), 'https://microland.group/projects');
  assert.equal(sanitizeExternalUrl('/uploads/photo.jpg'), '/uploads/photo.jpg');
});

test('CSV export neutralizes spreadsheet formula injection', () => {
  assert.equal(neutralizeCsvCell('=CMD("calc")'), '"\'=CMD(""calc"")"');
  const csv = buildRegistrationsCsv([
    {
      id: 'reg-1',
      eventId: 'ev-1',
      eventTitle: 'Nexus Summit',
      registrationCode: 'MLN-261125-ABC12',
      fullName: '+Malicious Name',
      email: 'guest@example.com',
      phone: '+966500000000',
      organization: 'Acme Corp',
      notes: 'VIP guest',
      status: 'Confirmed',
    },
  ]);
  const lines = csv.split('\n');
  assert.equal(lines.length, 2);
  assert.equal(lines[1].includes('"\'+Malicious Name"'), true);
});

test('tracking and registration codes follow expected format', () => {
  const regCode = generateTrackingCode('MLN');
  const msgCode = generateTrackingCode('MSG');
  assert.match(regCode, /^MLN-\d{6}-[A-Z0-9]{5}$/);
  assert.match(msgCode, /^MSG-\d{6}-[A-Z0-9]{5}$/);
});

test('newsroom and event filters isolate published content and query matches', () => {
  const articles: NewsArticle[] = [
    {
      id: 'n1',
      slug: 'ai-grid-launch',
      titleEn: 'AI Infrastructure Grid Launch',
      titleAr: 'إطلاق شبكة الذكاء الاصطناعي',
      subtitleEn: 'Enterprise compute rollout',
      subtitleAr: 'نشر الحوسبة المؤسسية',
      contentEn: 'Full details',
      contentAr: 'التفاصيل الكاملة',
      contentType: 'Tech News',
      categoryEn: 'AI',
      categoryAr: 'الذكاء الاصطناعي',
      coverImage: '/img.jpg',
      authorName: 'MicroLand Editorial',
      status: 'Published',
      publishedAt: '2026-11-01',
    },
    {
      id: 'n2',
      slug: 'internal-draft',
      titleEn: 'Draft Internal Memo',
      titleAr: 'مسودة داخلية',
      subtitleEn: 'Hidden',
      subtitleAr: 'مخفي',
      contentEn: 'Draft text',
      contentAr: 'نص مسودة',
      contentType: 'Group News',
      categoryEn: 'Corporate',
      categoryAr: 'المجموعة',
      coverImage: '/img.jpg',
      authorName: 'Admin',
      status: 'Draft',
      publishedAt: '2026-11-02',
    },
  ];

  const publicOnly = filterNewsArticles(articles, { query: '' });
  assert.equal(publicOnly.length, 1);
  assert.equal(publicOnly[0].id, 'n1');

  const adminAll = filterNewsArticles(articles, { includeNonPublished: true, query: 'draft' });
  assert.equal(adminAll.length, 1);
  assert.equal(adminAll[0].id, 'n2');

  const events: CorporateEvent[] = [
    {
      id: 'e1',
      slug: 'summit-2026',
      titleEn: 'MicroLand Tech Summit',
      titleAr: 'قمة مايكرولاند التقنية',
      descriptionEn: 'Annual summit',
      descriptionAr: 'القمة السنوية',
      eventType: 'Conference',
      coverImage: '/ev.jpg',
      eventDate: '2026-12-15',
      startTime: '09:00',
      endTime: '17:00',
      locationEn: 'Riyadh Tech Hub',
      locationAr: 'مركز الرياض للتقنية',
      organizerEn: 'MicroLand Group',
      organizerAr: 'مجموعة مايكرولاند',
      capacity: 400,
      status: 'Upcoming',
    },
  ];
  assert.equal(filterEvents(events, { status: 'Upcoming', query: 'riyadh' }).length, 1);
  assert.equal(filterEvents(events, { status: 'Completed' }).length, 0);
});

test('Zod schemas reject malformed contact and registration payloads', () => {
  const badContact = contactFormSchema.safeParse({
    fullName: 'A',
    email: 'not-an-email',
    messageType: 'General Inquiry',
    subject: 'Hi',
    details: 'Too short',
  });
  assert.equal(badContact.success, false);

  const goodReg = registrationFormSchema.safeParse({
    eventId: 'ev-nexus-2026',
    eventTitle: 'MicroLand Nexus Summit',
    fullName: 'Tariq Al-Mansoor',
    email: 'tariq@enterprise.org',
    phone: '+966551234567',
    organization: 'Horizon Systems',
  });
  assert.equal(goodReg.success, true);
});

test('CSV export neutralizes tab and carriage-return formula triggers', () => {
  assert.equal(neutralizeCsvCell('\t=SUM(A1:A2)'), '"\'\t=SUM(A1:A2)"');
  assert.equal(neutralizeCsvCell('@HYPERLINK("http://evil")'), '"\'@HYPERLINK(""http://evil"")"');
});

test('parseStructuredContent renders paragraphs, bold segments, and bullet lists safely', () => {
  const blocks = parseStructuredContent(
    'First **Key Point** paragraph.\n\n- **Item 1** detail\n- Item 2 detail',
  );
  assert.equal(blocks.length, 2);
  assert.equal(blocks[0].type, 'paragraph');
  if (blocks[0].type === 'paragraph') {
    assert.deepEqual(blocks[0].segments, [
      { text: 'First ', bold: false },
      { text: 'Key Point', bold: true },
      { text: ' paragraph.', bold: false },
    ]);
  }
  assert.equal(blocks[1].type, 'list');
  if (blocks[1].type === 'list') {
    assert.equal(blocks[1].items.length, 2);
    assert.equal(blocks[1].items[0][0].bold, true);
    assert.equal(blocks[1].items[0][0].text, 'Item 1');
  }
});

test('isFirestoreOfflineError distinguishes offline network errors from permission errors', () => {
  assert.equal(
    isFirestoreOfflineError(new Error('Failed to get document because the client is offline.')),
    true,
  );
  assert.equal(isFirestoreOfflineError({ code: 'unavailable', message: 'Network unavailable' }), true);
  assert.equal(
    isFirestoreOfflineError({ code: 'permission-denied', message: 'Missing or insufficient permissions.' }),
    false,
  );
});

test('3-tier RBAC separates Super Admin, Content Manager, and Event Manager + ownership rules', () => {
  assert.equal(canAccessSection('Super Admin', 'users'), true);
  assert.equal(canAccessSection('Super Admin', 'audit'), true);
  assert.equal(canAccessSection('Content Manager', 'users'), false);
  assert.equal(canAccessSection('Content Manager', 'audit'), false);
  assert.equal(canAccessSection('Content Manager', 'leadership'), true);
  assert.equal(canAccessSection('Event Manager', 'event_wizard'), true);
  assert.equal(canAccessSection('Event Manager', 'events'), true);
  assert.equal(canAccessSection('Event Manager', 'news'), false);
  assert.equal(canAccessSection('Event Manager', 'users'), false);

  assert.equal(canEditEventRecord('Event Manager', 'usr-1', { createdBy: 'usr-1' }), true);
  assert.equal(canEditEventRecord('Event Manager', 'usr-1', { createdBy: 'usr-2' }), false);
  assert.equal(canEditEventRecord('Content Manager', 'usr-3', { createdBy: 'usr-2' }), true);
  assert.equal(canEditEventRecord('Super Admin', 'usr-4', { createdBy: 'usr-2' }), true);
});

test('EVENT_CATEGORIES includes all 9 categories and filterEvents respects archive, hidden, schedule, and conference filters', () => {
  assert.equal(EVENT_CATEGORIES.length, 9);

  const sampleEvents: CorporateEvent[] = [
    {
      id: 'c1',
      slug: 'dt-2024',
      titleEn: 'MicroLand Digital Transformation Conference',
      titleAr: 'مؤتمر مايكرولاند للتحول الرقمي',
      descriptionEn: 'Conf',
      descriptionAr: 'مؤتمر',
      eventType: 'Conference',
      categorySlug: 'conferences',
      isConference: true,
      coverImage: '/a.jpg',
      eventDate: '2024-08-15',
      startTime: '09:00',
      endTime: '17:00',
      locationEn: 'Khartoum',
      locationAr: 'الخرطوم',
      organizerEn: 'MicroLand',
      organizerAr: 'مايكرولاند',
      capacity: 300,
      status: 'Completed',
    },
    {
      id: 'w1',
      slug: 'hidden-workshop',
      titleEn: 'Hidden Workshop',
      titleAr: 'ورشة مخفية',
      descriptionEn: 'Hidden',
      descriptionAr: 'مخفي',
      eventType: 'Workshop',
      categorySlug: 'workshops',
      coverImage: '/b.jpg',
      eventDate: '2026-12-01',
      startTime: '10:00',
      endTime: '14:00',
      locationEn: 'Lab',
      locationAr: 'معمل',
      organizerEn: 'MicroLand',
      organizerAr: 'مايكرولاند',
      capacity: 30,
      status: 'Upcoming',
      isHidden: true,
    },
    {
      id: 'w2',
      slug: 'future-scheduled',
      titleEn: 'Scheduled Summit',
      titleAr: 'قمة مجدولة',
      descriptionEn: 'Future',
      descriptionAr: 'مستقبلي',
      eventType: 'Workshop',
      categorySlug: 'workshops',
      coverImage: '/c.jpg',
      eventDate: '2027-02-01',
      startTime: '10:00',
      endTime: '14:00',
      locationEn: 'Hub',
      locationAr: 'مركز',
      organizerEn: 'MicroLand',
      organizerAr: 'مايكرولاند',
      capacity: 50,
      status: 'Upcoming',
      scheduledAt: '2027-01-01T00:00:00.000Z',
    },
  ];

  assert.equal(isEventPubliclyVisible(sampleEvents[0], '2026-11-01T00:00:00.000Z'), true);
  assert.equal(isEventPubliclyVisible(sampleEvents[1], '2026-11-01T00:00:00.000Z'), false);
  assert.equal(isEventPubliclyVisible(sampleEvents[2], '2026-11-01T00:00:00.000Z'), false);

  assert.equal(filterEvents(sampleEvents, { archiveOnly: true }).length, 1);
  assert.equal(filterEvents(sampleEvents, { conferencesOnly: true }).length, 1);
  assert.equal(filterEvents(sampleEvents, { includeHidden: true, categorySlug: 'workshops' }).length, 2);
});

test('searchPlatformContent searches across both public events and news and buildSocialShareUrls generates safe share links', () => {
  const res = searchPlatformContent(
    [
      {
        id: 'e1',
        slug: 'drone-2026',
        titleEn: 'MicroLand Drones Forum',
        titleAr: 'مؤتمر مايكرولاند لطائرات الدرون',
        descriptionEn: 'Peaceful civil UAV',
        descriptionAr: 'الأغراض السلمية',
        eventType: 'Conference',
        coverImage: '/a.jpg',
        eventDate: '2026-01-20',
        startTime: '09:00',
        endTime: '17:00',
        locationEn: 'Hub',
        locationAr: 'المركز',
        organizerEn: 'MicroLand',
        organizerAr: 'مايكرولاند',
        capacity: 200,
        status: 'Completed',
      },
    ],
    [
      {
        id: 'n1',
        slug: 'drone-press',
        titleEn: 'Drone Conference Highlights',
        titleAr: 'تغطية مؤتمر الدرون',
        subtitleEn: 'Summary',
        subtitleAr: 'ملخص',
        contentEn: 'Details',
        contentAr: 'تفاصيل',
        contentType: 'Tech News',
        categoryEn: 'Tech',
        categoryAr: 'تقنية',
        coverImage: '/a.jpg',
        authorName: 'MicroLand',
        status: 'Published',
        publishedAt: '2026-01-22',
      },
    ],
    'drone',
  );
  assert.equal(res.events.length, 1);
  assert.equal(res.news.length, 1);

  const share = buildSocialShareUrls('https://microland-nexus.org/events/drone-2026', 'Drone Conf');
  assert.equal(share.whatsapp.startsWith('https://wa.me/?text='), true);
  assert.equal(share.facebook.startsWith('https://www.facebook.com/sharer/sharer.php?u='), true);

  assert.equal(strongPasswordSchema.safeParse('weak').success, false);
  assert.equal(strongPasswordSchema.safeParse('MicroLand#2026').success, true);
});

test('5-role unified RBAC enforces strict institutional track isolation and normalization', () => {
  assert.equal(PORTAL_SECTIONS.length, 3);
  assert.equal(isSuperAdminRole('Platform Super Admin'), true);
  assert.equal(isSuperAdminRole('Super Admin'), true);
  assert.equal(isSuperAdminRole('Sudan Esports Manager'), false);

  assert.equal(normalizeRole('SUDAN_ESPORTS_MANAGER'), 'Sudan Esports Manager');
  assert.equal(normalizeRole('CONFERENCES_EVENTS_MANAGER'), 'Conferences & Events Manager');
  assert.equal(normalizeRole('MICRO_LAND_GROUP_MANAGER'), 'Micro Land Group Manager');
  assert.equal(normalizeRole('CONTENT_EDITOR'), 'Content Editor');

  // Track isolation
  assert.deepEqual(getRoleAllowedTracks('Micro Land Group Manager'), ['micro_land_group']);
  assert.deepEqual(getRoleAllowedTracks('Sudan Esports Manager'), ['sudan_esports']);
  assert.deepEqual(getRoleAllowedTracks('Conferences & Events Manager'), ['micro_land_conferences']);
  assert.equal(getRoleAllowedTracks('Content Editor').length, 3);

  assert.equal(getDefaultTrackForRole('Sudan Esports Manager'), 'sudan_esports');
  assert.equal(canAccessTrack('Sudan Esports Manager', 'sudan_esports'), true);
  assert.equal(canAccessTrack('Sudan Esports Manager', 'micro_land_conferences'), false);
  assert.equal(canAccessTrack('Micro Land Group Manager', 'sudan_esports'), false);
  assert.equal(canAccessTrack('Conferences & Events Manager', 'micro_land_conferences'), true);
  assert.equal(canAccessTrack('Platform Super Admin', 'sudan_esports'), true);

  // Section access
  assert.equal(canAccessSection('Sudan Esports Manager', 'esports'), true);
  assert.equal(canAccessSection('Sudan Esports Manager', 'users'), false);
  assert.equal(canAccessSection('Sudan Esports Manager', 'leadership'), false);
  assert.equal(canAccessSection('Conferences & Events Manager', 'esports'), false);
  assert.equal(canAccessSection('Conferences & Events Manager', 'conferences'), true);
  assert.equal(canAccessSection('Micro Land Group Manager', 'leadership'), true);
  assert.equal(canAccessSection('Content Editor', 'news'), true);
  assert.equal(canAccessSection('Content Editor', 'events'), false);

  // Cross-track event modification blocked
  assert.equal(
    canEditEventRecord('Sudan Esports Manager', 'esports-1', {
      createdBy: 'esports-1',
      section: 'micro_land_conferences',
    }),
    false,
  );
  assert.equal(
    canEditEventRecord('Sudan Esports Manager', 'esports-1', {
      createdBy: 'other-esports-admin',
      section: 'sudan_esports',
    }),
    true,
  );
});

test('track section filters and searchPlatformContent cover events, news, and esportsEntities', () => {
  const events: CorporateEvent[] = [
    {
      id: 'e-esports',
      slug: 'esports-anime',
      section: 'sudan_esports',
      titleEn: 'MicroLand Esports & Anime Festival',
      titleAr: 'مهرجان مايكرولاند للرياضات الإلكترونية والأنمي',
      descriptionEn: 'Festival',
      descriptionAr: 'مهرجان',
      eventType: 'Festival',
      coverImage: '/a.jpg',
      eventDate: '2025-05-01',
      startTime: '10:00',
      endTime: '22:00',
      locationEn: 'Khartoum',
      locationAr: 'الخرطوم',
      organizerEn: 'MicroLand',
      organizerAr: 'مايكرولاند',
      capacity: 500,
      status: 'Completed',
    },
    {
      id: 'e-conf',
      slug: 'conf-2026',
      section: 'micro_land_conferences',
      titleEn: 'Drones Conference',
      titleAr: 'مؤتمر الدرون',
      descriptionEn: 'Conference',
      descriptionAr: 'مؤتمر',
      eventType: 'Conference',
      coverImage: '/b.jpg',
      eventDate: '2026-01-20',
      startTime: '09:00',
      endTime: '17:00',
      locationEn: 'Khartoum',
      locationAr: 'الخرطوم',
      organizerEn: 'MicroLand',
      organizerAr: 'مايكرولاند',
      capacity: 300,
      status: 'Completed',
    },
  ];
  const articles: NewsArticle[] = [
    {
      id: 'n-grp',
      slug: 'grp-news',
      section: 'micro_land_group',
      titleEn: 'Training Center 2018 Milestone',
      titleAr: 'إنجاز مركز التدريب',
      subtitleEn: 'Sub',
      subtitleAr: 'فرعي',
      contentEn: 'Body',
      contentAr: 'نص',
      contentType: 'Group News',
      categoryEn: 'Group',
      categoryAr: 'المجموعة',
      coverImage: '/c.jpg',
      authorName: 'MicroLand',
      status: 'Published',
      publishedAt: '2026-01-01',
    },
    {
      id: 'n-esp',
      slug: 'esp-news',
      section: 'sudan_esports',
      titleEn: 'Sudan Esports Championship Update',
      titleAr: 'تحديث بطولة الرياضات الإلكترونية',
      subtitleEn: 'Sub',
      subtitleAr: 'فرعي',
      contentEn: 'Body',
      contentAr: 'نص',
      contentType: 'Official Announcement',
      categoryEn: 'Esports',
      categoryAr: 'الرياضات الإلكترونية',
      coverImage: '/d.jpg',
      authorName: 'Federation',
      status: 'Published',
      publishedAt: '2026-02-01',
    },
  ];
  const esportsEntities: EsportsEntityItem[] = [
    {
      id: 'ee-1',
      entityType: 'tournament',
      titleEn: 'Sudan National Cyber League',
      titleAr: 'الدوري السوداني للرياضات الإلكترونية',
      period: '2026',
      status: 'Upcoming',
      detailsEn: 'Official esports league.',
      detailsAr: 'دوري رسمي معتمد.',
      displayOrder: 1,
      isPublished: true,
    },
    {
      id: 'ee-draft',
      entityType: 'tournament',
      titleEn: 'Unpublished Esports Draft',
      titleAr: 'مسودة غير منشورة',
      period: '2026',
      status: 'Draft',
      detailsEn: 'Hidden',
      detailsAr: 'مخفي',
      displayOrder: 2,
      isPublished: false,
    },
  ];

  assert.equal(filterEvents(events, { section: 'sudan_esports' }).length, 1);
  assert.equal(filterNewsArticles(articles, { section: 'sudan_esports' }).length, 1);
  assert.equal(filterNewsArticles(articles, { section: 'micro_land_group' }).length, 1);

  const searchRes = searchPlatformContent(events, articles, 'esports', esportsEntities);
  assert.equal(searchRes.events.length, 1);
  assert.equal(searchRes.news.length, 1);
  assert.equal(searchRes.esports.length, 1);
  assert.equal(searchRes.esports[0].id, 'ee-1');
});

test('esportsProfileSchema and esportsEntitySchema allow blank unverified president fields and validate entities', () => {
  const blankPresident = esportsProfileSchema.safeParse({
    federationNameEn: 'Sudanese Esports Federation',
    federationNameAr: 'الاتحاد السوداني للرياضات الإلكترونية',
    overviewEn: 'Official governance body for esports in Sudan.',
    overviewAr: 'الهيئة الرسمية المشرفة على الرياضات الإلكترونية في السودان.',
    presidentNameEn: '',
    presidentNameAr: '',
  });
  assert.equal(blankPresident.success, true);

  const validEntity = esportsEntitySchema.safeParse({
    entityType: 'tournament',
    titleEn: 'National Championship',
    titleAr: 'البطولة الوطنية',
    status: 'Upcoming',
  });
  assert.equal(validEntity.success, true);

  const invalidEntity = esportsEntitySchema.safeParse({
    entityType: 'invalid_type',
    titleEn: 'Bad',
    titleAr: 'خطأ',
  });
  assert.equal(invalidEntity.success, false);
});

test('isAbortError accurately detects DOM AbortError and Firebase aborted/cancelled errors without masking real failures', () => {
  const domAbort = new DOMException('The user aborted a request.', 'AbortError');
  assert.equal(isAbortError(domAbort), true);
  assert.equal(isAbortError({ name: 'AbortError', message: 'signal is aborted without reason' }), true);
  assert.equal(isAbortError({ code: 'aborted', message: 'Transaction aborted' }), true);
  assert.equal(isAbortError({ code: 'cancelled', message: 'Operation cancelled' }), true);
  assert.equal(isAbortError(new Error('The operation was aborted.')), true);

  assert.equal(isAbortError({ code: 'permission-denied', message: 'Missing or insufficient permissions.' }), false);
  assert.equal(isAbortError(new Error('Invalid input payload')), false);
  assert.equal(isAbortError(null), false);
});

test('audioCourseRegistrationSchema validates enrollment fields and RBAC restricts registrant visibility to supervisors', () => {
  const valid = audioCourseRegistrationSchema.safeParse({
    fullName: 'سارة محمد الأمين',
    email: 'sara@example.org',
    phone: '+249912345678',
    city: 'الخرطوم',
    organization: 'جامعة النيلين',
    courseId: 'aud-digital-transformation-essentials',
    courseInterest: 'التحول الرقمي والتعليم المستدام',
    notes: 'مهتمة بسلسلة التعليم الرقمي',
  });
  assert.equal(valid.success, true);

  const missingCourse = audioCourseRegistrationSchema.safeParse({
    fullName: 'سارة محمد الأمين',
    email: 'sara@example.org',
    phone: '+249912345678',
    courseInterest: 'التحول الرقمي والتعليم المستدام',
  });
  assert.equal(missingCourse.success, false);

  const missingEmail = audioCourseRegistrationSchema.safeParse({
    fullName: 'سارة محمد',
    email: 'invalid-email',
    phone: '+249912345678',
  });
  assert.equal(missingEmail.success, false);

  assert.equal(canAccessSection('Platform Super Admin', 'audio_registrations'), true);
  assert.equal(canAccessSection('Super Admin', 'audio_registrations'), true);
  assert.equal(canAccessSection('Micro Land Group Manager', 'audio_registrations'), true);
  assert.equal(canAccessSection('Content Editor', 'audio_registrations'), false);
  assert.equal(canAccessSection('Viewer', 'audio_registrations'), false);
  assert.equal(canAccessSection(null, 'audio_registrations'), false);
});

test('getGroupEntitiesForTrack maps all 8 MicroLand Group entities across the 3 institutional tracks', () => {
  const track1 = getGroupEntitiesForTrack(MICROLAND_GROUP_ENTITIES, 'micro_land_group');
  const track2 = getGroupEntitiesForTrack(MICROLAND_GROUP_ENTITIES, 'sudan_esports');
  const track3 = getGroupEntitiesForTrack(MICROLAND_GROUP_ENTITIES, 'micro_land_conferences');

  assert.equal(GROUP_ENTITY_SECTORS.length, 5);
  assert.equal(MICROLAND_GROUP_ENTITIES.length, 8);
  assert.equal(track1.length, 8);
  assert.equal(track2.length, 3);
  assert.equal(track3.length, 5);
  assert.equal(
    track2.some((e) => e.id === 'entity-microland-sports-academy'),
    true,
  );
  assert.equal(
    track3.some((e) => e.id === 'entity-microland-tech-drones-ai'),
    true,
  );
  assert.equal(
    track3.some((e) => e.id === 'entity-microland-training-center'),
    true,
  );
  assert.equal(MICROLAND_GROUP_ENTITIES.every((e) => Boolean(e.logoUrl)), true);
  assert.equal(
    MICROLAND_GROUP_ENTITIES.filter((e) => Boolean(e.posterUrl)).length,
    4,
  );
});

test('onlineCourseSchema, onlineCourseRegistrationSchema, sanitizeMeetingUrl, and RBAC protect Meet/Zoom courses', () => {
  assert.equal(INITIAL_ONLINE_COURSES.some((c) => c.platform === 'Google Meet'), true);
  assert.equal(INITIAL_ONLINE_COURSES.some((c) => c.platform === 'Zoom'), true);

  assert.equal(sanitizeMeetingUrl('https://meet.google.com/mln-dtf-2026'), 'https://meet.google.com/mln-dtf-2026');
  assert.equal(sanitizeMeetingUrl('https://zoom.us/j/98422104750'), 'https://zoom.us/j/98422104750');
  assert.equal(sanitizeMeetingUrl('javascript:alert(1)'), '');
  assert.equal(sanitizeMeetingUrl('http://meet.google.com/unsafe'), '');

  const badCourse = onlineCourseSchema.safeParse({
    platform: 'Google Meet',
    titleEn: 'Test Course',
    titleAr: 'دورة تجريبية',
    instructorEn: 'Trainer',
    instructorAr: 'مدرب',
    sessionDate: '2026-12-20',
    timeLabel: '19:00',
    summaryEn: 'Workshop summary details',
    summaryAr: 'ملخص الورشة التدريبية',
    meetingUrl: 'javascript:alert(1)',
  });
  assert.equal(badCourse.success, false);

  const goodCourse = onlineCourseSchema.safeParse({
    platform: 'Zoom',
    titleEn: 'Cloud Architecture Zoom Lab',
    titleAr: 'مختبر الحوسبة السحابية عبر زوم',
    instructorEn: 'Eng. Nizar Hassan',
    instructorAr: 'م. نزار حسن',
    sessionDate: '2026-12-25',
    timeLabel: '20:00 - 22:00',
    summaryEn: 'Live architectural walkthrough via Zoom',
    summaryAr: 'تطبيق عملي مباشر عبر منصة Zoom',
    meetingUrl: 'https://zoom.us/j/1234567890',
    meetingPasscode: 'ZOOM2026',
  });
  assert.equal(goodCourse.success, true);

  const regValid = onlineCourseRegistrationSchema.safeParse({
    courseId: 'onl-meet-digital-transformation',
    courseTitle: 'المعسكر التفاعلي للتحول الرقمي',
    platform: 'Google Meet',
    fullName: 'أحمد بابكر عثمان',
    email: 'ahmed@example.org',
    phone: '+249911223344',
    city: 'دنقلا',
  });
  assert.equal(regValid.success, true);

  const code = generateTrackingCode('ONL');
  assert.match(code, /^ONL-\d{6}-[A-Z0-9]{5}$/);

  assert.equal(canAccessSection('Platform Super Admin', 'online_courses'), true);
  assert.equal(canAccessSection('Micro Land Group Manager', 'online_courses'), true);
  assert.equal(canAccessSection('Sudan Esports Manager', 'online_courses'), true);
  assert.equal(canAccessSection('Content Editor', 'online_courses'), false);
  assert.equal(canAccessSection('Viewer', 'online_courses'), false);
  assert.equal(canAccessSection(null, 'online_courses'), false);
});

test('buildAudioRegistrationsCsv and buildOnlineRegistrationsCsv serialize exact columns and neutralize formula triggers', () => {
  const audioCsv = buildAudioRegistrationsCsv([
    {
      registrationCode: 'AUD-261128-99XYZ',
      fullName: '=IMPORTXML("http://evil")',
      email: 'learner@example.org',
      phone: '+249912345678',
      city: 'Dongola',
      organization: '@EvilOrg',
      courseInterest: 'Digital Education',
      status: 'Reviewed',
      approvalStatus: 'Approved',
      notes: '\tTabPayload',
      createdAt: '2026-11-28T10:00:00.000Z',
    },
  ]);
  const audioLines = audioCsv.split('\n');
  assert.equal(audioLines.length, 2);
  assert.equal(audioLines[0].includes('Registration Code'), true);
  assert.equal(audioLines[0].includes('Course Interest'), true);
  assert.equal(audioLines[0].includes('Approval Status'), true);
  assert.equal(audioLines[1].includes('"Approved"'), true);
  assert.equal(audioLines[1].includes('"\'=IMPORTXML'), true);
  assert.equal(audioLines[1].includes('"\'@EvilOrg"'), true);
  assert.equal(audioLines[1].includes('"\'\tTabPayload"'), true);

  const onlineCsv = buildOnlineRegistrationsCsv([
    {
      registrationCode: 'ONL-261128-11ABC',
      platform: 'Google Meet',
      courseTitle: 'Cloud Engineering Bootcamp',
      fullName: '+Injected User',
      email: 'student@example.org',
      phone: '+249900001122',
      city: 'Khartoum',
      organization: 'MicroLand Academy',
      status: 'Confirmed',
      notes: '-DashNote',
      createdAt: '2026-11-28T12:00:00.000Z',
    },
  ]);
  const onlineLines = onlineCsv.split('\n');
  assert.equal(onlineLines.length, 2);
  assert.equal(onlineLines[0].includes('Platform'), true);
  assert.equal(onlineLines[0].includes('Course Title'), true);
  assert.equal(onlineLines[1].includes('"Google Meet"'), true);
  assert.equal(onlineLines[1].includes('"\'+Injected User"'), true);
  assert.equal(onlineLines[1].includes('"\'-DashNote"'), true);
});

test('conference link helpers hide meeting links before registration and resolve them for registrants', () => {
  assert.equal(isConferenceMeetingUrl('https://meet.google.com/hed-fzry-vkm'), true);
  assert.equal(isConferenceMeetingUrl('https://us02web.zoom.us/j/123456'), true);
  assert.equal(isConferenceMeetingUrl('https://evil.example/meet.google.com'), false);
  assert.equal(isConferenceMeetingUrl('javascript:alert(1)'), false);

  const enDescription = [
    '🟥🟥🟨🟨 🔴 Rehearsal link 🔴 https://meet.google.com/hed-fzry-vkm 🔴 Rehearsal link 🔴',
    '',
    'Microland International AI Conference',
    'Registration form: https://docs.google.com/forms/d/e/abc/viewform',
  ].join('\n');
  const strippedEn = stripConferenceLinks(enDescription);
  assert.equal(strippedEn.includes('meet.google.com'), false);
  assert.equal(strippedEn.includes('Rehearsal link'), false);
  assert.equal(strippedEn.includes('https://docs.google.com/forms/d/e/abc/viewform'), true);
  assert.equal(strippedEn.includes('Microland International AI Conference'), true);

  const arDescription =
    '🔴 رابط البروفة 🔴 <a href="https://meet.google.com/hed-fzry-vkm" target="_blank" rel="noopener noreferrer">https://meet.google.com/hed-fzry-vkm</a> 🔴 رابط البروفة 🔴\nتفاصيل المؤتمر';
  const strippedAr = stripConferenceLinks(arDescription);
  assert.equal(strippedAr.includes('meet.google.com'), false);
  assert.equal(strippedAr.includes('تفاصيل المؤتمر'), true);

  assert.deepEqual(extractConferenceUrls(enDescription), ['https://meet.google.com/hed-fzry-vkm']);
  assert.deepEqual(extractConferenceUrls(arDescription), ['https://meet.google.com/hed-fzry-vkm']);
  assert.equal(
    resolveEventConferenceLink({ livestreamUrl: '', descriptionEn: enDescription, descriptionAr: arDescription }),
    'https://meet.google.com/hed-fzry-vkm',
  );
  assert.equal(
    resolveEventConferenceLink({
      livestreamUrl: 'https://meet.google.com/custom-link',
      descriptionEn: enDescription,
    }),
    'https://meet.google.com/custom-link',
  );

  const generated = generateConferenceRoomLink('Microland International AI Conference', 'AbCdEf1234');
  assert.equal(generated.startsWith('https://meet.jit.si/MicroLand-microland-international-ai'), true);
  assert.equal(generated.endsWith('-AbCdEf1234'), true);
  assert.equal(isConferenceMeetingUrl(generated), true);
});

test('training center departments include drones with operators subsection and three independent departments', () => {
  assert.deepEqual(
    TRAINING_CENTER_DEPARTMENTS.map((d) => d.id),
    ['drones', 'trainers', 'ai-cybersecurity', 'agricultural-training'],
  );
  const drones = TRAINING_CENTER_DEPARTMENTS.find((d) => d.id === 'drones');
  assert.deepEqual(drones?.subsections?.map((s) => s.id), ['operators']);
  assert.equal(drones?.subsections?.[0]?.titleAr, 'قسم المشغلين');
  for (const dept of TRAINING_CENTER_DEPARTMENTS.filter((d) => d.id !== 'drones')) {
    assert.equal(dept.subsections, undefined);
  }

  assert.equal(canAccessSection('Platform Super Admin', 'training_departments'), true);
  assert.equal(canAccessSection('Micro Land Group Manager', 'training_departments'), true);
  assert.equal(canAccessSection('Content Manager', 'training_departments'), true);
  assert.equal(canAccessSection('Editor', 'training_departments'), true);
  assert.equal(canAccessSection('Sudan Esports Manager', 'training_departments'), false);
  assert.equal(canAccessSection('Viewer', 'training_departments'), false);

  // No managed value yet -> fallback defaults are shown.
  assert.deepEqual(
    resolveTrainingCenterDepartments([]).map((d) => d.id),
    ['drones', 'trainers', 'ai-cybersecurity', 'agricultural-training'],
  );

  // Managed value overrides defaults, filters hidden items, and can be empty.
  const entities = [
    {
      id: 'entity-microland-training-center',
      trainingDepartments: [
        {
          id: 'drones',
          titleAr: 'قسم طائرات الدرون',
          titleEn: 'Drones',
          descAr: '',
          descEn: '',
          subsections: [
            { id: 'operators', titleAr: 'قسم المشغلين', titleEn: 'Operators', descAr: '', descEn: '' },
            {
              id: 'hidden-sub',
              titleAr: 'مخفي',
              titleEn: 'Hidden',
              descAr: '',
              descEn: '',
              isActive: false,
            },
          ],
        },
        {
          id: 'hidden-dept',
          titleAr: 'مخفي',
          titleEn: 'Hidden',
          descAr: '',
          descEn: '',
          isActive: false,
        },
      ],
    },
  ] as unknown as Parameters<typeof resolveTrainingCenterDepartments>[0];
  const resolved = resolveTrainingCenterDepartments(entities);
  assert.deepEqual(resolved.map((d) => d.id), ['drones']);
  assert.deepEqual(resolved[0].subsections?.map((s) => s.id), ['operators']);
  assert.deepEqual(
    resolveTrainingCenterDepartments([
      { id: 'entity-microland-training-center', trainingDepartments: [] },
    ] as unknown as Parameters<typeof resolveTrainingCenterDepartments>[0]),
    [],
  );
});

test('Arabic localization helpers translate statuses, categories, dates, durations, and authors', () => {
  assert.equal(translateEventStatus('Completed', 'ar'), 'مكتملة');
  assert.equal(translateEventStatus('Completed', 'en'), 'Completed');
  assert.equal(translateProjectStatus('Active', 'ar'), 'قيد التنفيذ');
  assert.equal(translateEventType('Training Courses', 'ar'), 'دورات تدريبية');
  assert.equal(translateNewsContentType('Official Announcement', 'ar'), 'إعلان رسمي');
  assert.equal(translateMediaCategory('Sudan Esports', 'ar'), 'الرياضة الإلكترونية السودانية');
  assert.equal(translateEsportsEntityType('board_member', 'ar'), 'عضو مجلس الإدارة');
  assert.equal(translateDurationLabel('28 min · 3 Episodes', 'ar'), '28 دقيقة · 3 حلقات');
  assert.equal(translateTimeLabel('19:00 - 21:00 (Sudan Time)', 'ar'), '19:00 - 21:00 (بتوقيت السودان)');
  assert.equal(translateDateLabel('2026-11-27', 'ar'), '27 نوفمبر 2026');
  assert.equal(translateDateLabel('Nov 5 – Nov 25, 2026', 'ar'), '5 – 25 نوفمبر 2026');
  assert.equal(translateDateLabel('Jan 2026', 'ar'), 'يناير 2026');
  assert.equal(translateDateLabel('2026-11-27', 'en'), '2026-11-27');
  assert.equal(translateAuthorName('Eng. Nizar Hassan Hussein', 'ar'), 'م. نزار حسن حسين');
  assert.equal(translateNewsTag('Digital Transformation', 'ar'), 'التحول الرقمي');
  assert.equal(translateNewsTag('August 2024', 'ar'), 'أغسطس 2024');
});



test('course media helpers resolve audio fallbacks and collect uploaded resources', async () => {
  const media = await import('./courseMedia');
  assert.equal(
    media.getEpisodeAudioSource({ id: 'ep-x', number: '01' } as any, 'ar'),
    '/media/courses/audio/ep-x-ar.mp3',
  );
  assert.equal(
    media.getEpisodeAudioSource({ id: 'ep-x', number: '01', audioUrlAr: 'https://cdn.example/a.mp3' } as any, 'ar'),
    'https://cdn.example/a.mp3',
  );
  assert.equal(
    media.getEpisodeAudioSource({ id: 'ep-x', number: '01', audioUrlAr: 'https://cdn.example/a.mp3' } as any, 'en'),
    '/media/courses/audio/ep-x-en.mp3',
  );
  assert.equal(
    media.inferResourceKind('https://example.com/deck.pptx'),
    'slides',
  );
  assert.equal(
    media.inferResourceKind('https://youtu.be/abc123XYZ'),
    'video',
  );
  assert.equal(
    media.inferResourceKind('https://example.com/guide.pdf'),
    'pdf',
  );
  assert.equal(
    media.getVideoEmbedUrl('https://www.youtube.com/watch?v=abc123XYZ'),
    'https://www.youtube.com/embed/abc123XYZ',
  );
  assert.equal(media.resolveNewsVideoPlayback(''), null);
  assert.equal(media.resolveNewsVideoPlayback('javascript:alert(1)'), null);
  assert.deepEqual(media.resolveNewsVideoPlayback('/uploads/news/clip.mp4'), {
    mode: 'video',
    src: '/uploads/news/clip.mp4',
  });
  assert.deepEqual(
    media.resolveNewsVideoPlayback('https://example.supabase.co/storage/v1/object/public/microland-media/uploads/2026-12/clip.mp4'),
    {
      mode: 'video',
      src: 'https://example.supabase.co/storage/v1/object/public/microland-media/uploads/2026-12/clip.mp4',
    },
  );
  assert.deepEqual(media.resolveNewsVideoPlayback('https://youtu.be/abc123XYZ'), {
    mode: 'embed',
    src: 'https://www.youtube.com/embed/abc123XYZ',
  });
  assert.deepEqual(media.resolveNewsVideoPlayback('https://www.facebook.com/reel/123456789'), {
    mode: 'link',
    src: 'https://www.facebook.com/reel/123456789',
  });
  assert.match(
    media.getOfficeViewerUrl('/media/deck.pptx', 'https://microland-nexus.com') || '',
    /^https:\/\/view\.officeapps\.live\.com\/op\/embed\.aspx\?src=/,
  );
  const course = {
    id: 'c1',
    code: 'AUD-01',
    titleAr: 'x',
    titleEn: 'x',
    entityAr: 'x',
    entityEn: 'x',
    categoryAr: 'x',
    categoryEn: 'x',
    descriptionAr: 'x',
    descriptionEn: 'x',
    instructorAr: 'x',
    instructorEn: 'x',
    totalDurationLabel: '1 min',
    videoUrl: '/v.mp4',
    episodes: [
      {
        id: 'ep-1',
        number: '01',
        titleAr: 'x',
        titleEn: 'x',
        summaryAr: 'x',
        summaryEn: 'x',
        durationSec: 30,
        durationLabel: '00:30',
        transcriptAr: 'x',
        transcriptEn: 'x',
        pdfUrl: '/ep.pdf',
      },
    ],
  } as any;
  const resources = media.collectCourseResources(course, course.episodes[0]);
  assert.equal(resources.length, 2);
  assert.equal(resources[0].kind, 'video');
  assert.equal(resources[1].scope, 'episode');
  const counts = media.getCourseResourceCounts(course);
  assert.equal(counts.video, 1);
  assert.equal(counts.pdf, 1);

  assert.equal(media.MAX_INLINE_VIDEO_DURATION_SEC, 1800);
  assert.ok(media.COURSE_RESOURCE_KINDS.includes('download'));
  const downloadCourse = {
    ...course,
    videoUrl: undefined,
    resources: [
      {
        id: 'res-dl',
        kind: 'download',
        titleAr: 'x',
        titleEn: 'x',
        url: 'https://drive.google.com/file/d/long-video/view',
      },
    ],
    episodes: [],
  };
  const downloadResources = media.collectCourseResources(downloadCourse, null);
  assert.equal(downloadResources.length, 1);
  assert.equal(downloadResources[0].kind, 'download');
  assert.equal(media.getCourseResourceCounts(downloadCourse).download, 1);

  // Each course can hold collections of videos, presentations, and PDFs.
  const collectionCourse = {
    ...course,
    videoUrl: undefined,
    resources: [
      { id: 'v1', kind: 'video', titleAr: 'x', titleEn: 'x', url: 'https://youtu.be/a123456' },
      { id: 'v2', kind: 'video', titleAr: 'x', titleEn: 'x', url: 'https://example.com/v2.mp4', durationSec: 900 },
      { id: 's1', kind: 'slides', titleAr: 'x', titleEn: 'x', url: 'https://example.com/s1.pptx' },
      { id: 's2', kind: 'slides', titleAr: 'x', titleEn: 'x', url: 'https://example.com/s2.pptx' },
      { id: 'p1', kind: 'pdf', titleAr: 'x', titleEn: 'x', url: 'https://example.com/p1.pdf' },
      { id: 'p2', kind: 'pdf', titleAr: 'x', titleEn: 'x', url: 'https://example.com/p2.pdf' },
    ],
    episodes: [],
  };
  const collectionResources = media.collectCourseResources(collectionCourse, null);
  assert.equal(collectionResources.length, 6);
  assert.equal(collectionResources.find((r) => r.id === 'v2')?.durationSec, 900);
  const collectionCounts = media.getCourseResourceCounts(collectionCourse);
  assert.equal(collectionCounts.video, 2);
  assert.equal(collectionCounts.slides, 2);
  assert.equal(collectionCounts.pdf, 2);
});

test('only PDF course resources are downloadable; videos and presentations are view-only', () => {
  assert.equal(isCourseResourceDownloadAllowed('pdf'), true);
  assert.equal(isCourseResourceDownloadAllowed('video'), false);
  assert.equal(isCourseResourceDownloadAllowed('slides'), false);
  assert.equal(isCourseResourceDownloadAllowed('download'), false);
  assert.equal(isCourseResourceDownloadAllowed('audio'), false);
  assert.equal(isCourseResourceDownloadAllowed('link'), false);
});

test('audioRegistrantLoginSchema accepts email or registration code with a password and rejects empty input', () => {
  assert.equal(
    audioRegistrantLoginSchema.safeParse({ identifier: 'sara@example.org', password: 'ML-ABC123' }).success,
    true,
  );
  assert.equal(
    audioRegistrantLoginSchema.safeParse({ identifier: 'AUD-261128-ABC12', password: 'secret-password' }).success,
    true,
  );
  assert.equal(
    audioRegistrantLoginSchema.safeParse({ identifier: 'ab', password: 'secret-password' }).success,
    false,
  );
  assert.equal(
    audioRegistrantLoginSchema.safeParse({ identifier: 'sara@example.org', password: '' }).success,
    false,
  );
});
