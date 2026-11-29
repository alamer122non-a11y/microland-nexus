/**
 * MicroLand Nexus PostgreSQL Prisma Seed Script (VPS Production)
 * Reads initial Super Admin credentials exclusively from environment variables:
 *   ADMIN_SEED_EMAIL, ADMIN_SEED_PASSWORD
 * Run with: npx prisma db seed
 */
import crypto from 'node:crypto';

function hashPasswordScrypt(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

export async function runSeed(prisma: any) {
  const adminEmail = process.env.ADMIN_SEED_EMAIL;
  const adminPassword = process.env.ADMIN_SEED_PASSWORD;

  if (!adminEmail || !adminPassword || adminPassword.includes('CHANGE_ME')) {
    throw new Error('Set ADMIN_SEED_EMAIL and a strong ADMIN_SEED_PASSWORD in environment variables before seeding.');
  }

  const roles = ['Super Admin', 'Content Manager', 'Event Manager'];
  for (const name of roles) {
    await prisma.adminRole.upsert({
      where: { name },
      update: {},
      create: { name, description: `${name} MicroLand Nexus role`, status: 'Active' },
    });
  }

  const superRole = await prisma.adminRole.findUnique({ where: { name: 'Super Admin' } });
  if (superRole) {
    const passwordHash = hashPasswordScrypt(adminPassword);
    await prisma.adminUser.upsert({
      where: { email: adminEmail },
      update: {},
      create: {
        email: adminEmail,
        passwordHash,
        displayName: 'MicroLand Super Admin',
        roleId: superRole.id,
        status: 'Active',
        isActive: true,
      },
    });
  }

  const categories = [
    { slug: 'conferences', nameEn: 'Conferences', nameAr: 'مؤتمرات', displayOrder: 1 },
    { slug: 'workshops', nameEn: 'Workshops', nameAr: 'ورش عمل', displayOrder: 2 },
    { slug: 'training-courses', nameEn: 'Training Courses', nameAr: 'دورات تدريبية', displayOrder: 3 },
    { slug: 'festivals', nameEn: 'Festivals', nameAr: 'مهرجانات', displayOrder: 4 },
    { slug: 'exhibitions', nameEn: 'Exhibitions', nameAr: 'معارض', displayOrder: 5 },
    { slug: 'competitions', nameEn: 'Competitions', nameAr: 'مسابقات', displayOrder: 6 },
    { slug: 'seminars', nameEn: 'Seminars', nameAr: 'ندوات', displayOrder: 7 },
    { slug: 'community-initiatives', nameEn: 'Community Initiatives', nameAr: 'مبادرات مجتمعية', displayOrder: 8 },
    { slug: 'tech-events', nameEn: 'Tech Events', nameAr: 'فعاليات تقنية', displayOrder: 9 },
  ];

  for (const cat of categories) {
    await prisma.eventCategory.upsert({
      where: { slug: cat.slug },
      update: {},
      create: cat,
    });
  }

  console.log(`Seeded 3 admin roles, 9 event categories, and Super Admin (${adminEmail}).`);
}
