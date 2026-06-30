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

interface ReportRequestBody {
  matchId?: string | null;
  reason?: string;
  detail?: string;
}

export async function GET() {
  try {
    const { supabase, user } = await getAuthenticatedSupabaseUser();

    if (!user) {
      return jsonNoSession();
    }

    const { data, error } = await supabase
      .from("reports")
      .select("id,match_id,reason,detail,status,created_at,updated_at")
      .eq("reporter_id", user.id)
      .order("created_at", { ascending: false });

    if (error) {
      return jsonDatabaseError();
    }

    return NextResponse.json({ ok: true, data: data ?? [] });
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

    const body = (await request.json().catch(() => ({}))) as ReportRequestBody;
    const reason = typeof body.reason === "string" ? body.reason.trim() : "";
    const detail = typeof body.detail === "string" ? body.detail.trim() : "";
    const matchId = body.matchId ?? null;

    if (!isUuid(matchId) || !reason) {
      return jsonInvalidRequest();
    }

    const match = await getParticipantMatch(supabase, matchId, user.id);

    if (match.error) {
      return jsonDatabaseError();
    }

    if (!match.data) {
      return jsonForbidden("MATCH_NOT_FOUND");
    }

    const reportedUserId = match.data.user_a_id === user.id ? match.data.user_b_id : match.data.user_a_id;

    if (!isUuid(reportedUserId) || reportedUserId === user.id) {
      return jsonInvalidRequest("INVALID_MATCH_PARTICIPANTS");
    }

    const row = {
      reporter_id: user.id,
      reported_user_id: reportedUserId,
      match_id: matchId,
      reason,
      detail: detail || null
    };

    const { data, error } = await supabase
      .from("reports")
      .insert(row)
      .select("id,match_id,reason,detail,status,created_at,updated_at")
      .single();

    if (error || !data) {
      return jsonDatabaseError();
    }

    return NextResponse.json({ ok: true, data });
  } catch {
    return jsonDatabaseError();
  }
}
