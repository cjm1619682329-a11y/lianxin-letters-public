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

const requiredDocs = [
  "BETA_TESTER_NOTICE.md",
  "BETA_READINESS_CHECKLIST.md",
  "BETA_REGRESSION_PLAN.md",
  "MATCH_PHASE_M_CLEANUP_RESULT.md"
];

for (const relativePath of requiredDocs) {
  if (!existsSync(path.join(projectRoot, relativePath))) {
    throw new Error(`${relativePath} must exist.`);
  }
}

const testerNotice = read("BETA_TESTER_NOTICE.md");
assertIncludes(testerNotice, "非山东理工大学官方平台", "BETA_TESTER_NOTICE.md");
assertIncludes(testerNotice, "内测版", "BETA_TESTER_NOTICE.md");
assertIncludes(testerNotice, "不收集 QQ / 微信 / 手机号", "BETA_TESTER_NOTICE.md");
assertIncludes(testerNotice, "3628842458@qq.com", "BETA_TESTER_NOTICE.md");

const checklist = read("BETA_READINESS_CHECKLIST.md");
for (const needle of [
  "SUPABASE_SERVICE_ROLE_KEY 默认注释",
  "MATCH_WRITE_COMMIT_ENABLED=false",
  "commit-real 默认关闭",
  "批量真实写入未开放",
  "普通前端不能触发真实写入",
  "异性匹配 hard filter"
]) {
  assertIncludes(checklist, needle, "BETA_READINESS_CHECKLIST.md");
}

const cleanupResult = read("MATCH_PHASE_M_CLEANUP_RESULT.md");
for (const marker of [
  "PHASE_M3_CLEANUP_COMPLETED",
  "AUTH_USERS_NOT_DELETED",
  "BULK_WRITE_NOT_OPEN",
  "FRONTEND_CANNOT_TRIGGER_REAL_WRITE",
  "OPPOSITE_GENDER_HARD_FILTER_RETAINED",
  "PHASE_7A_BETA_READINESS_STARTED"
]) {
  assertIncludes(cleanupResult, marker, "MATCH_PHASE_M_CLEANUP_RESULT.md");
}

const docsUpdated = [
  "MATCH_GENERATION_PLAN.md",
  "MATCH_GENERATION_SECURITY_PLAN.md",
  "MATCH_PHASE_M_CLEANUP_RESULT.md",
  "MATCH_PHASE_M_WRITE_RESULT.md",
  "SYNTHETIC_MATCH_TESTING_GUIDE.md"
];
for (const relativePath of docsUpdated) {
  assertIncludes(read(relativePath), "PHASE_7A_BETA_READINESS_STARTED", relativePath);
}

const envExample = read(".env.example");
if (/^\s*NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY\s*=/m.test(envExample)) {
  throw new Error(".env.example must not expose a public service role env variable.");
}

for (const filePath of walk(projectRoot)) {
  const relativePath = path.relative(projectRoot, filePath).replaceAll("\\", "/");
  if (relativePath.startsWith("scripts/")) continue;
  if (relativePath === "lib/supabase/privileged-env.ts") continue;
  if (!/\.(ts|tsx|js|mjs)$/.test(relativePath)) continue;
  const content = readFileSync(filePath, "utf8");
  if (/process\.env\.NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY/.test(content)) {
    throw new Error(`${relativePath} must not read a public service role env variable.`);
  }
}

const matchPage = read("app/match/page.tsx");
if (/privileged-server|SUPABASE_SERVICE_ROLE_KEY/.test(matchPage)) {
  throw new Error("app/match/page.tsx must not reference privileged write helpers.");
}

const route = read("app/api/matching/generate/route.ts");
for (const needle of [
  "commit-real",
  "MATCH_WRITE_COMMIT_ENABLED",
  "SINGLE_SYNTHETIC_MATCH_CONFIRMATION",
  "MATCH_WRITE_DISABLED_PENDING_REVIEW"
]) {
  assertIncludes(route, needle, "app/api/matching/generate/route.ts");
}
const commitHelper = read("lib/matching/commit-real-write.ts");
assertIncludes(commitHelper, "CONFIRM_SINGLE_SYNTHETIC_MATCH_WRITE", "lib/matching/commit-real-write.ts");

const frontendFiles = walk(path.join(projectRoot, "app")).filter((filePath) => /\.(tsx|ts)$/.test(filePath));
for (const filePath of frontendFiles) {
  const relativePath = path.relative(projectRoot, filePath).replaceAll("\\", "/");
  if (relativePath === "app/api/matching/generate/route.ts") continue;
  const content = readFileSync(filePath, "utf8");
  if (/commit-real|MATCH_WRITE_COMMIT_ENABLED|MATCH_WRITE_ALLOWED_TEST_USER_IDS|CONFIRM_SINGLE_SYNTHETIC_MATCH_WRITE/.test(content)) {
    throw new Error(`${relativePath} must not expose commit-real controls to normal frontend routes.`);
  }
}

const migrationStatus = execFileSync("git", ["status", "--short", "--", "supabase/migrations"], {
  cwd: projectRoot,
  encoding: "utf8"
}).trim();
if (migrationStatus) {
  throw new Error(`supabase/migrations must not have changes for beta readiness. Found: ${migrationStatus}`);
}

const packageLockStatus = execFileSync("git", ["status", "--short", "--", "package-lock.json"], {
  cwd: projectRoot,
  encoding: "utf8"
}).trim();
if (packageLockStatus) {
  throw new Error(`package-lock.json must not be modified. Found: ${packageLockStatus}`);
}

console.log("Beta readiness check passed");
