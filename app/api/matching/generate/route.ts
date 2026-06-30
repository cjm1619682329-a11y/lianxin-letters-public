import { NextResponse } from "next/server";

const MATCH_GENERATION_PLACEHOLDER_RESPONSE = {
  ok: false,
  code: "MATCH_GENERATION_REQUIRES_CONTROLLED_SERVER_FLOW",
  message: "\u771f\u5b9e\u5339\u914d\u751f\u6210\u9700\u8981\u540e\u7eed\u53d7\u63a7\u670d\u52a1\u7aef\u6d41\u7a0b\uff0c\u672c\u9636\u6bb5\u4e0d\u4f1a\u8bfb\u53d6\u5019\u9009\u6c60\u6216\u5199\u5165 matches\u3002"
};

const INTERNAL_ERROR_RESPONSE = {
  ok: false,
  code: "MATCH_GENERATION_INTERNAL_ERROR",
  message: "\u5339\u914d\u751f\u6210 dry-run \u6682\u65f6\u5931\u8d25\uff0c\u8bf7\u7a0d\u540e\u518d\u8bd5\u3002",
  safeStage: "POST_OUTER_CATCH"
};

type ParsedBody = { mode?: unknown; confirmation?: unknown } | null;
type SafeFailure = {
  ok: false;
  code: string;
  message: string;
  safeStage?: string;
  safeHint?: string;
  dbCode?: string;
  dbHint?: string;
};

function failure(
  code: string,
  message: string,
  safeStage?: string,
  status = 500,
  safeHint?: string,
  dbCode?: string,
  dbHint?: string
) {
  return NextResponse.json(
    {
      ok: false,
      code,
      message,
      ...(safeStage ? { safeStage } : {}),
      ...(safeHint ? { safeHint } : {}),
      ...(dbCode ? { dbCode } : {}),
      ...(dbHint ? { dbHint } : {})
    },
    { status }
  );
}

async function readBody(request: Request): Promise<{ ok: true; body: ParsedBody } | SafeFailure> {
  try {
    return { ok: true, body: (await request.json()) as ParsedBody };
  } catch {
    return {
      ok: false,
      code: "INVALID_REQUEST_BODY",
      message: "\u8bf7\u6c42\u683c\u5f0f\u4e0d\u6b63\u786e\u3002",
      safeStage: "PARSE_BODY"
    };
  }
}

function modeFromBody(body: ParsedBody) {
  return typeof body?.mode === "string" ? body.mode : undefined;
}

function confirmationFromBody(body: ParsedBody) {
  return typeof body?.confirmation === "string" ? body.confirmation : undefined;
}

function commitDisabledResponse() {
  return NextResponse.json({
    ok: false,
    code: "MATCH_WRITE_DISABLED_PENDING_REVIEW",
    message: "\u771f\u5b9e\u5199\u5165 matches \u4ecd\u5904\u4e8e\u5b89\u5168\u5ba1\u67e5\u9636\u6bb5\uff0c\u672c\u9636\u6bb5\u4e0d\u4f1a\u5199\u5165\u6570\u636e\u5e93\u3002"
  }, { status: 403 });
}

async function gateResponse(request: Request) {
  try {
    const [{ verifyMatchGenerationAdminSecret }, { assertPrivilegedEnvNotPublic }] = await Promise.all([
      import("@/lib/matching/generation-gate"),
      import("@/lib/supabase/privileged-env")
    ]);

    if (!assertPrivilegedEnvNotPublic()) {
      return NextResponse.json(MATCH_GENERATION_PLACEHOLDER_RESPONSE, { status: 501 });
    }

    const gate = verifyMatchGenerationAdminSecret(request);
    if (gate.ok) return null;

    return failure(
      gate.code,
      gate.message,
      "VERIFY_GATE",
      gate.code === "MATCH_GENERATION_ADMIN_SECRET_NOT_CONFIGURED" ? 503 : 403
    );
  } catch {
    return failure(
      "MATCH_GENERATION_INTERNAL_ERROR",
      "\u5339\u914d\u751f\u6210 dry-run \u6682\u65f6\u5931\u8d25\uff0c\u8bf7\u7a0d\u540e\u518d\u8bd5\u3002",
      "VERIFY_GATE"
    );
  }
}

async function runFixtureDryRun(request: Request) {
  const denied = await gateResponse(request);
  if (denied) return denied;

  try {
    const [{ generateMatchDrafts }, fixtures] = await Promise.all([
      import("@/lib/matching/generator"),
      import("@/lib/matching/generation-fixtures")
    ]);
    const result = generateMatchDrafts(fixtures.matchGenerationFixtureUsers, fixtures.matchGenerationFixtureOptions);
    const labelFor = (userId: string) => fixtures.matchGenerationFixtureLabels[userId] ?? "\u6a21\u62df\u7528\u6237";

    return NextResponse.json({
      ok: true,
      mode: "dry-run-fixture",
      note: "\u672c\u7ed3\u679c\u53ea\u6765\u81ea\u5185\u7f6e\u5047\u6570\u636e\uff1b\u4e0d\u8bfb\u53d6\u6570\u636e\u5e93\uff0c\u4e0d\u5199\u5165 matches\u3002",
      oppositeGenderHardFilter: true,
      drafts: result.drafts.map((draft) => ({
        userA: labelFor(draft.userAId),
        userB: labelFor(draft.userBId),
        score: draft.score,
        reasons: draft.reasons,
        eligible: true,
        weekKey: draft.weekKey
      })),
      skipped: result.skipped.map((item) => ({
        userA: labelFor(item.userAId),
        userB: labelFor(item.userBId),
        eligible: false,
        hardBlockReasons: item.blockedReasons
      }))
    });
  } catch {
    return failure(
      "MATCH_GENERATION_INTERNAL_ERROR",
      "\u5339\u914d\u751f\u6210 dry-run \u6682\u65f6\u5931\u8d25\uff0c\u8bf7\u7a0d\u540e\u518d\u8bd5\u3002",
      "IMPORT_FIXTURE_DRY_RUN"
    );
  }
}

async function runRealDryRun(request: Request) {
  const denied = await gateResponse(request);
  if (denied) return denied;

  let realDryRunModule: typeof import("@/lib/matching/real-dry-run");
  try {
    realDryRunModule = await import("@/lib/matching/real-dry-run");
  } catch {
    return failure(
      "REAL_DRY_RUN_IMPORT_FAILED",
      "\u5339\u914d\u751f\u6210 dry-run \u6682\u65f6\u5931\u8d25\uff0c\u8bf7\u7a0d\u540e\u518d\u8bd5\u3002",
      "IMPORT_REAL_DRY_RUN"
    );
  }

  try {
    const result = await realDryRunModule.runRealCandidateDryRun();

    if (!result.ok) {
      return failure(
        result.code,
        result.message,
        result.safeStage,
        result.code === "PRIVILEGED_ENV_NOT_CONFIGURED" ? 503 : 500,
        result.safeHint
      );
    }

    return NextResponse.json({
      ok: true,
      mode: "dry-run-real",
      note: "\u672c\u7ed3\u679c\u4e3a\u8131\u654f\u7edf\u8ba1\uff1b\u4e0d\u8fd4\u56de\u90ae\u7bb1\u3001\u7528\u6237 ID\u3001opening line\uff0c\u4e0d\u5199\u5165 matches\u3002",
      oppositeGenderHardFilter: true,
      summary: result.data
    });
  } catch {
    return failure(
      "MATCH_GENERATION_INTERNAL_ERROR",
      "\u5339\u914d\u751f\u6210 dry-run \u6682\u65f6\u5931\u8d25\uff0c\u8bf7\u7a0d\u540e\u518d\u8bd5\u3002",
      "BUILD_SUMMARY"
    );
  }
}


async function runPreviewRealWrite(request: Request) {
  const denied = await gateResponse(request);
  if (denied) return denied;

  let realDryRunModule: typeof import("@/lib/matching/real-dry-run");
  let payloadModule: typeof import("@/lib/matching/match-payload");
  let reviewModule: typeof import("@/lib/matching/prewrite-review");

  try {
    [realDryRunModule, payloadModule, reviewModule] = await Promise.all([
      import("@/lib/matching/real-dry-run"),
      import("@/lib/matching/match-payload"),
      import("@/lib/matching/prewrite-review")
    ]);
  } catch {
    return failure(
      "PREVIEW_REAL_WRITE_IMPORT_FAILED",
      "?????????????????",
      "IMPORT_PREVIEW_REAL_WRITE"
    );
  }

  try {
    const result = await realDryRunModule.runRealCandidateDryRunForPreview();

    if (!result.ok) {
      return failure(
        result.code,
        result.message,
        result.safeStage,
        result.code === "PRIVILEGED_ENV_NOT_CONFIGURED" ? 503 : 500,
        result.safeHint
      );
    }

    const payloads = payloadModule.buildMatchInsertPayloads(result.data.drafts, {
      weekKey: "preview-real-write",
      status: "active",
      oppositeGenderHardFilterVerified: true,
      currentRelationshipGoalHardFilterVerified: true,
      relationshipGoalByUserId: result.data.relationshipGoalByUserId
    });
    const review = reviewModule.reviewMatchPayloadsBeforeWrite(payloads);
    const genderIssueCount = payloads.filter((payload) => !payloadModule.payloadHasConfirmedOppositeGender(payload, result.data.genderByUserId)).length;
    const relationshipGoalIssueCount = payloads.filter((payload) => !payloadModule.payloadHasSameCurrentRelationshipGoal(payload, result.data.relationshipGoalByUserId)).length;
    const previousPairConflictCount = payloads.filter((payload) => payloadModule.payloadHasPreviousPair(payload, result.data.previousPairKeys)).length;
    const issueCounts = {
      ...review.issueCounts,
      ...(genderIssueCount > 0 ? { OPPOSITE_GENDER_NOT_CONFIRMED: genderIssueCount } : {}),
      ...(relationshipGoalIssueCount > 0 ? { CURRENT_RELATIONSHIP_GOAL_NOT_CONFIRMED: relationshipGoalIssueCount } : {}),
      ...(previousPairConflictCount > 0 ? { PREVIOUS_PAIR_EXISTS: previousPairConflictCount } : {})
    };
    const reviewPassed = review.ok && genderIssueCount === 0 && relationshipGoalIssueCount === 0 && previousPairConflictCount === 0;
    const summary = result.data.summary;

    return NextResponse.json({
      ok: true,
      mode: "preview-real-write",
      oppositeGenderHardFilter: true,
      currentRelationshipGoalHardFilter: true,
      summary: {
        totalProfiles: summary.totalProfiles,
        completeProfiles: summary.completeProfiles,
        eligibleProfileCount: summary.eligibleProfileCount,
        eligibleUsers: summary.eligibleUsers,
        weekKey: summary.weekKey,
        generatedDraftCount: summary.generatedDraftCount,
        relationshipGoalField: summary.relationshipGoalField,
        allowedRelationshipGoals: summary.allowedRelationshipGoals,
        excludedByIncompleteRelationshipGoalCount: summary.excludedByIncompleteRelationshipGoalCount,
        excludedByRelationshipGoalCount: summary.excludedByRelationshipGoalCount,
        configuredUserExclusionEnabled: summary.configuredUserExclusionEnabled,
        excludedByConfiguredUserCount: summary.excludedByConfiguredUserCount,
        activeMatchConflictUserCount: summary.activeMatchConflictUserCount,
        excludedByActiveMatchUserCount: summary.excludedByActiveMatchUserCount,
        excludedByWeeklyUserCount: summary.excludedByWeeklyUserCount,
        excludedByReportPairCount: summary.excludedByReportPairCount,
        excludedByGenderCount: summary.excludedByGenderCount,
        excludedByPairRuleCount: summary.excludedByPairRuleCount,
        payloadCount: payloads.length,
        relationshipGoalIssueCount,
        previousPairConflictCount,
        reviewPassed,
        issueCounts,
        scoreRange: summary.scoreRange,
        sampleReasons: summary.sampleReasons.slice(0, 3),
        nextAction: "commit-real remains disabled"
      }
    });
  } catch {
    return failure(
      "MATCH_GENERATION_INTERNAL_ERROR",
      "?????????????????",
      "BUILD_PREVIEW_REAL_WRITE"
    );
  }
}


async function runCommitReal(request: Request, body: ParsedBody) {
  if (process.env.MATCH_WRITE_COMMIT_ENABLED !== "true") {
    return commitDisabledResponse();
  }

  const denied = await gateResponse(request);
  if (denied) return denied;

  let realDryRunModule: typeof import("@/lib/matching/real-dry-run");
  let payloadModule: typeof import("@/lib/matching/match-payload");
  let reviewModule: typeof import("@/lib/matching/prewrite-review");
  let commitModule: typeof import("@/lib/matching/commit-real-write");

  try {
    [realDryRunModule, payloadModule, reviewModule, commitModule] = await Promise.all([
      import("@/lib/matching/real-dry-run"),
      import("@/lib/matching/match-payload"),
      import("@/lib/matching/prewrite-review"),
      import("@/lib/matching/commit-real-write")
    ]);
  } catch {
    return failure("MATCH_WRITE_IMPORT_FAILED", "Single synthetic match write is not ready.", "IMPORT_COMMIT_REAL");
  }

  if (confirmationFromBody(body) !== commitModule.SINGLE_SYNTHETIC_MATCH_CONFIRMATION) {
    return failure("MATCH_WRITE_CONFIRMATION_REQUIRED", "Single synthetic match write requires explicit confirmation.", "VERIFY_WRITE_CONFIRMATION", 403);
  }

  const allowed = commitModule.parseAllowedTestUserIds(process.env.MATCH_WRITE_ALLOWED_TEST_USER_IDS);
  if (!allowed.ok) {
    return failure(allowed.code, allowed.message, "VERIFY_ALLOWED_TEST_PAIR", 403);
  }

  try {
    const result = await realDryRunModule.runRealCandidateDryRunForPreview();
    if (!result.ok) {
      return failure(
        result.code,
        result.message,
        result.safeStage,
        result.code === "PRIVILEGED_ENV_NOT_CONFIGURED" ? 503 : 500,
        result.safeHint
      );
    }

    const summary = result.data.summary;
    if (summary.generatedDraftCount !== 1) {
      return failure("MATCH_WRITE_DRAFT_COUNT_NOT_ONE", "Single synthetic match write requires exactly one generated draft.", "VERIFY_DRAFT_COUNT", 409);
    }



    const payloads = payloadModule.buildMatchInsertPayloads(result.data.drafts, {
      weekKey: `single-synthetic-test-${new Date().toISOString().slice(0, 10)}`,
      status: "active",
      oppositeGenderHardFilterVerified: true,
      currentRelationshipGoalHardFilterVerified: true,
      relationshipGoalByUserId: result.data.relationshipGoalByUserId
    });

    if (payloads.length !== 1) {
      return failure("MATCH_WRITE_PAYLOAD_COUNT_NOT_ONE", "Single synthetic match write requires exactly one payload.", "VERIFY_PAYLOAD_COUNT", 409);
    }

    const previousPairConflictCount = payloads.filter((payload) => payloadModule.payloadHasPreviousPair(payload, result.data.previousPairKeys)).length;
    if (previousPairConflictCount > 0) {
      return failure("MATCH_WRITE_PREVIOUS_PAIR_EXISTS", "Single synthetic match write requires no previous pair.", "VERIFY_PREVIOUS_PAIR", 409);
    }

    const review = reviewModule.reviewMatchPayloadsBeforeWrite(payloads);
    if (!review.ok) {
      return failure("MATCH_WRITE_PREWRITE_REVIEW_FAILED", "Single synthetic match write did not pass prewrite review.", "VERIFY_PREWRITE_REVIEW", 409);
    }

    const payload = payloads[0];
    if (!payloadModule.payloadHasConfirmedOppositeGender(payload, result.data.genderByUserId)) {
      return failure("MATCH_WRITE_OPPOSITE_GENDER_NOT_CONFIRMED", "Single synthetic match write requires an opposite-gender pair.", "VERIFY_OPPOSITE_GENDER", 409);
    }

    if (!payloadModule.payloadHasSameCurrentRelationshipGoal(payload, result.data.relationshipGoalByUserId)) {
      return failure(
        "MATCH_WRITE_CURRENT_RELATIONSHIP_GOAL_NOT_CONFIRMED",
        "Single synthetic match write requires the same current relationship goal.",
        "VERIFY_CURRENT_RELATIONSHIP_GOAL",
        409
      );
    }

    if (!commitModule.payloadMatchesAllowedTestPair(payload, allowed.ids)) {
      return failure("MATCH_WRITE_PAIR_NOT_ALLOWED", "Single synthetic match write is limited to the allowed test pair.", "VERIFY_ALLOWED_TEST_PAIR", 403);
    }

    const writeResult = await commitModule.commitSingleSyntheticMatchWrite(payload, allowed.ids, result.data.genderByUserId, result.data.relationshipGoalByUserId);
    if (!writeResult.ok) {
      return failure(
        writeResult.code,
        writeResult.message,
        "COMMIT_SINGLE_SYNTHETIC_MATCH",
        500,
        undefined,
        writeResult.dbCode,
        writeResult.dbHint
      );
    }

    return NextResponse.json({
      ok: true,
      mode: "commit-real",
      insertedCount: writeResult.insertedCount,
      verificationCount: writeResult.verificationCount,
      status: "active",
      oppositeGenderHardFilter: true,
      nextAction: "disable MATCH_WRITE_COMMIT_ENABLED immediately"
    });
  } catch {
    return failure("MATCH_WRITE_INTERNAL_ERROR", "Single synthetic match write failed safely.", "COMMIT_REAL_OUTER_CATCH");
  }
}

async function handlePost(request: Request) {
  const parsed = await readBody(request);
  if (!parsed.ok) {
    return failure(parsed.code, parsed.message, parsed.safeStage, 400);
  }

  const mode = modeFromBody(parsed.body);

  if (mode === "dry-run-fixture") {
    return runFixtureDryRun(request);
  }

  if (mode === "dry-run-real") {
    return runRealDryRun(request);
  }

  if (mode === "preview-real-write") {
    return runPreviewRealWrite(request);
  }

  if (mode === "commit-real") {
    // Phase M-1 adds the future single synthetic test write path, but it stays
    // disabled unless every gate from MATCH_PHASE_M_WRITE_CONFIRMATION_PLAN.md
    // passes: explicit enable flag, allowed two-test-user list, confirmation
    // phrase, one generated draft, one reviewed payload, no previous pair, and
    // the opposite-gender hard filter verified again.
    return runCommitReal(request, parsed.body);
  }

  return NextResponse.json(MATCH_GENERATION_PLACEHOLDER_RESPONSE, { status: 501 });
}

export async function POST(request: Request) {
  try {
    return await handlePost(request);
  } catch {
    return NextResponse.json(INTERNAL_ERROR_RESPONSE, { status: 500 });
  }
}
