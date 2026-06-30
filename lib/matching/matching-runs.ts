import { createPrivilegedSupabaseServerClient } from "@/lib/supabase/privileged-server";
import type { AutoWriteBlockedReason, AutoWriteChecks, AutoWriteNextAction } from "@/lib/matching/auto-write-eligibility";

export type MatchingRunMode = "cron_preview" | "manual_preview" | "manual_commit" | "future_auto_write";
export type MatchingRunStatus = "started" | "previewed" | "eligible" | "committed" | "failed" | "aborted";
export type MatchingRunTriggeredBy = "vercel_cron" | "cron_secret";

export interface SanitizedMatchingRunSummary {
  totalProfiles: number;
  completeProfiles: number;
  eligibleUsers: number;
  weekKey: string;
  generatedDraftCount: number;
  payloadCount: number;
  reviewPassed: boolean;
  oppositeGenderHardFilter: boolean;
  currentRelationshipGoalHardFilter: boolean;
  excludedByRelationshipGoalCount: number;
  excludedByIncompleteRelationshipGoalCount: number;
  activeMatchConflictUserCount: number;
  excludedByActiveMatchUserCount: number;
  excludedByWeeklyUserCount: number;
  excludedByReportPairCount: number;
  excludedByPairRuleCount: number;
  previousPairConflictCount: number;
  weeklyUserConflictCount: number;
  relationshipGoalIssueCount: number;
  autoWriteEligible: boolean;
  autoWriteBlockedReason: AutoWriteBlockedReason | null;
  autoWriteChecks: AutoWriteChecks;
  nextAction: AutoWriteNextAction;
}

export interface RecordMatchingRunParams {
  mode: MatchingRunMode;
  status: MatchingRunStatus;
  summary: SanitizedMatchingRunSummary | Record<string, never>;
  triggeredBy: MatchingRunTriggeredBy;
  errorCode?: string | null;
  errorMessageSafe?: string | null;
}

export type RecordMatchingRunResult =
  | { ok: true; id: string }
  | { ok: false; code: string };

export interface UpdateMatchingRunParams {
  id: string;
  mode?: MatchingRunMode;
  status: MatchingRunStatus;
  summary?: SanitizedMatchingRunSummary;
  errorCode?: string | null;
  errorMessageSafe?: string | null;
}

const SAFE_CODE_PATTERN = /^[A-Z0-9_]+$/;

function safeCode(value: string | null | undefined) {
  if (!value) return null;
  const normalized = value.trim().toUpperCase();
  return SAFE_CODE_PATTERN.test(normalized) ? normalized : "MATCHING_RUN_FAILED";
}

function safeMessage(value: string | null | undefined) {
  if (!value) return null;
  return value.trim().slice(0, 160) || null;
}

export async function recordMatchingRun(params: RecordMatchingRunParams): Promise<RecordMatchingRunResult> {
  try {
    const client = createPrivilegedSupabaseServerClient();
    if (!client.ok) {
      return { ok: false, code: "MATCHING_RUN_AUDIT_UNAVAILABLE" };
    }

    const { data, error } = await client.supabase
      .from("matching_runs")
      .insert({
        mode: params.mode,
        status: params.status,
        summary: params.summary,
        triggered_by: params.triggeredBy,
        error_code: safeCode(params.errorCode),
        error_message_safe: safeMessage(params.errorMessageSafe),
        finished_at: new Date().toISOString()
      })
      .select("id")
      .single();

    if (error || !data?.id) {
      return { ok: false, code: "MATCHING_RUN_AUDIT_INSERT_FAILED" };
    }

    return { ok: true, id: String(data.id) };
  } catch {
    return { ok: false, code: "MATCHING_RUN_AUDIT_INSERT_FAILED" };
  }
}

export async function updateMatchingRun(params: UpdateMatchingRunParams): Promise<RecordMatchingRunResult> {
  try {
    const client = createPrivilegedSupabaseServerClient();
    if (!client.ok) {
      return { ok: false, code: "MATCHING_RUN_AUDIT_UNAVAILABLE" };
    }

    const patch = {
      ...(params.mode ? { mode: params.mode } : {}),
      status: params.status,
      ...(params.summary ? { summary: params.summary } : {}),
      error_code: safeCode(params.errorCode),
      error_message_safe: safeMessage(params.errorMessageSafe),
      finished_at: params.status === "started" ? null : new Date().toISOString()
    };

    const { data, error } = await client.supabase
      .from("matching_runs")
      .update(patch)
      .eq("id", params.id)
      .select("id")
      .single();

    if (error || !data?.id) {
      return { ok: false, code: "MATCHING_RUN_AUDIT_UPDATE_FAILED" };
    }

    return { ok: true, id: String(data.id) };
  } catch {
    return { ok: false, code: "MATCHING_RUN_AUDIT_UPDATE_FAILED" };
  }
}
