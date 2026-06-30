import { COLLEGE_GROUPS } from "@/lib/constants/options";
import { getCurrentRelationshipGoalHardBlockReasonForValues } from "@/lib/matching/relationship-goal";
import { isSdutStudentEmail } from "@/lib/utils/email";
import type { MatchCandidate, MatchScore, Profile } from "@/lib/types";

function intersect(a: string[] = [], b: string[] = []): string[] {
  const right = new Set(b);
  return a.filter((item) => right.has(item));
}

function similarityScore(a: string[], b: string[], max: number): number {
  if (!a.length || !b.length) {
    return 0;
  }

  const common = intersect(a, b).length;
  const union = new Set([...a, ...b]).size || 1;
  return Math.round((common / union) * max);
}

function collegeGroupOf(college: string): string {
  return Object.entries(COLLEGE_GROUPS).find(([, colleges]) => colleges.includes(college))?.[0] ?? "其他";
}

function collegeScore(a: Profile, b: Profile): number {
  if (a.college === b.college) {
    return 10;
  }

  if (collegeGroupOf(a.college) === collegeGroupOf(b.college)) {
    return 7;
  }

  return 5;
}

function mbtiScore(a?: string, b?: string): number {
  if (!a || !b) {
    return 0;
  }

  if (a === b) {
    return 10;
  }

  let sameLetters = 0;
  for (let i = 0; i < 4; i += 1) {
    if (a[i] === b[i]) sameLetters += 1;
  }

  return Math.min(9, 3 + sameLetters * 2);
}

function isGenderAccepted(current: MatchCandidate, other: MatchCandidate): boolean {
  return current.preferences.targetGender === "不限" || current.preferences.targetGender === other.profile.gender;
}

function isAgeAccepted(current: MatchCandidate, other: MatchCandidate): boolean {
  return other.profile.age >= current.preferences.minAge && other.profile.age <= current.preferences.maxAge;
}

function isHardEligible(current: MatchCandidate, other: MatchCandidate): string | undefined {
  const relationshipGoalBlockReason = getCurrentRelationshipGoalHardBlockReasonForValues(current.profile.relationshipGoal, other.profile.relationshipGoal);
  if (relationshipGoalBlockReason) return relationshipGoalBlockReason;

  if (current.user.id === other.user.id) return "不能匹配自己";
  if (!isSdutStudentEmail(other.user.email)) return "对方不是山理工学生邮箱";
  if (!other.user.emailVerified) return "对方邮箱未验证";
  if (other.profile.age < 18) return "对方未满 18 岁";
  if (other.user.status !== "active") return "对方当前不在匹配池";
  if (!isGenderAccepted(current, other) || !isGenderAccepted(other, current)) return "双方性别偏好不匹配";
  if (!isAgeAccepted(current, other) || !isAgeAccepted(other, current)) return "双方年龄偏好不匹配";
  if (!current.preferences.acceptDifferentCollege && current.profile.college !== other.profile.college) {
    return "你设置了不接受不同学院";
  }
  if (!other.preferences.acceptDifferentCollege && current.profile.college !== other.profile.college) {
    return "对方设置了不接受不同学院";
  }
  if (!current.preferences.acceptSameGrade && current.profile.grade === other.profile.grade) {
    return "你设置了不接受同年级";
  }
  if (!other.preferences.acceptSameGrade && current.profile.grade === other.profile.grade) {
    return "对方设置了不接受同年级";
  }

  return undefined;
}

const TEXT_MATCH_KEYWORDS = [
  "真诚",
  "边界感",
  "慢慢了解",
  "聊得来",
  "稳定",
  "学习",
  "图书馆",
  "吃饭",
  "放松",
  "朋友",
  "运动",
  "活动",
  "尊重",
  "节奏",
  "自习",
  "轻松"
];

function textPreferenceMatches(description = "", bio = ""): string[] {
  if (!description.trim() || !bio.trim()) {
    return [];
  }

  return TEXT_MATCH_KEYWORDS.filter((keyword) => description.includes(keyword) && bio.includes(keyword));
}

function idealPartnerDescriptionMatches(current: MatchCandidate, other: MatchCandidate): string[] {
  return Array.from(
    new Set([
      ...textPreferenceMatches(current.preferences.idealPartnerDescription, other.profile.bio ?? ""),
      ...textPreferenceMatches(other.preferences.idealPartnerDescription, current.profile.bio ?? "")
    ])
  );
}

function idealPartnerDescriptionScore(current: MatchCandidate, other: MatchCandidate): number {
  return Math.min(5, idealPartnerDescriptionMatches(current, other).length * 2);
}
export function generateMatchReasons(currentUser: MatchCandidate, candidate: MatchCandidate): string[] {
  const reasons: string[] = [];
  const commonInterests = intersect(currentUser.profile.interests, candidate.profile.interests).slice(0, 3);
  const commonScenes = intersect(currentUser.profile.campusScenePreferences, candidate.profile.campusScenePreferences).slice(0, 2);
  const commonActivities = intersect(currentUser.profile.activityPreferences, candidate.profile.activityPreferences).slice(0, 2);
  const commonTextPreferences = idealPartnerDescriptionMatches(currentUser, candidate);

  if (commonInterests.length) {
    reasons.push(`你们都喜欢${commonInterests.join("、")}。`);
  }

  if (commonTextPreferences.length) {
    reasons.push("你们在个人简介和理想 TA 的描述上有一些自然重合。");
  }

  if (commonActivities.length) {
    const first = commonActivities[0];
    if (first === "更喜欢先线上聊熟") {
      reasons.push("你们都更喜欢先线上聊熟，聊天节奏比较一致。");
    } else if (first === "有空再回，不催不压迫") {
      reasons.push("你们都接受有空再回、不催不压迫的聊天节奏。");
    } else if (first === "需要较长时间才能熟悉") {
      reasons.push("你们都需要较长时间慢慢熟悉，节奏更容易互相理解。");
    } else if (first === "聊得来可以较快见面") {
      reasons.push("你们都觉得聊得来可以较快见面，推进节奏比较一致。");
    } else if (first === "更喜欢面对面交流") {
      reasons.push("你们都更喜欢面对面交流，沟通方式比较接近。");
    } else {
      reasons.push(`你们都偏好${first}，聊天节奏比较接近。`);
    }
  }

  if (commonScenes.length) {
    const first = commonScenes[0];
    if (first.includes("莲心湖")) {
      reasons.push("你们都喜欢在莲心湖边走走，线下见面压力较小。");
    } else if (first.includes("图书馆") || first.includes("空教室") || first.includes("复习")) {
      reasons.push("你们都偏向学习、自习类的相处场景。");
    } else if (first.includes("食堂") || first.includes("探店") || first.includes("咖啡")) {
      reasons.push("你们都喜欢从轻松吃饭或咖啡开始了解。");
    } else {
      reasons.push(`你们都喜欢${first}。`);
    }
  }

  const cScore = collegeScore(currentUser.profile, candidate.profile);
  if (cScore >= 7) {
    reasons.push("你们的学院距离不远，线下见面更方便。");
  }

  if (currentUser.mbtiResult?.type && candidate.mbtiResult?.type) {
    reasons.push("你们的 MBTI 可以作为聊天破冰参考。");
  }

  if (!reasons.length) {
    reasons.push("你们的基础偏好比较接近，适合从一次轻松的校园公共区域见面开始了解。");
  }

  return reasons.slice(0, 6);
}

export function scoreCandidate(current: MatchCandidate, other: MatchCandidate): MatchScore {
  const excludedReason = isHardEligible(current, other);
  if (excludedReason) {
    return {
      candidate: other,
      score: 0,
      reasons: [],
      excludedReason
    };
  }

  const score =
    25 +
    similarityScore(current.profile.interests, other.profile.interests, 15) +
    mbtiScore(current.mbtiResult?.type, other.mbtiResult?.type) +
    10 +
    collegeScore(current.profile, other.profile) +
    similarityScore(current.profile.campusScenePreferences, other.profile.campusScenePreferences, 8) +
    similarityScore(current.profile.activityPreferences, other.profile.activityPreferences, 7) +
    idealPartnerDescriptionScore(current, other);

  return {
    candidate: other,
    score: Math.min(score, 100),
    reasons: generateMatchReasons(current, other)
  };
}

export function calculateMatchScore(currentUser: MatchCandidate, candidate: MatchCandidate): number {
  return scoreCandidate(currentUser, candidate).score;
}

export function findBestMatch(current: MatchCandidate, candidates: MatchCandidate[]): MatchScore | undefined {
  return candidates
    .map((candidate) => scoreCandidate(current, candidate))
    .filter((result) => !result.excludedReason)
    .sort((a, b) => b.score - a.score)[0];
}
