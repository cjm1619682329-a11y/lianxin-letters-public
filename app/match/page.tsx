"use client";

import { type FormEvent, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Ban, Flag, HandHeart, PauseCircle, PlayCircle, RefreshCw, ShieldCheck, UserCheck, XCircle } from "lucide-react";
import { FirstMatchLetterModal } from "@/components/FirstMatchLetterModal";
import { ContactExchangeLetterModal } from "@/components/ContactExchangeLetterModal";
import { PageShell } from "@/components/PageShell";
import { ProfileTrustCard } from "@/components/ProfileTrustCard";
import { SafetyMeetingCard } from "@/components/SafetyMeetingCard";
import { SectionTitle } from "@/components/SectionTitle";
import { Toast } from "@/components/ui/Toast";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { FIRST_MATCH_LETTER_STORAGE_KEY } from "@/lib/constants/firstMatchLetter";
import { USER_STATUS_LABELS } from "@/lib/constants/options";
import {
  createDatabaseBlock,
  createDatabaseReport,
  deleteDatabaseMatchPause,
  getDatabaseContactConsent,
  getDatabaseMatchDecision,
  getDatabaseMatches,
  getDatabaseMutualContact,
  upsertDatabaseContactConsent,
  upsertDatabaseMatchDecision,
  upsertDatabaseMatchPause
} from "@/lib/db/match-phase";
import { defaultCandidate, mockCurrentProfile, mockCurrentUser, mockMatchRecord } from "@/lib/mock/data";
import { useRequireMockAuth } from "@/lib/utils/auth";
import { maskEmail } from "@/lib/utils/email";
import { readJson, writeJson } from "@/lib/utils/storage";
import type { MatchCandidate, MatchDecision, MatchRecord, MatchScore, MbtiResult, Profile, User } from "@/lib/types";

function ContactValue({ label, value }: { label: string; value?: string }) {
  return (
    <div className="rounded-ui bg-white p-3">
      <p className="text-xs text-slate-500">{label}</p>
      <p className="mt-1 text-sm font-medium text-campus-ink">{value || "双方同意后可见"}</p>
    </div>
  );
}

interface DatabaseMatchRow {
  id: string;
  week_key?: string | null;
  status?: MatchRecord["status"] | null;
  score?: number | null;
  reasons?: unknown;
  created_at?: string | null;
  updated_at?: string | null;
  opponentProfile?: DatabaseOpponentProfile | null;
  opponentMbti?: DatabaseOpponentMbti | null;
}

interface DatabaseOpponentProfile {
  nickname?: string | null;
  college?: string | null;
  grade?: string | null;
  age?: number | null;
  bio?: string | null;
  interests?: string[] | null;
  preferredScenes?: string[] | null;
  chatStyle?: string[] | null;
  photoVisible?: boolean | null;
}

interface DatabaseOpponentMbti {
  type?: string | null;
}

interface DatabaseMatchDecisionRow {
  decision?: MatchDecision | null;
}

interface DatabaseContactConsentRow {
  consented_at?: string | null;
}

interface DatabaseMutualContactData {
  mutual?: boolean;
  opponentEmail?: string;
  email?: string;
  myOpeningLine?: string | null;
  my_opening_line?: string | null;
  opponentOpeningLine?: string | null;
  opponent_opening_line?: string | null;
  openingLine?: string;
  opening_line?: string;
}

interface DatabaseMatchPhotoPayload {
  ok?: boolean;
  data?: {
    photoUrl?: string;
  };
}

function isMatchStatus(value: unknown): value is MatchRecord["status"] {
  return value === "active" || value === "continuing" || value === "ended" || value === "blocked" || value === "reported";
}

function isMatchDecision(value: unknown): value is MatchDecision {
  return value === "undecided" || value === "continue" || value === "stop";
}

function normalizeMatchScore(value: unknown, fallback: number) {
  const score = typeof value === "number" ? value : typeof value === "string" ? Number(value) : Number.NaN;
  return Number.isFinite(score) ? score : fallback;
}

function safeReasons(value: unknown, fallback: string[]) {
  if (!Array.isArray(value)) return fallback;
  const reasons = value.filter((item): item is string => typeof item === "string" && item.trim().length > 0);
  return reasons.length > 0 ? reasons : fallback;
}

function stringValue(value: unknown, fallback = "") {
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : fallback;
}

function stringArray(value: unknown) {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string" && item.trim().length > 0) : [];
}

function optionalAge(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : 0;
}

function isDisplayableOpponentProfile(profile?: DatabaseOpponentProfile | null) {
  if (!profile) return false;

  return Boolean(
    stringValue(profile.nickname) ||
      stringValue(profile.college) ||
      stringValue(profile.grade) ||
      stringValue(profile.bio) ||
      optionalAge(profile.age) > 0 ||
      stringArray(profile.interests).length > 0 ||
      stringArray(profile.preferredScenes).length > 0 ||
      stringArray(profile.chatStyle).length > 0
  );
}

function toDatabaseMbtiResult(opponentId: string, value?: DatabaseOpponentMbti | null): MbtiResult | undefined {
  const type = stringValue(value?.type);
  if (!type) return undefined;

  const now = new Date().toISOString();
  return {
    userId: opponentId,
    type,
    eScore: 0,
    iScore: 0,
    sScore: 0,
    nScore: 0,
    tScore: 0,
    fScore: 0,
    jScore: 0,
    pScore: 0,
    answers: {},
    createdAt: now,
    updatedAt: now
  };
}

function buildDisplayCandidateForDatabaseMatch(row: DatabaseMatchRow): MatchCandidate | undefined {
  if (row.status !== "active") return undefined;

  const now = new Date().toISOString();
  const profile = row.opponentProfile;
  if (!isDisplayableOpponentProfile(profile)) return undefined;
  const opponentId = `match:${row.id}`;

  return {
    user: {
      id: opponentId,
      email: "",
      emailDomain: "",
      emailVerified: false,
      role: "user",
      status: "matched",
      createdAt: row.created_at ?? now,
      updatedAt: row.updated_at ?? now
    },
    profile: {
      userId: opponentId,
      nickname: stringValue(profile?.nickname, "对方同学"),
      gender: "男",
      age: optionalAge(profile?.age),
      college: stringValue(profile?.college),
      grade: stringValue(profile?.grade),
      bio: stringValue(profile?.bio),
      relationshipGoal: "顺其自然，合适再发展",
      interests: stringArray(profile?.interests),
      campusScenePreferences: stringArray(profile?.preferredScenes),
      activityPreferences: stringArray(profile?.chatStyle),
      avatarPath: null,
      avatarUrl: "",
      photoPath: null,
      photoUrl: "",
      photoVisible: profile?.photoVisible === true,
      contactVisibleAfterMutualConsent: true,
      createdAt: row.created_at ?? now,
      updatedAt: row.updated_at ?? now
    },
    mbtiResult: toDatabaseMbtiResult(opponentId, row.opponentMbti),
    preferences: defaultCandidate.preferences
  };
}

function normalizeMutualContact(data?: DatabaseMutualContactData) {
  if (data?.mutual !== true) return undefined;

  const emailValue = typeof data.opponentEmail === "string" ? data.opponentEmail : typeof data.email === "string" ? data.email : "";
  const email = emailValue.trim();
  if (!email) return undefined;

  const opponentOpeningLine =
    typeof data.opponentOpeningLine === "string"
      ? data.opponentOpeningLine
      : typeof data.opponent_opening_line === "string"
        ? data.opponent_opening_line
        : typeof data.openingLine === "string"
          ? data.openingLine
          : typeof data.opening_line === "string"
            ? data.opening_line
            : undefined;
  const myOpeningLine = typeof data.myOpeningLine === "string" ? data.myOpeningLine : typeof data.my_opening_line === "string" ? data.my_opening_line : undefined;

  return { email, openingLine: opponentOpeningLine, myOpeningLine };
}

async function getDatabaseMatchPhotoUrl(matchId: string) {
  try {
    const response = await fetch(`/api/db/match-photo?matchId=${encodeURIComponent(matchId)}`, {
      cache: "no-store"
    });
    const payload = (await response.json().catch(() => ({}))) as DatabaseMatchPhotoPayload;

    return response.ok && payload.ok === true && typeof payload.data?.photoUrl === "string" ? payload.data.photoUrl : "";
  } catch {
    return "";
  }
}

const MATCH_OPENING_LINE_STORAGE_KEY_PREFIX = "lianxin_match_opening_line";
const CONTACT_EXCHANGE_LETTER_SEEN_KEY_PREFIX = "lianxin_contact_exchange_letter_seen";

function openingLineStorageKey(matchId: string) {
  return `${MATCH_OPENING_LINE_STORAGE_KEY_PREFIX}_${matchId}`;
}

function contactExchangeLetterSeenKey(matchId: string) {
  return `${CONTACT_EXCHANGE_LETTER_SEEN_KEY_PREFIX}_${matchId}`;
}

const REPORT_REASON_OPTIONS = [
  { value: "profile_false", label: "资料不真实" },
  { value: "harassment", label: "骚扰或不当言论" },
  { value: "impersonation", label: "冒充他人" },
  { value: "other", label: "其他" }
] as const;

const DEFAULT_REPORT_REASON = REPORT_REASON_OPTIONS[0].value;
const REPORT_DETAIL_MIN_LENGTH = 5;
export default function MatchPage() {
  const authChecked = useRequireMockAuth();
  const [current, setCurrent] = useState<MatchCandidate>(defaultCandidate);
  const [matchScore, setMatchScore] = useState<MatchScore | undefined>();
  const [matchRecord, setMatchRecord] = useState<MatchRecord>(mockMatchRecord);
  const [toast, setToast] = useState("");
  const [firstLetterChecked, setFirstLetterChecked] = useState(false);
  const [showFirstLetter, setShowFirstLetter] = useState(false);
  const [openingLine, setOpeningLine] = useState("");
  const [contactLetterOpen, setContactLetterOpen] = useState(false);
  const [databaseMatchId, setDatabaseMatchId] = useState<string>();
  const [databaseMatchesChecked, setDatabaseMatchesChecked] = useState(false);
  const [mutualContact, setMutualContact] = useState<DatabaseMutualContactData>();
  const [matchedPhotoUrl, setMatchedPhotoUrl] = useState("");
  const [reportDialogOpen, setReportDialogOpen] = useState(false);
  const [reportReason, setReportReason] = useState<string>(DEFAULT_REPORT_REASON);
  const [reportDetail, setReportDetail] = useState("");
  const [reportPending, setReportPending] = useState(false);
  const [blockPending, setBlockPending] = useState(false);
  const [pausePending, setPausePending] = useState(false);
  const [reportSubmitted, setReportSubmitted] = useState(false);
  const [blockSubmitted, setBlockSubmitted] = useState(false);

  useEffect(() => {
    if (!authChecked) return;

    let cancelled = false;

    setDatabaseMatchesChecked(false);
    setReportDialogOpen(false);
    setReportPending(false);
    setBlockPending(false);
    setPausePending(false);
    setReportSubmitted(false);
    setBlockSubmitted(false);

    const hasSeenFirstLetter = window.localStorage.getItem(FIRST_MATCH_LETTER_STORAGE_KEY) === "true";
    setShowFirstLetter(!hasSeenFirstLetter);
    setFirstLetterChecked(true);
    const user = readJson<User>("sdut-match:user", mockCurrentUser);
    const profile = readJson<Profile>("sdut-match:profile", mockCurrentProfile);
    const candidate = { ...defaultCandidate, user, profile };
    const emptyMatchRecord: MatchRecord = {
      ...mockMatchRecord,
      userAId: user.id,
      userBId: "",
      score: 0,
      reasons: []
    };

    setCurrent(candidate);
    setMatchScore(undefined);
    setMatchRecord(emptyMatchRecord);
    setDatabaseMatchId(undefined);
    setMutualContact(undefined);
    setMatchedPhotoUrl("");
    setOpeningLine("");
    setContactLetterOpen(false);

    async function loadDatabaseMatch() {
      try {
        const matches = await getDatabaseMatches<DatabaseMatchRow[]>();
      if (cancelled || !matches.ok || !Array.isArray(matches.data) || matches.data.length === 0) return;

      const row = matches.data.find((item) => typeof item.id === "string" && item.id.length > 0);
      if (!row) return;

      const matchedCandidate = buildDisplayCandidateForDatabaseMatch(row);
      if (!matchedCandidate) return;

      let databaseRecord: MatchRecord = {
        id: row.id,
        userAId: user.id,
        userBId: matchedCandidate.user.id,
        weekStart: row.week_key ?? "",
        score: normalizeMatchScore(row.score, 0),
        reasons: safeReasons(row.reasons, []),
        status: isMatchStatus(row.status) ? row.status : "active",
        userADecision: "undecided",
        userBDecision: "undecided",
        contactRequesterAgreed: false,
        contactReceiverAgreed: false,
        createdAt: row.created_at ?? new Date().toISOString(),
        updatedAt: row.updated_at ?? new Date().toISOString()
      };

      const [decision, consent, mutual, matchPhotoUrl] = await Promise.all([
        getDatabaseMatchDecision<DatabaseMatchDecisionRow>(row.id),
        getDatabaseContactConsent<DatabaseContactConsentRow>(row.id),
        getDatabaseMutualContact<DatabaseMutualContactData>(row.id),
        getDatabaseMatchPhotoUrl(row.id)
      ]);

      if (cancelled) return;

      setMatchedPhotoUrl(matchPhotoUrl);

      if (decision.ok && isMatchDecision(decision.data?.decision)) {
        databaseRecord = { ...databaseRecord, userADecision: decision.data.decision };
      }

      if (consent.ok && consent.data?.consented_at) {
        databaseRecord = { ...databaseRecord, contactRequesterAgreed: true };
      }

      const contact = mutual.ok ? normalizeMutualContact(mutual.data) : undefined;
      if (contact) {
        setMutualContact(contact);
        databaseRecord = { ...databaseRecord, contactRequesterAgreed: true, contactReceiverAgreed: true };
        try {
          if (window.localStorage.getItem(contactExchangeLetterSeenKey(databaseRecord.id)) !== "true") {
            setContactLetterOpen(true);
          }
        } catch {
          setContactLetterOpen(true);
        }
      } else {
        setMutualContact(undefined);
        setContactLetterOpen(false);
      }

      setDatabaseMatchId(databaseRecord.id);
      setMatchScore({ candidate: matchedCandidate, score: databaseRecord.score, reasons: databaseRecord.reasons });
      setMatchRecord(databaseRecord);
      setOpeningLine(readJson<string>(openingLineStorageKey(databaseRecord.id), ""));
      } finally {
        if (!cancelled) {
          setDatabaseMatchesChecked(true);
        }
      }
    }

    void loadDatabaseMatch();

    return () => {
      cancelled = true;
    };
  }, [authChecked]);

  const matched = matchScore?.candidate;
  const matchedNickname = matched?.profile.nickname?.trim() || "对方同学";
  const matchedProfileDetails = [
    matched?.profile.college?.trim(),
    matched?.profile.grade?.trim(),
    matched && matched.profile.age > 0 ? `${matched.profile.age} 岁` : ""
  ].filter((item): item is string => Boolean(item));
  const matchedProfileSummary = matchedProfileDetails.join(" · ");
  const hasInterestTags = (matched?.profile.interests.length ?? 0) > 0;
  const hasSceneTags = (matched?.profile.campusScenePreferences.length ?? 0) > 0;
  const hasChatTags = (matched?.profile.activityPreferences.length ?? 0) > 0;
  const hasProfileTagSection = hasInterestTags || hasSceneTags || hasChatTags;
  const maskedMatchedEmail = matched?.user.email ? maskEmail(matched.user.email) : "双方同意后可见";
  const databaseMutualContact = normalizeMutualContact(mutualContact);
  const contactsVisible = databaseMatchId ? Boolean(databaseMutualContact?.email) : matchRecord.contactRequesterAgreed && matchRecord.contactReceiverAgreed;
  const displayedContactEmail = databaseMatchId ? databaseMutualContact?.email : matched?.user.email;
  const displayedCandidateOpeningLine = databaseMatchId ? databaseMutualContact?.openingLine : matched?.openingLine;
  const matchScoreValue = matchScore?.score ?? matchRecord.score;
  const matchReasons = matchScore?.reasons ?? matchRecord.reasons;
  const emailContactStatus = contactsVisible ? "双方已同意，显示完整邮箱" : matchRecord.contactRequesterAgreed ? "已请求，等待对方同意" : "未请求";
  const openingLineLength = openingLine.trim().length;
  const openingLineHasPrivateContact = /(qq|QQ|微信|VX|vx|V信|手机号|电话|1[3-9]\d{9})/.test(openingLine);

  const decisionText = useMemo(() => {
    if (matchRecord.status === "continuing") return "双方都选择继续了解，这段关系会保留到下周。";
    if (matchRecord.status === "ended") return "本次匹配已结束，下周可以重新进入匹配池。";
    if (matchRecord.status === "blocked") return "已拉黑对方，后续不会再匹配。";
    if (matchRecord.status === "reported") return "已提交举报，本次匹配结束。";
    return "经过一段时间了解后，你可以选择以后是否继续了解。";
  }, [matchRecord.status]);

  function updateMatch(next: Partial<MatchRecord>, message: string) {
    const saved = {
      ...matchRecord,
      ...next,
      updatedAt: new Date().toISOString()
    };
    writeJson("sdut-match:match", saved);
    setMatchRecord(saved);
    setToast(message);
    setTimeout(() => setToast(""), 2400);
    return saved;
  }

  function confirmFirstMatchLetter() {
    window.localStorage.setItem(FIRST_MATCH_LETTER_STORAGE_KEY, "true");
    setShowFirstLetter(false);
  }

  function updateOpeningLine(value: string) {
    setOpeningLine(value);
    writeJson(openingLineStorageKey(matchRecord.id), value);
  }

  function closeContactExchangeLetter() {
    try {
      window.localStorage.setItem(contactExchangeLetterSeenKey(matchRecord.id), "true");
    } catch {
      // localStorage may be unavailable in strict privacy contexts; closing should still work.
    }
    setContactLetterOpen(false);
  }

  function showWaitingForMutualConsentToast() {
    setToast("已提交，等对方也同意后才会显示联系方式。");
    setTimeout(() => setToast(""), 2400);
  }

  async function loadMutualContact(matchId: string) {
    const mutual = await getDatabaseMutualContact<DatabaseMutualContactData>(matchId);
    const contact = mutual.ok ? normalizeMutualContact(mutual.data) : undefined;

    if (!contact) {
      setMutualContact(undefined);
      return false;
    }

    setMutualContact(contact);
    setMatchRecord((record) => ({
      ...record,
      contactRequesterAgreed: true,
      contactReceiverAgreed: true,
      updatedAt: new Date().toISOString()
    }));

    try {
      if (window.localStorage.getItem(contactExchangeLetterSeenKey(matchId)) !== "true") {
        setContactLetterOpen(true);
      }
    } catch {
      setContactLetterOpen(true);
    }

    return true;
  }

  function setDecision(decision: MatchDecision) {
    const nextStatus = decision === "stop" ? "ended" : matchRecord.userBDecision === "continue" ? "continuing" : matchRecord.status;
    updateMatch(
      {
        userADecision: decision,
        status: nextStatus
      },
      decision === "continue" ? "已选择继续了解" : "已选择不再继续"
    );

    if (databaseMatchId) {
      void upsertDatabaseMatchDecision(databaseMatchId, decision);
    }
  }

  function simulateReceiverContinue() {
    const nextStatus = matchRecord.userADecision === "continue" ? "continuing" : matchRecord.status;
    updateMatch({ userBDecision: "continue", status: nextStatus }, "已模拟对方也选择继续了解");
  }

  function requestContact() {
    updateMatch({ contactRequesterAgreed: true }, "已请求通过校园邮箱联系，等待对方同意");

    if (databaseMatchId) {
      void upsertDatabaseContactConsent(databaseMatchId, true, openingLine.trim()).then((result) => {
        if (result.ok) {
          void loadMutualContact(databaseMatchId).then((unlocked) => {
            if (!unlocked) {
              showWaitingForMutualConsentToast();
            }
          });
        }
      });
    }
  }

  function acceptContact() {
    if (databaseMatchId) {
      void upsertDatabaseContactConsent(databaseMatchId, true, openingLine.trim()).then((result) => {
        if (result.ok) {
          void loadMutualContact(databaseMatchId).then((unlocked) => {
            if (!unlocked) {
              showWaitingForMutualConsentToast();
            }
          });
        }
      });
      return;
    }

    const wasVisible = contactsVisible;
    updateMatch({ contactReceiverAgreed: true }, "已模拟对方同意通过校园邮箱联系");
    if (!wasVisible) {
      try {
        if (window.localStorage.getItem(contactExchangeLetterSeenKey(matchRecord.id)) !== "true") {
          setContactLetterOpen(true);
        }
      } catch {
        setContactLetterOpen(true);
      }
    }
  }

  function showSafetyActionFailure() {
    setToast("操作暂时失败，请稍后再试");
    setTimeout(() => setToast(""), 2400);
  }

  function openReportDialog() {
    if (reportPending || reportSubmitted) return;
    setReportReason(DEFAULT_REPORT_REASON);
    setReportDetail("");
    setReportDialogOpen(true);
  }

  async function submitReport(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (reportPending || reportSubmitted) return;

    if (!databaseMatchId) {
      setReportDialogOpen(false);
      setToast("当前不是数据库匹配，无法提交真实举报");
      setTimeout(() => setToast(""), 2400);
      return;
    }

    const detail = reportDetail.trim();

    if (detail.length < REPORT_DETAIL_MIN_LENGTH) {
      setToast("请再补充至少 5 个字的说明");
      setTimeout(() => setToast(""), 2400);
      return;
    }

    setReportPending(true);

    try {
      const result = await createDatabaseReport({
        matchId: databaseMatchId,
        reason: reportReason,
        detail
      });

      if (!result.ok) {
        showSafetyActionFailure();
        return;
      }

      setReportSubmitted(true);
      setReportDialogOpen(false);
      setReportDetail("");
      setToast("举报已收到，我们会尽快处理");
      setTimeout(() => setToast(""), 2400);
    } finally {
      setReportPending(false);
    }
  }

  async function block() {
    if (blockPending || blockSubmitted) return;

    if (databaseMatchId) {
      setBlockPending(true);

      try {
        const result = await createDatabaseBlock(databaseMatchId);

        if (!result.ok) {
          showSafetyActionFailure();
          return;
        }

        setBlockSubmitted(true);
        setToast("已拉黑，对方不会再作为你的匹配候选");
        setTimeout(() => setToast(""), 2400);
      } finally {
        setBlockPending(false);
      }

      return;
    }

    setBlockSubmitted(true);
    updateMatch({ status: "blocked" }, "已拉黑，对方后续不会进入你的匹配池");
  }

  async function togglePause() {
    if (pausePending) return;

    const nextStatus = current.user.status === "paused" ? "active" : "paused";
    setPausePending(true);

    try {
      if (databaseMatchId) {
        const result =
          nextStatus === "paused"
            ? await upsertDatabaseMatchPause({ reason: "exam-week-pause" })
            : await deleteDatabaseMatchPause();

        if (!result.ok) {
          showSafetyActionFailure();
          return;
        }
      }

      const savedUser: User = {
        ...current.user,
        status: nextStatus,
        updatedAt: new Date().toISOString()
      };
      const savedCurrent = { ...current, user: savedUser };
      writeJson("sdut-match:user", savedUser);
      writeJson("sdut-match:pause-log", {
        userId: savedUser.id,
        reason: nextStatus === "paused" ? "考试周暂停匹配" : "恢复匹配",
        startedAt: nextStatus === "paused" ? new Date().toISOString() : undefined,
        endedAt: nextStatus === "active" ? new Date().toISOString() : undefined,
        createdAt: new Date().toISOString()
      });
      setCurrent(savedCurrent);
      setToast(nextStatus === "paused" ? "已暂停匹配，可后续恢复" : "已恢复匹配");
      setTimeout(() => setToast(""), 2800);
    } finally {
      setPausePending(false);
    }
  }

  if (!authChecked || !firstLetterChecked) {
    return null;
  }

  if (!databaseMatchesChecked) {
    return (
      <PageShell maxWidth="max-w-3xl">
        <Card>
          <CardContent className="space-y-4 text-center">
            <RefreshCw className="mx-auto h-10 w-10 animate-spin text-campus-pine" />
            <SectionTitle title="正在读取本周匹配..." description="我们先确认是否有真实数据库匹配，再显示页面内容。" />
          </CardContent>
        </Card>
      </PageShell>
    );
  }

  if (current.user.status === "paused") {
    return (
      <PageShell maxWidth="max-w-3xl">
          <Card>
            <CardContent className="space-y-5 text-center">
              <PauseCircle className="mx-auto h-10 w-10 text-campus-pine" />
              <SectionTitle title="你已暂停匹配" description="暂停后，你不会进入下周匹配池。恢复后，下一个匹配周期会重新为你寻找合适对象。" />
              <p className="text-sm text-slate-600">这周先和高数/论文谈恋爱。</p>
              <Button onClick={togglePause} disabled={pausePending}>
                <PlayCircle className="h-4 w-4" />
                {pausePending ? "处理中..." : "恢复匹配"}
              </Button>
            </CardContent>
          </Card>
        <Toast message={toast} tone="success" />
      </PageShell>
    );
  }

  if (!matched) {
    return (
      <PageShell maxWidth="max-w-3xl">
          <Card>
            <CardContent className="space-y-4 text-center">
              <RefreshCw className="mx-auto h-10 w-10 text-campus-pine" />
              <SectionTitle title="暂无合适的匹配对象" description="我们会在有合适对象后展示本周匹配。" />
              <Link href="/preferences">
                <Button variant="secondary">调整偏好</Button>
              </Link>
            </CardContent>
          </Card>
      </PageShell>
    );
  }


  if (showFirstLetter) {
    return (
      <PageShell maxWidth="max-w-3xl">
          <Card>
            <CardContent>
              <SectionTitle title="本周匹配已准备好" description="在查看匹配对象之前，先读完这封只出现一次的小信。" />
            </CardContent>
          </Card>
        <FirstMatchLetterModal open={showFirstLetter} onConfirm={confirmFirstMatchLetter} />
      </PageShell>
    );
  }

  return (
    <PageShell maxWidth="max-w-6xl">
        <SectionTitle
          eyebrow="Weekly Match"
          title="本周匹配对象"
          description="每周最多匹配一个人。认真了解，不用着急做决定。"
        />

        <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_360px]">
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                  <div className="flex items-center gap-4">
                    <UserAvatar name={matchedNickname} photoUrl={matchedPhotoUrl || matched.profile.photoUrl} visible={Boolean(matchedPhotoUrl) || matched.profile.photoVisible} size="lg" />
                    <div>
                      <h1 className="text-2xl font-semibold tracking-normal text-campus-ink">{matchedNickname}</h1>
                      {matchedProfileSummary ? <p className="mt-1 text-sm text-slate-600">{matchedProfileSummary}</p> : null}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Badge tone="green">{USER_STATUS_LABELS[matched.user.status]}</Badge>
                    {matched.mbtiResult?.type ? <Badge tone="blue">MBTI {matched.mbtiResult.type}</Badge> : null}
                    <Badge tone="gold">匹配参考 {matchScoreValue}</Badge>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-6">
                {matched.profile.bio ? <p className="text-sm leading-7 text-slate-700">{matched.profile.bio}</p> : null}

                {hasProfileTagSection ? (
                  <div className="grid gap-4 md:grid-cols-3">
                    {hasInterestTags ? (
                      <div>
                        <h2 className="text-sm font-semibold text-campus-ink">兴趣标签</h2>
                        <div className="mt-2 flex flex-wrap gap-2">
                          {matched.profile.interests.map((item) => (
                            <Badge key={item} tone="green">
                              {item}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    ) : null}
                    {hasSceneTags ? (
                      <div>
                        <h2 className="text-sm font-semibold text-campus-ink">喜欢的相处场景</h2>
                        <div className="mt-2 flex flex-wrap gap-2">
                          {matched.profile.campusScenePreferences.map((item) => (
                            <Badge key={item} tone="blue">
                              {item}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    ) : null}
                    {hasChatTags ? (
                      <div>
                        <h2 className="text-sm font-semibold text-campus-ink">聊天节奏偏好</h2>
                        <div className="mt-2 flex flex-wrap gap-2">
                          {matched.profile.activityPreferences.map((item) => (
                            <Badge key={item} tone="gold">
                              {item}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    ) : null}
                  </div>
                ) : null}

                <div className="rounded-ui bg-campus-mist p-4">
                  <h2 className="font-semibold text-campus-ink">为什么匹配你们</h2>
                  {matchReasons.length > 0 ? (
                    <ul className="mt-3 grid gap-2 text-sm leading-6 text-slate-700">
                      {matchReasons.map((reason) => (
                        <li key={reason} className="flex gap-2">
                          <span className="mt-2 h-1.5 w-1.5 rounded-full bg-campus-lake" />
                          <span>{reason}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-3 text-sm leading-6 text-slate-600">本次匹配原因暂未记录。</p>
                  )}
                </div>

                <div className="rounded-ui border border-emerald-100 bg-campus-rice p-4">
                  <div className="flex flex-col gap-2 md:flex-row md:items-start md:justify-between">
                    <div>
                      <h2 className="font-semibold text-campus-ink">写给 TA 的第一句话</h2>
                      <p className="mt-2 text-sm leading-6 text-slate-600">
                        这不是站内对话，也不会立刻发送。双方同意交换邮箱后，它会和联系方式一起以信封形式打开，作为你们开始联系前的一句开场白。请不要填写 QQ、微信、手机号等联系方式。
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-campus-pine">非聊天功能</span>
                  </div>
                  <textarea
                    className="mt-3 min-h-[104px] w-full resize-none rounded-2xl border border-emerald-100 bg-white px-4 py-3 text-sm leading-6 text-campus-ink outline-none transition focus:border-campus-lake focus:ring-2 focus:ring-campus-lake/20"
                    maxLength={120}
                    value={openingLine}
                    onChange={(event) => updateOpeningLine(event.target.value)}
                    placeholder="例如：看到你也喜欢图书馆自习，感觉我们可能会有挺多共同话题。"
                  />
                  <div className="mt-2 flex flex-col gap-2 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
                    <span>{openingLineLength > 0 && openingLineLength < 5 ? "再多写几个字会更自然。" : "可以为空；填写后会在双方同意交换邮箱时展示。"}</span>
                    <span>{openingLineLength}/120</span>
                  </div>
                  {openingLineHasPrivateContact ? (
                    <p className="mt-2 rounded-2xl bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-800">
                      建议不要在这里填写 QQ、微信、手机号等私人联系方式；完整校园邮箱会在双方同意后展示。
                    </p>
                  ) : null}
                </div>

                <div className="rounded-ui border border-emerald-100 bg-white/90 p-4">
                  <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                    <div>
                      <h2 className="font-semibold text-campus-ink">交换校园邮箱</h2>
                      <p className="mt-2 text-sm leading-6 text-slate-600">
                        写好第一句话后，可以请求通过校园邮箱联系。它不会开启消息功能，只是解锁正式联系通道。
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-campus-mist px-3 py-1 text-xs font-medium text-campus-ink">{emailContactStatus}</span>
                  </div>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <Button variant="secondary" onClick={requestContact} disabled={matchRecord.contactRequesterAgreed}>
                      请求通过邮箱联系
                    </Button>
                    <Button variant="ghost" onClick={acceptContact} disabled={!matchRecord.contactRequesterAgreed || matchRecord.contactReceiverAgreed}>
                      同意通过邮箱联系
                    </Button>
                  </div>
                </div>

                <div className="rounded-ui border border-emerald-100 p-4">
                  <h2 className="font-semibold text-campus-ink">匹配选择</h2>
                  <p className="mt-2 text-sm leading-6 text-slate-600">{decisionText}</p>
                  <div className="mt-4 flex flex-wrap gap-3">
                    <Button onClick={() => setDecision("continue")} disabled={matchRecord.status !== "active"}>
                      <UserCheck className="h-4 w-4" />
                      继续了解
                    </Button>
                    <Button variant="secondary" onClick={simulateReceiverContinue} disabled={matchRecord.status !== "active"}>
                      <HandHeart className="h-4 w-4" />
                      模拟对方也继续
                    </Button>
                    <Button variant="ghost" onClick={() => setDecision("stop")} disabled={matchRecord.status !== "active"}>
                      <XCircle className="h-4 w-4" />
                      不再继续
                    </Button>
                  </div>
                </div>

                <div className="rounded-ui border border-emerald-100 bg-campus-rice p-4">
                  <h2 className="font-semibold text-campus-ink">山理工学生邮箱已验证</h2>
                  <p className="mt-2 text-sm leading-6 text-slate-600">
                    校园邮箱仍然是正式联系方式。双方同意前，只展示邮箱已验证状态和脱敏邮箱；双方都同意后，才会展示完整邮箱。
                  </p>
                  <div className="mt-4 grid gap-3 rounded-ui bg-white p-3 text-sm leading-6 text-slate-700">
                    <p>脱敏邮箱：{maskedMatchedEmail}</p>
                    <p>联系状态：{emailContactStatus}</p>
                  </div>
                  {contactsVisible ? (
                    <div className="mt-4">
                      <ContactValue label="完整校园邮箱" value={displayedContactEmail} />
                    </div>
                  ) : (
                    <p className="mt-4 rounded-ui bg-white px-3 py-2 text-sm text-slate-600">
                      对方已完成山理工学生邮箱验证，完整邮箱需双方同意后可见。
                    </p>
                  )}
                </div>

                <SafetyMeetingCard />
              </CardContent>
            </Card>
          </div>

          <aside className="space-y-4">
            <ProfileTrustCard user={matched.user} profile={matched.profile} mbtiResult={matched.mbtiResult} />
            <Card className="shadow-none">
              <CardContent className="space-y-3">
                <h2 className="font-semibold text-campus-ink">安全操作</h2>
                <Button variant="danger" className="w-full" onClick={openReportDialog} disabled={reportPending || reportSubmitted}>
                  <Flag className="h-4 w-4" />
                  {reportPending ? "提交中..." : reportSubmitted ? "已举报" : "举报"}
                </Button>
                <Button variant="danger" className="w-full" onClick={block} disabled={blockPending || blockSubmitted}>
                  <Ban className="h-4 w-4" />
                  {blockPending ? "提交中..." : blockSubmitted ? "已拉黑" : "拉黑"}
                </Button>
                <Button variant="secondary" className="w-full" onClick={togglePause} disabled={pausePending}>
                  <PauseCircle className="h-4 w-4" />
                  {pausePending ? "处理中..." : "考试周暂停匹配"}
                </Button>
                {matchRecord.status === "continuing" ? (
                  <p className="text-xs leading-5 text-slate-500">
                    你当前还有正在继续了解的对象，暂停匹配不会解除这段关系，只是不会为你匹配新人。
                  </p>
                ) : null}
              </CardContent>
            </Card>
            <Card className="border-emerald-100 bg-white/80 shadow-none">
              <CardContent className="flex gap-3">
                <ShieldCheck className="mt-1 h-5 w-5 shrink-0 text-campus-pine" />
                <p className="text-sm leading-6 text-slate-600">页面默认只展示脱敏邮箱。除非双方都同意通过校园邮箱联系，否则不会展示完整邮箱。</p>
              </CardContent>
            </Card>
          </aside>
        </div>
      {reportDialogOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/30 px-4 py-6">
          <form onSubmit={submitReport} className="w-full max-w-md rounded-ui bg-white p-5 shadow-xl">
            <h2 className="text-lg font-semibold text-campus-ink">提交举报</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">请选择原因并补充简要说明，便于后续核实处理。</p>
            <div className="mt-4 grid gap-2">
              {REPORT_REASON_OPTIONS.map((option) => (
                <label key={option.value} className="flex items-center gap-2 rounded-2xl border border-emerald-100 px-3 py-2 text-sm text-campus-ink">
                  <input
                    type="radio"
                    name="reportReason"
                    value={option.value}
                    checked={reportReason === option.value}
                    onChange={() => setReportReason(option.value)}
                  />
                  <span>{option.label}</span>
                </label>
              ))}
            </div>
            <textarea
              className="mt-4 min-h-[96px] w-full resize-none rounded-2xl border border-emerald-100 px-4 py-3 text-sm leading-6 text-campus-ink outline-none transition focus:border-campus-lake focus:ring-2 focus:ring-campus-lake/20"
              value={reportDetail}
              onChange={(event) => setReportDetail(event.target.value)}
              maxLength={300}
              placeholder="请用几句话说明你遇到的情况"
            />
            <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
              <span>{reportDetail.trim().length < REPORT_DETAIL_MIN_LENGTH ? "至少补充 5 个字后可提交" : "说明已填写"}</span>
              <span>{reportDetail.length}/300</span>
            </div>
            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setReportDialogOpen(false)} disabled={reportPending}>
                取消
              </Button>
              <Button type="submit" variant="danger" disabled={reportPending || reportDetail.trim().length < REPORT_DETAIL_MIN_LENGTH}>
                {reportPending ? "提交中..." : "提交举报"}
              </Button>
            </div>
          </form>
        </div>
      ) : null}
      <ContactExchangeLetterModal
        open={contactLetterOpen}
        candidateOpeningLine={displayedCandidateOpeningLine}
        candidateEmail={displayedContactEmail ?? ""}
        onClose={closeContactExchangeLetter}
      />
      <Toast message={toast} tone="success" />
    </PageShell>
  );
}
