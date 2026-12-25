# TwoWay: Long-Distance Meetup Trip Planner

[![CI](https://github.com/Bilalm354/long-distance-trip-planner/actions/workflows/ci.yml/badge.svg)](https://github.com/Bilalm354/long-distance-trip-planner/actions/workflows/ci.yml)

**▶ Live: [long-distance-trip-planner.vercel.app](https://long-distance-trip-planner.vercel.app)** (no sign-up)

A trip planner for couples and friends who live in different countries. Instead of opening Skyscanner, Google Flights and Booking.com once per person and comparing in a spreadsheet, TwoWay ranks meetup cities by the **real combined cost**: every traveller's return flight, their bag fees and one shared hotel. It also lines up arrival times, warns about split-airport traps, and links straight to the booking pages.

It started as a tool for a real trip between East Midlands (EMA) and Riga (RIX), which are the default airports. It works for 2–4 travellers from 37 UK, Baltic and European airports.

Next.js 16 (App Router, Cache Components) · React 19 · TypeScript · CSS Modules · SerpApi (Google Flights) · Neon Postgres · Vercel Runtime Cache · Vitest

## What it does

- **Combined cost ranking** across 20 curated destinations: `Flight A + Flight B (+ more travellers) + bag fees + shared hotel`, at Budget, Boutique or Splurge stay tiers.
- **Exact or flexible dates.** Pin dates with weekend presets, or scan a month or the next three months for Fri–Mon, Thu–Sun or midweek trips.
- **Weekend price matrix.** A month heatmap comparing every Thursday and Friday departure window across cities.
- **Visit home in either direction.** Compare flying straight to one person's home airport with meeting in a third city.
- **Arrival sync and traps.** A timeline of when each person lands, and warnings when a city has two airports (for example Rome CIA vs FCO).
- **Live fares on demand.** Per-leg Google Flights prices (Ryanair, Jet2, easyJet, airBaltic and others) with `Live`, `Est.` or `No direct` badges and price-insight tags.
- **Price history.** Every live fare is saved, so a leg can show "Last seen £49, 2 days ago" and the month heatmap uses real fares where it has them. Estimates are dashed and marked `~`.
- **Booking deep links** to airlines, Google Flights, Skyscanner, Booking.com, Google Hotels, TheFork and Google Maps, pre-filled with the trip.
- **Share and settle up.** Share links that open on a city (`?dest=prague`) and preview its price and map in chat apps, a WhatsApp summary, a Trip Board shortlist, and a 50/50 cost split from what each person actually paid.

## How it works

```
 SearchBar (travellers, airports, dates, tier)
        │
        ▼
 lib/searchEngine ── data/routes (seasonal route graph, bag fees, base fares)
        │           data/destinations (hotels by tier, arrival tips, food deals)
        │  rank by combined cost + arrival sync
        ▼
 DestinationCard / TripDetailDrawer / WeekendPriceMatrix
        │  "Live" button (on demand only)
        ▼
 /api/live-fares, /api/price-matrix ──► SerpApi Google Flights + Calendar
        │  'use cache: remote' for 12 h, shared by every visitor
        ▼
 lib/liveOverlay: replace estimates with live prices per leg, keep bag fees, re-rank
```

**Free by design.** The app works with no API key: estimates come from a hand-checked seasonal route graph. Live prices use SerpApi's free tier (250 searches a month), so lookups only happen when someone asks, are batched (at most 3 destinations), cached for 12 hours across all visitors, and shown with a quota badge.

**Saved fares cost nothing to read.** Each live check saves the route, dates, price and time to Postgres, and nothing about the visitor. `/api/saved-fares` only reads that table, so it can never spend a live search. Without a `DATABASE_URL` the app runs on estimates and live checks alone.

**Pure domain logic.** Ranking, the live-price overlay, the price matrix, share links and the cost split are pure TypeScript in `src/lib`, tested without a browser.

**No accounts.** One person plans for everyone. The Trip Board and checklist live in `localStorage` and the URL.

## Develop

```bash
npm install
npm run dev     # http://localhost:3000
npm test        # Vitest
npm run test:e2e  # Playwright, after npm run build
npm run lint
npm run typecheck
npm run build
```

GitHub Actions runs lint, typecheck, unit tests, browser tests and build on every pull request and on `main`. It has no API keys, so it never spends live searches.

Live fares are optional. Copy `.env.example` to `.env.local` and set `SERPAPI_API_KEY` (free at serpapi.com). `DUFFEL_ACCESS_TOKEN` enables the older Duffel provider instead.

See [`SPEC.md`](SPEC.md) for the full architecture, file map and roadmap.

## Project layout

```
src/app/              page, layout, /api/live-fares, /api/price-matrix, /api/saved-fares, /api/search (legacy Duffel)
src/components/       planner, search bar, destination cards, trip drawer, price matrix, shortlist
src/data/             airports, destinations, seasonal routes
src/lib/              searchEngine, liveOverlay, priceMatrix, deepLinks, shareState, splitCalculator
src/lib/providers/    SerpApi (with remote cache) and Duffel adapters
db/migrations/        SQL, applied by scripts/migrate.mjs before each Vercel build
tests/                Vitest unit tests, plus a database test that needs a local TEST_DATABASE_URL
e2e/                  Playwright browser tests
```
