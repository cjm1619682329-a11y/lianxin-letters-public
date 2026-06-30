import { buildMatchingUserInput } from "@/lib/matching/db-adapter";
import { getConfiguredExcludedUserIds, hasConfiguredUserExclusions, isUserIdConfiguredExcluded } from "@/lib/matching/excluded-users";
import { normalizeMatchingGender } from "@/lib/matching/gender";
import { generateMatchDrafts } from "@/lib/matching/generator";
import { getCurrentMatchingWeek, isInCurrentMatchingWeek } from "@/lib/matching/matching-week";
import {
  CURRENT_RELATIONSHIP_GOAL_DB_FIELD,
  CURRENT_RELATIONSHIP_GOALS,
  hasCompleteCurrentRelationshipGoalValue,
  normalizeCurrentRelationshipGoal
} from "@/lib/matching/relationship-goal";
import type { MatchDraft, MatchGenerationOptions, MatchingGender, MatchingUserInput, MbtiResultRow, PreferencesRow, ProfileRow } from "@/lib/matching/types";
import { createPrivilegedSupabaseServerClient } from "@/lib/supabase/privileged-server";

interface BlockRow {
  blocker_id?: string | null;
  blocked_user_id?: string | null;
}

interface MatchPauseRow {
  user_id?: string | null;
  paused_until?: string | null;
}

interface MatchRow {
  user_a_id?: string | null;
  user_b_id?: string | null;
  status?: string | null;
  week_key?: string | null;
  created_at?: string | null;
}

interface ReportRow {
  reporter_id?: string | null;
  reported_user_id?: string | null;
  status?: string | null;
}

interface DryRunPool {
  profiles: ProfileRow[];
  mbtiResults: MbtiResultRow[];
  preferences: PreferencesRow[];
  blocks: BlockRow[];
  pauses: MatchPauseRow[];
  matches: MatchRow[];
  reports: ReportRow[];
}

export interface DryRunFailure {
  ok: false;
  code: string;
  message: string;
  safeStage: string;
  safeHint?: string;
}

export interface RealDryRunSummary {
  totalProfiles: number;
  completeProfiles: number;
  eligibleProfileCount: number;
  eligibleUsers: number;
  pausedUsers: number;
  blockedPairs: number;
  previousMatchPairs: number;
  weekKey: string;
  generatedDraftCount: number;
  oppositeGenderHardFilter: true;
  currentRelationshipGoalHardFilter: true;
  relationshipGoalField: typeof CURRENT_RELATIONSHIP_GOAL_DB_FIELD;
  allowedRelationshipGoals: string[];
  configuredUserExclusionEnabled: boolean;
  excludedByConfiguredUserCount: number;
  activeMatchConflictUserCount: number;
  excludedByActiveMatchUserCount: number;
  excludedByWeeklyUserCount: number;
  excludedByIncompleteRelationshipGoalCount: number;
  excludedByRelationshipGoalCount: number;
  excludedByReportPairCount: number;
  excludedByGenderCount: number;
  excludedByPairRuleCount: number;
  issueCounts: Record<string, number>;
  scoreRange: { min: number | null; max: number | null };
  sampleReasons: string[];
  hardBlockSummary: Record<string, number>;
  drafts: Array<{
    pair: string;
    score: number;
    reasons: string[];
  }>;
}

export interface RealDryRunPreviewData {
  summary: RealDryRunSummary;
  drafts: MatchDraft[];
  genderByUserId: Record<string, MatchingGender>;
  relationshipGoalByUserId: Record<string, string>;
  activeMatchedUserIds: string[];
  weeklyMatchedUserIds: string[];
  previousPairKeys: string[];
}

function asArray<T>(value: T[] | null) {
  return Array.isArray(value) ? value : [];
}

function isActivePause(row: MatchPauseRow) {
  if (!row.user_id) return false;
  if (!row.paused_until) return true;
  const timestamp = Date.parse(row.paused_until);
  return Number.isNaN(timestamp) || timestamp > Date.now();
}

function isActiveMatch(row: MatchRow) {
  return row.status === "active";
}

function isCurrentWeekMatch(row: MatchRow, weekKey: string) {
  return row.week_key === weekKey || isInCurrentMatchingWeek(row.created_at);
}

function isBlockingReport(row: ReportRow) {
  return !row.status || row.status === "open";
}

function pairKey(left?: string | null, right?: string | null) {
  if (!left || !right || left === right) return null;
  return [left, right].sort().join("::");
}

function pushUnique(map: Map<string, Set<string>>, key: string | null | undefined, value: string | null | undefined) {
  if (!key || !value) return;
  const set = map.get(key) ?? new Set<string>();
  set.add(value);
  map.set(key, set);
}

function failure(code: string, message: string, safeStage: string, safeHint?: string): DryRunFailure {
  return safeHint ? { ok: false, code, message, safeStage, safeHint } : { ok: false, code, message, safeStage };
}

function isDryRunFailure<T>(value: T | DryRunFailure): value is DryRunFailure {
  return typeof value === "object" && value !== null && "ok" in value && value.ok === false;
}

async function readTable<T>(
  query: PromiseLike<{ data: T[] | null; error: unknown }>,
  code: string,
  message: string,
  safeStage: string,
  safeHint?: string
) {
  try {
    const { data, error } = await query;
    if (error) return failure(code, message, safeStage, safeHint);
    return { ok: true as const, data: asArray(data) };
  } catch {
    return failure(code, message, safeStage, safeHint);
  }
}

export async function loadCandidatePoolForDryRun() {
  const client = createPrivilegedSupabaseServerClient();
  if (!client.ok) return failure(client.code, client.message, "INIT_PRIVILEGED_CLIENT");

  const profiles = await readTable<ProfileRow>(
    client.supabase
      .from("profiles")
      .select(
        "user_id,gender,grade,college,major,hometown,height_cm,interests,campus_scene_preferences,activity_preferences,relationship_goal,self_description,ideal_partner_description,profile_completed_at,created_at,updated_at"
      ),
    "REAL_DRY_RUN_READ_PROFILES_FAILED",
    "\u8bfb\u53d6 profiles \u5019\u9009\u8d44\u6599\u5931\u8d25\u3002",
    "READ_PROFILES",
    "PROFILE_COLUMNS_OR_PERMISSION_CHECK_NEEDED"
  );
  if (!profiles.ok) return profiles;

  const mbtiResults = await readTable<MbtiResultRow>(
    client.supabase
      .from("mbti_results")
      .select("user_id,mbti_type,e_score,i_score,s_score,n_score,t_score,f_score,j_score,p_score,completed_at"),
    "REAL_DRY_RUN_READ_MBTI_FAILED",
    "\u8bfb\u53d6 mbti_results \u5931\u8d25\u3002",
    "READ_MBTI"
  );
  if (!mbtiResults.ok) return mbtiResults;

  const preferences = await readTable<PreferencesRow>(
    client.supabase
      .from("preferences")
      .select(
        "user_id,preferred_gender,min_height_cm,max_height_cm,preferred_grades,preferred_colleges,accept_different_college,accept_same_grade,prefer_has_photo,relationship_goal,chat_pace,meeting_preference,dealbreakers,ideal_partner_description"
      ),
    "REAL_DRY_RUN_READ_PREFERENCES_FAILED",
    "\u8bfb\u53d6 preferences \u5931\u8d25\u3002",
    "READ_PREFERENCES"
  );
  if (!preferences.ok) return preferences;

  const blocks = await readTable<BlockRow>(
    client.supabase.from("blocks").select("blocker_id,blocked_user_id"),
    "REAL_DRY_RUN_READ_BLOCKS_FAILED",
    "\u8bfb\u53d6 blocks \u5931\u8d25\u3002",
    "READ_BLOCKS"
  );
  if (!blocks.ok) return blocks;

  const pauses = await readTable<MatchPauseRow>(
    client.supabase.from("match_pauses").select("user_id,paused_until"),
    "REAL_DRY_RUN_READ_MATCH_PAUSES_FAILED",
    "\u8bfb\u53d6 match_pauses \u5931\u8d25\u3002",
    "READ_MATCH_PAUSES"
  );
  if (!pauses.ok) return pauses;

  const matches = await readTable<MatchRow>(
    client.supabase.from("matches").select("user_a_id,user_b_id,status,week_key,created_at"),
    "REAL_DRY_RUN_READ_MATCHES_FAILED",
    "\u8bfb\u53d6 matches \u5386\u53f2\u8bb0\u5f55\u5931\u8d25\u3002",
    "READ_MATCHES"
  );
  if (!matches.ok) return matches;

  const reports = await readTable<ReportRow>(
    client.supabase.from("reports").select("reporter_id,reported_user_id,status"),
    "REAL_DRY_RUN_READ_REPORTS_FAILED",
    "\u8bfb\u53d6 reports \u5b89\u5168\u8bb0\u5f55\u5931\u8d25\u3002",
    "READ_REPORTS"
  );
  if (!reports.ok) return reports;

  return {
    ok: true as const,
    data: {
      profiles: profiles.data,
      mbtiResults: mbtiResults.data,
      preferences: preferences.data,
      blocks: blocks.data,
      pauses: pauses.data,
      matches: matches.data,
      reports: reports.data
    }
  };
}

function buildRealDryRunData(pool: DryRunPool): RealDryRunPreviewData | DryRunFailure {
  try {
    const currentWeek = getCurrentMatchingWeek();
    const configuredExcludedUserIds = getConfiguredExcludedUserIds();
    const configuredUserExclusionEnabled = hasConfiguredUserExclusions(configuredExcludedUserIds);
    const configuredFilteredProfiles = pool.profiles.filter((profile) => !isUserIdConfiguredExcluded(profile.user_id, configuredExcludedUserIds));
    const excludedByConfiguredUserCount = pool.profiles.length - configuredFilteredProfiles.length;
    const mbtiByUser = new Map(pool.mbtiResults.map((row) => [row.user_id, row]));
    const preferencesByUser = new Map(pool.preferences.map((row) => [row.user_id, row]));
    const activePausedUserIds = new Set(pool.pauses.filter(isActivePause).map((row) => row.user_id).filter(Boolean) as string[]);
    const activeMatchUserIds = new Set(
      pool.matches
        .filter(isActiveMatch)
        .flatMap((row) => [row.user_a_id, row.user_b_id])
        .filter(Boolean) as string[]
    );
    const profilesWithoutActiveMatches = configuredFilteredProfiles.filter((profile) => !profile.user_id || !activeMatchUserIds.has(profile.user_id));
    const activeMatchConflictUserCount = configuredFilteredProfiles.length - profilesWithoutActiveMatches.length;
    const weeklyMatchedUserIds = new Set(
      pool.matches
        .filter((match) => isCurrentWeekMatch(match, currentWeek.weekKey))
        .flatMap((row) => [row.user_a_id, row.user_b_id])
        .filter(Boolean) as string[]
    );
    const profilesWithoutWeeklyMatches = profilesWithoutActiveMatches.filter((profile) => !profile.user_id || !weeklyMatchedUserIds.has(profile.user_id));
    const excludedByWeeklyUserCount = profilesWithoutActiveMatches.length - profilesWithoutWeeklyMatches.length;
    const candidateProfiles = profilesWithoutWeeklyMatches.filter((profile) => hasCompleteCurrentRelationshipGoalValue(profile.relationship_goal));
    const excludedByIncompleteRelationshipGoalProfileCount = profilesWithoutWeeklyMatches.length - candidateProfiles.length;
    const blockedByUser = new Map<string, Set<string>>();
    const blockedForUser = new Map<string, Set<string>>();
    const previousMatchesByUser = new Map<string, Set<string>>();
    const reportedPairByUser = new Map<string, Set<string>>();
    const previousPairs = new Set<string>();
    const reportPairs = new Set<string>();
    const blockPairs = new Set<string>();

    for (const block of pool.blocks) {
      pushUnique(blockedByUser, block.blocker_id, block.blocked_user_id);
      pushUnique(blockedForUser, block.blocked_user_id, block.blocker_id);
      const key = pairKey(block.blocker_id, block.blocked_user_id);
      if (key) blockPairs.add(key);
    }

    for (const match of pool.matches) {
      const key = pairKey(match.user_a_id, match.user_b_id);
      if (!key) continue;
      previousPairs.add(key);
      pushUnique(previousMatchesByUser, match.user_a_id, match.user_b_id);
      pushUnique(previousMatchesByUser, match.user_b_id, match.user_a_id);
    }

    for (const report of pool.reports) {
      if (!isBlockingReport(report)) continue;
      const key = pairKey(report.reporter_id, report.reported_user_id);
      if (!key) continue;
      reportPairs.add(key);
      pushUnique(reportedPairByUser, report.reporter_id, report.reported_user_id);
      pushUnique(reportedPairByUser, report.reported_user_id, report.reporter_id);
    }

    const users: MatchingUserInput[] = candidateProfiles.map((profile) => {
      const userId = profile.user_id ?? "";
      return buildMatchingUserInput({
        userId,
        profile,
        mbtiResult: mbtiByUser.get(userId),
        preferences: preferencesByUser.get(userId),
        paused: activePausedUserIds.has(userId),
        status: activePausedUserIds.has(userId) ? "paused" : "active",
        blockedUserIds: [...(blockedByUser.get(userId) ?? new Set<string>())],
        blockedByUserIds: [...(blockedForUser.get(userId) ?? new Set<string>())],
        previousMatchUserIds: [...(previousMatchesByUser.get(userId) ?? new Set<string>())],
        excludedPairUserIds: [...(reportedPairByUser.get(userId) ?? new Set<string>())]
      });
    });

    const genderByUserId = Object.fromEntries(
      users
        .map((user) => [user.id, normalizeMatchingGender(user.profile.gender)] as const)
        .filter((entry): entry is readonly [string, MatchingGender] => Boolean(entry[0] && entry[1]))
    );
    const relationshipGoalByUserId: Record<string, string> = {};
    for (const user of users) {
      const goal = normalizeCurrentRelationshipGoal(user.profile.relationshipGoal);
      if (user.id && goal) relationshipGoalByUserId[user.id] = goal;
    }
    const eligibleProfileCount = users.filter((user) =>
      Boolean(user.profileCompleted && !user.paused && genderByUserId[user.id] && relationshipGoalByUserId[user.id])
    ).length;

    let result: ReturnType<typeof generateMatchDrafts>;
    try {
      result = generateMatchDrafts(users, {
        weekKey: currentWeek.weekKey,
        maxMatchesPerUser: 1,
        minScore: 1,
        generatedAt: new Date().toISOString()
      } satisfies MatchGenerationOptions);
    } catch {
      return failure("REAL_DRY_RUN_GENERATION_FAILED", "\u751f\u6210 dry-run \u5339\u914d\u8349\u6848\u5931\u8d25\u3002", "GENERATE_DRAFTS");
    }

    const scores = result.drafts.map((draft) => draft.score);
    const reasonCounts = new Map<string, number>();
    for (const item of result.skipped) {
      for (const reason of item.blockedReasons) {
        reasonCounts.set(reason, (reasonCounts.get(reason) ?? 0) + 1);
      }
    }

    const sampleReasons = [...new Set(result.drafts.flatMap((draft) => draft.reasons))].slice(0, 5);
    const excludedByGenderCount = result.prefilterSummary?.excludedByGenderCount ?? 0;
    const excludedByPairRuleCount = result.prefilterSummary?.excludedByPairRuleCount ?? 0;
    const excludedByRelationshipGoalCount = result.prefilterSummary?.excludedByRelationshipGoalCount ?? 0;
    const excludedByIncompleteRelationshipGoalCount =
      excludedByIncompleteRelationshipGoalProfileCount + (result.prefilterSummary?.excludedByIncompleteRelationshipGoalCount ?? 0);
    const otherHardBlockCount =
      result.skipped.length -
      excludedByGenderCount -
      excludedByPairRuleCount -
      excludedByRelationshipGoalCount -
      (result.prefilterSummary?.excludedByIncompleteRelationshipGoalCount ?? 0);
    const issueCounts = {
      ...(activeMatchConflictUserCount > 0 ? { ACTIVE_MATCH_CONFLICT_USER_EXCLUDED: activeMatchConflictUserCount } : {}),
      ...(excludedByWeeklyUserCount > 0 ? { WEEKLY_MATCH_USER_EXCLUDED: excludedByWeeklyUserCount } : {}),
      ...(excludedByIncompleteRelationshipGoalCount > 0 ? { CURRENT_RELATIONSHIP_GOAL_INCOMPLETE_PROFILE_EXCLUDED: excludedByIncompleteRelationshipGoalCount } : {}),
      ...(reportPairs.size > 0 ? { REPORT_PAIR_EXCLUDED: reportPairs.size } : {}),
      ...(excludedByPairRuleCount > 0 ? { PAIR_RULE_PREFILTER_EXCLUDED: excludedByPairRuleCount } : {}),
      ...(excludedByGenderCount > 0 ? { OPPOSITE_GENDER_PREFILTER_EXCLUDED: excludedByGenderCount } : {}),
      ...(excludedByRelationshipGoalCount > 0 ? { CURRENT_RELATIONSHIP_GOAL_PREFILTER_EXCLUDED: excludedByRelationshipGoalCount } : {}),
      ...(otherHardBlockCount > 0 ? { OTHER_HARD_BLOCKS: otherHardBlockCount } : {})
    };

    const summary: RealDryRunSummary = {
      totalProfiles: pool.profiles.length,
      completeProfiles: candidateProfiles.filter((profile) => Boolean(profile.profile_completed_at)).length,
      eligibleProfileCount,
      eligibleUsers: users.filter((user) => user.profileCompleted && !user.paused && relationshipGoalByUserId[user.id]).length,
      pausedUsers: activePausedUserIds.size,
      blockedPairs: blockPairs.size,
      previousMatchPairs: previousPairs.size,
      weekKey: currentWeek.weekKey,
      generatedDraftCount: result.drafts.length,
      oppositeGenderHardFilter: true,
      currentRelationshipGoalHardFilter: true,
      relationshipGoalField: CURRENT_RELATIONSHIP_GOAL_DB_FIELD,
      allowedRelationshipGoals: [...CURRENT_RELATIONSHIP_GOALS],
      configuredUserExclusionEnabled,
      excludedByConfiguredUserCount,
      activeMatchConflictUserCount,
      excludedByActiveMatchUserCount: activeMatchConflictUserCount,
      excludedByWeeklyUserCount,
      excludedByIncompleteRelationshipGoalCount,
      excludedByRelationshipGoalCount,
      excludedByReportPairCount: reportPairs.size,
      excludedByGenderCount,
      excludedByPairRuleCount,
      issueCounts,
      scoreRange: {
        min: scores.length > 0 ? Math.min(...scores) : null,
        max: scores.length > 0 ? Math.max(...scores) : null
      },
      sampleReasons,
      hardBlockSummary: Object.fromEntries(reasonCounts.entries()),
      drafts: result.drafts.slice(0, 10).map((draft, index) => ({
        pair: `draft_${index + 1}`,
        score: draft.score,
        reasons: draft.reasons.slice(0, 3)
      }))
    };

    return {
      summary,
      drafts: result.drafts,
      genderByUserId,
      relationshipGoalByUserId,
      activeMatchedUserIds: [...activeMatchUserIds],
      weeklyMatchedUserIds: [...weeklyMatchedUserIds],
      previousPairKeys: [...previousPairs]
    };
  } catch {
    return failure("REAL_DRY_RUN_BUILD_INPUT_FAILED", "\u6784\u5efa dry-run \u5339\u914d\u8f93\u5165\u5931\u8d25\u3002", "BUILD_INPUT");
  }
}

export function buildRealDryRunSummary(pool: DryRunPool): RealDryRunSummary | DryRunFailure {
  const data = buildRealDryRunData(pool);
  if (isDryRunFailure(data)) return data;
  return data.summary;
}

export function buildRealDryRunPreview(pool: DryRunPool): RealDryRunPreviewData | DryRunFailure {
  return buildRealDryRunData(pool);
}

export async function runRealCandidateDryRun(): Promise<{ ok: true; data: RealDryRunSummary } | DryRunFailure> {
  const pool = await loadCandidatePoolForDryRun();
  if (!pool.ok) return pool;

  const summary = buildRealDryRunSummary(pool.data);
  if (isDryRunFailure(summary)) return summary;

  return {
    ok: true as const,
    data: summary
  };
}

export async function runRealCandidateDryRunForPreview(): Promise<{ ok: true; data: RealDryRunPreviewData } | DryRunFailure> {
  const pool = await loadCandidatePoolForDryRun();
  if (!pool.ok) return pool;

  const preview = buildRealDryRunPreview(pool.data);
  if (isDryRunFailure(preview)) return preview;

  return {
    ok: true as const,
    data: preview
  };
}
