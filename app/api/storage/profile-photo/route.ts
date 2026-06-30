import { NextResponse } from "next/server";

import { getAuthenticatedSupabaseUser, jsonInvalidRequest, jsonNoSession } from "@/lib/db/server-utils";

const PROFILE_PHOTO_BUCKET = "profile-photos";
const MAX_PHOTO_SIZE_BYTES = 5 * 1024 * 1024;
const SIGNED_URL_EXPIRES_IN_SECONDS = 5 * 60;

const PHOTO_EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp"
};

function isAllowedPhotoType(type: string) {
  return Object.prototype.hasOwnProperty.call(PHOTO_EXTENSIONS, type);
}

function isOwnPhotoPath(photoPath: unknown, userId: string): photoPath is string {
  return (
    typeof photoPath === "string" &&
    photoPath.startsWith(`${userId}/`) &&
    !photoPath.startsWith("/") &&
    !photoPath.includes("..") &&
    photoPath.length > userId.length + 1
  );
}

function profilePhotoPath(userId: string, mimeType: string) {
  return `${userId}/profile.${PHOTO_EXTENSIONS[mimeType]}`;
}

function replaceablePhotoPaths(userId: string) {
  return Object.values(PHOTO_EXTENSIONS).map((extension) => `${userId}/profile.${extension}`);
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
      return jsonInvalidRequest("PHOTO_FILE_REQUIRED");
    }

    if (!isAllowedPhotoType(file.type)) {
      return jsonInvalidRequest("PHOTO_TYPE_NOT_ALLOWED");
    }

    if (file.size > MAX_PHOTO_SIZE_BYTES) {
      return jsonInvalidRequest("PHOTO_TOO_LARGE");
    }

    const photoPath = profilePhotoPath(user.id, file.type);
    const stalePaths = replaceablePhotoPaths(user.id).filter((item) => item !== photoPath);

    if (stalePaths.length > 0) {
      await supabase.storage.from(PROFILE_PHOTO_BUCKET).remove(stalePaths);
    }

    const { error } = await supabase.storage.from(PROFILE_PHOTO_BUCKET).upload(photoPath, file, {
      cacheControl: "3600",
      contentType: file.type,
      upsert: true
    });

    if (error) {
      return NextResponse.json({ ok: false, code: "PHOTO_UPLOAD_FAILED" }, { status: 500 });
    }

    return NextResponse.json({ ok: true, photoPath });
  } catch {
    return NextResponse.json({ ok: false, code: "PHOTO_UPLOAD_FAILED" }, { status: 500 });
  }
}

export async function GET(request: Request) {
  try {
    const { supabase, user } = await getAuthenticatedSupabaseUser();

    if (!user) {
      return jsonNoSession();
    }

    const photoPath = new URL(request.url).searchParams.get("photoPath");

    if (!isOwnPhotoPath(photoPath, user.id)) {
      return jsonInvalidRequest("INVALID_PHOTO_PATH");
    }

    const { data, error } = await supabase.storage
      .from(PROFILE_PHOTO_BUCKET)
      .createSignedUrl(photoPath, SIGNED_URL_EXPIRES_IN_SECONDS);

    if (error || !data?.signedUrl) {
      return NextResponse.json({ ok: false, code: "PHOTO_PREVIEW_UNAVAILABLE" }, { status: 500 });
    }

    return NextResponse.json({ ok: true, signedUrl: data.signedUrl });
  } catch {
    return NextResponse.json({ ok: false, code: "PHOTO_PREVIEW_UNAVAILABLE" }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { supabase, user } = await getAuthenticatedSupabaseUser();

    if (!user) {
      return jsonNoSession();
    }

    const body = (await request.json().catch(() => ({}))) as { photoPath?: unknown };

    if (!isOwnPhotoPath(body.photoPath, user.id)) {
      return jsonInvalidRequest("INVALID_PHOTO_PATH");
    }

    const { error } = await supabase.storage.from(PROFILE_PHOTO_BUCKET).remove([body.photoPath]);

    if (error) {
      return NextResponse.json({ ok: false, code: "PHOTO_DELETE_FAILED" }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false, code: "PHOTO_DELETE_FAILED" }, { status: 500 });
  }
}
