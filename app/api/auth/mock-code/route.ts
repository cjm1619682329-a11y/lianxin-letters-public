import { NextResponse } from "next/server";
import { EMAIL_ERROR_MESSAGE } from "@/lib/constants/sdut";
import { isSdutStudentEmail, maskEmail, normalizeEmail } from "@/lib/utils/email";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { email?: string };
  const email = normalizeEmail(body.email ?? "");

  if (!isSdutStudentEmail(email)) {
    return NextResponse.json({ ok: false, message: EMAIL_ERROR_MESSAGE }, { status: 400 });
  }

  return NextResponse.json({
    ok: true,
    message: "模拟验证码已发送",
    maskedEmail: maskEmail(email),
    mockCode: "123456"
  });
}
