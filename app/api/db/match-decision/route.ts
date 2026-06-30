import { NextResponse } from "next/server";

import {
  getAuthenticatedSupabaseUser,
  getParticipantMatch,
  isUuid,
  jsonDatabaseError,
  jsonForbidden,
  jsonInvalidRequest,
  jsonNoSession
} from "@/lib/db/server-utils";

interface MatchDecisionRequestBody {
  matchId?: string;
  decision?: string;
}

const ALLOWED_DECISIONS = new Set(["undecided", "continue", "stop"]);

export async function GET(request: Request) {
  try {
    const { supabase, user } = await getAuthenticatedSupabaseUser();

    if (!user) {
      return jsonNoSession();
    }

    const matchId = new URL(request.url).searchParams.get("matchId");

    if (!isUuid(matchId)) {
      return jsonInvalidRequest("INVALID_MATCH_ID");
    }

    const match = await getParticipantMatch(supabase, matchId, user.id);

    if (match.error) {
      return jsonDatabaseError();
    }

    if (!match.data) {
      return jsonForbidden("MATCH_NOT_FOUND");
    }

    const { data, error } = await supabase
      .from("match_decisions")
      .select("id,match_id,user_id,decision,decided_at,created_at,updated_at")
      .eq("match_id", matchId)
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

    const body = (await request.json().catch(() => ({}))) as MatchDecisionRequestBody;

    if (!isUuid(body.matchId) || !ALLOWED_DECISIONS.has(body.decision ?? "")) {
      return jsonInvalidRequest();
    }

    const match = await getParticipantMatch(supabase, body.matchId, user.id);

    if (match.error) {
      return jsonDatabaseError();
    }

    if (!match.data) {
      return jsonForbidden("MATCH_NOT_FOUND");
    }

    const now = new Date().toISOString();
    const row = {
      match_id: body.matchId,
      user_id: user.id,
      decision: body.decision,
      decided_at: body.decision === "undecided" ? null : now,
      updated_at: now
    };

    const { data, error } = await supabase
      .from("match_decisions")
      .upsert(row, { onConflict: "match_id,user_id" })
      .select("id,match_id,user_id,decision,decided_at,created_at,updated_at")
      .single();

    if (error || !data) {
      return jsonDatabaseError();
    }

    return NextResponse.json({ ok: true, data });
  } catch {
    return jsonDatabaseError();
  }
}
