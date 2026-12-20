import type { ReactNode } from "react";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";

export default function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <div className="site-shell ds relative min-h-screen bg-ds-canvas leading-[1.55] text-ds-ink">
      <SiteHeader />
      {children}
      <SiteFooter />
    </div>
  );
}
