import type {
  BuildMatchingUserInputParams,
  MatchingMbtiResult,
  MatchingPreferences,
  MatchingProfile,
  MatchingUserInput,
  MbtiResultRow,
  PreferencesRow,
  ProfileRow
} from "./types";

function text(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function optionalText(value: unknown) {
  const normalized = text(value);
  return normalized.length > 0 ? normalized : null;
}

function optionalNumber(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function optionalBoolean(value: unknown) {
  return typeof value === "boolean" ? value : null;
}

function stringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string" && item.trim().length > 0).map((item) => item.trim());
}

function firstNonEmptyArray(...values: unknown[]) {
  for (const value of values) {
    const items = stringArray(value);
    if (items.length > 0) return items;
  }
  return [];
}

function stringOrStringArray(value: unknown): string | string[] | null {
  const items = stringArray(value);
  if (items.length > 0) return items;
  return optionalText(value);
}

export function mapProfileRowToMatchingProfile(row?: ProfileRow | null): MatchingProfile {
  return {
    userId: optionalText(row?.user_id) ?? undefined,
    gender: optionalText(row?.gender),
    grade: optionalText(row?.grade),
    college: optionalText(row?.college),
    heightCm: optionalNumber(row?.height_cm),
    interests: stringArray(row?.interests),
    campusScenePreferences: stringArray(row?.campus_scene_preferences),
    activityPreferences: stringArray(row?.activity_preferences),
    relationshipGoal: optionalText(row?.relationship_goal),
    selfDescription: optionalText(row?.self_description),
    idealPartnerDescription: optionalText(row?.ideal_partner_description),
    photoVisible: optionalBoolean(row?.photo_visible),
    profileCompletedAt: optionalText(row?.profile_completed_at)
  };
}

export function mapMbtiRowToMatchingMbtiResult(row?: MbtiResultRow | null): MatchingMbtiResult | null {
  if (!row) return null;

  return {
    type: optionalText(row.mbti_type),
    eScore: optionalNumber(row.e_score),
    iScore: optionalNumber(row.i_score),
    sScore: optionalNumber(row.s_score),
    nScore: optionalNumber(row.n_score),
    tScore: optionalNumber(row.t_score),
    fScore: optionalNumber(row.f_score),
    jScore: optionalNumber(row.j_score),
    pScore: optionalNumber(row.p_score)
  };
}

export function mapPreferenceRowToMatchingPreferences(row?: PreferencesRow | null): MatchingPreferences | null {
  if (!row) return null;

  const preferredScenes = firstNonEmptyArray(row.preferred_scenes, row.preferred_campus_scenes, row.meeting_preference);
  const preferredActivities = firstNonEmptyArray(row.preferred_activities, row.chat_pace);

  return {
    preferredGender: optionalText(row.preferred_gender),
    preferredGrades: stringArray(row.preferred_grades),
    preferredColleges: stringArray(row.preferred_colleges),
    minHeightCm: optionalNumber(row.min_height_cm),
    maxHeightCm: optionalNumber(row.max_height_cm),
    acceptDifferentCollege: optionalBoolean(row.accept_different_college),
    acceptSameGrade: optionalBoolean(row.accept_same_grade),
    preferHasPhoto: optionalBoolean(row.prefer_has_photo),
    relationshipGoal: stringOrStringArray(row.relationship_goal),
    relationshipGoalPreference: stringArray(row.relationship_goal),
    chatPace: stringArray(row.chat_pace),
    meetingPreference: stringArray(row.meeting_preference),
    preferredInterests: firstNonEmptyArray(row.preferred_interests, row.interest_tags),
    preferredCampusScenes: preferredScenes,
    preferredActivities,
    idealPartnerDescription: optionalText(row.ideal_partner_description)
  };
}

export function buildMatchingUserInput(params: BuildMatchingUserInputParams): MatchingUserInput {
  const profile = mapProfileRowToMatchingProfile(params.profile);
  const profileCompleted = params.profileCompleted ?? Boolean(profile.profileCompletedAt);

  return {
    id: text(params.userId) || text(params.profile?.user_id),
    status: params.status ?? "active",
    paused: params.paused ?? params.status === "paused",
    profileCompleted,
    profile,
    mbtiResult: mapMbtiRowToMatchingMbtiResult(params.mbtiResult),
    preferences: mapPreferenceRowToMatchingPreferences(params.preferences),
    blockedUserIds: params.blockedUserIds ?? [],
    blockedByUserIds: params.blockedByUserIds ?? [],
    previousMatchUserIds: params.previousMatchUserIds ?? [],
    excludedPairUserIds: params.excludedPairUserIds ?? []
  };
}
