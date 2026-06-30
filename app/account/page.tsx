"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogOut, PauseCircle, PlayCircle, Trash2 } from "lucide-react";
import { PageShell } from "@/components/PageShell";
import { ProfileTrustCard } from "@/components/ProfileTrustCard";
import { SectionTitle } from "@/components/SectionTitle";
import { Toast } from "@/components/ui/Toast";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Modal } from "@/components/ui/Modal";
import { Input } from "@/components/ui/Input";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { Badge } from "@/components/ui/Badge";
import { USER_STATUS_LABELS } from "@/lib/constants/options";
import { getCachedAvatarPreviewUrl, getOwnAvatarPreviewUrl } from "@/lib/avatar";
import { getDatabaseProfile } from "@/lib/db/phase1";
import { mockCurrentMbti, mockCurrentProfile, mockCurrentUser } from "@/lib/mock/data";
import { clearMockAuth, useRequireMockAuth } from "@/lib/utils/auth";
import { maskEmail } from "@/lib/utils/email";
import { readJson, removeItem, writeJson } from "@/lib/utils/storage";
import type { MbtiResult, Profile, User } from "@/lib/types";

export default function AccountPage() {
  const router = useRouter();
  const authChecked = useRequireMockAuth();
  const [user, setUser] = useState<User>(mockCurrentUser);
  const [profile, setProfile] = useState<Profile>(mockCurrentProfile);
  const [mbti, setMbti] = useState<MbtiResult>(mockCurrentMbti);
  const [toast, setToast] = useState("");
  const [clearDataOpen, setClearDataOpen] = useState(false);
  const [avatarPreviewUrl, setAvatarPreviewUrl] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordError, setPasswordError] = useState("");
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  useEffect(() => {
    router.prefetch("/login");
  }, [router]);

  useEffect(() => {
    if (!authChecked) return;

    let cancelled = false;
    const savedProfileFromStorage = readJson("sdut-match:profile", mockCurrentProfile);
    const savedProfile: Profile = {
      ...savedProfileFromStorage,
      avatarUrl: "",
      photoUrl: "",
      photoVisible: Boolean(savedProfileFromStorage.photoPath && savedProfileFromStorage.photoVisible)
    };

    setUser(readJson("sdut-match:user", mockCurrentUser));
    setProfile(savedProfile);
    setMbti(readJson("sdut-match:mbti", mockCurrentMbti));
    setAvatarPreviewUrl("");
    if (savedProfile.avatarPath) {
      const cachedAvatarPreviewUrl = getCachedAvatarPreviewUrl(savedProfile.avatarPath);
      if (cachedAvatarPreviewUrl) {
        setAvatarPreviewUrl(cachedAvatarPreviewUrl);
      }
    }

    async function loadAccountProfile() {
      const databaseProfile = await getDatabaseProfile();

      if (cancelled) return;

      if (databaseProfile.ok && databaseProfile.data) {
        const mergedProfile: Profile = {
          ...savedProfile,
          ...databaseProfile.data,
          avatarPath: databaseProfile.data.avatarPath ?? null,
          avatarUrl: "",
          photoPath: databaseProfile.data.photoPath ?? null,
          photoUrl: "",
          photoVisible: Boolean((databaseProfile.data.photoPath ?? null) && databaseProfile.data.photoVisible)
        };
        setProfile(mergedProfile);
        writeJson("sdut-match:profile", mergedProfile);

        if (mergedProfile.avatarPath) {
          const cachedAvatarPreviewUrl = getCachedAvatarPreviewUrl(mergedProfile.avatarPath);
          if (cachedAvatarPreviewUrl) {
            setAvatarPreviewUrl(cachedAvatarPreviewUrl);
          }
          const previewUrl = await getOwnAvatarPreviewUrl(mergedProfile.avatarPath);
          if (!cancelled) {
            setAvatarPreviewUrl(previewUrl);
          }
        } else {
          setAvatarPreviewUrl("");
        }

        return;
      }

      if (savedProfile.avatarPath) {
        const cachedAvatarPreviewUrl = getCachedAvatarPreviewUrl(savedProfile.avatarPath);
        if (cachedAvatarPreviewUrl) {
          setAvatarPreviewUrl(cachedAvatarPreviewUrl);
        }
        const previewUrl = await getOwnAvatarPreviewUrl(savedProfile.avatarPath);
        if (!cancelled) {
          setAvatarPreviewUrl(previewUrl);
        }
      }
    }

    void loadAccountProfile();

    return () => {
      cancelled = true;
    };
  }, [authChecked]);

  function togglePause() {
    const nextStatus = user.status === "paused" ? "active" : "paused";
    const savedUser: User = {
      ...user,
      status: nextStatus,
      updatedAt: new Date().toISOString()
    };
    writeJson("sdut-match:user", savedUser);
    writeJson("sdut-match:pause-log", {
      userId: user.id,
      reason: nextStatus === "paused" ? "考试周暂停匹配" : "恢复匹配",
      startedAt: nextStatus === "paused" ? new Date().toISOString() : undefined,
      endedAt: nextStatus === "active" ? new Date().toISOString() : undefined,
      createdAt: new Date().toISOString()
    });
    setUser(savedUser);
    setToast(nextStatus === "paused" ? "已暂停匹配" : "已恢复匹配");
    setTimeout(() => setToast(""), 2200);
  }


  async function updatePassword() {
    setPasswordError("");

    if (newPassword.length < 8) {
      setPasswordError("新密码至少需要 8 位。");
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordError("两次输入的密码不一致。");
      return;
    }

    setPasswordBusy(true);

    try {
      const response = await fetch("/api/auth/supabase-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: newPassword }),
        cache: "no-store"
      });
      const payload = (await response.json().catch(() => ({}))) as { ok?: boolean };

      if (!response.ok || payload.ok !== true) {
        setPasswordError("密码设置失败，请稍后再试。");
        return;
      }

      setNewPassword("");
      setConfirmPassword("");
      setToast("密码已设置，下次可用学生邮箱和密码登录。");
      setTimeout(() => setToast(""), 2400);
    } catch {
      setPasswordError("密码设置失败，请稍后再试。");
    } finally {
      setPasswordBusy(false);
    }
  }
  function clearLocalDeviceData() {
    [
      "sdut_match_auth",
      "sdut-match:user",
      "sdut-match:profile",
      "sdut-match:mbti",
      "sdut-match:preferences",
      "sdut-match:match",
      "sdut-match:pause-log"
    ].forEach(removeItem);
    setClearDataOpen(false);
    setToast("本机缓存数据已清除");
    setTimeout(() => setToast(""), 2400);
  }

  function logout() {
    setIsLoggingOut(true);
    clearMockAuth();
    router.push("/login");
  }

  const accountAvatarUrl = avatarPreviewUrl || "";

  return authChecked ? (
    <PageShell maxWidth="max-w-6xl">
        <SectionTitle
          eyebrow="Account"
          title="我的莲心来信档案"
          description="查看档案状态、资料可信度和校园邮箱联系状态。具体资料和偏好请进入对应页面修改。"
        />

        <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_360px]">
          <div className="space-y-6">
            <Card>
              <CardContent className="space-y-5">
                <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                  <div className="flex items-center gap-4">
                    <UserAvatar name={profile.nickname} photoUrl={accountAvatarUrl} visible={Boolean(accountAvatarUrl)} size="lg" />
                    <div>
                      <h2 className="text-xl font-semibold tracking-normal text-campus-ink">{profile.nickname}</h2>
                      <p className="mt-1 text-sm text-slate-600">
                        {profile.college} · {profile.grade} · {profile.age} 岁
                      </p>
                      <p className="mt-2 text-xs leading-5 text-slate-500">头像来自你的个人档案，仅用于个人中心展示，不影响匹配照片开关。</p>
                    </div>
                  </div>
                  <Badge tone={user.status === "paused" ? "gold" : "green"}>{USER_STATUS_LABELS[user.status]}</Badge>
                </div>

                <div className="grid gap-4 rounded-ui border border-emerald-100 bg-campus-mist p-4 md:grid-cols-2">
                  <div>
                    <h3 className="text-sm font-medium text-campus-ink">学生邮箱验证</h3>
                    <p className="mt-1 text-sm text-slate-600">
                      {user.emailVerified ? `已验证：${maskEmail(user.email)}` : "邮箱未验证"}
                    </p>
                  </div>
                  <div>
                    <h3 className="text-sm font-medium text-campus-ink">MBTI</h3>
                    <p className="mt-1 text-sm text-slate-600">{mbti.type || "未完成"}</p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-3">
                  <Link href="/profile?from=account">
                    <Button variant="secondary">编辑完整资料</Button>
                  </Link>
                  <Link href="/preferences?from=account">
                    <Button variant="secondary">编辑匹配偏好</Button>
                  </Link>
                  <Button variant={user.status === "paused" ? "secondary" : "ghost"} onClick={togglePause}>
                    {user.status === "paused" ? <PlayCircle className="h-4 w-4" /> : <PauseCircle className="h-4 w-4" />}
                    {user.status === "paused" ? "恢复匹配" : "考试周暂停匹配"}
                  </Button>
                </div>

                {user.status === "continuing" ? (
                  <p className="rounded-ui bg-amber-50 px-3 py-2 text-sm leading-6 text-amber-800">
                    你当前还有正在继续了解的对象，暂停匹配不会解除这段关系，只是不会为你匹配新人。
                  </p>
                ) : null}
              </CardContent>
            </Card>


            <Card className="shadow-none">
              <CardContent className="space-y-4">
                <div>
                  <h2 className="text-lg font-semibold tracking-normal text-campus-ink">设置/修改登录密码</h2>
                  <p className="mt-2 text-sm leading-6 text-slate-600">通过学生邮箱验证码登录后，可以设置一个密码。以后可继续使用验证码，也可直接用学生邮箱和密码登录。</p>
                </div>
                <div className="grid gap-3 md:grid-cols-2">
                  <label className="grid gap-2 text-sm font-medium text-campus-ink">
                    新密码
                    <Input
                      type="password"
                      value={newPassword}
                      onChange={(event) => setNewPassword(event.target.value)}
                      placeholder="至少 8 位"
                      autoComplete="new-password"
                    />
                  </label>
                  <label className="grid gap-2 text-sm font-medium text-campus-ink">
                    确认新密码
                    <Input
                      type="password"
                      value={confirmPassword}
                      onChange={(event) => setConfirmPassword(event.target.value)}
                      placeholder="再次输入新密码"
                      autoComplete="new-password"
                    />
                  </label>
                </div>
                {passwordError ? <p className="rounded-ui bg-rose-50 px-3 py-2 text-sm leading-6 text-rose-700">{passwordError}</p> : null}
                <div className="flex flex-wrap items-center gap-3">
                  <Button variant="secondary" onClick={updatePassword} disabled={passwordBusy}>
                    {passwordBusy ? "设置中..." : "保存登录密码"}
                  </Button>
                  <p className="text-xs leading-5 text-slate-500">本阶段不做忘记密码；如果忘记密码，可继续使用学生邮箱验证码登录。</p>
                </div>
              </CardContent>
            </Card>
            <Card className="border-rose-100 shadow-none">
              <CardContent className="space-y-4">
                <div>
                  <h2 className="text-lg font-semibold tracking-normal text-campus-ink">账号操作</h2>
                  <p className="mt-2 text-sm leading-6 text-slate-600">
                    清除本机数据只会清除此设备上的本地缓存，不会删除账号、资料或匹配记录；之后仍可用校园邮箱重新登录。如需停用账号，请联系管理员处理。
                  </p>
                </div>
                <div className="flex flex-wrap gap-3">
                  <Button variant="ghost" onClick={logout} disabled={isLoggingOut}>
                    <LogOut className="h-4 w-4" />
                    {isLoggingOut ? "退出中..." : "退出登录"}
                  </Button>
                  <Button variant="danger" onClick={() => setClearDataOpen(true)}>
                    <Trash2 className="h-4 w-4" />
                    清除本机数据
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>

          <aside className="space-y-4">
            <ProfileTrustCard user={user} profile={profile} mbtiResult={mbti} />
            <Card className="shadow-none">
              <CardContent>
                <h2 className="font-semibold text-campus-ink">校园邮箱联系状态</h2>
                <p className="mt-2 text-sm leading-6 text-slate-600">
                  当前 MVP 不收集 QQ/微信。完整校园邮箱默认隐藏，只有双方同意通过邮箱联系后才展示。
                </p>
              </CardContent>
            </Card>
          </aside>
        </div>
      <Modal open={clearDataOpen} title="确认清除本机数据？" onClose={() => setClearDataOpen(false)}>
        <div className="space-y-4">
          <p className="text-sm leading-6 text-slate-600">
            这只会清除此设备当前浏览器里的本地缓存，包括本地登录态、资料草稿、MBTI、偏好和匹配缓存；不会删除 Supabase Auth 账号，不会删除已保存资料，也不会删除匹配记录。
          </p>
          <p className="text-sm leading-6 text-slate-600">清除后，你仍然可以使用校园邮箱重新登录。如需停用账号，请联系管理员处理。</p>
          <div className="flex justify-end gap-3">
            <Button variant="ghost" onClick={() => setClearDataOpen(false)}>
              取消
            </Button>
            <Button variant="danger" onClick={clearLocalDeviceData}>
              确认清除本机数据
            </Button>
          </div>
        </div>
      </Modal>
      <Toast message={toast} tone="success" />
    </PageShell>
  ) : null;
}
