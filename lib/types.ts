export type Gender = "男" | "女";

export type UserStatus =
  | "unverified_email"
  | "incomplete_profile"
  | "needs_mbti"
  | "needs_preferences"
  | "active"
  | "paused"
  | "matched"
  | "continuing"
  | "banned";

export type UserRole = "user" | "admin";

export type MatchStatus = "active" | "continuing" | "ended" | "blocked" | "reported";

export type MatchDecision = "undecided" | "continue" | "stop";

export type RelationshipGoal = "明确想找恋爱对象" | "顺其自然，合适再发展" | "只想认识朋友，暂不考虑恋爱";

export interface User {
  id: string;
  email: string;
  emailDomain: string;
  emailVerified: boolean;
  role: UserRole;
  status: UserStatus;
  createdAt: string;
  updatedAt: string;
}

export interface Profile {
  userId: string;
  nickname: string;
  gender: Gender;
  age: number;
  college: string;
  grade: string;
  height?: number;
  weight?: number;
  bio?: string;
  relationshipGoal: RelationshipGoal;
  interests: string[];
  campusScenePreferences: string[];
  activityPreferences: string[];
  avatarPath?: string | null;
  avatarUrl?: string;
  photoPath?: string | null;
  photoUrl?: string;
  photoVisible: boolean;
  contactVisibleAfterMutualConsent: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface MbtiResult {
  userId: string;
  type: string;
  eScore: number;
  iScore: number;
  sScore: number;
  nScore: number;
  tScore: number;
  fScore: number;
  jScore: number;
  pScore: number;
  answers: Record<string, "A" | "B">;
  createdAt: string;
  updatedAt: string;
}

export interface Preferences {
  userId: string;
  targetGender: Gender | "不限";
  minAge: number;
  maxAge: number;
  minHeight?: number;
  maxHeight?: number;
  acceptDifferentCollege: boolean;
  preferHasPhoto: boolean;
  acceptSameGrade: boolean;
  preferredInterests: string[];
  preferredCampusScenes: string[];
  preferredActivities: string[];
  relationshipGoalPreference: RelationshipGoal[];
  idealPartnerDescription?: string;
  createdAt: string;
  updatedAt: string;
}

export interface MatchRecord {
  id: string;
  userAId: string;
  userBId: string;
  weekStart: string;
  score: number;
  reasons: string[];
  status: MatchStatus;
  userADecision: MatchDecision;
  userBDecision: MatchDecision;
  contactRequesterAgreed: boolean;
  contactReceiverAgreed: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface TrustBadge {
  label: string;
  tone: "good" | "info" | "muted";
}

export interface MatchCandidate {
  user: User;
  profile: Profile;
  mbtiResult?: MbtiResult;
  preferences: Preferences;
  openingLine?: string;
}

export interface MatchScore {
  candidate: MatchCandidate;
  score: number;
  reasons: string[];
  excludedReason?: string;
}
