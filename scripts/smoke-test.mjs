import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const suffix = "@stumail.sdut.edu.cn";
const basicEmailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function isSdutStudentEmail(email) {
  const normalized = String(email).trim().toLowerCase();
  return basicEmailRe.test(normalized) && normalized.endsWith(suffix);
}

const accepted = [
  "202300000000@stumail.sdut.edu.cn",
  "test.name@stumail.sdut.edu.cn",
  "abc123@stumail.sdut.edu.cn",
  " ABC123@STUMAIL.SDUT.EDU.CN "
];
const rejected = [
  "test@sdut.edu.cn",
  "teacher@sdut.edu.cn",
  "office@sdut.edu.cn",
  "test@qq.com",
  "test@163.com",
  "test@gmail.com",
  "test@outlook.com",
  "test@stu.sdut.edu.cn",
  "test@stumail.sdut.com",
  "test@stumail.sdut.edu.cn.fake.com",
  "test@stumail.sdut.edu"
];

for (const email of accepted) {
  if (!isSdutStudentEmail(email)) {
    throw new Error(`Expected accepted email: ${email}`);
  }
}

for (const email of rejected) {
  if (isSdutStudentEmail(email)) {
    throw new Error(`Expected rejected email: ${email}`);
  }
}

const requiredFiles = [
  "app/page.tsx",
  "app/login/page.tsx",
  "app/email-help/page.tsx",
  "app/profile/page.tsx",
  "app/mbti/page.tsx",
  "app/preferences/page.tsx",
  "app/match/page.tsx",
  "app/account/page.tsx",
  "app/admin/page.tsx",
  "app/privacy/page.tsx",
  "app/rules/page.tsx",
  "components/CampusImagePanel.tsx",
  "components/ProfileTrustCard.tsx",
  "components/SafetyMeetingCard.tsx",
  "components/HomeProfileButton.tsx",
  "components/Logo.tsx",
  "constants/index.ts",
  "data/index.ts",
  "data/mock.ts",
  "types/index.ts",
  "lib/utils/email.ts",
  "lib/utils/auth.ts",
  "lib/utils/profile.ts",
  "lib/utils/matching.ts",
  "supabase/migrations/20260516000000_initial_schema.sql",
  ".env.example",
  "README.md"
];

for (const file of requiredFiles) {
  if (!existsSync(join(root, file))) {
    throw new Error(`Missing required file: ${file}`);
  }
}

const readme = readFileSync(join(root, "README.md"), "utf8");
if (!readme.includes("素材与授权说明")) {
  throw new Error("README must include asset authorization notes.");
}

if (!readme.includes("数据存储说明")) {
  throw new Error("README must include data storage notes.");
}

const envExample = readFileSync(join(root, ".env.example"), "utf8");
for (const envName of ["NEXT_PUBLIC_SUPABASE_URL=", "NEXT_PUBLIC_SUPABASE_ANON_KEY="]) {
  if (!envExample.includes(envName)) {
    throw new Error(`.env.example must reserve ${envName}`);
  }
}

if (envExample.includes("NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY")) {
  throw new Error(".env.example must not expose the privileged Supabase key with a NEXT_PUBLIC_ name.");
}

const serviceRoleLine = envExample.split(/\r?\n/).find((line) => line.startsWith("SUPABASE_SERVICE_ROLE_KEY="));
if (serviceRoleLine && serviceRoleLine.trim() !== "SUPABASE_SERVICE_ROLE_KEY=") {
  throw new Error(".env.example may only contain an empty SUPABASE_SERVICE_ROLE_KEY placeholder.");
}

const migration = readFileSync(join(root, "supabase/migrations/20260516000000_initial_schema.sql"), "utf8");
if (migration.includes("profile_contacts")) {
  throw new Error("Migration should use contact_requests only, not profile_contacts.");
}

for (const field of ["qq text", "wechat text", "requester_agreed", "receiver_agreed"]) {
  if (!migration.includes(field)) {
    throw new Error(`Migration must include ${field}.`);
  }
}

const matchingUtils = readFileSync(join(root, "lib/utils/matching.ts"), "utf8");
for (const fn of ["calculateMatchScore", "generateMatchReasons"]) {
  if (!matchingUtils.includes(`function ${fn}`)) {
    throw new Error(`matching.ts must export ${fn}.`);
  }
}

const profileUtils = readFileSync(join(root, "lib/utils/profile.ts"), "utf8");
for (const fn of ["calculateProfileCompleteness", "getTrustBadges"]) {
  if (!profileUtils.includes(`function ${fn}`)) {
    throw new Error(`profile.ts must export ${fn}.`);
  }
}

const sdutConstants = readFileSync(join(root, "lib/constants/sdut.ts"), "utf8");
for (const term of ["sdut-logo.png", "sdut-campus-hero.jpg", "非山东理工大学官方平台"]) {
  if (!sdutConstants.includes(term)) {
    throw new Error(`SDUT constants must include ${term}.`);
  }
}

const safetyCard = readFileSync(join(root, "components/SafetyMeetingCard.tsx"), "utf8");
if (!safetyCard.includes("第一次见面的小提醒")) {
  throw new Error("SafetyMeetingCard must include first-meeting safety tips.");
}

console.log("Smoke test passed: email rules and required project files are present.");
