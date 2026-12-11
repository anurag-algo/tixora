# Tixora Local Development Setup

## Prerequisites

- **Node.js**: LTS `>= 22.0.0` (verified on Node.js `v24.11.1`)
- **npm**: `>= 10.0.0` (verified on npm `11.7.0`)
- **PostgreSQL**: Local or hosted PostgreSQL instance (required once database queries are executed)

## Installation

Install all workspace dependencies from the repository root:

```bash
npm install
```

## Environment Configuration

Copy the example environment files and fill in your local values:

```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```

- `server/.env`: Configure `PORT`, `NODE_ENV`, `CLIENT_ORIGIN`, and `DATABASE_URL`.
- `client/.env`: Configure `VITE_API_BASE_URL` (no secrets should ever be placed in client environment variables).

## Running Locally

Start the backend development server:

```bash
npm run dev:server
```

Start the frontend development server:

```bash
npm run dev:client
```

## Verification Commands

Run checks across all workspaces from the repository root:

```bash
npm run typecheck
npm run lint
npm run build
npm test
```
