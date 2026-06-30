import { getCurrentRelationshipGoalHardBlockReason, hasCompleteCurrentRelationshipGoal } from "./relationship-goal";
import type { MatchScoreResult, MatchingGender, MatchingPreferences, MatchingProfile, MatchingUserInput, RankedCandidate } from "./types";

const MAX_SCORE = 100;

function clamp(value: number, min = 0, max = MAX_SCORE) {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

function list(value?: string[] | null) {
  return Array.isArray(value) ? value.filter((item) => typeof item === "string" && item.trim().length > 0) : [];
}

function text(value?: string | null) {
  return typeof value === "string" ? value.trim() : "";
}

function uniqueOverlap(a?: string[] | null, b?: string[] | null) {
  const left = new Set(list(a));
  const right = new Set(list(b));
  return [...left].filter((item) => right.has(item));
}

function overlapRatio(a?: string[] | null, b?: string[] | null) {
  const left = new Set(list(a));
  const right = new Set(list(b));
  if (left.size === 0 || right.size === 0) return 0;
  const overlap = [...left].filter((item) => right.has(item)).length;
  return overlap / Math.max(left.size, right.size);
}

function hasValue(value: unknown) {
  return value !== undefined && value !== null && value !== "";
}

function acceptsAny(value?: string | null) {
  const normalized = text(value);
  return !normalized || normalized === "不限" || normalized.toLowerCase() === "any";
}

function normalizeGender(value?: string | null): MatchingGender | null {
  const normalized = text(value).toLowerCase();
  if (normalized === "男" || normalized === "male" || normalized === "m") return "male";
  if (normalized === "女" || normalized === "female" || normalized === "f") return "female";
  return null;
}

function isOppositeGenderPair(current: MatchingUserInput, candidate: MatchingUserInput) {
  const currentGender = normalizeGender(current.profile.gender);
  const candidateGender = normalizeGender(candidate.profile.gender);
  return Boolean(currentGender && candidateGender && currentGender !== candidateGender);
}
function genderAllowed(preferences: MatchingPreferences | null | undefined, candidateGender?: string | null) {
  const preferredGender = preferences?.preferredGender;
  if (acceptsAny(preferredGender)) return true;
  return text(preferredGender) === text(candidateGender);
}

function isProfileReady(user: MatchingUserInput) {
  if (user.profileCompleted === false) return false;
  const completed = user.profileCompleted === true || Boolean(user.profile.profileCompletedAt);
  return completed && hasCompleteCurrentRelationshipGoal(user);
}

function isPaused(user: MatchingUserInput) {
  return user.paused === true || user.status === "paused";
}

function hasBlockBetween(a: MatchingUserInput, b: MatchingUserInput) {
  return list(a.blockedUserIds).includes(b.id) || list(a.blockedByUserIds).includes(b.id) || list(b.blockedUserIds).includes(a.id) || list(b.blockedByUserIds).includes(a.id);
}

function wasRecentlyMatched(a: MatchingUserInput, b: MatchingUserInput) {
  return list(a.previousMatchUserIds).includes(b.id) || list(b.previousMatchUserIds).includes(a.id);
}

function heightInRange(preferences: MatchingPreferences | null | undefined, profile: MatchingProfile) {
  const height = profile.heightCm;
  if (typeof height !== "number") return false;
  const min = preferences?.minHeightCm;
  const max = preferences?.maxHeightCm;
  if (typeof min === "number" && height < min) return false;
  if (typeof max === "number" && height > max) return false;
  return true;
}

function collegePreferenceScore(current: MatchingUserInput, candidate: MatchingUserInput) {
  const preferredColleges = list(current.preferences?.preferredColleges);
  const sameCollege = text(current.profile.college) && text(current.profile.college) === text(candidate.profile.college);

  if (current.preferences?.acceptDifferentCollege === false && !sameCollege) {
    return 0;
  }

  if (preferredColleges.length > 0) {
    return preferredColleges.includes(text(candidate.profile.college)) ? 1 : 0.35;
  }

  return sameCollege ? 1 : 0.65;
}

function gradePreferenceScore(current: MatchingUserInput, candidate: MatchingUserInput) {
  const preferredGrades = list(current.preferences?.preferredGrades);
  const sameGrade = text(current.profile.grade) && text(current.profile.grade) === text(candidate.profile.grade);

  if (current.preferences?.acceptSameGrade === false && sameGrade) {
    return 0;
  }

  if (preferredGrades.length > 0) {
    return preferredGrades.includes(text(candidate.profile.grade)) ? 1 : 0.35;
  }

  return sameGrade ? 0.75 : 0.65;
}

function scorePreferenceMatch(current: MatchingUserInput, candidate: MatchingUserInput) {
  let score = 0;

  score += genderAllowed(current.preferences, candidate.profile.gender) ? 8 : 0;
  score += genderAllowed(candidate.preferences, current.profile.gender) ? 5 : 0;
  score += collegePreferenceScore(current, candidate) * 5;
  score += gradePreferenceScore(current, candidate) * 4;
  score += heightInRange(current.preferences, candidate.profile) ? 4 : !hasValue(current.preferences?.minHeightCm) && !hasValue(current.preferences?.maxHeightCm) ? 3 : 0;
  score += current.preferences?.preferHasPhoto ? (candidate.profile.photoVisible ? 2 : 0) : 2;
  score += current.preferences?.acceptDifferentCollege === false && text(current.profile.college) === text(candidate.profile.college) ? 2 : 1;

  return clamp(score, 0, 30);
}

function scoreLifestyleOverlap(current: MatchingUserInput, candidate: MatchingUserInput) {
  const interestScore = overlapRatio(current.profile.interests, candidate.profile.interests) * 10;
  const sceneScore = overlapRatio(current.profile.campusScenePreferences, candidate.profile.campusScenePreferences) * 8;
  const activityScore = overlapRatio(current.profile.activityPreferences, candidate.profile.activityPreferences) * 7;
  return clamp(interestScore + sceneScore + activityScore, 0, 25);
}

function scoreMbti(current: MatchingUserInput, candidate: MatchingUserInput) {
  const a = text(current.mbtiResult?.type).toUpperCase();
  const b = text(candidate.mbtiResult?.type).toUpperCase();

  if (!/^[EI][SN][TF][JP]$/.test(a) || !/^[EI][SN][TF][JP]$/.test(b)) {
    return 8;
  }

  let score = 0;
  for (let index = 0; index < 4; index += 1) {
    score += a[index] === b[index] ? 5 : 3;
  }

  return clamp(score, 0, 20);
}

function scoreRelationshipAndPace(current: MatchingUserInput, candidate: MatchingUserInput) {
  let score = 0;

  score += overlapRatio(current.preferences?.chatPace, candidate.profile.activityPreferences) * 5;
  score += overlapRatio(current.preferences?.meetingPreference, candidate.profile.campusScenePreferences) * 4;

  return clamp(score, 0, 15);
}

function scoreProfileStability(candidate: MatchingUserInput) {
  let score = 0;
  if (candidate.profile.profileCompletedAt || candidate.profileCompleted) score += 3;
  if (text(candidate.profile.selfDescription).length >= 20) score += 3;
  if (text(candidate.preferences?.idealPartnerDescription ?? candidate.profile.idealPartnerDescription).length >= 20) score += 2;
  if (list(candidate.profile.interests).length >= 3) score += 2;
  return clamp(score, 0, 10);
}

function buildHardBlocks(current: MatchingUserInput, candidate: MatchingUserInput) {
  const hardBlockReasons: string[] = [];

  const relationshipGoalHardBlockReason = getCurrentRelationshipGoalHardBlockReason(current, candidate);
  if (relationshipGoalHardBlockReason) {
    hardBlockReasons.push(relationshipGoalHardBlockReason);
  }

  if (!isOppositeGenderPair(current, candidate)) {
    hardBlockReasons.push("当前匹配规则仅支持异性匹配。");
  }
  if (!current.id || !candidate.id || current.id === candidate.id) {
    hardBlockReasons.push("不能匹配自己。");
  }

  if (!isProfileReady(current)) {
    hardBlockReasons.push("当前用户资料尚未完成。");
  }

  if (!isProfileReady(candidate)) {
    hardBlockReasons.push("候选用户资料尚未完成。");
  }

  if (isPaused(current) || isPaused(candidate)) {
    hardBlockReasons.push("有一方当前已暂停匹配。");
  }

  if (hasBlockBetween(current, candidate)) {
    hardBlockReasons.push("双方存在拉黑关系。");
  }

  if (wasRecentlyMatched(current, candidate)) {
    hardBlockReasons.push("近期已经匹配过，暂不重复匹配。");
  }

  // 明确的性别偏好在早期匹配中按硬性过滤处理，避免把明显不符合期待的候选推给用户。
  if (!genderAllowed(current.preferences, candidate.profile.gender) || !genderAllowed(candidate.preferences, current.profile.gender)) {
    hardBlockReasons.push("性别偏好不匹配。");
  }

  if (current.preferences?.acceptDifferentCollege === false && text(current.profile.college) !== text(candidate.profile.college)) {
    hardBlockReasons.push("当前偏好暂不接受不同学院。");
  }

  if (candidate.preferences?.acceptDifferentCollege === false && text(current.profile.college) !== text(candidate.profile.college)) {
    hardBlockReasons.push("候选偏好暂不接受不同学院。");
  }

  return hardBlockReasons;
}

function buildReasons(current: MatchingUserInput, candidate: MatchingUserInput) {
  const reasons: string[] = [];
  const sharedInterests = uniqueOverlap(current.profile.interests, candidate.profile.interests).slice(0, 3);
  const sharedScenes = uniqueOverlap(current.profile.campusScenePreferences, candidate.profile.campusScenePreferences).slice(0, 2);
  const sharedActivities = uniqueOverlap(current.profile.activityPreferences, candidate.profile.activityPreferences).slice(0, 2);

  if (sharedInterests.length > 0) {
    reasons.push(`你们都有一些共同兴趣，比如 ${sharedInterests.join("、")}。`);
  }

  if (sharedScenes.length > 0) {
    reasons.push(`你们喜欢的相处场景有重合，比如 ${sharedScenes.join("、")}。`);
  }

  if (sharedActivities.length > 0) {
    reasons.push(`你们在聊天节奏或相处方式上有接近的地方。`);
  }

  if (current.mbtiResult?.type && candidate.mbtiResult?.type) {
    reasons.push("你们的 MBTI 可以作为轻量破冰参考，不代表固定结论。");
  }

  if (text(current.profile.college) && text(current.profile.college) === text(candidate.profile.college)) {
    reasons.push("你们来自同一学院，校园日常更容易产生交集。");
  }

  if (text(candidate.profile.selfDescription).length >= 20) {
    reasons.push("对方资料相对完整，能帮助你更自然地了解 TA。");
  }

  return reasons.slice(0, 5);
}

export function isCandidateEligible(currentUser: MatchingUserInput, candidate: MatchingUserInput) {
  return buildHardBlocks(currentUser, candidate).length === 0;
}

export function scoreCandidatePair(currentUser: MatchingUserInput, candidate: MatchingUserInput): MatchScoreResult {
  const hardBlockReasons = buildHardBlocks(currentUser, candidate);

  if (hardBlockReasons.length > 0) {
    return {
      eligible: false,
      score: 0,
      reasons: [],
      hardBlockReasons
    };
  }

  const score = clamp(
    scorePreferenceMatch(currentUser, candidate) +
      scoreLifestyleOverlap(currentUser, candidate) +
      scoreMbti(currentUser, candidate) +
      scoreRelationshipAndPace(currentUser, candidate) +
      scoreProfileStability(candidate)
  );

  return {
    eligible: true,
    score,
    reasons: buildReasons(currentUser, candidate),
    hardBlockReasons: []
  };
}

export function rankCandidates(currentUser: MatchingUserInput, candidates: MatchingUserInput[]): RankedCandidate[] {
  return candidates
    .map((candidate) => ({ candidate, result: scoreCandidatePair(currentUser, candidate) }))
    .sort((left, right) => {
      if (left.result.eligible !== right.result.eligible) return left.result.eligible ? -1 : 1;
      return right.result.score - left.result.score;
    });
}
