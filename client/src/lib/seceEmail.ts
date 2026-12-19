export const SECE_EMAIL_DOMAIN = "sece.ac.in";

export const DEFAULT_EMAIL_COOLDOWN_SECONDS = 120;

const PERSONAL_EMAIL_DOMAINS = new Set<string>([
  "gmail.com",
  "googlemail.com",
  "yahoo.com",
  "yahoo.co.in",
  "yahoo.in",
  "ymail.com",
  "outlook.com",
  "hotmail.com",
  "live.com",
  "msn.com",
  "icloud.com",
  "me.com",
  "mac.com",
  "proton.me",
  "protonmail.com",
  "rediffmail.com",
  "aol.com",
  "zoho.com",
  "gmx.com",
  "yandex.com",
  "mail.com",
  "fastmail.com",
]);

const LOCAL_PART_PATTERN = /^[a-z0-9](?:[a-z0-9._-]*[a-z0-9])?$/;

export function normalizeSeceEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

function isValidLocalPart(localPart: string): boolean {
  if (!localPart || localPart.length > 64) {
    return false;
  }
  if (
    localPart.startsWith(".") ||
    localPart.endsWith(".") ||
    localPart.includes("..")
  ) {
    return false;
  }
  return LOCAL_PART_PATTERN.test(localPart);
}

export function isValidSeceEmail(raw: string): boolean {
  const normalized = normalizeSeceEmail(raw);
  if (!normalized || normalized.length > 254 || /\s/.test(normalized)) {
    return false;
  }

  const parts = normalized.split("@");
  if (parts.length !== 2) {
    return false;
  }

  const [localPart, domain] = parts;
  if (!localPart || !domain) {
    return false;
  }

  return domain === SECE_EMAIL_DOMAIN && isValidLocalPart(localPart);
}

export interface SeceEmailErrorOptions {
  allowEmpty?: boolean;
  requiredMessage?: string;
}

export function getSeceEmailError(
  raw: string,
  options?: SeceEmailErrorOptions,
): string | null {
  const normalized = normalizeSeceEmail(raw);

  if (!normalized) {
    return options?.allowEmpty
      ? null
      : (options?.requiredMessage ?? "Enter your @sece.ac.in college email.");
  }

  if (/\s/.test(normalized)) {
    return "Remove spaces from your @sece.ac.in email address.";
  }

  const parts = normalized.split("@");
  if (parts.length !== 2) {
    return "Enter a valid @sece.ac.in college email address (for example, student@sece.ac.in).";
  }

  const [localPart, domain] = parts;
  if (!localPart) {
    return "Enter the username before @sece.ac.in.";
  }

  if (!domain) {
    return "Complete your email with @sece.ac.in.";
  }

  if (PERSONAL_EMAIL_DOMAINS.has(domain)) {
    return `Personal emails (@${domain}) are not allowed. Use your official @sece.ac.in email for both student and faculty accounts.`;
  }

  if (domain !== SECE_EMAIL_DOMAIN) {
    return "Only official @sece.ac.in emails are allowed for students and faculty. Personal and external domains are blocked.";
  }

  if (!isValidLocalPart(localPart) || normalized.length > 254) {
    return "Enter a valid @sece.ac.in college email address (for example, student@sece.ac.in).";
  }

  return null;
}

/**
 * Returns true once the user has typed an "@" followed by a domain suffix (contains "."),
 * allowing immediate inline feedback when someone types a personal or external email
 * without prematurely nagging while they are still typing "@se".
 */
export function hasTypedEmailDomain(raw: string): boolean {
  const normalized = normalizeSeceEmail(raw);
  const atIndex = normalized.indexOf("@");
  if (atIndex === -1) {
    return false;
  }
  const domainPart = normalized.slice(atIndex + 1);
  return domainPart.includes(".") && !domainPart.endsWith(".");
}

export function getLoginIdentifierError(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) {
    return "Enter your roll number or @sece.ac.in email.";
  }

  // Roll numbers never contain "@"; allow them through untouched.
  if (!trimmed.includes("@")) {
    return null;
  }

  const normalized = normalizeSeceEmail(trimmed);
  if (/\s/.test(normalized)) {
    return "Remove spaces from your @sece.ac.in email address.";
  }

  const parts = normalized.split("@");
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    return "Enter a valid @sece.ac.in email or your SECE roll number.";
  }

  const [localPart, domain] = parts;
  if (PERSONAL_EMAIL_DOMAINS.has(domain)) {
    return `Personal emails (@${domain}) are not supported. Use your @sece.ac.in email or roll number.`;
  }

  if (domain !== SECE_EMAIL_DOMAIN) {
    return "Only @sece.ac.in emails or roll numbers are supported. Personal and external emails cannot sign in.";
  }

  if (!isValidLocalPart(localPart) || normalized.length > 254) {
    return "Enter a valid @sece.ac.in email or your SECE roll number.";
  }

  return null;
}

export function formatCooldown(seconds: number): string {
  const safe = Math.max(0, Math.ceil(seconds));
  if (safe >= 60) {
    const mins = Math.floor(safe / 60);
    const secs = safe % 60;
    return `${mins}:${String(secs).padStart(2, "0")}`;
  }
  return `${safe}s`;
}

interface HttpErrorShape {
  response?: {
    status?: number;
    headers?: Record<string, string | number | undefined>;
    data?: {
      error?: string;
      message?: string;
      code?: string;
      retryAfterSeconds?: number;
      retryAfter?: number;
    };
  };
}

export interface EmailActionErrorResult {
  message: string;
  retryAfterSeconds: number | null;
  isRateLimited: boolean;
  isDailyLimit: boolean;
}

export function parseEmailActionError(
  err: unknown,
  fallback: string,
  kind: "verification" | "reset" | "signup" = "verification",
): EmailActionErrorResult {
  const apiErr = err as HttpErrorShape | undefined;
  const status = apiErr?.response?.status;
  const data = apiErr?.response?.data;
  const rawMessage = (data?.error || data?.message || "").trim();
  const lower = rawMessage.toLowerCase();

  const headerRetry =
    apiErr?.response?.headers?.["retry-after"] ??
    apiErr?.response?.headers?.["Retry-After"];
  const rawRetry =
    typeof data?.retryAfterSeconds === "number"
      ? data.retryAfterSeconds
      : typeof data?.retryAfter === "number"
        ? data.retryAfter
        : typeof headerRetry === "number"
          ? headerRetry
          : typeof headerRetry === "string" && /^\d+$/.test(headerRetry.trim())
            ? Number.parseInt(headerRetry.trim(), 10)
            : null;

  const retryAfterSeconds =
    rawRetry !== null && Number.isFinite(rawRetry) && rawRetry > 0
      ? Math.ceil(rawRetry)
      : null;

  const isDailyLimit =
    data?.code === "DAILY_LIMIT" ||
    data?.code === "EMAIL_DAILY_LIMIT" ||
    data?.code === "DAILY_QUOTA_EXCEEDED" ||
    lower.includes("daily") ||
    lower.includes("quota") ||
    lower.includes("today") ||
    lower.includes("budget") ||
    lower.includes("brevo");

  const isRateLimited = status === 429 || retryAfterSeconds !== null;

  if (isDailyLimit) {
    const dailyMessage =
      kind === "reset"
        ? "Password reset email limit reached for today. Please try again later or contact your department admin."
        : "Verification email limit reached for today. Please try again later or contact your department admin.";
    return {
      message: dailyMessage,
      retryAfterSeconds: null,
      isRateLimited: true,
      isDailyLimit: true,
    };
  }

  if (isRateLimited) {
    const waitSeconds = retryAfterSeconds ?? DEFAULT_EMAIL_COOLDOWN_SECONDS;
    const cleanServerMessage =
      rawMessage && !/brevo|sendinblue|smtp|provider/i.test(rawMessage)
        ? rawMessage
        : `Please wait ${formatCooldown(waitSeconds)} before requesting another email.`;
    return {
      message: cleanServerMessage,
      retryAfterSeconds: waitSeconds,
      isRateLimited: true,
      isDailyLimit: false,
    };
  }

  const safeMessage =
    rawMessage && !/brevo|sendinblue|smtp/i.test(rawMessage)
      ? rawMessage
      : fallback;

  return {
    message: safeMessage,
    retryAfterSeconds: null,
    isRateLimited: false,
    isDailyLimit: false,
  };
}
