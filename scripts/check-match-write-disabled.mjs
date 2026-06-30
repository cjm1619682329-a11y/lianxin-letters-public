import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const route = readFileSync(path.join(projectRoot, "app", "api", "matching", "generate", "route.ts"), "utf8");
const payloadModule = readFileSync(path.join(projectRoot, "lib", "matching", "match-payload.ts"), "utf8");
const matchPage = readFileSync(path.join(projectRoot, "app", "match", "page.tsx"), "utf8");
const phaseMPlan = readFileSync(path.join(projectRoot, "MATCH_PHASE_M_WRITE_CONFIRMATION_PLAN.md"), "utf8");


for (const token of ["MATCH_WRITE_COMMIT_ENABLED", "MATCH_WRITE_ALLOWED_TEST_USER_IDS", "CONFIRM_SINGLE_SYNTHETIC_MATCH_WRITE"]) {
  if (!phaseMPlan.includes(token)) {
    throw new Error(`Phase M write plan must mention ${token}.`);
  }
}

if (!route.includes("MATCH_PHASE_M_WRITE_CONFIRMATION_PLAN.md")) {
  throw new Error("commit-real branch must reference the Phase M confirmation plan.");
}

if (!route.includes("commit-real") || !route.includes("MATCH_WRITE_DISABLED_PENDING_REVIEW")) {
  throw new Error("commit-real must remain disabled pending review.");
}

if (/from\s*\(\s*["'`]matches["'`]\s*\)\s*\.\s*(insert|upsert)|insert\s+into\s+matches/i.test(route)) {
  throw new Error("Generate route must not write matches.");
}

if (/contact_consents/i.test(route)) {
  throw new Error("Generate route must not read contact_consents.");
}

const payloadInterface = payloadModule.match(/export interface MatchInsertPayload \{[\s\S]*?\n\}/)?.[0] ?? "";
if (/email|opening_line|access_token|refresh_token|session/i.test(payloadInterface)) {
  throw new Error("MatchInsertPayload must not include contact or token fields.");
}

if (!payloadModule.includes("oppositeGenderHardFilterVerified")) {
  throw new Error("Payload builder must require hard-filter verification before future write payloads.");
}

if (/privileged-server|SUPABASE_SERVICE_ROLE_KEY/.test(matchPage)) {
  throw new Error("app/match/page.tsx must not reference privileged write helpers.");
}

console.log("Match write-disabled check passed");
