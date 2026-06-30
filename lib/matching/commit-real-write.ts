// Server-only helper for the future Phase M single synthetic match write.
// Do not import this file from pages or client components. The caller must pass
// a single payload that already passed preview and prewrite review.

import { isUserIdConfiguredExcluded } from "./excluded-users";
import type { MatchInsertPayload } from "./match-payload";
import { payloadHasConfirmedOppositeGender, payloadHasSameCurrentRelationshipGoal, validateMatchInsertPayload } from "./match-payload";
import type { MatchingGender } from "./types";
import { createPrivilegedSupabaseServerClient } from "@/lib/supabase/privileged-server";

export const SINGLE_SYNTHETIC_MATCH_CONFIRMATION = "CONFIRM_SINGLE_SYNTHETIC_MATCH_WRITE";

type CommitFailure = {
  ok: false;
  code: string;
  message: string;
  dbCode?: string;
  dbHint?: string;
};

type CommitSuccess = {
  ok: true;
  insertedCount: 1;
  verificationCount: number;
};

export type CommitSingleSyntheticMatchResult = CommitSuccess | CommitFailure;

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const FORBIDDEN_KEY_PATTERN = /^(email|opening_line|access_token|refresh_token|session|jwt)$/i;
const FORBIDDEN_VALUE_PATTERN = /@|email|opening_line|access_token|refresh_token|session|jwt/i;

const INSERT_ERROR_HINTS: Record<string, string> = {
  "42501": "DB_PERMISSION_OR_RLS",
  "42703": "DB_COLUMN_OR_SCHEMA_MISMATCH",
  "42P01": "DB_COLUMN_OR_SCHEMA_MISMATCH",
  "22P02": "DB_COLUMN_OR_SCHEMA_MISMATCH",
  "23514": "DB_CHECK_CONSTRAINT",
  "23502": "DB_NOT_NULL_CONSTRAINT",
  "23505": "DB_UNIQUE_OR_DUPLICATE"
};

function classifyInsertError(error: unknown) {
  const code = typeof error === "object" && error !== null && "code" in error ? String((error as { code?: unknown }).code ?? "") : "";
  const safeCode = /^[A-Z0-9_]+$/i.test(code) ? code : undefined;
  return {
    dbCode: safeCode,
    dbHint: safeCode ? INSERT_ERROR_HINTS[safeCode] ?? "DB_UNKNOWN_INSERT_ERROR" : "DB_UNKNOWN_INSERT_ERROR"
  };
}

function toMatchesIntegerScore(score: number) {
  return Math.round(Math.min(100, Math.max(0, score)));
}

function failure(code: string, message: string, dbCode?: string, dbHint?: string): CommitFailure {
  return {
    ok: false,
    code,
    message,
    ...(dbCode ? { dbCode } : {}),
    ...(dbHint ? { dbHint } : {})
  };
}

function normalizeId(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

export function parseAllowedTestUserIds(raw: string | undefined) {
  const ids = (raw ?? "")
    .split(/[\s,]+/)
    .map((item) => item.trim())
    .filter(Boolean);

  if (ids.length !== 2) {
    return failure("MATCH_WRITE_ALLOWED_TEST_USER_IDS_INVALID", "Allowed synthetic test pair is not configured.");
  }

  if (!ids.every((id) => UUID_PATTERN.test(id))) {
    return failure("MATCH_WRITE_ALLOWED_TEST_USER_IDS_INVALID", "Allowed synthetic test pair contains invalid identifiers.");
  }

  if (ids[0].toLowerCase() === ids[1].toLowerCase()) {
    return failure("MATCH_WRITE_ALLOWED_TEST_USER_IDS_INVALID", "Allowed synthetic test pair must contain two distinct users.");
  }

  return { ok: true as const, ids: [ids[0], ids[1]] as const };
}

export function payloadMatchesAllowedTestPair(payload: MatchInsertPayload, allowedIds: readonly [string, string]) {
  const payloadIds = [normalizeId(payload.user_a_id).toLowerCase(), normalizeId(payload.user_b_id).toLowerCase()].sort();
  const allowed = [allowedIds[0].toLowerCase(), allowedIds[1].toLowerCase()].sort();
  return payloadIds[0] === allowed[0] && payloadIds[1] === allowed[1];
}

function hasForbiddenShape(value: unknown): boolean {
  if (!value || typeof value !== "object") return false;

  for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
    if (FORBIDDEN_KEY_PATTERN.test(key)) return true;
    if (typeof nested === "string" && FORBIDDEN_VALUE_PATTERN.test(nested)) return true;
    if (Array.isArray(nested) && nested.some((item) => typeof item === "string" && FORBIDDEN_VALUE_PATTERN.test(item))) {
      return true;
    }
    if (nested && typeof nested === "object" && hasForbiddenShape(nested)) return true;
  }

  return false;
}

function verifySinglePayload(
  payload: MatchInsertPayload,
  allowedIds: readonly [string, string],
  genderByUserId: Record<string, MatchingGender | undefined>,
  relationshipGoalByUserId: Record<string, string | undefined>
): CommitFailure | null {
  const validation = validateMatchInsertPayload(payload);
  if (!validation.ok) return failure("MATCH_WRITE_PAYLOAD_INVALID", "Single match payload did not pass validation.");

  if (payload.status !== "active") {
    return failure("MATCH_WRITE_STATUS_INVALID", "Single synthetic test write requires active status.");
  }

  if (!payloadMatchesAllowedTestPair(payload, allowedIds)) {
    return failure("MATCH_WRITE_PAIR_NOT_ALLOWED", "Payload is not the allowed synthetic test pair.");
  }

  if (!payloadHasConfirmedOppositeGender(payload, genderByUserId)) {
    return failure("MATCH_WRITE_OPPOSITE_GENDER_NOT_CONFIRMED", "Payload pair must be confirmed as opposite gender before writing.");
  }

  if (!payloadHasSameCurrentRelationshipGoal(payload, relationshipGoalByUserId)) {
    return failure("MATCH_WRITE_CURRENT_RELATIONSHIP_GOAL_NOT_CONFIRMED", "Payload pair must share the same current relationship goal before writing.");
  }

  if (isUserIdConfiguredExcluded(payload.user_a_id) || isUserIdConfiguredExcluded(payload.user_b_id)) {
    return failure("MATCH_WRITE_EXCLUDED_USER_IN_PAYLOAD", "Payload contains a configured excluded user.");
  }

  if (hasForbiddenShape(payload)) {
    return failure("MATCH_WRITE_PAYLOAD_FORBIDDEN_DATA", "Payload contains forbidden contact or credential fields.");
  }

  return null;
}

export async function commitSingleSyntheticMatchWrite(
  payload: MatchInsertPayload,
  allowedIds: readonly [string, string],
  genderByUserId: Record<string, MatchingGender | undefined>,
  relationshipGoalByUserId: Record<string, string | undefined>
): Promise<CommitSingleSyntheticMatchResult> {
  const invalid = verifySinglePayload(payload, allowedIds, genderByUserId, relationshipGoalByUserId);
  if (invalid) return invalid;

  const client = createPrivilegedSupabaseServerClient();
  if (!client.ok) return failure(client.code, client.message);

  const activeConflict = await client.supabase
    .from("matches")
    .select("id", { count: "exact", head: true })
    .eq("status", "active")
    .or(
      `user_a_id.eq.${payload.user_a_id},user_b_id.eq.${payload.user_a_id},user_a_id.eq.${payload.user_b_id},user_b_id.eq.${payload.user_b_id}`
    );

  if (activeConflict.error) {
    return failure("MATCH_WRITE_ACTIVE_CONFLICT_CHECK_FAILED", "Single synthetic match active conflict check failed.");
  }

  if ((activeConflict.count ?? 0) > 0) {
    return failure("MATCH_WRITE_ACTIVE_CONFLICT", "Single synthetic match payload contains a user with an active match.");
  }

  const record = {
    week_key: payload.week_key,
    user_a_id: payload.user_a_id,
    user_b_id: payload.user_b_id,
    status: payload.status,
    score: toMatchesIntegerScore(payload.score),
    reasons: payload.reasons,
    generated_by: "manual",
    generated_mode: "manual_commit",
    auto_write_run_id: null
  };

  const { error: insertError } = await client.supabase.from("matches").insert(record);
  if (insertError) {
    const diagnostic = classifyInsertError(insertError);
    return failure("MATCH_WRITE_INSERT_FAILED", "Single synthetic match write failed.", diagnostic.dbCode, diagnostic.dbHint);
  }

  const first = await client.supabase
    .from("matches")
    .select("id", { count: "exact", head: true })
    .eq("week_key", payload.week_key)
    .eq("status", payload.status)
    .eq("user_a_id", payload.user_a_id)
    .eq("user_b_id", payload.user_b_id);

  const second = await client.supabase
    .from("matches")
    .select("id", { count: "exact", head: true })
    .eq("week_key", payload.week_key)
    .eq("status", payload.status)
    .eq("user_a_id", payload.user_b_id)
    .eq("user_b_id", payload.user_a_id);

  if (first.error || second.error) {
    return failure("MATCH_WRITE_VERIFY_FAILED", "Single synthetic match write verification failed.");
  }

  const verificationCount = (first.count ?? 0) + (second.count ?? 0);
  if (verificationCount !== 1) {
    return failure("MATCH_WRITE_VERIFY_COUNT_INVALID", "Single synthetic match write did not verify exactly one row.");
  }

  return { ok: true, insertedCount: 1, verificationCount };
}
