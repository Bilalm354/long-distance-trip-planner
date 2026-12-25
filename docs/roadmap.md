# Roadmap

Decided with the owner. Priority when choices conflict: impress a recruiter in the first 30 seconds, while staying useful for real trips.

## Shipped

1. **Quota guard.** Validation, a limit per visitor, and a site-wide cap of 25 live searches a day (`src/lib/liveFareGuard.ts`).
2. **Meeting map first screen.** Animated map, blue and pink theme, and the search form collapsed to one line.
3. **CI.** GitHub Actions runs lint, typecheck, tests and build on every pull request and on `main` (`.github/workflows/ci.yml`).
4. **Real price history.** Every live fare is saved to a free Neon Postgres (route, dates, price and time only). Legs show "last seen £X, 2 days ago", and the month heatmap uses saved fares where they exist, with estimates dashed and marked `~`. Neon because Supabase's free plan was full.
5. **How it works page and demo trip.** `/how-it-works` runs the real ranking code for its worked example. The demo is three friends (`src/lib/demoTrip.ts`).
6. **Share previews.** Trip links show their city, price and map in chat apps (`src/lib/sharePreview.ts`, `/api/og`).
7. **Browser tests in CI.** Playwright on phone and desktop sizes against a production build (`e2e/`).
8. **Weekly demo fares.** A Vercel schedule checks the demo trip's top city every Thursday, when its dates move on, for 3 searches (`/api/cron/demo-fares`). The map shows the real total when every flight has a fare seen in the last 8 days.
9. **Trip vote.** "Vote together" makes one link where each traveller likes cities. When everyone likes the same one, every screen says so and the map flies there. Pages check for new votes every 4 seconds while in view and stop after 10 idle minutes, so an open tab can't keep the free database awake. At most 200 new rooms a day, each deleted after 90 days (`src/lib/tripRooms.ts`).

## Undecided

- Fairness score, or next visit countdown.

## Known gaps

- Anyone with a vote link can vote as any traveller. That is fine between friends, and proper identity would need accounts.
- The limit per visitor is held in each server instance's memory. A Vercel firewall rule would enforce it at the edge.
- Month heatmaps stay flat for routes nobody has checked live yet, because estimates vary by season and weekday only. They fill in as fares are saved.
- Fares from the unused Duffel provider are not saved.
