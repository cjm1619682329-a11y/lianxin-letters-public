// Server-only pure decision helper: it consumes sanitized cron summary fields
// and never performs writes or reads runtime write flags.
export type AutoWriteBlockedReason =
  | "NO_PAYLOAD"
  | "TOO_MANY_PAYLOADS"
  | "REVIEW_NOT_PASSED"
  | "OPPOSITE_GENDER_FILTER_FAILED"
  | "RELATIONSHIP_GOAL_FILTER_FAILED"
  | "ACTIVE_MATCH_CONFLICT"
  | "WEEKLY_USER_CONFLICT"
  | "PREVIOUS_PAIR_CONFLICT"
  | "RELATIONSHIP_GOAL_ISSUE"
  | "UNKNOWN_UNSAFE_STATE";

export type AutoWriteNextAction =
  | "wait_for_more_users"
  | "manual_review_required"
  | "eligible_for_manual_commit"
  | "auto_write_ready_but_disabled_in_code";

export interface AutoWriteEligibilityInput {
  payloadCount: number;
  reviewPassed: boolean;
  oppositeGenderHardFilter: boolean;
  currentRelationshipGoalHardFilter: boolean;
  activeMatchConflictUserCount: number;
  weeklyUserConflictCount?: number | null;
  previousPairConflictCount: number;
  relationshipGoalIssueCount?: number | null;
}

export interface AutoWriteChecks {
  hasPayload: boolean;
  singlePayloadOnly: boolean;
  reviewPassed: boolean;
  oppositeGenderHardFilter: boolean;
  currentRelationshipGoalHardFilter: boolean;
  noActiveMatchConflict: boolean;
  noWeeklyUserConflict: boolean;
  noPreviousPairConflict: boolean;
  noRelationshipGoalIssue: boolean;
}

export interface AutoWriteEligibilityResult {
  autoWriteEligible: boolean;
  autoWriteBlockedReason: AutoWriteBlockedReason | null;
  autoWriteChecks: AutoWriteChecks;
  nextAction: AutoWriteNextAction;
}

function nonNegativeInteger(value: number) {
  return Number.isInteger(value) && value >= 0;
}

function blocked(reason: AutoWriteBlockedReason, checks: AutoWriteChecks): AutoWriteEligibilityResult {
  return {
    autoWriteEligible: false,
    autoWriteBlockedReason: reason,
    autoWriteChecks: checks,
    nextAction: reason === "NO_PAYLOAD" ? "wait_for_more_users" : "manual_review_required"
  };
}

export function evaluateAutoWriteEligibility(input: AutoWriteEligibilityInput): AutoWriteEligibilityResult {
  const relationshipGoalIssueCount = input.relationshipGoalIssueCount ?? 0;
  const weeklyUserConflictCount = input.weeklyUserConflictCount ?? 0;
  const checks: AutoWriteChecks = {
    hasPayload: input.payloadCount > 0,
    singlePayloadOnly: input.payloadCount <= 1,
    reviewPassed: input.reviewPassed === true,
    oppositeGenderHardFilter: input.oppositeGenderHardFilter === true,
    currentRelationshipGoalHardFilter: input.currentRelationshipGoalHardFilter === true,
    noActiveMatchConflict: input.activeMatchConflictUserCount === 0,
    noWeeklyUserConflict: weeklyUserConflictCount === 0,
    noPreviousPairConflict: input.previousPairConflictCount === 0,
    noRelationshipGoalIssue: relationshipGoalIssueCount === 0
  };

  if (!nonNegativeInteger(input.payloadCount) || !nonNegativeInteger(input.activeMatchConflictUserCount)) {
    return blocked("UNKNOWN_UNSAFE_STATE", checks);
  }

  if (
    !nonNegativeInteger(input.previousPairConflictCount) ||
    !nonNegativeInteger(relationshipGoalIssueCount) ||
    !nonNegativeInteger(weeklyUserConflictCount)
  ) {
    return blocked("UNKNOWN_UNSAFE_STATE", checks);
  }

  if (!checks.hasPayload) return blocked("NO_PAYLOAD", checks);
  if (!checks.singlePayloadOnly) return blocked("TOO_MANY_PAYLOADS", checks);
  if (!checks.reviewPassed) return blocked("REVIEW_NOT_PASSED", checks);
  if (!checks.oppositeGenderHardFilter) return blocked("OPPOSITE_GENDER_FILTER_FAILED", checks);
  if (!checks.currentRelationshipGoalHardFilter) return blocked("RELATIONSHIP_GOAL_FILTER_FAILED", checks);
  if (!checks.noActiveMatchConflict) return blocked("ACTIVE_MATCH_CONFLICT", checks);
  if (!checks.noWeeklyUserConflict) return blocked("WEEKLY_USER_CONFLICT", checks);
  if (!checks.noPreviousPairConflict) return blocked("PREVIOUS_PAIR_CONFLICT", checks);
  if (!checks.noRelationshipGoalIssue) return blocked("RELATIONSHIP_GOAL_ISSUE", checks);

  return {
    autoWriteEligible: true,
    autoWriteBlockedReason: null,
    autoWriteChecks: checks,
    nextAction: "eligible_for_manual_commit"
  };
}
