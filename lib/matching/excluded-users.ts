// Server-only helper for excluding clearly synthetic/internal users from real match generation.
// It reads only process.env.MATCH_EXCLUDED_USER_IDS and never returns or logs the raw env value.

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function normalizeUserId(value: unknown) {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

export function getConfiguredExcludedUserIds() {
  return new Set(
    (process.env.MATCH_EXCLUDED_USER_IDS ?? "")
      .split(/[,\s]+/)
      .map(normalizeUserId)
      .filter((id) => UUID_PATTERN.test(id))
  );
}

export function isUserIdConfiguredExcluded(userId: unknown, excludedUserIds = getConfiguredExcludedUserIds()) {
  const normalized = normalizeUserId(userId);
  return Boolean(normalized && excludedUserIds.has(normalized));
}

export function hasConfiguredUserExclusions(excludedUserIds = getConfiguredExcludedUserIds()) {
  return excludedUserIds.size > 0;
}
