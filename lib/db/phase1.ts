import type { MbtiResult, Preferences, Profile } from "@/lib/types";

export interface Phase1DbResult<T> {
  ok: boolean;
  data?: T;
  code?: string;
  message?: string;
}

interface ApiResponse<T> {
  ok?: boolean;
  data?: T;
  code?: string;
  message?: string;
}

async function requestPhase1Json<T>(path: string, init?: RequestInit): Promise<Phase1DbResult<T>> {
  try {
    const response = await fetch(path, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...(init?.headers ?? {})
      },
      cache: "no-store"
    });
    const payload = (await response.json().catch(() => ({}))) as ApiResponse<T>;

    if (!response.ok || payload.ok !== true) {
      return {
        ok: false,
        code: payload.code ?? "REQUEST_FAILED",
        message: payload.message
      };
    }

    return { ok: true, data: payload.data };
  } catch {
    return { ok: false, code: "REQUEST_FAILED" };
  }
}

export function getDatabaseProfile() {
  return requestPhase1Json<Profile>("/api/db/profile");
}

export function upsertDatabaseProfile(profile: Profile) {
  return requestPhase1Json<Profile>("/api/db/profile", {
    method: "POST",
    body: JSON.stringify({ profile })
  });
}

export function getDatabaseMbtiResult() {
  return requestPhase1Json<MbtiResult>("/api/db/mbti-result");
}

export function upsertDatabaseMbtiResult(result: MbtiResult) {
  return requestPhase1Json<MbtiResult>("/api/db/mbti-result", {
    method: "POST",
    body: JSON.stringify({ result })
  });
}

export function getDatabasePreferences() {
  return requestPhase1Json<Preferences>("/api/db/preferences");
}

export function upsertDatabasePreferences(preferences: Preferences) {
  return requestPhase1Json<Preferences>("/api/db/preferences", {
    method: "POST",
    body: JSON.stringify({ preferences })
  });
}
