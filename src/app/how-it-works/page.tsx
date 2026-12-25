import { ArrowUpRight, Compass } from "lucide-react";
import type { Metadata } from "next";
import { cacheLife } from "next/cache";
import Link from "next/link";
import headerStyles from "@/components/Header.module.css";
import { AIRPORTS } from "@/data/airports";
import { DESTINATIONS } from "@/data/destinations";
import { formatMoney } from "@/lib/currency";
import { buildDefaultSearchQuery } from "@/lib/defaultQuery";
import { DEMO_TRAVELERS, DEMO_TRIP_HREF } from "@/lib/demoTrip";
import { DAILY_LIVE_BUDGET } from "@/lib/liveFareGuard";
import {
  formatDisplayDate,
  getMatchScorePenalties,
  searchMeetupTrips,
} from "@/lib/searchEngine";
import styles from "./page.module.css";

const REPO = "https://github.com/Bilalm354/long-distance-trip-planner";

export const metadata: Metadata = {
  title: "How TwoWay works",
  description:
    "How TwoWay ranks meeting cities, checks live fares on a free budget, and what it still gets wrong.",
  openGraph: {
    title: "How TwoWay picks a city",
    description: "The ranking, the live fares and the trade-offs, explained.",
    type: "website",
    siteName: "TwoWay",
    images: [{ url: "/api/og", width: 1200, height: 630 }],
  },
};

async function getDemoMatches() {
  "use cache";
  cacheLife("hours");
  const todayIso = new Date().toISOString().slice(0, 10);
  const query = {
    ...buildDefaultSearchQuery(todayIso),
    travelers: DEMO_TRAVELERS,
  };
  return searchMeetupTrips(query, todayIso).matches.slice(0, 4);
}

function SourceLink({ path }: { path: string }) {
  return (
    <a href={`${REPO}/blob/main/${path}`} className={styles.source}>
      {path}
    </a>
  );
}

const points = (lost: number) => (lost === 0 ? "0" : `−${lost.toFixed(1)}`);

export default async function HowItWorksPage() {
  const matches = await getDemoMatches();
  const best = matches[0];
  const savesHistory = Boolean(process.env.DATABASE_URL);

  return (
    <>
      <header className={headerStyles.header}>
        <div className={`container ${headerStyles.inner}`}>
          <Link href="/" className={headerStyles.brand}>
            <span className={headerStyles.logoMark} aria-hidden="true">
              <Compass size={19} strokeWidth={2.1} />
            </span>
            <span className={headerStyles.brandName}>TwoWay</span>
          </Link>
          <Link href="/" className="btn-secondary">
            Plan a trip
          </Link>
        </div>
      </header>

      <main className={`container ${styles.main}`}>
        <section className={styles.intro}>
          <h1>How TwoWay picks a city</h1>
          <p>
            It started with a real trip between East Midlands and Riga, and too
            many browser tabs. TwoWay adds up everyone&apos;s flights and one
            shared hotel, then ranks {DESTINATIONS.length} cities from{" "}
            {AIRPORTS.length} airports.
          </p>
          <div className={styles.actions}>
            {/* A full page load, so the demo never inherits an earlier search. */}
            <a href={DEMO_TRIP_HREF} className="btn-primary">
              Try a demo trip
            </a>
            <a href={REPO} className="btn-secondary">
              Code on GitHub <ArrowUpRight size={16} aria-hidden="true" />
            </a>
          </div>
        </section>

        {best && (
          <section className={styles.section}>
            <h2>Why {best.destination.city} wins</h2>
            <p>
              Maya is in Manchester, Leo in Dublin and Anna in Riga. They want{" "}
              {best.nights} nights from {formatDisplayDate(best.departDate)}.
              Every city starts on 100 points and loses some for cost and
              hassle.
            </p>
            <div className={styles.example}>
              <ScoreLedger match={best} />
              <div>
                <table className={styles.ranking}>
                  <caption>The top cities for this trip</caption>
                  <thead>
                    <tr>
                      <th scope="col">City</th>
                      <th scope="col">Total</th>
                      <th scope="col">Land apart</th>
                      <th scope="col">Score</th>
                    </tr>
                  </thead>
                  <tbody>
                    {matches.map((m) => (
                      <tr key={m.destination.slug}>
                        <th scope="row">{m.destination.city}</th>
                        <td>{formatMoney(m.combinedTotalGbp, "GBP")}</td>
                        <td>{m.bestPairing.arrivalGapMinutes} min</td>
                        <td>{m.matchScore}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className={styles.note}>
                  Estimated prices for all three people, hotel included. This
                  page runs the same code as the planner:{" "}
                  <SourceLink path="src/lib/searchEngine.ts" />
                </p>
              </div>
            </div>
          </section>
        )}

        <section className={styles.section}>
          <h2>What happens when you tap Live</h2>
          <p>
            Live fares come from Google Flights through SerpApi, on a free plan
            of 250 searches a month. The whole site shares them.
          </p>
          <ol className={styles.steps}>
            <li>
              <h3>Check the request</h3>
              <p>
                Unknown airports and impossible dates are refused. So is any
                search past {DAILY_LIVE_BUDGET} a day, which keeps one busy day
                from using up the month.
              </p>
              <SourceLink path="src/lib/liveFareGuard.ts" />
            </li>
            <li>
              <h3>Look in the cache</h3>
              <p>
                If anyone checked the same flight in the last 12 hours, you get
                that answer and no search is spent.
              </p>
              <SourceLink path="src/lib/providers/cachedSerpApi.ts" />
            </li>
            <li>
              <h3>Swap in the real fare</h3>
              <p>
                The live price replaces the estimate, bag fees stay, and the
                cities are ranked again.
              </p>
              <SourceLink path="src/lib/liveOverlay.ts" />
            </li>
            {savesHistory && (
              <li>
                <h3>Remember it</h3>
                <p>
                  The route, dates and price are saved to Postgres, with nothing
                  about you. Later visitors see when each fare was last seen, and
                  the month heatmap uses it instead of an estimate. Once a week
                  the demo trip&apos;s top city is checked too, for three
                  searches.
                </p>
                <SourceLink path="src/lib/fareHistory.ts" />
              </li>
            )}
          </ol>
        </section>

        <section className={styles.section}>
          <h2>Choices and trade-offs</h2>
          <dl className={styles.choices}>
            <div>
              <dt>Estimates first</dt>
              <dd>
                The page is useful straight away and costs nothing to browse.
                The catch is accuracy: one live check came back at £105 for a
                flight estimated at £68.
              </dd>
            </div>
            <div>
              <dt>Direct routes kept by hand</dt>
              <dd>
                A curated list of seasonal routes avoids suggesting flights
                nobody runs. It also means {DESTINATIONS.length} cities, not
                every city.
              </dd>
            </div>
            <div>
              <dt>No accounts</dt>
              <dd>
                Trips live in your browser and in links you share. There is
                nothing to sign up for, but saved trips don&apos;t follow you to
                another device.
              </dd>
            </div>
            <div>
              <dt>Voting without names</dt>
              <dd>
                A shared vote stores a random code, which traveller voted and
                the city. Names stay in the link. The catch is trust: anyone
                with the link can vote as anyone on it.
              </dd>
            </div>
            <div>
              <dt>Logic apart from the screen</dt>
              <dd>
                Ranking, sharing and cost splitting are plain TypeScript
                functions, so tests run in seconds. Lint, types, tests and a
                build run on every pull request.
              </dd>
            </div>
          </dl>
          <p className={styles.stack}>
            Built with Next.js 16, React 19, TypeScript and CSS Modules, and
            hosted on Vercel.
          </p>
        </section>
      </main>
    </>
  );
}

function ScoreLedger({
  match,
}: {
  match: Awaited<ReturnType<typeof getDemoMatches>>[number];
}) {
  const { bestPairing: pairing, combinedTotalGbp, nights } = match;
  const lost = getMatchScorePenalties(combinedTotalGbp, nights, pairing);
  const perNight = formatMoney(Math.round(combinedTotalGbp / nights), "GBP");
  const rows: [string, string][] = [
    ["Every city starts with", "100"],
    [`Costs ${perNight} a night for everyone`, points(lost.cost)],
    [
      `First and last land ${pairing.arrivalGapMinutes} min apart`,
      points(lost.arrivalGap),
    ],
    [
      pairing.sameAirport ? "All land at one airport" : "Land at different airports",
      points(lost.splitAirport),
    ],
    [
      `Flight times differ by ${pairing.durationFairnessMins} min`,
      points(lost.unevenFlights),
    ],
  ];
  return (
    <dl className={styles.ledger}>
      {rows.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
      <div className={styles.total}>
        <dt>{match.destination.city}</dt>
        <dd>{match.matchScore}</dd>
      </div>
    </dl>
  );
}
