# Spartan Vibe

Spartan Vibe is an SJSU campus community UI prototype for discussions, polls,
campus topics, and student participation.

The current version is a frontend demo. It uses sample data and browser
`localStorage`; it is not connected to a real authentication service, backend,
or database.

## Requirements

- Node.js 22 or newer
- npm

## Run locally

```bash
npm install
npm run dev
```

Open <http://localhost:3000> in a browser. No API key or `.env` file is needed
for the current UI prototype.

## Other commands

```bash
npm run typecheck
npm run build
npm run preview
```

`npm run build` creates the production output in `dist/`.

## Current scope

- Demo login with four sample student profiles
- Feed, search, category filters, and sorting
- Discussion, poll, and photo post creation
- Poll voting and vote changes
- Post details, comments, saved posts, and joined communities
- Local persistence in the current browser

Real accounts, multi-user data, ratings, reporting, and backend persistence are
not implemented yet.
