import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const require = createRequire(import.meta.url);
const ts = require("typescript");
const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function loadTsModule(relativePath) {
  const filePath = path.join(projectRoot, relativePath);
  const source = readFileSync(filePath, "utf8");
  const transpiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      esModuleInterop: true
    }
  }).outputText;

  const module = { exports: {} };
  vm.runInNewContext(transpiled, { module, exports: module.exports, require, console }, { filename: filePath });
  return module.exports;
}

const { buildMatchingUserInput } = loadTsModule("lib/matching/db-adapter.ts");
const { scoreCandidatePair, rankCandidates } = loadTsModule("lib/matching/scoring.ts");

const profileCompletedAt = "2026-05-01T12:00:00.000Z";

const currentUser = buildMatchingUserInput({
  profile: {
    user_id: "sample-current-user",
    gender: "男",
    grade: "2023级",
    college: "计算机科学与技术学院",
    height_cm: 176,
    interests: ["图书馆自习", "电影", "散步", "编程"],
    campus_scene_preferences: ["图书馆自习", "莲心湖边走走"],
    activity_preferences: ["喜欢稳定联系", "更喜欢认真交流"],
    relationship_goal: "顺其自然，合适再发展",
    self_description: "平时喜欢图书馆自习和散步，性格慢热但真诚，希望慢慢认识合适的人。",
    profile_completed_at: profileCompletedAt
  },
  mbtiResult: {
    user_id: "sample-current-user",
    mbti_type: "INFJ",
    e_score: 4,
    i_score: 8,
    s_score: 4,
    n_score: 8,
    t_score: 4,
    f_score: 8,
    j_score: 8,
    p_score: 4
  },
  preferences: {
    user_id: "sample-current-user",
    preferred_gender: "不限",
    preferred_grades: ["2023级", "2024级"],
    preferred_colleges: ["计算机科学与技术学院", "数学与统计学院"],
    min_height_cm: 150,
    max_height_cm: 180,
    accept_different_college: true,
    accept_same_grade: true,
    prefer_has_photo: false,
    relationship_goal: ["顺其自然，合适再发展"],
    chat_pace: ["喜欢稳定联系", "更喜欢认真交流"],
    meeting_preference: ["图书馆自习", "莲心湖边走走"],
    ideal_partner_description: "希望对方真诚、有边界感，愿意慢慢了解。"
  }
});

function candidateFromRows(userId, gender, profileCompleted = true) {
  return buildMatchingUserInput({
    profile: {
      user_id: userId,
      gender,
      grade: "2023级",
      college: "计算机科学与技术学院",
      height_cm: 165,
      interests: ["图书馆自习", "电影", "散步"],
      campus_scene_preferences: ["图书馆自习", "莲心湖边走走"],
      activity_preferences: ["喜欢稳定联系", "更喜欢认真交流"],
      relationship_goal: "顺其自然，合适再发展",
      self_description: "喜欢安静学习，也喜欢在莲心湖边散步，期待真诚又有边界感的相处。",
      profile_completed_at: profileCompleted ? profileCompletedAt : null
    },
    mbtiResult: {
      user_id: userId,
      mbti_type: "INFP",
      e_score: 5,
      i_score: 7,
      s_score: 4,
      n_score: 8,
      t_score: 4,
      f_score: 8,
      j_score: 5,
      p_score: 7
    },
    preferences: {
      user_id: userId,
      preferred_gender: "不限",
      relationship_goal: ["顺其自然，合适再发展"],
      chat_pace: ["喜欢稳定联系"],
      meeting_preference: ["图书馆自习"],
      ideal_partner_description: "希望对方真诚，聊得来，也能尊重彼此节奏。"
    }
  });
}

const candidates = [
  candidateFromRows("sample-female-candidate", "女"),
  candidateFromRows("sample-same-gender-candidate", "男"),
  candidateFromRows("sample-missing-gender-candidate", null),
  candidateFromRows("sample-incomplete-candidate", "女", false)
];

const ranked = rankCandidates(currentUser, candidates);
const summary = ranked.map(({ candidate, result }) => ({
  id: candidate.id,
  gender: candidate.profile.gender,
  eligible: result.eligible,
  score: result.score,
  hardBlockReasons: result.hardBlockReasons
}));

console.log(JSON.stringify(summary, null, 2));

const opposite = scoreCandidatePair(currentUser, candidates[0]);
const sameGender = scoreCandidatePair(currentUser, candidates[1]);
const missingGender = scoreCandidatePair(currentUser, candidates[2]);
const incomplete = scoreCandidatePair(currentUser, candidates[3]);

if (!opposite.eligible || opposite.score <= 0) {
  throw new Error("Expected opposite-gender candidate converted from rows to enter normal scoring.");
}

if (sameGender.eligible || missingGender.eligible || incomplete.eligible) {
  throw new Error("Expected same-gender, missing-gender, and incomplete candidates to be ineligible.");
}

if (!sameGender.hardBlockReasons.includes("当前匹配规则仅支持异性匹配。")) {
  throw new Error("Expected same-gender candidate to be blocked by the opposite-gender hard filter.");
}

if (!missingGender.hardBlockReasons.includes("当前匹配规则仅支持异性匹配。")) {
  throw new Error("Expected missing-gender candidate to be blocked by the opposite-gender hard filter.");
}

console.log("Match DB adapter sample check passed");