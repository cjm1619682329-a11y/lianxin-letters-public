import { NextResponse } from "next/server";

import { getAuthenticatedSupabaseUser, jsonDatabaseError, jsonNoSession } from "@/lib/db/server-utils";

interface MatchPauseRequestBody {
  pausedUntil?: string | null;
  reason?: string;
}

function normalizeDate(value: unknown) {
  if (typeof value !== "string" || !value.trim()) {
    return null;
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export async function GET() {
  try {
    const { supabase, user } = await getAuthenticatedSupabaseUser();

    if (!user) {
      return jsonNoSession();
    }

    const { data, error } = await supabase
      .from("match_pauses")
      .select("id,paused_until,reason,created_at,updated_at")
      .eq("user_id", user.id)
      .maybeSingle();

    if (error) {
      return jsonDatabaseError();
    }

    return NextResponse.json({ ok: true, data: data ?? null });
  } catch {
    return jsonDatabaseError();
  }
}

export async function POST(request: Request) {
  try {
    const { supabase, user } = await getAuthenticatedSupabaseUser();

    if (!user) {
      return jsonNoSession();
    }

    const body = (await request.json().catch(() => ({}))) as MatchPauseRequestBody;
    const now = new Date().toISOString();
    const row = {
      user_id: user.id,
      paused_until: normalizeDate(body.pausedUntil),
      reason: typeof body.reason === "string" && body.reason.trim() ? body.reason.trim() : null,
      updated_at: now
    };

    const { data, error } = await supabase
      .from("match_pauses")
      .upsert(row, { onConflict: "user_id" })
      .select("id,paused_until,reason,created_at,updated_at")
      .single();

    if (error || !data) {
      return jsonDatabaseError();
    }

    return NextResponse.json({ ok: true, data });
  } catch {
    return jsonDatabaseError();
  }
}

export async function DELETE() {
  try {
    const { supabase, user } = await getAuthenticatedSupabaseUser();

    if (!user) {
      return jsonNoSession();
    }

    const { error } = await supabase.from("match_pauses").delete().eq("user_id", user.id);

    if (error) {
      return jsonDatabaseError();
    }

    return NextResponse.json({ ok: true });
  } catch {
    return jsonDatabaseError();
  }
}
