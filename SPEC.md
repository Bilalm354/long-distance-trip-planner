# TwoWay — Product & Engineering Spec

**Repository:** [`Bilalm354/long-distance-trip-planner`](https://github.com/Bilalm354/long-distance-trip-planner)  
**Product Name:** TwoWay — Long-Distance Meetup Trip Planner  
**Current Baseline:** V1.3 (`main`, P1 live Google Flights via SerpApi + P2 Monthly Weekend Price Matrix & Reverse Visit Home)

---

## 1. Product Vision & Non-Negotiable Principles

TwoWay helps long-distance couples and friends flying out of different home airports plan one shared meetup trip in a single interface — starting with **Bilal (`EMA`, East Midlands UK)** and **Anoushka (`RIX`, Riga Latvia)**, and supporting 2–4 travelers.

Instead of opening separate Skyscanner, Google Flights, Booking.com, and Google Maps tabs for each person, TwoWay computes combined totals and travel coordination in one view.

### Principles to Preserve
1. **Single-planner, zero-auth workflow:** One person plans for everyone with zero logins or onboarding gates. Keep the barrier to entry near zero.
2. **True combined trip cost ranking:** Rank destinations by `Flight A + Flight B (+ optional extra travelers) + bag fees + shared hotel` rather than misleading solo headline fares.
3. **Arrival-time sync & split-airport trap detection:** Show visual arrival timelines and explicitly warn when travelers land at different airports in the same metro area (e.g., Rome `CIA` vs `FCO`).
4. **Exact & Flexible date modes + Bidirectional Visit Home:** Support pinned trip dates, scanning across flexible weekend/midweek windows, full-month Fri–Mon / Thu–Sun price heatmaps, and independent stay-at-home toggles for both travelers (`EMA` and `RIX`).
5. **Actionable booking deep links & local food deals:** Every card and detail drawer must connect directly to live airline, flight aggregator, hotel, and dining/map URLs.

---

## 2. Tech Stack, Design System & Engineering Guardrails

### Stack (`package.json`)
- **Framework:** Next.js `16.5.1` (App Router, Turbopack, Cache Components + `'use cache: remote'`)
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
- Keep `vercel.json` (`framework: "nextjs"`, `regions: ["lhr1"]`) and `next.config.ts` (`cacheComponents: true`, `partialPrefetching: true`, `images: { dangerouslyAllowSVG: true }`) intact so custom destination `.svg` artwork and `'use cache: remote'` work on Vercel Runtime Cache.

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
- `src/data/destinations.ts`: `20` curated destinations (`east-midlands`, `prague`, `krakow`, `budapest`, `berlin`, `vienna`, `milan`, `rome`, `venice`, `barcelona`, `malaga`, `alicante`, `malta`, `dublin`, `tenerife`, `larnaca`, `paphos`, `palma`, `dubrovnik`, `riga`) with stay tiers (`budget`, `boutique`, `splurge`), arrival tips, and curated food deals.
- `src/data/routes.ts`: Core verified UK/Baltic route templates (`EMA` / `RIX` direct schedules, seasonal months, bag fees, base return fares) with honest estimated fallback routing when checking non-core hubs.

### Core Domain Logic (`src/lib/`)
- `src/lib/types.ts`: Shared TypeScript contracts (`SearchQuery`, `HotelTier`, `LiveLegOverride`, `CityWeekendMatrix`, `SerpApiQuotaInfo`, `ActualTripCosts`, `SavedChecklistState`, search result types).
- `src/lib/defaultQuery.ts`: Default planner config (`Bilal` from `EMA`, `Anoushka` from `RIX`, both Stay-at-Home flags `true`, `hotelTier: "budget"`).
- `src/lib/searchEngine.ts`: `searchMeetupTrips`, `pickHotelForTier`, exact-date & flexible-window evaluation, arrival-sync scoring, baggage fee calculation, combined cost sorting.
- `src/lib/liveOverlay.ts`: Pure per-leg live fare overlay (`makeLiveLegKey`, `applyLiveOverridesToMatch`, `applyLiveOverridesToResponse`) preserving baggage fees and re-ranking totals.
- `src/lib/priceMatrix.ts`: P2 monthly weekend price matrix builder (`buildCityWeekendMatrix`, `buildMultiCityWeekendMatrix`, `getMonthWeekendWindows`) combining seasonal baseline routes with live Google Flights calendar feeds.
- `src/lib/deepLinks.ts`: Pre-filled booking URL generators — `buildSkyscannerUrl`, `buildAirlineDirectUrl` (Ryanair, airBaltic, Jet2 slug routes, easyJet deeplink, Wizz Air, Aer Lingus), Google Flights, Booking.com, Google Hotels, TheFork, Google Maps.
- `src/lib/shareState.ts`: Search state + `?dest=<slug>` & `tier` query parameter serialization, `extractDestSlugFromParams`, and WhatsApp export summary.
- `src/lib/splitCalculator.ts`: `calculateCoupleSplit` 50/50 settlement calculation from actual paid flight/hotel expenses.
- `src/lib/tripBoardStore.ts`: `localStorage`-backed Trip Board shortlist and Checklist/Actual-Cost persistence (`useSyncExternalStore` compatible).
- `src/lib/currency.ts`: `GBP £` / `EUR €` conversion and formatting.

### API & Live Fare Providers
- `src/app/api/live-fares/route.ts`: `GET` 0-credit status + SerpApi quota check (`connection()`) and `POST` on-demand per-leg Google Flights refresh (max 3 destinations, quota guardrails, `'use cache: remote'` 12h TTL).
- `src/app/api/price-matrix/route.ts`: `POST` on-demand monthly `google_flights_calendar` fetcher per flying traveler (1 credit for Visit Home, 2 credits for third-city meetup, 12h shared remote cache).
- `src/app/api/search/route.ts`: Legacy `POST /api/search` optional Duffel fallback when `DUFFEL_ACCESS_TOKEN` is used without SerpApi.
- `src/lib/providers/serpApiAdapter.ts` & `src/lib/providers/cachedSerpApi.ts`: Pure SerpApi Google Flights & Calendar provider (parses `best_flights` + `other_flights` for Ryanair/ULCCs, `price_insights`, and `account.json` quota) plus Vercel Runtime Cache `'use cache: remote'` wrapper.
- `src/lib/providers/duffelAdapter.ts`: Optional Duffel adapter preserved alongside SerpApi.

### UI Components (`src/components/` + `src/app/`)
- `src/app/layout.tsx`, `src/app/page.tsx`, `src/app/globals.css`, `src/app/icon.svg`
- `src/components/PlannerClient.tsx` / `PlannerClient.module.css`
- `src/components/Header.tsx` / `Header.module.css` (single-line mobile polish under `420px`)
- `src/components/SearchBar.tsx` / `SearchBar.module.css`
- `src/components/WeekendPriceMatrix.tsx` / `WeekendPriceMatrix.module.css` (expandable multi-city heatmap & embedded single-city drawer calendar)
- `src/components/AirportSelect.tsx` / `AirportSelect.module.css`
- `src/components/DestinationCard.tsx` / `DestinationCard.module.css` (per-leg `Live` / `Est.` / `No direct` pills + on-demand `Live` button)
- `src/components/RouteArcPreview.tsx`
- `src/components/TripDetailDrawer.tsx` / `TripDetailDrawer.module.css` (per-leg live refresh, `price_insights` deal tags, embedded Weekend Price Matrix, hotel/food/checklist tabs)
- `src/components/ShortlistDrawer.tsx` / `ShortlistDrawer.module.css`

### Tests
- `tests/searchEngine.test.ts`: Core routing, Visit Home symmetry, seasonality, deep links, asset integrity, share URLs, and 50/50 split tests.
- `tests/serpApiAndMatrix.test.ts`: Mocked SerpApi `other_flights` / `best_flights` / `no_direct_found` / calendar parsing, live fare overlay math, and monthly weekend price matrix calculations.

---

## 4. Currently Shipped Scope (V1.0 – V1.3)

- Multi-origin setup (`EMA` + `RIX` defaults, 2–4 travelers, editable names, baggage tiers, nearby airport quick-swap chips: `BHX`/`MAN`/`STN` and `VNO`/`TLL`).
- Bidirectional Stay-at-Home toggles (`Include Bilal's home EMA` & `Include Anoushka's home RIX`, both enabled by default).
- Exact-date search + quick weekend presets, Flexible-date scanning, and **Monthly Weekend Price Matrix** comparing every Thu & Fri departure window across cities (`0`-credit seasonal estimates + 1–2 credit live Google Flights calendar overlays).
- On-demand **Live Google Flights pricing via SerpApi** (`Ryanair`, `Jet2`, `easyJet`, `airBaltic`, etc.) with 12h shared Vercel Runtime Cache, currency-normalized keys, quota badge & guardrails, `price_insights` deal pills, and per-leg `Live` / `No live direct` / `Est.` badges.
- Global Stay Tier selector (`Budget` / `Boutique` / `Splurge`), Visit Home filtering, arrival-sync visual timelines, split-airport warnings, 4-tab `TripDetailDrawer`, `ShortlistDrawer`, WhatsApp export, and 50/50 couple split calculator.

---

## 5. Known Limitations & Technical Debt

1. **Free SerpApi monthly allowance (250 searches/mo):** Live lookups are intentionally on-demand with 12h remote caching and batch guardrails so normal planning stays well within quota; airline-direct calendar feeds like Jet2 occasionally return no calendar prices on Google Flights and cleanly fall back to seasonal estimates.
2. **Client-only persistence:** Saved Trip Board trips and Checklist split entries live in `localStorage` (+ URL query state), not synced across separate devices in real time.
3. **Limited browser E2E automation in CI:** Unit tests (`tests/*.test.ts`) cover domain logic, SerpApi parsing, live overlay math, and the weekend matrix, while UI E2E checks run manually via browser verification.

---

## 6. Prioritized Roadmap & Future Tasks

### P0 — Verify Live Vercel Deployment & Polish Quick Wins (✅ Completed in V1.2)
1. ✅ **Verify Vercel Deployment via Vercel MCP:** Inspected deployment status, production URL (`https://long-distance-trip-planner.vercel.app`), build logs, zero runtime errors, and `lhr1` region execution.
2. ✅ **Full Live Production Browser Audit & Mobile Drawer Polish:** Audited desktop (`1440×900`) and mobile (`390×844`); fixed mobile `TripDetailDrawer` tab bar overflow/scrollbar, compact action strip, single-line `"Saved in Board"` CTA, and PNR placeholder fit.
3. ✅ **Replace the 4 Reused Destination Images & Clean Starter Boilerplate:** Added dedicated photography (`tenerife.jpg`, `paphos.jpg`) and bespoke SVGs (`larnaca.svg`, `palma.svg`), and removed unused Create Next App files in `public/` plus redundant `src/app/favicon.ico`.
4. ✅ **Audit & Harden External Deep Links (`src/lib/deepLinks.ts`):** Fixed Jet2 city/airport slug URLs, upgraded easyJet to prefilled `/deeplink`, added Wizz Air route links, and sanitized `(Visit Anoushka)` from `Riga` hotel/food searches.

### P1 — Live Budget-Airline Pricing Without Travel-Agency KYC (✅ Completed in V1.3)
- ✅ Implemented `SerpApiFlightProvider` alongside `duffelAdapter.ts` using Google Flights (`best_flights` + `other_flights` for Ryanair/ULCC coverage), `'use cache: remote'` 12h shared caching, 0-credit quota badge/guardrails, `price_insights` deal badges, and per-leg `Live` / `Est.` / `No live direct` badges.

<<<<<<< HEAD
### P2 — Flexible Weekend Price Matrix & Reverse Visit-Home
- Add an interactive month/weekend heatmap comparing combined `EMA` + `RIX` trip prices across every `Fri–Mon` / `Thu–Sun` window in a chosen month.
- Support reverse Visit Home mode (**Anoushka visiting Bilal in the UK**, e.g., `RIX → EMA / BHX / STN`) in addition to visiting `RIX`.
=======
### P2 — Flexible Weekend Price Matrix & Reverse Visit-Home (✅ Completed in V1.3)
- ✅ Added `east-midlands` reverse Visit-Home destination (`RIX → EMA` direct) with both Stay-at-Home toggles enabled by default.
- ✅ Built `WeekendPriceMatrix` multi-city and single-city monthly heatmaps (`Fri–Mon` & `Thu–Sun`, `2n`/`3n`/`4n`), powered by instant verified seasonal estimates (`0` credits) plus on-demand SerpApi `google_flights_calendar` live overlays (`1–2` credits/month/city).
>>>>>>> 2b23096 (feat(p1+p2): add on-demand SerpApi live flight pricing and monthly weekend price matrix)

### P3 — Zero-Login Shareable Trip Rooms & Fare-Drop Alerts
- Optional lightweight database (e.g., Vercel Postgres / Neon / Supabase) enabling shareable `/trip/<roomId>` collaborative checklists, quick voting/notes, and scheduled fare-drop email/Telegram notifications for shortlisted routes.

### P4 — Live Hotel Inventory, Interactive Map & Mobile Packaging
- Real-time hotel rate integration, a map view plotting airport-to-hotel transfer times alongside curated food deals, and optional PWA installability (or mobile wrapper later if desired).
