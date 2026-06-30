import { NextResponse } from "next/server";

import { isSupabaseAuthMode } from "@/lib/auth/auth-mode";
import { assertSdutStudentEmail } from "@/lib/auth/student-email";
import { createSupabaseServerClient } from "@/lib/supabase/server";

interface SupabaseCodeRequestBody {
  email?: string;
}

const AUTH_NOT_ENABLED_MESSAGE = "Supabase Auth is not enabled";
const INVALID_EMAIL_MESSAGE = "\u76ee\u524d\u4ec5\u652f\u6301\u5c71\u4e1c\u7406\u5de5\u5927\u5b66\u5b66\u751f\u90ae\u7bb1\u6ce8\u518c\uff0c\u8bf7\u4f7f\u7528 @stumail.sdut.edu.cn \u90ae\u7bb1\u3002";
const GENERIC_AUTH_ERROR_MESSAGE = "\u5b66\u751f\u90ae\u7bb1\u9a8c\u8bc1\u7801\u6682\u65f6\u4e0d\u53ef\u7528\uff0c\u8bf7\u7a0d\u540e\u518d\u8bd5\u3002";
const OTP_RATE_LIMITED_MESSAGE = "\u9a8c\u8bc1\u7801\u53d1\u9001\u8fc7\u4e8e\u9891\u7e41\uff0c\u8bf7\u7a0d\u540e\u518d\u8bd5\u3002";

interface SafeSupabaseAuthError {
  code?: string;
  message?: string;
  status?: number;
}

function isSafeSupabaseAuthError(error: unknown): error is SafeSupabaseAuthError {
  return typeof error === "object" && error !== null;
}

function getSafeAuthErrorCode(error: unknown) {
  if (!isSafeSupabaseAuthError(error)) {
    return "SUPABASE_AUTH_ERROR";
  }

  const status = typeof error.status === "number" ? error.status : undefined;
  const code = typeof error.code === "string" ? error.code.toLowerCase() : "";
  const message = typeof error.message === "string" ? error.message.toLowerCase() : "";

  if (
    status === 429 ||
    code.includes("rate") ||
    code.includes("over_email_send") ||
    message.includes("rate") ||
    message.includes("security purposes")
  ) {
    return "OTP_RATE_LIMITED";
  }

  return "SUPABASE_AUTH_ERROR";
}

function getSafeAuthErrorStatus(error: unknown) {
  if (!isSafeSupabaseAuthError(error) || typeof error.status !== "number") {
    return 400;
  }

  if (error.status === 429) {
    return 429;
  }

  return error.status >= 400 && error.status < 500 ? error.status : 400;
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as SupabaseCodeRequestBody;

  let email: string;

  try {
    email = assertSdutStudentEmail(body.email ?? "");
  } catch {
    return NextResponse.json({ ok: false, code: "INVALID_EMAIL", message: INVALID_EMAIL_MESSAGE }, { status: 400 });
  }

  if (!isSupabaseAuthMode()) {
    return NextResponse.json({ ok: false, code: "AUTH_MODE_DISABLED", message: AUTH_NOT_ENABLED_MESSAGE }, { status: 403 });
  }

  try {
    const supabase = createSupabaseServerClient();
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: {
        shouldCreateUser: true
      }
    });

    if (error) {
      const code = getSafeAuthErrorCode(error);
      return NextResponse.json(
        {
          ok: false,
          code,
          message: code === "OTP_RATE_LIMITED" ? OTP_RATE_LIMITED_MESSAGE : GENERIC_AUTH_ERROR_MESSAGE
        },
        { status: getSafeAuthErrorStatus(error) }
      );
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false, code: "SUPABASE_AUTH_ERROR", message: GENERIC_AUTH_ERROR_MESSAGE }, { status: 500 });
  }
}
