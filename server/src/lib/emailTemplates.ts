export type EmailHouse = "RED" | "BLUE" | "GREEN" | "PURPLE";

interface HouseEmailTheme {
  label: string;
  shortName: string;
  tagline: string;
  accent: string;
  pillBg: string;
  pillBorder: string;
  pillText: string;
}

const HOUSE_THEMES: Record<EmailHouse, HouseEmailTheme> = {
  RED: {
    label: "Red House · Offense",
    shortName: "Red House",
    tagline: "The Offensive Force",
    accent: "#E06B60",
    pillBg: "#261212",
    pillBorder: "#592222",
    pillText: "#F29C94",
  },
  BLUE: {
    label: "Blue House · Defense",
    shortName: "Blue House",
    tagline: "The Defensive Shield",
    accent: "#74A3C8",
    pillBg: "#101B29",
    pillBorder: "#234063",
    pillText: "#9CC5E8",
  },
  GREEN: {
    label: "Green House · Systems",
    shortName: "Green House",
    tagline: "The Innovation Engine",
    accent: "#6DB898",
    pillBg: "#0F221A",
    pillBorder: "#1E4D39",
    pillText: "#8FD6B7",
  },
  PURPLE: {
    label: "Purple House · Strategy",
    shortName: "Purple House",
    tagline: "The Strategic Mind",
    accent: "#A78BFA",
    pillBg: "#1B1329",
    pillBorder: "#3E2963",
    pillText: "#C4B5FD",
  },
};

export interface RenderedEmail {
  subject: string;
  html: string;
  text: string;
}

export interface VerificationEmailParams {
  name: string;
  email: string;
  house?: string | null;
  verificationUrl: string;
  portalUrl?: string;
  expiresIn?: string;
  isResend?: boolean;
}

export interface PasswordResetEmailParams {
  name: string;
  email: string;
  house?: string | null;
  resetUrl: string;
  portalUrl?: string;
  expiresIn?: string;
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getFirstName(fullName: string): string {
  const trimmed = fullName.trim();
  if (!trimmed) return "there";
  const first = trimmed.split(/\s+/)[0] || "there";
  return first.charAt(0).toUpperCase() + first.slice(1);
}

function resolveHouseTheme(house?: string | null): HouseEmailTheme {
  const key = (house || "").toUpperCase() as EmailHouse;
  return HOUSE_THEMES[key] ?? HOUSE_THEMES.RED;
}

function derivePortalUrl(actionUrl: string, explicitPortalUrl?: string): string {
  if (explicitPortalUrl) return explicitPortalUrl.replace(/\/+$/, "");
  try {
    const parsed = new URL(actionUrl);
    return parsed.origin;
  } catch {
    return "https://cryptid.sece.ac.in";
  }
}

function renderEmailShell({
  preheader,
  eyebrow,
  headline,
  houseTheme,
  bodyHtml,
  portalUrl,
  recipientEmail,
}: {
  preheader: string;
  eyebrow: string;
  headline: string;
  houseTheme: HouseEmailTheme;
  bodyHtml: string;
  portalUrl: string;
  recipientEmail: string;
}): string {
  const safePreheader = escapeHtml(preheader);
  const safeEyebrow = escapeHtml(eyebrow);
  const safeHeadline = escapeHtml(headline);
  const safePortalUrl = escapeHtml(portalUrl);
  const safeRecipient = escapeHtml(recipientEmail);
  const year = new Date().getFullYear();

  return `<!DOCTYPE html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta http-equiv="X-UA-Compatible" content="IE=edge" />
  <meta name="x-apple-disable-message-reformatting" />
  <meta name="format-detection" content="telephone=no,address=no,email=no,date=no,url=no" />
  <meta name="color-scheme" content="light dark" />
  <meta name="supported-color-schemes" content="light dark" />
  <title>${safeHeadline}</title>
  <!--[if mso]>
  <noscript>
    <xml>
      <o:OfficeDocumentSettings>
        <o:AllowPNG/>
        <o:PixelsPerInch>96</o:PixelsPerInch>
      </o:OfficeDocumentSettings>
    </xml>
  </noscript>
  <![endif]-->
  <style type="text/css">
    :root { color-scheme: light dark; supported-color-schemes: light dark; }
    body, table, td, a { -webkit-text-size-adjust: 100%; -ms-text-size-adjust: 100%; }
    table, td { mso-table-lspace: 0pt; mso-table-rspace: 0pt; }
    img { border: 0; height: auto; line-height: 100%; outline: none; text-decoration: none; }
    body { margin: 0 !important; padding: 0 !important; width: 100% !important; background-color: #F3F0EA; }
    a[x-apple-data-detectors] { color: inherit !important; text-decoration: none !important; font-size: inherit !important; font-family: inherit !important; font-weight: inherit !important; line-height: inherit !important; }

    @media only screen and (max-width: 600px) {
      .email-outer-pad { padding: 16px 10px 24px 10px !important; }
      .email-container { width: 100% !important; max-width: 100% !important; border-radius: 14px !important; }
      .email-pad { padding-left: 20px !important; padding-right: 20px !important; }
      .header-stack { display: block !important; width: 100% !important; text-align: left !important; }
      .header-pill-cell { padding-top: 14px !important; text-align: left !important; }
      .hero-title { font-size: 24px !important; line-height: 30px !important; }
      .cta-wrap { width: 100% !important; }
      .cta-btn { display: block !important; width: 100% !important; box-sizing: border-box !important; text-align: center !important; }
    }

    @media (prefers-color-scheme: dark) {
      body, .em-outer { background-color: #0E0D0C !important; color: #D6CFC7 !important; }
      .em-card { background-color: #161413 !important; border-color: #2B2724 !important; }
      .em-header { background-color: #0B0A09 !important; border-bottom: 1px solid #262320 !important; }
      .em-body { background-color: #161413 !important; }
      .em-surface { background-color: #1F1C1A !important; border-color: #302C28 !important; }
      .em-fallback { background-color: #1C1917 !important; border-color: #302C28 !important; }
      .em-footer { background-color: #12100F !important; border-top-color: #262320 !important; }
      .em-text { color: #D6CFC7 !important; }
      .em-strong { color: #F4EFEA !important; }
      .em-muted { color: #A8A29C !important; }
      .em-num { color: #FF8C4B !important; }
      .em-link { color: #FF8C4B !important; }
      .em-alert { background-color: #26180E !important; border-color: #5C3114 !important; }
      .em-alert-text { color: #FDBA74 !important; }
      .em-cta-dark { background-color: #FF5400 !important; color: #FFFFFF !important; }
    }

    /* Outlook Web & Mobile App Dark Mode Hooks */
    [data-ogsb] .em-outer { background-color: #0E0D0C !important; }
    [data-ogsb] .em-card { background-color: #161413 !important; border-color: #2B2724 !important; }
    [data-ogsb] .em-header { background-color: #0B0A09 !important; }
    [data-ogsb] .em-body { background-color: #161413 !important; }
    [data-ogsb] .em-surface { background-color: #1F1C1A !important; border-color: #302C28 !important; }
    [data-ogsb] .em-fallback { background-color: #1C1917 !important; border-color: #302C28 !important; }
    [data-ogsb] .em-footer { background-color: #12100F !important; border-top-color: #262320 !important; }
    [data-ogsc] .em-text { color: #D6CFC7 !important; }
    [data-ogsc] .em-strong { color: #F4EFEA !important; }
    [data-ogsc] .em-muted { color: #A8A29C !important; }
    [data-ogsc] .em-num, [data-ogsc] .em-link { color: #FF8C4B !important; }
    [data-ogsb] .em-alert { background-color: #26180E !important; border-color: #5C3114 !important; }
    [data-ogsc] .em-alert-text { color: #FDBA74 !important; }
    [data-ogsb] .em-cta-dark { background-color: #FF5400 !important; }
    [data-ogsc] .em-cta-dark { color: #FFFFFF !important; }
  </style>
</head>
<body class="em-outer" style="margin:0;padding:0;background-color:#F3F0EA;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif;color:#141210;-webkit-font-smoothing:antialiased;">
  <!-- Inbox Preheader -->
  <div style="display:none;font-size:1px;line-height:1px;max-height:0px;max-width:0px;opacity:0;overflow:hidden;mso-hide:all;">
    ${safePreheader}&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;
  </div>

  <table role="presentation" class="em-outer" cellpadding="0" cellspacing="0" border="0" width="100%" style="background-color:#F3F0EA;width:100%;margin:0;padding:0;">
    <tr>
      <td align="center" class="email-outer-pad" style="padding:36px 16px 40px 16px;">
        <!--[if mso]>
        <table role="presentation" align="center" border="0" cellspacing="0" cellpadding="0" width="580">
        <tr>
        <td>
        <![endif]-->
        <table role="presentation" class="email-container em-card" cellpadding="0" cellspacing="0" border="0" width="100%" style="width:100%;max-width:580px;background-color:#FFFFFF;border:1px solid #E4DFD7;border-radius:16px;overflow:hidden;border-collapse:separate;">
          <!-- Top Vermilion Accent Bar -->
          <tr>
            <td style="height:4px;background-color:#FF5400;background-image:linear-gradient(#FF5400,#FF5400);font-size:0;line-height:0;">&nbsp;</td>
          </tr>

          <!-- Dark Obsidian Brand Header -->
          <tr>
            <td class="email-pad em-header" style="background-color:#0B0A09;background-image:linear-gradient(#0B0A09,#0B0A09);padding:28px 36px 26px 36px;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
                <tr>
                  <td class="header-stack" align="left" valign="middle">
                    <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                      <tr>
                        <td valign="middle" style="padding-right:10px;">
                          <div style="width:26px;height:26px;border-radius:7px;background-color:#FF5400;background-image:linear-gradient(#FF5400,#FF5400);text-align:center;line-height:26px;font-family:Georgia,'Times New Roman',serif;font-size:16px;font-weight:700;color:#0B0A09;">C</div>
                        </td>
                        <td valign="middle">
                          <span style="font-family:Georgia,'Times New Roman',serif;font-size:20px;font-weight:700;letter-spacing:-0.02em;color:#F4EFEA;">Cryptid</span>
                        </td>
                      </tr>
                    </table>
                  </td>
                  <td class="header-stack header-pill-cell" align="right" valign="middle">
                    <span style="display:inline-block;padding:5px 11px;border-radius:999px;background-color:${houseTheme.pillBg};border:1px solid ${houseTheme.pillBorder};font-family:'SFMono-Regular',Consolas,'Liberation Mono',Menlo,monospace;font-size:10px;font-weight:600;letter-spacing:0.08em;text-transform:uppercase;color:${houseTheme.pillText};white-space:nowrap;">
                      &#9679;&nbsp;${escapeHtml(houseTheme.label)}
                    </span>
                  </td>
                </tr>
              </table>

              <p style="margin:24px 0 8px 0;font-family:'SFMono-Regular',Consolas,'Liberation Mono',Menlo,monospace;font-size:11px;font-weight:600;letter-spacing:0.12em;text-transform:uppercase;color:#FF8C4B;">
                ${safeEyebrow}
              </p>
              <h1 class="hero-title" style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:28px;line-height:34px;font-weight:700;letter-spacing:-0.02em;color:#F4EFEA;">
                ${safeHeadline}
              </h1>
            </td>
          </tr>

          <!-- Main Body Content -->
          <tr>
            <td class="email-pad em-body" style="padding:32px 36px 28px 36px;background-color:#FFFFFF;">
              ${bodyHtml}
            </td>
          </tr>

          <!-- Footer Band -->
          <tr>
            <td class="email-pad em-footer" style="background-color:#FAF8F4;border-top:1px solid #ECE7DF;padding:22px 36px 24px 36px;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
                <tr>
                  <td style="padding-bottom:10px;">
                    <span class="em-muted" style="font-family:'SFMono-Regular',Consolas,'Liberation Mono',Menlo,monospace;font-size:10px;letter-spacing:0.08em;text-transform:uppercase;color:#6E6861;">
                      <span style="color:#E06B60;">&#9679;</span>&nbsp;Red &nbsp;&middot;&nbsp;
                      <span style="color:#4F86C6;">&#9679;</span>&nbsp;Blue &nbsp;&middot;&nbsp;
                      <span style="color:#3D9970;">&#9679;</span>&nbsp;Green &nbsp;&middot;&nbsp;
                      <span style="color:#8B6CC9;">&#9679;</span>&nbsp;Purple
                    </span>
                  </td>
                </tr>
                <tr>
                  <td class="em-muted" style="font-size:12px;line-height:19px;color:#6E6861;">
                    Sent to <strong class="em-strong" style="color:#2B2724;font-weight:600;">${safeRecipient}</strong> by <a class="em-link" href="${safePortalUrl}" style="color:#C2410C;text-decoration:none;font-weight:600;">Cryptid</a> &mdash; Department of Cybersecurity, Sri Eshwar College of Engineering.
                  </td>
                </tr>
                <tr>
                  <td class="em-muted" style="padding-top:6px;font-size:11px;line-height:17px;color:#78716A;">
                    &copy; ${year} Cryptid &middot; Skill is earned. Effort is visible.
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
        <!--[if mso]>
        </td>
        </tr>
        </table>
        <![endif]-->
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function buildVerificationEmail({
  name,
  email,
  house,
  verificationUrl,
  portalUrl,
  expiresIn = "24 hours",
  isResend = false,
}: VerificationEmailParams): RenderedEmail {
  const firstName = getFirstName(name);
  const houseTheme = resolveHouseTheme(house);
  const resolvedPortalUrl = derivePortalUrl(verificationUrl, portalUrl);
  const safeFirstName = escapeHtml(firstName);
  const safeUrl = escapeHtml(verificationUrl);
  const safeExpiresIn = escapeHtml(expiresIn);

  const subject = isResend
    ? `Your fresh Cryptid verification link, ${firstName}`
    : `Welcome to Cryptid, ${firstName} — verify your email`;

  const preheader = isResend
    ? `Verify your college email to unlock your ${houseTheme.label} dossier on Cryptid.`
    : `You're in ${houseTheme.label}. Verify your email to activate your Cryptid cybersecurity dossier.`;

  const eyebrow = isResend
    ? "SECE CYBERSECURITY · VERIFICATION LINK"
    : "SECE CYBERSECURITY · WELCOME ABOARD";

  const headline = isResend
    ? `Ready when you are, ${firstName}.`
    : `Welcome to Cryptid, ${firstName}.`;

  const introParagraph = isResend
    ? `We generated a new verification link for your <strong class="em-strong" style="color:#141210;">${escapeHtml(houseTheme.label)}</strong> account. Confirm your college email below to activate your student dossier and jump back in.`
    : `Your account is ready in <strong class="em-strong" style="color:#141210;">${escapeHtml(houseTheme.label)}</strong> (${escapeHtml(houseTheme.tagline)}). Confirm your official SECE email below to activate your proof-of-work dossier and start earning points for your house.`;

  const bodyHtml = `
    <p class="em-text" style="margin:0 0 18px 0;font-size:15px;line-height:24px;color:#3A3530;">
      Hi <strong class="em-strong" style="color:#141210;">${safeFirstName}</strong>,
    </p>
    <p class="em-text" style="margin:0 0 26px 0;font-size:15px;line-height:24px;color:#3A3530;">
      ${introParagraph}
    </p>

    <!-- Primary CTA -->
    <table role="presentation" class="cta-wrap" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 28px 0;">
      <tr>
        <td align="left" style="border-radius:999px;background-color:#FF5400;background-image:linear-gradient(#FF5400,#FF5400);">
          <a href="${safeUrl}" target="_blank" rel="noopener noreferrer" class="cta-btn" style="display:inline-block;background-color:#FF5400;background-image:linear-gradient(#FF5400,#FF5400);color:#FFFFFF;font-size:14px;font-weight:600;line-height:1;text-decoration:none;padding:15px 28px;border-radius:999px;letter-spacing:0.01em;mso-padding-alt:14px 28px;">
            Verify email address &nbsp;&rarr;
          </a>
        </td>
      </tr>
    </table>

    <!-- What Unlocks Next -->
    <table role="presentation" class="em-surface" cellpadding="0" cellspacing="0" border="0" width="100%" style="background-color:#FAF8F4;border:1px solid #ECE7DF;border-radius:12px;margin:0 0 24px 0;">
      <tr>
        <td style="padding:18px 20px 8px 20px;">
          <p class="em-muted" style="margin:0;font-family:'SFMono-Regular',Consolas,'Liberation Mono',Menlo,monospace;font-size:10px;font-weight:700;letter-spacing:0.11em;text-transform:uppercase;color:#6E6861;">
            Once verified, your dossier unlocks
          </p>
        </td>
      </tr>
      <tr>
        <td style="padding:8px 20px 10px 20px;">
          <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
            <tr>
              <td width="28" valign="top" class="em-num" style="font-family:'SFMono-Regular',Consolas,'Liberation Mono',Menlo,monospace;font-size:11px;font-weight:700;color:#C2410C;padding-top:2px;">01</td>
              <td class="em-text" style="font-size:13px;line-height:20px;color:#3A3530;padding-bottom:10px;">
                <strong class="em-strong" style="color:#141210;">Live proof-of-work sync</strong> &mdash; Connect GitHub, Codeforces, and HackTheBox so your real effort counts automatically.
              </td>
            </tr>
            <tr>
              <td width="28" valign="top" class="em-num" style="font-family:'SFMono-Regular',Consolas,'Liberation Mono',Menlo,monospace;font-size:11px;font-weight:700;color:#C2410C;padding-top:2px;">02</td>
              <td class="em-text" style="font-size:13px;line-height:20px;color:#3A3530;padding-bottom:10px;">
                <strong class="em-strong" style="color:#141210;">House Cup competition</strong> &mdash; Log CTF wins, upload certificates, and push ${escapeHtml(houseTheme.shortName)} up the seasonal leaderboard.
              </td>
            </tr>
            <tr>
              <td width="28" valign="top" class="em-num" style="font-family:'SFMono-Regular',Consolas,'Liberation Mono',Menlo,monospace;font-size:11px;font-weight:700;color:#C2410C;padding-top:2px;">03</td>
              <td class="em-text" style="font-size:13px;line-height:20px;color:#3A3530;padding-bottom:6px;">
                <strong class="em-strong" style="color:#141210;">Department perks &amp; verification</strong> &mdash; Redeem points for priority workshop slots, badges, and On-Duty passes.
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>

    <!-- Security & Expiry Note -->
    <p class="em-muted" style="margin:0 0 14px 0;font-size:13px;line-height:20px;color:#6E6861;">
      This verification link expires in <strong class="em-strong" style="color:#2B2724;">${safeExpiresIn}</strong>. If you didn&rsquo;t create a Cryptid account, you can safely ignore this message.
    </p>

    <!-- Fallback URL Box -->
    <table role="presentation" class="em-fallback" cellpadding="0" cellspacing="0" border="0" width="100%" style="background-color:#F7F5F0;border:1px solid #E8E3DA;border-radius:10px;">
      <tr>
        <td style="padding:12px 14px;">
          <p class="em-muted" style="margin:0 0 4px 0;font-family:'SFMono-Regular',Consolas,'Liberation Mono',Menlo,monospace;font-size:10px;letter-spacing:0.08em;text-transform:uppercase;color:#6E6861;">
            Button not working? Paste this link into your browser
          </p>
          <p style="margin:0;font-family:'SFMono-Regular',Consolas,'Liberation Mono',Menlo,monospace;font-size:11px;line-height:17px;color:#3A3530;word-break:break-all;">
            <a class="em-link" href="${safeUrl}" target="_blank" rel="noopener noreferrer" style="color:#C2410C;text-decoration:underline;">${safeUrl}</a>
          </p>
        </td>
      </tr>
    </table>
  `;

  const html = renderEmailShell({
    preheader,
    eyebrow,
    headline,
    houseTheme,
    bodyHtml,
    portalUrl: resolvedPortalUrl,
    recipientEmail: email,
  });

  const text = [
    `${headline}`,
    "",
    `Hi ${firstName},`,
    "",
    isResend
      ? `Here is your new verification link for ${houseTheme.label} on Cryptid.`
      : `Welcome to Cryptid! You've been placed in ${houseTheme.label} (${houseTheme.tagline}).`,
    "",
    `Verify your email address (expires in ${expiresIn}):`,
    verificationUrl,
    "",
    "Once verified, you can link GitHub, Codeforces, and HackTheBox, log CTF wins, compete in the House Cup, and redeem points for department perks.",
    "",
    "If you didn't request this email, you can safely ignore it.",
    "— Cryptid · Department of Cybersecurity, Sri Eshwar College of Engineering",
  ].join("\n");

  return { subject, html, text };
}

export function buildPasswordResetEmail({
  name,
  email,
  house,
  resetUrl,
  portalUrl,
  expiresIn = "1 hour",
}: PasswordResetEmailParams): RenderedEmail {
  const firstName = getFirstName(name);
  const houseTheme = resolveHouseTheme(house);
  const resolvedPortalUrl = derivePortalUrl(resetUrl, portalUrl);
  const safeFirstName = escapeHtml(firstName);
  const safeUrl = escapeHtml(resetUrl);
  const safeExpiresIn = escapeHtml(expiresIn);

  const subject = "Reset your Cryptid password";
  const preheader = `Use this secure link within ${expiresIn} to set a new password for your Cryptid account.`;
  const eyebrow = "SECE CYBERSECURITY · ACCOUNT SECURITY";
  const headline = "Reset your password.";

  const bodyHtml = `
    <p class="em-text" style="margin:0 0 18px 0;font-size:15px;line-height:24px;color:#3A3530;">
      Hi <strong class="em-strong" style="color:#141210;">${safeFirstName}</strong>,
    </p>
    <p class="em-text" style="margin:0 0 26px 0;font-size:15px;line-height:24px;color:#3A3530;">
      We received a request to reset the password for your Cryptid dossier. Click the button below to choose a new password.
    </p>

    <table role="presentation" class="cta-wrap" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 26px 0;">
      <tr>
        <td align="left" class="em-cta-dark" style="border-radius:999px;background-color:#0B0A09;">
          <a href="${safeUrl}" target="_blank" rel="noopener noreferrer" class="cta-btn em-cta-dark" style="display:inline-block;background-color:#0B0A09;color:#F4EFEA;font-size:14px;font-weight:600;line-height:1;text-decoration:none;padding:15px 28px;border-radius:999px;letter-spacing:0.01em;mso-padding-alt:14px 28px;">
            Reset password &nbsp;&rarr;
          </a>
        </td>
      </tr>
    </table>

    <table role="presentation" class="em-alert" cellpadding="0" cellspacing="0" border="0" width="100%" style="background-color:#FFF7ED;border:1px solid #FED7AA;border-radius:10px;margin:0 0 22px 0;">
      <tr>
        <td class="em-alert-text" style="padding:14px 16px;font-size:13px;line-height:20px;color:#7C2D12;">
          <strong class="em-alert-text" style="color:#7C2D12;">Expires in ${safeExpiresIn}.</strong> If you didn&rsquo;t ask to reset your password, no action is needed&mdash;your current password remains unchanged.
        </td>
      </tr>
    </table>

    <table role="presentation" class="em-fallback" cellpadding="0" cellspacing="0" border="0" width="100%" style="background-color:#F7F5F0;border:1px solid #E8E3DA;border-radius:10px;">
      <tr>
        <td style="padding:12px 14px;">
          <p class="em-muted" style="margin:0 0 4px 0;font-family:'SFMono-Regular',Consolas,'Liberation Mono',Menlo,monospace;font-size:10px;letter-spacing:0.08em;text-transform:uppercase;color:#6E6861;">
            Button not working? Paste this link into your browser
          </p>
          <p style="margin:0;font-family:'SFMono-Regular',Consolas,'Liberation Mono',Menlo,monospace;font-size:11px;line-height:17px;color:#3A3530;word-break:break-all;">
            <a class="em-link" href="${safeUrl}" target="_blank" rel="noopener noreferrer" style="color:#C2410C;text-decoration:underline;">${safeUrl}</a>
          </p>
        </td>
      </tr>
    </table>
  `;

  const html = renderEmailShell({
    preheader,
    eyebrow,
    headline,
    houseTheme,
    bodyHtml,
    portalUrl: resolvedPortalUrl,
    recipientEmail: email,
  });

  const text = [
    `Hi ${firstName},`,
    "",
    "We received a request to reset the password for your Cryptid account.",
    "",
    `Reset your password (expires in ${expiresIn}):`,
    resetUrl,
    "",
    "If you didn't request this reset, you can safely ignore this email—your password will remain unchanged.",
    "— Cryptid · Department of Cybersecurity, Sri Eshwar College of Engineering",
  ].join("\n");

  return { subject, html, text };
}
