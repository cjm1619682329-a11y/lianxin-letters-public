import { NextResponse } from "next/server";

import { createSupabaseServerClient } from "@/lib/supabase/server";

export const NO_SESSION_RESPONSE = { ok: false, code: "NO_SUPABASE_SESSION" };
export const GENERIC_DB_RESPONSE = { ok: false, code: "DATABASE_UNAVAILABLE" };
export const INVALID_REQUEST_RESPONSE = { ok: false, code: "INVALID_REQUEST" };
export const FORBIDDEN_RESPONSE = { ok: false, code: "FORBIDDEN" };

export function jsonNoSession() {
  return NextResponse.json(NO_SESSION_RESPONSE, { status: 401 });
}

export function jsonDatabaseError() {
  return NextResponse.json(GENERIC_DB_RESPONSE, { status: 500 });
}

export function jsonInvalidRequest(code = "INVALID_REQUEST") {
  return NextResponse.json({ ok: false, code }, { status: 400 });
}

export function jsonForbidden(code = "FORBIDDEN") {
  return NextResponse.json({ ok: false, code }, { status: 403 });
}

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

export async function getAuthenticatedSupabaseUser() {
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

export async function getParticipantMatch(supabase: ReturnType<typeof createSupabaseServerClient>, matchId: string, userId: string) {
  return supabase
    .from("matches")
    .select("id,user_a_id,user_b_id,status")
    .eq("id", matchId)
    .or(`user_a_id.eq.${userId},user_b_id.eq.${userId}`)
    .maybeSingle();
}
