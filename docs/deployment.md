# Tixora Production Deployment Guide

Target stack:

- **Database**: Neon PostgreSQL
- **Backend**: Render Web Service (`@tixora/server`)
- **Frontend**: Vercel (`@tixora/client`)

---

## 1. Neon PostgreSQL Setup

1. Create a dedicated production project and database on Neon (completely separate from `tixora_dev` and `tixora_test`).
2. Copy both connection strings with SSL enforced (`?sslmode=require`):
   - **Pooled URL (`DATABASE_URL`)**: Used at runtime by `pg.Pool` and `@prisma/adapter-pg`.
   - **Direct URL (`DIRECT_DATABASE_URL`)**: Used by `prisma migrate deploy` via `server/prisma.config.ts` so schema advisory locks execute directly outside PgBouncer transaction pooling.
3. Never run `prisma migrate reset`, `prisma db push --force-reset`, or development seed scripts in production.

### Running Production Migrations

From repository root (with production `DIRECT_DATABASE_URL` / `DATABASE_URL` set in environment):

```bash
npm run prisma:generate --workspace=server
npm exec --workspace=server -- prisma migrate deploy
npm exec --workspace=server -- prisma migrate status
```

---

## 2. Render Backend Setup (`@tixora/server`)

Render Blueprint configuration is defined in [render.yaml](../render.yaml).

- **Root Directory**: Leave empty (monorepo root) so npm workspaces resolve cleanly.
- **Build Command** (passes `--include=dev` so `prisma` and `tsc` install even when `NODE_ENV=production`):
  ```bash
  npm ci --include=dev && npm run prisma:generate --workspace=server && npm run build --workspace=server
  ```
- **Migrations**:
  - Render `free` plans do not support `preDeployCommand`. Run `npm exec --workspace=server -- prisma migrate deploy` explicitly against Neon using `DIRECT_DATABASE_URL` before deploying updates (or add `preDeployCommand: npm exec --workspace=server -- prisma migrate deploy` when using a paid Starter/Pro Render plan).
- **Start Command**:
  ```bash
  npm run start --workspace=server
  ```
- **Health Check Path**: `/api/v1/health`

### Required Render Environment Variables

| Variable                   | Example / Notes                                                          |
| -------------------------- | ------------------------------------------------------------------------ |
| `NODE_ENV`                 | `production`                                                             |
| `PORT`                     | Injected automatically by Render (bound to `0.0.0.0:env.PORT`)           |
| `DATABASE_URL`             | Neon pooled connection string (`?sslmode=require`)                       |
| `DIRECT_DATABASE_URL`      | Neon direct connection string (`?sslmode=require`)                       |
| `CLIENT_ORIGIN`            | Exact Vercel URL, e.g. `https://tixora.vercel.app`                       |
| `JWT_ACCESS_SECRET`        | CSPRNG secret (`>= 32` characters)                                       |
| `JWT_ISSUER`               | `tixora-api`                                                             |
| `JWT_AUDIENCE`             | `tixora-client`                                                          |
| `LOGIN_RATE_LIMIT_MAX`     | `10`                                                                     |
| `REFRESH_COOKIE_SAME_SITE` | `none` for direct cross-site Vercel -> Render calls; `strict` if proxied |

---

## 3. Vercel Frontend Setup (`@tixora/client`)

Vercel configuration is defined in [client/vercel.json](../client/vercel.json).

- **Root Directory**: `client`
- **Framework Preset**: `Vite`
- **Install Command**: `npm ci --include=dev --prefix ..`
- **Build Command**: `npm run build`
- **Output Directory**: `dist`

### Required Vercel Environment Variables

| Variable                | Production Value                                 |
| ----------------------- | ------------------------------------------------ |
| `VITE_API_BASE_URL`     | `https://<your-render-service>.onrender.com/api` |
| `VITE_DEMO_MODE`        | `false`                                          |
| `VITE_GOOGLE_CLIENT_ID` | Optional Google Web OAuth Client ID              |

---

## 4. Cross-Site Refresh Cookie Architecture & Recommendations

Because `tixora_refresh_token` is an `HttpOnly` cookie scoped to `/api/v1/auth`:

1. **Direct Cross-Origin Domains (`*.vercel.app` -> `*.onrender.com`)**:
   - Browsers do **not** transmit `SameSite=Strict` cookies across separate sites.
   - Set `REFRESH_COOKIE_SAME_SITE=none` on Render so `Set-Cookie` uses `HttpOnly; Secure; SameSite=None`, paired with exact `CLIENT_ORIGIN` CORS and Express origin enforcement (`requireTrustedCookieOrigin`) on `/refresh` and `/logout`.
   - **Browser Limitation Caveat**: Safari ITP and strict browser privacy modes block third-party cookies across unrelated top-level domains.
2. **Recommended Long-Term Fix (Zero Third-Party Cookie Issues)**:
   - Either serve the API behind a custom subdomain on the same apex site (e.g. `app.tixora.in` + `api.tixora.in`, allowing `SameSite=Lax`/`Strict`), **or** add a Vercel `/api/(.*)` rewrite rule in `client/vercel.json` pointing to `https://<your-render-service>.onrender.com/api/$1` and set `VITE_API_BASE_URL=/api` with `REFRESH_COOKIE_SAME_SITE=strict`.
