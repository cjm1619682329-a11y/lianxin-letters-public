import { NextResponse } from "next/server";
import { EMAIL_ERROR_MESSAGE } from "@/lib/constants/sdut";
import { getEmailDomain, isSdutStudentEmail, normalizeEmail } from "@/lib/utils/email";
import type { User } from "@/lib/types";

interface MockLoginBody {
  email?: string;
  code?: string;
  isAdult?: boolean;
  isStudent?: boolean;
  agreed?: boolean;
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as MockLoginBody;
  const email = normalizeEmail(body.email ?? "");

  if (!isSdutStudentEmail(email)) {
    return NextResponse.json({ ok: false, message: EMAIL_ERROR_MESSAGE }, { status: 400 });
  }

  if (!body.isAdult) {
    return NextResponse.json({ ok: false, message: "未满 18 岁不能注册或登录。" }, { status: 400 });
  }

  if (!body.isStudent) {
    return NextResponse.json({ ok: false, message: "本平台仅面向山东理工大学在校学生开放。" }, { status: 400 });
  }

  if (!body.agreed) {
    return NextResponse.json({ ok: false, message: "请先同意社区规则和隐私政策。" }, { status: 400 });
  }

  if (body.code !== "123456") {
    return NextResponse.json({ ok: false, message: "验证码不正确。第一版 mock 验证码为 123456。" }, { status: 400 });
  }

  const now = new Date().toISOString();
  const user: User = {
    id: `local-${email}`,
    email,
    emailDomain: getEmailDomain(email),
    emailVerified: true,
    role: "user",
    status: "incomplete_profile",
    createdAt: now,
    updatedAt: now
  };

  return NextResponse.json({ ok: true, user });
}
