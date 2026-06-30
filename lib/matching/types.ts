export type MatchingUserStatus = "active" | "paused" | "banned" | "continuing" | "matched" | string;
export type MatchingGender = "male" | "female";

export interface MatchingProfile {
  userId?: string;
  gender?: string | null;
  grade?: string | null;
  college?: string | null;
  heightCm?: number | null;
  interests?: string[] | null;
  campusScenePreferences?: string[] | null;
  activityPreferences?: string[] | null;
  relationshipGoal?: string | null;
  selfDescription?: string | null;
  idealPartnerDescription?: string | null;
  photoVisible?: boolean | null;
  profileCompletedAt?: string | null;
}

export interface MatchingMbtiResult {
  type?: string | null;
  eScore?: number | null;
  iScore?: number | null;
  sScore?: number | null;
  nScore?: number | null;
  tScore?: number | null;
  fScore?: number | null;
  jScore?: number | null;
  pScore?: number | null;
}

export interface MatchingPreferences {
  preferredGender?: string | null;
  preferredGrades?: string[] | null;
  preferredColleges?: string[] | null;
  minHeightCm?: number | null;
  maxHeightCm?: number | null;
  acceptDifferentCollege?: boolean | null;
  acceptSameGrade?: boolean | null;
  preferHasPhoto?: boolean | null;
  relationshipGoal?: string | string[] | null;
  relationshipGoalPreference?: string[] | null;
  chatPace?: string[] | null;
  meetingPreference?: string[] | null;
  preferredInterests?: string[] | null;
  preferredCampusScenes?: string[] | null;
  preferredActivities?: string[] | null;
  idealPartnerDescription?: string | null;
}

export interface MatchingUserInput {
  id: string;
  status?: MatchingUserStatus | null;
  paused?: boolean | null;
  profileCompleted?: boolean | null;
  profile: MatchingProfile;
  mbtiResult?: MatchingMbtiResult | null;
  preferences?: MatchingPreferences | null;
  blockedUserIds?: string[] | null;
  blockedByUserIds?: string[] | null;
  previousMatchUserIds?: string[] | null;
  excludedPairUserIds?: string[] | null;
}

export interface MatchScoreResult {
  eligible: boolean;
  score: number;
  reasons: string[];
  hardBlockReasons: string[];
}

export interface RankedCandidate {
  candidate: MatchingUserInput;
  result: MatchScoreResult;
}

export interface ProfileRow {
  user_id?: string | null;
  email?: string | null;
  gender?: string | null;
  grade?: string | null;
  college?: string | null;
  major?: string | null;
  hometown?: string | null;
  height_cm?: number | null;
  interests?: unknown;
  campus_scene_preferences?: unknown;
  activity_preferences?: unknown;
  relationship_goal?: string | null;
  self_description?: string | null;
  ideal_partner_description?: string | null;
  photo_visible?: boolean | null;
  profile_completed_at?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface MbtiResultRow {
  user_id?: string | null;
  mbti_type?: string | null;
  e_score?: number | null;
  i_score?: number | null;
  s_score?: number | null;
  n_score?: number | null;
  t_score?: number | null;
  f_score?: number | null;
  j_score?: number | null;
  p_score?: number | null;
  completed_at?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface PreferencesRow {
  user_id?: string | null;
  preferred_gender?: string | null;
  min_height_cm?: number | null;
  max_height_cm?: number | null;
  preferred_grades?: unknown;
  preferred_colleges?: unknown;
  accept_different_college?: boolean | null;
  accept_same_grade?: boolean | null;
  prefer_has_photo?: boolean | null;
  relationship_goal?: unknown;
  chat_pace?: unknown;
  meeting_preference?: unknown;
  dealbreakers?: unknown;
  preferred_interests?: unknown;
  preferred_scenes?: unknown;
  preferred_activities?: unknown;
  interest_tags?: unknown;
  preferred_campus_scenes?: unknown;
  ideal_partner_description?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface BuildMatchingUserInputParams {
  userId?: string | null;
  status?: MatchingUserStatus | null;
  paused?: boolean | null;
  profileCompleted?: boolean | null;
  profile?: ProfileRow | null;
  mbtiResult?: MbtiResultRow | null;
  preferences?: PreferencesRow | null;
  blockedUserIds?: string[] | null;
  blockedByUserIds?: string[] | null;
  previousMatchUserIds?: string[] | null;
  excludedPairUserIds?: string[] | null;
}
export interface MatchGenerationOptions {
  weekKey?: string;
  generatedAt?: string;
  maxMatchesPerUser?: number;
  minScore?: number;
}

export interface MatchGenerationPrefilterSummary {
  oppositeGenderOnly: true;
  currentRelationshipGoalHardFilter: true;
  totalPairCount: number;
  scoredPairCount: number;
  excludedByGenderCount: number;
  excludedByPairRuleCount: number;
  excludedByRelationshipGoalCount: number;
  excludedByIncompleteRelationshipGoalCount: number;
}

export interface MatchDraft {
  userAId: string;
  userBId: string;
  score: number;
  reasons: string[];
  weekKey?: string;
  generatedAt?: string;
}

export interface SkippedMatchDraft {
  userAId: string;
  userBId: string;
  blockedReasons: string[];
}

export interface MatchGenerationResult {
  drafts: MatchDraft[];
  skipped: SkippedMatchDraft[];
  prefilterSummary?: MatchGenerationPrefilterSummary;
}
