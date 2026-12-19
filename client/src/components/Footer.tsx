import type React from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import { CryptidLogo } from "@/components/CryptidLogo";
import { Two26ActionPill } from "@/components/opensourceui";
import { FooterMiniGame } from "./footer/FooterMiniGame";

const PLATFORM_LINKS = [
  { label: "Houses & Tracks", to: "/houses" },
  { label: "Leaderboard", to: "/leaderboard" },
  { label: "Hall of Fame", to: "/hall-of-fame" },
  { label: "Opportunities", to: "/opportunities" },
  { label: "Department Perks", to: "/redeem" },
] as const;

const TRUST_LINKS = [
  { label: "Student Profile", to: "/profile" },
  { label: "Verify Credentials", to: "/verify" },
  { label: "Anonymous Speak Up", to: "/complaints" },
  { label: "Faculty Tools", to: "/admin" },
] as const;

const EXTERNAL_LINKS = [
  {
    label: "CSE Cyber LinkedIn",
    href: "https://www.linkedin.com/company/department-of-cse-cybersecurity/",
  },
  {
    label: "Instagram @sece_cys",
    href: "https://www.instagram.com/sece_cys/",
  },
  {
    label: "GitHub Repository",
    href: "https://github.com/Sreejesh06/OffClass",
  },
  {
    label: "Sri Eshwar Portal",
    href: "https://sece.ac.in",
  },
] as const;

export const Footer: React.FC = () => {
  return (
    <footer
      id="site-footer"
      className="flex min-h-[100svh] w-full flex-col bg-background pt-0 text-foreground"
    >
      <div className="relative flex w-full flex-1 flex-col justify-between overflow-hidden rounded-t-[2rem] bg-[#FF5400] text-[#0A0A0A] md:rounded-t-[2.75rem]">
        {/* Tonal Sweeping Loop SVG Texture */}
        <svg
          aria-hidden="true"
          viewBox="0 0 1440 680"
          fill="none"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 h-full w-full"
        >
          <path
            d="M-120 520C190 390 360 110 720 210C1080 310 1180 70 1560 150"
            stroke="#0A0A0A"
            strokeOpacity="0.09"
            strokeWidth="2"
          />
          <path
            d="M-80 140C260 280 540 460 890 340C1190 235 1310 420 1540 520"
            stroke="#0A0A0A"
            strokeOpacity="0.07"
            strokeWidth="1.5"
          />
          <circle
            cx="1180"
            cy="140"
            r="220"
            stroke="#0A0A0A"
            strokeOpacity="0.07"
            strokeWidth="1.5"
          />
        </svg>

        <div className="relative z-10 mx-auto flex w-full max-w-7xl flex-1 flex-col justify-between px-6 pt-20 pb-3 md:px-10 md:pt-24">
          {/* Top Editorial CTA (positioned cleanly below fixed navbar) */}
          <div className="flex flex-col items-start justify-between gap-5 border-b border-[#0A0A0A]/15 pb-5 lg:flex-row lg:items-end">
            <div className="max-w-2xl">
              <span className="inline-flex -rotate-1 items-center gap-2 rounded-full bg-[#0A0A0A] px-3.5 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#F4EFEA]">
                SECE Department of Cybersecurity
              </span>

              <h2 className="mt-2.5 font-display-condensed text-3xl font-bold text-[#0A0A0A] sm:text-4xl md:text-5xl">
                Okay, back to the terminal.
              </h2>

              <p className="mt-2 max-w-xl text-sm font-medium leading-relaxed text-[#0A0A0A]/85 md:text-base">
                Track GitHub commits, CTF wins, and approved certificates across all four houses. Built by students, without spreadsheets.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Two26ActionPill
                to="/profile"
                variant="ink"
                size="md"
                className="dark:bg-[#0A0A0A] dark:text-white"
              >
                Open your profile
              </Two26ActionPill>

              <Link
                to="/verify"
                className="inline-flex items-center gap-1.5 rounded-full border border-[#0A0A0A]/25 bg-[#0A0A0A]/[0.06] px-5 py-2.5 text-sm font-semibold text-[#0A0A0A] transition-[transform,background-color,border-color] duration-150 ease-[var(--ease-out)] hover-fine:hover:-translate-y-[1px] hover-fine:hover:bg-[#0A0A0A]/[0.12] active:translate-y-[0.5px] active:scale-[0.975] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A0A0A]"
              >
                <span>Verify credential</span>
                <ArrowUpRight className="size-4 stroke-[2.25]" aria-hidden="true" />
              </Link>
            </div>
          </div>

          {/* Middle Balanced 12-Col Grid: Brand + Links (Left) and Interactive Arcade (Right) */}
          <div className="grid grid-cols-1 items-center gap-7 py-5 lg:grid-cols-12 lg:gap-10">
            <div className="flex flex-col justify-between gap-4 lg:col-span-6">
              <div className="space-y-2.5">
                <Link
                  to="/"
                  aria-label="Cryptid Home"
                  className="group inline-flex w-fit items-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A0A0A]"
                >
                  <CryptidLogo variant="full" size="md" tone="on-vermilion" />
                </Link>

                <div>
                  <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#0A0A0A]/85">
                    Department Ethos
                  </p>
                  <p className="mt-1 max-w-md text-sm italic font-medium leading-snug text-[#0A0A0A] md:text-base">
                    “You can&apos;t defend what you don&apos;t understand. We build, break, and verify from the ground up.”
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 pt-0.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#0A0A0A]">
                  <span className="rounded-full border border-[#0A0A0A]/20 bg-[#0A0A0A]/[0.06] px-2.5 py-0.5">
                    Red · Offensive
                  </span>
                  <span className="rounded-full border border-[#0A0A0A]/20 bg-[#0A0A0A]/[0.06] px-2.5 py-0.5">
                    Blue · Defensive
                  </span>
                  <span className="rounded-full border border-[#0A0A0A]/20 bg-[#0A0A0A]/[0.06] px-2.5 py-0.5">
                    Green · Innovation
                  </span>
                  <span className="rounded-full border border-[#0A0A0A]/20 bg-[#0A0A0A]/[0.06] px-2.5 py-0.5">
                    Purple · Strategic
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-5 border-t border-[#0A0A0A]/15 pt-4 sm:grid-cols-3">
                <div>
                  <h3 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#0A0A0A]/85">
                    Platform
                  </h3>
                  <ul className="mt-2 space-y-1.5 text-sm font-semibold">
                    {PLATFORM_LINKS.map((link) => (
                      <li key={link.to}>
                        <Link
                          to={link.to}
                          className="inline-flex items-center gap-1 text-[#0A0A0A] underline-offset-4 transition-opacity duration-150 ease-[var(--ease-out)] hover-fine:hover:underline hover-fine:hover:opacity-80"
                        >
                          {link.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h3 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#0A0A0A]/85">
                    Trust &amp; Safety
                  </h3>
                  <ul className="mt-2 space-y-1.5 text-sm font-semibold">
                    {TRUST_LINKS.map((link) => (
                      <li key={link.to}>
                        <Link
                          to={link.to}
                          className="inline-flex items-center gap-1 text-[#0A0A0A] underline-offset-4 transition-opacity duration-150 ease-[var(--ease-out)] hover-fine:hover:underline hover-fine:hover:opacity-80"
                        >
                          {link.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="col-span-2 sm:col-span-1">
                  <h3 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#0A0A0A]/85">
                    SECE Cyber
                  </h3>
                  <ul className="mt-2 space-y-1.5 text-sm font-semibold">
                    {EXTERNAL_LINKS.map((ext) => (
                      <li key={ext.href}>
                        <a
                          href={ext.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="group inline-flex items-center gap-1 text-[#0A0A0A] underline-offset-4 transition-opacity duration-150 ease-[var(--ease-out)] hover-fine:hover:underline hover-fine:hover:opacity-80"
                        >
                          <span>{ext.label}</span>
                          <ArrowUpRight
                            className="size-3.5 shrink-0 transition-transform duration-150 ease-[var(--ease-out)] hover-fine:group-hover:translate-x-0.5 hover-fine:group-hover:-translate-y-0.5"
                            aria-hidden="true"
                          />
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>

            {/* Interactive Footer Mini-Game */}
            <div className="flex flex-col justify-center lg:col-span-6">
              <div className="mb-2 flex items-center justify-between gap-2">
                <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#0A0A0A]/85">
                  Quick break between labs
                </p>
                <span className="font-mono text-[11px] font-semibold text-[#0A0A0A]/80">
                  4-House Arcade
                </span>
              </div>
              <FooterMiniGame />
            </div>
          </div>

          {/* Legal Bar */}
          <div className="flex flex-col items-start justify-between gap-2 border-t border-[#0A0A0A]/15 pt-3 font-mono text-xs font-medium text-[#0A0A0A]/85 sm:flex-row sm:items-center">
            <div>
              © {new Date().getFullYear()} Cryptid · Sri Eshwar College of Engineering (CSE Cybersecurity)
            </div>
            <div className="flex flex-wrap items-center gap-5">
              <Link
                to="/complaints"
                className="underline-offset-4 hover-fine:hover:underline"
              >
                Anonymous Speak Up
              </Link>
              <Link
                to="/verify"
                className="underline-offset-4 hover-fine:hover:underline"
              >
                Verify Certificates
              </Link>
            </div>
          </div>
        </div>

        {/* Monumental #EBEAE6 Crimson Pro Inscriptional Wordmark */}
        <div
          className="relative z-10 mx-auto mt-auto w-full max-w-7xl select-none px-6 pb-2 pointer-events-none md:px-10"
          aria-hidden="true"
        >
          <svg
            viewBox="0 0 1200 185"
            className="block h-auto max-h-[128px] w-full overflow-visible"
            preserveAspectRatio="xMidYMid meet"
          >
            <text
              x="600"
              y="164"
              textAnchor="middle"
              fill="#EBEAE6"
              style={{
                fontFamily: "'Crimson Pro', Georgia, serif",
                fontWeight: 700,
                fontSize: "212px",
                letterSpacing: "0.045em",
              }}
            >
              CRYPTID
            </text>
          </svg>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
