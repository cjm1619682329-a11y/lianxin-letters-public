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
if (/from\s*\(\s*["'`]matches["'`]\s*\)\s*\.\s*(insert|upsert)|insert\s+into\s+matches/i.test(route)) {
  throw new Error("Generate route must not write matches.");
}

if (/from\s+["']@\/lib\/matching\/real-dry-run["']|from\s+["']@\/lib\/supabase\/privileged-server["']|from\s+["']@\/lib\/supabase\/privileged-env["']/.test(route)) {
  throw new Error("Generate route must not statically import real dry-run or privileged Supabase modules.");
}

if (!route.includes('await import("@/lib/matching/real-dry-run")')) {
  throw new Error("Generate route must use dynamic import for real dry-run.");
}

if (!route.includes("commit-real") || !route.includes("MATCH_WRITE_DISABLED_PENDING_REVIEW")) {
  throw new Error("Generate route must keep commit-real disabled pending review.");
}

for (const token of ["dry-run-real", "POST_OUTER_CATCH", "INVALID_REQUEST_BODY", "PARSE_BODY", "IMPORT_REAL_DRY_RUN", "safeStage"]) {
  if (!route.includes(token)) {
    throw new Error(`Generate route must include safe route token: ${token}`);
  }
}

if (/contact_consents|opening_line|access_token|refresh_token|session|JWT/i.test(route)) {
  throw new Error("Generate route must not reference contact consent data or token/session fields.");
}

const realDryRun = read("lib/matching/real-dry-run.ts");
if (/contact_consents/i.test(realDryRun)) {
  throw new Error("Real dry-run must not read contact_consents.");
}

if (/opening_line/i.test(realDryRun)) {
  throw new Error("Real dry-run must not read or return opening_line.");
}

if (/\.select\([^\)]*email/i.test(realDryRun)) {
  throw new Error("Real dry-run must not select profile email.");
}

if (/photo_visible/i.test(realDryRun)) {
  throw new Error("Real dry-run must not select profile columns missing from the phase 1 schema.");
}

if (/return\s+[^;]*(email|opening_line)/i.test(realDryRun)) {
  throw new Error("Real dry-run must not return email or opening_line.");
}

if (!/pair:\s*`draft_/.test(realDryRun)) {
  throw new Error("Real dry-run drafts must use anonymous draft labels, not user ids.");
}

if (!realDryRun.includes("PROFILE_COLUMNS_OR_PERMISSION_CHECK_NEEDED") || !route.includes("safeHint")) {
  throw new Error("Profile read failures must include a fixed safeHint without leaking raw errors.");
}

for (const expectedCode of [
  "PRIVILEGED_ENV_NOT_CONFIGURED",
  "PRIVILEGED_CLIENT_INIT_FAILED",
  "REAL_DRY_RUN_READ_PROFILES_FAILED",
  "REAL_DRY_RUN_READ_MBTI_FAILED",
  "REAL_DRY_RUN_READ_PREFERENCES_FAILED",
  "REAL_DRY_RUN_READ_BLOCKS_FAILED",
  "REAL_DRY_RUN_READ_MATCH_PAUSES_FAILED",
  "REAL_DRY_RUN_READ_MATCHES_FAILED",
  "REAL_DRY_RUN_BUILD_INPUT_FAILED",
  "REAL_DRY_RUN_GENERATION_FAILED"
]) {
  const source = expectedCode.startsWith("PRIVILEGED") ? read("lib/supabase/privileged-server.ts") : realDryRun;
  if (!source.includes(expectedCode)) {
    throw new Error(`Real dry-run path must expose safe diagnostic code: ${expectedCode}`);
  }
}

for (const expectedStage of [
  "INIT_PRIVILEGED_CLIENT",
  "READ_PROFILES",
  "READ_MBTI",
  "READ_PREFERENCES",
  "READ_BLOCKS",
  "READ_MATCH_PAUSES",
  "READ_MATCHES",
  "BUILD_INPUT",
  "GENERATE_DRAFTS"
]) {
  if (!realDryRun.includes(expectedStage)) {
    throw new Error(`Real dry-run must expose safe stage: ${expectedStage}`);
  }
}

const privilegedServer = read("lib/supabase/privileged-server.ts");
if (/console\s*\./.test(privilegedServer)) {
  throw new Error("Privileged server helper must not print keys or env details.");
}

if (!privilegedServer.includes("process.env.SUPABASE_SERVICE_ROLE_KEY")) {
  throw new Error("Privileged server helper should read SUPABASE_SERVICE_ROLE_KEY from process.env only.");
}

const pageFiles = walk(path.join(projectRoot, "app"), (filePath) => filePath.endsWith("page.tsx"));
for (const filePath of pageFiles) {
  const source = readFileSync(filePath, "utf8");
  if (/SUPABASE_SERVICE_ROLE_KEY|privileged-server/.test(source)) {
    throw new Error(`Client/page file must not reference privileged server helpers: ${path.relative(projectRoot, filePath)}`);
  }
}

const matchPage = read("app/match/page.tsx");
if (/SUPABASE_SERVICE_ROLE_KEY|privileged-server/i.test(matchPage)) {
  throw new Error("app/match/page.tsx must not reference privileged helpers.");
}

const scoring = read("lib/matching/scoring.ts");
const generator = read("lib/matching/generator.ts");
if (!scoring.includes("isOppositeGenderPair") || !generator.includes("scoreCandidatePair")) {
  throw new Error("Opposite-gender hard filter must remain in scoring/generation chain.");
}

console.log("Real dry-run safety check passed");
