export const MATCH_GENERATION_ADMIN_HEADER = "x-lianxin-match-admin-secret";

export type MatchGenerationGateCode =
  | "MATCH_GENERATION_AUTHORIZED"
  | "MATCH_GENERATION_ADMIN_SECRET_NOT_CONFIGURED"
  | "MATCH_GENERATION_UNAUTHORIZED";

export interface MatchGenerationGateResult {
  ok: boolean;
  code: MatchGenerationGateCode;
  message: string;
}

function getConfiguredAdminSecret() {
  const value = process.env.MATCH_GENERATION_ADMIN_SECRET;
  return typeof value === "string" ? value.trim() : "";
}

function constantTimeEqual(left: string, right: string) {
  if (left.length !== right.length) return false;

  let difference = 0;
  for (let index = 0; index < left.length; index += 1) {
    difference |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }

  return difference === 0;
}

export function isMatchGenerationAdminConfigured() {
  return getConfiguredAdminSecret().length > 0;
}

export function getMatchGenerationGateStatus(): MatchGenerationGateResult {
  if (!isMatchGenerationAdminConfigured()) {
    return {
      ok: false,
      code: "MATCH_GENERATION_ADMIN_SECRET_NOT_CONFIGURED",
      message: "匹配生成门禁尚未配置，本阶段不会执行真实生成。"
    };
  }

  return {
    ok: true,
    code: "MATCH_GENERATION_AUTHORIZED",
    message: "匹配生成门禁已配置。"
  };
}

export function verifyMatchGenerationAdminSecret(request: Request): MatchGenerationGateResult {
  const configuredSecret = getConfiguredAdminSecret();

  if (!configuredSecret) {
    return {
      ok: false,
      code: "MATCH_GENERATION_ADMIN_SECRET_NOT_CONFIGURED",
      message: "匹配生成门禁尚未配置，本阶段不会执行真实生成。"
    };
  }

  const providedSecret = request.headers.get(MATCH_GENERATION_ADMIN_HEADER)?.trim() ?? "";
  if (!providedSecret || !constantTimeEqual(providedSecret, configuredSecret)) {
    return {
      ok: false,
      code: "MATCH_GENERATION_UNAUTHORIZED",
      message: "无权触发匹配生成预演。"
    };
  }

  return {
    ok: true,
    code: "MATCH_GENERATION_AUTHORIZED",
    message: "匹配生成门禁校验通过。"
  };
}