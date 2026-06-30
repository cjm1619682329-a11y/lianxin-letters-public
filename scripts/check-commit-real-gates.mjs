import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function read(relativePath) {
  return readFileSync(path.join(projectRoot, relativePath), "utf8");
}

function walk(dir, predicate, results = []) {
  for (const entry of readdirSync(dir)) {
    const fullPath = path.join(dir, entry);
    const stat = statSync(fullPath);
    if (stat.isDirectory()) walk(fullPath, predicate, results);
    else if (predicate(fullPath)) results.push(fullPath);
  }
  return results;
}

const route = read("app/api/matching/generate/route.ts");
const helper = read("lib/matching/commit-real-write.ts");
const scoring = read("lib/matching/scoring.ts");
const generator = read("lib/matching/generator.ts");
const matchPage = read("app/match/page.tsx");

for (const token of [
  "MATCH_WRITE_DISABLED_PENDING_REVIEW",
  "MATCH_WRITE_COMMIT_ENABLED",
  "MATCH_WRITE_ALLOWED_TEST_USER_IDS",
  "SINGLE_SYNTHETIC_MATCH_CONFIRMATION",
  "CONFIRM_SINGLE_SYNTHETIC_MATCH_WRITE",
  "generatedDraftCount !== 1",
  "previousMatchPairs !== 0",
  "payloads.length !== 1",
  "review.ok",
  "payloadMatchesAllowedTestPair",
  "commitSingleSyntheticMatchWrite",
  "dbCode"
]) {
  if (!route.includes(token) && !helper.includes(token)) {
    throw new Error(`commit-real gate token is missing: ${token}`);
  }
}

if (/from\s*\(\s*["'`]matches["'`]\s*\)\s*\.\s*(insert|upsert)|insert\s+into\s+matches/i.test(route)) {
  throw new Error("Generate route must not directly write matches; writes must stay in the server-only helper.");
}

if (!/from\s*\(\s*["'`]matches["'`]\s*\)\s*\.\s*insert/i.test(helper)) {
  throw new Error("Server-only commit helper should contain the future single matches insert path.");
}

if (/contact_consents/i.test(route) || /contact_consents/i.test(helper)) {
  throw new Error("commit-real path must not read contact_consents.");
}

if (/\bemail\b/.test(route) || /\buser_id\b/.test(route) || /opening_line|access_token|refresh_token|session|JWT/i.test(route)) {
  throw new Error("Generate route must not return or reference sensitive response fields.");
}

if (!helper.includes("validateMatchInsertPayload") || !helper.includes("payloadMatchesAllowedTestPair")) {
  throw new Error("Commit helper must defensively validate payload and allowed test pair.");
}

if (!helper.includes("verificationCount !== 1")) {
  throw new Error("Commit helper must verify exactly one row after future write.");
}

if (/privileged-server|SUPABASE_SERVICE_ROLE_KEY/.test(matchPage)) {
  throw new Error("app/match/page.tsx must not reference privileged helpers.");
}

const pageFiles = walk(path.join(projectRoot, "app"), (filePath) => filePath.endsWith("page.tsx"));
for (const filePath of pageFiles) {
  const source = readFileSync(filePath, "utf8");
  if (/SUPABASE_SERVICE_ROLE_KEY|privileged-server/.test(source)) {
    throw new Error(`Client/page file must not reference privileged helpers: ${path.relative(projectRoot, filePath)}`);
  }
}

if (!scoring.includes("isOppositeGenderPair") || !generator.includes("scoreCandidatePair")) {
  throw new Error("Opposite-gender hard filter must remain in scoring/generation chain.");
}

console.log("Commit-real gates check passed");
