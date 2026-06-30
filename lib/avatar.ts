interface AvatarPreviewResponse {
  ok?: boolean;
  signedUrl?: string;
}

interface AvatarPreviewCacheEntry {
  signedUrl: string;
  expiresAt: number;
}

interface AvatarPreviewOptions {
  forceRefresh?: boolean;
}

const AVATAR_PREVIEW_CACHE_TTL_MS = 4 * 60 * 1000;
const avatarPreviewCache = new Map<string, AvatarPreviewCacheEntry>();

function readUsableCache(avatarPath: string) {
  const cached = avatarPreviewCache.get(avatarPath);

  if (!cached) return "";

  if (cached.expiresAt <= Date.now()) {
    avatarPreviewCache.delete(avatarPath);
    return "";
  }

  return cached.signedUrl;
}

export function getCachedAvatarPreviewUrl(avatarPath?: string | null) {
  return avatarPath ? readUsableCache(avatarPath) : "";
}

export function clearAvatarPreviewCache(avatarPath?: string | null) {
  if (avatarPath) {
    avatarPreviewCache.delete(avatarPath);
  }
}

export async function getOwnAvatarPreviewUrl(avatarPath?: string | null, options: AvatarPreviewOptions = {}) {
  if (!avatarPath) return "";

  if (!options.forceRefresh) {
    const cached = readUsableCache(avatarPath);
    if (cached) return cached;
  }

  try {
    const response = await fetch("/api/storage/profile-avatar?avatarPath=" + encodeURIComponent(avatarPath), {
      cache: "no-store"
    });
    const payload = (await response.json().catch(() => ({}))) as AvatarPreviewResponse;

    if (response.ok && payload.ok === true && typeof payload.signedUrl === "string") {
      avatarPreviewCache.set(avatarPath, {
        signedUrl: payload.signedUrl,
        expiresAt: Date.now() + AVATAR_PREVIEW_CACHE_TTL_MS
      });
      return payload.signedUrl;
    }

    return readUsableCache(avatarPath);
  } catch {
    return readUsableCache(avatarPath);
  }
}