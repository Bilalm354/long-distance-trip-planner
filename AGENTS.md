<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Database

Price history lives in a free-tier Neon Postgres (`DATABASE_URL`): `fare_observations`, plus `trip_rooms` and `room_votes` for shared votes.

- **Migrations run by themselves** in every Vercel build, previews included (`vercel.json` runs `scripts/migrate.mjs`). Ask the owner before pushing a new file in `db/migrations`. Never edit one that has been applied.
- Never store personal data. Fares are a route, dates, price and time. Votes are a random room code, a traveller's position (0 to 3) and a city: names and the trip itself stay in the link.
- Free tier only. Ask before anything that costs money.
- Reading saved fares must never call SerpApi.

## Deploys

Vercel's Hobby plan allows 100 deployments a day, shared by every project on the `bilal-and-haffi` team, and every push to a branch uses one. Once they are used up, nothing reaches production for up to 24 hours, so batch commits before pushing. `docs/*` and `dependabot/*` branches skip previews (`vercel.json`): rely on CI for them, and use another branch name for anything that needs a preview.

## Working with the owner

Applies to any agent (Claude Code, Antigravity, others). The owner works from a phone.

- **Questions:** multiple choice, up to 4 per round, more rounds if needed. "Grill me" always means grill, even on a plain question: answer it first, then ask.
- **Make vs discuss:** "make / change X" means build it and ship it. If we're only discussing an idea, show mockups before building.
- **Vague feedback** ("I don't like this screen"): screenshot the current screen first, then ask with options.
- **Parallel sessions** may touch the same files: before merging, pull `main`, resolve conflicts and rerun the checks without asking.
- **New chat** for each unrelated feature or when context is large: save a handoff prompt in `docs/` and give it in one line.
- **Finished work** ends with: the live or preview link, one phone-sized screenshot of what changed (if visual), 1-3 bullets on what changed from the user's view, 1-2 follow-up ideas, and the rough session cost if the tool can tell.
- Short answers, no em dashes, no ASCII diagrams. Never spoil films, TV or sport. Setup steps for the owner: numbered, a direct link for every step, only the ones an agent can't do.

## Analytics

- **Visitor counts:** Vercel Web Analytics via `SiteAnalytics` in the root layout. `lib/analyticsUrl.ts` strips queries and ids from every URL first: extend it when a new route has an id or secret in its path.
