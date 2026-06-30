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

interface ContactConsentRequestBody {
  matchId?: string;
  consented?: boolean;
  openingLine?: string;
}

function normalizeOpeningLine(value: unknown) {
  if (typeof value !== "string") {
    return null;
  }

  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, 120) : null;
}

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
      .from("contact_consents")
      .select("id,match_id,user_id,consented_at,opening_line,created_at,updated_at")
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

    const body = (await request.json().catch(() => ({}))) as ContactConsentRequestBody;

    if (!isUuid(body.matchId)) {
      return jsonInvalidRequest("INVALID_MATCH_ID");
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
      consented_at: body.consented === false ? null : now,
      opening_line: normalizeOpeningLine(body.openingLine),
      updated_at: now
    };

    const { data, error } = await supabase
      .from("contact_consents")
      .upsert(row, { onConflict: "match_id,user_id" })
      .select("id,match_id,user_id,consented_at,opening_line,created_at,updated_at")
      .single();

    if (error || !data) {
      return jsonDatabaseError();
    }

    return NextResponse.json({ ok: true, data });
  } catch {
    return jsonDatabaseError();
  }
}
