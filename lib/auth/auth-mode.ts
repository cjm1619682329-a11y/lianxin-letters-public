export type AuthMode = "mock" | "supabase";

const DEFAULT_AUTH_MODE: AuthMode = "mock";

export function getAuthMode(): AuthMode {
  const configuredMode = process.env.NEXT_PUBLIC_LIANXIN_AUTH_MODE?.trim().toLowerCase();

  if (configuredMode === "supabase") {
    return "supabase";
  }

  return DEFAULT_AUTH_MODE;
}

export function isMockAuthMode(): boolean {
  return getAuthMode() === "mock";
}

export function isSupabaseAuthMode(): boolean {
  return getAuthMode() === "supabase";
}