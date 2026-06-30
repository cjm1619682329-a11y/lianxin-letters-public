"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  clearLocalAuthSession,
  LOCAL_AUTH_SESSION_KEY,
  readLocalAuthSession,
  saveLocalAuthSession,
  type LocalAuthSession
} from "@/lib/auth/local-session";
import { normalizeEmail } from "@/lib/utils/email";

export const AUTH_STORAGE_KEY = LOCAL_AUTH_SESSION_KEY;
export const AUTH_REQUIRED_MESSAGE = "请先使用山理工学生邮箱完成验证。";

export type MockAuthState = LocalAuthSession;

export function createMockAuth(email: string): MockAuthState {
  return {
    authMode: "mock",
    userId: "mock-user",
    email: normalizeEmail(email),
    emailVerified: true,
    loggedInAt: new Date().toISOString()
  };
}

export function saveMockAuth(email: string): MockAuthState {
  return saveLocalAuthSession({
    authMode: "mock",
    userId: "mock-user",
    email,
    emailVerified: true
  });
}

export function readMockAuth(): MockAuthState | undefined {
  return readLocalAuthSession();
}

export function isMockAuthenticated(): boolean {
  return Boolean(readMockAuth());
}

export function clearMockAuth(): void {
  clearLocalAuthSession();
}

export function useRequireMockAuth(): boolean {
  const router = useRouter();
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    if (!isMockAuthenticated()) {
      router.replace("/login?reason=auth");
      return;
    }

    setChecked(true);
  }, [router]);

  return checked;
}
