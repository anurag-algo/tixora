# Tixora

Tixora is an event discovery and ticket booking platform structured as a modular monolith inside an npm workspaces monorepo.

## Tech Stack

- **Frontend (`client/`)**: React, TypeScript, Vite, Tailwind CSS, React Router, TanStack Query, Axios, Zustand, React Hook Form, Zod
- **Backend (`server/`)**: Node.js, TypeScript, Express.js, PostgreSQL, Prisma ORM, Zod
- **Testing**: Vitest, Supertest (backend), React Testing Library & `@testing-library/jest-dom` (frontend)
- **Code Quality**: TypeScript strict mode, ESLint, Prettier, GitHub Actions CI

## Requirements

- **Node.js**: LTS `>= 22.0.0` (verified on `v24.11.1`)
- **npm**: `>= 10.0.0` (verified on `11.7.0`)
- **PostgreSQL**: Required once database models and queries are introduced

## Project Structure

```text
tixora/
├── client/                 # React + Vite + TypeScript frontend
│   └── src/
│       ├── components/
│       ├── features/
│       ├── hooks/
│       ├── layouts/
│       ├── pages/
│       ├── routes/
│       ├── services/
│       ├── store/
│       ├── types/
│       └── utils/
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

3. Update `server/.env` with your PostgreSQL `DATABASE_URL` and desired local configuration. Never place secrets in `client/.env`.

4. Start the development servers in separate terminals:

   ```bash
   npm run dev:server
   npm run dev:client
   ```

## Available Scripts

Root scripts run across all workspaces:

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

## My AI Usage

- **Antigravity**: Used during initial project setup to scaffold the monorepo workspace structure, TypeScript/ESLint/Prettier/Vitest/CI configurations, minimal Express + Prisma backend foundation, and minimal React + Vite + Tailwind frontend foundation. Complete exported AI conversation logs will be stored separately in `prompts/`.
