import { useState } from "react";
import { motion, AnimatePresence, useReducedMotion } from "motion/react";
import { Menu, X } from "lucide-react";
import { Link } from "react-router-dom";
import { CryptidLogo } from "@/components/CryptidLogo";

const NAV_ITEMS = [
  { name: "Home", path: "/" },
  { name: "Houses", path: "/houses" },
  { name: "Leaderboard", path: "/leaderboard" },
  { name: "Hall of Fame", path: "/hall-of-fame" },
  { name: "Speak Up", path: "/complaints" },
] as const;

const Navbar = () => {
  const [isOpen, setIsOpen] = useState(false);
  const prefersReducedMotion = useReducedMotion();

  const toggleMenu = () => setIsOpen((prev) => !prev);

  return (
    <header className="flex justify-center w-full py-5 px-4 absolute top-0 z-50">
      <div className="flex items-center justify-between px-5 py-2.5 bg-card/92 backdrop-blur-md text-card-foreground rounded-full shadow-sm border border-border w-full max-w-5xl relative z-10">
        <div className="flex items-center">
          <Link to="/" aria-label="Cryptid Home" className="flex items-center">
            <CryptidLogo variant="full" size="sm" />
          </Link>
        </div>

        {/* Desktop Navigation */}
        <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-6">
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.path}
              to={item.path}
              className="text-sm text-muted-foreground hover:text-foreground transition-colors font-medium"
            >
              {item.name}
            </Link>
          ))}
        </nav>

        {/* Desktop Department Actions */}
        <div className="hidden md:flex items-center gap-2">
          <Link
            to="/login"
            className="inline-flex items-center justify-center px-4 py-1.5 text-sm font-semibold text-foreground bg-card border border-border rounded-full hover:bg-secondary transition-colors"
          >
            Sign in
          </Link>
          <Link
            to="/signup"
            className="inline-flex items-center justify-center px-4 py-1.5 text-sm font-semibold text-primary-foreground bg-primary rounded-full hover:opacity-92 transition-opacity"
          >
            Create account
          </Link>
        </div>

        {/* Mobile Menu Button */}
        <button
          type="button"
          className="md:hidden inline-flex size-9 items-center justify-center rounded-full border border-border text-foreground"
          onClick={toggleMenu}
          aria-label={isOpen ? "Close navigation menu" : "Open navigation menu"}
          aria-expanded={isOpen}
        >
          {isOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile Menu Overlay */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            className="fixed inset-0 bg-background text-foreground z-50 pt-24 px-6 md:hidden"
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, x: "100%" }}
            animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, x: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, x: "100%" }}
            transition={{ duration: prefersReducedMotion ? 0.01 : 0.24, ease: [0.32, 0.72, 0, 1] }}
          >
            <button
              type="button"
              className="absolute top-6 right-6 p-2 rounded-full border border-border text-foreground"
              onClick={toggleMenu}
              aria-label="Close navigation menu"
            >
              <X className="h-5 w-5" />
            </button>

            <nav aria-label="Mobile navigation" className="flex flex-col space-y-5">
              {NAV_ITEMS.map((item) => (
                <Link
                  key={item.path}
                  to={item.path}
                  className="text-xl text-foreground font-medium"
                  onClick={toggleMenu}
                >
                  {item.name}
                </Link>
              ))}

              <div className="pt-6 flex flex-col gap-3 border-t border-border">
                <Link
                  to="/login"
                  className="inline-flex items-center justify-center w-full px-5 py-3 text-base font-semibold text-foreground bg-card border border-border rounded-full hover:bg-secondary transition-colors"
                  onClick={toggleMenu}
                >
                  Sign in
                </Link>
                <Link
                  to="/signup"
                  className="inline-flex items-center justify-center w-full px-5 py-3 text-base font-semibold text-primary-foreground bg-primary rounded-full hover:opacity-92 transition-opacity"
                  onClick={toggleMenu}
                >
                  Create account
                </Link>
              </div>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
};

export { Navbar };
