import type { MatchGenerationOptions, MatchingUserInput } from "./types";

const completedAt = "2026-05-21T12:00:00.000Z";

function fixtureUser(id: string, gender: string, overrides: Partial<MatchingUserInput> = {}): MatchingUserInput {
  const base: MatchingUserInput = {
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
    previousMatchUserIds: []
  };

  return {
    ...base,
    ...overrides,
    profile: { ...base.profile, ...(overrides.profile ?? {}) },
    mbtiResult: { ...base.mbtiResult, ...(overrides.mbtiResult ?? {}) },
    preferences: { ...base.preferences, ...(overrides.preferences ?? {}) },
    blockedUserIds: overrides.blockedUserIds ?? base.blockedUserIds,
    blockedByUserIds: overrides.blockedByUserIds ?? base.blockedByUserIds,
    previousMatchUserIds: overrides.previousMatchUserIds ?? base.previousMatchUserIds
  };
}

export const matchGenerationFixtureUsers: MatchingUserInput[] = [
  fixtureUser("fixture-boy-a", "男", {
    blockedUserIds: ["fixture-girl-blocked"],
    previousMatchUserIds: ["fixture-girl-recent"]
  }),
  fixtureUser("fixture-girl-a", "女"),
  fixtureUser("fixture-girl-relationship-mismatch", "女", {
    profile: { relationshipGoal: "\u53ea\u60f3\u8ba4\u8bc6\u670b\u53cb\uff0c\u6682\u4e0d\u8003\u8651\u604b\u7231" },
    preferences: { relationshipGoal: ["\u53ea\u60f3\u8ba4\u8bc6\u670b\u53cb\uff0c\u6682\u4e0d\u8003\u8651\u604b\u7231"] }
  }),
  fixtureUser("fixture-girl-missing-relationship-goal", "女", {
    profile: { relationshipGoal: null },
    preferences: { relationshipGoal: [] }
  }),
  fixtureUser("fixture-boy-same-gender", "男"),
  fixtureUser("fixture-girl-incomplete", "女", {
    profileCompleted: false,
    profile: { profileCompletedAt: null }
  }),
  fixtureUser("fixture-girl-paused", "女", {
    status: "paused",
    paused: true
  }),
  fixtureUser("fixture-girl-blocked", "女"),
  fixtureUser("fixture-girl-recent", "女")
];

export const matchGenerationFixtureLabels: Record<string, string> = {
  "fixture-boy-a": "模拟男生 A",
  "fixture-girl-a": "模拟女生 A",
  "fixture-girl-relationship-mismatch": "交友期待不同女生",
  "fixture-girl-missing-relationship-goal": "交友期待缺失女生",
  "fixture-boy-same-gender": "模拟男生 B",
  "fixture-girl-incomplete": "资料未完成女生",
  "fixture-girl-paused": "暂停匹配女生",
  "fixture-girl-blocked": "已拉黑女生",
  "fixture-girl-recent": "近期已匹配女生"
};

export const matchGenerationFixtureOptions: MatchGenerationOptions = {
  weekKey: "fixture-dry-run-week",
  generatedAt: "2026-05-21T20:00:00.000Z",
  maxMatchesPerUser: 1,
  minScore: 1
};
