import { existsSync, readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function read(relativePath) {
  return readFileSync(path.join(projectRoot, relativePath), "utf8");
}

function assertExists(relativePath) {
  if (!existsSync(path.join(projectRoot, relativePath))) {
    throw new Error(`${relativePath} must exist.`);
  }
}

function assertIncludes(source, needle, label) {
  if (!source.includes(needle)) {
    throw new Error(`${label} must include ${needle}.`);
  }
}

for (const relativePath of [
  "BETA_REGRESSION_RESULT.md",
  "BETA_INVITATION_MESSAGE.md",
  "BETA_FEEDBACK_QUESTIONS.md"
]) {
  assertExists(relativePath);
}

const invitation = read("BETA_INVITATION_MESSAGE.md");
for (const needle of [
  "非山东理工大学官方平台",
  "内测版",
  "不收集 QQ / 微信 / 手机号",
  "3628842458@qq.com",
  "删除测试资料"
]) {
  assertIncludes(invitation, needle, "BETA_INVITATION_MESSAGE.md");
}

const feedback = read("BETA_FEEDBACK_QUESTIONS.md");
for (const needle of [
  "登录验证码",
  "资料填写",
  "MBTI",
  "偏好设置",
  "匹配页",
  "删除测试资料"
]) {
  assertIncludes(feedback, needle, "BETA_FEEDBACK_QUESTIONS.md");
}

const regression = read("BETA_REGRESSION_RESULT.md");
assertIncludes(regression, "未发现阻塞内测的问题", "BETA_REGRESSION_RESULT.md");
assertIncludes(regression, "PHASE_7C_MANUAL_REGRESSION_PASSED", "BETA_REGRESSION_RESULT.md");
assertIncludes(regression, "PHASE_7D_BETA_INVITATION_READY", "BETA_REGRESSION_RESULT.md");

for (const relativePath of [
  "BETA_READINESS_CHECKLIST.md",
  "BETA_REGRESSION_PLAN.md",
  "BETA_TESTER_NOTICE.md",
  "MATCH_GENERATION_PLAN.md",
  "MATCH_GENERATION_SECURITY_PLAN.md"
]) {
  assertIncludes(read(relativePath), "PHASE_7D_BETA_INVITATION_READY", relativePath);
}

const envExample = read(".env.example");
if (/^\s*NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY\s*=/m.test(envExample)) {
  throw new Error(".env.example must not expose NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY.");
}

const route = read("app/api/matching/generate/route.ts");
assertIncludes(route, "commit-real", "app/api/matching/generate/route.ts");
assertIncludes(route, "MATCH_WRITE_COMMIT_ENABLED", "app/api/matching/generate/route.ts");
assertIncludes(route, "MATCH_WRITE_DISABLED_PENDING_REVIEW", "app/api/matching/generate/route.ts");

const matchPage = read("app/match/page.tsx");
if (/privileged-server|SUPABASE_SERVICE_ROLE_KEY/.test(matchPage)) {
  throw new Error("app/match/page.tsx must not reference privileged-server or service role.");
}

const migrationStatus = execFileSync("git", ["status", "--short", "--", "supabase/migrations"], {
  cwd: projectRoot,
  encoding: "utf8"
}).trim();
if (migrationStatus) {
  throw new Error(`supabase/migrations must not have changes. Found: ${migrationStatus}`);
}

const packageLockStatus = execFileSync("git", ["status", "--short", "--", "package-lock.json"], {
  cwd: projectRoot,
  encoding: "utf8"
}).trim();
if (packageLockStatus) {
  throw new Error(`package-lock.json must not be modified. Found: ${packageLockStatus}`);
}

console.log("Beta invitation materials check passed");