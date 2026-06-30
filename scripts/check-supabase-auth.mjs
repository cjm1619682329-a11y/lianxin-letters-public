import { readFile } from "node:fs/promises";
import path from "node:path";

const envPath = path.join(process.cwd(), ".env.local");
const missingMessage = "Supabase env is missing";

function parseEnv(content) {
  const env = new Map();

  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();

    if (!line || line.startsWith("#")) {
      continue;
    }

    const normalizedLine = line.startsWith("export ") ? line.slice(7).trim() : line;
    const separatorIndex = normalizedLine.indexOf("=");

    if (separatorIndex <= 0) {
      continue;
    }

    const key = normalizedLine.slice(0, separatorIndex).trim();
    let value = normalizedLine.slice(separatorIndex + 1).trim();

    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    env.set(key, value);
  }

  return env;
}

function getSupabaseEnv(env) {
  const supabaseUrl = env.get("NEXT_PUBLIC_SUPABASE_URL")?.trim();
  const supabasePublicKey =
    env.get("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY")?.trim() ||
    env.get("NEXT_PUBLIC_SUPABASE_ANON_KEY")?.trim();

  if (!supabaseUrl || !supabasePublicKey) {
    throw new Error("MISSING_ENV");
  }

  if (supabasePublicKey.startsWith("sb_secret_")) {
    throw new Error("INVALID_PUBLIC_KEY");
  }

  let parsedUrl;

  try {
    parsedUrl = new URL(supabaseUrl);
  } catch {
    throw new Error("INVALID_URL");
  }

  if (!["https:", "http:"].includes(parsedUrl.protocol) || !parsedUrl.hostname) {
    throw new Error("INVALID_URL");
  }

  return {
    authSettingsUrl: new URL("/auth/v1/settings", parsedUrl).toString(),
    supabasePublicKey
  };
}

async function main() {
  let envFile;

  try {
    envFile = await readFile(envPath, "utf8");
  } catch {
    console.error(missingMessage);
    process.exit(1);
  }

  let authSettingsUrl;
  let supabasePublicKey;

  try {
    ({ authSettingsUrl, supabasePublicKey } = getSupabaseEnv(parseEnv(envFile)));
  } catch (error) {
    if (error instanceof Error && error.message === "MISSING_ENV") {
      console.error(missingMessage);
    } else if (error instanceof Error && error.message === "INVALID_URL") {
      console.error("Supabase Auth connectivity check failed: invalid URL");
    } else if (error instanceof Error && error.message === "INVALID_PUBLIC_KEY") {
      console.error("Supabase Auth connectivity check failed: invalid public key type");
    } else {
      console.error("Supabase Auth connectivity check failed: configuration error");
    }
    process.exit(1);
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);

  try {
    const response = await fetch(authSettingsUrl, {
      method: "GET",
      headers: {
        Accept: "application/json",
        apikey: supabasePublicKey,
        Authorization: `Bearer ${supabasePublicKey}`
      },
      signal: controller.signal
    });

    if (!response.ok) {
      console.error(`Supabase Auth connectivity check failed: HTTP status ${response.status}`);
      process.exit(1);
    }

    console.log("Supabase Auth connectivity check passed");
  } catch (error) {
    const errorType = error instanceof Error && error.name === "AbortError" ? "timeout" : "network error";
    console.error(`Supabase Auth connectivity check failed: ${errorType}`);
    process.exit(1);
  } finally {
    clearTimeout(timeout);
  }
}

main();