export const MAGIC_LINK_COOLDOWN_SEC = 60;

const COOLDOWN_STORAGE_PREFIX = "gazetkaplan_magic_link_cooldown:";

export type AuthCallbackErrorCode = "browser_mismatch" | "link_expired";

export interface AuthErrorLike {
  status?: number;
  code?: string;
  message?: string;
}

export function normalizeAuthEmail(email: string): string {
  return email.trim().toLowerCase();
}

/**
 * Detects Supabase Auth SMTP / OTP rate-limit errors (HTTP 429 or built-in
 * 60-second email send cooldown messages).
 */
export function isRateLimitAuthError(
  error: AuthErrorLike | null | undefined
): boolean {
  if (!error) return false;
  if (error.status === 429) return true;
  if (error.code === "over_email_send_rate_limit") return true;

  const message = error.message ?? "";
  return /over_email_send_rate_limit|rate limit|security purposes|only request this after|too many requests/i.test(
    message
  );
}

/**
 * Extracts Supabase's suggested cooldown seconds from rate-limit messages
 * (e.g. "For security purposes, you can only request this after 42 seconds.").
 */
export function parseCooldownSecondsFromError(
  error: Pick<AuthErrorLike, "message"> | null | undefined
): number {
  const match = (error?.message ?? "").match(/after\s+(\d+)\s+second/i);
  if (!match) return MAGIC_LINK_COOLDOWN_SEC;

  const parsed = Number.parseInt(match[1], 10);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return MAGIC_LINK_COOLDOWN_SEC;
  }

  return Math.min(MAGIC_LINK_COOLDOWN_SEC, Math.max(1, parsed));
}

/**
 * Distinguishes PKCE verifier mismatches (common when iOS Gmail opens the link
 * in a different browser/webview) from expired or already-used links.
 */
export function classifyCallbackError(
  error: Pick<AuthErrorLike, "code" | "message"> | null | undefined
): AuthCallbackErrorCode {
  const combined = `${error?.code ?? ""} ${error?.message ?? ""}`;
  if (
    /pkce|code verifier|code_verifier|flow_state_not_found|bad_code_verifier|invalid_flow_state|both auth code and code verifier/i.test(
      combined
    )
  ) {
    return "browser_mismatch";
  }

  return "link_expired";
}

function getCooldownStorageKey(email: string): string {
  return `${COOLDOWN_STORAGE_PREFIX}${normalizeAuthEmail(email)}`;
}

/**
 * Reads the remaining Magic Link cooldown seconds for an email from
 * sessionStorage. Returns 0 on SSR, empty email, expired entry, or storage errors.
 */
export function readMagicLinkCooldownRemaining(
  email: string,
  nowMs = Date.now()
): number {
  const normalized = normalizeAuthEmail(email);
  if (!normalized || typeof window === "undefined") {
    return 0;
  }

  try {
    const key = getCooldownStorageKey(normalized);
    const raw = window.sessionStorage.getItem(key);
    if (!raw) return 0;

    const expiresAtMs = Number(raw);
    if (!Number.isFinite(expiresAtMs) || expiresAtMs <= nowMs) {
      window.sessionStorage.removeItem(key);
      return 0;
    }

    return Math.max(0, Math.ceil((expiresAtMs - nowMs) / 1000));
  } catch {
    return 0;
  }
}

/**
 * Persists a per-email Magic Link cooldown expiry timestamp in sessionStorage
 * and returns the applied cooldown duration in seconds.
 */
export function writeMagicLinkCooldown(
  email: string,
  seconds = MAGIC_LINK_COOLDOWN_SEC,
  nowMs = Date.now()
): number {
  const normalized = normalizeAuthEmail(email);
  const safeSec = Math.min(
    MAGIC_LINK_COOLDOWN_SEC,
    Math.max(1, Math.round(seconds))
  );

  if (!normalized || typeof window === "undefined") {
    return safeSec;
  }

  try {
    window.sessionStorage.setItem(
      getCooldownStorageKey(normalized),
      String(nowMs + safeSec * 1000)
    );
  } catch {
    // Ignore private-mode / quota storage failures cleanly.
  }

  return safeSec;
}
