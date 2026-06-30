import { NextResponse } from "next/server";

import { isSupabaseAuthMode } from "@/lib/auth/auth-mode";
import { assertSdutStudentEmail } from "@/lib/auth/student-email";
import { createSupabaseServerClient } from "@/lib/supabase/server";

interface PasswordLoginRequestBody {
  email?: string;
  password?: string;
}

const AUTH_NOT_ENABLED_MESSAGE = "Supabase Auth is not enabled";
const INVALID_EMAIL_MESSAGE = "目前仅支持山东理工大学学生邮箱登录，请使用 @stumail.sdut.edu.cn 邮箱。";
const PASSWORD_LOGIN_FAILED_MESSAGE = "邮箱或密码不正确，请重试；也可以使用验证码登录。";

function isValidPassword(password: unknown): password is string {
  return typeof password === "string" && password.trim().length > 0 && password.length >= 6;
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as PasswordLoginRequestBody;

  let email: string;

  try {
    email = assertSdutStudentEmail(body.email ?? "");
  } catch {
    return NextResponse.json({ ok: false, code: "INVALID_EMAIL", message: INVALID_EMAIL_MESSAGE }, { status: 400 });
  }

  if (!isValidPassword(body.password)) {
    return NextResponse.json({ ok: false, code: "PASSWORD_LOGIN_FAILED", message: PASSWORD_LOGIN_FAILED_MESSAGE }, { status: 400 });
  }

  if (!isSupabaseAuthMode()) {
    return NextResponse.json({ ok: false, code: "AUTH_MODE_DISABLED", message: AUTH_NOT_ENABLED_MESSAGE }, { status: 403 });
  }

  try {
    const supabase = createSupabaseServerClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password: body.password
    });

    if (error || !data.user) {
      return NextResponse.json({ ok: false, code: "PASSWORD_LOGIN_FAILED", message: PASSWORD_LOGIN_FAILED_MESSAGE }, { status: 400 });
    }

    return NextResponse.json({
      ok: true,
      user: {
        id: data.user.id,
        email
      }
    });
  } catch {
    return NextResponse.json({ ok: false, code: "PASSWORD_LOGIN_FAILED", message: PASSWORD_LOGIN_FAILED_MESSAGE }, { status: 500 });
  }
}
