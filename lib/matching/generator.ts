import { hasConfirmedOppositeGender, OPPOSITE_GENDER_HARD_FILTER_REASON } from "./gender";
import {
  CURRENT_RELATIONSHIP_GOAL_HARD_FILTER_REASON,
  CURRENT_RELATIONSHIP_GOAL_INCOMPLETE_REASON,
  getCurrentRelationshipGoalHardBlockReason,
  hasSameCurrentRelationshipGoal
} from "./relationship-goal";
import { scoreCandidatePair } from "./scoring";
import type { MatchDraft, MatchGenerationOptions, MatchGenerationResult, MatchingUserInput, SkippedMatchDraft } from "./types";

function pairKey(userAId: string, userBId: string) {
  return [userAId, userBId].sort().join("::");
}

function countFor(map: Map<string, number>, userId: string) {
  return map.get(userId) ?? 0;
}

function canAcceptMoreMatches(map: Map<string, number>, userId: string, maxMatchesPerUser: number) {
  return countFor(map, userId) < maxMatchesPerUser;
}

function incrementMatchCount(map: Map<string, number>, userId: string) {
  map.set(userId, countFor(map, userId) + 1);
}

function skippedByGender(user: MatchingUserInput, candidate: MatchingUserInput): SkippedMatchDraft | null {
  if (hasConfirmedOppositeGender(user, candidate)) return null;
  return {
    userAId: user.id,
    userBId: candidate.id,
    blockedReasons: [OPPOSITE_GENDER_HARD_FILTER_REASON]
  };
}

function list(value?: string[] | null) {
  return Array.isArray(value) ? value.filter((item) => typeof item === "string" && item.trim().length > 0) : [];
}

function hasPairRuleExclusion(user: MatchingUserInput, candidate: MatchingUserInput) {
  return list(user.excludedPairUserIds).includes(candidate.id) || list(candidate.excludedPairUserIds).includes(user.id);
}

function skippedByPairRule(user: MatchingUserInput, candidate: MatchingUserInput): SkippedMatchDraft | null {
  if (!hasPairRuleExclusion(user, candidate)) return null;
  return {
    userAId: user.id,
    userBId: candidate.id,
    blockedReasons: ["REPORT_PAIR_EXCLUDED"]
  };
}

function skippedByCurrentRelationshipGoal(user: MatchingUserInput, candidate: MatchingUserInput): SkippedMatchDraft | null {
  const reason = getCurrentRelationshipGoalHardBlockReason(user, candidate);
  if (!reason) return null;
  return {
    userAId: user.id,
    userBId: candidate.id,
    blockedReasons: [reason]
  };
}

function skippedReasonCount(skipped: SkippedMatchDraft[], reason: string) {
  return skipped.filter((item) => item.blockedReasons.includes(reason)).length;
}

export function generateMatchesForUser(currentUser: MatchingUserInput, candidates: MatchingUserInput[], options: MatchGenerationOptions = {}): MatchDraft[] {
  const maxMatchesPerUser = Math.max(1, options.maxMatchesPerUser ?? 1);
  const minScore = options.minScore ?? 0;

  return candidates
    .filter((candidate) => candidate.id !== currentUser.id)
    .filter((candidate) => !hasPairRuleExclusion(currentUser, candidate))
    .filter((candidate) => hasConfirmedOppositeGender(currentUser, candidate))
    .filter((candidate) => hasSameCurrentRelationshipGoal(currentUser, candidate))
    .map((candidate) => ({ candidate, result: scoreCandidatePair(currentUser, candidate) }))
    .filter(({ result }) => result.eligible && result.score >= minScore)
    .sort((left, right) => right.result.score - left.result.score)
    .slice(0, maxMatchesPerUser)
    .map(({ candidate, result }) => ({
      userAId: currentUser.id,
      userBId: candidate.id,
      score: result.score,
      reasons: result.reasons,
      weekKey: options.weekKey,
      generatedAt: options.generatedAt
    }));
}

export function generateMatchDrafts(users: MatchingUserInput[], options: MatchGenerationOptions = {}): MatchGenerationResult {
  const maxMatchesPerUser = Math.max(1, options.maxMatchesPerUser ?? 1);
  const minScore = options.minScore ?? 0;
  const generatedAt = options.generatedAt ?? new Date().toISOString();
  const seenPairs = new Set<string>();
  const matchedCounts = new Map<string, number>();
  const skipped: SkippedMatchDraft[] = [];

  const candidatePairs = users.flatMap((user, index) => users.slice(index + 1).map((candidate) => ({ user, candidate })));
  const pairRuleSkipped = candidatePairs.map(({ user, candidate }) => skippedByPairRule(user, candidate)).filter((item): item is SkippedMatchDraft => item !== null);
  const pairsAfterPairRules = candidatePairs.filter(({ user, candidate }) => !hasPairRuleExclusion(user, candidate));
  const genderSkipped = pairsAfterPairRules.map(({ user, candidate }) => skippedByGender(user, candidate)).filter((item): item is SkippedMatchDraft => item !== null);
  const pairsAfterGenderRules = pairsAfterPairRules.filter(({ user, candidate }) => hasConfirmedOppositeGender(user, candidate));
  const relationshipGoalSkipped = pairsAfterGenderRules
    .map(({ user, candidate }) => skippedByCurrentRelationshipGoal(user, candidate))
    .filter((item): item is SkippedMatchDraft => item !== null);
  const scoreablePairs = pairsAfterGenderRules.filter(({ user, candidate }) => hasSameCurrentRelationshipGoal(user, candidate));
  const excludedByRelationshipGoalCount = skippedReasonCount(relationshipGoalSkipped, CURRENT_RELATIONSHIP_GOAL_HARD_FILTER_REASON);
  const excludedByIncompleteRelationshipGoalCount = skippedReasonCount(relationshipGoalSkipped, CURRENT_RELATIONSHIP_GOAL_INCOMPLETE_REASON);

  const scoredPairs = scoreablePairs.map(({ user, candidate }) => {
    const result = scoreCandidatePair(user, candidate);
    return { user, candidate, result };
  });

  skipped.push(...pairRuleSkipped, ...genderSkipped, ...relationshipGoalSkipped);

  for (const { user, candidate, result } of scoredPairs) {
    if (!result.eligible) {
      skipped.push({
        userAId: user.id,
        userBId: candidate.id,
        blockedReasons: result.hardBlockReasons
      });
    }
  }

  const drafts = scoredPairs
    .filter(({ result }) => result.eligible && result.score >= minScore)
    .sort((left, right) => right.result.score - left.result.score)
    .reduce<MatchDraft[]>((accumulator, { user, candidate, result }) => {
      const key = pairKey(user.id, candidate.id);

      if (seenPairs.has(key)) return accumulator;
      if (!canAcceptMoreMatches(matchedCounts, user.id, maxMatchesPerUser)) return accumulator;
      if (!canAcceptMoreMatches(matchedCounts, candidate.id, maxMatchesPerUser)) return accumulator;

      seenPairs.add(key);
      incrementMatchCount(matchedCounts, user.id);
      incrementMatchCount(matchedCounts, candidate.id);

      accumulator.push({
        userAId: user.id,
        userBId: candidate.id,
        score: result.score,
        reasons: result.reasons,
        weekKey: options.weekKey,
        generatedAt
      });

      return accumulator;
    }, []);

  return {
    drafts,
    skipped,
    prefilterSummary: {
      oppositeGenderOnly: true,
      currentRelationshipGoalHardFilter: true,
      totalPairCount: candidatePairs.length,
      scoredPairCount: scoreablePairs.length,
      excludedByGenderCount: genderSkipped.length,
      excludedByPairRuleCount: pairRuleSkipped.length,
      excludedByRelationshipGoalCount,
      excludedByIncompleteRelationshipGoalCount
    }
  };
}
