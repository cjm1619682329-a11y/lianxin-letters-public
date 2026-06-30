import { NextResponse } from "next/server";

import { createSupabaseServerClient } from "@/lib/supabase/server";

const NO_SESSION_RESPONSE = { ok: false, code: "NO_SUPABASE_SESSION" };
const CANDIDATE_POOL_RESPONSE = {
  ok: false,
  code: "CANDIDATE_POOL_REQUIRES_CONTROLLED_GENERATION",
  message: "候选池需要后续受控服务端生成流程，当前阶段不会暴露其他用户资料。"
};

export async function GET() {
  try {
    const supabase = createSupabaseServerClient();
    const {
      data: { user },
      error
    } = await supabase.auth.getUser();

    if (error || !user?.id) {
      return NextResponse.json(NO_SESSION_RESPONSE, { status: 401 });
    }

    const [profileResult, mbtiResult, preferencesResult] = await Promise.all([
      supabase.from("profiles").select("user_id, profile_completed_at").eq("user_id", user.id).maybeSingle(),
      supabase.from("mbti_results").select("user_id, mbti_type").eq("user_id", user.id).maybeSingle(),
      supabase.from("preferences").select("user_id").eq("user_id", user.id).maybeSingle()
    ]);

    return NextResponse.json({
      ...CANDIDATE_POOL_RESPONSE,
      currentUserReadiness: {
        hasProfile: Boolean(profileResult.data?.user_id),
        profileCompleted: Boolean(profileResult.data?.profile_completed_at),
        hasMbti: Boolean(mbtiResult.data?.mbti_type),
        hasPreferences: Boolean(preferencesResult.data?.user_id)
      }
    });
  } catch {
    return NextResponse.json(CANDIDATE_POOL_RESPONSE);
  }
}