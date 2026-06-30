import { createBrowserClient } from "@supabase/ssr";

import { getSupabasePublicEnv } from "@/lib/supabase/env";

export function createSupabaseBrowserClient() {
  const { supabaseUrl, supabasePublicKey } = getSupabasePublicEnv();

  return createBrowserClient(supabaseUrl, supabasePublicKey);
}