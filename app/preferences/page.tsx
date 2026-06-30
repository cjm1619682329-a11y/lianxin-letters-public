"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { PauseCircle, PlayCircle, Save } from "lucide-react";
import { PageShell } from "@/components/PageShell";
import { FormField } from "@/components/FormField";
import { SectionTitle } from "@/components/SectionTitle";
import { TagSelector } from "@/components/TagSelector";
import { Toast } from "@/components/ui/Toast";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { ACTIVITY_PREFERENCE_OPTIONS, CAMPUS_SCENE_OPTIONS, INTEREST_OPTIONS, RELATIONSHIP_GOALS } from "@/lib/constants/options";
import { getDatabasePreferences, upsertDatabasePreferences } from "@/lib/db/phase1";
import { mockCurrentPreferences, mockCurrentUser } from "@/lib/mock/data";
import { useRequireMockAuth } from "@/lib/utils/auth";
import { readJson, writeJson } from "@/lib/utils/storage";
import type { Gender, Preferences, RelationshipGoal, User } from "@/lib/types";

const defaultPreferences: Preferences = {
  ...mockCurrentPreferences,
  preferredInterests: [],
  preferredCampusScenes: [],
  preferredActivities: [],
  relationshipGoalPreference: []
};

export default function PreferencesPage() {
  const router = useRouter();
  const [isAccountEdit, setIsAccountEdit] = useState(false);
  const authChecked = useRequireMockAuth();
  const [preferences, setPreferences] = useState<Preferences>(defaultPreferences);
  const [user, setUser] = useState<User>(mockCurrentUser);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const idealPartnerDescription = preferences.idealPartnerDescription ?? "";
  const idealPartnerLength = idealPartnerDescription.trim().length;
  const hasContactInIdealPartner = /(qq|QQ|微信|VX|vx|V信|手机号|电话|1[3-9]\d{9})/.test(idealPartnerDescription);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setIsAccountEdit(params.get("from") === "account" || params.get("mode") === "edit");
  }, []);

  useEffect(() => {
    router.prefetch(isAccountEdit ? "/account" : "/match");
  }, [isAccountEdit, router]);

  useEffect(() => {
    if (!authChecked) return;

    let cancelled = false;
    const localUser = readJson("sdut-match:user", mockCurrentUser);
    const localPreferences = readJson("sdut-match:preferences", defaultPreferences);
    setUser(localUser);
    setPreferences(localPreferences);

    async function loadDatabasePreferences() {
      const databasePreferences = await getDatabasePreferences();

      if (cancelled) return;

      if (databasePreferences.ok && databasePreferences.data) {
        const mergedPreferences: Preferences = {
          ...localPreferences,
          ...databasePreferences.data
        };
        setPreferences(mergedPreferences);
        writeJson("sdut-match:preferences", mergedPreferences);
      }
    }

    void loadDatabasePreferences();

    return () => {
      cancelled = true;
    };
  }, [authChecked]);

  function update<K extends keyof Preferences>(key: K, value: Preferences[K]) {
    setPreferences((current) => ({ ...current, [key]: value, updatedAt: new Date().toISOString() }));
  }

  function save() {
    if (isSaving) return;

    setError("");

    if (preferences.minAge < 18 || preferences.maxAge > 35 || preferences.minAge > preferences.maxAge) {
      setError("年龄范围需要在 18 到 35 岁之间，并且最小年龄不能大于最大年龄。");
      return;
    }

    if (preferences.preferredActivities.length < 1) {
      setError("请至少选择一种希望开始了解的方式。");
      return;
    }

    const savedUser: User = {
      ...user,
      status: user.status === "needs_preferences" || user.status === "incomplete_profile" ? "active" : user.status,
      updatedAt: new Date().toISOString()
    };

    const savedPreferences: Preferences = {
      ...preferences,
      idealPartnerDescription: preferences.idealPartnerDescription?.trim() ?? "",
      updatedAt: new Date().toISOString()
    };

    setIsSaving(true);
    writeJson("sdut-match:preferences", savedPreferences);
    writeJson("sdut-match:user", savedUser);
    void upsertDatabasePreferences(savedPreferences);
    setUser(savedUser);
    setPreferences(savedPreferences);
    setToast("偏好已保存");
    setTimeout(() => router.push(isAccountEdit ? "/account" : "/match"), 120);
  }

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
    setToast(nextStatus === "paused" ? "已暂停匹配，这周先和高数/论文谈恋爱。" : "已恢复匹配");
    setTimeout(() => setToast(""), 2600);
  }

  return authChecked ? (
    <PageShell maxWidth="max-w-5xl">
        <SectionTitle
          eyebrow="Preferences"
          title="设置你的匹配偏好"
          description="偏好只用于帮助系统理解交友期待、相处场景和聊天节奏，不会把任何人做成商品筛选。"
        />

        <Card className="mt-6">
          <CardContent className="space-y-6">
            <div className="grid gap-4 md:grid-cols-2">
              <FormField label="希望匹配的性别" required>
                <Select
                  value={preferences.targetGender}
                  onChange={(event) => update("targetGender", event.target.value as Gender | "不限")}
                  options={["女", "男", "不限"]}
                />
              </FormField>

              <FormField label="是否接受不同学院" required>
                <Select
                  value={preferences.acceptDifferentCollege ? "接受" : "不接受"}
                  onChange={(event) => update("acceptDifferentCollege", event.target.value === "接受")}
                  options={["接受", "不接受"]}
                />
              </FormField>

              <FormField label="最小年龄" required>
                <Input
                  type="number"
                  min={18}
                  max={35}
                  value={preferences.minAge}
                  onChange={(event) => update("minAge", Number(event.target.value))}
                />
              </FormField>

              <FormField label="最大年龄" required>
                <Input
                  type="number"
                  min={18}
                  max={35}
                  value={preferences.maxAge}
                  onChange={(event) => update("maxAge", Number(event.target.value))}
                />
              </FormField>

              <FormField label="最小身高（选填）">
                <Input
                  type="number"
                  min={120}
                  max={230}
                  value={preferences.minHeight ?? ""}
                  onChange={(event) => update("minHeight", event.target.value ? Number(event.target.value) : undefined)}
                  placeholder="可不填"
                />
              </FormField>

              <FormField label="最大身高（选填）">
                <Input
                  type="number"
                  min={120}
                  max={230}
                  value={preferences.maxHeight ?? ""}
                  onChange={(event) => update("maxHeight", event.target.value ? Number(event.target.value) : undefined)}
                  placeholder="可不填"
                />
              </FormField>
            </div>

            <div className="grid gap-3 rounded-ui border border-emerald-100 bg-campus-mist p-4 md:grid-cols-2">
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={preferences.preferHasPhoto}
                  onChange={(event) => update("preferHasPhoto", event.target.checked)}
                />
                <span>更希望对方有公开照片</span>
              </label>
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={preferences.acceptSameGrade}
                  onChange={(event) => update("acceptSameGrade", event.target.checked)}
                />
                <span>接受同年级</span>
              </label>
            </div>

            <div className="space-y-3">
              <h2 className="text-sm font-medium text-campus-ink">兴趣偏好</h2>
              <TagSelector
                options={INTEREST_OPTIONS}
                value={preferences.preferredInterests}
                onChange={(value) => update("preferredInterests", value)}
                max={8}
              />
              {preferences.preferredInterests.length === 0 ? (
                <p className="text-xs leading-5 text-amber-700">可以先不选；如果填写，系统会用它辅助生成匹配理由。</p>
              ) : null}
            </div>

            <div className="space-y-3">
              <h2 className="text-sm font-medium text-campus-ink">当前交友期待偏好</h2>
              <p className="mt-1 text-xs text-slate-500">这不是承诺，只是帮助系统理解你更希望匹配到哪类交友目的。</p>
              <TagSelector
                options={RELATIONSHIP_GOALS}
                value={preferences.relationshipGoalPreference}
                onChange={(value) => update("relationshipGoalPreference", value as RelationshipGoal[])}
              />
              {preferences.relationshipGoalPreference.length === 0 ? (
                <p className="text-xs leading-5 text-amber-700">未选择时不会强行筛选交友期待，也不会自动帮你补选。</p>
              ) : null}
            </div>

            <div className="space-y-3">
              <h2 className="text-sm font-medium text-campus-ink">期待对方喜欢的相处场景</h2>
              <p className="mt-1 text-xs text-slate-500">这些偏好会进入匹配理由，帮助对方了解你更舒服的相处方式。</p>
              <TagSelector
                options={CAMPUS_SCENE_OPTIONS}
                value={preferences.preferredCampusScenes}
                onChange={(value) => update("preferredCampusScenes", value)}
                max={5}
              />
              {preferences.preferredCampusScenes.length === 0 ? (
                <p className="text-xs leading-5 text-amber-700">请选择你真实期待的相处场景，或保持为空作为非硬性偏好。</p>
              ) : null}
            </div>

            <div className="space-y-3">
              <h2 className="text-sm font-medium text-campus-ink">聊天节奏偏好 *</h2>
              <p className="mt-1 text-xs text-slate-500">帮助对方了解你更舒服的聊天节奏，减少误会和压力。</p>
              <TagSelector
                options={ACTIVITY_PREFERENCE_OPTIONS}
                value={preferences.preferredActivities}
                onChange={(value) => update("preferredActivities", value)}
                max={5}
              />
              {preferences.preferredActivities.length === 0 ? (
                <p className="text-xs leading-5 text-amber-700">请选择至少一种你舒服的聊天节奏偏好，系统不会默认替你选择。</p>
              ) : null}
            </div>

            <div className="space-y-3">
              <h2 className="text-sm font-medium text-campus-ink">理想中的 TA</h2>
              <p className="text-xs leading-5 text-slate-500">
                可以简单写写你希望遇到什么样的人。比如性格、相处方式、聊天节奏、校园生活习惯等。不要填写 QQ、微信、手机号等联系方式。
              </p>
              <textarea
                value={idealPartnerDescription}
                onChange={(event) => update("idealPartnerDescription", event.target.value)}
                maxLength={300}
                className="min-h-28 w-full rounded-ui border border-emerald-100 bg-white px-3 py-3 text-sm leading-6 text-campus-ink outline-none focus:border-campus-lake focus:ring-4 focus:ring-emerald-100"
                placeholder="例如：希望对方真诚、有边界感，聊得来，愿意慢慢了解。可以一起学习、吃饭，也能尊重彼此的节奏。"
              />
              <div className="flex flex-col gap-1 text-xs leading-5 sm:flex-row sm:items-center sm:justify-between">
                <p className={hasContactInIdealPartner ? "text-amber-700" : "text-slate-500"}>
                  {hasContactInIdealPartner ? "建议不要在这里填写 QQ、微信、手机号等联系方式。" : "填写后匹配理由会更具体。"}
                </p>
                <span className="text-slate-400">{idealPartnerLength}/300</span>
              </div>
              {idealPartnerLength > 0 && idealPartnerLength < 20 ? (
                <p className="text-xs leading-5 text-amber-700">可以再补充一点性格、相处方式或聊天节奏，20 字以上会更有参考价值。</p>
              ) : null}
            </div>
            <div className="rounded-ui border border-amber-100 bg-amber-50 p-4">
              <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                <div>
                  <h2 className="font-semibold text-campus-ink">考试周暂停匹配</h2>
                  <p className="mt-1 text-sm leading-6 text-amber-800">
                    这周先和高数/论文谈恋爱。暂停后，你不会进入下周匹配池；恢复后，下一个匹配周期会重新寻找合适对象。
                  </p>
                </div>
                <Button variant={user.status === "paused" ? "secondary" : "ghost"} onClick={togglePause}>
                  {user.status === "paused" ? <PlayCircle className="h-4 w-4" /> : <PauseCircle className="h-4 w-4" />}
                  {user.status === "paused" ? "恢复匹配" : "考试周暂停匹配"}
                </Button>
              </div>
            </div>

            {error ? <p className="rounded-ui bg-rose-50 px-3 py-2 text-sm leading-6 text-rose-700">{error}</p> : null}

            <Button onClick={save} disabled={isSaving}>
              <Save className="h-4 w-4" />
              {isSaving ? "保存中..." : isAccountEdit ? "保存" : "保存偏好，查看本周匹配"}
            </Button>
          </CardContent>
        </Card>
      <Toast message={toast} tone="success" />
    </PageShell>
  ) : null;
}
