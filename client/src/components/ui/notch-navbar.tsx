import { useState, useEffect, type HTMLAttributes } from "react";
import { Link, useLocation } from "react-router-dom";
import { ArrowUpRight, LogOut, Menu, Moon, Sun, X } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/AuthContext";
import { useTheme } from "@/components/ThemeProvider";
import { NotificationBell } from "@/components/NotificationBell";
import { CryptidLogo } from "@/components/CryptidLogo";

interface NavItem {
  label: string;
  href: string;
}

function isRouteActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

function BarNavLink({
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
        "relative inline-flex items-center px-2.5 xl:px-3 py-1.5 rounded-full text-xs xl:text-[13.5px] whitespace-nowrap transition-[color,background-color] duration-150 ease-[var(--ease-out)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
        isActive
          ? "font-semibold text-foreground bg-secondary/75"
          : "font-medium text-muted-foreground hover-fine:hover:text-foreground hover-fine:hover:bg-secondary/50"
      )}
    >
      <span>{label}</span>
      {isActive && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-3 bottom-0.5 h-[2px] rounded-full bg-[#FF5400]"
        />
      )}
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

  const primaryItems: NavItem[] = [
    { label: "Home", href: "/" },
    { label: "Houses", href: "/houses" },
    { label: "Leaderboard", href: "/leaderboard" },
    { label: "Hall of Fame", href: "/hall-of-fame" },
    { label: "Verify", href: "/verify" },
  ];

  const memberItems: NavItem[] = user
    ? [
        { label: "Opportunities", href: "/opportunities" },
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
        { label: "Profile", href: "/profile" },
        { label: "Houses", href: "/houses" },
        { label: "Leaderboard", href: "/leaderboard" },
        { label: "Opportunities", href: "/opportunities" },
        { label: "Hall of Fame", href: "/hall-of-fame" },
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
        { label: "Hall of Fame", href: "/hall-of-fame" },
        { label: "Verify", href: "/verify" },
        { label: "Speak Up", href: "/complaints" },
      ];

  const hasHouse = house !== "none";

  return (
    <>
      <header
        className={cn(
          "fixed top-0 inset-x-0 z-50 px-3 sm:px-5 pt-3 pb-2 pointer-events-none",
          className
        )}
        {...props}
      >
        <div className="pointer-events-auto mx-auto flex max-w-6xl items-center justify-between gap-2 rounded-full border border-border/80 bg-card/88 backdrop-blur-md px-2.5 sm:px-3.5 py-1.5 shadow-[0_8px_28px_-12px_rgba(0,0,0,0.22)]">
          {/* Left: Mobile Toggle + Brand Lockup */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen((prev) => !prev)}
              aria-label={isMobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
              aria-expanded={isMobileMenuOpen}
              aria-controls="cryptid-mobile-drawer"
              className="inline-flex lg:hidden size-8 items-center justify-center rounded-full border border-border bg-secondary/75 text-foreground transition-[transform,background-color] duration-150 ease-[var(--ease-out)] active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
            >
              {isMobileMenuOpen ? <X className="size-4" /> : <Menu className="size-4" />}
            </button>

            <Link
              to="/"
              aria-label="Cryptid Home"
              title={hasHouse ? `Active house: ${house.toUpperCase()}` : "Cryptid · SECE Cybersecurity"}
              className="group inline-flex items-center rounded-full px-1.5 py-0.5 transition-opacity duration-150 ease-[var(--ease-out)] hover-fine:hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
            >
              <CryptidLogo
                variant="full"
                size="sm"
                houseDot={hasHouse ? "var(--accent-house)" : null}
              />
            </Link>
          </div>

          {/* Center: Desktop Primary Navigation */}
          <nav
            aria-label="Primary navigation"
            className="hidden lg:flex items-center gap-0.5 xl:gap-1"
          >
            {primaryItems.map((item) => (
              <BarNavLink
                key={item.href}
                href={item.href}
                label={item.label}
                isActive={isRouteActive(location.pathname, item.href)}
              />
            ))}

            {memberItems.length > 0 && (
              <>
                <span
                  aria-hidden="true"
                  className="mx-1.5 h-4 w-px bg-border"
                />
                {memberItems.map((item) => (
                  <BarNavLink
                    key={item.href}
                    href={item.href}
                    label={item.label}
                    isActive={isRouteActive(location.pathname, item.href)}
                  />
                ))}
              </>
            )}
          </nav>

          {/* Right: Theme Toggle, Notifications, Account Action */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={toggleDarkMode}
              aria-label={isDarkMode ? "Switch to light theme" : "Switch to dark theme"}
              className="inline-flex size-8 items-center justify-center rounded-full text-muted-foreground transition-[transform,background-color,color] duration-150 ease-[var(--ease-out)] hover-fine:hover:bg-secondary hover-fine:hover:text-foreground active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35"
            >
              {isDarkMode ? <Sun className="size-4" /> : <Moon className="size-4" />}
            </button>

            <NotificationBell />

            {!user ? (
              <Link
                to="/login"
                className="group inline-flex items-center gap-2 rounded-full bg-[#0A0A0A] text-white dark:bg-[#F4EFEA] dark:text-[#100F0E] pl-3.5 pr-1 py-1 text-xs xl:text-[13px] font-semibold whitespace-nowrap transition-[transform,opacity] duration-150 ease-[var(--ease-out)] hover-fine:hover:opacity-92 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/45"
              >
                <span>Sign in</span>
                <span className="inline-flex size-6 items-center justify-center rounded-full bg-[#FF5400] text-white transition-transform duration-150 ease-[var(--ease-out)] hover-fine:group-hover:translate-x-0.5 hover-fine:group-hover:-translate-y-0.5">
                  <ArrowUpRight className="size-3.5 stroke-[2.25]" aria-hidden="true" />
                </span>
              </Link>
            ) : (
              <div className="flex items-center gap-1">
                <Link
                  to="/profile"
                  aria-current={isRouteActive(location.pathname, "/profile") ? "page" : undefined}
                  className="group inline-flex items-center gap-2 rounded-full bg-[#0A0A0A] text-white dark:bg-[#F4EFEA] dark:text-[#100F0E] pl-3 pr-1 py-1 text-xs xl:text-[13px] font-semibold whitespace-nowrap transition-[transform,opacity] duration-150 ease-[var(--ease-out)] hover-fine:hover:opacity-92 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/45"
                >
                  <span
                    className="size-1.5 rounded-full shrink-0"
                    style={{ backgroundColor: "var(--accent-house)" }}
                    aria-hidden="true"
                  />
                  <span>Profile</span>
                  <span className="inline-flex size-6 items-center justify-center rounded-full bg-[#FF5400] text-white transition-transform duration-150 ease-[var(--ease-out)] hover-fine:group-hover:translate-x-0.5 hover-fine:group-hover:-translate-y-0.5">
                    <ArrowUpRight className="size-3.5 stroke-[2.25]" aria-hidden="true" />
                  </span>
                </Link>

                <button
                  type="button"
                  onClick={() => logout()}
                  aria-label="Sign out"
                  title="Sign out"
                  className="hidden lg:inline-flex size-8 items-center justify-center rounded-full text-muted-foreground transition-[transform,background-color,color] duration-150 ease-[var(--ease-out)] hover-fine:hover:bg-secondary hover-fine:hover:text-foreground active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35"
                >
                  <LogOut className="size-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Navigation Sheet */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: prefersReducedMotion ? 0.01 : 0.2, ease: [0.23, 1, 0.32, 1] }}
              onClick={() => setIsMobileMenuOpen(false)}
              className="fixed inset-0 z-40 bg-black/40 backdrop-blur-[2px] lg:hidden"
              aria-hidden="true"
            />
            <motion.div
              id="cryptid-mobile-drawer"
              role="dialog"
              aria-label="Mobile navigation"
              data-lenis-prevent=""
              initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -14 }}
              animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -14 }}
              transition={{ duration: prefersReducedMotion ? 0.01 : 0.24, ease: [0.32, 0.72, 0, 1] }}
              className="fixed inset-x-3 top-16 z-50 max-h-[calc(100vh-5rem)] overflow-y-auto rounded-2xl border border-border bg-card p-4 shadow-xl lg:hidden"
            >
              <nav aria-label="Mobile navigation links" className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {mobileItems.map((item) => {
                  const active = isRouteActive(location.pathname, item.href);
                  return (
                    <Link
                      key={item.href}
                      to={item.href}
                      aria-current={active ? "page" : undefined}
                      onClick={() => setIsMobileMenuOpen(false)}
                      className={cn(
                        "flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-sm font-medium transition-[background-color,border-color,color] duration-150 ease-[var(--ease-out)] active:scale-[0.98]",
                        active
                          ? "border-[#FF5400]/40 bg-secondary font-semibold text-foreground"
                          : "border-transparent bg-transparent text-foreground/85 hover-fine:hover:bg-secondary/60"
                      )}
                    >
                      <span className="flex items-center gap-2">
                        {active && (
                          <span className="size-1.5 rounded-full bg-[#FF5400]" aria-hidden="true" />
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
                      className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-border bg-secondary px-4 py-2 text-xs font-semibold text-foreground transition-[transform,background-color] duration-150 ease-[var(--ease-out)] active:scale-[0.97]"
                    >
                      <LogOut className="size-3.5" />
                      Sign out
                    </button>
                  </>
                ) : (
                  <div className="flex w-full flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <span className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                      SECE Cybersecurity
                    </span>
                    <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
                      <Link
                        to="/signup"
                        onClick={() => setIsMobileMenuOpen(false)}
                        className="inline-flex items-center justify-center whitespace-nowrap rounded-full border border-border bg-secondary px-4 py-2 text-xs font-semibold text-foreground transition-[transform,background-color] duration-150 ease-[var(--ease-out)] active:scale-[0.97]"
                      >
                        Create account
                      </Link>
                      <Link
                        to="/login"
                        onClick={() => setIsMobileMenuOpen(false)}
                        className="inline-flex items-center justify-between sm:justify-center gap-2 whitespace-nowrap rounded-full bg-[#0A0A0A] text-white dark:bg-[#F4EFEA] dark:text-[#100F0E] pl-4 pr-1.5 py-1.5 text-xs font-semibold transition-[transform,opacity] duration-150 ease-[var(--ease-out)] active:scale-[0.97]"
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
