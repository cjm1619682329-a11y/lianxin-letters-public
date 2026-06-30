import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function read(relativePath) {
  return readFileSync(path.join(projectRoot, relativePath), "utf8");
}

function assertIncludes(source, token, message) {
  if (!source.includes(token)) throw new Error(message);
}

function assertNotIncludes(source, token, message) {
  if (source.includes(token)) throw new Error(message);
}

const route = read("app/api/cron/matching-weekly/route.ts");
const autoWrite = read("lib/matching/auto-write.ts");
const eligibility = read("lib/matching/auto-write-eligibility.ts");
const matchingRuns = read("lib/matching/matching-runs.ts");
const vercel = JSON.parse(read("vercel.json"));

assertIncludes(route, "export async function GET", "Cron route must expose a GET handler.");
assertIncludes(route, "runRealCandidateDryRunForPreview", "Cron route must reuse the real dry-run preview path.");
assertIncludes(route, "buildMatchInsertPayloads", "Cron route must build preview payloads in memory.");
assertIncludes(route, "reviewMatchPayloadsBeforeWrite", "Cron route must run prewrite review.");
assertIncludes(route, "evaluateAutoWriteEligibility", "Cron route must use the auto-write eligibility helper.");
assertIncludes(route, "runAutoWrite", "Cron route must use the gated auto-write helper.");
assertIncludes(route, "recordMatchingRun", "Cron route must record a sanitized matching run audit row.");
assertIncludes(route, "CRON_SECRET", "Cron route must support CRON_SECRET.");
assertIncludes(route, "vercel-cron/1.0", "Cron route must recognize Vercel Cron.");
assertIncludes(autoWrite, "MATCH_AUTO_WRITE_ENABLED", "Auto-write helper must read the independent auto-write flag.");
assertIncludes(autoWrite, "MATCH_AUTO_WRITE_CONFIRMATION", "Auto-write helper must read the independent confirmation flag.");
assertIncludes(autoWrite, "CONFIRM_WEEKLY_AUTO_MATCH_WRITE", "Auto-write helper must require the fixed confirmation phrase.");
assertIncludes(autoWrite, "AUTO_WRITE_DISABLED", "Auto-write helper must default to disabled.");
assertIncludes(autoWrite, "AUTO_WRITE_CONFIRMATION_MISSING", "Auto-write helper must fail closed when confirmation is missing.");
assertIncludes(autoWrite, "summaryStillEligible", "Auto-write helper must recheck sanitized summary conditions.");
assertIncludes(autoWrite, "precheckActivePairConflict", "Auto-write helper must precheck active pair conflicts.");
assertIncludes(autoWrite, "precheckWeekPairConflict", "Auto-write helper must precheck week pair conflicts.");
assertIncludes(autoWrite, "precheckWeeklyUserConflict", "Auto-write helper must precheck weekly user conflicts.");
assertIncludes(autoWrite, "precheckActiveUserConflict", "Auto-write helper must precheck active user conflicts.");
assertIncludes(autoWrite, 'generated_by: "cron"', "Auto-write insert must tag generated_by.");
assertIncludes(autoWrite, 'generated_mode: "auto_write"', "Auto-write insert must tag generated_mode.");
assertIncludes(autoWrite, "auto_write_run_id: input.auditRunId", "Auto-write insert must bind the audit run id.");
assertIncludes(autoWrite, "verifyInsertedAutoWrite", "Auto-write helper must verify the committed row.");
assertIncludes(autoWrite, "updateMatchingRun", "Auto-write helper must update matching_runs status.");
assertIncludes(autoWrite, ".from(\"matches\")", "Auto-write helper contains the gated matches write path.");
assertIncludes(autoWrite, ".insert(record)", "Auto-write helper must insert only the explicit record.");
assertIncludes(eligibility, "manual_review_required", "Eligibility helper must expose manual review.");
assertIncludes(eligibility, "wait_for_more_users", "Eligibility helper must expose wait_for_more_users.");
assertIncludes(eligibility, "eligible_for_manual_commit", "Eligibility helper must expose manual commit eligibility.");
assertIncludes(matchingRuns, '.from("matching_runs")', "Matching run helper must only write matching_runs.");
assertIncludes(matchingRuns, ".insert({", "Matching run helper must insert an audit row.");
assertIncludes(matchingRuns, ".update(patch)", "Matching run helper must update audit status safely.");
assertIncludes(matchingRuns, "summary: params.summary", "Matching run helper must store only the sanitized summary it is given.");

for (const forbidden of [
  "commit-real",
  "commitSingleSyntheticMatchWrite",
  "MATCH_WRITE_COMMIT_ENABLED",
  "MATCH_WRITE_ALLOWED_TEST_USER_IDS",
  "auto_commit_real",
  ".insert(",
  ".upsert(",
  "insert into matches",
  "photo_path",
  "stack"
]) {
  assertNotIncludes(route, forbidden, `Cron route must not include ${forbidden}.`);
  assertNotIncludes(eligibility, forbidden, `Eligibility helper must not include ${forbidden}.`);
}

for (const forbidden of [
  "commit-real",
  "commitSingleSyntheticMatchWrite",
  "MATCH_WRITE_COMMIT_ENABLED",
  "MATCH_WRITE_ALLOWED_TEST_USER_IDS",
  "auto_commit_real",
  ".upsert(",
  "insert into matches",
  "photo_path",
  "stack"
]) {
  assertNotIncludes(autoWrite, forbidden, `Auto-write helper must not include ${forbidden}.`);
}

assertNotIncludes(autoWrite, ".upsert(", "Auto-write helper must not upsert records.");
assertNotIncludes(autoWrite, "commitSingleSyntheticMatchWrite", "Auto-write helper must not call commit-real helper.");
assertNotIncludes(autoWrite, "MATCH_WRITE_COMMIT_ENABLED", "Auto-write helper must not read manual write flags.");
assertNotIncludes(autoWrite, "MATCH_WRITE_ALLOWED_TEST_USER_IDS", "Auto-write helper must not read allowed test pair flags.");
assertNotIncludes(autoWrite, "photo_path", "Auto-write helper must not mention photo paths.");
assertNotIncludes(autoWrite, "stack", "Auto-write helper must not mention stack traces.");

assertNotIncludes(matchingRuns, '.from("matches")', "Matching run helper must not write matches.");
assertNotIncludes(matchingRuns, ".upsert(", "Matching run helper must not upsert.");
assertNotIncludes(matchingRuns, "insert into matches", "Matching run helper must not contain SQL matches writes.");
assertNotIncludes(matchingRuns, "commitSingleSyntheticMatchWrite", "Matching run helper must not import the write helper.");
assertNotIncludes(matchingRuns, "MATCH_WRITE_COMMIT_ENABLED", "Matching run helper must not read write flags.");
assertNotIncludes(matchingRuns, "MATCH_WRITE_ALLOWED_TEST_USER_IDS", "Matching run helper must not read allowed test pair flags.");
assertNotIncludes(matchingRuns, "auto_commit_real", "Matching run helper must not expose auto commit actions.");
assertNotIncludes(matchingRuns, "photo_path", "Matching run helper must not mention photo paths.");
assertNotIncludes(matchingRuns, "stack", "Matching run helper must not mention stack traces.");

assertNotIncludes(route, "eligible_for_manual_commit: true", "Cron route must not hard-code manual commit eligibility.");

for (const requiredSummaryField of [
  "totalProfiles",
  "completeProfiles",
  "eligibleUsers",
  "generatedDraftCount",
  "payloadCount",
  "reviewPassed",
  "oppositeGenderHardFilter",
  "currentRelationshipGoalHardFilter",
  "excludedByRelationshipGoalCount",
  "excludedByIncompleteRelationshipGoalCount",
  "activeMatchConflictUserCount",
  "excludedByActiveMatchUserCount",
  "excludedByWeeklyUserCount",
  "excludedByReportPairCount",
  "excludedByPairRuleCount",
  "previousPairConflictCount",
  "weeklyUserConflictCount",
  "relationshipGoalIssueCount",
  "autoWriteEligible",
  "autoWriteBlockedReason",
  "autoWriteChecks",
  "nextAction",
  "auditRunRecorded",
  "auditRunId",
  "auditErrorCode",
  "autoWriteMode",
  "autoWriteEnabled",
  "autoWriteAttempted",
  "autoWriteInsertedCount",
  "autoWriteSkippedReason",
  "autoWriteErrorCode"
]) {
  assertIncludes(route, requiredSummaryField, `Cron route summary is missing ${requiredSummaryField}.`);
}

for (const reason of [
  "NO_PAYLOAD",
  "TOO_MANY_PAYLOADS",
  "REVIEW_NOT_PASSED",
  "OPPOSITE_GENDER_FILTER_FAILED",
  "RELATIONSHIP_GOAL_FILTER_FAILED",
  "ACTIVE_MATCH_CONFLICT",
  "WEEKLY_USER_CONFLICT",
  "PREVIOUS_PAIR_CONFLICT",
  "RELATIONSHIP_GOAL_ISSUE",
  "UNKNOWN_UNSAFE_STATE"
]) {
  assertIncludes(eligibility, reason, `Eligibility helper is missing ${reason}.`);
}

if (!Array.isArray(vercel.crons)) throw new Error("vercel.json must define crons.");
const weeklyCron = vercel.crons.find((cron) => cron.path === "/api/cron/matching-weekly");
if (!weeklyCron) throw new Error("vercel.json must schedule /api/cron/matching-weekly.");
if (weeklyCron.schedule !== "0 12 * * *") {
  throw new Error("Matching cron must run daily at 12:00 UTC, equivalent to 20:00 Beijing time.");
}

console.log("Cron matching weekly safety check passed");
