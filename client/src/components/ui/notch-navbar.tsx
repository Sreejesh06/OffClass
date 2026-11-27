import { useState, useEffect, type HTMLAttributes } from "react";
import { Link, useLocation } from "react-router-dom";
import { ArrowUpRight, LogOut, Menu, Moon, Sun, X } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/AuthContext";
import { useTheme } from "@/components/ThemeProvider";
import { NotificationBell } from "@/components/NotificationBell";

interface NavItem {
  label: string;
  href: string;
}

function isRouteActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

function StudioNavPill({
  href,
  label,
  isActive,
}: {
  href: string;
  label: string;
  isActive: boolean;
}) {
  return (
    <Link
      to={href}
      aria-current={isActive ? "page" : undefined}
      className={cn(
        "group relative inline-flex items-center gap-1.5 rounded-full border bg-card/95 backdrop-blur-md px-2.5 xl:px-4 py-1.5 xl:py-2 text-xs xl:text-sm font-medium whitespace-nowrap transition-[transform,scale,background-color,color,border-color,box-shadow] duration-150 ease-[var(--ease-out)] active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35 focus-visible:border-primary",
        isActive
          ? "border-[#FF5400]/45 text-foreground shadow-2xs"
          : "border-border text-foreground/80 hover-fine:hover:border-foreground/20 hover-fine:hover:text-foreground"
      )}
    >
      {isActive && (
        <span
          className="size-1.5 shrink-0 rounded-full bg-[#FF5400]"
          aria-hidden="true"
        />
      )}
      <span className="relative pb-0.5">
        {label}
        {/* Two26 signature playful squiggle underline */}
        <svg
          aria-hidden="true"
          viewBox="0 0 64 6"
          fill="none"
          preserveAspectRatio="none"
          className="pointer-events-none absolute -bottom-0.5 left-0 h-[4px] w-full text-[#FF5400]"
        >
          <path
            d="M1 3.5C9 1 17 5.5 25 3C33 0.5 41 5.5 49 3C55 1.2 59.5 4.2 63 2.8"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            pathLength={1}
            className={cn(
              "transition-[stroke-dashoffset,opacity] duration-200 ease-[var(--ease-out)]",
              isActive
                ? "opacity-100 [stroke-dasharray:1] [stroke-dashoffset:0]"
                : "opacity-0 [stroke-dasharray:1] [stroke-dashoffset:1] hover-fine:group-hover:opacity-100 hover-fine:group-hover:[stroke-dashoffset:0]"
            )}
          />
        </svg>
      </span>
    </Link>
  );
}

export function NotchNavbar({ className, ...props }: HTMLAttributes<HTMLElement>) {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const { user, logout } = useAuth();
  const location = useLocation();
  const { house, isDarkMode, toggleDarkMode } = useTheme();
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    setIsMobileMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!isMobileMenuOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setIsMobileMenuOpen(false);
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [isMobileMenuOpen]);

  const leftItems: NavItem[] = [
    { label: "Home", href: "/" },
    { label: "Houses", href: "/houses" },
    { label: "Leaderboard", href: "/leaderboard" },
    { label: "Spotlight", href: "/hall-of-fame" },
    { label: "Verify", href: "/verify" },
  ];

  const rightAuthItems: NavItem[] = user
    ? [
        { label: "HQ", href: "/opportunities" },
        { label: "Redeem", href: "/redeem" },
        { label: "Speak Up", href: "/complaints" },
        ...(user.role === "ADMIN" || user.role === "TEACHER"
          ? [{ label: "Admin", href: "/admin" }]
          : []),
      ]
    : [];

  const mobileItems: NavItem[] = user
    ? [
        { label: "Home", href: "/" },
        { label: "Dossier", href: "/profile" },
        { label: "Houses", href: "/houses" },
        { label: "Leaderboard", href: "/leaderboard" },
        { label: "HQ", href: "/opportunities" },
        { label: "Spotlight", href: "/hall-of-fame" },
        { label: "Redeem", href: "/redeem" },
        { label: "Speak Up", href: "/complaints" },
        { label: "Verify", href: "/verify" },
        ...(user.role === "ADMIN" || user.role === "TEACHER"
          ? [{ label: "Admin", href: "/admin" }]
          : []),
      ]
    : [
        { label: "Home", href: "/" },
        { label: "Houses", href: "/houses" },
        { label: "Leaderboard", href: "/leaderboard" },
        { label: "Spotlight", href: "/hall-of-fame" },
        { label: "Verify", href: "/verify" },
        { label: "Speak Up", href: "/complaints" },
      ];

  const hasHouse = house !== "none";

  return (
    <>
      <header
        className={cn(
          "fixed top-0 inset-x-0 z-50 px-3 sm:px-5 xl:px-8 pt-3 pb-2 pointer-events-none",
          className
        )}
        {...props}
      >
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-2">
          {/* Mobile (<lg) Left Square Toggle Button (two26.studio signature) */}
          <div className="flex lg:hidden items-center pointer-events-auto">
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen((prev) => !prev)}
              aria-label={isMobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
              aria-expanded={isMobileMenuOpen}
              aria-controls="cryptid-mobile-drawer"
              className="inline-flex size-10 items-center justify-center rounded-lg border-2 border-[#FF5400] bg-[var(--canvas-blush)] text-foreground shadow-2xs transition-[transform,scale,background-color] duration-150 ease-[var(--ease-out)] active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
            >
              {isMobileMenuOpen ? <X className="size-5" /> : <Menu className="size-5" />}
            </button>
          </div>

          {/* Desktop (lg+) Left Floating Pill Nav */}
          <nav
            aria-label="Primary navigation"
            className="hidden lg:flex items-center gap-1 xl:gap-1.5 pointer-events-auto"
          >
            {leftItems.map((item) => (
              <StudioNavPill
                key={item.href}
                href={item.href}
                label={item.label}
                isActive={isRouteActive(location.pathname, item.href)}
              />
            ))}
          </nav>

          {/* Center Brand Lockup: Geometric CRYPTID Wordmark + House Dot */}
          <div className="flex items-center justify-center shrink-0 pointer-events-auto">
            <Link
              to="/"
              aria-label="Cryptid Home"
              className="group inline-flex items-center gap-2 rounded-full border border-border bg-card/95 backdrop-blur-md px-3.5 py-1.5 shadow-2xs transition-[transform,scale,border-color,box-shadow] duration-150 ease-[var(--ease-out)] hover-fine:hover:border-[#FF5400]/45 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
            >
              <span className="font-display-condensed text-2xl xl:text-[1.65rem] font-extrabold tracking-[-0.03em] text-[#FF5400] leading-none">
                CRYPTID
              </span>
              <span
                className="size-2 rounded-full transition-transform duration-150 ease-[var(--ease-out)] hover-fine:group-hover:scale-125"
                style={{
                  backgroundColor: hasHouse ? "var(--accent-house)" : "#FF5400",
                }}
                title={hasHouse ? `Active house: ${house.toUpperCase()}` : "SECE Cybersecurity"}
                aria-hidden="true"
              />
            </Link>
          </div>

          {/* Desktop (lg+) Right Nav + Controls + Signature Two26 CTA Pill */}
          <div className="hidden lg:flex items-center gap-1 xl:gap-1.5 pointer-events-auto">
            {rightAuthItems.length > 0 && (
              <nav aria-label="Member navigation" className="flex items-center gap-1 xl:gap-1.5">
                {rightAuthItems.map((item) => (
                  <StudioNavPill
                    key={item.href}
                    href={item.href}
                    label={item.label}
                    isActive={isRouteActive(location.pathname, item.href)}
                  />
                ))}
              </nav>
            )}

            <button
              type="button"
              onClick={toggleDarkMode}
              aria-label={isDarkMode ? "Switch to light studio theme" : "Switch to dark obsidian theme"}
              className="inline-flex size-8 xl:size-9 items-center justify-center rounded-full border border-border bg-card/95 backdrop-blur-md text-foreground transition-[transform,scale,background-color,color,border-color] duration-150 ease-[var(--ease-out)] hover-fine:hover:bg-secondary hover-fine:hover:border-foreground/20 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35 focus-visible:border-primary"
            >
              {isDarkMode ? <Sun className="size-4" /> : <Moon className="size-4" />}
            </button>

            <NotificationBell />

            {!user ? (
              <Link
                to="/login"
                className="group inline-flex items-center gap-2.5 rounded-full bg-[#0A0A0A] text-white dark:bg-[#F4EFEA] dark:text-[#100F0E] pl-4 pr-1.5 py-1.5 text-xs xl:text-sm font-semibold whitespace-nowrap shadow-2xs transition-[transform,scale,opacity,box-shadow] duration-150 ease-[var(--ease-out)] hover-fine:hover:opacity-92 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/45"
              >
                <span>Sign in</span>
                <span className="inline-flex size-7 items-center justify-center rounded-full bg-[#FF5400] text-white transition-transform duration-150 ease-[var(--ease-out)] hover-fine:group-hover:translate-x-0.5 hover-fine:group-hover:-translate-y-0.5">
                  <ArrowUpRight className="size-4 stroke-[2.25]" aria-hidden="true" />
                </span>
              </Link>
            ) : (
              <div className="flex items-center gap-1 xl:gap-1.5">
                <Link
                  to="/profile"
                  aria-current={isRouteActive(location.pathname, "/profile") ? "page" : undefined}
                  className="group inline-flex items-center gap-2 rounded-full bg-[#0A0A0A] text-white dark:bg-[#F4EFEA] dark:text-[#100F0E] pl-3.5 pr-1.5 py-1.5 text-xs xl:text-sm font-semibold whitespace-nowrap shadow-2xs transition-[transform,scale,opacity,box-shadow] duration-150 ease-[var(--ease-out)] hover-fine:hover:opacity-92 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/45"
                >
                  <span
                    className="size-2 rounded-full shrink-0"
                    style={{ backgroundColor: "var(--accent-house)" }}
                    aria-hidden="true"
                  />
                  <span>Dossier</span>
                  <span className="inline-flex size-7 items-center justify-center rounded-full bg-[#FF5400] text-white transition-transform duration-150 ease-[var(--ease-out)] hover-fine:group-hover:translate-x-0.5 hover-fine:group-hover:-translate-y-0.5">
                    <ArrowUpRight className="size-4 stroke-[2.25]" aria-hidden="true" />
                  </span>
                </Link>

                <button
                  type="button"
                  onClick={() => logout()}
                  aria-label="Sign out"
                  title="Sign out"
                  className="inline-flex size-8 xl:size-9 items-center justify-center rounded-full border border-border bg-card/95 backdrop-blur-md text-muted-foreground transition-[transform,scale,background-color,color,border-color] duration-150 ease-[var(--ease-out)] hover-fine:hover:bg-secondary hover-fine:hover:text-foreground hover-fine:hover:border-foreground/20 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35"
                >
                  <LogOut className="size-3.5 xl:size-4" />
                </button>
              </div>
            )}
          </div>

          {/* Mobile (<lg) Right Quick Controls */}
          <div className="flex lg:hidden items-center gap-1.5 pointer-events-auto">
            <button
              type="button"
              onClick={toggleDarkMode}
              aria-label={isDarkMode ? "Switch to light studio theme" : "Switch to dark obsidian theme"}
              className="inline-flex size-9 items-center justify-center rounded-full border border-border bg-card/95 backdrop-blur-md text-foreground transition-[transform,scale,background-color,color,border-color] duration-150 ease-[var(--ease-out)] active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35"
            >
              {isDarkMode ? <Sun className="size-4" /> : <Moon className="size-4" />}
            </button>

            <NotificationBell />

            {!user ? (
              <Link
                to="/login"
                className="group inline-flex items-center gap-2 rounded-full bg-[#0A0A0A] text-white dark:bg-[#F4EFEA] dark:text-[#100F0E] pl-3.5 pr-1 py-1 text-xs font-semibold whitespace-nowrap transition-[transform,scale,opacity] duration-150 ease-[var(--ease-out)] active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/45"
              >
                <span>Sign in</span>
                <span className="inline-flex size-6 items-center justify-center rounded-full bg-[#FF5400] text-white">
                  <ArrowUpRight className="size-3.5 stroke-[2.25]" aria-hidden="true" />
                </span>
              </Link>
            ) : (
              <Link
                to="/profile"
                className="group inline-flex items-center gap-2 rounded-full bg-[#0A0A0A] text-white dark:bg-[#F4EFEA] dark:text-[#100F0E] pl-3 pr-1 py-1 text-xs font-semibold whitespace-nowrap transition-[transform,scale,opacity] duration-150 ease-[var(--ease-out)] active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/45"
              >
                <span>Dossier</span>
                <span className="inline-flex size-6 items-center justify-center rounded-full bg-[#FF5400] text-white">
                  <ArrowUpRight className="size-3.5 stroke-[2.25]" aria-hidden="true" />
                </span>
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Mobile (<lg) Drawer Sheet — 260ms var(--ease-drawer) */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: prefersReducedMotion ? 0.01 : 0.2, ease: [0.23, 1, 0.32, 1] }}
              onClick={() => setIsMobileMenuOpen(false)}
              className="fixed inset-0 z-40 bg-black/35 backdrop-blur-[2px] lg:hidden"
              aria-hidden="true"
            />
            <motion.div
              id="cryptid-mobile-drawer"
              role="dialog"
              aria-label="Mobile navigation"
              initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -16 }}
              animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -16 }}
              transition={{ duration: prefersReducedMotion ? 0.01 : 0.26, ease: [0.32, 0.72, 0, 1] }}
              className="fixed inset-x-3 top-16 z-50 max-h-[calc(100vh-5rem)] overflow-y-auto rounded-3xl border border-border bg-background p-4 shadow-xl lg:hidden"
            >
              <nav aria-label="Mobile navigation links" className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {mobileItems.map((item) => {
                  const active = isRouteActive(location.pathname, item.href);
                  return (
                    <Link
                      key={item.href}
                      to={item.href}
                      aria-current={active ? "page" : undefined}
                      onClick={() => setIsMobileMenuOpen(false)}
                      className={cn(
                        "flex items-center justify-between rounded-full border px-4 py-2.5 text-sm font-semibold transition-[transform,scale,background-color,border-color,color] duration-150 ease-[var(--ease-out)] active:scale-[0.98]",
                        active
                          ? "border-[#FF5400] bg-[var(--canvas-blush)] text-foreground"
                          : "border-border bg-card text-foreground/85"
                      )}
                    >
                      <span className="flex items-center gap-2">
                        {active && (
                          <span className="size-2 rounded-full bg-[#FF5400]" aria-hidden="true" />
                        )}
                        {item.label}
                      </span>
                      <ArrowUpRight className="size-4 text-muted-foreground" aria-hidden="true" />
                    </Link>
                  );
                })}
              </nav>

              <div className="mt-4 flex items-center justify-between gap-3 border-t border-border pt-4">
                {user ? (
                  <>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-foreground">{user.name}</p>
                      <p className="font-mono text-xs text-muted-foreground tabular-nums">
                        {user.points ?? 0} pts • {String(user.house || "none").toUpperCase()}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setIsMobileMenuOpen(false);
                        logout();
                      }}
                      className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-border bg-card px-4 py-2 text-xs font-semibold text-foreground transition-[transform,scale,background-color] duration-150 ease-[var(--ease-out)] active:scale-[0.97]"
                    >
                      <LogOut className="size-3.5" />
                      Sign out
                    </button>
                  </>
                ) : (
                  <div className="flex w-full flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <span className="font-mono text-[11px] text-muted-foreground">
                      SECE Cybersecurity
                    </span>
                    <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
                      <Link
                        to="/signup"
                        onClick={() => setIsMobileMenuOpen(false)}
                        className="inline-flex items-center justify-center whitespace-nowrap rounded-full border border-border bg-card px-4 py-2 text-xs font-semibold text-foreground transition-[transform,scale,background-color] duration-150 ease-[var(--ease-out)] active:scale-[0.97]"
                      >
                        Create account
                      </Link>
                      <Link
                        to="/login"
                        onClick={() => setIsMobileMenuOpen(false)}
                        className="inline-flex items-center justify-between sm:justify-center gap-2 whitespace-nowrap rounded-full bg-[#0A0A0A] text-white dark:bg-[#F4EFEA] dark:text-[#100F0E] pl-4 pr-1.5 py-1.5 text-xs font-semibold transition-[transform,scale,opacity] duration-150 ease-[var(--ease-out)] active:scale-[0.97]"
                      >
                        <span className="whitespace-nowrap">Sign in</span>
                        <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-[#FF5400] text-white">
                          <ArrowUpRight className="size-3.5" aria-hidden="true" />
                        </span>
                      </Link>
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
