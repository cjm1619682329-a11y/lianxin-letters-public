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

function assertBefore(source, before, after, message) {
  const beforeIndex = source.indexOf(before);
  const afterIndex = source.indexOf(after);
  if (beforeIndex === -1 || afterIndex === -1 || beforeIndex > afterIndex) {
    throw new Error(message);
  }
}

const route = read("app/api/cron/matching-weekly/route.ts");
const autoWrite = read("lib/matching/auto-write.ts");
const matchingRuns = read("lib/matching/matching-runs.ts");
const commitReal = read("lib/matching/commit-real-write.ts");

for (const token of [
  "MATCH_AUTO_WRITE_ENABLED",
  "MATCH_AUTO_WRITE_CONFIRMATION",
  "CONFIRM_WEEKLY_AUTO_MATCH_WRITE",
  "AUTO_WRITE_DISABLED",
  "AUTO_WRITE_CONFIRMATION_MISSING",
  "summaryStillEligible",
  "precheckActivePairConflict",
  "precheckWeekPairConflict",
  "precheckActiveUserConflict",
  ".from(\"matches\")",
  ".insert(record)",
  "auto_write_run_id: input.auditRunId",
  "generated_by: \"cron\"",
  "generated_mode: \"auto_write\"",
  "verifyInsertedAutoWrite",
  "updateMatchingRun"
]) {
  assertIncludes(autoWrite, token, `Auto-write helper missing required token: ${token}`);
}

for (const token of [
  "runAutoWrite",
  "autoWriteErrorCode",
  "autoWriteAttempted",
  "autoWriteInsertedCount",
  "autoWriteSkippedReason"
]) {
  assertIncludes(route, token, `Cron route missing auto-write response token: ${token}`);
}

for (const token of [
  "updateMatchingRun",
  ".from(\"matching_runs\")",
  ".update(patch)",
  "MATCHING_RUN_AUDIT_UPDATE_FAILED"
]) {
  assertIncludes(matchingRuns, token, `Matching run audit update missing token: ${token}`);
}

assertBefore(autoWrite, "isMatchAutoWriteEnabled", ".insert(record)", "Auto-write insert must appear after the enable gate helper.");
assertBefore(autoWrite, "hasMatchAutoWriteConfirmation", ".insert(record)", "Auto-write insert must appear after the confirmation gate helper.");
assertBefore(autoWrite, "summaryStillEligible", ".insert(record)", "Auto-write insert must appear after the summary safety checks.");
assertBefore(autoWrite, "precheckActiveUserConflict", ".insert(record)", "Auto-write insert must appear after the final conflict precheck.");

for (const forbidden of [
  "commit-real",
  "commitSingleSyntheticMatchWrite",
  "MATCH_WRITE_COMMIT_ENABLED",
  "MATCH_WRITE_ALLOWED_TEST_USER_IDS",
  "auto_commit_real",
  ".upsert(",
  "insert into matches",
  "photo_path",
  "error.stack",
  ".stack",
  "error.message",
  "JSON.stringify(error"
]) {
  assertNotIncludes(autoWrite, forbidden, `Auto-write helper must not include ${forbidden}.`);
}

if (/from\s*\(\s*["'`]matches["'`]\s*\)\s*\.\s*(insert|upsert)|insert\s+into\s+matches/i.test(route)) {
  throw new Error("Cron route must not directly write matches; writes must stay in the gated helper.");
}

if (!commitReal.includes('generated_by: "manual"') || !commitReal.includes('generated_mode: "manual_commit"')) {
  throw new Error("Manual commit metadata must remain intact.");
}

console.log("Auto-write safety check passed");
