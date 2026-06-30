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

const { generateMatchDrafts } = loadTsModule("lib/matching/generator.ts");
const { matchGenerationFixtureOptions, matchGenerationFixtureUsers } = loadTsModule("lib/matching/generation-fixtures.ts");
const { CURRENT_RELATIONSHIP_GOAL_HARD_FILTER_REASON, CURRENT_RELATIONSHIP_GOAL_INCOMPLETE_REASON } = loadTsModule("lib/matching/relationship-goal.ts");

const result = generateMatchDrafts(matchGenerationFixtureUsers, matchGenerationFixtureOptions);

console.log(JSON.stringify({ draftCount: result.drafts.length, drafts: result.drafts, skippedCount: result.skipped.length, prefilterSummary: result.prefilterSummary }, null, 2));

if (result.drafts.length === 0) {
  throw new Error("Expected dry-run fixture to generate at least one opposite-gender match draft.");
}

const generatedPairs = result.drafts.map((draft) => [draft.userAId, draft.userBId].sort().join("::"));
if (generatedPairs.some((pair) => pair.includes("fixture-boy-a") && pair.includes("fixture-boy-same-gender"))) {
  throw new Error("Same-gender fixture users must not generate a match draft.");
}

if (generatedPairs.some((pair) => pair.includes("fixture-girl-relationship-mismatch") || pair.includes("fixture-girl-missing-relationship-goal"))) {
  throw new Error("Different or missing current relationship goals must not generate dry-run match drafts.");
}

const userCounts = new Map();
for (const draft of result.drafts) {
  userCounts.set(draft.userAId, (userCounts.get(draft.userAId) ?? 0) + 1);
  userCounts.set(draft.userBId, (userCounts.get(draft.userBId) ?? 0) + 1);

  if (draft.score < 0 || draft.score > 100) {
    throw new Error("Dry-run match score must stay within 0-100.");
  }
}

if ([...userCounts.values()].some((count) => count > 1)) {
  throw new Error("Each fixture user should enter at most one match by default.");
}

const sensitivePattern = /@|email|token|session|jwt|opening_line|refresh|access/i;
const sensitiveReason = result.drafts.flatMap((draft) => draft.reasons).find((reason) => sensitivePattern.test(reason));
if (sensitiveReason) {
  throw new Error("Dry-run reasons must not include email, token, session, JWT, or opening line references.");
}

const relationshipMismatchSkipped = result.skipped.some(
  (item) =>
    [item.userAId, item.userBId].sort().join("::") === ["fixture-boy-a", "fixture-girl-relationship-mismatch"].sort().join("::") &&
    item.blockedReasons.includes(CURRENT_RELATIONSHIP_GOAL_HARD_FILTER_REASON)
);

if (!relationshipMismatchSkipped) {
  throw new Error("Dry-run must record different current relationship goals as skipped.");
}

const missingRelationshipGoalSkipped = result.skipped.some(
  (item) =>
    [item.userAId, item.userBId].sort().join("::") === ["fixture-boy-a", "fixture-girl-missing-relationship-goal"].sort().join("::") &&
    item.blockedReasons.includes(CURRENT_RELATIONSHIP_GOAL_INCOMPLETE_REASON)
);

if (!missingRelationshipGoalSkipped) {
  throw new Error("Dry-run must record missing current relationship goal as incomplete profile data.");
}

if (result.prefilterSummary?.currentRelationshipGoalHardFilter !== true) {
  throw new Error("Dry-run summary must expose the current relationship-goal hard filter.");
}

if ((result.prefilterSummary?.excludedByRelationshipGoalCount ?? 0) < 1) {
  throw new Error("Dry-run summary must count relationship-goal mismatches.");
}

if ((result.prefilterSummary?.excludedByIncompleteRelationshipGoalCount ?? 0) < 1) {
  throw new Error("Dry-run summary must count missing relationship-goal profiles.");
}

console.log("Match generation dry-run check passed");
