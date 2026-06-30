import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function read(relativePath) {
  return readFileSync(path.join(projectRoot, relativePath), "utf8");
}

function assertIncludes(source, needle, label) {
  if (!source.includes(needle)) {
    throw new Error(`${label} must include ${needle}.`);
  }
}

function walk(dir, files = []) {
  for (const entry of readdirSync(dir)) {
    if ([".git", ".next", "node_modules", ".npm-cache"].includes(entry)) continue;
    if (entry === ".env.local") continue;
    const fullPath = path.join(dir, entry);
    const stats = statSync(fullPath);
    if (stats.isDirectory()) {
      walk(fullPath, files);
    } else {
      files.push(fullPath);
    }
  }
  return files;
}

const betaNoticePath = path.join(projectRoot, "components", "BetaNotice.tsx");
const betaNoticeCssPath = path.join(projectRoot, "components", "BetaNotice.module.css");
if (!existsSync(betaNoticePath) || !existsSync(betaNoticeCssPath)) {
  throw new Error("BetaNotice component and CSS module must exist.");
}

const betaNotice = read("components/BetaNotice.tsx");
for (const needle of ["内测版", "非山东理工大学官方平台", "过度隐私", "受控测试"]) {
  assertIncludes(betaNotice, needle, "components/BetaNotice.tsx");
}
assertIncludes(betaNotice, "lianxin_beta_notice_dismissed", "components/BetaNotice.tsx");

const appLayout = read("app/layout.tsx");
assertIncludes(appLayout, "BetaNotice", "app/layout.tsx");

const appNav = read("components/AppNav.tsx");
assertIncludes(appNav, "3628842458@qq.com", "components/AppNav.tsx");
assertIncludes(appNav, "内测反馈请说明你在哪个页面遇到问题", "components/AppNav.tsx");
assertIncludes(appNav, "登录、资料、MBTI、偏好、页面文案或 bug", "components/AppNav.tsx");

const componentAndAppFiles = walk(projectRoot).filter((filePath) => {
  const relativePath = path.relative(projectRoot, filePath).replaceAll("\\", "/");
  if (!/^(app|components)\//.test(relativePath)) return false;
  return /\.(ts|tsx)$/.test(relativePath);
});

for (const filePath of componentAndAppFiles) {
  const relativePath = path.relative(projectRoot, filePath).replaceAll("\\", "/");
  const content = readFileSync(filePath, "utf8");
  if (/<(?:input|textarea|select)\b[^>]*(?:qq|wechat|weixin|微信|QQ|手机号|phone|mobile)/i.test(content)) {
    throw new Error(`${relativePath} appears to add a QQ/WeChat/phone collection field.`);
  }
}

const route = read("app/api/matching/generate/route.ts");
assertIncludes(route, "MATCH_WRITE_COMMIT_ENABLED", "app/api/matching/generate/route.ts");
assertIncludes(route, "SINGLE_SYNTHETIC_MATCH_CONFIRMATION", "app/api/matching/generate/route.ts");
assertIncludes(read("lib/matching/commit-real-write.ts"), "CONFIRM_SINGLE_SYNTHETIC_MATCH_WRITE", "lib/matching/commit-real-write.ts");

const matchPage = read("app/match/page.tsx");
if (/privileged-server|SUPABASE_SERVICE_ROLE_KEY/.test(matchPage)) {
  throw new Error("app/match/page.tsx must not reference privileged-server or service role.");
}

const envExample = read(".env.example");
if (/^\s*NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY\s*=/m.test(envExample)) {
  throw new Error(".env.example must not expose NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY.");
}

for (const filePath of componentAndAppFiles) {
  const relativePath = path.relative(projectRoot, filePath).replaceAll("\\", "/");
  const content = readFileSync(filePath, "utf8");
  if (/process\.env\.NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY/.test(content)) {
    throw new Error(`${relativePath} must not read NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY.`);
  }
}

const frontendCommitReferences = componentAndAppFiles.filter((filePath) => {
  const relativePath = path.relative(projectRoot, filePath).replaceAll("\\", "/");
  return relativePath !== "app/api/matching/generate/route.ts";
}).filter((filePath) => /commit-real|MATCH_WRITE_COMMIT_ENABLED|MATCH_WRITE_ALLOWED_TEST_USER_IDS/.test(readFileSync(filePath, "utf8")));

if (frontendCommitReferences.length > 0) {
  throw new Error("Normal frontend files must not expose commit-real controls.");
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

console.log("Beta UI readiness check passed");
