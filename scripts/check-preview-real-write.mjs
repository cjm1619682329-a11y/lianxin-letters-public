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
const realDryRun = read("lib/matching/real-dry-run.ts");
const payloadModule = read("lib/matching/match-payload.ts");
const reviewModule = read("lib/matching/prewrite-review.ts");
const scoring = read("lib/matching/scoring.ts");
const generator = read("lib/matching/generator.ts");
const matchPage = read("app/match/page.tsx");

if (!route.includes('mode === "preview-real-write"') || !route.includes('mode: "preview-real-write"')) {
  throw new Error("Generate route must expose preview-real-write mode.");
}

if (!route.includes("buildMatchInsertPayloads") || !route.includes("reviewMatchPayloadsBeforeWrite")) {
  throw new Error("preview-real-write must build payloads and run prewrite review.");
}

if (!route.includes("runRealCandidateDryRunForPreview")) {
  throw new Error("preview-real-write must reuse the real dry-run path for candidate loading.");
}

if (!route.includes("commit-real") || !route.includes("MATCH_WRITE_DISABLED_PENDING_REVIEW")) {
  throw new Error("commit-real must remain disabled pending review.");
}

if (/from\s*\(\s*["'`]matches["'`]\s*\)\s*\.\s*(insert|upsert)|insert\s+into\s+matches/i.test(route)) {
  throw new Error("Generate route must not write matches.");
}

if (/contact_consents|opening_line|access_token|refresh_token|session|JWT|\bemail\b|\buser_id\b/i.test(route)) {
  throw new Error("Generate route must not return or reference contact/session/user identifier fields.");
}

if (/contact_consents/i.test(realDryRun)) {
  throw new Error("Real dry-run must not read contact_consents.");
}

const payloadInterface = payloadModule.match(/export interface MatchInsertPayload \{[\s\S]*?\n\}/)?.[0] ?? "";
if (/email|opening_line|access_token|refresh_token|session/i.test(payloadInterface)) {
  throw new Error("Match payloads must not include contact or token fields.");
}

for (const moduleSource of [payloadModule, reviewModule]) {
  if (/fetch\s*\(|from\s*\(|localStorage|createPrivilegedSupabaseServerClient/.test(moduleSource)) {
    throw new Error("Payload and prewrite review modules must stay pure and not access storage or Supabase.");
  }
}

if (/SUPABASE_SERVICE_ROLE_KEY|privileged-server/i.test(matchPage)) {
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

if (!realDryRun.includes("runRealCandidateDryRunForPreview")) {
  throw new Error("Real dry-run must expose server-only preview data for payload construction.");
}

console.log("Preview real-write safety check passed");
