// Server-only privileged Supabase client factory.
// This file is reserved for controlled server routes only. Do not import it in
// client components or normal pages. This stage must not use it to write data.

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import { getPrivilegedSupabaseEnvStatus } from "@/lib/supabase/privileged-env";
import { getSupabaseUrl } from "@/lib/supabase/env";

type PrivilegedClientResult =
  | { ok: true; supabase: SupabaseClient }
  | { ok: false; code: string; message: string };

export function createPrivilegedSupabaseServerClient(): PrivilegedClientResult {
  const status = getPrivilegedSupabaseEnvStatus();

  if (!status.ok) {
    return {
      ok: false,
      code: status.code === "PRIVILEGED_SUPABASE_ENV_PUBLIC_NAME_FORBIDDEN" ? status.code : "PRIVILEGED_ENV_NOT_CONFIGURED",
      message:
        status.code === "PRIVILEGED_SUPABASE_ENV_PUBLIC_NAME_FORBIDDEN"
          ? status.message
          : "\u771f\u5b9e\u5019\u9009\u6c60 dry-run \u5c1a\u672a\u914d\u7f6e\u670d\u52a1\u7aef\u9ad8\u6743\u9650 key\u3002"
    };
  }

  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!serviceKey) {
    return {
      ok: false,
      code: "PRIVILEGED_ENV_NOT_CONFIGURED",
      message: "\u771f\u5b9e\u5019\u9009\u6c60 dry-run \u5c1a\u672a\u914d\u7f6e\u670d\u52a1\u7aef\u9ad8\u6743\u9650 key\u3002"
    };
  }

  try {
    return {
      ok: true,
      supabase: createClient(getSupabaseUrl(), serviceKey, {
        auth: {
          autoRefreshToken: false,
          persistSession: false
        }
      })
    };
  } catch {
    return {
      ok: false,
      code: "PRIVILEGED_CLIENT_INIT_FAILED",
      message: "\u771f\u5b9e\u5019\u9009\u6c60 dry-run \u670d\u52a1\u7aef\u5ba2\u6237\u7aef\u6682\u4e0d\u53ef\u7528\u3002"
    };
  }
}
