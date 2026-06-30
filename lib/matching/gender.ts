import type { MatchingGender, MatchingUserInput } from "./types";

export const OPPOSITE_GENDER_HARD_FILTER_REASON =
  "\u5f53\u524d\u5339\u914d\u89c4\u5219\u4ec5\u652f\u6301\u5f02\u6027\u5339\u914d\u3002";

function text(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

export function normalizeMatchingGender(value?: string | null): MatchingGender | null {
  const normalized = text(value).toLowerCase();
  if (normalized === "\u7537" || normalized === "male" || normalized === "m") return "male";
  if (normalized === "\u5973" || normalized === "female" || normalized === "f") return "female";
  return null;
}

export function hasConfirmedOppositeGender(left: MatchingUserInput, right: MatchingUserInput) {
  const leftGender = normalizeMatchingGender(left.profile.gender);
  const rightGender = normalizeMatchingGender(right.profile.gender);
  return Boolean(leftGender && rightGender && leftGender !== rightGender);
}
