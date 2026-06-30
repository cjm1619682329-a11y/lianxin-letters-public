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

interface ContactConsentRow {
  consented_at?: string | null;
  opening_line?: string | null;
}

interface ProfileContactRow {
  email?: string | null;
}

function normalizeOpeningLine(value: unknown) {
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : null;
}

function mutualContactUnavailable() {
  return NextResponse.json({ ok: true, data: { mutual: false } });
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

    const opponentUserId = match.data.user_a_id === user.id ? match.data.user_b_id : match.data.user_a_id;

    if (!opponentUserId) {
      return mutualContactUnavailable();
    }

    const { data: myConsent, error: myConsentError } = await supabase
      .from("contact_consents")
      .select("consented_at,opening_line")
      .eq("match_id", matchId)
      .eq("user_id", user.id)
      .maybeSingle<ContactConsentRow>();

    if (myConsentError) {
      return jsonDatabaseError();
    }

    if (!myConsent?.consented_at) {
      return mutualContactUnavailable();
    }

    const { data: opponentConsent, error: opponentConsentError } = await supabase
      .from("contact_consents")
      .select("consented_at,opening_line")
      .eq("match_id", matchId)
      .eq("user_id", opponentUserId)
      .maybeSingle<ContactConsentRow>();

    if (opponentConsentError) {
      return jsonDatabaseError();
    }

    if (!opponentConsent?.consented_at) {
      return mutualContactUnavailable();
    }

    const { data: opponentProfile, error: opponentProfileError } = await supabase
      .from("profiles")
      .select("email")
      .eq("user_id", opponentUserId)
      .maybeSingle<ProfileContactRow>();

    if (opponentProfileError) {
      return jsonDatabaseError();
    }

    const opponentEmail = typeof opponentProfile?.email === "string" && opponentProfile.email.trim().length > 0 ? opponentProfile.email.trim() : "";

    if (!opponentEmail) {
      return mutualContactUnavailable();
    }

    return NextResponse.json({
      ok: true,
      data: {
        mutual: true,
        opponentEmail,
        myOpeningLine: normalizeOpeningLine(myConsent.opening_line),
        opponentOpeningLine: normalizeOpeningLine(opponentConsent.opening_line)
      }
    });
  } catch {
    return jsonDatabaseError();
  }
}
