import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const resultPath = path.join(projectRoot, "MATCH_PHASE_M_CLEANUP_RESULT.md");

if (!existsSync(resultPath)) {
  throw new Error("MATCH_PHASE_M_CLEANUP_RESULT.md must exist.");
}

const result = readFileSync(resultPath, "utf8");

for (const marker of [
  "PHASE_M3_CLEANUP_COMPLETED",
  "MATCHES_TEST_ROW_CLEANED",
  "PROFILES_SYNTHETIC_ROWS_ZERO",
  "MBTI_SYNTHETIC_ROWS_ZERO",
  "PREFERENCES_SYNTHETIC_ROWS_ZERO",
  "AUTH_USERS_NOT_DELETED",
  "BULK_WRITE_NOT_OPEN",
  "FRONTEND_CANNOT_TRIGGER_REAL_WRITE",
  "OPPOSITE_GENDER_HARD_FILTER_RETAINED"
]) {
  if (!result.includes(marker)) {
    throw new Error(`Cleanup result is missing stable marker: ${marker}`);
  }
}

const docs = [
  "MATCH_PHASE_M_WRITE_RESULT.md",
  "MATCH_PHASE_M_WRITE_CONFIRMATION_PLAN.md",
  "MATCH_GENERATION_PLAN.md",
  "MATCH_GENERATION_SECURITY_PLAN.md",
  "MATCH_REAL_DRY_RUN_PLAN.md",
  "SYNTHETIC_MATCH_TESTING_GUIDE.md"
];

for (const relativePath of docs) {
  const source = readFileSync(path.join(projectRoot, relativePath), "utf8");
  if (!source.includes("PHASE_M3_CLEANUP_COMPLETED")) {
    throw new Error(`${relativePath} must record Phase M-3 cleanup completion.`);
  }
}

console.log("Phase M cleanup result check passed");
