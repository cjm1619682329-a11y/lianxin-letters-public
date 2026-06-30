import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function read(relativePath) {
  return readFileSync(path.join(projectRoot, relativePath), "utf8");
}

function walk(dir, predicate, results = []) {
  for (const entry of readdirSync(dir)) {
    const fullPath = path.join(dir, entry);
    const stat = statSync(fullPath);
    if (stat.isDirectory()) {
      walk(fullPath, predicate, results);
    } else if (predicate(fullPath)) {
      results.push(fullPath);
    }
  }
  return results;
}

const envExample = read(".env.example");
if (!/^SUPABASE_SERVICE_ROLE_KEY=$/m.test(envExample)) {
  throw new Error(".env.example must include an empty SUPABASE_SERVICE_ROLE_KEY placeholder.");
}

if (/NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY/.test(envExample)) {
  throw new Error("Privileged Supabase key must not use a NEXT_PUBLIC_ name.");
}

const serviceRoleLine = envExample.split(/\r?\n/).find((line) => line.startsWith("SUPABASE_SERVICE_ROLE_KEY="));
if (serviceRoleLine && serviceRoleLine.trim() !== "SUPABASE_SERVICE_ROLE_KEY=") {
  throw new Error("SUPABASE_SERVICE_ROLE_KEY placeholder must not contain a real-looking value.");
}

const pageFiles = walk(path.join(projectRoot, "app"), (filePath) => filePath.endsWith("page.tsx"));
for (const filePath of pageFiles) {
  const source = readFileSync(filePath, "utf8");
  if (source.includes("SUPABASE_SERVICE_ROLE_KEY")) {
    throw new Error(`Client/page file must not reference SUPABASE_SERVICE_ROLE_KEY: ${path.relative(projectRoot, filePath)}`);
  }
}

const matchPage = read("app/match/page.tsx");
if (/service_role|SUPABASE_SERVICE_ROLE_KEY/i.test(matchPage)) {
  throw new Error("app/match/page.tsx must not reference privileged Supabase keys.");
}

const generateRoute = read("app/api/matching/generate/route.ts");
if (/createClient\s*\(/.test(generateRoute) || /createServerClient\s*\(/.test(generateRoute) || /process\.env\.SUPABASE_SERVICE_ROLE_KEY/.test(generateRoute)) {
  throw new Error("Generate route must not create a privileged Supabase client in this stage.");
}

if (/from\s*\(\s*["'`]profiles["'`]\s*\)/i.test(generateRoute)) {
  throw new Error("Generate route must not read real profiles in this stage.");
}

if (/insert\s+into\s+matches/i.test(generateRoute) || /from\s*\(\s*["'`]matches["'`]\s*\)\s*\.\s*insert/i.test(generateRoute)) {
  throw new Error("Generate route must not write matches in this stage.");
}

console.log("Privileged env safety check passed");