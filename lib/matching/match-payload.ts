import type { MatchDraft, MatchingGender } from "./types";
import { normalizeCurrentRelationshipGoal } from "./relationship-goal";

export interface MatchInsertPayload {
  week_key: string;
  user_a_id: string;
  user_b_id: string;
  status: "active" | "continuing" | "ended" | "blocked" | "reported";
  score: number;
  reasons: string[];
}

export interface BuildMatchInsertPayloadOptions {
  weekKey: string;
  status?: MatchInsertPayload["status"];
  oppositeGenderHardFilterVerified?: boolean;
  currentRelationshipGoalHardFilterVerified?: boolean;
  relationshipGoalByUserId?: Record<string, string | undefined>;
}

export interface MatchPayloadValidationResult {
  ok: boolean;
  issueTypes: string[];
}

const DEFAULT_STATUS: MatchInsertPayload["status"] = "active";
const ALLOWED_STATUSES = new Set<MatchInsertPayload["status"]>(["active", "continuing", "ended", "blocked", "reported"]);
const SENSITIVE_REASON_PATTERN = /@|email|token|session|refresh_token|opening_line|access_token/i;

function pairKey(left: string, right: string) {
  const normalizedLeft = normalizeText(left);
  const normalizedRight = normalizeText(right);
  if (!normalizedLeft || !normalizedRight || normalizedLeft === normalizedRight) return null;
  return [normalizedLeft, normalizedRight].sort().join("::");
}

function normalizeText(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function clampScore(value: unknown) {
  const score = typeof value === "number" && Number.isFinite(value) ? value : 0;
  return Math.min(100, Math.max(0, score));
}

export function payloadHasPreviousPair(payload: MatchInsertPayload, previousPairKeys: readonly string[] | ReadonlySet<string>) {
  const key = pairKey(payload.user_a_id, payload.user_b_id);
  if (!key) return false;
  if (Array.isArray(previousPairKeys)) return previousPairKeys.includes(key);
  return (previousPairKeys as ReadonlySet<string>).has(key);
}

export function payloadHasWeeklyUserConflict(payload: MatchInsertPayload, weeklyMatchedUserIds: readonly string[] | ReadonlySet<string>) {
  const userAId = normalizeText(payload.user_a_id);
  const userBId = normalizeText(payload.user_b_id);
  if (!userAId || !userBId) return true;
  if ("has" in weeklyMatchedUserIds) return weeklyMatchedUserIds.has(userAId) || weeklyMatchedUserIds.has(userBId);
  return weeklyMatchedUserIds.includes(userAId) || weeklyMatchedUserIds.includes(userBId);
}

export function payloadHasConfirmedOppositeGender(payload: MatchInsertPayload, genderByUserId: Record<string, MatchingGender | undefined>) {
  const userAGender = genderByUserId[normalizeText(payload.user_a_id)];
  const userBGender = genderByUserId[normalizeText(payload.user_b_id)];
  return Boolean(userAGender && userBGender && userAGender !== userBGender);
}

export function payloadHasSameCurrentRelationshipGoal(payload: MatchInsertPayload, relationshipGoalByUserId: Record<string, string | undefined>) {
  const userAGoal = normalizeCurrentRelationshipGoal(relationshipGoalByUserId[normalizeText(payload.user_a_id)]);
  const userBGoal = normalizeCurrentRelationshipGoal(relationshipGoalByUserId[normalizeText(payload.user_b_id)]);
  return Boolean(userAGoal && userBGoal && userAGoal === userBGoal);
}

function sanitizeReasons(value: unknown) {
  if (!Array.isArray(value)) return [];

  return value
    .filter((item): item is string => typeof item === "string")
    .map((item) => item.trim())
    .filter((item) => item.length > 0)
    .filter((item) => !SENSITIVE_REASON_PATTERN.test(item))
    .slice(0, 5);
}

function draftIsExplicitlyIneligible(draft: MatchDraft) {
  const candidate = draft as MatchDraft & { eligible?: boolean; hardBlockReasons?: unknown };
  return candidate.eligible === false || (Array.isArray(candidate.hardBlockReasons) && candidate.hardBlockReasons.length > 0);
}

export function buildMatchInsertPayload(draft: MatchDraft, options: BuildMatchInsertPayloadOptions): MatchInsertPayload | null {
  const weekKey = normalizeText(options.weekKey);
  const userAId = normalizeText(draft.userAId);
  const userBId = normalizeText(draft.userBId);

  if (!weekKey) return null;
  if (!userAId || !userBId || userAId === userBId) return null;
  if (!options.oppositeGenderHardFilterVerified) return null;
  if (!options.currentRelationshipGoalHardFilterVerified) return null;
  if (draftIsExplicitlyIneligible(draft)) return null;

  const status = options.status ?? DEFAULT_STATUS;
  if (!ALLOWED_STATUSES.has(status)) return null;

  const payload = {
    week_key: weekKey,
    user_a_id: userAId,
    user_b_id: userBId,
    status,
    score: clampScore(draft.score),
    reasons: sanitizeReasons(draft.reasons)
  };

  if (!payloadHasSameCurrentRelationshipGoal(payload, options.relationshipGoalByUserId ?? {})) return null;

  return payload;
}

export function buildMatchInsertPayloads(drafts: MatchDraft[], options: BuildMatchInsertPayloadOptions): MatchInsertPayload[] {
  return drafts
    .map((draft) => buildMatchInsertPayload(draft, options))
    .filter((payload): payload is MatchInsertPayload => payload !== null);
}

export function validateMatchInsertPayload(payload: MatchInsertPayload): MatchPayloadValidationResult {
  const issueTypes: string[] = [];

  if (!normalizeText(payload.week_key)) issueTypes.push("MISSING_WEEK_KEY");
  if (!normalizeText(payload.user_a_id) || !normalizeText(payload.user_b_id)) issueTypes.push("MISSING_USER_ID");
  if (normalizeText(payload.user_a_id) && normalizeText(payload.user_a_id) === normalizeText(payload.user_b_id)) {
    issueTypes.push("SELF_MATCH_PAIR");
  }
  if (!ALLOWED_STATUSES.has(payload.status)) issueTypes.push("INVALID_STATUS");
  if (payload.score < 0 || payload.score > 100 || !Number.isFinite(payload.score)) issueTypes.push("SCORE_OUT_OF_RANGE");
  if (!Array.isArray(payload.reasons)) issueTypes.push("INVALID_REASONS");
  if (payload.reasons.some((reason) => SENSITIVE_REASON_PATTERN.test(reason))) issueTypes.push("SENSITIVE_REASON");

  return { ok: issueTypes.length === 0, issueTypes };
}
