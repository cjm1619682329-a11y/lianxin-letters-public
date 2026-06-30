import type { RelationshipGoal, UserStatus, MatchStatus, MatchDecision } from "@/lib/types";

export const COLLEGE_OPTIONS = [
  "机械工程学院",
  "交通与车辆工程学院",
  "农业工程与食品科学学院",
  "电气与电子工程学院",
  "计算机科学与技术学院",
  "化学化工学院",
  "建筑工程与空间信息学院",
  "资源与环境工程学院",
  "材料科学与工程学院",
  "生命与医药学院",
  "数学与统计学院",
  "物理与光电工程学院",
  "经济学院",
  "管理学院",
  "文学与新闻传播学院",
  "外国语学院",
  "法学院",
  "马克思主义学院",
  "美术与设计学院",
  "音乐学院",
  "体育学院",
  "鲁泰纺织服装学院",
  "创新创业学院",
  "国际教育学院",
  "继续教育学院",
  "教师教育学院",
  "信息管理学院",
  "其他"
] as const;

export const GRADE_OPTIONS = [
  "2022级",
  "2023级",
  "2024级",
  "2025级",
  "2026级",
  "研一",
  "研二",
  "研三",
  "博士",
  "其他"
] as const;

export const RELATIONSHIP_GOALS: RelationshipGoal[] = [
  "明确想找恋爱对象",
  "顺其自然，合适再发展",
  "只想认识朋友，暂不考虑恋爱"
];

export const INTEREST_OPTIONS = [
  "自习",
  "图书馆",
  "音乐",
  "电影",
  "摄影",
  "运动",
  "跑步",
  "篮球",
  "羽毛球",
  "健身",
  "游戏",
  "阅读",
  "旅行",
  "散步",
  "美食",
  "追剧",
  "动漫",
  "考研",
  "编程",
  "骑行",
  "宠物",
  "露营",
  "逛校园",
  "其他"
] as const;

export const CAMPUS_SCENE_OPTIONS = [
  "图书馆自习",
  "空教室学习",
  "莲心湖边走走",
  "操场运动",
  "食堂一起吃饭",
  "校园咖啡/奶茶",
  "一起拍校园照片",
  "一起参加社团活动",
  "一起看比赛/演出",
  "期末/考研一起复习",
  "周末出去逛街",
  "一起吃饭探店"
] as const;

export const ACTIVITY_PREFERENCE_OPTIONS = [
  "喜欢稳定联系",
  "有空再回，不催不压迫",
  "喜欢轻松日常分享",
  "更喜欢认真交流",
  "需要较长时间才能熟悉",
  "聊得来可以较快见面",
  "更喜欢先线上聊熟",
  "更喜欢面对面交流",
  "不喜欢一开始太暧昧"
] as const;

export const USER_STATUS_LABELS: Record<UserStatus, string> = {
  unverified_email: "邮箱未验证",
  incomplete_profile: "资料未完成",
  needs_mbti: "未完成 MBTI",
  needs_preferences: "未设置偏好",
  active: "可匹配",
  paused: "暂停匹配",
  matched: "本周已有匹配",
  continuing: "正在继续了解",
  banned: "已封禁"
};

export const MATCH_STATUS_LABELS: Record<MatchStatus, string> = {
  active: "本周匹配",
  continuing: "继续了解",
  ended: "已结束",
  blocked: "已拉黑",
  reported: "已举报"
};

export const MATCH_DECISION_LABELS: Record<MatchDecision, string> = {
  undecided: "未选择",
  continue: "继续了解",
  stop: "不再继续"
};

export const REPORT_REASON_OPTIONS = ["骚扰", "虚假信息", "冒充他人", "不当言论", "诱导转账", "其他"] as const;

export const COLLEGE_GROUPS: Record<string, string[]> = {
  工科类: [
    "机械工程学院",
    "交通与车辆工程学院",
    "电气与电子工程学院",
    "计算机科学与技术学院",
    "建筑工程与空间信息学院",
    "材料科学与工程学院",
    "资源与环境工程学院",
    "化学化工学院",
    "农业工程与食品科学学院"
  ],
  理科与生命类: ["数学与统计学院", "物理与光电工程学院", "生命与医药学院"],
  经管法文类: ["经济学院", "管理学院", "法学院", "文学与新闻传播学院", "外国语学院", "信息管理学院"],
  艺体教育类: ["美术与设计学院", "音乐学院", "体育学院", "教师教育学院"],
  其他: ["马克思主义学院", "鲁泰纺织服装学院", "创新创业学院", "国际教育学院", "继续教育学院", "其他"]
};
