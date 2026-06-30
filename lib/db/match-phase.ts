export interface MatchPhaseResult<T> {
  ok: boolean;
  data?: T;
  code?: string;
  message?: string;
}

interface ApiPayload<T> {
  ok?: boolean;
  data?: T;
  code?: string;
  message?: string;
}

type JsonBody = Record<string, unknown>;

async function requestMatchPhase<T>(path: string, init?: RequestInit): Promise<MatchPhaseResult<T>> {
  try {
    const response = await fetch(path, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...(init?.headers ?? {})
      },
      cache: "no-store"
    });
    const payload = (await response.json().catch(() => ({}))) as ApiPayload<T>;

    if (!response.ok || payload.ok !== true) {
      return {
        ok: false,
        code: payload.code ?? "REQUEST_FAILED",
        message: payload.message
      };
    }

    return { ok: true, data: payload.data };
  } catch {
    return { ok: false, code: "REQUEST_FAILED" };
  }
}

function postJson<T>(path: string, body: JsonBody) {
  return requestMatchPhase<T>(path, {
    method: "POST",
    body: JSON.stringify(body)
  });
}

function deleteRequest<T>(path: string) {
  return requestMatchPhase<T>(path, { method: "DELETE" });
}

function withMatchId(path: string, matchId: string) {
  return `${path}?matchId=${encodeURIComponent(matchId)}`;
}

export function getDatabaseMatches<T = unknown[]>() {
  return requestMatchPhase<T>("/api/db/matches");
}

export function getDatabaseMatchDecision<T = unknown>(matchId: string) {
  return requestMatchPhase<T>(withMatchId("/api/db/match-decision", matchId));
}

export function upsertDatabaseMatchDecision<T = unknown>(matchId: string, decision: "undecided" | "continue" | "stop") {
  return postJson<T>("/api/db/match-decision", { matchId, decision });
}

export function getDatabaseContactConsent<T = unknown>(matchId: string) {
  return requestMatchPhase<T>(withMatchId("/api/db/contact-consent", matchId));
}

export function upsertDatabaseContactConsent<T = unknown>(matchId: string, consented: boolean, openingLine?: string) {
  return postJson<T>("/api/db/contact-consent", { matchId, consented, openingLine });
}

export function getDatabaseMutualContact<T = unknown>(matchId: string) {
  return requestMatchPhase<T>(withMatchId("/api/db/contact-mutual", matchId));
}

export function getDatabaseReports<T = unknown[]>() {
  return requestMatchPhase<T>("/api/db/report");
}

export function createDatabaseReport<T = unknown>(input: { matchId: string; reason: string; detail?: string }) {
  return postJson<T>("/api/db/report", input as unknown as JsonBody);
}

export function getDatabaseBlocks<T = unknown[]>() {
  return requestMatchPhase<T>("/api/db/block");
}

export function createDatabaseBlock<T = unknown>(matchId: string) {
  return postJson<T>("/api/db/block", { matchId });
}

export function deleteDatabaseBlock(blockedUserId: string) {
  return deleteRequest("/api/db/block?blockedUserId=" + encodeURIComponent(blockedUserId));
}

export function getDatabaseMatchPause<T = unknown>() {
  return requestMatchPhase<T>("/api/db/match-pause");
}

export function upsertDatabaseMatchPause<T = unknown>(input: { pausedUntil?: string | null; reason?: string }) {
  return postJson<T>("/api/db/match-pause", input as unknown as JsonBody);
}

export function deleteDatabaseMatchPause() {
  return deleteRequest("/api/db/match-pause");
}
