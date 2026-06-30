import { NextResponse } from "next/server";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Profile } from "@/lib/types";

interface ProfileRequestBody {
  profile?: Partial<Profile>;
}

type DbRow = Record<string, unknown>;

const NO_SESSION_RESPONSE = { ok: false, code: "NO_SUPABASE_SESSION" };
const GENERIC_DB_RESPONSE = { ok: false, code: "DATABASE_UNAVAILABLE" };
const DEFAULT_RELATIONSHIP_GOAL = "\u987a\u5176\u81ea\u7136\uff0c\u5408\u9002\u518d\u53d1\u5c55";

function stringValue(value: unknown, fallback = "") {
  return typeof value === "string" ? value : fallback;
}

function stringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

function optionalNumber(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function requiredNumber(value: unknown, fallback: number): number {
  const parsed = optionalNumber(value);
  return parsed ?? fallback;
}

function isOwnPhotoPath(photoPath: string | null, userId: string): boolean {
  return (
    photoPath === null ||
    (photoPath.startsWith(`${userId}/`) && !photoPath.startsWith("/") && !photoPath.includes("..") && photoPath.length > userId.length + 1)
  );
}

function isOwnAvatarPath(avatarPath: string | null, userId: string): boolean {
  return avatarPath === null || new RegExp(`^${userId}/avatar\\.(jpg|png|webp)$`).test(avatarPath);
}

function rowToProfile(row: DbRow): Profile {
  return {
    userId: stringValue(row.user_id),
    nickname: stringValue(row.nickname),
    gender: (stringValue(row.gender, "\u7537") === "\u5973" ? "\u5973" : "\u7537") as Profile["gender"],
    age: requiredNumber(row.age, 18),
    college: stringValue(row.college),
    grade: stringValue(row.grade),
    height: optionalNumber(row.height_cm),
    weight: optionalNumber(row.weight_kg),
    bio: stringValue(row.self_description),
    relationshipGoal: stringValue(row.relationship_goal, DEFAULT_RELATIONSHIP_GOAL) as Profile["relationshipGoal"],
    interests: stringArray(row.interests),
    campusScenePreferences: stringArray(row.campus_scene_preferences),
    activityPreferences: stringArray(row.activity_preferences),
    avatarPath: stringValue(row.avatar_path) || null,
    avatarUrl: "",
    photoPath: stringValue(row.photo_path) || null,
    photoUrl: "",
    photoVisible: row.photo_visible === true,
    contactVisibleAfterMutualConsent: true,
    createdAt: stringValue(row.created_at, new Date().toISOString()),
    updatedAt: stringValue(row.updated_at, new Date().toISOString())
  };
}

async function getAuthenticatedUser() {
  const supabase = createSupabaseServerClient();
  const {
    data: { user },
    error
  } = await supabase.auth.getUser();

  if (error || !user?.id || !user.email) {
    return { supabase, user: null };
  }

  return { supabase, user };
}

export async function GET() {
  try {
    const { supabase, user } = await getAuthenticatedUser();

    if (!user) {
      return NextResponse.json(NO_SESSION_RESPONSE, { status: 401 });
    }

    const { data, error } = await supabase.from("profiles").select("*").eq("user_id", user.id).maybeSingle();

    if (error) {
      return NextResponse.json(GENERIC_DB_RESPONSE, { status: 500 });
    }

    if (!data) {
      return NextResponse.json({ ok: false, code: "NOT_FOUND" }, { status: 404 });
    }

    return NextResponse.json({ ok: true, data: rowToProfile(data) });
  } catch {
    return NextResponse.json(GENERIC_DB_RESPONSE, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const { supabase, user } = await getAuthenticatedUser();

    if (!user) {
      return NextResponse.json(NO_SESSION_RESPONSE, { status: 401 });
    }

    const body = (await request.json().catch(() => ({}))) as ProfileRequestBody;
    const profile = body.profile ?? {};
    const now = new Date().toISOString();
    const photoPath = typeof profile.photoPath === "string" && profile.photoPath.trim().length > 0 ? profile.photoPath.trim() : null;
    const avatarPath = typeof profile.avatarPath === "string" && profile.avatarPath.trim().length > 0 ? profile.avatarPath.trim() : null;

    if (!isOwnPhotoPath(photoPath, user.id)) {
      return NextResponse.json({ ok: false, code: "INVALID_PHOTO_PATH" }, { status: 400 });
    }

    if (!isOwnAvatarPath(avatarPath, user.id)) {
      return NextResponse.json({ ok: false, code: "INVALID_AVATAR_PATH" }, { status: 400 });
    }

    const row = {
      user_id: user.id,
      email: user.email,
      email_verified: true,
      nickname: profile.nickname?.trim() || null,
      gender: profile.gender ?? null,
      age: typeof profile.age === "number" ? profile.age : null,
      grade: profile.grade || null,
      college: profile.college || null,
      relationship_goal: profile.relationshipGoal || null,
      height_cm: profile.height ?? null,
      weight_kg: profile.weight ?? null,
      interests: profile.interests ?? [],
      campus_scene_preferences: profile.campusScenePreferences ?? [],
      activity_preferences: profile.activityPreferences ?? [],
      self_description: profile.bio?.trim() || null,
      avatar_path: avatarPath,
      photo_path: photoPath,
      photo_visible: Boolean(photoPath && profile.photoVisible),
      profile_completed_at: now,
      updated_at: now
    };

    const { data, error } = await supabase.from("profiles").upsert(row, { onConflict: "user_id" }).select("*").single();

    if (error || !data) {
      return NextResponse.json({ ok: false, code: "PROFILE_UPSERT_FAILED" }, { status: 500 });
    }

    return NextResponse.json({ ok: true, data: rowToProfile(data) });
  } catch {
    return NextResponse.json({ ok: false, code: "PROFILE_SAVE_FAILED" }, { status: 500 });
  }
}
