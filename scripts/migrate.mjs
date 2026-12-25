// Applies db/migrations/*.sql in order, each at most once. Runs before the
// Vercel build, so only add a migration once the owner has approved it.
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import pg from "pg";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  console.log("DATABASE_URL is not set: skipping migrations.");
  process.exit(0);
}

const dir = path.resolve(import.meta.dirname, "../db/migrations");
const files = (await readdir(dir)).filter((f) => f.endsWith(".sql")).sort();
const client = new pg.Client({
  connectionString,
  connectionTimeoutMillis: 20_000,
});

try {
  await client.connect();
  await client.query("begin");
  // Two builds at once must not both apply the same file.
  await client.query("select pg_advisory_xact_lock(727401)");
  await client.query(
    "create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())"
  );
  const { rows } = await client.query("select name from schema_migrations");
  const applied = new Set(rows.map((r) => r.name));
  for (const file of files) {
    if (applied.has(file)) continue;
    await client.query(await readFile(path.join(dir, file), "utf8"));
    await client.query("insert into schema_migrations (name) values ($1)", [
      file,
    ]);
    console.log(`Applied ${file}`);
  }
  await client.query("commit");
  console.log("Database is up to date.");
} catch (err) {
  // The message only: connection errors can carry the connection settings.
  console.error(
    "Migration failed:",
    err instanceof Error ? err.message : "unknown error"
  );
  process.exitCode = 1;
} finally {
  await client.end().catch(() => {});
}
