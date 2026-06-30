"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { PageShell } from "@/components/PageShell";
import { SectionTitle } from "@/components/SectionTitle";
import { Toast } from "@/components/ui/Toast";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Progress } from "@/components/ui/Progress";
import { MBTI_QUESTIONS } from "@/lib/constants/mbti";
import { getDatabaseMbtiResult, upsertDatabaseMbtiResult } from "@/lib/db/phase1";
import { mockCurrentUser } from "@/lib/mock/data";
import { useRequireMockAuth } from "@/lib/utils/auth";
import { calculateMbtiType, getMbtiIcebreaker } from "@/lib/utils/mbti";
import { readJson, writeJson } from "@/lib/utils/storage";
import type { MbtiResult, User } from "@/lib/types";

type Answers = Record<string, "A" | "B">;

export default function MbtiPage() {
  const authChecked = useRequireMockAuth();
  const [answers, setAnswers] = useState<Answers>({});
  const [result, setResult] = useState<MbtiResult | undefined>();
  const [user, setUser] = useState<User>(mockCurrentUser);
  const [toast, setToast] = useState("");

  useEffect(() => {
    if (!authChecked) return;

    let cancelled = false;
    const localUser = readJson("sdut-match:user", mockCurrentUser);
    const saved = readJson<MbtiResult | undefined>("sdut-match:mbti", undefined);
    setUser(localUser);

    async function loadDatabaseMbtiResult() {
      const databaseResult = await getDatabaseMbtiResult();

      if (cancelled) return;

      if (databaseResult.ok && databaseResult.data) {
        const mergedResult: MbtiResult = {
          ...databaseResult.data,
          answers: saved?.answers ?? databaseResult.data.answers ?? {}
        };
        setResult(mergedResult);
        setAnswers(mergedResult.answers as Answers);
        writeJson("sdut-match:mbti", mergedResult);
        return;
      }

      if (saved) {
        setResult(saved);
        setAnswers(saved.answers as Answers);
      }
    }

    void loadDatabaseMbtiResult();

    return () => {
      cancelled = true;
    };
  }, [authChecked]);

  const answeredCount = Object.keys(answers).length;
  const progress = Math.round((answeredCount / MBTI_QUESTIONS.length) * 100);

  const allAnswered = answeredCount === MBTI_QUESTIONS.length;
  const currentQuestion = useMemo(() => MBTI_QUESTIONS.find((question) => !answers[question.id]), [answers]);

  function choose(questionId: string, answer: "A" | "B") {
    setAnswers((current) => ({ ...current, [questionId]: answer }));
  }

  function finish() {
    if (!allAnswered) return;

    const savedResult = calculateMbtiType(user.id, answers);
    const savedUser: User = {
      ...user,
      status: user.status === "needs_mbti" ? "needs_preferences" : user.status,
      updatedAt: new Date().toISOString()
    };

    writeJson("sdut-match:mbti", savedResult);
    writeJson("sdut-match:user", savedUser);
    void upsertDatabaseMbtiResult(savedResult);
    setUser(savedUser);
    setResult(savedResult);
    setToast("MBTI 结果已保存");
    setTimeout(() => setToast(""), 2200);
  }


  return authChecked ? (
    <PageShell maxWidth="max-w-4xl">
        <SectionTitle
          eyebrow="MBTI"
          title="简化版 MBTI 破冰测试"
          description="MBTI 只是破冰参考，不代表医学或心理诊断。它会帮助匹配对象更快找到聊天话题。"
        />

        <Card className="mt-6">
          <CardContent className="space-y-6">
            <Progress value={progress} label={`已完成 ${answeredCount}/${MBTI_QUESTIONS.length}`} />

            {result ? (
              <div className="space-y-5">
                <div className="rounded-ui bg-campus-mist p-6">
                  <p className="text-sm text-campus-pine">你已经完成 MBTI 测试。</p>
                  <h1 className="mt-2 text-5xl font-semibold tracking-normal text-campus-ink">{result.type}</h1>
                  <p className="mt-4 text-sm leading-7 text-slate-700">MBTI 结果会作为匹配参考，当前 MVP 暂不支持重复测试。</p>
                  <p className="mt-3 text-sm leading-7 text-slate-700">{getMbtiIcebreaker(result.type)}</p>
                </div>
                <div className="flex flex-col gap-3 sm:flex-row">
                  <Link href="/preferences">
                    <Button>
                      设置匹配偏好
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  </Link>
                  <Link href="/account">
                    <Button variant="secondary">返回我的莲心来信档案</Button>
                  </Link>
                </div>
              </div>
            ) : (
              <div className="space-y-5">
                {currentQuestion ? (
                  <div className="space-y-4">
                    <p className="text-sm text-slate-500">第 {MBTI_QUESTIONS.indexOf(currentQuestion) + 1} 题</p>
                    <h2 className="text-xl font-semibold leading-8 tracking-normal text-campus-ink">{currentQuestion.text}</h2>
                    <div className="grid gap-3 md:grid-cols-2">
                      <button
                        type="button"
                        onClick={() => choose(currentQuestion.id, "A")}
                        className="rounded-ui border border-emerald-100 bg-white p-4 text-left text-sm leading-6 text-slate-700 transition hover:border-campus-lake hover:bg-campus-mist"
                      >
                        {currentQuestion.optionA}
                      </button>
                      <button
                        type="button"
                        onClick={() => choose(currentQuestion.id, "B")}
                        className="rounded-ui border border-emerald-100 bg-white p-4 text-left text-sm leading-6 text-slate-700 transition hover:border-campus-lake hover:bg-campus-mist"
                      >
                        {currentQuestion.optionB}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <p className="text-sm leading-7 text-slate-600">{`${MBTI_QUESTIONS.length} \u9053\u9898\u5df2\u7ecf\u7b54\u5b8c\uff0c\u53ef\u4ee5\u751f\u6210\u4f60\u7684 MBTI \u7834\u51b0\u7ed3\u679c\u3002`}</p>
                    <Button onClick={finish}>
                      生成结果
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        <p className="mt-4 text-sm leading-6 text-slate-500">
          说明：这个测试只做轻量破冰，不用于医学、心理诊断，也不会作为唯一匹配依据。
        </p>
      <Toast message={toast} tone="success" />
    </PageShell>
  ) : null;
}
