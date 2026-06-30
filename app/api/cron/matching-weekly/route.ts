import { NextResponse } from "next/server";

import { buildAutoWritePreviewState, buildAutoWriteUnavailableState, runAutoWrite } from "@/lib/matching/auto-write";
import { evaluateAutoWriteEligibility } from "@/lib/matching/auto-write-eligibility";
import {
  buildMatchInsertPayloads,
  payloadHasConfirmedOppositeGender,
  payloadHasPreviousPair,
  payloadHasSameCurrentRelationshipGoal,
  payloadHasWeeklyUserConflict
} from "@/lib/matching/match-payload";
import { recordMatchingRun, type MatchingRunTriggeredBy, type SanitizedMatchingRunSummary } from "@/lib/matching/matching-runs";
import { reviewMatchPayloadsBeforeWrite } from "@/lib/matching/prewrite-review";
import { runRealCandidateDryRunForPreview } from "@/lib/matching/real-dry-run";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function isVercelCronRequest(request: Request) {
  return request.headers.get("user-agent")?.trim() === "vercel-cron/1.0";
}

function hasCronSecretAccess(request: Request) {
  const cronSecret = process.env.CRON_SECRET?.trim();
  if (!cronSecret) return false;
  return request.headers.get("authorization")?.trim() === `Bearer ${cronSecret}`;
}

function isAllowedCronTrigger(request: Request) {
  if (hasCronSecretAccess(request)) return true;
  return !process.env.CRON_SECRET?.trim() && isVercelCronRequest(request);
}

function triggeredBy(request: Request): MatchingRunTriggeredBy {
  return hasCronSecretAccess(request) ? "cron_secret" : "vercel_cron";
}

export async function GET(request: Request) {
  if (!isAllowedCronTrigger(request)) {
    return NextResponse.json(
      {
        ok: false,
        code: "CRON_MATCHING_WEEKLY_UNAUTHORIZED",
        message: "Weekly matching summary is restricted to Vercel Cron or CRON_SECRET.",
        safeStage: "VERIFY_CRON_TRIGGER"
      },
      { status: 401 }
    );
  }

  try {
    const auditTriggeredBy = triggeredBy(request);
    const result = await runRealCandidateDryRunForPreview();
    if (!result.ok) {
      const autoWriteState = buildAutoWriteUnavailableState();
      const audit = await recordMatchingRun({
        mode: "cron_preview",
        status: "failed",
        summary: {},
        triggeredBy: auditTriggeredBy,
        errorCode: result.code,
        errorMessageSafe: result.message
      });

      return NextResponse.json(
        {
          ok: false,
          code: result.code,
          message: result.message,
          safeStage: result.safeStage,
          auditRunRecorded: audit.ok,
          auditRunId: audit.ok ? audit.id : null,
          auditErrorCode: audit.ok ? null : audit.code,
          autoWriteMode: autoWriteState.autoWriteMode,
          autoWriteEnabled: autoWriteState.autoWriteEnabled,
          autoWriteAttempted: autoWriteState.autoWriteAttempted,
          autoWriteInsertedCount: autoWriteState.autoWriteInsertedCount,
          autoWriteSkippedReason: autoWriteState.autoWriteSkippedReason,
          autoWritePlanned: autoWriteState.autoWritePlanned,
          autoWriteErrorCode: autoWriteState.autoWriteErrorCode,
          ...(result.safeHint ? { safeHint: result.safeHint } : {})
        },
        { status: result.code === "PRIVILEGED_ENV_NOT_CONFIGURED" ? 503 : 500 }
      );
    }

    const payloads = buildMatchInsertPayloads(result.data.drafts, {
      weekKey: result.data.summary.weekKey,
      status: "active",
      oppositeGenderHardFilterVerified: true,
      currentRelationshipGoalHardFilterVerified: true,
      relationshipGoalByUserId: result.data.relationshipGoalByUserId
    });
    const review = reviewMatchPayloadsBeforeWrite(payloads);
    const activeMatchConflictUserCount = payloads.filter((payload) => payloadHasWeeklyUserConflict(payload, result.data.activeMatchedUserIds)).length;
    const previousPairConflictCount = payloads.filter((payload) => payloadHasPreviousPair(payload, result.data.previousPairKeys)).length;
    const weeklyUserConflictCount = payloads.filter((payload) => payloadHasWeeklyUserConflict(payload, result.data.weeklyMatchedUserIds)).length;
    const genderIssueCount = payloads.filter((payload) => !payloadHasConfirmedOppositeGender(payload, result.data.genderByUserId)).length;
    const relationshipGoalIssueCount = payloads.filter((payload) => !payloadHasSameCurrentRelationshipGoal(payload, result.data.relationshipGoalByUserId)).length;
    const reviewPassed = review.ok && previousPairConflictCount === 0 && weeklyUserConflictCount === 0 && genderIssueCount === 0 && relationshipGoalIssueCount === 0;
    const summary = result.data.summary;
    const autoWriteEligibility = evaluateAutoWriteEligibility({
      payloadCount: payloads.length,
      reviewPassed,
      oppositeGenderHardFilter: summary.oppositeGenderHardFilter,
      currentRelationshipGoalHardFilter: summary.currentRelationshipGoalHardFilter,
      activeMatchConflictUserCount,
      weeklyUserConflictCount,
      previousPairConflictCount,
      relationshipGoalIssueCount
    });
    const sanitizedSummary: SanitizedMatchingRunSummary = {
      totalProfiles: summary.totalProfiles,
      completeProfiles: summary.completeProfiles,
      eligibleUsers: summary.eligibleUsers,
      weekKey: summary.weekKey,
      generatedDraftCount: summary.generatedDraftCount,
      payloadCount: payloads.length,
      reviewPassed,
      oppositeGenderHardFilter: summary.oppositeGenderHardFilter,
      currentRelationshipGoalHardFilter: summary.currentRelationshipGoalHardFilter,
      excludedByRelationshipGoalCount: summary.excludedByRelationshipGoalCount,
      excludedByIncompleteRelationshipGoalCount: summary.excludedByIncompleteRelationshipGoalCount,
      activeMatchConflictUserCount,
      excludedByActiveMatchUserCount: summary.excludedByActiveMatchUserCount,
      excludedByWeeklyUserCount: summary.excludedByWeeklyUserCount,
      excludedByReportPairCount: summary.excludedByReportPairCount,
      excludedByPairRuleCount: summary.excludedByPairRuleCount,
      previousPairConflictCount,
      weeklyUserConflictCount,
      relationshipGoalIssueCount,
      autoWriteEligible: autoWriteEligibility.autoWriteEligible,
      autoWriteBlockedReason: autoWriteEligibility.autoWriteBlockedReason,
      autoWriteChecks: autoWriteEligibility.autoWriteChecks,
      nextAction: autoWriteEligibility.nextAction
    };
    const autoWritePreviewState = buildAutoWritePreviewState(sanitizedSummary);
    sanitizedSummary.nextAction = autoWritePreviewState.nextAction;
    const audit = await recordMatchingRun({
      mode: "cron_preview",
      status: autoWriteEligibility.autoWriteEligible ? "eligible" : "previewed",
      summary: sanitizedSummary,
      triggeredBy: auditTriggeredBy
    });
    const autoWriteResult = await runAutoWrite({
      auditRunId: audit.ok ? audit.id : null,
      summary: sanitizedSummary,
      payload: payloads.length === 1 ? payloads[0] : null
    });

    return NextResponse.json({
      ok: true,
      mode: "cron-matching-weekly",
      note: "Daily matching attempt with a weekly per-user cap, sanitized dry-run and gated auto-write status.",
      auditRunRecorded: audit.ok,
      auditRunId: audit.ok ? audit.id : null,
      auditErrorCode: audit.ok ? null : audit.code,
      autoWriteMode: autoWriteResult.autoWriteMode,
      autoWriteEnabled: autoWriteResult.autoWriteEnabled,
      autoWriteAttempted: autoWriteResult.autoWriteAttempted,
      autoWriteInsertedCount: autoWriteResult.autoWriteInsertedCount,
      autoWriteSkippedReason: autoWriteResult.autoWriteSkippedReason,
      autoWritePlanned: autoWriteResult.autoWritePlanned,
      autoWriteErrorCode: autoWriteResult.autoWriteErrorCode,
      summary: sanitizedSummary
    });
  } catch {
    const autoWriteState = buildAutoWriteUnavailableState();
    const audit = await recordMatchingRun({
      mode: "cron_preview",
      status: "failed",
      summary: {},
      triggeredBy: triggeredBy(request),
      errorCode: "CRON_MATCHING_WEEKLY_FAILED",
      errorMessageSafe: "Weekly matching summary failed safely."
    });

    return NextResponse.json(
      {
        ok: false,
        code: "CRON_MATCHING_WEEKLY_FAILED",
        message: "Weekly matching summary failed safely.",
        safeStage: "BUILD_CRON_SUMMARY",
        auditRunRecorded: audit.ok,
        auditRunId: audit.ok ? audit.id : null,
        auditErrorCode: audit.ok ? null : audit.code,
        autoWriteMode: autoWriteState.autoWriteMode,
        autoWriteEnabled: autoWriteState.autoWriteEnabled,
        autoWriteAttempted: autoWriteState.autoWriteAttempted,
        autoWriteInsertedCount: autoWriteState.autoWriteInsertedCount,
        autoWriteSkippedReason: autoWriteState.autoWriteSkippedReason,
        autoWritePlanned: autoWriteState.autoWritePlanned,
        autoWriteErrorCode: autoWriteState.autoWriteErrorCode
      },
      { status: 500 }
    );
  }
}
