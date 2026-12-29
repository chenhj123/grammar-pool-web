# AGENTS.md

## Project

Grammar Pool Web is the React 19 + Vite single-page frontend of Grammar Pool. The API lives in the sibling directory `../grammar-pool` (NestJS, `/api/v1`); `PLAN.md` records the API facts and the page map, `README.md` the setup.

## Conventions

- **API shapes are hand-written.** `src/api/types.ts` mirrors the backend view interfaces; when the backend changes a response, change this file and every UI that reads it in the same piece of work.
- **Validation mirrors the backend.** `src/features/**/*-schema.ts` uses zod with the same limits and messages as the backend schemas.
- **No backward compatibility.** Features and fields change in place: no legacy support, dual fields, fallback branches or deprecation shims. Deleting a field deletes it everywhere in the same change — frontend types, schemas, forms, display, tests and README here, and on the backend the Prisma schema plus a migration that drops the column, Zod schemas, views, repositories, AI prompts, import/export and seed data. A field, API parameter or control nothing uses is removed, not kept around.
- **Tests.** Vitest + Testing Library + MSW; unit tests sit beside the code as `*.test.tsx` / `*.test.ts`. Mock handlers must match the current API shapes, not old ones.

## Commands

```bash
pnpm typecheck      # tsc -b --noEmit
pnpm lint           # oxlint
pnpm format:check   # prettier
pnpm test           # vitest run
pnpm build          # tsc -b && vite build
```
