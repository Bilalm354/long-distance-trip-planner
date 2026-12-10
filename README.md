# TwoWay — Long-Distance Meetup Trip Planner

A zero-signup Next.js trip planner built for long-distance couples and friends departing from different airports — pre-configured for **Bilal (`EMA`, East Midlands UK)** and **Ansouska (`RIX`, Riga Latvia)**.

Instead of opening separate Skyscanner/Google Flights tabs for every person and manually comparing hotels, **TwoWay** ranks shared destinations by **combined flight + shared hotel cost**, **airport/arrival-time sync**, and **local food deals**.

## Deploy to Vercel (1-Click)

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/import?s=https%3A%2F%2Fgithub.com%2FBilalm354%2Flong-distance-trip-planner)

Or import `Bilalm354/long-distance-trip-planner` directly from [vercel.com/new](https://vercel.com/new) — `vercel.json` is pre-configured for Next.js in London (`lhr1`).

## Features

- **Single-Planner Zero-Auth Workflow:** One person plans for everyone (2–4 travelers) with zero logins. Edit names, swap from 20+ UK/Baltic/European origin airports, use quick nearby hub chips (`BHX`, `MAN`, `STN`, `VNO`, `TLL`), and set individual baggage tiers (`Under-seat`, `Overhead cabin`, `20kg checked`).
- **Exact & Flexible Date Modes:** Search specific dates with quick weekend presets, or scan across a flexible month / next 3 months (`2`, `3`, `4`, or `7` nights; `Fri–Mon`, `Thu–Sun`, `Midweek`, or `Any`).
- **Stay Tier & Combined Cost Ranking:** Switch globally between `Budget`, `Boutique`, and `Splurge` stays so destination rankings reflect real `Flight A + Flight B + Shared Hotel` totals. Flags split-airport traps (e.g., Rome `CIA` vs `FCO`) with transfer tips and displays visual landing-time sync timelines.
- **Visit Home Mode:** Toggle *"Include visiting RIX directly"* to compare flying straight `EMA → RIX` alongside neutral third-city meetups.
- **Direct Airline & Booking Deep Links:** Jump straight from any traveler's flight leg to **Ryanair**, **airBaltic**, **Jet2**, **easyJet**, **Google Flights**, or **Skyscanner**, plus **Booking.com**, **Google Hotels**, **TheFork**, and **Google Maps**.
- **Deep-Link Sharing, WhatsApp Export & 50/50 Split:** Share URLs that open straight to a specific city (`?dest=prague`), copy a formatted WhatsApp trip summary, compare shortlisted options in the **Trip Board**, and calculate the exact 50/50 settlement inside the **Checklist** tab.
- **Optional Live Flight API Hook:** Ships with a fast, zero-key 2026 seasonal UK/Baltic route graph + pre-filled live deep links. Optionally set `DUFFEL_ACCESS_TOKEN` in `.env.local` (or Vercel Environment Variables) to enable live Duffel fare enrichment on exact-date searches.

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
