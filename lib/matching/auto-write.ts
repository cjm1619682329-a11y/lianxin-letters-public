// Server-only auto-write path. It is inert unless the dedicated double switch
// is explicitly enabled.
import type { AutoWriteNextAction } from "./auto-write-eligibility";
import { normalizeMatchingGender } from "./gender";
import type { MatchInsertPayload } from "./match-payload";
import { validateMatchInsertPayload } from "./match-payload";
import { isInCurrentMatchingWeek } from "./matching-week";
import { updateMatchingRun, type SanitizedMatchingRunSummary } from "./matching-runs";
import { normalizeCurrentRelationshipGoal } from "./relationship-goal";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createPrivilegedSupabaseServerClient } from "@/lib/supabase/privileged-server";

export const MATCH_AUTO_WRITE_CONFIRMATION_PHRASE = "CONFIRM_WEEKLY_AUTO_MATCH_WRITE";

export type AutoWriteMode = "disabled" | "confirmation_missing" | "not_eligible" | "ready" | "precheck_failed" | "insert_failed" | "committed";

export type AutoWriteSkippedReason =
  | "AUTO_WRITE_DISABLED"
  | "AUTO_WRITE_CONFIRMATION_MISSING"
  | "AUTO_WRITE_NOT_ELIGIBLE"
  | "AUTO_WRITE_AUDIT_RUN_MISSING"
  | "AUTO_WRITE_AUDIT_UPDATE_FAILED"
  | "AUTO_WRITE_PAYLOAD_MISSING"
  | "AUTO_WRITE_PAYLOAD_INVALID"
  | "AUTO_WRITE_ACTIVE_CONFLICT"
  | "AUTO_WRITE_PAIR_CONFLICT"
  | "AUTO_WRITE_WEEK_PAIR_CONFLICT"
  | "AUTO_WRITE_WEEKLY_USER_CONFLICT"
  | "AUTO_WRITE_RELATIONSHIP_GOAL_MISMATCH"
  | "AUTO_WRITE_PROFILE_HARD_FILTER_FAILED"
  | "AUTO_WRITE_PRECHECK_FAILED"
  | "AUTO_WRITE_DB_CONFLICT"
  | "AUTO_WRITE_INSERT_FAILED"
  | "AUTO_WRITE_VERIFY_FAILED"
  | "AUTO_WRITE_CLIENT_UNAVAILABLE";

export interface AutoWriteResult {
  autoWriteMode: AutoWriteMode;
  autoWriteEnabled: boolean;
  autoWriteAttempted: boolean;
  autoWriteInsertedCount: number;
  autoWriteSkippedReason: AutoWriteSkippedReason | null;
  autoWritePlanned: boolean;
  autoWriteErrorCode: string | null;
  verificationCount: number;
  nextAction: AutoWriteNextAction;
}

export interface AutoWriteInput {
  auditRunId: string | null;
  summary: SanitizedMatchingRunSummary;
  payload: MatchInsertPayload | null;
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const INSERT_ERROR_HINTS: Record<string, string> = {
  "42501": "DB_PERMISSION_OR_RLS",
  "42703": "DB_COLUMN_OR_SCHEMA_MISMATCH",
  "42P01": "DB_COLUMN_OR_SCHEMA_MISMATCH",
  "22P02": "DB_COLUMN_OR_SCHEMA_MISMATCH",
  "23514": "DB_CHECK_CONSTRAINT",
  "23502": "DB_NOT_NULL_CONSTRAINT",
  "23505": "DB_UNIQUE_OR_DUPLICATE"
};

type ProfileHardFilterRow = {
  user_id?: string | null;
  gender?: string | null;
  relationship_goal?: string | null;
  profile_completed_at?: string | null;
};

export function isMatchAutoWriteEnabled(rawValue = process.env.MATCH_AUTO_WRITE_ENABLED) {
  return rawValue?.trim() === "true";
}

export function hasMatchAutoWriteConfirmation(rawValue = process.env.MATCH_AUTO_WRITE_CONFIRMATION) {
  return rawValue?.trim() === MATCH_AUTO_WRITE_CONFIRMATION_PHRASE;
}

function toMatchesIntegerScore(score: number) {
  return Math.round(Math.min(100, Math.max(0, score)));
}

function classifyInsertError(error: unknown) {
  const code = typeof error === "object" && error !== null && "code" in error ? String((error as { code?: unknown }).code ?? "") : "";
  const safeCode = /^[A-Z0-9_]+$/i.test(code) ? code : undefined;
  return {
    dbCode: safeCode,
    dbHint: safeCode ? INSERT_ERROR_HINTS[safeCode] ?? "DB_UNKNOWN_INSERT_ERROR" : "DB_UNKNOWN_INSERT_ERROR"
  };
}

function result(params: {
  mode: AutoWriteMode;
  enabled: boolean;
  attempted?: boolean;
  insertedCount?: number;
  skippedReason?: AutoWriteSkippedReason | null;
  planned?: boolean;
  errorCode?: string | null;
  verificationCount?: number;
  nextAction: AutoWriteNextAction;
}): AutoWriteResult {
  return {
    autoWriteMode: params.mode,
    autoWriteEnabled: params.enabled,
    autoWriteAttempted: params.attempted ?? false,
    autoWriteInsertedCount: params.insertedCount ?? 0,
    autoWriteSkippedReason: params.skippedReason ?? null,
    autoWritePlanned: params.planned ?? false,
    autoWriteErrorCode: params.errorCode ?? null,
    verificationCount: params.verificationCount ?? 0,
    nextAction: params.nextAction
  };
}

function skipped(
  mode: AutoWriteMode,
  reason: AutoWriteSkippedReason,
  enabled: boolean,
  nextAction: AutoWriteNextAction,
  planned = false
) {
  return result({
    mode,
    enabled,
    skippedReason: reason,
    planned,
    errorCode: reason,
    nextAction
  });
}

export function buildAutoWriteUnavailableState(rawValue = process.env.MATCH_AUTO_WRITE_ENABLED): AutoWriteResult {
  const autoWriteEnabled = isMatchAutoWriteEnabled(rawValue);

  return skipped(autoWriteEnabled ? "not_eligible" : "disabled", autoWriteEnabled ? "AUTO_WRITE_NOT_ELIGIBLE" : "AUTO_WRITE_DISABLED", autoWriteEnabled, "manual_review_required");
}

export function buildAutoWritePreviewState(
  summary: SanitizedMatchingRunSummary,
  rawValue = process.env.MATCH_AUTO_WRITE_ENABLED,
  confirmationValue = process.env.MATCH_AUTO_WRITE_CONFIRMATION
): AutoWriteResult {
  const autoWriteEnabled = isMatchAutoWriteEnabled(rawValue);

  if (!autoWriteEnabled) {
    return skipped("disabled", "AUTO_WRITE_DISABLED", false, summary.nextAction);
  }

  if (!hasMatchAutoWriteConfirmation(confirmationValue)) {
    return skipped("confirmation_missing", "AUTO_WRITE_CONFIRMATION_MISSING", true, summary.nextAction);
  }

  if (!summary.autoWriteEligible) {
    return skipped("not_eligible", "AUTO_WRITE_NOT_ELIGIBLE", true, summary.nextAction);
  }

  return result({
    mode: "ready",
    enabled: true,
    planned: true,
    nextAction: summary.nextAction
  });
}

function summaryStillEligible(summary: SanitizedMatchingRunSummary) {
  return (
    summary.autoWriteEligible === true &&
    summary.payloadCount === 1 &&
    summary.reviewPassed === true &&
    summary.oppositeGenderHardFilter === true &&
    summary.currentRelationshipGoalHardFilter === true &&
    summary.activeMatchConflictUserCount === 0 &&
    summary.weeklyUserConflictCount === 0 &&
    summary.previousPairConflictCount === 0 &&
    summary.relationshipGoalIssueCount === 0 &&
    summary.autoWriteBlockedReason === null
  );
}

function payloadIsValid(payload: MatchInsertPayload | null) {
  if (!payload) return false;
  if (payload.status !== "active") return false;
  if (!UUID_PATTERN.test(payload.user_a_id) || !UUID_PATTERN.test(payload.user_b_id)) return false;
  return validateMatchInsertPayload(payload).ok;
}

async function countQuery(query: PromiseLike<{ count: number | null; error: unknown }>) {
  try {
    const { count, error } = await query;
    if (error) return { ok: false as const, count: 0 };
    return { ok: true as const, count: count ?? 0 };
  } catch {
    return { ok: false as const, count: 0 };
  }
}

function completedProfile(row?: ProfileHardFilterRow | null) {
  return typeof row?.profile_completed_at === "string" && row.profile_completed_at.trim().length > 0;
}

async function precheckLatestProfileHardFilters(client: SupabaseClient, payload: MatchInsertPayload) {
  try {
    const participantIds = [payload.user_a_id, payload.user_b_id];
    const { data, error } = await client
      .from("profiles")
      .select("user_id,gender,relationship_goal,profile_completed_at")
      .in("user_id", participantIds);

    if (error) return { ok: false as const, reason: "AUTO_WRITE_PROFILE_HARD_FILTER_FAILED" as const };

    const rowsByUserId = new Map((data ?? []).map((row) => [typeof row.user_id === "string" ? row.user_id : "", row as ProfileHardFilterRow]));
    const userAProfile = rowsByUserId.get(payload.user_a_id);
    const userBProfile = rowsByUserId.get(payload.user_b_id);

    if (!userAProfile || !userBProfile) return { ok: false as const, reason: "AUTO_WRITE_PROFILE_HARD_FILTER_FAILED" as const };
    if (!completedProfile(userAProfile) || !completedProfile(userBProfile)) {
      return { ok: false as const, reason: "AUTO_WRITE_PROFILE_HARD_FILTER_FAILED" as const };
    }

    const userAGender = normalizeMatchingGender(userAProfile.gender);
    const userBGender = normalizeMatchingGender(userBProfile.gender);
    if (!userAGender || !userBGender || userAGender === userBGender) {
      return { ok: false as const, reason: "AUTO_WRITE_PROFILE_HARD_FILTER_FAILED" as const };
    }

    const userAGoal = normalizeCurrentRelationshipGoal(userAProfile.relationship_goal);
    const userBGoal = normalizeCurrentRelationshipGoal(userBProfile.relationship_goal);
    if (!userAGoal || !userBGoal || userAGoal !== userBGoal) {
      return { ok: false as const, reason: "AUTO_WRITE_RELATIONSHIP_GOAL_MISMATCH" as const };
    }

    return { ok: true as const };
  } catch {
    return { ok: false as const, reason: "AUTO_WRITE_PROFILE_HARD_FILTER_FAILED" as const };
  }
}

async function precheckActivePairConflict(client: SupabaseClient, payload: MatchInsertPayload) {
  return countQuery(
    client
      .from("matches")
      .select("id", { count: "exact", head: true })
      .eq("status", "active")
      .or(`and(user_a_id.eq.${payload.user_a_id},user_b_id.eq.${payload.user_b_id}),and(user_a_id.eq.${payload.user_b_id},user_b_id.eq.${payload.user_a_id})`)
  );
}

async function precheckWeekPairConflict(client: SupabaseClient, payload: MatchInsertPayload) {
  return countQuery(
    client
      .from("matches")
      .select("id", { count: "exact", head: true })
      .eq("week_key", payload.week_key)
      .or(`and(user_a_id.eq.${payload.user_a_id},user_b_id.eq.${payload.user_b_id}),and(user_a_id.eq.${payload.user_b_id},user_b_id.eq.${payload.user_a_id})`)
  );
}

async function precheckWeeklyUserConflict(client: SupabaseClient, payload: MatchInsertPayload) {
  try {
    const { data, error } = await client
      .from("matches")
      .select("id,week_key,created_at")
      .or(
        `user_a_id.eq.${payload.user_a_id},user_b_id.eq.${payload.user_a_id},user_a_id.eq.${payload.user_b_id},user_b_id.eq.${payload.user_b_id}`
      );

    if (error) return { ok: false as const, count: 0 };

    const count = (data ?? []).filter((row) => row.week_key === payload.week_key || isInCurrentMatchingWeek(row.created_at)).length;
    return { ok: true as const, count };
  } catch {
    return { ok: false as const, count: 0 };
  }
}

async function precheckActiveUserConflict(client: SupabaseClient, payload: MatchInsertPayload) {
  return countQuery(
    client
      .from("matches")
      .select("id", { count: "exact", head: true })
      .eq("status", "active")
      .or(
        `user_a_id.eq.${payload.user_a_id},user_b_id.eq.${payload.user_a_id},user_a_id.eq.${payload.user_b_id},user_b_id.eq.${payload.user_b_id}`
      )
  );
}

async function verifyInsertedAutoWrite(client: SupabaseClient, payload: MatchInsertPayload, auditRunId: string) {
  return countQuery(
    client
      .from("matches")
      .select("id", { count: "exact", head: true })
      .eq("week_key", payload.week_key)
      .eq("status", "active")
      .eq("user_a_id", payload.user_a_id)
      .eq("user_b_id", payload.user_b_id)
      .eq("auto_write_run_id", auditRunId)
      .eq("generated_by", "cron")
      .eq("generated_mode", "auto_write")
  );
}

async function markAutoWriteRunFailed(auditRunId: string, summary: SanitizedMatchingRunSummary, errorCode: AutoWriteSkippedReason) {
  await updateMatchingRun({
    id: auditRunId,
    mode: "future_auto_write",
    status: "failed",
    summary,
    errorCode,
    errorMessageSafe: "Weekly auto-write failed safely."
  });
}

export async function runAutoWrite(input: AutoWriteInput): Promise<AutoWriteResult> {
  const state = buildAutoWritePreviewState(input.summary);

  if (!state.autoWriteEnabled || !state.autoWritePlanned) return state;
  if (!summaryStillEligible(input.summary)) return skipped("not_eligible", "AUTO_WRITE_NOT_ELIGIBLE", true, input.summary.nextAction);
  if (!input.auditRunId || !UUID_PATTERN.test(input.auditRunId)) {
    return skipped("not_eligible", "AUTO_WRITE_AUDIT_RUN_MISSING", true, input.summary.nextAction);
  }
  if (!input.payload) return skipped("not_eligible", "AUTO_WRITE_PAYLOAD_MISSING", true, input.summary.nextAction);
  if (!payloadIsValid(input.payload)) return skipped("not_eligible", "AUTO_WRITE_PAYLOAD_INVALID", true, input.summary.nextAction);

  const client = createPrivilegedSupabaseServerClient();
  if (!client.ok) return skipped("not_eligible", "AUTO_WRITE_CLIENT_UNAVAILABLE", true, input.summary.nextAction);

  const started = await updateMatchingRun({
    id: input.auditRunId,
    mode: "future_auto_write",
    status: "started",
    summary: input.summary
  });
  if (!started.ok) return skipped("not_eligible", "AUTO_WRITE_AUDIT_UPDATE_FAILED", true, input.summary.nextAction);

  const latestProfileHardFilters = await precheckLatestProfileHardFilters(client.supabase, input.payload);
  if (!latestProfileHardFilters.ok) {
    await markAutoWriteRunFailed(input.auditRunId, input.summary, latestProfileHardFilters.reason);
    return skipped("precheck_failed", latestProfileHardFilters.reason, true, input.summary.nextAction, true);
  }

  const pairConflict = await precheckActivePairConflict(client.supabase, input.payload);
  if (!pairConflict.ok) {
    await markAutoWriteRunFailed(input.auditRunId, input.summary, "AUTO_WRITE_PRECHECK_FAILED");
    return skipped("precheck_failed", "AUTO_WRITE_PRECHECK_FAILED", true, input.summary.nextAction, true);
  }
  if (pairConflict.count > 0) {
    await markAutoWriteRunFailed(input.auditRunId, input.summary, "AUTO_WRITE_PAIR_CONFLICT");
    return skipped("precheck_failed", "AUTO_WRITE_PAIR_CONFLICT", true, input.summary.nextAction, true);
  }

  const weekPairConflict = await precheckWeekPairConflict(client.supabase, input.payload);
  if (!weekPairConflict.ok) {
    await markAutoWriteRunFailed(input.auditRunId, input.summary, "AUTO_WRITE_PRECHECK_FAILED");
    return skipped("precheck_failed", "AUTO_WRITE_PRECHECK_FAILED", true, input.summary.nextAction, true);
  }
  if (weekPairConflict.count > 0) {
    await markAutoWriteRunFailed(input.auditRunId, input.summary, "AUTO_WRITE_WEEK_PAIR_CONFLICT");
    return skipped("precheck_failed", "AUTO_WRITE_WEEK_PAIR_CONFLICT", true, input.summary.nextAction, true);
  }

  const weeklyUserConflict = await precheckWeeklyUserConflict(client.supabase, input.payload);
  if (!weeklyUserConflict.ok) {
    await markAutoWriteRunFailed(input.auditRunId, input.summary, "AUTO_WRITE_PRECHECK_FAILED");
    return skipped("precheck_failed", "AUTO_WRITE_PRECHECK_FAILED", true, input.summary.nextAction, true);
  }
  if (weeklyUserConflict.count > 0) {
    await markAutoWriteRunFailed(input.auditRunId, input.summary, "AUTO_WRITE_WEEKLY_USER_CONFLICT");
    return skipped("precheck_failed", "AUTO_WRITE_WEEKLY_USER_CONFLICT", true, input.summary.nextAction, true);
  }

  const activeUserConflict = await precheckActiveUserConflict(client.supabase, input.payload);
  if (!activeUserConflict.ok) {
    await markAutoWriteRunFailed(input.auditRunId, input.summary, "AUTO_WRITE_PRECHECK_FAILED");
    return skipped("precheck_failed", "AUTO_WRITE_PRECHECK_FAILED", true, input.summary.nextAction, true);
  }
  if (activeUserConflict.count > 0) {
    await markAutoWriteRunFailed(input.auditRunId, input.summary, "AUTO_WRITE_ACTIVE_CONFLICT");
    return skipped("precheck_failed", "AUTO_WRITE_ACTIVE_CONFLICT", true, input.summary.nextAction, true);
  }

  const record = {
    week_key: input.payload.week_key,
    user_a_id: input.payload.user_a_id,
    user_b_id: input.payload.user_b_id,
    status: "active",
    score: toMatchesIntegerScore(input.payload.score),
    reasons: input.payload.reasons,
    auto_write_run_id: input.auditRunId,
    generated_by: "cron",
    generated_mode: "auto_write"
  };

  const { data, error } = await client.supabase
    .from("matches")
    .insert(record)
    .select("id,auto_write_run_id,generated_by,generated_mode,status")
    .single();

  if (error || !data) {
    const diagnostic = classifyInsertError(error);
    const errorCode = diagnostic.dbHint === "DB_UNIQUE_OR_DUPLICATE" ? "AUTO_WRITE_DB_CONFLICT" : "AUTO_WRITE_INSERT_FAILED";
    await markAutoWriteRunFailed(input.auditRunId, input.summary, errorCode);
    return result({
      mode: "insert_failed",
      enabled: true,
      attempted: true,
      skippedReason: errorCode,
      planned: true,
      errorCode,
      nextAction: input.summary.nextAction
    });
  }

  if (
    data.auto_write_run_id !== input.auditRunId ||
    data.generated_by !== "cron" ||
    data.generated_mode !== "auto_write" ||
    data.status !== "active"
  ) {
    await markAutoWriteRunFailed(input.auditRunId, input.summary, "AUTO_WRITE_VERIFY_FAILED");
    return result({
      mode: "insert_failed",
      enabled: true,
      attempted: true,
      insertedCount: 1,
      skippedReason: "AUTO_WRITE_VERIFY_FAILED",
      planned: true,
      errorCode: "AUTO_WRITE_VERIFY_FAILED",
      nextAction: input.summary.nextAction
    });
  }

  const verification = await verifyInsertedAutoWrite(client.supabase, input.payload, input.auditRunId);
  if (!verification.ok || verification.count !== 1) {
    await markAutoWriteRunFailed(input.auditRunId, input.summary, "AUTO_WRITE_VERIFY_FAILED");
    return result({
      mode: "insert_failed",
      enabled: true,
      attempted: true,
      insertedCount: 1,
      skippedReason: "AUTO_WRITE_VERIFY_FAILED",
      planned: true,
      errorCode: "AUTO_WRITE_VERIFY_FAILED",
      verificationCount: verification.count,
      nextAction: input.summary.nextAction
    });
  }

  const committed = await updateMatchingRun({
    id: input.auditRunId,
    mode: "future_auto_write",
    status: "committed",
    summary: input.summary
  });
  if (!committed.ok) {
    return result({
      mode: "committed",
      enabled: true,
      attempted: true,
      insertedCount: 1,
      skippedReason: "AUTO_WRITE_AUDIT_UPDATE_FAILED",
      planned: true,
      errorCode: "AUTO_WRITE_AUDIT_UPDATE_FAILED",
      verificationCount: verification.count,
      nextAction: input.summary.nextAction
    });
  }

  return result({
    mode: "committed",
    enabled: true,
    attempted: true,
    insertedCount: 1,
    planned: true,
    verificationCount: verification.count,
    nextAction: input.summary.nextAction
  });
}

export function toAutoWriteResponseFields(result: AutoWriteResult) {
  return {
    autoWriteMode: result.autoWriteMode,
    autoWriteEnabled: result.autoWriteEnabled,
    autoWriteAttempted: result.autoWriteAttempted,
    autoWriteInsertedCount: result.autoWriteInsertedCount,
    autoWriteSkippedReason: result.autoWriteSkippedReason,
    autoWritePlanned: result.autoWritePlanned,
    autoWriteErrorCode: result.autoWriteErrorCode
  };
}
