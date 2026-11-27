import type React from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import { CryptidLogo } from "@/components/CryptidLogo";
import { Two26ActionPill } from "@/components/opensourceui";

const PLATFORM_LINKS = [
  { label: "Houses & Tracks", to: "/houses" },
  { label: "Leaderboard", to: "/leaderboard" },
  { label: "Spotlight", to: "/hall-of-fame" },
  { label: "Opportunities HQ", to: "/opportunities" },
  { label: "Perks Catalogue", to: "/redeem" },
] as const;

const TRUST_LINKS = [
  { label: "Student Dossier", to: "/profile" },
  { label: "Credential Notary", to: "/verify" },
  { label: "Anonymous Speak Up", to: "/complaints" },
  { label: "Faculty Operations", to: "/admin" },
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
    href: "https://github.com/Sreejesh06/Cryptid",
  },
  {
    label: "Sri Eshwar Portal",
    href: "https://sece.ac.in",
  },
] as const;

export const Footer: React.FC = () => {
  return (
    <footer id="site-footer" className="w-full bg-background pt-6 text-foreground">
      <div className="relative w-full overflow-hidden rounded-t-[2rem] md:rounded-t-[2.75rem] bg-[#FF5400] text-[#0A0A0A]">
        {/* Tonal Two26 Studio Sweeping Loop SVG Texture */}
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

        <div className="relative z-10 mx-auto max-w-7xl px-6 pt-14 pb-8 md:px-10 md:pt-20">
          {/* Top Studio Editorial CTA */}
          <div className="flex flex-col items-start justify-between gap-8 border-b border-[#0A0A0A]/15 pb-12 lg:flex-row lg:items-end">
            <div className="max-w-2xl">
              <span className="inline-flex -rotate-1 items-center gap-2 rounded-full bg-[#0A0A0A] px-3.5 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#F4EFEA]">
                SECE Department of Cybersecurity
              </span>

              <h2 className="mt-5 font-display-condensed text-5xl sm:text-6xl md:text-7xl font-bold text-[#0A0A0A]">
                Okay, back to the terminal.
              </h2>

              <p className="mt-4 max-w-xl text-base md:text-lg font-medium leading-relaxed text-[#0A0A0A]/85">
                Real commits, CTF solves, and faculty-verified credentials across four specialization houses. Built by students, zero spreadsheets.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Two26ActionPill
                to="/profile"
                variant="ink"
                size="md"
                className="dark:bg-[#0A0A0A] dark:text-white"
              >
                Open your dossier
              </Two26ActionPill>

              <Link
                to="/verify"
                className="inline-flex items-center gap-1.5 rounded-full border border-[#0A0A0A]/25 bg-[#0A0A0A]/[0.06] px-5 py-2.5 text-sm md:text-base font-semibold text-[#0A0A0A] transition-[transform,background-color,border-color] duration-150 ease-[var(--ease-out)] hover-fine:hover:-translate-y-[1px] hover-fine:hover:bg-[#0A0A0A]/[0.12] active:translate-y-[0.5px] active:scale-[0.975] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A0A0A]"
              >
                <span>Verify credential</span>
                <ArrowUpRight className="size-4 stroke-[2.25]" aria-hidden="true" />
              </Link>
            </div>
          </div>

          {/* Middle 12-Col Brand Seal, Navigation & Department Ethos */}
          <div className="grid grid-cols-1 gap-10 py-12 lg:grid-cols-12">
            <div className="lg:col-span-5 flex flex-col justify-between gap-6">
              <div className="space-y-4">
                <Link
                  to="/"
                  aria-label="Cryptid Home"
                  className="group inline-flex w-fit items-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A0A0A] rounded-lg"
                >
                  <CryptidLogo variant="full" size="lg" tone="on-vermilion" />
                </Link>

                <div>
                  <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#0A0A0A]/75">
                    Department Ethos
                  </p>
                  <p className="mt-2 max-w-md text-lg italic font-medium leading-snug text-[#0A0A0A]">
                    “You can&apos;t defend what you don&apos;t understand — we build, break, and verify from the ground up.”
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#0A0A0A]">
                <span className="rounded-full border border-[#0A0A0A]/20 bg-[#0A0A0A]/[0.06] px-2.5 py-1">
                  Red • Offensive
                </span>
                <span className="rounded-full border border-[#0A0A0A]/20 bg-[#0A0A0A]/[0.06] px-2.5 py-1">
                  Blue • Defensive
                </span>
                <span className="rounded-full border border-[#0A0A0A]/20 bg-[#0A0A0A]/[0.06] px-2.5 py-1">
                  Green • Innovation
                </span>
                <span className="rounded-full border border-[#0A0A0A]/20 bg-[#0A0A0A]/[0.06] px-2.5 py-1">
                  Purple • Strategic
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 lg:col-span-7">
              <div>
                <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-[#0A0A0A]/75">
                  Platform
                </h3>
                <ul className="mt-4 space-y-2.5 text-base font-semibold">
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
                <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-[#0A0A0A]/75">
                  Trust &amp; Safety
                </h3>
                <ul className="mt-4 space-y-2.5 text-base font-semibold">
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
                <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-[#0A0A0A]/75">
                  SECE Cyber
                </h3>
                <ul className="mt-4 space-y-2.5 text-base font-semibold">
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

          {/* Legal Bar */}
          <div className="flex flex-col items-start justify-between gap-3 border-t border-[#0A0A0A]/15 pt-6 font-mono text-xs font-medium text-[#0A0A0A]/85 sm:flex-row sm:items-center">
            <div>
              © {new Date().getFullYear()} Cryptid • Sri Eshwar College of Engineering (CSE — Cybersecurity)
            </div>
            <div className="flex flex-wrap items-center gap-5">
              <Link
                to="/complaints"
                className="underline-offset-4 hover-fine:hover:underline"
              >
                Zero-Trace Grievance Policy
              </Link>
              <Link
                to="/verify"
                className="underline-offset-4 hover-fine:hover:underline"
              >
                Polygon Amoy Notary
              </Link>
            </div>
          </div>
        </div>

        {/* Monumental Full-Width #EBEAE6 Crimson Pro Inscriptional Wordmark */}
        <div
          className="relative z-10 w-full px-3 sm:px-6 pb-2 select-none pointer-events-none"
          aria-hidden="true"
        >
          <svg
            viewBox="0 0 1200 212"
            className="block w-full h-auto overflow-visible"
            preserveAspectRatio="xMidYMid meet"
          >
            <text
              x="600"
              y="176"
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
