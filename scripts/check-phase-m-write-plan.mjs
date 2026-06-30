import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function read(relativePath) {
  return readFileSync(path.join(projectRoot, relativePath), "utf8");
}

const planPath = path.join(projectRoot, "MATCH_PHASE_M_WRITE_CONFIRMATION_PLAN.md");
if (!existsSync(planPath)) {
  throw new Error("MATCH_PHASE_M_WRITE_CONFIRMATION_PLAN.md must exist.");
}

const plan = read("MATCH_PHASE_M_WRITE_CONFIRMATION_PLAN.md");
const route = read("app/api/matching/generate/route.ts");
const matchPage = read("app/match/page.tsx");
const scoring = read("lib/matching/scoring.ts");
const generator = read("lib/matching/generator.ts");

for (const token of [
  "MATCH_WRITE_COMMIT_ENABLED",
  "MATCH_WRITE_ALLOWED_TEST_USER_IDS",
  "CONFIRM_SINGLE_SYNTHETIC_MATCH_WRITE",
  "MATCH_WRITE_DISABLED_PENDING_REVIEW",
  "oppositeGenderHardFilter=true",
  "payloadCount=1",
  "preview-real-write",
  "prewrite review"
]) {
  if (!plan.includes(token)) {
    throw new Error(`Phase M write plan must mention ${token}.`);
  }
}

if (!route.includes("MATCH_PHASE_M_WRITE_CONFIRMATION_PLAN.md")) {
  throw new Error("commit-real route comment must point to the Phase M confirmation plan.");
}

if (!route.includes("commit-real") || !route.includes("MATCH_WRITE_DISABLED_PENDING_REVIEW")) {
  throw new Error("commit-real must remain disabled.");
}

if (/from\s*\(\s*["'`]matches["'`]\s*\)\s*\.\s*(insert|upsert)|insert\s+into\s+matches/i.test(route)) {
  throw new Error("Generate route must not write matches.");
}

if (/contact_consents/i.test(route)) {
  throw new Error("Generate route must not read contact_consents.");
}

if (/privileged-server|SUPABASE_SERVICE_ROLE_KEY/.test(matchPage)) {
  throw new Error("app/match/page.tsx must not reference privileged helpers.");
}

if (!scoring.includes("isOppositeGenderPair") || !generator.includes("scoreCandidatePair")) {
  throw new Error("Opposite-gender hard filter must remain in scoring/generation chain.");
}

console.log("Phase M write plan safety check passed");
