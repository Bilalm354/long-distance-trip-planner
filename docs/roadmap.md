# Roadmap

Decided with the owner. Priority when choices conflict: impress a recruiter in the first 30 seconds, while staying useful for real trips.

## Shipped

1. **Quota guard.** Validation, a limit per visitor, and a site-wide cap of 25 live searches a day (`src/lib/liveFareGuard.ts`).
2. **Meeting map first screen.** Animated map, blue and pink theme, and the search form collapsed to one line.
3. **CI.** GitHub Actions runs lint, typecheck, tests and build on every pull request and on `main` (`.github/workflows/ci.yml`).
4. **Real price history.** Each live lookup is stored in Neon Postgres (`db/schema.sql`, `src/lib/fareHistory.ts`) and shown with its age ("2d ago") for 30 days. Neon because Supabase's free plan was full and pauses idle projects.
5. **How it works page and demo trip.** `/how-it-works` runs the real ranking code for its worked example. The demo is three friends (`src/lib/demoTrip.ts`).

## Next

6. **Browser tests in CI.**

## Undecided

- Shared trip room, fairness score, or next visit countdown. Decide after step 4.

## Known gaps

- The limit per visitor is held in each server instance's memory. A Vercel firewall rule would enforce it at the edge.
- Month heatmaps still use estimates until someone loads the live calendar. Stored fares could fill them in.
