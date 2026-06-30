import type { MatchInsertPayload } from "./match-payload";
import { validateMatchInsertPayload } from "./match-payload";

export interface MatchPrewriteReview {
  ok: boolean;
  totalPayloads: number;
  acceptedCount: number;
  rejectedCount: number;
  issueCounts: Record<string, number>;
}

const FORBIDDEN_KEYS = new Set(["email", "opening_line", "access_token", "refresh_token", "session"]);
const SENSITIVE_TEXT_PATTERN = /@|email|token|session|refresh_token|opening_line|access_token/i;

function addIssue(map: Map<string, number>, issue: string) {
  map.set(issue, (map.get(issue) ?? 0) + 1);
}

function pairKey(payload: MatchInsertPayload) {
  const left = payload.user_a_id?.trim();
  const right = payload.user_b_id?.trim();
  if (!left || !right || left === right) return null;
  return [left, right].sort().join("::");
}

function scanForbiddenKeys(value: unknown, issues: Map<string, number>) {
  if (!value || typeof value !== "object") return;

  for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
    if (FORBIDDEN_KEYS.has(key)) addIssue(issues, `FORBIDDEN_KEY_${key.toUpperCase()}`);
    if (nested && typeof nested === "object") scanForbiddenKeys(nested, issues);
  }
}

function scanSensitiveValues(payload: MatchInsertPayload, issues: Map<string, number>) {
  if (payload.reasons.some((reason) => SENSITIVE_TEXT_PATTERN.test(reason))) {
    addIssue(issues, "SENSITIVE_REASON");
  }
}

export function reviewMatchPayloadsBeforeWrite(payloads: MatchInsertPayload[]): MatchPrewriteReview {
  const issues = new Map<string, number>();
  const seenPairs = new Set<string>();
  let acceptedCount = 0;

  for (const payload of payloads) {
    const beforeCount = [...issues.values()].reduce((sum, count) => sum + count, 0);
    const validation = validateMatchInsertPayload(payload);
    for (const issue of validation.issueTypes) addIssue(issues, issue);

    const key = pairKey(payload);
    if (!key) addIssue(issues, "INVALID_PAIR");
    else if (seenPairs.has(key)) addIssue(issues, "DUPLICATE_PAIR");
    else seenPairs.add(key);

    scanForbiddenKeys(payload, issues);
    scanSensitiveValues(payload, issues);

    const afterCount = [...issues.values()].reduce((sum, count) => sum + count, 0);
    if (validation.ok && key && afterCount === beforeCount) acceptedCount += 1;
  }

  const issueCounts = Object.fromEntries([...issues.entries()].sort(([left], [right]) => left.localeCompare(right)));
  const rejectedCount = payloads.length - acceptedCount;

  return {
    ok: rejectedCount === 0,
    totalPayloads: payloads.length,
    acceptedCount,
    rejectedCount,
    issueCounts
  };
}

export function summarizePrewriteReview(review: MatchPrewriteReview) {
  return {
    ok: review.ok,
    totalPayloads: review.totalPayloads,
    acceptedCount: review.acceptedCount,
    rejectedCount: review.rejectedCount,
    issueTypes: Object.keys(review.issueCounts)
  };
}
