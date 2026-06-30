import { SDUT_INFO } from "@/lib/constants/sdut";

const BASIC_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isSdutStudentEmail(email: string): boolean {
  const normalized = normalizeEmail(email);

  if (!BASIC_EMAIL_RE.test(normalized)) {
    return false;
  }

  if (!normalized.endsWith(SDUT_INFO.studentEmailSuffix)) {
    return false;
  }

  return true;
}

export function getEmailDomain(email: string): string {
  const normalized = normalizeEmail(email);
  return normalized.includes("@") ? normalized.split("@").pop() ?? "" : "";
}

export function maskEmail(email: string): string {
  const normalized = normalizeEmail(email);
  const [name, domain] = normalized.split("@");

  if (!name || !domain) {
    return "";
  }

  if (name.length <= 4) {
    return `${name.slice(0, 1)}***@${domain}`;
  }

  return `${name.slice(0, 4)}****${name.slice(-4)}@${domain}`;
}
