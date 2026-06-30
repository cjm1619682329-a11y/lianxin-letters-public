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
const { CURRENT_RELATIONSHIP_GOAL_HARD_FILTER_REASON, CURRENT_RELATIONSHIP_GOAL_INCOMPLETE_REASON } = loadTsModule("lib/matching/relationship-goal.ts");

const completedAt = "2026-05-01T12:00:00.000Z";

function user(id, gender, overrides = {}) {
  const base = {
    id,
    status: "active",
    profileCompleted: true,
    profile: {
      gender,
      grade: "2023级",
      college: "计算机科学与技术学院",
      heightCm: gender === "男" ? 176 : 165,
      interests: ["图书馆自习", "电影", "散步"],
      campusScenePreferences: ["图书馆自习", "莲心湖边走走"],
      activityPreferences: ["喜欢稳定联系", "更喜欢认真交流"],
      relationshipGoal: "顺其自然，合适再发展",
      selfDescription: "喜欢图书馆自习，也喜欢在莲心湖边散步，期待真诚又有边界感的相处。",
      profileCompletedAt: completedAt
    },
    mbtiResult: { type: gender === "男" ? "INFJ" : "INFP" },
    preferences: {
      preferredGender: "不限",
      preferredGrades: ["2023级", "2024级"],
      preferredColleges: ["计算机科学与技术学院"],
      acceptDifferentCollege: true,
      acceptSameGrade: true,
      preferHasPhoto: false,
      relationshipGoal: ["顺其自然，合适再发展"],
      chatPace: ["喜欢稳定联系", "更喜欢认真交流"],
      meetingPreference: ["图书馆自习", "莲心湖边走走"],
      idealPartnerDescription: "希望对方真诚、有边界感，愿意慢慢了解。"
    },
    blockedUserIds: [],
    blockedByUserIds: [],
    previousMatchUserIds: [],
    excludedPairUserIds: []
  };

  return {
    ...base,
    ...overrides,
    profile: { ...base.profile, ...(overrides.profile ?? {}) },
    preferences: { ...base.preferences, ...(overrides.preferences ?? {}) }
  };
}

const users = [
  user("user-male-a", "男", { blockedUserIds: ["user-female-blocked"], previousMatchUserIds: ["user-female-recent"] }),
  user("user-female-a", "女"),
  user("user-female-relationship-mismatch", "女", {
    profile: { relationshipGoal: "\u53ea\u60f3\u8ba4\u8bc6\u670b\u53cb\uff0c\u6682\u4e0d\u8003\u8651\u604b\u7231" },
    preferences: { relationshipGoal: ["\u53ea\u60f3\u8ba4\u8bc6\u670b\u53cb\uff0c\u6682\u4e0d\u8003\u8651\u604b\u7231"] }
  }),
  user("user-female-missing-relationship-goal", "女", {
    profile: { relationshipGoal: null },
    preferences: { relationshipGoal: [] }
  }),
  user("user-male-same-gender", "男", { excludedPairUserIds: ["user-female-blocked"] }),
  user("user-female-incomplete", "女", { profileCompleted: false, profile: { profileCompletedAt: null } }),
  user("user-female-paused", "女", { status: "paused", paused: true }),
  user("user-female-blocked", "女"),
  user("user-female-recent", "女")
];

const result = generateMatchDrafts(users, {
  weekKey: "2026-W21",
  generatedAt: "2026-05-21T20:00:00.000Z",
  maxMatchesPerUser: 1,
  minScore: 1
});

console.log(JSON.stringify({ draftCount: result.drafts.length, drafts: result.drafts, skipped: result.skipped, prefilterSummary: result.prefilterSummary }, null, 2));

const generatedPairs = result.drafts.map((draft) => [draft.userAId, draft.userBId].sort().join("::"));
const userCounts = new Map();
for (const draft of result.drafts) {
  userCounts.set(draft.userAId, (userCounts.get(draft.userAId) ?? 0) + 1);
  userCounts.set(draft.userBId, (userCounts.get(draft.userBId) ?? 0) + 1);
}

if (result.drafts.length === 0) {
  throw new Error("Expected at least one eligible opposite-gender match draft.");
}

if (generatedPairs.some((pair) => pair.includes("user-male-same-gender") && pair.includes("user-male-a"))) {
  throw new Error("Same-gender users must not generate a match draft.");
}

if (generatedPairs.some((pair) => pair.includes("user-female-incomplete") || pair.includes("user-female-paused"))) {
  throw new Error("Incomplete or paused candidates must not generate match drafts.");
}

if (generatedPairs.includes(["user-male-a", "user-female-blocked"].sort().join("::"))) {
  throw new Error("A pair with a block relation must not generate a match draft.");
}

if (generatedPairs.includes(["user-male-a", "user-female-recent"].sort().join("::"))) {
  throw new Error("A recently matched pair must not generate a match draft.");
}

if (generatedPairs.includes(["user-male-a", "user-female-relationship-mismatch"].sort().join("::"))) {
  throw new Error("Different current relationship goals must not generate a match draft.");
}

if (generatedPairs.includes(["user-male-a", "user-female-missing-relationship-goal"].sort().join("::"))) {
  throw new Error("Missing current relationship goal must not generate a match draft.");
}

if (generatedPairs.includes(["user-male-same-gender", "user-female-blocked"].sort().join("::"))) {
  throw new Error("A configured report/exclusion pair must not generate a match draft.");
}

if ([...userCounts.values()].some((count) => count > 1)) {
  throw new Error("Each user should enter at most one match by default.");
}

const sameGenderSkipped = result.skipped.some(
  (item) => item.userAId === "user-male-a" && item.userBId === "user-male-same-gender" && item.blockedReasons.includes("当前匹配规则仅支持异性匹配。")
);

if (!sameGenderSkipped) {
  throw new Error("Expected same-gender pair to be recorded as skipped by the hard filter.");
}

const reportedPairSkipped = result.skipped.some(
  (item) =>
    [item.userAId, item.userBId].sort().join("::") === ["user-male-same-gender", "user-female-blocked"].sort().join("::") &&
    item.blockedReasons.includes("REPORT_PAIR_EXCLUDED")
);

if (!reportedPairSkipped) {
  throw new Error("Expected configured report/exclusion pair to be skipped before scoring.");
}

const relationshipMismatchSkipped = result.skipped.some(
  (item) =>
    [item.userAId, item.userBId].sort().join("::") === ["user-male-a", "user-female-relationship-mismatch"].sort().join("::") &&
    item.blockedReasons.includes(CURRENT_RELATIONSHIP_GOAL_HARD_FILTER_REASON)
);

if (!relationshipMismatchSkipped) {
  throw new Error("Expected different current relationship goals to be recorded as skipped by the hard filter.");
}

const missingRelationshipGoalSkipped = result.skipped.some(
  (item) =>
    [item.userAId, item.userBId].sort().join("::") === ["user-male-a", "user-female-missing-relationship-goal"].sort().join("::") &&
    item.blockedReasons.includes(CURRENT_RELATIONSHIP_GOAL_INCOMPLETE_REASON)
);

if (!missingRelationshipGoalSkipped) {
  throw new Error("Expected missing current relationship goal to be recorded as incomplete profile data.");
}

if (result.prefilterSummary?.currentRelationshipGoalHardFilter !== true) {
  throw new Error("Expected generation summary to expose the current relationship-goal hard filter.");
}

if ((result.prefilterSummary?.excludedByRelationshipGoalCount ?? 0) < 1) {
  throw new Error("Expected generation summary to count relationship-goal mismatches.");
}

if ((result.prefilterSummary?.excludedByIncompleteRelationshipGoalCount ?? 0) < 1) {
  throw new Error("Expected generation summary to count missing relationship-goal profiles.");
}

console.log("Match generation sample check passed");
