import { describe, expect, it } from "vitest";
import {
  buildPasswordResetEmail,
  buildVerificationEmail,
  escapeHtml,
} from "../lib/emailTemplates.js";

describe("emailTemplates", () => {
  it("personalizes the verification email with first name, house badge, CTA, and plain text", () => {
    const mail = buildVerificationEmail({
      name: "sreejesh s",
      email: "sreejesh.s2024csecs@sece.ac.in",
      house: "GREEN",
      verificationUrl: "https://cryptid-nu.vercel.app/verify-email?token=abc123",
      portalUrl: "https://cryptid-nu.vercel.app",
    });

    expect(mail.subject).toBe("Welcome to Cryptid, Sreejesh — verify your email");
    expect(mail.html).toContain("Welcome to Cryptid, Sreejesh.");
    expect(mail.html).toContain("Green House · Systems");
    expect(mail.html).toContain("The Innovation Engine");
    expect(mail.html).toContain('href="https://cryptid-nu.vercel.app/verify-email?token=abc123"');
    expect(mail.html).toContain("24 hours");
    expect(mail.html).toContain("sreejesh.s2024csecs@sece.ac.in");
    expect(mail.text).toContain("Hi Sreejesh,");
    expect(mail.text).toContain("https://cryptid-nu.vercel.app/verify-email?token=abc123");
  });

  it("adapts copy when resending verification", () => {
    const mail = buildVerificationEmail({
      name: "Ananya Krishnan",
      email: "ananya@sece.ac.in",
      house: "RED",
      verificationUrl: "https://cryptid-nu.vercel.app/verify-email?token=xyz789",
      isResend: true,
    });

    expect(mail.subject).toBe("Your fresh Cryptid verification link, Ananya");
    expect(mail.html).toContain("Ready when you are, Ananya.");
    expect(mail.html).toContain("Red House · Offense");
  });

  it("escapes unsafe HTML characters in dynamic fields", () => {
    expect(escapeHtml(`<script>"a"&'b'</script>`)).toBe(
      "&lt;script&gt;&quot;a&quot;&amp;&#39;b&#39;&lt;/script&gt;"
    );

    const mail = buildVerificationEmail({
      name: `<img src=x onerror=alert(1)>`,
      email: "student@sece.ac.in",
      house: "BLUE",
      verificationUrl: "https://cryptid-nu.vercel.app/verify-email?token=safe&x=1",
    });

    expect(mail.html).not.toContain("<img src=x onerror=alert(1)>");
    expect(mail.html).toContain("&lt;img");
    expect(mail.html).toContain("token=safe&amp;x=1");
  });

  it("renders password reset email with 1-hour expiry and house badge", () => {
    const mail = buildPasswordResetEmail({
      name: "Manoj D",
      email: "manoj.d2024csecs@sece.ac.in",
      house: "PURPLE",
      resetUrl: "https://cryptid-nu.vercel.app/reset-password?token=reset999",
    });

    expect(mail.subject).toBe("Reset your Cryptid password");
    expect(mail.html).toContain('Hi <strong class="em-strong" style="color:#141210;">Manoj</strong>');
    expect(mail.html).toContain("Purple House · Strategy");
    expect(mail.html).toContain("Expires in 1 hour.");
    expect(mail.html).toContain("https://cryptid-nu.vercel.app/reset-password?token=reset999");
    expect(mail.html).toContain('name="color-scheme" content="light dark"');
    expect(mail.html).toContain("@media (prefers-color-scheme: dark)");
    expect(mail.html).toContain("[data-ogsc]");
    expect(mail.html).toContain("[data-ogsb]");
    expect(mail.html).toContain("@media only screen and (max-width: 600px)");
    expect(mail.text).toContain("Reset your password (expires in 1 hour):");
  });
});
