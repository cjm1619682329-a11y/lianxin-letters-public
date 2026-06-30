import { MBTI_QUESTIONS } from "@/lib/constants/mbti";
import type { MbtiResult } from "@/lib/types";

type MbtiAnswer = Record<string, "A" | "B">;

export function calculateMbtiType(userId: string, answers: MbtiAnswer): MbtiResult {
  const scores = {
    E: 0,
    I: 0,
    S: 0,
    N: 0,
    T: 0,
    F: 0,
    J: 0,
    P: 0
  };

  MBTI_QUESTIONS.forEach((question) => {
    const answer = answers[question.id];
    if (answer === "A") {
      scores[question.dimensionA] += 1;
    }
    if (answer === "B") {
      scores[question.dimensionB] += 1;
    }
  });

  const type = [
    scores.E >= scores.I ? "E" : "I",
    scores.S >= scores.N ? "S" : "N",
    scores.T >= scores.F ? "T" : "F",
    scores.J >= scores.P ? "J" : "P"
  ].join("");

  const now = new Date().toISOString();

  return {
    userId,
    type,
    eScore: scores.E,
    iScore: scores.I,
    sScore: scores.S,
    nScore: scores.N,
    tScore: scores.T,
    fScore: scores.F,
    jScore: scores.J,
    pScore: scores.P,
    answers,
    createdAt: now,
    updatedAt: now
  };
}

export function getMbtiIcebreaker(type?: string): string {
  if (!type) {
    return "完成 MBTI 后，可以把结果作为轻量破冰参考。";
  }

  return `你的 MBTI 是 ${type}。这个结果只用于帮助你和匹配对象更快找到聊天话题，不代表医学或心理诊断。`;
}
