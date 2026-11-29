# MicroLand Nexus — Ubuntu VPS Deployment & Operations Guide

## 1. Server Preparation (Ubuntu 24.04 LTS)
```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y nginx postgresql postgresql-contrib certbot python3-certbot-nginx nodejs npm
sudo npm install -g pm2
```

## 2. PostgreSQL Database Initialization
```bash
sudo -u postgres psql -c "CREATE USER microland_user WITH PASSWORD 'REPLACE_WITH_STRONG_PASSWORD';"
sudo -u postgres psql -c "CREATE DATABASE microland_nexus OWNER microland_user;"
sudo -u postgres psql -c "GRANT ALL PRIVILEGES ON DATABASE microland_nexus TO microland_user;"
```

## 3. Environment Variables & Build
Copy `.env.example` to `.env`, configure `DATABASE_URL`, `APP_URL`, `ADMIN_SEED_EMAIL`, `ADMIN_SEED_PASSWORD`, `SESSION_SECRET`, and `CORS_ALLOWED_ORIGINS`:
```bash
npm ci
npx prisma migrate deploy
npx prisma db seed
npm run build
```

## 4. PM2 Process Manager
```bash
pm2 start deploy/ecosystem.config.cjs
pm2 save
pm2 startup
```

## 5. Nginx & SSL (HTTPS)
```bash
sudo cp deploy/nginx.conf /etc/nginx/sites-available/microland-nexus
sudo ln -s /etc/nginx/sites-available/microland-nexus /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d nexus.microland-group.com
```

## 6. Backups & Restore
Schedule daily backups via cron (`0 2 * * * /var/www/microland-nexus/scripts/backup-db.sh`):
Restore command:
```bash
gunzip -c /var/backups/microland-nexus/microland_nexus_YYYYMMDD_HHMMSS.sql.gz | psql "$DATABASE_URL"
```
