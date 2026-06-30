import { assertSdutStudentEmail, maskStudentEmail } from "@/lib/auth/student-email";

export type StudentAuthMode = "mock" | "supabase";

export type StudentAuthResult =
  | {
      ok: true;
      email: string;
      maskedEmail: string;
    }
  | {
      ok: false;
      message: string;
    };

const STUDENT_AUTH_EMAIL_ERROR =
  "目前仅支持山东理工大学学生邮箱注册，请使用 @stumail.sdut.edu.cn 邮箱。";
const STUDENT_AUTH_FALLBACK_ERROR = "学生邮箱验证暂时不可用，请稍后再试。";

export function validateStudentEmailForAuth(email: string): StudentAuthResult {
  try {
    const normalizedEmail = assertSdutStudentEmail(email);

    return {
      ok: true,
      email: normalizedEmail,
      maskedEmail: maskStudentEmail(normalizedEmail)
    };
  } catch {
    return {
      ok: false,
      message: STUDENT_AUTH_EMAIL_ERROR
    };
  }
}

export function getStudentAuthRedirectPath() {
  return "/profile";
}

export function createAuthErrorMessage(error: unknown) {
  if (error instanceof Error && error.message.trim()) {
    return STUDENT_AUTH_FALLBACK_ERROR;
  }

  return STUDENT_AUTH_FALLBACK_ERROR;
}

// Future Supabase Auth wiring belongs here. Do not wire OTP requests in this stage.
// The login page still uses the mock/localStorage flow until a later gated rollout.