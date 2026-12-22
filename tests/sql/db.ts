/**
 * A real Postgres (PGlite, in-process) with small stand-ins for what Supabase provides: the `anon` and
 * `authenticated` roles, `auth.users`, `auth.uid()` from the request's JWT claims, and the Realtime
 * publication. All migrations then run unchanged, as they would in the SQL editor.
 *
 * `as(user)` runs SQL as that signed-in user: role `authenticated`, so grants and Row Level Security apply.
 */
import { readdirSync, readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";

const MIGRATIONS = new URL("../../supabase/migrations/", import.meta.url);

const SUPABASE_STANDINS = `
create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;
grant usage on schema public to anon, authenticated;
-- Supabase gives these roles table privileges by default; the migrations revoke what they must.
alter default privileges in schema public grant all on tables to anon, authenticated;
alter default privileges in schema public grant all on sequences to anon, authenticated;
alter default privileges in schema public grant execute on functions to anon, authenticated;

create schema auth;
grant usage on schema auth to anon, authenticated;
create table auth.users (id uuid primary key default gen_random_uuid(), email text unique);
create function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
grant execute on function auth.uid() to anon, authenticated;

create publication supabase_realtime;
`;

export async function freshDb() {
  const db = new PGlite();
  await db.exec(SUPABASE_STANDINS);
  for (const f of readdirSync(MIGRATIONS).filter((f) => f.endsWith(".sql")).sort()) {
    try {
      await db.exec(readFileSync(new URL(f, MIGRATIONS), "utf8"));
    } catch (e) {
      throw new Error(`${f}: ${(e as Error).message}`);
    }
  }
  return db;
}

export type Db = Awaited<ReturnType<typeof freshDb>>;

/** A user in auth.users (as Supabase creates on first sign-in). */
export async function user(db: Db, email: string): Promise<string> {
  const r = await db.query<{ id: string }>("insert into auth.users (email) values ($1) returning id", [email]);
  return r.rows[0].id;
}

/** Runs one statement as a signed-in user (or anonymous when uid is null), then returns to the superuser. */
export async function as<T = Record<string, unknown>>(db: Db, uid: string | null, sql: string, params: unknown[] = []): Promise<T[]> {
  return db.transaction(async (tx) => {
    await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [uid ?? ""]);
    await tx.exec(`set local role ${uid ? "authenticated" : "anon"}`);
    const r = await tx.query<T>(sql, params);
    return r.rows;
  });
}

/** The message of the error a statement raises, or null if it succeeds. */
export async function refusal(p: Promise<unknown>): Promise<string | null> {
  try {
    await p;
    return null;
  } catch (e) {
    return (e as Error).message;
  }
}
