import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const require = createRequire(import.meta.url);
const ts = require("typescript");
const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const cache = new Map();

function loadTsFile(filePath) {
  const normalizedPath = path.normalize(filePath);
  if (cache.has(normalizedPath)) return cache.get(normalizedPath).exports;

  const source = readFileSync(normalizedPath, "utf8");
  const transpiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      esModuleInterop: true
    }
  }).outputText;

  const module = { exports: {} };
  cache.set(normalizedPath, module);

  const localRequire = (specifier) => {
    if (specifier.startsWith(".")) {
      const resolved = path.resolve(path.dirname(normalizedPath), specifier);
      return loadTsFile(resolved.endsWith(".ts") ? resolved : `${resolved}.ts`);
    }
    return require(specifier);
  };

  vm.runInNewContext(transpiled, { module, exports: module.exports, require: localRequire, console }, { filename: normalizedPath });
  return module.exports;
}

function loadTsModule(relativePath) {
  return loadTsFile(path.join(projectRoot, relativePath));
}

const envExampleSource = readFileSync(path.join(projectRoot, ".env.example"), "utf8");
if (!envExampleSource.includes("MATCH_GENERATION_ADMIN_SECRET=")) {
  throw new Error(".env.example must include MATCH_GENERATION_ADMIN_SECRET placeholder.");
}

if (/NEXT_PUBLIC_MATCH_GENERATION_ADMIN_SECRET/.test(envExampleSource)) {
  throw new Error("MATCH_GENERATION_ADMIN_SECRET must not be prefixed with NEXT_PUBLIC_.");
}

const generateRoutePath = path.join(projectRoot, "app", "api", "matching", "generate", "route.ts");
const generateRouteSource = readFileSync(generateRoutePath, "utf8");

if (/createClient\s*\(|createServerClient\s*\(|process\.env\.SUPABASE_SERVICE_ROLE_KEY/.test(generateRouteSource)) {
  throw new Error("Generate route must not create or read a privileged Supabase client.");
}

if (!generateRouteSource.includes("MATCH_GENERATION_REQUIRES_CONTROLLED_SERVER_FLOW")) {
  throw new Error("Generate route must keep the controlled server flow gate.");
}

if (/\.insert\s*\(|\.upsert\s*\(|\.from\s*\(\s*["'`]matches["'`]/.test(generateRouteSource)) {
  throw new Error("Generate route must not write to matches.");
}

const fixtureSource = readFileSync(path.join(projectRoot, "lib", "matching", "generation-fixtures.ts"), "utf8");
if (/@stumail\.sdut\.edu\.cn|token|session|refresh_token/i.test(fixtureSource)) {
  throw new Error("Dry-run fixture must not contain real school emails, tokens, or sessions.");
}

const { generateMatchDrafts } = loadTsModule("lib/matching/generator.ts");
const { matchGenerationFixtureOptions, matchGenerationFixtureUsers } = loadTsModule("lib/matching/generation-fixtures.ts");

const result = generateMatchDrafts(matchGenerationFixtureUsers, matchGenerationFixtureOptions);
const generatedPairs = result.drafts.map((draft) => [draft.userAId, draft.userBId].sort().join("::"));

if (generatedPairs.some((pair) => pair.includes("fixture-boy-a") && pair.includes("fixture-boy-same-gender"))) {
  throw new Error("Same-gender users must not generate match drafts.");
}

const sensitivePattern = /@|email|token|session|jwt|opening_line|refresh|access/i;
const sensitiveReason = result.drafts.flatMap((draft) => draft.reasons).find((reason) => sensitivePattern.test(reason));

if (sensitiveReason) {
  throw new Error("Match reasons must not contain email, token, session, JWT, or opening line references.");
}

if (result.drafts.length === 0) {
  throw new Error("Expected at least one safe opposite-gender match draft for the security sample.");
}

console.log("Match generation security check passed");