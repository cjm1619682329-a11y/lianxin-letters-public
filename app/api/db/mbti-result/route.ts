import { NextResponse } from "next/server";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { MbtiResult } from "@/lib/types";

interface MbtiRequestBody {
  result?: Partial<MbtiResult>;
}

type DbRow = Record<string, unknown>;

const NO_SESSION_RESPONSE = { ok: false, code: "NO_SUPABASE_SESSION" };
const GENERIC_DB_RESPONSE = { ok: false, code: "DATABASE_UNAVAILABLE" };

function stringValue(value: unknown, fallback = "") {
  return typeof value === "string" ? value : fallback;
}

function numberValue(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

function rowToMbtiResult(row: DbRow): MbtiResult {
  const now = new Date().toISOString();

  return {
    userId: stringValue(row.user_id),
    type: stringValue(row.mbti_type),
    eScore: numberValue(row.e_score),
    iScore: numberValue(row.i_score),
    sScore: numberValue(row.s_score),
    nScore: numberValue(row.n_score),
    tScore: numberValue(row.t_score),
    fScore: numberValue(row.f_score),
    jScore: numberValue(row.j_score),
    pScore: numberValue(row.p_score),
    answers: {},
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

    const { data, error } = await supabase.from("mbti_results").select("*").eq("user_id", user.id).maybeSingle();

    if (error) {
      return NextResponse.json(GENERIC_DB_RESPONSE, { status: 500 });
    }

    if (!data) {
      return NextResponse.json({ ok: false, code: "NOT_FOUND" }, { status: 404 });
    }

    return NextResponse.json({ ok: true, data: rowToMbtiResult(data) });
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

    const existing = await supabase.from("mbti_results").select("*").eq("user_id", user.id).maybeSingle();

    if (existing.error) {
      return NextResponse.json(GENERIC_DB_RESPONSE, { status: 500 });
    }

    if (existing.data) {
      return NextResponse.json({ ok: true, data: rowToMbtiResult(existing.data) });
    }

    const body = (await request.json().catch(() => ({}))) as MbtiRequestBody;
    const result = body.result ?? {};
    const mbtiType = String(result.type ?? "").toUpperCase();

    if (!/^[EI][SN][TF][JP]$/.test(mbtiType)) {
      return NextResponse.json({ ok: false, code: "INVALID_MBTI" }, { status: 400 });
    }

    const now = new Date().toISOString();
    const row = {
      user_id: user.id,
      mbti_type: mbtiType,
      e_score: result.eScore ?? 0,
      i_score: result.iScore ?? 0,
      s_score: result.sScore ?? 0,
      n_score: result.nScore ?? 0,
      t_score: result.tScore ?? 0,
      f_score: result.fScore ?? 0,
      j_score: result.jScore ?? 0,
      p_score: result.pScore ?? 0,
      completed_at: now,
      updated_at: now
    };

    const { data, error } = await supabase.from("mbti_results").insert(row).select("*").single();

    if (error || !data) {
      return NextResponse.json(GENERIC_DB_RESPONSE, { status: 500 });
    }

    return NextResponse.json({ ok: true, data: { ...rowToMbtiResult(data), answers: result.answers ?? {} } });
  } catch {
    return NextResponse.json(GENERIC_DB_RESPONSE, { status: 500 });
  }
}
