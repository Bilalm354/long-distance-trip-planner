# Roadmap

Decided with the owner. Priority when choices conflict: impress a recruiter in the first 30 seconds, while staying useful for real trips.

## Shipped

1. **Quota guard.** Validation, a limit per visitor, and a site-wide cap of 25 live searches a day (`src/lib/liveFareGuard.ts`).
2. **Meeting map first screen.** Animated map, blue and pink theme, and the search form collapsed to one line.
3. **CI.** GitHub Actions runs lint, typecheck, tests and build on every pull request and on `main` (`.github/workflows/ci.yml`).

## Next

4. **Real price history.** Save every live fare to a database and show "last seen £X, 2 days ago". Needs a database choice and owner approval for the first migration.
5. **Proof for recruiters.** A "How it works" page with a GitHub link, browser tests in CI, and a "Try a demo trip" button.

## Undecided

- Shared trip room, fairness score, or next visit countdown. Decide after step 4.

## Known gaps

- The limit per visitor is held in each server instance's memory. A Vercel firewall rule would enforce it at the edge.
- Month heatmaps are flat because estimates vary by season and weekday only. Price history fixes this.
