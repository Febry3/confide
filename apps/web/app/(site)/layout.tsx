import type { ReactNode } from "react";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";

export default function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <div className="site-shell relative min-h-screen bg-canvas text-[15px] leading-[1.55] text-ink">
      <div
        aria-hidden="true"
        className="site-shell-backdrop pointer-events-none fixed inset-0 -z-10 bg-[radial-gradient(800px_420px_at_18%_-8%,rgba(124,124,248,0.14),transparent_65%),radial-gradient(720px_380px_at_84%_4%,rgba(200,241,105,0.07),transparent_65%),linear-gradient(rgba(255,255,255,0.028)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.028)_1px,transparent_1px)] bg-[length:auto,auto,64px_64px,64px_64px] [mask-image:linear-gradient(to_bottom,black_0%,black_60%,transparent_100%)]"
      />
      <SiteHeader />
      {children}
      <SiteFooter />
    </div>
  );
}
