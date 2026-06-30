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

interface BlockRequestBody {
  blockedUserId?: string;
  matchId?: string | null;
}

async function resolveBlockedUserId(supabase: Awaited<ReturnType<typeof getAuthenticatedSupabaseUser>>["supabase"], matchId: string, userId: string) {
  const match = await getParticipantMatch(supabase, matchId, userId);

  if (match.error) {
    return { error: true as const };
  }

  if (!match.data) {
    return { forbidden: true as const };
  }

  const blockedUserId = match.data.user_a_id === userId ? match.data.user_b_id : match.data.user_a_id;

  if (!isUuid(blockedUserId) || blockedUserId === userId) {
    return { invalid: true as const };
  }

  return { blockedUserId };
}

export async function GET() {
  try {
    const { supabase, user } = await getAuthenticatedSupabaseUser();

    if (!user) {
      return jsonNoSession();
    }

    const { data, error } = await supabase
      .from("blocks")
      .select("id,created_at")
      .eq("blocker_id", user.id)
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

    const body = (await request.json().catch(() => ({}))) as BlockRequestBody;
    const matchId = body.matchId ?? null;

    if (!isUuid(matchId)) {
      return jsonInvalidRequest("INVALID_MATCH_ID");
    }

    const resolved = await resolveBlockedUserId(supabase, matchId, user.id);

    if (resolved.error) {
      return jsonDatabaseError();
    }

    if (resolved.forbidden) {
      return jsonForbidden("MATCH_NOT_FOUND");
    }

    if (resolved.invalid || !resolved.blockedUserId) {
      return jsonInvalidRequest("INVALID_MATCH_PARTICIPANTS");
    }

    const { data, error } = await supabase
      .from("blocks")
      .upsert({ blocker_id: user.id, blocked_user_id: resolved.blockedUserId }, { onConflict: "blocker_id,blocked_user_id" })
      .select("id,created_at")
      .single();

    if (error || !data) {
      return jsonDatabaseError();
    }

    return NextResponse.json({ ok: true, data });
  } catch {
    return jsonDatabaseError();
  }
}

export async function DELETE(request: Request) {
  try {
    const { supabase, user } = await getAuthenticatedSupabaseUser();

    if (!user) {
      return jsonNoSession();
    }

    const blockedUserId = new URL(request.url).searchParams.get("blockedUserId");

    if (!isUuid(blockedUserId)) {
      return jsonInvalidRequest("INVALID_BLOCKED_USER");
    }

    const { error } = await supabase.from("blocks").delete().eq("blocker_id", user.id).eq("blocked_user_id", blockedUserId);

    if (error) {
      return jsonDatabaseError();
    }

    return NextResponse.json({ ok: true });
  } catch {
    return jsonDatabaseError();
  }
}
