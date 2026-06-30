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

  vm.runInNewContext(transpiled, { module, exports: module.exports, require: localRequire, console, process }, { filename: normalizedPath });
  return module.exports;
}

function loadTsModule(relativePath) {
  return loadTsFile(path.join(projectRoot, relativePath));
}

const envExample = readFileSync(path.join(projectRoot, ".env.example"), "utf8");
if (!envExample.includes("MATCH_GENERATION_ADMIN_SECRET=")) {
  throw new Error(".env.example must include MATCH_GENERATION_ADMIN_SECRET placeholder.");
}

if (/NEXT_PUBLIC_MATCH_GENERATION_ADMIN_SECRET/.test(envExample)) {
  throw new Error("MATCH_GENERATION_ADMIN_SECRET must not be prefixed with NEXT_PUBLIC_.");
}

const routeSource = readFileSync(path.join(projectRoot, "app", "api", "matching", "generate", "route.ts"), "utf8");
if (/createClient\s*\(|createServerClient\s*\(|process\.env\.SUPABASE_SERVICE_ROLE_KEY/.test(routeSource)) {
  throw new Error("Generate route must not create or read a privileged Supabase client.");
}

if (/from\s*\(\s*["'`]profiles["'`]\s*\)/i.test(routeSource)) {
  throw new Error("Generate route must not read real candidate profiles.");
}

if (/insert\s+into\s+matches/i.test(routeSource) || /from\s*\(\s*["'`]matches["'`]\s*\)\s*\.\s*insert/i.test(routeSource)) {
  throw new Error("Generate route must not write matches.");
}

if (!routeSource.includes("verifyMatchGenerationAdminSecret")) {
  throw new Error("Fixture dry-run must use the generation gate helper.");
}

const gateSource = readFileSync(path.join(projectRoot, "lib", "matching", "generation-gate.ts"), "utf8");
if (/console\s*\./.test(gateSource)) {
  throw new Error("Generation gate must not log secrets or gate details.");
}

if (!gateSource.includes("process.env.MATCH_GENERATION_ADMIN_SECRET")) {
  throw new Error("Generation gate must read MATCH_GENERATION_ADMIN_SECRET from process.env only.");
}

const { generateMatchDrafts } = loadTsModule("lib/matching/generator.ts");
const { matchGenerationFixtureOptions, matchGenerationFixtureUsers } = loadTsModule("lib/matching/generation-fixtures.ts");
const result = generateMatchDrafts(matchGenerationFixtureUsers, matchGenerationFixtureOptions);
const sameGenderDraft = result.drafts.find((draft) => [draft.userAId, draft.userBId].sort().join("::").includes("fixture-boy-a::fixture-boy-same-gender"));

if (sameGenderDraft) {
  throw new Error("Same-gender fixture users must not generate a match draft.");
}

console.log("Match generation gate check passed");