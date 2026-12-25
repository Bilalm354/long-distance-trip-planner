# Roadmap

Decided with the owner. Priority when choices conflict: impress a recruiter in the first 30 seconds, while staying useful for real trips.

## Shipped

1. **Quota guard.** Validation, a limit per visitor, and a site-wide cap of 25 live searches a day (`src/lib/liveFareGuard.ts`).
2. **Meeting map first screen.** Animated map, blue and pink theme, and the search form collapsed to one line.
3. **CI.** GitHub Actions runs lint, typecheck, tests and build on every pull request and on `main` (`.github/workflows/ci.yml`).
4. **Real price history.** Every live fare is saved to a free Neon Postgres (route, dates, price and time only). Legs show "last seen £X, 2 days ago", and the month heatmap uses saved fares where they exist, with estimates dashed and marked `~`.

## Next

5. **Proof for recruiters.** A "How it works" page with a GitHub link, browser tests in CI, and a "Try a demo trip" button.

## Undecided

- Shared trip room, fairness score, or next visit countdown. Step 4 has shipped, so this is ready to decide.

## Known gaps

- The limit per visitor is held in each server instance's memory. A Vercel firewall rule would enforce it at the edge.
- Month heatmaps stay flat for routes nobody has checked live yet, because estimates vary by season and weekday only. They fill in as fares are saved.
- Fares from the unused Duffel provider are not saved.
