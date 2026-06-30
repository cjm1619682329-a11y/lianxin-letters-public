// Server-only privileged Supabase environment status helpers.
// This stage must not use these helpers to create a Supabase client or perform
// real database reads/writes. They only report safe configuration state.

export type PrivilegedSupabaseEnvCode =
  | "PRIVILEGED_SUPABASE_ENV_CONFIGURED"
  | "PRIVILEGED_SUPABASE_ENV_NOT_CONFIGURED"
  | "PRIVILEGED_SUPABASE_ENV_PUBLIC_NAME_FORBIDDEN";

export interface PrivilegedSupabaseEnvStatus {
  ok: boolean;
  configured: boolean;
  publicNamePresent: boolean;
  code: PrivilegedSupabaseEnvCode;
  message: string;
}

function hasValue(value: unknown) {
  return typeof value === "string" && value.trim().length > 0;
}

export function assertPrivilegedEnvNotPublic() {
  return !hasValue(process.env.NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY);
}

export function getPrivilegedSupabaseEnvStatus(): PrivilegedSupabaseEnvStatus {
  const publicNamePresent = !assertPrivilegedEnvNotPublic();

  if (publicNamePresent) {
    return {
      ok: false,
      configured: false,
      publicNamePresent,
      code: "PRIVILEGED_SUPABASE_ENV_PUBLIC_NAME_FORBIDDEN",
      message: "高权限 Supabase 变量不能以 NEXT_PUBLIC_ 开头。"
    };
  }

  const configured = hasValue(process.env.SUPABASE_SERVICE_ROLE_KEY);

  if (!configured) {
    return {
      ok: false,
      configured,
      publicNamePresent,
      code: "PRIVILEGED_SUPABASE_ENV_NOT_CONFIGURED",
      message: "高权限 Supabase 变量尚未配置，本阶段不会读取真实候选池。"
    };
  }

  return {
    ok: true,
    configured,
    publicNamePresent,
    code: "PRIVILEGED_SUPABASE_ENV_CONFIGURED",
    message: "高权限 Supabase 变量仅在服务端环境中可用。"
  };
}