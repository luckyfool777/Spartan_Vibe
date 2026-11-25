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

Open the feed as a guest. Use **Sign in** to create an account with a username and password or use a local development fixture:

| Username | Password |
| --- | --- |
| skye | SpartanDemo2026! |
| hoang | SpartanDemo2026! |
| jingfu | SpartanDemo2026! |
| meron | SpartanDemo2026! |

New accounts can participate immediately and edit their display name, bio, avatar, and interests in Profile. The optional `ACCOUNT_MODE=email` setting enables local testing for verification and password reset using the private outbox. See the [local testing guide](docs/LOCAL_TESTING.md).

## Course demo

Run `npm run build` and `npm run start:demo`, then open <http://localhost:3003/>. This serves the built frontend with a separate database of fictional examples. Demo accounts and contributions reset on every restart. Run `npm run start:showcase` for the read-only version at <http://localhost:3002/>. See the [Render deployment guide](docs/SHOWCASE_DEPLOYMENT.md).

## Verify the core flow

1. In a normal browser window, sign in as `skye` and create a poll. Publish it and copy its Share link.
2. In an incognito/private window, sign in as `hoang`, open that link, and vote.
3. Change the vote. The total stays at one. Reload; the vote is still saved.
4. Return to Skye's window. Results refresh on window focus or within 10 seconds; Skye has no Hoang selection. Skye's first vote makes the total two.
5. Restart the application and verify that the post, votes, comments, interests, and saved posts remain.

The API independently checks accounts, authorship, poll deadlines, option membership, and input. Poll votes and post upvotes are separate records. Counts come from database rows rather than the old prototype's thousands of fabricated votes. The original browser `localStorage` demo data is left untouched and is not automatically imported as real multi-user data.

## Current working scope

- Registration, password login, logout, and cookie-based sessions.
- Discussion, Poll, Rating, and two-choice Battle creation. Each type supports an optional uploaded image. Title and ballot question can differ. Cancel discards the draft.
- Rating topics link to a fixed subject. A student's 1–5 score is shared across topics for that subject.
- Category rating rankings sort by average score, then rating count, and exclude unrated subjects.
- Guests can browse, search, filter, and open shared topics in read-only mode.
- Independent accounts, persistent shared posts, one poll vote per account, vote replacement, closed-poll results.
- Top-level comments and one level of replies. Authors can edit and delete their own items. Deleting a top-level comment removes its replies.
- Account-specific saved posts and explicitly selected category interests.
- Authors can edit their own post details and attachments. Published ballot and rating settings stay fixed. Discussion titles and categories can be edited.
- Profile display name, bio, avatar photo, and fallback initial editing.
- Profiles show join date and published topics. Closing a regular account revokes its sessions and anonymizes its retained posts and comments.
- Reports for posts and comments, plus a private moderator queue for reviewing, dismissing, or hiding content.
- Search, separate category/content filters, Popular, This week, For you, newest, and upvote sorting. Topic links and filters use the URL.
- Loading/error/retry feedback; failed writes retain form inputs.

## Planned / incomplete

Next work includes staff controls for categories and archives, account preferences, and a production mail adapter. Uploads are local PNG, JPEG, and WebP files up to 5 MiB in `server/.data/uploads/` (or `DATA_DIR/uploads/`). Back up the data directory to preserve both the SQLite data and image files. Unreferenced uploads are kept on disk until cleanup is implemented.

Rating subjects come from the local Dining & Housing and Parking catalog. Catalog creation and merging are planned. **Popular** and **This week** count distinct accounts that vote, rate, or comment on a topic. Weekly ordering uses activity in the past seven days regardless of publication date, with newer topics first on ties. **For you** alternates interests (weekly order) and overall popularity, and skips repeated topics.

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
- [Project plan](docs/PROJECT_PLAN.md): work packages, subtasks, dependencies, and previous acceptance results.
- [Implementation backlog](docs/IMPLEMENTATION_BACKLOG.md): current ordered checklist based on the course requirements.
- [Local testing guide](docs/LOCAL_TESTING.md): sample accounts, outbox verification, Rating, moderation, editing, and image upload.
- [Requirements tracker](docs/REQUIREMENTS_STATUS.md): implemented scope, remaining scope, and draft rules to reconcile with the latest FR/US.
- [Architecture](docs/ARCHITECTURE.md): data model, API, and rationale.
- `presentation/`: the previous UI presentation snapshot and scripts; these are not automatically updated with every application change.

This is a local, single-process course-project baseline. State reads are not paginated, and there is no production hosting configuration. SQLite can be replaced behind the API if actual hosting needs require it; no frontend rewrite or cloud-resource setup is needed now. Relay resources are not used.
