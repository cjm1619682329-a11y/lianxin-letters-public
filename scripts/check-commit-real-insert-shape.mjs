import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function read(relativePath) {
  return readFileSync(path.join(projectRoot, relativePath), "utf8");
}

const migration = read("supabase/migrations/002_match_contact_safety.sql");
const helper = read("lib/matching/commit-real-write.ts");
const route = read("app/api/matching/generate/route.ts");
const matchPage = read("app/match/page.tsx");

for (const schemaToken of [
  "week_key text",
  "user_a_id uuid",
  "user_b_id uuid",
  "status text",
  "score integer",
  "reasons jsonb"
]) {
  if (!migration.includes(schemaToken)) {
    throw new Error(`matches schema token missing from migration: ${schemaToken}`);
  }
}

const recordMatch = helper.match(/const record = \{[\s\S]*?\n  \};/);
if (!recordMatch) {
  throw new Error("Commit helper must build an explicit record object before insert.");
}
const record = recordMatch[0];

for (const allowedField of ["week_key", "user_a_id", "user_b_id", "status", "score", "reasons"]) {
  if (!record.includes(`${allowedField}:`)) {
    throw new Error(`Insert record must include allowed matches field: ${allowedField}`);
  }
}

for (const forbiddenField of ["id", "created_at", "updated_at", "email", "opening_line", "access_token", "refresh_token", "session", "jwt"]) {
  const pattern = new RegExp(`(^|\n)\s*${forbiddenField}\s*:`, "i");
  if (pattern.test(record)) {
    throw new Error(`Insert record must not include forbidden field: ${forbiddenField}`);
  }
}

if (!helper.includes("toMatchesIntegerScore(payload.score)")) {
  throw new Error("matches.score is integer; commit helper must convert payload score before insert.");
}

if (!helper.includes("classifyInsertError") || !helper.includes("dbCode") || !helper.includes("dbHint")) {
  throw new Error("Commit helper must return sanitized insert diagnostics.");
}

for (const hint of [
  "DB_PERMISSION_OR_RLS",
  "DB_COLUMN_OR_SCHEMA_MISMATCH",
  "DB_CHECK_CONSTRAINT",
  "DB_NOT_NULL_CONSTRAINT",
  "DB_UNIQUE_OR_DUPLICATE",
  "DB_UNKNOWN_INSERT_ERROR"
]) {
  if (!helper.includes(hint)) {
    throw new Error(`Commit helper must include sanitized dbHint: ${hint}`);
  }
}

if (!route.includes("dbCode") || !route.includes("dbHint") || !route.includes("COMMIT_SINGLE_SYNTHETIC_MATCH")) {
  throw new Error("Generate route must pass sanitized insert diagnostics to the response.");
}

if (/contact_consents/i.test(helper) || /contact_consents/i.test(route)) {
  throw new Error("Commit path must not read contact_consents.");
}

if (/\bemail\b/.test(route) || /\buser_id\b/.test(route) || /opening_line|access_token|refresh_token|session|JWT/i.test(route)) {
  throw new Error("Generate route must not return or reference sensitive response fields.");
}

if (/SUPABASE_SERVICE_ROLE_KEY|privileged-server/i.test(matchPage)) {
  throw new Error("app/match/page.tsx must not reference privileged helpers.");
}

console.log("Commit-real insert shape check passed");
