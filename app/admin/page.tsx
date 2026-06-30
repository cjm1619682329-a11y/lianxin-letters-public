import { AlertTriangle, Ban, MailCheck, Users } from "lucide-react";
import { PageShell } from "@/components/PageShell";
import { SectionTitle } from "@/components/SectionTitle";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent } from "@/components/ui/Card";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { SDUT_INFO } from "@/lib/constants/sdut";
import { USER_STATUS_LABELS } from "@/lib/constants/options";
import { mockAdminUsers, mockCandidates, mockCurrentMbti, mockCurrentProfile, mockCurrentUser } from "@/lib/mock/data";
import { maskEmail } from "@/lib/utils/email";
import { calculateProfileCompleteness } from "@/lib/utils/profile";
import type { Profile } from "@/lib/types";

const profilesByUserId = new Map<string, Profile>([
  [mockCurrentProfile.userId, mockCurrentProfile],
  ...mockCandidates.map((candidate) => [candidate.profile.userId, candidate.profile] as const)
]);

const reports = [
  {
    id: "report-1",
    reporter: "2023****0000@stumail.sdut.edu.cn",
    reported: "2023****0002@stumail.sdut.edu.cn",
    reason: "不当言论",
    status: "pending"
  }
];

export default function AdminPage() {
  const verifiedCount = mockAdminUsers.filter((user) => user.emailVerified).length;
  const pausedCount = mockAdminUsers.filter((user) => user.status === "paused").length;
  const bannedCount = mockAdminUsers.filter((user) => user.status === "banned").length;
  const incompleteCount = mockAdminUsers.filter((user) => {
    const profile = profilesByUserId.get(user.id);
    return calculateProfileCompleteness(profile, user.id === mockCurrentUser.id ? mockCurrentMbti : undefined) < 80;
  }).length;

  return (
    <PageShell maxWidth="max-w-6xl">
        <SectionTitle
          eyebrow="Admin"
          title="管理后台（MVP）"
          description="第一版只做基础数据预览和安全运营入口。正式接入 Supabase 后，需要用 role=admin 和 RLS 区分普通用户与管理员。"
        />

        <div className="mt-6 grid gap-4 md:grid-cols-4">
          <Card className="shadow-none">
            <CardContent className="flex items-center gap-3">
              <Users className="h-5 w-5 text-campus-pine" />
              <div>
                <p className="text-2xl font-semibold text-campus-ink">{mockAdminUsers.length}</p>
                <p className="text-xs text-slate-500">用户总数</p>
              </div>
            </CardContent>
          </Card>
          <Card className="shadow-none">
            <CardContent className="flex items-center gap-3">
              <MailCheck className="h-5 w-5 text-campus-pine" />
              <div>
                <p className="text-2xl font-semibold text-campus-ink">{verifiedCount}</p>
                <p className="text-xs text-slate-500">已验证邮箱</p>
              </div>
            </CardContent>
          </Card>
          <Card className="shadow-none">
            <CardContent className="flex items-center gap-3">
              <AlertTriangle className="h-5 w-5 text-amber-600" />
              <div>
                <p className="text-2xl font-semibold text-campus-ink">{incompleteCount}</p>
                <p className="text-xs text-slate-500">资料待完善</p>
              </div>
            </CardContent>
          </Card>
          <Card className="shadow-none">
            <CardContent className="flex items-center gap-3">
              <Ban className="h-5 w-5 text-rose-600" />
              <div>
                <p className="text-2xl font-semibold text-campus-ink">{pausedCount + bannedCount}</p>
                <p className="text-xs text-slate-500">暂停/封禁</p>
              </div>
            </CardContent>
          </Card>
        </div>

        <Card className="mt-6 overflow-hidden shadow-none">
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead className="bg-campus-mist text-campus-ink">
                  <tr>
                    <th className="px-4 py-3 font-medium">用户</th>
                    <th className="px-4 py-3 font-medium">角色</th>
                    <th className="px-4 py-3 font-medium">状态</th>
                    <th className="px-4 py-3 font-medium">邮箱验证</th>
                    <th className="px-4 py-3 font-medium">资料完整度</th>
                    <th className="px-4 py-3 font-medium">是否被举报</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-emerald-100">
                  {mockAdminUsers.map((user) => {
                    const profile = profilesByUserId.get(user.id);
                    const completeness = calculateProfileCompleteness(profile, user.id === mockCurrentUser.id ? mockCurrentMbti : undefined);
                    const reported = reports.some((report) => report.reported === maskEmail(user.email));
                    return (
                      <tr key={user.id} className="bg-white">
                        <td className="px-4 py-3 text-slate-700">
                          <div className="flex items-center gap-3">
                            <UserAvatar name={profile?.nickname ?? (user.role === "admin" ? "管理员" : "同学")} size="sm" />
                            <div>
                              <p className="font-medium text-campus-ink">{profile?.nickname ?? (user.role === "admin" ? "管理员" : "同学")}</p>
                              <p className="text-xs text-slate-500">{maskEmail(user.email)}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <Badge tone={user.role === "admin" ? "blue" : "muted"}>{user.role}</Badge>
                        </td>
                        <td className="px-4 py-3">
                          <Badge tone={user.status === "banned" ? "rose" : user.status === "paused" ? "gold" : "green"}>
                            {USER_STATUS_LABELS[user.status]}
                          </Badge>
                        </td>
                        <td className="px-4 py-3">{user.emailVerified ? "是" : "否"}</td>
                        <td className="px-4 py-3">{completeness}%</td>
                        <td className="px-4 py-3">{reported ? "是" : "否"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <Card className="shadow-none">
            <CardContent>
              <h2 className="font-semibold text-campus-ink">举报列表</h2>
              <div className="mt-4 grid gap-3">
                {reports.map((report) => (
                  <div key={report.id} className="rounded-ui border border-emerald-100 p-3 text-sm leading-6 text-slate-700">
                    <p>举报人：{report.reporter}</p>
                    <p>被举报：{report.reported}</p>
                    <p>原因：{report.reason}</p>
                    <Badge tone="gold">{report.status}</Badge>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card className="shadow-none">
            <CardContent>
              <h2 className="font-semibold text-campus-ink">允许邮箱域名</h2>
              <div className="mt-4 rounded-ui border border-emerald-100 p-3 text-sm leading-6 text-slate-700">
                <p>domain: {SDUT_INFO.studentEmailDomain}</p>
                <p>school_name: {SDUT_INFO.schoolName}</p>
                <p>user_type: student</p>
                <Badge tone="green">enabled</Badge>
              </div>
              <p className="mt-3 text-xs leading-5 text-slate-500">第一版不开放后台修改域名，避免误放开非学生邮箱。</p>
            </CardContent>
          </Card>
        </div>
    </PageShell>
  );
}
