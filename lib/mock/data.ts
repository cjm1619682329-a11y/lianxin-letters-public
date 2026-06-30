import type { MatchCandidate, MatchRecord, MbtiResult, Preferences, Profile, User } from "@/lib/types";

const now = "2026-05-16T08:00:00.000Z";

export const mockCurrentUser: User = {
  id: "user-current",
  email: "202300000000@stumail.sdut.edu.cn",
  emailDomain: "stumail.sdut.edu.cn",
  emailVerified: true,
  role: "user",
  status: "active",
  createdAt: now,
  updatedAt: now
};

export const mockCurrentProfile: Profile = {
  userId: "user-current",
  nickname: "小山",
  gender: "男",
  age: 21,
  college: "计算机科学与技术学院",
  grade: "2023级",
  height: 178,
  bio: "喜欢傍晚在校园里慢慢走，也喜欢图书馆靠窗的位置。希望先从朋友一样轻松聊天开始。",
  relationshipGoal: "顺其自然，合适再发展",
  interests: [],
  campusScenePreferences: [],
  activityPreferences: [],
  photoVisible: false,
  contactVisibleAfterMutualConsent: true,
  createdAt: now,
  updatedAt: now
};

export const mockCurrentMbti: MbtiResult = {
  userId: "user-current",
  type: "INFP",
  eScore: 2,
  iScore: 3,
  sScore: 2,
  nScore: 3,
  tScore: 1,
  fScore: 4,
  jScore: 2,
  pScore: 3,
  answers: {},
  createdAt: now,
  updatedAt: now
};

export const mockCurrentPreferences: Preferences = {
  userId: "user-current",
  targetGender: "女",
  minAge: 18,
  maxAge: 25,
  acceptDifferentCollege: true,
  preferHasPhoto: false,
  acceptSameGrade: true,
  preferredInterests: [],
  preferredCampusScenes: [],
  preferredActivities: [],
  relationshipGoalPreference: [],
  idealPartnerDescription: "希望对方真诚、有边界感，愿意慢慢了解，也喜欢图书馆学习或一起吃饭。",
  createdAt: now,
  updatedAt: now
};

export const mockCandidates: MatchCandidate[] = [
  {
    user: {
      id: "user-lake",
      email: "202300000001@stumail.sdut.edu.cn",
      emailDomain: "stumail.sdut.edu.cn",
      emailVerified: true,
      role: "user",
      status: "active",
      createdAt: now,
      updatedAt: now
    },
    profile: {
      userId: "user-lake",
      nickname: "湖边晚风",
      gender: "女",
      age: 20,
      college: "数学与统计学院",
      grade: "2024级",
      height: 165,
      bio: "平时喜欢图书馆、自习、散步和看电影。希望节奏慢一点，先把彼此当成普通朋友认真了解。",
      relationshipGoal: "顺其自然，合适再发展",
      interests: ["自习", "图书馆", "音乐", "电影", "散步", "阅读"],
      campusScenePreferences: ["图书馆自习", "空教室学习", "莲心湖边走走", "校园咖啡/奶茶"],
      activityPreferences: ["更喜欢先线上聊熟", "有空再回，不催不压迫", "喜欢轻松日常分享"],
      photoUrl: "",
      photoVisible: false,
      contactVisibleAfterMutualConsent: true,
      createdAt: now,
      updatedAt: now
    },
    mbtiResult: {
      userId: "user-lake",
      type: "INFJ",
      eScore: 1,
      iScore: 4,
      sScore: 2,
      nScore: 3,
      tScore: 2,
      fScore: 3,
      jScore: 3,
      pScore: 2,
      answers: {},
      createdAt: now,
      updatedAt: now
    },
    preferences: {
      userId: "user-lake",
      targetGender: "男",
      minAge: 19,
      maxAge: 25,
      acceptDifferentCollege: true,
      preferHasPhoto: false,
      acceptSameGrade: true,
      preferredInterests: ["自习", "音乐", "电影", "阅读"],
      preferredCampusScenes: ["图书馆自习", "莲心湖边走走", "校园咖啡/奶茶"],
      preferredActivities: ["更喜欢先线上聊熟", "有空再回，不催不压迫", "需要较长时间才能熟悉"],
      relationshipGoalPreference: ["顺其自然，合适再发展"],
      idealPartnerDescription: "希望对方聊得来，生活节奏比较稳定，能一起图书馆学习也能一起放松。",
      createdAt: now,
      updatedAt: now
    },
    openingLine: "看到你也喜欢图书馆自习，感觉我们应该会有挺多共同话题。"
  },
  {
    user: {
      id: "user-sport",
      email: "202300000002@stumail.sdut.edu.cn",
      emailDomain: "stumail.sdut.edu.cn",
      emailVerified: true,
      role: "user",
      status: "active",
      createdAt: now,
      updatedAt: now
    },
    profile: {
      userId: "user-sport",
      nickname: "操场日落",
      gender: "女",
      age: 22,
      college: "体育学院",
      grade: "2022级",
      bio: "喜欢跑步、羽毛球和校园拍照，周末也会去图书馆。",
      relationshipGoal: "顺其自然，合适再发展",
      interests: ["运动", "跑步", "羽毛球", "摄影", "散步"],
      campusScenePreferences: ["操场运动", "一起拍校园照片", "一起看比赛/演出"],
      activityPreferences: ["更喜欢面对面交流", "聊得来可以较快见面", "喜欢轻松日常分享"],
      photoVisible: false,
      contactVisibleAfterMutualConsent: true,
      createdAt: now,
      updatedAt: now
    },
    mbtiResult: {
      userId: "user-sport",
      type: "ESFP",
      eScore: 4,
      iScore: 1,
      sScore: 4,
      nScore: 1,
      tScore: 2,
      fScore: 3,
      jScore: 1,
      pScore: 4,
      answers: {},
      createdAt: now,
      updatedAt: now
    },
    preferences: {
      userId: "user-sport",
      targetGender: "男",
      minAge: 20,
      maxAge: 26,
      acceptDifferentCollege: true,
      preferHasPhoto: false,
      acceptSameGrade: true,
      preferredInterests: ["运动", "摄影", "散步"],
      preferredCampusScenes: ["操场运动", "一起看比赛/演出"],
      preferredActivities: ["更喜欢面对面交流", "聊得来可以较快见面"],
      relationshipGoalPreference: ["顺其自然，合适再发展"],
      idealPartnerDescription: "希望先从朋友开始，相处舒服比标签更重要。喜欢运动或愿意一起参加活动更好。",
      createdAt: now,
      updatedAt: now
    },
    openingLine: "你写的个人简介让我觉得很真诚，希望可以慢慢认识一下。"
  },
  {
    user: {
      id: "user-paused",
      email: "202300000003@stumail.sdut.edu.cn",
      emailDomain: "stumail.sdut.edu.cn",
      emailVerified: true,
      role: "user",
      status: "paused",
      createdAt: now,
      updatedAt: now
    },
    profile: {
      userId: "user-paused",
      nickname: "考试周选手",
      gender: "女",
      age: 21,
      college: "管理学院",
      grade: "2023级",
      bio: "这周先和论文谈恋爱。",
      relationshipGoal: "只想认识朋友，暂不考虑恋爱",
      interests: ["考研", "阅读", "美食"],
      campusScenePreferences: ["期末/考研一起复习", "食堂一起吃饭"],
      activityPreferences: ["需要较长时间才能熟悉"],
      photoVisible: false,
      contactVisibleAfterMutualConsent: true,
      createdAt: now,
      updatedAt: now
    },
    preferences: {
      userId: "user-paused",
      targetGender: "男",
      minAge: 18,
      maxAge: 26,
      acceptDifferentCollege: true,
      preferHasPhoto: false,
      acceptSameGrade: true,
      preferredInterests: ["阅读", "考研"],
      preferredCampusScenes: ["期末/考研一起复习"],
      preferredActivities: ["需要较长时间才能熟悉"],
      relationshipGoalPreference: ["顺其自然，合适再发展", "只想认识朋友，暂不考虑恋爱"],
      idealPartnerDescription: "希望先从朋友开始，相处舒服比标签更重要，能尊重彼此的学习节奏。",
      createdAt: now,
      updatedAt: now
    },
    openingLine: "感觉我们对相处节奏的想法挺接近的，可以从轻松聊天开始。"
  }
];

export const mockAdminUsers: User[] = [
  mockCurrentUser,
  ...mockCandidates.map((candidate) => candidate.user),
  {
    id: "admin-user",
    email: "202300000099@stumail.sdut.edu.cn",
    emailDomain: "stumail.sdut.edu.cn",
    emailVerified: true,
    role: "admin",
    status: "active",
    createdAt: now,
    updatedAt: now
  }
];

export const mockMatchRecord: MatchRecord = {
  id: "match-current-week",
  userAId: "user-current",
  userBId: "user-lake",
  weekStart: "2026-05-11",
  score: 90,
  reasons: ["你们都喜欢音乐、散步和电影。", "你们都选择了顺其自然，合适再发展，交友期待比较一致。"],
  status: "active",
  userADecision: "undecided",
  userBDecision: "undecided",
  contactRequesterAgreed: false,
  contactReceiverAgreed: false,
  createdAt: now,
  updatedAt: now
};

export const defaultCandidate: MatchCandidate = {
  user: mockCurrentUser,
  profile: mockCurrentProfile,
  mbtiResult: mockCurrentMbti,
  preferences: mockCurrentPreferences
};
