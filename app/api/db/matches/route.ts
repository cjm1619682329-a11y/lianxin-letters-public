import { NextResponse } from "next/server";

import { getAuthenticatedSupabaseUser, isUuid, jsonDatabaseError, jsonNoSession } from "@/lib/db/server-utils";
import { normalizeMatchingGender } from "@/lib/matching/gender";
import { normalizeCurrentRelationshipGoal } from "@/lib/matching/relationship-goal";
import { createPrivilegedSupabaseServerClient } from "@/lib/supabase/privileged-server";

type DbRow = Record<string, unknown>;
type MatchRow = {
  id: string;
  week_key?: string | null;
  user_a_id?: string | null;
  user_b_id?: string | null;
  status?: string | null;
  score?: number | null;
  reasons?: unknown;
  created_at?: string | null;
  updated_at?: string | null;
};

function stringValue(value: unknown) {
  return typeof value === "string" ? value : "";
}

function stringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string" && item.trim().length > 0) : [];
}

function optionalNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function completedProfile(row?: DbRow | null) {
  return typeof row?.profile_completed_at === "string" && row.profile_completed_at.trim().length > 0;
}

function getOpponentUserId(match: { user_a_id?: string | null; user_b_id?: string | null }, currentUserId: string) {
  if (match.user_a_id === currentUserId) return match.user_b_id;
  if (match.user_b_id === currentUserId) return match.user_a_id;
  return undefined;
}

function participantIdsFor(match: MatchRow) {
  return [match.user_a_id, match.user_b_id].filter((value): value is string => isUuid(value));
}

function toSafeOpponentProfile(row: DbRow) {
  return {
    nickname: stringValue(row.nickname),
    college: stringValue(row.college),
    grade: stringValue(row.grade),
    age: optionalNumber(row.age),
    bio: stringValue(row.self_description),
    interests: stringArray(row.interests),
    preferredScenes: stringArray(row.campus_scene_preferences),
    chatStyle: stringArray(row.activity_preferences),
    photoVisible: row.photo_visible === true
  };
}

function toSafeOpponentMbti(row: DbRow) {
  const type = stringValue(row.mbti_type);
  return type ? { type } : null;
}

function profilePairPassesDisplayHardFilters(currentProfile?: DbRow | null, opponentProfile?: DbRow | null) {
  if (!currentProfile || !opponentProfile) return false;
  if (!completedProfile(currentProfile) || !completedProfile(opponentProfile)) return false;

  const currentGender = normalizeMatchingGender(stringValue(currentProfile.gender));
  const opponentGender = normalizeMatchingGender(stringValue(opponentProfile.gender));
  if (!currentGender || !opponentGender || currentGender === opponentGender) return false;

  const currentGoal = normalizeCurrentRelationshipGoal(currentProfile.relationship_goal);
  const opponentGoal = normalizeCurrentRelationshipGoal(opponentProfile.relationship_goal);
  return Boolean(currentGoal && opponentGoal && currentGoal === opponentGoal);
}

function toSafeMatchRow(row: MatchRow, opponentProfile: DbRow, opponentMbti?: DbRow | null) {
  return {
    id: row.id,
    week_key: row.week_key ?? null,
    status: row.status ?? null,
    score: row.score ?? null,
    reasons: row.reasons,
    created_at: row.created_at ?? null,
    updated_at: row.updated_at ?? null,
    opponentProfile: toSafeOpponentProfile(opponentProfile),
    opponentMbti: opponentMbti ? toSafeOpponentMbti(opponentMbti) : null
  };
}

export async function GET() {
  try {
    const { supabase, user } = await getAuthenticatedSupabaseUser();

    if (!user) {
      return jsonNoSession();
    }

    const { data, error } = await supabase
      .from("matches")
      .select("id,week_key,user_a_id,user_b_id,status,score,reasons,created_at,updated_at")
      .or(`user_a_id.eq.${user.id},user_b_id.eq.${user.id}`)
      .eq("status", "active")
      .order("created_at", { ascending: false });

    if (error) {
      return jsonDatabaseError();
    }

    const rows = (data ?? []) as MatchRow[];
    const opponentIds = Array.from(new Set(rows.map((row) => getOpponentUserId(row, user.id)).filter((value): value is string => isUuid(value))));
    const participantIds = Array.from(new Set(rows.flatMap(participantIdsFor)));

    if (rows.length === 0 || opponentIds.length === 0 || participantIds.length === 0) {
      return NextResponse.json({ ok: true, data: [] });
    }

    const privileged = createPrivilegedSupabaseServerClient();
    if (!privileged.ok) {
      return jsonDatabaseError();
    }

    const { data: profileRows, error: profileError } = await privileged.supabase
      .from("profiles")
      .select(
        "user_id,nickname,college,grade,age,self_description,interests,campus_scene_preferences,activity_preferences,photo_visible,gender,relationship_goal,profile_completed_at"
      )
      .in("user_id", participantIds);

    if (profileError) {
      return jsonDatabaseError();
    }

    const { data: mbtiRows, error: mbtiError } = await privileged.supabase.from("mbti_results").select("user_id,mbti_type").in("user_id", opponentIds);

    if (mbtiError) {
      return jsonDatabaseError();
    }

    const profilesByUserId = new Map((profileRows ?? []).map((row) => [stringValue(row.user_id), row as DbRow]));
    const mbtiByUserId = new Map((mbtiRows ?? []).map((row) => [stringValue(row.user_id), row as DbRow]));
    const safeRows = rows.flatMap((row) => {
      const opponentId = getOpponentUserId(row, user.id);
      if (!opponentId) return [];

      const currentProfile = profilesByUserId.get(user.id);
      const opponentProfile = profilesByUserId.get(opponentId);
      if (!opponentProfile) return [];
      if (!profilePairPassesDisplayHardFilters(currentProfile, opponentProfile)) return [];

      return [toSafeMatchRow(row, opponentProfile, mbtiByUserId.get(opponentId))];
    });

    return NextResponse.json({ ok: true, data: safeRows });
  } catch {
    return jsonDatabaseError();
  }
}
