# Instagram Profile Picture Fetching & Delivery System

## Architecture
Modular Express + TypeScript backend under `server/ig-avatar-pipeline/` mounted on `server.ts`:
- `ProfileValidationService`: Validates Instagram URLs/handles, extracts usernames, deduplicates CSV/JSON imports, and enforces SSRF protection (`https://` only, private/loopback/metadata IPs blocked).
- `InstagramProfileService`: Uses authorized Instagram Graph API access (`INSTAGRAM_ACCESS_TOKEN`) and classifies `permanent` (`400`/`401`/`403`/`404`), `rate_limited` (`429`), and `transient` (`5xx`/network) failures.
- `ImageCacheService`: 3-tier cache (L1 Redis metadata TTL, L2 Cloudflare R2 S3-compatible storage with local disk fallback, L3 in-flight request deduplication).
- `ProfileImageService`: Downloads validated images, SHA-256 hashes payloads to avoid duplicate uploads, records `profile_image_history` & `fetch_logs`, and serves stale/default fallback avatars.
- `BackgroundRefreshService`: BullMQ + Redis worker with configurable intervals, controlled concurrency, exponential backoff + jitter, non-retry on permanent/rate-limit errors, and dead-letter queue (`ig-profile-refresh-dlq`).
- `RateLimitService`: Redis sliding-window rate limiter & upstream hourly quota guard.
- `ImageFallbackService`: Monochrome SVG initial avatar fallback.

## Database Schema
See `server/ig-avatar-pipeline/migrations/001_init.sql` (`instagram_profiles`, `profile_image_history`, `fetch_logs`, `refresh_jobs`).

## REST API
- `POST /api/profiles/import` — Bulk CSV (`{ csv }`) or JSON (`{ urls }`) import + dedupe + queue
- `POST /api/profiles` — Add single profile
- `GET /api/profiles` — Paginated list with `search` & `status` filters + summary metrics
- `GET /api/profiles/:id` — Profile details, image history, and fetch logs
- `GET /api/profiles/:id/image` — CDN/object-storage image delivery (stale or SVG fallback if unavailable)
- `POST /api/profiles/:id/refresh` — Enqueue single manual refresh
- `POST /api/profiles/bulk-refresh` — Enqueue bulk refresh
- `GET /api/jobs/status` — Queue metrics + recent error logs
- `GET /api/health` — Database, Redis, storage, and queue health

## Local & Production Deployment
```bash
# 1. Start PostgreSQL + Redis + App via Docker Compose
docker compose up -d --build

# 2. Or run locally with Node.js (falls back to in-memory store/queue if DATABASE_URL/REDIS_URL unset)
npm run dev
```

Configure Cloudflare R2 + CDN by setting `R2_ENDPOINT`, `R2_BUCKET`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `IG_AVATAR_CDN_URL`, `INSTAGRAM_ACCESS_TOKEN`, and `IG_PIPELINE_ADMIN_KEY`.
