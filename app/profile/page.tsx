"use client";

import { useEffect, useState, type ChangeEvent } from "react";
import { useRouter } from "next/navigation";
import { Save, ShieldCheck, Trash2, Upload } from "lucide-react";
import { PageShell } from "@/components/PageShell";
import { FormField } from "@/components/FormField";
import { ProfileIntroLetterModal, PROFILE_INTRO_LETTER_STORAGE_KEY } from "@/components/ProfileIntroLetterModal";
import { ProfileTrustCard } from "@/components/ProfileTrustCard";
import { SectionTitle } from "@/components/SectionTitle";
import { TagSelector } from "@/components/TagSelector";
import { Toast } from "@/components/ui/Toast";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { Select } from "@/components/ui/Select";
import { ACTIVITY_PREFERENCE_OPTIONS, CAMPUS_SCENE_OPTIONS, COLLEGE_OPTIONS, GRADE_OPTIONS, INTEREST_OPTIONS, RELATIONSHIP_GOALS } from "@/lib/constants/options";
import { clearAvatarPreviewCache, getCachedAvatarPreviewUrl, getOwnAvatarPreviewUrl } from "@/lib/avatar";
import { getDatabaseProfile, upsertDatabaseProfile } from "@/lib/db/phase1";
import { mockCurrentProfile, mockCurrentUser } from "@/lib/mock/data";
import { useRequireMockAuth } from "@/lib/utils/auth";
import { readJson, writeJson } from "@/lib/utils/storage";
import type { Gender, Profile, RelationshipGoal, User } from "@/lib/types";

const defaultProfile: Profile = {
  ...mockCurrentProfile,
  interests: [],
  campusScenePreferences: [],
  activityPreferences: [],
  weight: undefined,
  avatarPath: null,
  avatarUrl: "",
  photoPath: null,
  photoUrl: "",
  photoVisible: false
};

const PHOTO_ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const PHOTO_MAX_SIZE_BYTES = 5 * 1024 * 1024;

interface ProfilePhotoResponse {
  ok?: boolean;
  avatarPath?: string;
  photoPath?: string;
  signedUrl?: string;
  code?: string;
  message?: string;
}

async function getOwnPhotoPreviewUrl(photoPath?: string | null) {
  if (!photoPath) return "";

  try {
    const response = await fetch("/api/storage/profile-photo?photoPath=" + encodeURIComponent(photoPath), {
      cache: "no-store"
    });
    const payload = (await response.json().catch(() => ({}))) as ProfilePhotoResponse;

    return response.ok && payload.ok === true && typeof payload.signedUrl === "string" ? payload.signedUrl : "";
  } catch {
    return "";
  }
}

export default function ProfilePage() {
  const router = useRouter();
  const [isAccountEdit, setIsAccountEdit] = useState(false);
  const authChecked = useRequireMockAuth();
  const [profile, setProfile] = useState<Profile>(defaultProfile);
  const [user, setUser] = useState<User>(mockCurrentUser);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [profileIntroLetterOpen, setProfileIntroLetterOpen] = useState(false);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [avatarPreviewUrl, setAvatarPreviewUrl] = useState("");
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState("");

  useEffect(() => {
    return () => {
      if (avatarPreviewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(avatarPreviewUrl);
      }
      if (photoPreviewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(photoPreviewUrl);
      }
    };
  }, [avatarPreviewUrl, photoPreviewUrl]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setIsAccountEdit(params.get("from") === "account" || params.get("mode") === "edit");
  }, []);

  useEffect(() => {
    router.prefetch(isAccountEdit ? "/account" : "/mbti");
  }, [isAccountEdit, router]);

  useEffect(() => {
    if (!authChecked) return;

    let cancelled = false;
    const localUser = readJson("sdut-match:user", mockCurrentUser);
    const localProfileFromStorage = readJson("sdut-match:profile", defaultProfile);
    const localProfile: Profile = {
      ...localProfileFromStorage,
      avatarUrl: "",
      photoUrl: "",
      photoVisible: Boolean(localProfileFromStorage.photoPath && localProfileFromStorage.photoVisible)
    };
    setUser(localUser);
    setProfile(localProfile);
    setAvatarPreviewUrl("");
    setPhotoPreviewUrl("");

    if (localProfile.avatarPath) {
      const cachedAvatarPreviewUrl = getCachedAvatarPreviewUrl(localProfile.avatarPath);
      if (cachedAvatarPreviewUrl) {
        setAvatarPreviewUrl(cachedAvatarPreviewUrl);
      }
    }

    if (localProfile.photoPath) {
      void getOwnPhotoPreviewUrl(localProfile.photoPath).then((previewUrl) => {
        if (!cancelled) {
          setPhotoPreviewUrl(previewUrl);
        }
      });
    }

    async function loadDatabaseProfile() {
      const databaseProfile = await getDatabaseProfile();

      if (cancelled) return;

      if (databaseProfile.ok && databaseProfile.data) {
        const mergedProfile: Profile = {
          ...localProfile,
          ...databaseProfile.data,
          avatarPath: databaseProfile.data.avatarPath ?? null,
          avatarUrl: "",
          photoPath: databaseProfile.data.photoPath ?? null,
          photoUrl: "",
          photoVisible: Boolean((databaseProfile.data.photoPath ?? null) && databaseProfile.data.photoVisible),
          contactVisibleAfterMutualConsent: localProfile.contactVisibleAfterMutualConsent
        };
        setProfile(mergedProfile);
        writeJson("sdut-match:profile", mergedProfile);

        if (mergedProfile.avatarPath) {
          const cachedAvatarPreviewUrl = getCachedAvatarPreviewUrl(mergedProfile.avatarPath);
          if (cachedAvatarPreviewUrl) {
            setAvatarPreviewUrl(cachedAvatarPreviewUrl);
          }
          const avatarPreviewUrl = await getOwnAvatarPreviewUrl(mergedProfile.avatarPath);
          if (!cancelled) {
            setAvatarPreviewUrl(avatarPreviewUrl);
          }
        } else {
          setAvatarPreviewUrl("");
        }

        if (mergedProfile.photoPath) {
          const previewUrl = await getOwnPhotoPreviewUrl(mergedProfile.photoPath);
          if (!cancelled) {
            setPhotoPreviewUrl(previewUrl);
          }
        } else {
          setPhotoPreviewUrl("");
        }

        return;
      }

      if (localProfile.avatarPath) {
        const cachedAvatarPreviewUrl = getCachedAvatarPreviewUrl(localProfile.avatarPath);
        if (cachedAvatarPreviewUrl) {
          setAvatarPreviewUrl(cachedAvatarPreviewUrl);
        }
        const avatarPreviewUrl = await getOwnAvatarPreviewUrl(localProfile.avatarPath);
        if (!cancelled) {
          setAvatarPreviewUrl(avatarPreviewUrl);
        }
      }
    }

    void loadDatabaseProfile();

    return () => {
      cancelled = true;
    };
  }, [authChecked]);

  useEffect(() => {
    if (!authChecked) return;

    try {
      if (window.localStorage.getItem(PROFILE_INTRO_LETTER_STORAGE_KEY) !== "true") {
        setProfileIntroLetterOpen(true);
      }
    } catch {
      setProfileIntroLetterOpen(true);
    }
  }, [authChecked]);

  function confirmProfileIntroLetter() {
    try {
      window.localStorage.setItem(PROFILE_INTRO_LETTER_STORAGE_KEY, "true");
    } catch {
      // Ignore localStorage failures so the profile page never crashes.
    }

    setProfileIntroLetterOpen(false);
  }

  function update<K extends keyof Profile>(key: K, value: Profile[K]) {
    setProfile((current) => ({ ...current, [key]: value, updatedAt: new Date().toISOString() }));
  }

  async function uploadAvatar(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";

    if (!file) return;

    setError("");

    if (!PHOTO_ALLOWED_TYPES.has(file.type)) {
      setError("请上传 JPG、PNG 或 WebP 格式的图片。");
      return;
    }

    if (file.size > PHOTO_MAX_SIZE_BYTES) {
      setError("头像不能超过 5MB。");
      return;
    }

    const previousAvatarPath = profile.avatarPath;
    const localPreviewUrl = URL.createObjectURL(file);
    setAvatarPreviewUrl(localPreviewUrl);
    setAvatarBusy(true);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const response = await fetch("/api/storage/profile-avatar", {
        method: "POST",
        body: formData
      });
      const payload = (await response.json().catch(() => ({}))) as ProfilePhotoResponse;

      if (!response.ok || payload.ok !== true || typeof payload.avatarPath !== "string") {
        setError("头像上传失败，请稍后再试。");
        return;
      }

      clearAvatarPreviewCache(previousAvatarPath);
      clearAvatarPreviewCache(payload.avatarPath);
      setProfile((current) => ({
        ...current,
        avatarPath: payload.avatarPath ?? null,
        avatarUrl: "",
        updatedAt: new Date().toISOString()
      }));
      const signedPreviewUrl = await getOwnAvatarPreviewUrl(payload.avatarPath, { forceRefresh: true });
      if (signedPreviewUrl) {
        setAvatarPreviewUrl(signedPreviewUrl);
      }
      setToast("头像已上传，保存资料后生效");
    } catch {
      setError("头像上传失败，请稍后再试。");
    } finally {
      setAvatarBusy(false);
    }
  }

  async function deleteAvatar() {
    setError("");

    const avatarPath = profile.avatarPath;

    if (!avatarPath) {
      setProfile((current) => ({ ...current, avatarPath: null, avatarUrl: "", updatedAt: new Date().toISOString() }));
      setAvatarPreviewUrl("");
      return;
    }

    setAvatarBusy(true);

    try {
      const response = await fetch("/api/storage/profile-avatar", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ avatarPath })
      });
      const payload = (await response.json().catch(() => ({}))) as ProfilePhotoResponse;

      if (!response.ok || payload.ok !== true) {
        setError("头像删除失败，请稍后再试。");
        return;
      }

      clearAvatarPreviewCache(avatarPath);
      setProfile((current) => ({ ...current, avatarPath: null, avatarUrl: "", updatedAt: new Date().toISOString() }));
      setAvatarPreviewUrl("");
      setToast("头像已删除，保存资料后生效");
    } catch {
      setError("头像删除失败，请稍后再试。");
    } finally {
      setAvatarBusy(false);
    }
  }

  async function uploadPhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";

    if (!file) return;

    setError("");

    if (!PHOTO_ALLOWED_TYPES.has(file.type)) {
      setError("请上传 JPG、PNG 或 WebP 格式的图片。");
      return;
    }

    if (file.size > PHOTO_MAX_SIZE_BYTES) {
      setError("照片不能超过 5MB。");
      return;
    }

    const localPreviewUrl = URL.createObjectURL(file);
    setPhotoPreviewUrl(localPreviewUrl);
    setPhotoBusy(true);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const response = await fetch("/api/storage/profile-photo", {
        method: "POST",
        body: formData
      });
      const payload = (await response.json().catch(() => ({}))) as ProfilePhotoResponse;

      if (!response.ok || payload.ok !== true || typeof payload.photoPath !== "string") {
        setError("照片上传失败，请稍后再试。");
        return;
      }

      setProfile((current) => ({
        ...current,
        photoPath: payload.photoPath ?? null,
        photoUrl: "",
        updatedAt: new Date().toISOString()
      }));
      setToast("照片已上传，保存资料后生效");
    } catch {
      setError("照片上传失败，请稍后再试。");
    } finally {
      setPhotoBusy(false);
    }
  }

  async function deletePhoto() {
    setError("");

    const photoPath = profile.photoPath;

    if (!photoPath) {
      setProfile((current) => ({ ...current, photoPath: null, photoUrl: "", photoVisible: false, updatedAt: new Date().toISOString() }));
      setPhotoPreviewUrl("");
      return;
    }

    setPhotoBusy(true);

    try {
      const response = await fetch("/api/storage/profile-photo", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ photoPath })
      });
      const payload = (await response.json().catch(() => ({}))) as ProfilePhotoResponse;

      if (!response.ok || payload.ok !== true) {
        setError("照片删除失败，请稍后再试。");
        return;
      }

      setProfile((current) => ({ ...current, photoPath: null, photoUrl: "", photoVisible: false, updatedAt: new Date().toISOString() }));
      setPhotoPreviewUrl("");
      setToast("照片已删除，保存资料后生效");
    } catch {
      setError("照片删除失败，请稍后再试。");
    } finally {
      setPhotoBusy(false);
    }
  }

  async function save() {
    if (isSaving) return;

    setError("");

    if (!profile.nickname.trim()) {
      setError("请填写昵称。");
      return;
    }

    if (profile.age < 18 || profile.age > 35) {
      setError("年龄需要在 18 到 35 岁之间。");
      return;
    }

    if (profile.interests.length < 1) {
      setError("请至少选择一个兴趣标签。");
      return;
    }

    if (profile.campusScenePreferences.length < 1) {
      setError("请至少选择一个喜欢的相处场景。");
      return;
    }

    if (profile.activityPreferences.length < 1) {
      setError("请至少选择一种聊天节奏偏好。");
      return;
    }

    const savedProfile: Profile = {
      ...profile,
      nickname: profile.nickname.trim(),
      bio: profile.bio?.trim(),
      avatarPath: profile.avatarPath,
      avatarUrl: "",
      photoPath: profile.photoPath,
      photoUrl: "",
      photoVisible: Boolean(profile.photoPath && profile.photoVisible),
      contactVisibleAfterMutualConsent: true
    };

    const savedUser: User = {
      ...user,
      status: user.status === "incomplete_profile" ? "needs_mbti" : user.status,
      updatedAt: new Date().toISOString()
    };

    setIsSaving(true);
    const databaseSave = await upsertDatabaseProfile(savedProfile);

    if (!databaseSave.ok) {
      setIsSaving(false);
      setError(`资料保存失败，请稍后重试。code: ${databaseSave.code ?? "PROFILE_SAVE_FAILED"}`);
      return;
    }

    writeJson("sdut-match:profile", savedProfile);
    writeJson("sdut-match:user", savedUser);
    setProfile(savedProfile);
    setUser(savedUser);
    setToast("资料已保存");
    setTimeout(() => router.push(isAccountEdit ? "/account" : "/mbti"), 120);
  }

  const avatarPreviewSource = avatarPreviewUrl || profile.avatarUrl || "";
  const hasProfileAvatar = Boolean(profile.avatarPath);
  const photoPreviewSource = photoPreviewUrl || profile.photoUrl || "";
  const hasProfilePhoto = Boolean(profile.photoPath);

  return authChecked ? (
    <PageShell maxWidth="max-w-6xl">
        <SectionTitle
          eyebrow="Profile"
          title="填写你的校园资料"
          description="只填写能帮助认真了解的信息。体重、照片都是选填，不填写不会影响资料完整度。当前 MVP 不收集 QQ/微信。"
        />

        <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_360px]">
          <Card>
            <CardContent className="space-y-6">
              <div className="flex flex-col gap-4 rounded-ui border border-emerald-100 bg-campus-mist p-4 sm:flex-row sm:items-center">
                <UserAvatar name={profile.nickname} photoUrl={avatarPreviewSource} visible={Boolean(avatarPreviewSource)} size="lg" />
                <div className="space-y-3">
                  <div>
                    <h2 className="text-lg font-semibold tracking-normal text-campus-ink">个人头像（选填）</h2>
                    <p className="mt-2 text-sm leading-6 text-slate-600">头像只用于你的个人档案展示，不会代替匹配照片，也不会影响匹配卡照片开关。</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <label className="inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-ui bg-white px-4 py-2 text-sm font-medium leading-5 text-campus-ink ring-1 ring-emerald-100 transition hover:bg-emerald-50">
                      <Upload className="h-4 w-4" />
                      {avatarBusy ? "上传中..." : hasProfileAvatar ? "替换头像" : "选择头像"}
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="sr-only"
                        disabled={avatarBusy}
                        onChange={uploadAvatar}
                      />
                    </label>
                    {hasProfileAvatar ? (
                      <Button type="button" variant="danger" disabled={avatarBusy} onClick={deleteAvatar}>
                        <Trash2 className="h-4 w-4" />
                        删除头像
                      </Button>
                    ) : null}
                  </div>
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <FormField label="昵称" required>
                  <Input value={profile.nickname} onChange={(event) => update("nickname", event.target.value)} placeholder="例如：湖边晚风" />
                </FormField>

                <FormField label="性别" required>
                  <Select
                    value={profile.gender}
                    onChange={(event) => update("gender", event.target.value as Gender)}
                    options={["男", "女"]}
                  />
                </FormField>

                <FormField label="年龄" required hint="默认不公开生日，只公开年龄。">
                  <Input
                    type="number"
                    min={18}
                    max={35}
                    value={profile.age}
                    onChange={(event) => update("age", Number(event.target.value))}
                  />
                </FormField>

                <FormField label="学院" required>
                  <Select value={profile.college} onChange={(event) => update("college", event.target.value)} options={COLLEGE_OPTIONS} />
                </FormField>

                <FormField label="年级" required>
                  <Select value={profile.grade} onChange={(event) => update("grade", event.target.value)} options={GRADE_OPTIONS} />
                </FormField>

                <FormField label="当前交友期待" required hint="这不是承诺，只是帮助对方了解你现在更明确的交友目的。">
                  <Select
                    value={profile.relationshipGoal}
                    onChange={(event) => update("relationshipGoal", event.target.value as RelationshipGoal)}
                    options={RELATIONSHIP_GOALS}
                  />
                </FormField>

                <FormField label="身高（选填）">
                  <Input
                    type="number"
                    min={120}
                    max={230}
                    value={profile.height ?? ""}
                    onChange={(event) => update("height", event.target.value ? Number(event.target.value) : undefined)}
                    placeholder="例如：170"
                  />
                </FormField>

                <FormField label="体重（选填）" hint="体重不是必填项，也不会影响资料完整度。">
                  <Input
                    type="number"
                    min={30}
                    max={200}
                    value={profile.weight ?? ""}
                    onChange={(event) => update("weight", event.target.value ? Number(event.target.value) : undefined)}
                    placeholder="可不填"
                  />
                </FormField>
              </div>

              <FormField label="个人简介（选填）">
                <textarea
                  value={profile.bio ?? ""}
                  onChange={(event) => update("bio", event.target.value)}
                  className="min-h-28 w-full rounded-ui border border-emerald-100 bg-white px-3 py-3 text-sm leading-6 text-campus-ink outline-none focus:border-campus-lake focus:ring-4 focus:ring-emerald-100"
                  placeholder="写一点真实、温和、能开启话题的内容。"
                />
              </FormField>

              <div className="space-y-3">
                <div>
                  <h2 className="text-sm font-medium text-campus-ink">兴趣标签 *</h2>
                  <p className="mt-1 text-xs text-slate-500">建议至少选择 3 个，能提高匹配理由的自然度。</p>
                </div>
                <TagSelector options={INTEREST_OPTIONS} value={profile.interests} onChange={(value) => update("interests", value)} max={8} />
                {profile.interests.length === 0 ? (
                  <p className="text-xs leading-5 text-amber-700">请选择你真实感兴趣的标签，这会影响后续匹配理由。建议至少选择 3 个，这样匹配理由会更自然。</p>
                ) : null}
              </div>

              <div className="space-y-3">
                <div>
                  <h2 className="text-sm font-medium text-campus-ink">喜欢的相处场景 *</h2>
                  <p className="mt-1 text-xs text-slate-500">这些偏好会进入匹配理由，帮助对方了解你更舒服的相处方式。</p>
                </div>
                <TagSelector
                  options={CAMPUS_SCENE_OPTIONS}
                  value={profile.campusScenePreferences}
                  onChange={(value) => update("campusScenePreferences", value)}
                  max={5}
                />
                {profile.campusScenePreferences.length === 0 ? (
                  <p className="text-xs leading-5 text-amber-700">请选择你真实喜欢的相处场景，这会影响后续匹配理由。</p>
                ) : null}
              </div>

              <div className="space-y-3">
                <div>
                  <h2 className="text-sm font-medium text-campus-ink">聊天节奏偏好 *</h2>
                  <p className="mt-1 text-xs text-slate-500">帮助对方了解你更舒服的聊天节奏，减少误会和压力。</p>
                </div>
                <TagSelector
                  options={ACTIVITY_PREFERENCE_OPTIONS}
                  value={profile.activityPreferences}
                  onChange={(value) => update("activityPreferences", value)}
                  max={5}
                />
                {profile.activityPreferences.length === 0 ? (
                  <p className="text-xs leading-5 text-amber-700">请选择你舒服的聊天节奏偏好，保存时不会由系统自动补选。</p>
                ) : null}
              </div>

              <div className="grid gap-4 rounded-ui border border-emerald-100 bg-campus-mist p-4 md:grid-cols-[auto_1fr]">
                <UserAvatar name={profile.nickname} photoUrl={photoPreviewSource} visible={Boolean(photoPreviewSource)} size="lg" />
                <div className="space-y-3">
                  <FormField label="上传照片（选填）" hint="支持 JPG、PNG、WebP，最大 5MB。照片只会保存到私有存储，匹配卡展示会继续受开关和权限控制。">
                    <div className="flex flex-wrap gap-2">
                      <label className="inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-ui bg-white px-4 py-2 text-sm font-medium leading-5 text-campus-ink ring-1 ring-emerald-100 transition hover:bg-emerald-50">
                        <Upload className="h-4 w-4" />
                        {photoBusy ? "上传中..." : hasProfilePhoto ? "替换照片" : "选择照片"}
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          className="sr-only"
                          disabled={photoBusy}
                          onChange={uploadPhoto}
                        />
                      </label>
                      {hasProfilePhoto ? (
                        <Button type="button" variant="danger" disabled={photoBusy} onClick={deletePhoto}>
                          <Trash2 className="h-4 w-4" />
                          删除照片
                        </Button>
                      ) : null}
                    </div>
                  </FormField>

                  <label className="flex items-center gap-2 text-sm text-slate-700">
                    <input
                      type="checkbox"
                      checked={Boolean(profile.photoPath && profile.photoVisible)}
                      disabled={!profile.photoPath}
                      onChange={(event) => update("photoVisible", event.target.checked)}
                    />
                    <span>允许在匹配卡中展示照片</span>
                  </label>
                  <p className="text-xs leading-5 text-slate-500">
                    数据库只保存照片路径和展示开关，不保存长期公开链接。本阶段不会在匹配页展示照片。
                  </p>
                </div>
              </div>

              {error ? <p className="rounded-ui bg-rose-50 px-3 py-2 text-sm leading-6 text-rose-700">{error}</p> : null}

              <Button onClick={save} disabled={isSaving}>
                <Save className="h-4 w-4" />
                {isSaving ? "保存中..." : isAccountEdit ? "保存" : "保存资料，继续 MBTI"}
              </Button>
            </CardContent>
          </Card>

          <aside className="space-y-4">
            <ProfileTrustCard user={user} profile={profile} />
            <Card className="shadow-none">
              <CardContent className="flex gap-3">
                <ShieldCheck className="mt-1 h-5 w-5 shrink-0 text-campus-pine" />
                <p className="text-sm leading-6 text-slate-600">
                  不采集身份证、学生证照片、宿舍地址或精确住址。校园匹配只需要足够开始认真了解的信息。
                </p>
              </CardContent>
            </Card>
          </aside>
        </div>
      <ProfileIntroLetterModal open={profileIntroLetterOpen} onConfirm={confirmProfileIntroLetter} />
      <Toast message={toast} tone="success" />
    </PageShell>
  ) : null;
}
