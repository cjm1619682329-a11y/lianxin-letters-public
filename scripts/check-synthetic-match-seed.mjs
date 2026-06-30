import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const seedRelativePath = "supabase/drafts/004_synthetic_matching_test_seed.sql";
const seedPath = path.join(projectRoot, seedRelativePath);
const guidePath = path.join(projectRoot, "SYNTHETIC_MATCH_TESTING_GUIDE.md");
const male = "\u7537";
const female = "\u5973";

if (!existsSync(seedPath)) {
  throw new Error("Synthetic matching seed template is missing.");
}

if (seedRelativePath.includes("migrations")) {
  throw new Error("Synthetic matching seed template must not be in migrations.");
}

if (!existsSync(guidePath)) {
  throw new Error("Synthetic matching testing guide is missing.");
}

const seed = readFileSync(seedPath, "utf8");
const guide = readFileSync(guidePath, "utf8");

if (!seed.includes("DO NOT EXECUTE DIRECTLY")) {
  throw new Error("Synthetic seed must include DO NOT EXECUTE DIRECTLY.");
}

for (const placeholder of ["A_USER_ID_HERE", "B_USER_ID_HERE", "A_TEST_EMAIL_HERE", "B_TEST_EMAIL_HERE"]) {
  if (!seed.includes(placeholder)) {
    throw new Error(`Synthetic seed missing placeholder: ${placeholder}`);
  }
  if (!guide.includes(placeholder)) {
    throw new Error(`Synthetic guide must mention placeholder replacement: ${placeholder}`);
  }
}

if (!/Replace every placeholder before running this file/i.test(seed)) {
  throw new Error("Synthetic seed comments must clearly require placeholder replacement.");
}

const selfComparePlaceholders = ["A_USER_ID_HERE", "B_USER_ID_HERE", "A_TEST_EMAIL_HERE", "B_TEST_EMAIL_HERE"];
for (const placeholder of selfComparePlaceholders) {
  const escaped = placeholder.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const selfComparePattern = new RegExp(`'${escaped}'\\s*=\\s*'${escaped}'`, "i");
  if (selfComparePattern.test(seed)) {
    throw new Error(`Synthetic seed guard must not use placeholder self-comparison: ${placeholder}`);
  }
}

for (const requiredGuardToken of ["uuid_pattern", "!~* uuid_pattern", "position('@' in seed_a_email)", "seed_a_user_id = seed_b_user_id", "lower(seed_a_email) = lower(seed_b_email)"]) {
  if (!seed.includes(requiredGuardToken)) {
    throw new Error(`Synthetic seed guard missing format/uniqueness check: ${requiredGuardToken}`);
  }
}


if (!/Do not run the template directly/i.test(guide) || !/replace every placeholder/i.test(guide)) {
  throw new Error("Synthetic guide must clearly say not to run the unreplaced template.");
}

if (!guide.includes(male) || !guide.includes(female)) {
  throw new Error("Synthetic guide must document the current database gender values.");
}

const mojibakePattern = /[\u00e5\u00e7\u00e6\u00e8\u00e9]/u;
if (mojibakePattern.test(seed)) {
  throw new Error("Synthetic seed must not contain mojibake text such as incorrectly encoded Chinese.");
}

if (seed.includes("'?'") || seed.includes("'?'")) {
  throw new Error("Synthetic seed must use PostgreSQL Unicode escape for Chinese gender values, not raw quoted Chinese.");
}


const profileInsertStart = seed.search(/insert\s+into\s+public\.profiles\s*\(/i);
const mbtiInsertStart = seed.search(/insert\s+into\s+public\.mbti_results\s*\(/i);
if (profileInsertStart < 0 || mbtiInsertStart < 0 || profileInsertStart > mbtiInsertStart) {
  throw new Error("Synthetic seed must contain a profiles insert before mbti_results.");
}

const profilesBlock = seed.slice(profileInsertStart, mbtiInsertStart);
if (!/insert\s+into\s+public\.profiles\s*\([\s\S]*?user_id[\s\S]*?email[\s\S]*?gender[\s\S]*?nickname[\s\S]*?email_verified[\s\S]*?\)/i.test(profilesBlock)) {
  throw new Error("Profiles upsert must use an explicit column list including user_id, email, gender, nickname, email_verified.");
}

if (!/as\s+seed_profile\s*\([\s\S]*?user_id[\s\S]*?email[\s\S]*?gender[\s\S]*?nickname[\s\S]*?email_verified[\s\S]*?\)/i.test(profilesBlock)) {
  throw new Error("Profiles upsert must use a named seed_profile column list so values cannot rely on table order.");
}

if (!profilesBlock.includes("U&'\\7537'::text") || !profilesBlock.includes("U&'\\5973'::text")) {
  throw new Error("Profiles upsert must write gender values using the database-safe Unicode forms for male/female Chinese labels.");
}

if (/(?:true|false|'t'|'f')\s*(?:::text)?\s*(?:,|\))\s*(?:--[^\n]*)?\n\s*'?Synthetic User/i.test(profilesBlock)) {
  throw new Error("Profiles upsert appears to put a boolean/t/f value before nickname; gender/email_verified may be misordered.");
}

if (/\b(?:true|false)\s+as\s+gender\b/i.test(profilesBlock) || /'?[tf]'?\s+as\s+gender\b/i.test(profilesBlock)) {
  throw new Error("Profiles upsert must not alias true/false/t/f as gender.");
}



const preferencesInsertStart = seed.search(/insert\s+into\s+public\.preferences\s*\(/i);
if (preferencesInsertStart < 0) {
  throw new Error("Synthetic seed must contain a preferences insert.");
}

const preferencesBlock = seed.slice(preferencesInsertStart);
if (!/insert\s+into\s+public\.preferences\s*\([\s\S]*?user_id[\s\S]*?preferred_gender[\s\S]*?min_height_cm[\s\S]*?max_height_cm[\s\S]*?\)/i.test(preferencesBlock)) {
  throw new Error("Preferences upsert must use an explicit column list including user_id and preferred_gender.");
}

if (!/as\s+seed_preferences\s*\([\s\S]*?user_id[\s\S]*?preferred_gender[\s\S]*?min_height_cm[\s\S]*?max_height_cm[\s\S]*?\)/i.test(preferencesBlock)) {
  throw new Error("Preferences upsert must use a named seed_preferences column list so values cannot rely on table order.");
}

if (!preferencesBlock.includes("U&'\\5973'::text") || !preferencesBlock.includes("U&'\\7537'::text")) {
  throw new Error("Preferences preferred_gender must use database-safe Unicode forms for female/male Chinese labels.");
}

if (preferencesBlock.includes("'?'") || preferencesBlock.includes("'?'")) {
  throw new Error("Preferences preferred_gender must not use raw quoted Chinese gender values.");
}

if (/\b(?:true|false)\s+as\s+preferred_gender\b/i.test(preferencesBlock) || /'?[tf]'?\s+as\s+preferred_gender\b/i.test(preferencesBlock)) {
  throw new Error("Preferences upsert must not alias true/false/t/f as preferred_gender.");
}

const quoteCount = (seed.match(/'/g) ?? []).length;
if (quoteCount % 2 !== 0) {
  throw new Error("Synthetic seed has an odd number of single quotes; a SQL string may be unterminated.");
}

const arrayExpressions = [...seed.matchAll(/array\[([\s\S]*?)\]::text\[\]/gi)];
if (arrayExpressions.length === 0) {
  throw new Error("Synthetic seed should contain text[] array expressions.");
}

for (const match of arrayExpressions) {
  const body = match[1].trim();
  if (body === "") continue;
  const localQuoteCount = (body.match(/'/g) ?? []).length;
  if (localQuoteCount % 2 !== 0) {
    throw new Error(`Synthetic seed has an unterminated string inside array expression: ${body}`);
  }
  const withoutValues = body.replace(/'([A-Za-z0-9-]+)'/g, "VALUE").replace(/\s+/g, "");
  if (!/^VALUE(,VALUE)*$/.test(withoutValues)) {
    throw new Error(`Synthetic seed array values must be simple ASCII slugs: ${body}`);
  }
}

for (const requiredSlug of ["no-pressure-replies", "slow-paced-chat", "campus-walk", "library-study"]) {
  if (!seed.includes(requiredSlug)) {
    throw new Error(`Synthetic seed should include safe slug: ${requiredSlug}`);
  }
}

if (seed.includes("serious-conversation")) {
  throw new Error("Synthetic seed should use slow-paced-chat instead of serious-conversation to avoid prior quoted-string confusion.");
}

const forbiddenFragments = [
  /insert\s+into\s+public\.matches/i,
  /contact_consents/i,
  /opening_line/i,
  /\btoken\b/i,
  /\bsession\b/i,
  /refresh_token/i,
  /service_role/i,
  /auth\.users/i,
  /public\.storage/i
];

for (const pattern of forbiddenFragments) {
  if (pattern.test(seed)) {
    throw new Error(`Synthetic seed contains forbidden fragment: ${pattern}`);
  }
}

const touchedTables = [...seed.matchAll(/\b(?:insert\s+into|update|from)\s+public\.([a-z_]+)/gi)].map((match) => match[1]);
const allowedTables = new Set(["profiles", "mbti_results", "preferences"]);
for (const table of touchedTables) {
  if (!allowedTables.has(table)) {
    throw new Error(`Synthetic seed touches disallowed table: ${table}`);
  }
}

for (const requiredTable of allowedTables) {
  if (!touchedTables.includes(requiredTable)) {
    throw new Error(`Synthetic seed does not touch required table: ${requiredTable}`);
  }
}

console.log("Synthetic match seed check passed");
