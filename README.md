# TwoWay — Long-Distance Meetup Trip Planner

A zero-signup Next.js trip planner built for long-distance couples and friends departing from different airports — pre-configured for **Bilal (`EMA`, East Midlands UK)** and **Ansouska (`RIX`, Riga Latvia)**.

Instead of opening separate Skyscanner/Google Flights tabs for every person and manually comparing hotels, **TwoWay** ranks shared destinations by **combined flight + shared hotel cost**, **airport/arrival-time sync**, and **local food deals**.

## Features

- **Single-Planner Zero-Auth Workflow:** One person plans for everyone (2–4 travelers) with zero logins. Edit names, swap from 20+ UK/Baltic/European origin airports, and set individual baggage tiers (`Under-seat`, `Overhead cabin`, `20kg checked`).
- **Exact & Flexible Date Modes:** Search specific dates with quick weekend presets, or scan across a flexible month / next 3 months (`2`, `3`, `4`, or `7` nights; `Fri–Mon`, `Thu–Sun`, `Midweek`, or `Any`).
- **Combined Cost & Arrival Sync Scoring:** Ranks destinations by `Flight A + Flight B + Shared Hotel`, flags split-airport traps (e.g., Rome `CIA` vs `FCO`) with transfer tips, and displays visual landing-time sync timelines.
- **Visit Home Mode:** Toggle *"Include visiting RIX directly"* to compare flying straight `EMA → RIX` alongside neutral third-city meetups.
- **Hotels, Curated Food Deals & Booking Checklist:** Choose from 3 neighborhood hotel tiers (`Smart Budget`, `Boutique Pick`, `Date-Night Splurge`), browse local food discounts (`TheFork`, `NeoTaste`, `First Table`, and city market deals), export a **WhatsApp trip summary**, share via URL parameters, and track who has booked what in a browser-persisted **Trip Board**.
- **Optional Live Flight API Hook:** Ships with a fast, zero-key 2026 seasonal UK/Baltic route graph + pre-filled live deep links (`Google Flights`, `Skyscanner`, `Booking.com`, `Google Hotels`, `TheFork`, `Google Maps`). Optionally set `DUFFEL_ACCESS_TOKEN` in `.env.local` to enable live Duffel fare enrichment on exact-date searches.

## Local Setup

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Optional Live Fares (Duffel)

```bash
cp .env.example .env.local
# Add DUFFEL_ACCESS_TOKEN=duffel_test_...
```

## Verification Scripts

```bash
npm test      # Run Vitest unit test suite
npm run lint  # Run ESLint
npm run build # Run production Next.js build
```
