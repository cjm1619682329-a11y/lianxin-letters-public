const missingSupabasePublicEnvMessage =
  "Missing Supabase public environment variables. Set NEXT_PUBLIC_SUPABASE_URL and either NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY or NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local.";

export function getSupabaseUrl() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;

  if (!supabaseUrl) {
    throw new Error(missingSupabasePublicEnvMessage);
  }

  return supabaseUrl;
}

export function getSupabasePublicKey() {
  const supabasePublishableKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const supabasePublicKey = supabasePublishableKey || supabaseAnonKey;

  if (!supabasePublicKey) {
    throw new Error(missingSupabasePublicEnvMessage);
  }

  return supabasePublicKey;
}

export function getSupabasePublicEnv() {
  return {
    supabaseUrl: getSupabaseUrl(),
    supabasePublicKey: getSupabasePublicKey()
  };
}