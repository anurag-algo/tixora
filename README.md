# Tixora

Tixora is an event discovery and ticket booking platform structured as a modular monolith inside an npm workspaces monorepo.

## Tech Stack

- **Frontend (`client/`)**: React, TypeScript, Vite, Tailwind CSS, React Router, TanStack Query, Axios, Zustand, React Hook Form, Zod
- **Backend (`server/`)**: Node.js, TypeScript, Express.js, PostgreSQL, Prisma ORM, Zod, Argon2id, JWT (`jsonwebtoken`)
- **Testing**: Vitest, Supertest (backend), React Testing Library & `@testing-library/jest-dom` (frontend)
- **Code Quality**: TypeScript strict mode, ESLint, Prettier, GitHub Actions CI

## Requirements

- **Node.js**: LTS `>= 22.0.0` (verified on `v24.11.1`)
- **npm**: `>= 10.0.0` (verified on `11.7.0`)
- **PostgreSQL**: Required for live backend persistence (`tixora_dev` and `tixora_test`); optional when running the frontend in standalone Demo Mode (`VITE_DEMO_MODE=true`).

## Project Structure

```text
tixora/
├── client/                 # React + Vite + TypeScript frontend
│   └── src/
│       ├── components/     # Reusable UI primitives, layout, auth guards, event cards
│       ├── config/         # Validated frontend environment configuration
│       ├── demo/           # Isolated standalone demo adapters, Indian seed data, localStorage
│       ├── features/       # Domain validation schemas, discovery controls, booking & admin forms
│       ├── hooks/          # React Query & session hooks wrapping service adapters
│       ├── layouts/        # Shared MainLayout (skip-link, titles, nav/footer) & AdminLayout
│       ├── pages/          # Customer discovery, auth, booking, profile & lazy-loaded /admin pages
│       ├── routes/         # AppRoutes route table & RBAC RouteGuards
│       ├── services/       # Axios apiClient, REST APIs, and serviceRegistry adapter switcher
│       ├── store/          # Zustand in-memory access-token & user session store
│       ├── styles/         # Stitch design tokens & Tailwind CSS theme variables
│       ├── types/          # Typed API, event, booking, auth, and admin contracts
│       └── utils/          # Currency (INR/paise), date formatting, error extraction, media
├── server/                 # Express + TypeScript + Prisma backend
│   ├── prisma/
│   ├── src/
│   │   ├── config/
│   │   ├── lib/
│   │   ├── middleware/
│   │   ├── modules/
│   │   ├── routes/
│   │   ├── types/
│   │   ├── utils/
│   │   ├── app.ts
│   │   └── server.ts
│   └── tests/
│       ├── fixtures/
│       ├── integration/
│       └── unit/
├── docs/                   # Project documentation
└── prompts/                # Original exported AI conversation logs
```

## Local Setup

1. Install dependencies from the repository root:

   ```bash
   npm install
   ```

2. Create local environment files from the templates:

   ```bash
   cp server/.env.example server/.env
   cp client/.env.example client/.env
   ```

3. Configure environment variables:

   - **Backend (`server/.env`)**: Set `DATABASE_URL`, `JWT_ACCESS_SECRET`, `JWT_ISSUER`, `JWT_AUDIENCE`, etc. Never commit `.env` files.
   - **Frontend (`client/.env`)**: Never place secrets or private tokens in `client/.env`.

     | Variable            | Default                     | Description                                                                |
     | ------------------- | --------------------------- | -------------------------------------------------------------------------- |
     | `VITE_API_BASE_URL` | `http://localhost:4000/api` | Base URL for the Express REST API (`axios` `baseURL`).                     |
     | `VITE_DEMO_MODE`    | `false`                     | Set to `true` to run the frontend standalone using browser `localStorage`. |

4. Run database migrations (when using live backend):

   | Variable            | Default                     | Description                                                                |
   | ------------------- | --------------------------- | -------------------------------------------------------------------------- |
   | `VITE_API_BASE_URL` | `http://localhost:4000/api` | Base URL for the Express REST API (`axios` `baseURL`).                     |
   | `VITE_DEMO_MODE`    | `false`                     | Set to `true` to run the frontend standalone using browser `localStorage`. |

5. Run database migrations (when using live backend):

   ```bash
   npm exec --workspace=server -- prisma migrate deploy
   ```

6. Start the development servers in separate terminals:

   ```bash
   npm run dev:server
   npm run dev:client
   ```

## Frontend Standalone Demo Mode (`VITE_DEMO_MODE=true`)

The frontend can run without the Express/PostgreSQL backend by activating standalone Demo Mode. All demo seed data, auth credentials, and `localStorage` persistence (`tixora_demo_state_v1`) are strictly isolated under `client/src/demo/` behind `serviceRegistry.ts` and are never mixed with production API responses.

### Activating Demo Mode

In `client/.env` (or as a shell variable when launching Vite):

```env
VITE_DEMO_MODE=true
```

Then start the frontend:

```bash
npm run dev:client
```

### Demo Account Credentials

When `VITE_DEMO_MODE=true`, `/login` displays these pre-seeded Indian demo accounts (with quick-fill buttons), and `/profile` provides a **Reset Demo Data** action:

- **Customer (`USER`)**: `ananya.sharma@tixora.demo` / `TixoraUser@2026`
- **Admin (`ADMIN`)**: `admin@tixora.demo` / `TixoraAdmin@2026`

Demo Mode enforces the same V1 business rules as the backend: `1–10` tickets per booking, idempotency replay/conflict checks, `totalSeats = availableSeats + sum(CONFIRMED tickets)`, past-event booking/cancellation blocks, `USER`-only registration, and `ADMIN`-only dashboard/event/capacity mutations.

## Frontend Architecture & Available Routes

- **Service Adapter Pattern (`client/src/services/serviceRegistry.ts`)**: `useAuthSession`, `useEvents`, `useBookings`, and `useAdmin` consume adapter getters (`getAuthService`, `getEventsService`, `getBookingsService`, `getAdminService`), switching cleanly between Axios REST APIs (`VITE_DEMO_MODE=false`) and isolated demo adapters (`VITE_DEMO_MODE=true`).
- **Authentication & Security**: In live backend mode, access JWTs are kept strictly in memory (`useAuthStore`) with automatic single-flight silent refresh via the backend's HTTP-only `tixora_refresh_token` cookie (`withCredentials: true`). Refresh tokens are never written to `localStorage`.
- **Code Splitting**: Admin routes (`/admin/*`) are lazy-loaded via `React.lazy` and `Suspense` inside `client/src/routes/AppRoutes.tsx`.

### Routes

| Route                        | Access          | Page                                                     |
| ---------------------------- | --------------- | -------------------------------------------------------- |
| `/`                          | Public          | Homepage hero search, category discovery, spotlight      |
| `/events`                    | Public          | Explore Events with search, filters, sorting, paging     |
| `/events/:id`                | Public          | Event details, pricing, seat availability, ticket picker |
| `/login`, `/register`        | Public          | Sign In and Registration (`USER` role only)              |
| `/events/:id/book`           | `USER`          | Ticket confirmation & idempotent booking submission      |
| `/bookings/:id/confirmation` | Authenticated   | Confirmed booking summary & reference number             |
| `/bookings/:id`              | Owner / `ADMIN` | Booking details, INR price snapshots, cancellation       |
| `/my-bookings`               | Authenticated   | Upcoming, Past, and Cancelled bookings tabs              |
| `/profile`                   | Authenticated   | Account summary, Sign Out All Devices, demo reset        |
| `/admin`                     | `ADMIN`         | Admin Dashboard (event counts, tickets, booking value)   |
| `/admin/events`              | `ADMIN`         | Create, edit, publish/cancel/complete, archive, seats    |
| `/admin/bookings`            | `ADMIN`         | Cross-event admin booking list & filters                 |
| `/admin/events/:id/bookings` | `ADMIN`         | Per-event booking report & filtered ticket totals        |

## Frontend Standalone Demo Mode (`VITE_DEMO_MODE=true`)

The frontend can run without the Express/PostgreSQL backend by activating standalone Demo Mode. All demo seed data, auth credentials, and `localStorage` persistence (`tixora_demo_state_v1`) are strictly isolated under `client/src/demo/` behind `serviceRegistry.ts` and are never mixed with production API responses.

### Activating Demo Mode

In `client/.env` (or as a shell variable when launching Vite):

```env
VITE_DEMO_MODE=true
```

Then start the frontend:

```bash
npm run dev:client
```

### Demo Account Credentials

When `VITE_DEMO_MODE=true`, `/login` displays these pre-seeded Indian demo accounts (with quick-fill buttons), and `/profile` provides a **Reset Demo Data** action:

- **Customer (`USER`)**: `ananya.sharma@tixora.demo` / `TixoraUser@2026`
- **Admin (`ADMIN`)**: `admin@tixora.demo` / `TixoraAdmin@2026`

Demo Mode enforces the same V1 business rules as the backend: `1–10` tickets per booking, idempotency replay/conflict checks, `totalSeats = availableSeats + sum(CONFIRMED tickets)`, past-event booking/cancellation blocks, `USER`-only registration, and `ADMIN`-only dashboard/event/capacity mutations.

## Frontend Architecture & Available Routes

- **Service Adapter Pattern (`client/src/services/serviceRegistry.ts`)**: `useAuthSession`, `useEvents`, `useBookings`, and `useAdmin` consume adapter getters (`getAuthService`, `getEventsService`, `getBookingsService`, `getAdminService`), switching cleanly between Axios REST APIs (`VITE_DEMO_MODE=false`) and isolated demo adapters (`VITE_DEMO_MODE=true`).
- **Authentication & Security**: In live backend mode, access JWTs are kept strictly in memory (`useAuthStore`) with automatic single-flight silent refresh via the backend's HTTP-only `tixora_refresh_token` cookie (`withCredentials: true`). Refresh tokens are never written to `localStorage`.
- **Code Splitting**: Admin routes (`/admin/*`) are lazy-loaded via `React.lazy` and `Suspense` inside `client/src/routes/AppRoutes.tsx`.

### Routes

| Route                        | Access          | Page                                                     |
| ---------------------------- | --------------- | -------------------------------------------------------- |
| `/`                          | Public          | Homepage hero search, category discovery, spotlight      |
| `/events`                    | Public          | Explore Events with search, filters, sorting, paging     |
| `/events/:id`                | Public          | Event details, pricing, seat availability, ticket picker |
| `/login`, `/register`        | Public          | Sign In and Registration (`USER` role only)              |
| `/events/:id/book`           | `USER`          | Ticket confirmation & idempotent booking submission      |
| `/bookings/:id/confirmation` | Authenticated   | Confirmed booking summary & reference number             |
| `/bookings/:id`              | Owner / `ADMIN` | Booking details, INR price snapshots, cancellation       |
| `/my-bookings`               | Authenticated   | Upcoming, Past, and Cancelled bookings tabs              |
| `/profile`                   | Authenticated   | Account summary, Sign Out All Devices, demo reset        |
| `/admin`                     | `ADMIN`         | Admin Dashboard (event counts, tickets, booking value)   |
| `/admin/events`              | `ADMIN`         | Create, edit, publish/cancel/complete, archive, seats    |
| `/admin/bookings`            | `ADMIN`         | Cross-event admin booking list & filters                 |
| `/admin/events/:id/bookings` | `ADMIN`         | Per-event booking report & filtered ticket totals        |

## Available Scripts

Root scripts run across workspaces:

| Script                  | Description                                                    |
| ----------------------- | -------------------------------------------------------------- |
| `npm run dev:client`    | Start the Vite frontend dev server (`http://localhost:5173`)   |
| `npm run dev:server`    | Start the Express backend dev server (`http://localhost:4000`) |
| `npm run typecheck`     | Run TypeScript typechecking across `client` and `server`       |
| `npm run lint`          | Run ESLint across `client` and `server`                        |
| `npm run test`          | Run Vitest across `client` and `server`                        |
| `npm run test:watch`    | Run Vitest in watch mode across workspaces                     |
| `npm run test:coverage` | Run Vitest with coverage reporting across workspaces           |
| `npm run build`         | Build both `client` and `server` workspaces                    |
| `npm run format`        | Format repository files with Prettier                          |
| `npm run format:check`  | Verify Prettier formatting                                     |
| `npm run check`         | Run `typecheck`, `lint`, `test`, and `build` sequentially      |

Client-specific commands:

```bash
npm run test --workspace=client
npm run test:coverage --workspace=client
npm run typecheck --workspace=client
npm run lint --workspace=client
npm run build --workspace=client
```

## Testing & E2E Decision

- **Frontend Testing**: Covered with Vitest + React Testing Library integration and unit tests covering Stitch layout rendering, URL-synced discovery/search/filters/sorting/pagination, auth flows & route guards, booking quantity boundaries (`0, 1, 10, 11`), cancellation eligibility, Admin RBAC/CRUD/capacity/reports, and Demo Mode persistence/isolation.
- **Playwright Assessment**: Playwright is not preinstalled in the repository (`package.json` dependencies do not include `@playwright/test` or Playwright browser binaries). Rather than introducing unrequested heavy browser binary dependencies, interactive end-to-end verification in a live Chromium browser is performed against the running Vite dev server via browser DevTools automation, complementing the automated Vitest + RTL suite.

## Production Deployment

Tixora is configured for split production deployment on **Neon PostgreSQL** + **Render** (`@tixora/server`) + **Vercel** (`@tixora/client`).

See [docs/deployment.md](docs/deployment.md) for the complete deployment checklist, Render blueprint ([render.yaml](render.yaml)), Vercel SPA rewrite config ([client/vercel.json](client/vercel.json)), production environment templates ([server/.env.production.example](server/.env.production.example), [client/.env.production.example](client/.env.production.example)), and cross-site refresh-cookie considerations.

## Known Limitations (V1 Scope)

- **No Payment Processing**: Payment gateway checkout is not implemented in V1; confirmed bookings represent reservation records with stored INR price snapshots rather than collected payments.
- **No Digital Pass Generation**: QR/barcode tickets, Apple/Google Wallet passes, downloadable PDF tickets, and ticket transfers are intentionally omitted in V1.
- **No Self-Service Admin Sign-Up**: Public registration always assigns `USER`; `ADMIN` accounts are provisioned server-side (or pre-seeded in Demo Mode).

## My AI Usage

- **Antigravity**: Used across project initialization, backend TDD implementation (health, auth/sessions, event CRUD/status/archiving, public event discovery, transactional booking/concurrency/idempotency, cancellation/capacity management, admin analytics/reports), and full frontend TDD implementation (Stitch design tokens, discovery/search/details, authentication/session bootstrap, booking flow, booking history/cancellation, lazy-loaded admin console, isolated standalone Demo Mode, and README documentation). Complete exported AI conversation logs will be stored separately in `prompts/`.
