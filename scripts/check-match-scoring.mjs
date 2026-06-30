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

const { rankCandidates, scoreCandidatePair } = loadTsFile(path.join(projectRoot, "lib", "matching", "scoring.ts"));
const { CURRENT_RELATIONSHIP_GOAL_HARD_FILTER_REASON } = loadTsFile(path.join(projectRoot, "lib", "matching", "relationship-goal.ts"));

const baseProfile = {
  gender: "男",
  grade: "2023级",
  college: "计算机科学与技术学院",
  heightCm: 176,
  interests: ["图书馆自习", "电影", "散步", "编程"],
  campusScenePreferences: ["图书馆自习", "莲心湖边走走", "食堂一起吃饭"],
  activityPreferences: ["喜欢稳定联系", "更喜欢认真交流", "更喜欢先线上聊熟"],
  relationshipGoal: "顺其自然，合适再发展",
  selfDescription: "平时喜欢图书馆自习和散步，性格慢热但真诚，希望慢慢认识合适的人。",
  profileCompletedAt: "2026-05-01T12:00:00.000Z"
};

const currentUser = {
  id: "sample-current-user",
  status: "active",
  profileCompleted: true,
  profile: baseProfile,
  mbtiResult: { type: "INFJ" },
  preferences: {
    preferredGender: "女",
    preferredGrades: ["2023级", "2024级"],
    preferredColleges: ["计算机科学与技术学院", "数学与统计学院"],
    minHeightCm: 150,
    maxHeightCm: 180,
    acceptDifferentCollege: true,
    acceptSameGrade: true,
    preferHasPhoto: false,
    relationshipGoal: ["顺其自然，合适再发展", "明确想找恋爱对象"],
    chatPace: ["喜欢稳定联系", "更喜欢认真交流"],
    meetingPreference: ["图书馆自习", "莲心湖边走走"],
    idealPartnerDescription: "希望对方真诚、有边界感，愿意慢慢了解。"
  },
  blockedUserIds: ["sample-blocked-candidate"],
  previousMatchUserIds: ["sample-recent-candidate"]
};

const candidates = [
  {
    id: "sample-high-candidate",
    status: "active",
    profileCompleted: true,
    profile: {
      gender: "女",
      grade: "2023级",
      college: "计算机科学与技术学院",
      heightCm: 165,
      interests: ["图书馆自习", "电影", "散步", "摄影"],
      campusScenePreferences: ["图书馆自习", "莲心湖边走走"],
      activityPreferences: ["喜欢稳定联系", "更喜欢认真交流"],
      relationshipGoal: "顺其自然，合适再发展",
      selfDescription: "喜欢安静学习，也喜欢在莲心湖边散步，期待真诚又有边界感的相处。",
      profileCompletedAt: "2026-05-01T12:00:00.000Z",
      photoVisible: false
    },
    mbtiResult: { type: "INFP" },
    preferences: { preferredGender: "男", idealPartnerDescription: "希望对方真诚，聊得来，也能尊重彼此节奏。" }
  },
  {
    id: "sample-low-candidate",
    status: "active",
    profileCompleted: true,
    profile: {
      gender: "女",
      grade: "2025级",
      college: "外国语学院",
      heightCm: 168,
      interests: ["音乐"],
      campusScenePreferences: ["一起看比赛/演出"],
      activityPreferences: ["有空再回，不催不压迫"],
      relationshipGoal: "只想认识朋友，暂不考虑恋爱",
      selfDescription: "喜欢轻松认识朋友，最近学习比较忙。",
      profileCompletedAt: "2026-05-01T12:00:00.000Z"
    },
    mbtiResult: { type: "ESTP" },
    preferences: { preferredGender: "不限" }
  },
  {
    id: "sample-same-gender-candidate",
    status: "active",
    profileCompleted: true,
    profile: {
      ...baseProfile,
      gender: "男",
      profileCompletedAt: "2026-05-01T12:00:00.000Z"
    },
    mbtiResult: { type: "INFJ" },
    preferences: { preferredGender: "女" }
  },  {
    id: "sample-blocked-candidate",
    status: "active",
    profileCompleted: true,
    profile: { ...baseProfile, gender: "女", profileCompletedAt: "2026-05-01T12:00:00.000Z" },
    mbtiResult: { type: "INFJ" },
    preferences: { preferredGender: "男" }
  },
  {
    id: "sample-incomplete-candidate",
    status: "active",
    profileCompleted: false,
    profile: { gender: "女", grade: "2023级", college: "计算机科学与技术学院" },
    mbtiResult: { type: "ISFJ" },
    preferences: { preferredGender: "男" }
  },
  {
    id: "sample-paused-candidate",
    status: "paused",
    paused: true,
    profileCompleted: true,
    profile: { ...baseProfile, gender: "女", profileCompletedAt: "2026-05-01T12:00:00.000Z" },
    mbtiResult: { type: "INFP" },
    preferences: { preferredGender: "男" }
  }
];

const ranked = rankCandidates(currentUser, candidates);
const summary = ranked.map(({ candidate, result }) => ({
  id: candidate.id,
  eligible: result.eligible,
  score: result.score,
  reasons: result.reasons,
  hardBlockReasons: result.hardBlockReasons
}));

console.log(JSON.stringify(summary, null, 2));

const high = scoreCandidatePair(currentUser, candidates[0]);
const low = scoreCandidatePair(currentUser, candidates[1]);
const sameGender = scoreCandidatePair(currentUser, candidates.find((candidate) => candidate.id === "sample-same-gender-candidate"));
const blocked = scoreCandidatePair(currentUser, candidates.find((candidate) => candidate.id === "sample-blocked-candidate"));
const incomplete = scoreCandidatePair(currentUser, candidates.find((candidate) => candidate.id === "sample-incomplete-candidate"));
const paused = scoreCandidatePair(currentUser, candidates.find((candidate) => candidate.id === "sample-paused-candidate"));

if (!high.eligible || high.score < 50) {
  throw new Error("Expected high sample candidate to be eligible with a meaningful score.");
}

if (low.eligible || !low.hardBlockReasons.includes(CURRENT_RELATIONSHIP_GOAL_HARD_FILTER_REASON)) {
  throw new Error("Expected different current relationship goals to be hard-blocked.");
}

if (sameGender.eligible || blocked.eligible || incomplete.eligible || paused.eligible) {
  throw new Error("Expected same-gender, blocked, incomplete, and paused candidates to be ineligible.");
}

if (!sameGender.hardBlockReasons.includes("当前匹配规则仅支持异性匹配。")) {
  throw new Error("Expected same-gender sample to include the opposite-gender hard filter reason.");
}

console.log("Match scoring sample check passed");
