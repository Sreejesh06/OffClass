import nodemailer, { type Transporter } from "nodemailer";
import {
  EmailGuardError,
  getQuotaErrorMessage,
  reserveOutboundEmailSlot,
  validateSeceEmail,
  type EmailGuardKind,
} from "./emailGuard.js";

const SMTP_CONNECTION_TIMEOUT_MS = 8_000;
const SMTP_GREETING_TIMEOUT_MS = 8_000;
const SMTP_SOCKET_TIMEOUT_MS = 10_000;
const SEND_HARD_TIMEOUT_MS = 12_000;

let transporter: Transporter | null = null;

function sanitizeErrorMessage(err: unknown): string {
  let msg = err instanceof Error ? err.message : "Unknown SMTP error";
  const secrets = [
    process.env.SMTP_PASS,
    process.env.SMTP_USER,
    process.env.BREVO_API_KEY,
    process.env.BREVO_SMTP_KEY,
  ].filter((s): s is string => typeof s === "string" && s.length >= 4);

  for (const secret of secrets) {
    msg = msg.split(secret).join("[REDACTED]");
  }
  return msg.slice(0, 300);
}

function withSendTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new Error(`SMTP send timed out after ${ms}ms`)),
      ms,
    );
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

async function getTransporter(): Promise<Transporter> {
  if (transporter) return transporter;

  if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
    const port = Number(process.env.SMTP_PORT) || 587;
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: port === 465,
      connectionTimeout: SMTP_CONNECTION_TIMEOUT_MS,
      greetingTimeout: SMTP_GREETING_TIMEOUT_MS,
      socketTimeout: SMTP_SOCKET_TIMEOUT_MS,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
    return transporter;
  }

  if (process.env.NODE_ENV === "production") {
    throw new Error("Email delivery is not configured on this server.");
  }

  // Development fallback only: Ethereal preview inbox
  console.warn(
    "No SMTP credentials provided. Creating Ethereal test account for local development.",
  );
  const testAccount = await nodemailer.createTestAccount();
  transporter = nodemailer.createTransport({
    host: "smtp.ethereal.email",
    port: 587,
    secure: false,
    connectionTimeout: SMTP_CONNECTION_TIMEOUT_MS,
    greetingTimeout: SMTP_GREETING_TIMEOUT_MS,
    socketTimeout: SMTP_SOCKET_TIMEOUT_MS,
    auth: {
      user: testAccount.user,
      pass: testAccount.pass,
    },
  });
  return transporter;
}

export interface SendEmailGuardContext {
  preAuthorized?: boolean;
  kind?: EmailGuardKind;
  ip?: string;
}

export async function sendEmail({
  to,
  subject,
  html,
  text,
  guardContext,
}: {
  to: string;
  subject: string;
  html: string;
  text?: string;
  guardContext?: SendEmailGuardContext;
}) {
  const emailCheck = validateSeceEmail(to);
  if (!emailCheck.ok) {
    throw new EmailGuardError(emailCheck.error, {
      statusCode: 400,
      code: "INVALID_EMAIL_DOMAIN",
    });
  }

  const safeSubject = subject.replace(/[\r\n]+/g, " ").trim();

  if (!guardContext?.preAuthorized) {
    const decision = await reserveOutboundEmailSlot({
      kind: guardContext?.kind,
      email: guardContext?.kind ? emailCheck.email : undefined,
      ip: guardContext?.ip,
    });
    if (!decision.allowed) {
      throw new EmailGuardError(
        getQuotaErrorMessage(decision.reason, guardContext?.kind),
        {
          statusCode: 429,
          code: decision.reason,
          retryAfterSeconds: decision.retryAfterSeconds,
        },
      );
    }
  }

  if (process.env.NODE_ENV === "test") {
    return {
      messageId: "test-mock-id",
      accepted: [emailCheck.email],
      rejected: [],
    };
  }

  try {
    const mailer = await getTransporter();
    const info = await withSendTimeout(
      mailer.sendMail({
        from: process.env.SMTP_FROM || '"Cryptid Platform" <noreply@sece.ac.in>',
        to: emailCheck.email,
        subject: safeSubject,
        html,
        ...(text ? { text } : {}),
      }),
      SEND_HARD_TIMEOUT_MS,
    );

    if (
      process.env.NODE_ENV !== "production" &&
      info.messageId &&
      nodemailer.getTestMessageUrl(info)
    ) {
      console.log(`Email preview URL: ${nodemailer.getTestMessageUrl(info)}`);
    }
    return info;
  } catch (error) {
    if (error instanceof EmailGuardError) {
      throw error;
    }
    // Reset transporter on transport failure so stale sockets recover cleanly
    transporter = null;
    console.error("Failed to send email:", sanitizeErrorMessage(error));
    throw new Error("Email delivery failed. Please try again shortly.");
  }
}
