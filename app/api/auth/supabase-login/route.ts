import { NextResponse } from "next/server";

import { isSupabaseAuthMode } from "@/lib/auth/auth-mode";
import { assertSdutStudentEmail } from "@/lib/auth/student-email";
import { createSupabaseServerClient } from "@/lib/supabase/server";

interface SupabaseLoginRequestBody {
  email?: string;
  code?: string;
}

const AUTH_NOT_ENABLED_MESSAGE = "Supabase Auth is not enabled";
const INVALID_EMAIL_MESSAGE = "目前仅支持山东理工大学学生邮箱注册，请使用 @stumail.sdut.edu.cn 邮箱。";
const INVALID_CODE_MESSAGE = "验证码不正确或已过期，请重新获取。";
const GENERIC_AUTH_ERROR_MESSAGE = "学生邮箱验证暂时不可用，请稍后再试。";

function createSafeVerifyOtpFailurePayload(error: { code?: string; status?: number; name?: string } | null) {
  return {
    ok: false,
    message: GENERIC_AUTH_ERROR_MESSAGE,
    error: GENERIC_AUTH_ERROR_MESSAGE,
    code: "SUPABASE_VERIFY_FAILED",
    supabaseCode: error?.code ?? null,
    supabaseStatus: error?.status ?? null,
    supabaseName: error?.name ?? null
  };
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as SupabaseLoginRequestBody;

  let email: string;

  try {
    email = assertSdutStudentEmail(body.email ?? "");
  } catch {
    return NextResponse.json({ ok: false, message: INVALID_EMAIL_MESSAGE }, { status: 400 });
  }

  const code = body.code?.trim();

  if (!code) {
    return NextResponse.json({ ok: false, message: INVALID_CODE_MESSAGE }, { status: 400 });
  }

  if (!isSupabaseAuthMode()) {
    return NextResponse.json({ ok: false, message: AUTH_NOT_ENABLED_MESSAGE }, { status: 403 });
  }

  try {
    const supabase = createSupabaseServerClient();
    const { data, error } = await supabase.auth.verifyOtp({
      email,
      token: code,
      type: "email"
    });

    if (error || !data.user) {
      console.warn("[auth:supabase-login] verifyOtp failed", {
        code: error?.code ?? null,
        status: error?.status ?? null,
        name: error?.name ?? null
      });

      return NextResponse.json(createSafeVerifyOtpFailurePayload(error), { status: 400 });
    }

    return NextResponse.json({
      ok: true,
      user: {
        id: data.user.id,
        email
      }
    });
  } catch {
    return NextResponse.json({ ok: false, message: GENERIC_AUTH_ERROR_MESSAGE }, { status: 500 });
  }
}