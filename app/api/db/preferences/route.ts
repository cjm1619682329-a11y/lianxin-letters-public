import { NextResponse } from "next/server";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Preferences } from "@/lib/types";

interface PreferencesRequestBody {
  preferences?: Partial<Preferences>;
}

type DbRow = Record<string, unknown>;

const NO_SESSION_RESPONSE = { ok: false, code: "NO_SUPABASE_SESSION" };
const GENERIC_DB_RESPONSE = { ok: false, code: "DATABASE_UNAVAILABLE" };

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

function booleanValue(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function rowToPreferences(row: DbRow): Preferences {
  const now = new Date().toISOString();
  const preferredActivities = stringArray(row.preferred_activities);
  const chatPace = stringArray(row.chat_pace);
  const preferredScenes = stringArray(row.preferred_scenes);
  const meetingPreference = stringArray(row.meeting_preference);

  return {
    userId: stringValue(row.user_id),
    targetGender: stringValue(row.preferred_gender, "\u4e0d\u9650") as Preferences["targetGender"],
    minAge: requiredNumber(row.min_age, 18),
    maxAge: requiredNumber(row.max_age, 35),
    minHeight: optionalNumber(row.min_height_cm),
    maxHeight: optionalNumber(row.max_height_cm),
    acceptDifferentCollege: booleanValue(row.accept_different_college, true),
    preferHasPhoto: booleanValue(row.prefer_has_photo, false),
    acceptSameGrade: booleanValue(row.accept_same_grade, true),
    preferredInterests: stringArray(row.preferred_interests),
    preferredCampusScenes: preferredScenes.length > 0 ? preferredScenes : meetingPreference,
    preferredActivities: preferredActivities.length > 0 ? preferredActivities : chatPace,
    relationshipGoalPreference: stringArray(row.relationship_goal) as Preferences["relationshipGoalPreference"],
    idealPartnerDescription: stringValue(row.ideal_partner_description),
    createdAt: stringValue(row.created_at, now),
    updatedAt: stringValue(row.updated_at, now)
  };
}

async function getAuthenticatedUser() {
  const supabase = createSupabaseServerClient();
  const {
    data: { user },
    error
  } = await supabase.auth.getUser();

  if (error || !user?.id) {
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

    const { data, error } = await supabase.from("preferences").select("*").eq("user_id", user.id).maybeSingle();

    if (error) {
      return NextResponse.json(GENERIC_DB_RESPONSE, { status: 500 });
    }

    if (!data) {
      return NextResponse.json({ ok: false, code: "NOT_FOUND" }, { status: 404 });
    }

    return NextResponse.json({ ok: true, data: rowToPreferences(data) });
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

    const body = (await request.json().catch(() => ({}))) as PreferencesRequestBody;
    const preferences = body.preferences ?? {};
    const now = new Date().toISOString();

    const row = {
      user_id: user.id,
      preferred_gender: preferences.targetGender ?? null,
      min_age: preferences.minAge ?? null,
      max_age: preferences.maxAge ?? null,
      min_height_cm: preferences.minHeight ?? null,
      max_height_cm: preferences.maxHeight ?? null,
      preferred_grades: [],
      preferred_colleges: [],
      accept_different_college: preferences.acceptDifferentCollege ?? true,
      accept_same_grade: preferences.acceptSameGrade ?? true,
      prefer_has_photo: preferences.preferHasPhoto ?? false,
      preferred_interests: preferences.preferredInterests ?? [],
      preferred_scenes: preferences.preferredCampusScenes ?? [],
      preferred_activities: preferences.preferredActivities ?? [],
      relationship_goal: preferences.relationshipGoalPreference ?? [],
      chat_pace: preferences.preferredActivities ?? [],
      meeting_preference: preferences.preferredCampusScenes ?? [],
      dealbreakers: [],
      ideal_partner_description: preferences.idealPartnerDescription?.trim() || null,
      updated_at: now
    };

    const { data, error } = await supabase.from("preferences").upsert(row, { onConflict: "user_id" }).select("*").single();

    if (error || !data) {
      return NextResponse.json(GENERIC_DB_RESPONSE, { status: 500 });
    }

    return NextResponse.json({ ok: true, data: rowToPreferences(data) });
  } catch {
    return NextResponse.json(GENERIC_DB_RESPONSE, { status: 500 });
  }
}
