import type { MatchingUserInput } from "./types";

export const CURRENT_RELATIONSHIP_GOAL_FIELD = "profile.relationshipGoal";
export const CURRENT_RELATIONSHIP_GOAL_DB_FIELD = "profiles.relationship_goal";

export const CURRENT_RELATIONSHIP_GOALS = [
  "\u660e\u786e\u60f3\u627e\u604b\u7231\u5bf9\u8c61",
  "\u987a\u5176\u81ea\u7136\uff0c\u5408\u9002\u518d\u53d1\u5c55",
  "\u53ea\u60f3\u8ba4\u8bc6\u670b\u53cb\uff0c\u6682\u4e0d\u8003\u8651\u604b\u7231"
] as const;

export type CurrentRelationshipGoal = (typeof CURRENT_RELATIONSHIP_GOALS)[number];

export const CURRENT_RELATIONSHIP_GOAL_HARD_FILTER_REASON = "\u5f53\u524d\u4ea4\u53cb\u671f\u5f85\u4e0d\u540c\u3002";
export const CURRENT_RELATIONSHIP_GOAL_INCOMPLETE_REASON =
  "\u5f53\u524d\u4ea4\u53cb\u671f\u5f85\u7f3a\u5931\uff0c\u8d44\u6599\u5c1a\u672a\u5b8c\u6210\u3002";

function text(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

export function normalizeCurrentRelationshipGoal(value: unknown): CurrentRelationshipGoal | null {
  const normalized = text(value);
  return CURRENT_RELATIONSHIP_GOALS.find((goal) => goal === normalized) ?? null;
}

export function hasCompleteCurrentRelationshipGoalValue(value: unknown) {
  return normalizeCurrentRelationshipGoal(value) !== null;
}

export function currentRelationshipGoalForUser(user: MatchingUserInput) {
  return normalizeCurrentRelationshipGoal(user.profile.relationshipGoal);
}

export function hasCompleteCurrentRelationshipGoal(user: MatchingUserInput) {
  return currentRelationshipGoalForUser(user) !== null;
}

export function getCurrentRelationshipGoalHardBlockReasonForValues(leftValue: unknown, rightValue: unknown) {
  const leftGoal = normalizeCurrentRelationshipGoal(leftValue);
  const rightGoal = normalizeCurrentRelationshipGoal(rightValue);

  if (!leftGoal || !rightGoal) return CURRENT_RELATIONSHIP_GOAL_INCOMPLETE_REASON;
  if (leftGoal !== rightGoal) return CURRENT_RELATIONSHIP_GOAL_HARD_FILTER_REASON;
  return null;
}

export function getCurrentRelationshipGoalHardBlockReason(left: MatchingUserInput, right: MatchingUserInput) {
  return getCurrentRelationshipGoalHardBlockReasonForValues(left.profile.relationshipGoal, right.profile.relationshipGoal);
}

export function hasSameCurrentRelationshipGoal(left: MatchingUserInput, right: MatchingUserInput) {
  return getCurrentRelationshipGoalHardBlockReason(left, right) === null;
}
