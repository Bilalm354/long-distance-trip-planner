import { execFileSync } from "node:child_process";
import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import {
  getLatestSavedFares,
  saveFareObservations,
  type FareObservation,
} from "@/lib/fareHistory";

// Runs against a throwaway local Postgres only, never the real database.
const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url)("fare history database", () => {
  const migrate = () =>
    execFileSync("node", ["scripts/migrate.mjs"], {
      env: { ...process.env, DATABASE_URL: url },
      encoding: "utf8",
    });
  let client: Client;

  beforeAll(async () => {
    if (!["localhost", "127.0.0.1"].includes(new URL(url!).hostname)) {
      throw new Error("TEST_DATABASE_URL must be local: this test wipes it.");
    }
    vi.stubEnv("DATABASE_URL", url!);
    client = new Client({ connectionString: url });
    await client.connect();
    await client.query(
      "drop table if exists fare_observations, schema_migrations"
    );
  });

  afterAll(async () => {
    vi.unstubAllEnvs();
    await client?.end();
  });

  const fare: FareObservation = {
    originCode: "EMA",
    destAirportCode: "PRG",
    departDate: "2027-02-05",
    returnDate: "2027-02-08",
    directOnly: true,
    priceGbp: 50,
    source: "flight",
    seenAtIso: "2026-12-23T12:00:00.000Z",
  };

  it("migrates once, keeps every sighting and returns the newest", async () => {
    expect(migrate()).toContain("Applied 0001");
    expect(migrate()).not.toContain("Applied");

    await saveFareObservations([fare]);
    await saveFareObservations([
      fare,
      { ...fare, priceGbp: 64, seenAtIso: "2026-12-25T09:00:00.000Z" },
      { ...fare, priceGbp: 30, directOnly: false },
      { ...fare, departDate: "2027-03-01", returnDate: "2027-03-04" },
    ]);
    const { rows } = await client.query(
      "select count(*)::int as n from fare_observations"
    );
    expect(rows[0].n).toBe(4);

    expect(await getLatestSavedFares(["EMA", "RIX"], "2027-02", true)).toEqual([
      {
        originCode: "EMA",
        destAirportCode: "PRG",
        departDate: "2027-02-05",
        returnDate: "2027-02-08",
        priceGbp: 64,
        seenAtIso: "2026-12-25T09:00:00.000Z",
      },
    ]);
    expect(await getLatestSavedFares(["RIX"], "2027-02", true)).toEqual([]);
  });
});
