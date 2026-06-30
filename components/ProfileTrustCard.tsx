import { Badge } from "@/components/ui/Badge";
import { Card, CardContent } from "@/components/ui/Card";
import { Progress } from "@/components/ui/Progress";
import { calculateProfileCompleteness, getTrustBadges } from "@/lib/utils/profile";
import type { MbtiResult, Profile, User } from "@/lib/types";

interface ProfileTrustCardProps {
  user?: User;
  profile?: Profile;
  mbtiResult?: MbtiResult;
}

export function ProfileTrustCard({ user, profile, mbtiResult }: ProfileTrustCardProps) {
  const completeness = calculateProfileCompleteness(profile, mbtiResult);
  const badges = getTrustBadges(user, profile, mbtiResult);

  return (
    <Card className="shadow-none">
      <CardContent className="space-y-4">
        <div>
          <h3 className="font-semibold text-campus-ink">资料可信度提示</h3>
          <p className="mt-1 text-sm leading-6 text-slate-600">
            这里只表示学生邮箱验证和资料完整度，不代表人格、颜值或身材评价。
          </p>
        </div>
        <Progress value={completeness} label={`资料完整度 ${completeness}%`} />
        <div className="flex flex-wrap gap-2">
          {badges.map((badge) => (
            <Badge key={badge.label} tone={badge.tone === "good" ? "green" : badge.tone === "info" ? "blue" : "muted"}>
              {badge.label}
            </Badge>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
