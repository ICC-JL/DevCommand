# AGENTS.md — DevCommand

Single-user, internal IIS-hosted developer dashboard. Two-package app: a .NET 8 backend (`api/`) serves a React SPA (`dashboard/`) statically and proxies external integrations. Canonical feature spec: `specs.md`.

## Repo layout

- `api/` — .NET 8 Minimal API. Serves the built SPA from `wwwroot/`, proxies GitHub, stores encrypted settings + review history in SQLite, calls the AI review provider. No `.sln`; build via the `.csproj`.
- `dashboard/` — React 19 + Vite 8 + TypeScript SPA. Path alias `@/*` → `src/*`. Routes in `src/App.tsx` (lazy-loaded pages under `src/modules/<name>/`).
- `api/wwwroot/` is a **build target, not source** — populated by copying `dashboard/dist/*` here. Don't hand-edit; don't assume it's current.
- `specs.md` — feature spec. `skills-lock.json` + `.agents/skills/` — locked agent skills.

## Commands

Dashboard (from `dashboard/`):
- `npm run dev` — Vite dev server; proxies `/api` → `http://localhost:5000` (start the API for real data).
- `npm run build` — `tsc -b && vite build` → `dist/`.
- `npm run typecheck` — `tsc --noEmit`.
- `npm run lint` — `eslint .`.
- `npm run format` — Prettier on `**/*.{ts,tsx}`.

API (from `api/`):
- `dotnet run` — backend at `https://localhost:5000`; serves SPA from `wwwroot/` if present.
- `dotnet publish -c Release -o C:\inetpub\wwwroot\DevCommand` — IIS deploy.

Full-stack local run (backend serves frontend): in `dashboard/` run `npm run build`, copy `dist\*` → `api\wwwroot\` (recurse/force), then `dotnet run` in `api/`.

## Verification

- **No test suite exists** (no test project, no vitest/jest). Verify frontend with `npm run lint` → `npm run typecheck` → `npm run build` if touching build output. Verify backend with `dotnet build`.
- Stack is intentionally bleeding-edge (Vite 8 / TS ~6 / React 19). The loaded `vite` and `vercel-react-best-practices` skills apply.

## Locked design decisions (don't change without approval)

- No authentication — single internal user.
- IIS hosting (in-process; `web.config` has the SPA fallback rewrite), not cloud.
- Read-only integrations: Cases API and Outlook are display/filter only; no create/update/close/send.
- Three AI providers planned (Kimi, OpenCode Go, OpenRouter). **Only Kimi is wired in `AIReviewEndpoints.cs`** — the endpoint ignores provider selection and always calls Kimi via the `Kimi*` settings fields. Provider switching = extending that endpoint.
- Cases API and Client Matrix share the same internal API.

## High-signal gotchas

- **No EF migrations.** `DatabaseInit.EnsureCreated()` creates the DB; `ReviewHistory` is added via a manual `CREATE TABLE` because `EnsureCreated` won't create tables introduced after first run. Adding a new DbSet/table ⇒ add manual DDL in `api/Data/DatabaseInit.cs` or adopt migrations.
- **Settings is a single row** (`Id = 1`, `ValueGeneratedNever`) seeded on first run.
- **Secrets live in the encrypted SQLite DB, not `appsettings.json`.** `appsettings.json` only holds `Database:DbPath` + `Database:KeyFilePath`. SQLCipher key auto-generates at `C:\DevCommand\secrets\db.key` on first run (dir auto-created). Never commit `db.key` or `*.db`.
- **Masked-secret round-trip contract:** `GET /api/settings` masks secrets (`first4••••last4`). `POST /api/settings` preserves the stored secret when the incoming value is empty, whitespace, or contains `•`. Frontend must send the masked value back unchanged — don't unmask in the UI, don't send a real value unless intentionally replacing.
- **GitHub PAT never reaches the browser** — all GitHub calls go through `GitHubProxyService` server-side. PAT needs `repo` + `read:org` scopes. Microsoft Graph: read-only mail scopes only.
- **AI review always returns HTTP 200**; errors go in `result.error` (frontend checks the field, not status). Expected model output is JSON `{summary, critical, major, minor}`; falls back to raw text as `summary` if unparseable. System prompt is hardcoded to Acumatica ERP / C# review context. Diffs truncate at 150k chars.
- **Repo review rules are stored client-side** (`src/lib/sqlite-db.ts` via sql.js + IndexedDB, seeded from `seed-data.ts`) and sent as `rules` in the AI review request — not in the server DB.
- **CORS `Dev` policy (allow-any) is Development-only.**
- **Mock vs real API per module:** PRs, Settings, AI Review, Review History → real `/api/*` via `src/lib/api-client.ts`. Cases, Client Matrix, Emails, and Hub activity/notification/status cards → `src/lib/mock-api.ts` through `useMockQuery`. **`mock-api.ts` also holds shared formatters** (`formatRelative`, `formatDateTime`, `getAgingColor`) used by real-API pages — don't delete it wholesale when wiring a module; move formatters out first.
- **Auto-refresh defaults** (user-configurable): Cases 5 min, PRs 2 min, Emails 3 min.
- **Keyboard shortcuts:** `/` search, `g+h/c/p/m/e/s` nav, `r` refresh (`src/hooks/use-keyboard-shortcuts.ts`).
- On integration failure, never crash — show cached data + "Last Updated" + retry.

## Frontend conventions

- shadcn/ui (style `base-nova`, baseColor `neutral`, icons `lucide`, components at `@/components/ui`). Add via `npx shadcn@latest add <name>`. Built on `@base-ui/react`, not Radix.
- Tailwind v4 via `@tailwindcss/vite` — CSS-first config in `src/index.css`, no `tailwind.config`.
- ESLint relaxes `react-refresh/only-export-components` for `src/components/ui/**` and `use-notifications.tsx`; relaxes `react-hooks/set-state-in-effect` for `use-mock-query.ts`. Don't re-enable without checking.
- Theming via `next-themes` (`ThemeProvider`, storage key `devcommand-theme`).

## Loaded skills (follow when generating code)

Tracked in `skills-lock.json`; full guides under `.agents/skills/`:
- `vercel-react-best-practices` — React perf patterns (use for React work).
- `frontend-design` — distinctive visual design guidance (use for UI/aesthetic choices).
- `shadcn` — shadcn/ui component usage and registry.
- `vite` — Vite 8 config/plugins/SSR (use for `vite.config.ts` or build issues).

## API endpoints (real)

`/api/health` · `/api/settings` (GET/POST) · `/api/settings/test-connection` (POST; `github` + `kimi` implemented, others stubbed) · `/api/github/repos` · `/api/github/repos/{owner}/{repo}/pulls` · `/api/github/repos/{owner}/{repo}/pulls/{number}` · `/api/ai-review` (POST) · `/api/review-history` (GET/POST, DELETE one, DELETE all).
