# TwoWay — Product & Engineering Spec

**Repository:** [`Bilalm354/long-distance-trip-planner`](https://github.com/Bilalm354/long-distance-trip-planner)  
**Product Name:** TwoWay — Long-Distance Meetup Trip Planner  
**Current Baseline:** V1.2 (`main`, P0 live QA & asset polish)

---

## 1. Product Vision & Non-Negotiable Principles

TwoWay helps long-distance couples and friends flying out of different home airports plan one shared meetup trip in a single interface — starting with **Bilal (`EMA`, East Midlands UK)** and **Anoushka (`RIX`, Riga Latvia)**, and supporting 2–4 travelers.

Instead of opening separate Skyscanner, Google Flights, Booking.com, and Google Maps tabs for each person, TwoWay computes combined totals and travel coordination in one view.

### Principles to Preserve
1. **Single-planner, zero-auth workflow:** One person plans for everyone with zero logins or onboarding gates. Keep the barrier to entry near zero.
2. **True combined trip cost ranking:** Rank destinations by `Flight A + Flight B (+ optional extra travelers) + bag fees + shared hotel` rather than misleading solo headline fares.
3. **Arrival-time sync & split-airport trap detection:** Show visual arrival timelines and explicitly warn when travelers land at different airports in the same metro area (e.g., Rome `CIA` vs `FCO`).
4. **Exact & Flexible date modes + Visit Home:** Support pinned trip dates as well as scanning across flexible weekend/midweek windows, plus an optional toggle to compare flying directly to `RIX` alongside neutral third-city meetups.
5. **Actionable booking deep links & local food deals:** Every card and detail drawer must connect directly to live airline, flight aggregator, hotel, and dining/map URLs.

---

## 2. Tech Stack, Design System & Engineering Guardrails

### Stack (`package.json`)
- **Framework:** Next.js `16.5.1` (App Router, Turbopack, Cache Components)
- **UI Runtime:** React `19.3.1`, TypeScript `5`, `lucide-react` (`^1.89.0`)
- **Testing & Linting:** Vitest `5.1.2`, ESLint `10` (`eslint-config-next` `16.5.1`)

### Styling & Visual Tokens (`src/app/globals.css` & `src/app/layout.tsx`)
- **Strict Vanilla CSS + CSS Modules only — NO Tailwind CSS.**
- **Color palette (`src/app/globals.css`):**
  - Surfaces: `--bg-canvas: #f7f4ee`, `--bg-surface: #ffffff`, `--bg-sand: #efeae0`, `--bg-sand-hover: #e6dfd2`
  - Typography: `--text-ink: #181a1f`, `--text-slate: #5b606a`, `--text-muted: #767b84`
  - Accents & status: `--accent-terracotta: #c45531` (`--accent-terracotta-hover: #a94322`, `--accent-terracotta-tint: #f9ece7`), `--status-sage: #246a55`, `--status-amber: #b06a14`
- **Fonts (`next/font/google`):**
  - Display headings: `--font-fraunces`
  - UI body: `--font-jakarta`
  - Numeric prices/codes (`tabular-nums`): `--font-jetbrains`

### React 19 & Next.js 16 Guardrails
- Follow ESLint React 19 rules strictly: **never call synchronous `setState` inside `useEffect`**. Client persistence uses `useSyncExternalStore` in `src/lib/tripBoardStore.ts` and keyed drawer remounting in `src/components/PlannerClient.tsx`.
- Keep `vercel.json` (`framework: "nextjs"`, `regions: ["lhr1"]`) and `next.config.ts` (`images: { dangerouslyAllowSVG: true }`) intact so custom destination `.svg` artwork renders through Next.js `<Image>`.

### Required Verification Gates
Before pushing any changes:
- `npm test` (Vitest)
- `npm run lint` (ESLint, 0 errors/warnings)
- `npm run build` (`next build`)
- Browser QA on both desktop (`1440×900`) and mobile (`390×844` with `0px` horizontal overflow and single-line header rendering)

---

## 3. Repository Architecture & File Map

### Data Layer (`src/data/`)
- `src/data/airports.ts`: `37` curated UK, Baltic, and European departure/destination airports.
- `src/data/destinations.ts`: `19` curated destinations (`prague`, `krakow`, `budapest`, `berlin`, `vienna`, `milan`, `rome`, `venice`, `barcelona`, `malaga`, `alicante`, `malta`, `dublin`, `tenerife`, `larnaca`, `paphos`, `palma`, `dubrovnik`, `riga`) with stay tiers (`budget`, `boutique`, `splurge`), arrival tips, and curated food deals.
- `src/data/routes.ts`: `39` core route templates (`EMA` / `RIX` direct schedules, seasonal months, bag fees, base return fares) with algorithmic fallback routing for expanded nearby/European hubs.

### Core Domain Logic (`src/lib/`)
- `src/lib/types.ts`: Shared TypeScript contracts (`SearchQuery`, `HotelTier`, `ActualTripCosts`, `SavedChecklistState`, search result types).
- `src/lib/defaultQuery.ts`: Default planner config (`Bilal` from `EMA`, `Anoushka` from `RIX`, `hotelTier: "budget"`).
- `src/lib/searchEngine.ts`: `searchMeetupTrips`, `pickHotelForTier`, exact-date & flexible-window evaluation, arrival-sync scoring, baggage fee calculation, combined cost sorting.
- `src/lib/deepLinks.ts`: Pre-filled booking URL generators — `buildSkyscannerUrl` (with `preferdirects=true` support), `buildAirlineDirectUrl` (Ryanair, airBaltic, Jet2 slug routes, easyJet deeplink, Wizz Air, Aer Lingus), Google Flights, Booking.com, Google Hotels, TheFork, Google Maps (with city-label sanitization).
- `src/lib/shareState.ts`: Search state + `?dest=<slug>` & `tier` query parameter serialization and `extractDestSlugFromParams`.
- `src/lib/splitCalculator.ts`: `calculateCoupleSplit` 50/50 settlement calculation from actual paid flight/hotel expenses.
- `src/lib/tripBoardStore.ts`: `localStorage`-backed Trip Board shortlist and Checklist/Actual-Cost persistence (`useSyncExternalStore` compatible).
- `src/lib/currency.ts`: `GBP £` / `EUR €` conversion and formatting.

### API & Optional Live Fare Provider Hook
- `src/app/api/search/route.ts`: `POST /api/search` executes `searchMeetupTrips` and optionally enriches the top `3` exact-date matches via `duffelProvider` when `DUFFEL_ACCESS_TOKEN` is configured.
- `src/lib/providers/types.ts` & `src/lib/providers/duffelAdapter.ts`: `DuffelFlightProvider` (`DUFFEL_ACCESS_TOKEN` is **strictly optional**; the app runs cleanly and deploys with zero environment variables configured).

### UI Components (`src/components/` + `src/app/`)
- `src/app/layout.tsx`, `src/app/page.tsx`, `src/app/globals.css`, `src/app/icon.svg`
- `src/components/PlannerClient.tsx` / `PlannerClient.module.css`
- `src/components/Header.tsx` / `Header.module.css` (single-line mobile polish under `420px`)
- `src/components/SearchBar.tsx` / `SearchBar.module.css` (traveler controls, `NEARBY_HUBS` chips, exact/flexible dates, global `Budget`/`Boutique`/`Splurge` stay tier switch, vibe & Visit Home filters)
- `src/components/AirportSelect.tsx` / `AirportSelect.module.css`
- `src/components/DestinationCard.tsx` / `DestinationCard.module.css`
- `src/components/RouteArcPreview.tsx`
- `src/components/TripDetailDrawer.tsx` / `TripDetailDrawer.module.css` (`Flights & Sync`, `Hotel`, `Food Deals`, `Checklist` tabs; direct airline buttons; `?dest=` copy-link + WhatsApp summary export; 50/50 split calculator)
- `src/components/ShortlistDrawer.tsx` / `ShortlistDrawer.module.css` (Trip Board + side-by-side **Quick Comparison** banner when 2+ trips are saved)

### Tests
- `tests/searchEngine.test.ts`: `10` Vitest unit tests covering meetup search ranking, Visit Home mode, baggage & tier repricing, flexible windows, direct carrier & clean city links, unique destination image asset integrity, share state params, and 50/50 split math.

---

## 4. Currently Shipped Scope (V1.0 + V1.1)

- Multi-origin setup (`EMA` + `RIX` defaults, 2–4 travelers, editable names, baggage tiers, nearby airport quick-swap chips: `BHX`/`MAN`/`STN` and `VNO`/`TLL`).
- Exact-date search + quick weekend presets, and Flexible-date scanning (`2`/`3`/`4`/`7` nights; `Fri–Mon`, `Thu–Sun`, `Midweek`, `Any`; single month or next 3 months).
- Global Stay Tier selector (`Budget` / `Boutique` / `Splurge`) dynamically repricing destination rankings and trip totals.
- Visit Home toggle (`Include visiting RIX directly`).
- Destination cards with combined total, per-person average, arrival-sync visual timelines, split-airport warnings, and vibe filters.
- 4-tab `TripDetailDrawer` (`Flights & Sync`, `Hotel`, `Food Deals`, `Checklist`) with direct airline links, hotel/food links, `?dest=<slug>` deep-link sharing, formatted WhatsApp summary export, and Actual Prices & 50/50 Couple Split Calculator.
- `ShortlistDrawer` (Trip Board) with side-by-side Quick Comparison when 2+ destinations are saved.
- Custom compass favicon (`src/app/icon.svg`), OpenGraph/Twitter social metadata (`src/app/layout.tsx`), bespoke SVGs for `riga` (`public/images/destinations/riga.svg`) and `dublin` (`public/images/destinations/dublin.svg`), and `< 420px` single-line header responsive rules.

---

## 5. Known Limitations & Technical Debt

1. **Estimated baseline fares by default:** Card flight totals come from seasonal heuristics unless `DUFFEL_ACCESS_TOKEN` is enabled, and Duffel requires business/KYC approval for live mode while generally omitting Ryanair and Jet2.
2. **Client-only persistence:** Saved Trip Board trips and Checklist split entries live in `localStorage` (+ URL query state), not synced across separate devices in real time.
3. **Single-direction Visit Home:** Currently supports visiting `RIX` directly (`EMA → RIX`), not the reverse (`RIX → UK/EMA` to visit Bilal).
4. **Limited automated UI/link test coverage:** `tests/searchEngine.test.ts` covers domain logic, deep links, and destination asset integrity (`10` tests), with no automated React component or Playwright E2E regression tests yet.

---

## 6. Prioritized Roadmap & Future Tasks

### P0 — Verify Live Vercel Deployment & Polish Quick Wins (✅ Completed in V1.2)
1. ✅ **Verify Vercel Deployment via Vercel MCP:** Inspected deployment status, production URL (`https://long-distance-trip-planner.vercel.app`), build logs, zero runtime errors, and `lhr1` region execution.
2. ✅ **Full Live Production Browser Audit & Mobile Drawer Polish:** Audited desktop (`1440×900`) and mobile (`390×844`); fixed mobile `TripDetailDrawer` tab bar overflow/scrollbar, compact action strip, single-line `"Saved in Board"` CTA, and PNR placeholder fit.
3. ✅ **Replace the 4 Reused Destination Images & Clean Starter Boilerplate:** Added dedicated photography (`tenerife.jpg`, `paphos.jpg`) and bespoke SVGs (`larnaca.svg`, `palma.svg`), and removed unused Create Next App files in `public/` plus redundant `src/app/favicon.ico`.
4. ✅ **Audit & Harden External Deep Links (`src/lib/deepLinks.ts`):** Fixed Jet2 city/airport slug URLs, upgraded easyJet to prefilled `/deeplink`, added Wizz Air route links, and sanitized `(Visit Anoushka)` from `Riga` hotel/food searches.

### P1 — Live Budget-Airline Pricing (No Travel-Agency KYC)
- Add a new `LiveFlightProvider` implementation alongside `src/lib/providers/duffelAdapter.ts` (e.g., Google Flights via SerpApi or Amadeus/Kiwi) capable of fetching real-time Ryanair, Jet2, easyJet, and airBaltic prices with response caching and clear per-leg `Live` vs `Est.` badges.

### P2 — Flexible Weekend Price Matrix & Reverse Visit-Home
- Add an interactive month/weekend heatmap comparing combined `EMA` + `RIX` trip prices across every `Fri–Mon` / `Thu–Sun` window in a chosen month.
- Support reverse Visit Home mode (**Anoushka visiting Bilal in the UK**, e.g., `RIX → EMA / BHX / STN`) in addition to visiting `RIX`.

### P3 — Zero-Login Shareable Trip Rooms & Fare-Drop Alerts
- Optional lightweight database (e.g., Vercel Postgres / Neon / Supabase) enabling shareable `/trip/<roomId>` collaborative checklists, quick voting/notes, and scheduled fare-drop email/Telegram notifications for shortlisted routes.

### P4 — Live Hotel Inventory, Interactive Map & Mobile Packaging
- Real-time hotel rate integration, a map view plotting airport-to-hotel transfer times alongside curated food deals, and optional PWA installability (or mobile wrapper later if desired).
