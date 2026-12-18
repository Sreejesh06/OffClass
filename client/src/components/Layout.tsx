import type { ReactNode } from "react";
import { NotchNavbar } from "./ui/notch-navbar";
import { Footer } from "./Footer";
import { AestheticBackground } from "./AestheticBackground";

export function Layout({ children }: { children: ReactNode }) {
  return (
    <div className="relative isolate min-h-screen flex flex-col bg-background text-foreground">
      <AestheticBackground variant="ambient" />

      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[60] focus:rounded-full focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-primary-foreground focus:shadow-md"
      >
        Skip to main content
      </a>

      <NotchNavbar />

      <main
        id="main-content"
        tabIndex={-1}
        className="relative z-10 flex-1 w-full pt-20 md:pt-24 pb-16 outline-none"
      >
        {children}
      </main>

      <Footer />
    </div>
  );
}
