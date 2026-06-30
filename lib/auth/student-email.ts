export const STUDENT_EMAIL_DOMAIN = "stumail.sdut.edu.cn";

const SAFE_EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const STUDENT_EMAIL_ERROR = "Only Shandong University of Technology student email addresses are supported.";

export function normalizeStudentEmail(input: string): string {
  return input.trim().toLowerCase();
}

export function isSdutStudentEmail(input: string): boolean {
  const normalized = normalizeStudentEmail(input);
  const parts = normalized.split("@");

  if (!normalized || parts.length !== 2 || !SAFE_EMAIL_PATTERN.test(normalized)) {
    return false;
  }

  const [localPart, domain] = parts;

  return Boolean(localPart) && domain === STUDENT_EMAIL_DOMAIN;
}

export function assertSdutStudentEmail(input: string): string {
  const normalized = normalizeStudentEmail(input);

  if (!isSdutStudentEmail(normalized)) {
    throw new Error(STUDENT_EMAIL_ERROR);
  }

  return normalized;
}

export function maskStudentEmail(input: string): string {
  const normalized = normalizeStudentEmail(input);

  if (!isSdutStudentEmail(normalized)) {
    return "";
  }

  const [localPart, domain] = normalized.split("@");

  if (localPart.length <= 4) {
    return `${localPart.slice(0, 1)}***@${domain}`;
  }

  return `${localPart.slice(0, 4)}***${localPart.slice(-4)}@${domain}`;
}