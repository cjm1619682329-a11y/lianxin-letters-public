import { NextResponse } from "next/server";

import {
  getAuthenticatedSupabaseUser,
  getParticipantMatch,
  isUuid,
  jsonInvalidRequest,
  jsonNoSession
} from "@/lib/db/server-utils";

const PROFILE_PHOTO_BUCKET = "profile-photos";
const SIGNED_URL_EXPIRES_IN_SECONDS = 5 * 60;
const EMPTY_PHOTO_RESPONSE = { ok: true, data: { photoUrl: "" } };

function jsonEmptyPhoto() {
  return NextResponse.json(EMPTY_PHOTO_RESPONSE);
}

function getOpponentUserId(match: { user_a_id?: string | null; user_b_id?: string | null }, currentUserId: string) {
  if (match.user_a_id === currentUserId) return match.user_b_id;
  if (match.user_b_id === currentUserId) return match.user_a_id;
  return undefined;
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

    if (match.error || !match.data) {
      return jsonEmptyPhoto();
    }

    const opponentUserId = getOpponentUserId(match.data, user.id);

    if (!opponentUserId) {
      return jsonEmptyPhoto();
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("photo_path,photo_visible")
      .eq("user_id", opponentUserId)
      .maybeSingle();

    if (profileError || !profile?.photo_visible || typeof profile.photo_path !== "string" || profile.photo_path.length === 0) {
      return jsonEmptyPhoto();
    }

    const { data: signedUrl, error: signedUrlError } = await supabase.storage
      .from(PROFILE_PHOTO_BUCKET)
      .createSignedUrl(profile.photo_path, SIGNED_URL_EXPIRES_IN_SECONDS);

    if (signedUrlError || !signedUrl?.signedUrl) {
      return jsonEmptyPhoto();
    }

    return NextResponse.json({ ok: true, data: { photoUrl: signedUrl.signedUrl } });
  } catch {
    return jsonEmptyPhoto();
  }
}