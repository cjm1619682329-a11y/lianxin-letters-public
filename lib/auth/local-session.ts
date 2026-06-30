import { isSdutStudentEmail, normalizeStudentEmail } from "@/lib/auth/student-email";
import { readJson, removeItem, writeJson } from "@/lib/utils/storage";

export const LOCAL_AUTH_SESSION_KEY = "sdut_match_auth";

export type LocalAuthMode = "mock" | "supabase";

export interface LocalAuthSession {
  authMode: LocalAuthMode;
  userId: string;
  email: string;
  emailVerified: boolean;
  loggedInAt: string;
}

export interface SaveLocalAuthSessionInput {
  authMode: LocalAuthMode;
  userId: string;
  email: string;
  emailVerified?: boolean;
  loggedInAt?: string;
}

export function saveLocalAuthSession(input: SaveLocalAuthSessionInput): LocalAuthSession {
  const session: LocalAuthSession = {
    authMode: input.authMode,
    userId: input.userId,
    email: normalizeStudentEmail(input.email),
    emailVerified: input.emailVerified ?? true,
    loggedInAt: input.loggedInAt ?? new Date().toISOString()
  };

  writeJson(LOCAL_AUTH_SESSION_KEY, session);
  return session;
}

export function readLocalAuthSession(): LocalAuthSession | undefined {
  const session = readJson<Partial<LocalAuthSession> | undefined>(LOCAL_AUTH_SESSION_KEY, undefined);

  if (!session?.emailVerified || !session.email || !isSdutStudentEmail(session.email)) {
    return undefined;
  }

  return {
    authMode: session.authMode === "supabase" ? "supabase" : "mock",
    userId: session.userId || "mock-user",
    email: normalizeStudentEmail(session.email),
    emailVerified: true,
    loggedInAt: session.loggedInAt || new Date().toISOString()
  };
}

export function clearLocalAuthSession(): void {
  removeItem(LOCAL_AUTH_SESSION_KEY);
}

export function getLocalAuthEmail(): string | undefined {
  return readLocalAuthSession()?.email;
}

export function getLocalAuthUserId(): string | undefined {
  return readLocalAuthSession()?.userId;
}
