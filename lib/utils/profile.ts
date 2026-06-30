import type { MbtiResult, Profile, TrustBadge, User } from "@/lib/types";

export function calculateProfileCompleteness(profile?: Partial<Profile>, mbtiResult?: MbtiResult): number {
  if (!profile) {
    return 0;
  }

  let score = 0;

  if (profile.nickname) score += 10;
  if (profile.gender) score += 10;
  if (profile.age && profile.age >= 18) score += 10;
  if (profile.college) score += 10;
  if (profile.grade) score += 10;
  if (profile.relationshipGoal) score += 10;
  if ((profile.interests?.length ?? 0) >= 3) score += 15;
  if (profile.bio?.trim()) score += 10;
  if (mbtiResult?.type) score += 15;

  return Math.min(score, 100);
}

export function getTrustBadges(user?: User, profile?: Partial<Profile>, mbtiResult?: MbtiResult): TrustBadge[] {
  const completeness = calculateProfileCompleteness(profile, mbtiResult);
  const badges: TrustBadge[] = [];

  if (user?.emailVerified) {
    badges.push({ label: "学生邮箱已验证", tone: "good" });
  }

  if (mbtiResult?.type) {
    badges.push({ label: "MBTI 已完成", tone: "info" });
  }

  if (completeness >= 80) {
    badges.push({ label: "资料完整度高", tone: "good" });
  } else {
    badges.push({ label: `资料完整度 ${completeness}%`, tone: "muted" });
  }

  if (user?.emailVerified) {
    badges.push({ label: "完整邮箱默认隐藏", tone: "info" });
    badges.push({ label: "双方同意后可通过校园邮箱联系", tone: "info" });
  }

  if (profile?.photoUrl && profile.photoVisible) {
    badges.push({ label: "照片已设置为公开", tone: "info" });
  } else {
    badges.push({ label: "照片未公开", tone: "muted" });
  }

  return badges;
}
