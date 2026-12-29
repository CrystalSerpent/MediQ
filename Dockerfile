# Kontainer web server: Apache + PHP, melayani website React dan API /api/...

# Tahap 1: bangun website (React) menjadi file statis.
# (bukan versi alpine: Rollup gagal di sana dengan "Code is nested too deeply")
FROM node:22-slim AS website
WORKDIR /app
COPY mediq/package.json mediq/package-lock.json ./
RUN npm ci
COPY mediq/ ./
# VITE_API=1: semua data diambil dari API, bukan data contoh di browser.
ENV VITE_API=1
# Konfigurasi Firebase dari docker-compose.yml. Kosong = tombol Google memakai akun contoh.
ARG VITE_FIREBASE_API_KEY VITE_FIREBASE_AUTH_DOMAIN VITE_FIREBASE_PROJECT_ID VITE_FIREBASE_APP_ID
RUN npm run build

# Tahap 2: web server.
FROM php:8.3-apache
RUN docker-php-ext-install pdo_mysql \
 && mv "$PHP_INI_DIR/php.ini-production" "$PHP_INI_DIR/php.ini"
COPY docker/apache.conf /etc/apache2/sites-available/000-default.conf
COPY backend/ /var/www/api/
COPY --from=website /app/dist/ /var/www/html/
