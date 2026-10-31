# Spartan Vibe

An SJSU campus community course project for discussions, polls, and (planned) fixed-object ratings. The existing React UI is retained; the app now uses a local Node API and a persistent SQLite database.

## Run locally

Requirements: **Node.js 24 or newer** and npm. No cloud account, API key, school API, or environment file is required.

```bash
npm ci
npm run dev
```

Open <http://localhost:3000>. This starts the frontend on port 3000 and the API on `127.0.0.1:3001`. Both listen only on the local machine. Stop with Ctrl+C. Ports must be available; the app will not silently use another frontend port.

On the first API startup, the database is created in `server/.data/spartan-vibe.sqlite`. It survives refreshes and server restarts. This private directory is ignored by Git; do not commit it or delete it to fix display errors. Back up the whole data directory with the API stopped before experimenting with schema changes. Optional `DATA_DIR` is a process environment variable, not a `VITE_*` variable; `.env` files are not loaded automatically.

Create your own account, or use one of the local development fixtures:

| Username | Password |
| --- | --- |
| skye | SpartanDemo2026! |
| hoang | SpartanDemo2026! |
| jingfu | SpartanDemo2026! |
| meron | SpartanDemo2026! |

These public sample credentials are for local development only. Sample email addresses use `example.test`. Registration creates application accounts; email ownership is **not yet verified**, and this is not connected to SJSU authentication or student enrollment records. Do not use the local sample configuration as a public deployment.

## Verify the core flow

1. In a normal browser window, sign in as `skye` and create a poll. Publish it and copy its Share link.
2. In an incognito/private window, sign in as `hoang`, open that link, and vote.
3. Change the vote. The total stays at one. Reload; the vote is still saved.
4. Return to Skye's window. Results refresh on window focus or within 10 seconds; Skye has no Hoang selection. Skye's first vote makes the total two.
5. Restart the application and verify that the post, votes, comments, interests, and saved posts remain.

The API independently checks accounts, authorship, poll deadlines, option membership, and input. Poll votes and post upvotes are separate records. Counts come from database rows rather than the old prototype's thousands of fabricated votes. The original browser `localStorage` demo data is left untouched and is not automatically imported as real multi-user data.

## Current working scope

- Registration, password login, logout, and cookie-based sessions.
- Discussion, image-URL, and poll creation; title, category, choices, and deadline validation.
- Independent accounts, persistent shared posts, one poll vote per account, vote replacement, closed-poll results.
- Comments and replies, separate post/comment upvotes, author-only deletion.
- Account-specific saved posts and explicitly selected category interests.
- Profile display name, bio, and avatar initial editing.
- Basic report submission saved to the database (report management is a later milestone).
- Search, separate category/content filters, chronological and upvote sorting, shared post URLs, and URL-based navigation state.
- Loading/error/retry feedback; failed writes retain form inputs.

## Planned / incomplete

Email verification and password recovery are not connected. Their API endpoints return a clear `503 EMAIL_NOT_CONFIGURED`, without claiming that any email was sent. Next work includes a mail adapter with a local outbox, token verification/reset, author editing, image file storage, report management, and onboarding.

Ratings require a fixed object directory and a confirmed creation-permission/scale rule. Overall/weekly participation rankings and interest recommendation mixing remain separate work: the API prepares distinct-participant counts, but the current UI's **Most upvoted** control is explicitly an upvote sort, not the project's final popularity algorithm. A weekly ranking must consider all posts' activity in the last seven days, not only posts created this week. See the rule questions in the requirements tracker.

## Commands

```bash
npm run typecheck
npm run build
npm test
npm run test:e2e
```

`npm test` runs API integration tests in an isolated temporary database. `npm run test:e2e` starts isolated API/UI servers and two browser sessions; it does not use your development database. Browser checks require Google Chrome or a Playwright Chromium installation (`npx playwright install chromium`). Generated screenshots go to ignored `test-results/`.

For separate terminals, use `npm run dev:api` and `npm run dev:ui`. The separate API command watches backend files; when using the combined `npm run dev`, restart after backend edits. A production frontend build is written to `dist/`; `npm run preview` previews it while the API is running. Build/preview are local checks, not deployment.

## Structure and project plan

- `src/components/`: existing UI and forms.
- `src/context/AppContext.tsx`: view state and application actions; no shared-data localStorage.
- `src/api.ts`: one client for all API requests and errors.
- `src/lib/`: URL navigation and display formatting.
- `server/`: HTTP API, input/permission rules, authentication, schema, seed fixtures.
- `tests/`: meaningful API and browser integration checks.
- [Project plan](docs/PROJECT_PLAN.md): work packages, subtasks, dependencies, acceptance, and suggested team ownership.
- [Requirements tracker](docs/REQUIREMENTS_STATUS.md): implemented scope, remaining scope, and draft rules to reconcile with the latest FR/US.
- [Architecture](docs/ARCHITECTURE.md): data model, API, and rationale.
- `presentation/`: the previous UI presentation snapshot and scripts; these are not automatically updated with every application change.

This is a local, single-process course-project baseline. State reads are not paginated, and there is no production hosting configuration. SQLite can be replaced behind the API if actual hosting needs require it; no frontend rewrite or cloud-resource setup is needed now. Relay resources are not used.
