import Link from "next/link";
import { BrandLogo } from "./BrandLogo";
import { RedditDiscovery } from "./RedditDiscovery";
import { SiteFooter } from "./SiteFooter";

export function DiscoveryPage({ role }: { role: "brand" | "creator" }) {
  return (
    <>
      <header className="sticky top-0 z-50 border-b border-white/5 bg-black/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:px-8">
          <Link href="/" aria-label="PaidReply home" className="flex items-center gap-2.5">
            <BrandLogo />
            <span className="hidden text-[15px] font-semibold tracking-tight min-[360px]:inline">PaidReply</span>
          </Link>
          <nav aria-label="Discovery tools" className="flex items-center gap-1 rounded-lg border border-border bg-surface p-1 text-xs">
            <Link
              href="/brands"
              aria-current={role === "brand" ? "page" : undefined}
              className={`whitespace-nowrap rounded-md px-3 py-1.5 transition ${role === "brand" ? "bg-foreground font-semibold text-background" : "text-muted hover:text-foreground"}`}
            >
              For brands
            </Link>
            <Link
              href="/creators"
              aria-current={role === "creator" ? "page" : undefined}
              className={`whitespace-nowrap rounded-md px-3 py-1.5 transition ${role === "creator" ? "bg-foreground font-semibold text-background" : "text-muted hover:text-foreground"}`}
            >
              For creators
            </Link>
          </nav>
        </div>
      </header>
      <main className="flex-1">
        <RedditDiscovery key={role} role={role} />
      </main>
      <SiteFooter />
    </>
  );
}
