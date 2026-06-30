import { NextResponse } from "next/server";

import { getAuthenticatedSupabaseUser, jsonInvalidRequest, jsonNoSession } from "@/lib/db/server-utils";

const PROFILE_PHOTO_BUCKET = "profile-photos";
const MAX_AVATAR_SIZE_BYTES = 5 * 1024 * 1024;
const SIGNED_URL_EXPIRES_IN_SECONDS = 5 * 60;

const AVATAR_EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp"
};

function isAllowedAvatarType(type: string) {
  return Object.prototype.hasOwnProperty.call(AVATAR_EXTENSIONS, type);
}

function isOwnAvatarPath(avatarPath: unknown, userId: string): avatarPath is string {
  return typeof avatarPath === "string" && new RegExp(`^${userId}/avatar\\.(jpg|png|webp)$`).test(avatarPath);
}

function profileAvatarPath(userId: string, mimeType: string) {
  return `${userId}/avatar.${AVATAR_EXTENSIONS[mimeType]}`;
}

function replaceableAvatarPaths(userId: string) {
  return Object.values(AVATAR_EXTENSIONS).map((extension) => `${userId}/avatar.${extension}`);
}

export async function POST(request: Request) {
  try {
    const { supabase, user } = await getAuthenticatedSupabaseUser();

    if (!user) {
      return jsonNoSession();
    }

    const formData = await request.formData().catch(() => null);
    const file = formData?.get("file");

    if (!(file instanceof File)) {
      return jsonInvalidRequest("AVATAR_FILE_REQUIRED");
    }

    if (!isAllowedAvatarType(file.type)) {
      return jsonInvalidRequest("AVATAR_TYPE_NOT_ALLOWED");
    }

    if (file.size > MAX_AVATAR_SIZE_BYTES) {
      return jsonInvalidRequest("AVATAR_TOO_LARGE");
    }

    const avatarPath = profileAvatarPath(user.id, file.type);
    const stalePaths = replaceableAvatarPaths(user.id).filter((item) => item !== avatarPath);

    if (stalePaths.length > 0) {
      await supabase.storage.from(PROFILE_PHOTO_BUCKET).remove(stalePaths);
    }

    const { error } = await supabase.storage.from(PROFILE_PHOTO_BUCKET).upload(avatarPath, file, {
      cacheControl: "3600",
      contentType: file.type,
      upsert: true
    });

    if (error) {
      return NextResponse.json({ ok: false, code: "AVATAR_UPLOAD_FAILED" }, { status: 500 });
    }

    return NextResponse.json({ ok: true, avatarPath });
  } catch {
    return NextResponse.json({ ok: false, code: "AVATAR_UPLOAD_FAILED" }, { status: 500 });
  }
}

export async function GET(request: Request) {
  try {
    const { supabase, user } = await getAuthenticatedSupabaseUser();

    if (!user) {
      return jsonNoSession();
    }

    const avatarPath = new URL(request.url).searchParams.get("avatarPath");

    if (!isOwnAvatarPath(avatarPath, user.id)) {
      return jsonInvalidRequest("INVALID_AVATAR_PATH");
    }

    const { data, error } = await supabase.storage
      .from(PROFILE_PHOTO_BUCKET)
      .createSignedUrl(avatarPath, SIGNED_URL_EXPIRES_IN_SECONDS);

    if (error || !data?.signedUrl) {
      return NextResponse.json({ ok: false, code: "AVATAR_PREVIEW_UNAVAILABLE" }, { status: 500 });
    }

    return NextResponse.json({ ok: true, signedUrl: data.signedUrl });
  } catch {
    return NextResponse.json({ ok: false, code: "AVATAR_PREVIEW_UNAVAILABLE" }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { supabase, user } = await getAuthenticatedSupabaseUser();

    if (!user) {
      return jsonNoSession();
    }

    const body = (await request.json().catch(() => ({}))) as { avatarPath?: unknown };
    const avatarPath = body.avatarPath;

    if (!isOwnAvatarPath(avatarPath, user.id)) {
      return jsonInvalidRequest("INVALID_AVATAR_PATH");
    }

    const { error } = await supabase.storage.from(PROFILE_PHOTO_BUCKET).remove([avatarPath]);

    if (error) {
      return NextResponse.json({ ok: false, code: "AVATAR_DELETE_FAILED" }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false, code: "AVATAR_DELETE_FAILED" }, { status: 500 });
  }
}