import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const require = createRequire(import.meta.url);
const ts = require("typescript");
const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const cache = new Map();

function loadTsFile(filePath) {
  const normalizedPath = path.normalize(filePath);
  if (cache.has(normalizedPath)) return cache.get(normalizedPath).exports;

  const source = readFileSync(normalizedPath, "utf8");
  const transpiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      esModuleInterop: true
    }
  }).outputText;

  const module = { exports: {} };
  cache.set(normalizedPath, module);

  const localRequire = (specifier) => {
    if (specifier.startsWith(".")) {
      const resolved = path.resolve(path.dirname(normalizedPath), specifier);
      return loadTsFile(resolved.endsWith(".ts") ? resolved : `${resolved}.ts`);
    }
    return require(specifier);
  };

  vm.runInNewContext(transpiled, { module, exports: module.exports, require: localRequire, console }, { filename: normalizedPath });
  return module.exports;
}

function loadTsModule(relativePath) {
  return loadTsFile(path.join(projectRoot, relativePath));
}

const { buildMatchInsertPayload, buildMatchInsertPayloads, payloadHasPreviousPair, payloadHasSameCurrentRelationshipGoal } = loadTsModule("lib/matching/match-payload.ts");
const { reviewMatchPayloadsBeforeWrite, summarizePrewriteReview } = loadTsModule("lib/matching/prewrite-review.ts");

const matchingRelationshipGoals = {
  "fixture-user-a": "\u987a\u5176\u81ea\u7136\uff0c\u5408\u9002\u518d\u53d1\u5c55",
  "fixture-user-b": "\u987a\u5176\u81ea\u7136\uff0c\u5408\u9002\u518d\u53d1\u5c55"
};
const options = {
  weekKey: "fixture-week",
  oppositeGenderHardFilterVerified: true,
  currentRelationshipGoalHardFilterVerified: true,
  relationshipGoalByUserId: matchingRelationshipGoals
};
const normalDraft = {
  userAId: "fixture-user-a",
  userBId: "fixture-user-b",
  score: 88,
  reasons: ["????????????? ??????"],
  weekKey: "ignored-client-week"
};

const normalPayload = buildMatchInsertPayload(normalDraft, options);
if (!normalPayload) throw new Error("Expected normal draft to produce a payload.");
if (!payloadHasPreviousPair(normalPayload, [[normalPayload.user_a_id, normalPayload.user_b_id].sort().join("::")])) {
  throw new Error("Payload previous-pair helper must detect an existing pair.");
}

if (payloadHasPreviousPair(normalPayload, ["fixture-user-a::fixture-user-c"])) {
  throw new Error("Payload previous-pair helper must not flag unrelated historical pairs.");
}

if (normalPayload.week_key !== "fixture-week") throw new Error("Payload week_key must come from trusted options.");
if (normalPayload.status !== "active") throw new Error("Payload status should default to active.");

const selfPayload = buildMatchInsertPayload({ ...normalDraft, userBId: "fixture-user-a" }, options);
if (selfPayload !== null) throw new Error("Self-match draft must not produce a payload.");

const unverifiedPayload = buildMatchInsertPayload(normalDraft, { weekKey: "fixture-week" });
if (unverifiedPayload !== null) throw new Error("Payload requires explicit opposite-gender hard-filter verification.");

const relationshipUnverifiedPayload = buildMatchInsertPayload(normalDraft, { weekKey: "fixture-week", oppositeGenderHardFilterVerified: true });
if (relationshipUnverifiedPayload !== null) throw new Error("Payload requires explicit current relationship-goal hard-filter verification.");

const relationshipMapMissingPayload = buildMatchInsertPayload(normalDraft, {
  weekKey: "fixture-week",
  oppositeGenderHardFilterVerified: true,
  currentRelationshipGoalHardFilterVerified: true
});
if (relationshipMapMissingPayload !== null) throw new Error("Payload requires current relationship-goal data before construction.");

const relationshipMismatchPayload = buildMatchInsertPayload(normalDraft, {
  weekKey: "fixture-week",
  oppositeGenderHardFilterVerified: true,
  currentRelationshipGoalHardFilterVerified: true,
  relationshipGoalByUserId: {
    "fixture-user-a": "\u660e\u786e\u60f3\u627e\u604b\u7231\u5bf9\u8c61",
    "fixture-user-b": "\u53ea\u60f3\u8ba4\u8bc6\u670b\u53cb\uff0c\u6682\u4e0d\u8003\u8651\u604b\u7231"
  }
});
if (relationshipMismatchPayload !== null) throw new Error("Payload must not be constructed for different current relationship goals.");

if (
  !payloadHasSameCurrentRelationshipGoal(normalPayload, matchingRelationshipGoals)
) {
  throw new Error("Payload relationship-goal helper must confirm same current relationship goal.");
}

if (
  payloadHasSameCurrentRelationshipGoal(normalPayload, {
    "fixture-user-a": "\u660e\u786e\u60f3\u627e\u604b\u7231\u5bf9\u8c61",
    "fixture-user-b": "\u53ea\u60f3\u8ba4\u8bc6\u670b\u53cb\uff0c\u6682\u4e0d\u8003\u8651\u604b\u7231"
  })
) {
  throw new Error("Payload relationship-goal helper must reject different current relationship goals.");
}

const clampedPayload = buildMatchInsertPayload({ ...normalDraft, score: 180 }, options);
if (!clampedPayload || clampedPayload.score !== 100) throw new Error("Out-of-range score should be clamped to 100.");

const sanitizedPayload = buildMatchInsertPayload({ ...normalDraft, reasons: ["safe reason", "email token session opening_line @"] }, options);
if (!sanitizedPayload || sanitizedPayload.reasons.some((reason) => /email|token|session|opening_line|@/i.test(reason))) {
  throw new Error("Payload builder must filter sensitive reasons.");
}

const duplicatePayloads = buildMatchInsertPayloads(
  [normalDraft, { ...normalDraft, userAId: "fixture-user-b", userBId: "fixture-user-a", score: 72 }],
  options
);
const duplicateReview = reviewMatchPayloadsBeforeWrite(duplicatePayloads);
if (!duplicateReview.issueCounts.DUPLICATE_PAIR) throw new Error("Prewrite review must detect duplicate pairs.");

const badReview = reviewMatchPayloadsBeforeWrite([
  normalPayload,
  {
    ...normalPayload,
    user_a_id: "",
    score: 120,
    reasons: ["contains email token session opening_line @"],
    email: "forbidden@example.test",
    opening_line: "forbidden"
  }
]);

for (const expectedIssue of ["MISSING_USER_ID", "SCORE_OUT_OF_RANGE", "SENSITIVE_REASON", "FORBIDDEN_KEY_EMAIL", "FORBIDDEN_KEY_OPENING_LINE"]) {
  if (!badReview.issueCounts[expectedIssue]) {
    throw new Error(`Expected prewrite issue: ${expectedIssue}`);
  }
}

const routeSource = readFileSync(path.join(projectRoot, "app", "api", "matching", "generate", "route.ts"), "utf8");
if (!routeSource.includes("commit-real") || !routeSource.includes("MATCH_WRITE_DISABLED_PENDING_REVIEW")) {
  throw new Error("Generate route must keep commit-real disabled pending review.");
}

if (/from\s*\(\s*["'`]matches["'`]\s*\)\s*\.\s*(insert|upsert)|insert\s+into\s+matches/i.test(routeSource)) {
  throw new Error("Generate route must not write matches.");
}

console.log(JSON.stringify({ payloadBuilt: Boolean(normalPayload), reasonCount: normalPayload.reasons.length, review: summarizePrewriteReview(badReview) }, null, 2));
console.log("Match payload check passed");
