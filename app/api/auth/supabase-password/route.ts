import { NextResponse } from "next/server";

import { assertSdutStudentEmail } from "@/lib/auth/student-email";
import { createSupabaseServerClient } from "@/lib/supabase/server";

interface PasswordUpdateRequestBody {
  password?: string;
}

const PASSWORD_UPDATE_FAILED_MESSAGE = "密码设置失败，请稍后再试。";

function isValidPassword(password: unknown): password is string {
  return typeof password === "string" && password.trim().length > 0 && password.length >= 6;
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as PasswordUpdateRequestBody;

  if (!isValidPassword(body.password)) {
    return NextResponse.json({ ok: false, code: "PASSWORD_TOO_SHORT", message: PASSWORD_UPDATE_FAILED_MESSAGE }, { status: 400 });
  }

  try {
    const supabase = createSupabaseServerClient();
    const {
      data: { user },
      error: userError
    } = await supabase.auth.getUser();

    if (userError || !user?.email) {
      return NextResponse.json({ ok: false, code: "NOT_AUTHENTICATED", message: PASSWORD_UPDATE_FAILED_MESSAGE }, { status: 401 });
    }

    try {
      assertSdutStudentEmail(user.email);
    } catch {
      return NextResponse.json({ ok: false, code: "INVALID_EMAIL", message: PASSWORD_UPDATE_FAILED_MESSAGE }, { status: 403 });
    }

    const { error } = await supabase.auth.updateUser({ password: body.password });

    if (error) {
      return NextResponse.json({ ok: false, code: "PASSWORD_UPDATE_FAILED", message: PASSWORD_UPDATE_FAILED_MESSAGE }, { status: 400 });
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false, code: "PASSWORD_UPDATE_FAILED", message: PASSWORD_UPDATE_FAILED_MESSAGE }, { status: 500 });
  }
}
