// Applies db/schema.sql before each build. Without a database the app still
// works and simply shows estimates, so a missing DATABASE_URL is not an error.
import { readFile } from "node:fs/promises";
import { neon } from "@neondatabase/serverless";

const url = process.env.DATABASE_URL;
if (!url) {
  console.log("No DATABASE_URL: skipping fare history schema.");
} else {
  const schema = await readFile(new URL("../db/schema.sql", import.meta.url), "utf8");
  const statements = schema
    .replace(/^--.*$/gm, "")
    .split(";")
    .map((s) => s.trim())
    .filter(Boolean);
  const sql = neon(url);
  for (const statement of statements) await sql.query(statement);
  console.log("Fare history schema is up to date.");
}
