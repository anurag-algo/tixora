# Tixora Architecture Overview

## System Architecture

Tixora is structured as a **modular monolith** managed within an npm workspaces monorepo:

- **`client/`** — React + TypeScript single-page application built with Vite.
- **`server/`** — Node.js + Express + TypeScript backend API backed by PostgreSQL and Prisma ORM.
- **`docs/`** — Project architecture, setup, and engineering documentation.
- **`prompts/`** — AI prompt links ([prompts/README.md](../prompts/README.md)) and exported session conversation logs.

## Visual System Diagram

- **Excalidraw Architecture & Flow Diagram**: https://excalidraw.com/#json=h9SjScP-TTZaVTIBfjmro,lHg0JJGOALBXHoRdEc7OyA

## Frontend Architecture (`client/src/`)

- `components/` — Reusable UI primitives and shared components.
- `features/` — Feature-scoped UI, state, and hooks.
- `hooks/` — Shared custom React hooks.
- `layouts/` — Page shell and navigation layouts.
- `pages/` — Route-level page components.
- `routes/` — Client-side routing configuration (React Router).
- `services/` — HTTP client (`apiClient`) and API service modules (Axios + TanStack Query).
- `store/` — Client state stores (Zustand).
- `types/` — Shared TypeScript types and interfaces.
- `utils/` — Pure helper utilities.

## Backend Architecture (`server/src/`)

- `config/` — Environment loading and Zod-based configuration validation.
- `lib/` — Shared infrastructure clients (e.g., Prisma client instance).
- `middleware/` — Cross-cutting Express middleware (centralized error handling, request middleware).
- `modules/` — Domain-oriented modular monolith slices (to be added per feature).
- `routes/` — Top-level API route registration.
- `types/` — Shared backend TypeScript types and Express augmentations.
- `utils/` — Shared backend utilities (e.g., typed application error classes).
- `app.ts` — Express application factory (importable without binding a port for integration testing).
- `server.ts` — Process entry point handling server startup and graceful shutdown.

## Testing Strategy

- **Backend**: Vitest + Supertest (`server/tests/unit/`, `server/tests/integration/`, `server/tests/fixtures/`).
- **Frontend**: Vitest + React Testing Library + `@testing-library/jest-dom`.
