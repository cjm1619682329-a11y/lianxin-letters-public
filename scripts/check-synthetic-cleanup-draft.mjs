import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const draftPath = path.join(projectRoot, "supabase", "drafts", "005_cleanup_synthetic_matching_test_data.sql");
const migrationPath = path.join(projectRoot, "supabase", "migrations", "005_cleanup_synthetic_matching_test_data.sql");

if (!existsSync(draftPath)) {
  throw new Error("Cleanup draft must exist under supabase/drafts.");
}

if (existsSync(migrationPath)) {
  throw new Error("Cleanup draft must not be placed under supabase/migrations.");
}

const sql = readFileSync(draftPath, "utf8");
const lower = sql.toLowerCase();

if (!sql.includes("DO NOT EXECUTE DIRECTLY")) {
  throw new Error("Cleanup draft must include DO NOT EXECUTE DIRECTLY.");
}

for (const placeholder of ["A_USER_ID_HERE", "B_USER_ID_HERE", "MATCH_ID_HERE"]) {
  if (!sql.includes(placeholder)) {
    throw new Error(`Cleanup draft must include placeholder ${placeholder}.`);
  }
}

if (/delete\s+from\s+auth\.users/i.test(sql) || /delete\s+from\s+public\.auth/i.test(sql)) {
  throw new Error("Cleanup draft must not delete Supabase Auth users.");
}

for (const forbidden of ["service_role", "token", "session", "refresh_token", "opening_line", "contact_consents", "match_decisions"]) {
  if (lower.includes(forbidden)) {
    throw new Error(`Cleanup draft must not reference forbidden token: ${forbidden}`);
  }
}

const matchDeleteIndex = lower.indexOf("delete from public.matches");
const prefDeleteIndex = lower.indexOf("delete from public.preferences");
const mbtiDeleteIndex = lower.indexOf("delete from public.mbti_results");
const profileDeleteIndex = lower.indexOf("delete from public.profiles");

if ([matchDeleteIndex, prefDeleteIndex, mbtiDeleteIndex, profileDeleteIndex].some((index) => index < 0)) {
  throw new Error("Cleanup draft must delete matches, preferences, mbti_results, and profiles.");
}

if (!(matchDeleteIndex < prefDeleteIndex && prefDeleteIndex < mbtiDeleteIndex && mbtiDeleteIndex < profileDeleteIndex)) {
  throw new Error("Cleanup order must be matches -> preferences -> mbti_results -> profiles.");
}

const matchDeleteBlock = sql.slice(matchDeleteIndex, prefDeleteIndex);
if (!/where\s+id\s*=\s*'MATCH_ID_HERE'::uuid/i.test(matchDeleteBlock)) {
  throw new Error("matches cleanup must be limited by MATCH_ID_HERE.");
}

if (!/user_a_id\s*=\s*'A_USER_ID_HERE'::uuid/i.test(matchDeleteBlock) || !/user_b_id\s*=\s*'B_USER_ID_HERE'::uuid/i.test(matchDeleteBlock)) {
  throw new Error("matches cleanup must restrict the A -> B pair.");
}

if (!/user_a_id\s*=\s*'B_USER_ID_HERE'::uuid/i.test(matchDeleteBlock) || !/user_b_id\s*=\s*'A_USER_ID_HERE'::uuid/i.test(matchDeleteBlock)) {
  throw new Error("matches cleanup must restrict the B -> A pair.");
}

if (!/returning\s+id,\s*week_key,\s*status,\s*score/i.test(matchDeleteBlock)) {
  throw new Error("matches cleanup should return a minimal deletion confirmation.");
}

if (/create\s+table|alter\s+table|drop\s+table|create\s+policy|alter\s+policy|create\s+extension/i.test(sql)) {
  throw new Error("Cleanup draft must not modify database structure.");
}

console.log("Synthetic cleanup draft check passed");
