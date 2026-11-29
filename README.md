# MicroLand Nexus

Official Corporate Digital Platform of MicroLand Group — **CONNECTING IDEAS. CREATING IMPACT.**

## Architecture
- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, Framer Motion, Lucide Icons, Recharts.
- **Backend**: Node.js + Express.js (`server.ts`) with Helmet security headers, rate limiting, Zod validation, Multer media uploads, CSV export with formula-injection neutralization, `/sitemap.xml`, and `/robots.txt`.
- **Cloud Database & Auth**: Firebase Firestore + Firebase Auth (with hardened `firestore.rules` and role-based access control).
- **VPS PostgreSQL Deployment**: Full 26-table Prisma schema (`prisma/schema.prisma`), environment-driven seed script (`prisma/seed.ts`), Nginx SSL config (`deploy/nginx.conf`), PM2 ecosystem (`deploy/ecosystem.config.cjs`), and backup script (`scripts/backup-db.sh`). See `docs/DEPLOYMENT.md`.

## Commands
- `npm run dev` — Start Express + Vite dev server on port 3000
- `npm test` — Run unit tests (`tsx --test src/utils/nexusLogic.test.ts`)
- `npm run lint` — TypeScript check (`tsc --noEmit`)
- `npm run build` — Build production frontend bundle (`dist/`)
- `npm run start` — Start production Express server on port 3000
