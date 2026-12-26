import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { sql } from "drizzle-orm";
import { readMigrationFiles } from "drizzle-orm/migrator";
import type { Database } from "./client";

export interface AppliedMigration {
  hash: string;
  createdAt: number;
}

export interface KnownMigration {
  tag: string;
  hash: string;
  when: number;
}

/** Why the database's migrations don't match this build. */
export class MigrationMismatchError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MigrationMismatchError";
  }
}

/**
 * Compares the migrations recorded in the database with this build's files,
 * by position: a changed file (other hash or journal date) at an applied
 * index, or more applied migrations than files (an older build against a
 * newer database) is a mismatch. Committed migrations are frozen; a fix
 * always goes in a new migration.
 */
export function checkMigrations(applied: AppliedMigration[], known: KnownMigration[]): string | null {
  // Drizzle runs only migrations dated after the newest applied one: one dated earlier is skipped without a word.
  for (let i = 1; i < known.length; i++) {
    const [before, k] = [known[i - 1] as KnownMigration, known[i] as KnownMigration];
    if (k.when <= before.when) {
      return `Migration ${k.tag} is dated before ${before.tag} in the journal, so a database that has ${before.tag} would skip it. Regenerate it after the latest migration.`;
    }
  }
  if (applied.length > known.length) {
    return `The database has ${applied.length} migrations but this build knows ${known.length}: it was migrated by a newer version. Deploy that version (or newer) instead.`;
  }
  for (let i = 0; i < applied.length; i++) {
    const a = applied[i] as AppliedMigration;
    const k = known[i] as KnownMigration;
    if (a.hash !== k.hash || a.createdAt !== k.when) {
      return `Migration ${k.tag} was changed after it was applied (the database has another version of it). Committed migrations are frozen: restore the file and put the change in a new migration.`;
    }
  }
  return null;
}

/** This build's migrations, with drizzle's own hashing (sha256 of the SQL file). */
export function knownMigrations(migrationsFolder: string): KnownMigration[] {
  const journal = JSON.parse(readFileSync(`${migrationsFolder}/meta/_journal.json`, "utf8")) as {
    entries: { tag: string; when: number }[];
  };
  const files = readMigrationFiles({ migrationsFolder });
  return journal.entries.map((e, i) => ({ tag: e.tag, when: e.when, hash: files[i]?.hash ?? "" }));
}

/** Migrations recorded in `drizzle.__drizzle_migrations` (none on a fresh database). */
export async function appliedMigrations(db: Database): Promise<AppliedMigration[]> {
  const exists = (await db.execute(sql`select to_regclass('drizzle.__drizzle_migrations') as t`)) as unknown;
  const rows = (Array.isArray(exists) ? exists : (exists as { rows: { t: unknown }[] }).rows) as { t: unknown }[];
  if (!rows[0]?.t) return [];
  const result = (await db.execute(
    sql`select hash, created_at from drizzle.__drizzle_migrations order by created_at, id`,
  )) as unknown;
  const list = (Array.isArray(result) ? result : (result as { rows: unknown[] }).rows) as {
    hash: string;
    created_at: string | number;
  }[];
  return list.map((r) => ({ hash: r.hash, createdAt: Number(r.created_at) }));
}

/** Recognize only the exact four fork migrations after the common prefix, including a partial application. */
function forkSuffix(applied: AppliedMigration[], known: KnownMigration[], folder: string) {
  const forkAt = known.findIndex((m) => m.tag === "0375_live_activity_channels");
  if (forkAt < 0 || !known.some((m) => m.tag === "0421_fork_compatibility")) return [];
  if (checkMigrations(applied.slice(0, forkAt), known.slice(0, forkAt))) return [];
  const suffix = applied.slice(forkAt);
  const legacy = `${folder}/fork-before-0421`;
  const entries = JSON.parse(readFileSync(`${legacy}/journal.json`, "utf8")) as { tag: string; when: number }[];
  if (suffix.length > entries.length) return [];
  const matches = suffix.every((row, i) => {
    const entry = entries[i];
    if (!entry || row.createdAt !== entry.when) return false;
    const source = readFileSync(`${legacy}/${entry.tag}.sql`, "utf8").replaceAll("\r\n", "\n");
    return [source, source.replaceAll("\n", "\r\n")].some(
      (text) => row.hash === createHash("sha256").update(text).digest("hex"),
    );
  });
  return matches ? suffix : [];
}

/** Validate the journal under the migrations lock and retire the exact legacy fork suffix before replaying upstream. */
export async function assertMigrationsMatch(db: Database, migrationsFolder: string) {
  const applied = await appliedMigrations(db);
  const known = knownMigrations(migrationsFolder);
  const problem = checkMigrations(applied, known);
  if (!problem) return;
  const suffix = forkSuffix(applied, known, migrationsFolder);
  if (!suffix.length) throw new MigrationMismatchError(problem);
  // The original SQL stays archived. Its schema and data stay in place and 0421 adopts them idempotently.
  await db.execute(
    sql`delete from drizzle.__drizzle_migrations where ${sql.join(
      suffix.map((row) => sql`(hash = ${row.hash} and created_at = ${row.createdAt})`),
      sql` or `,
    )}`,
  );
}
