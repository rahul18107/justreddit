import Link from "next/link";
import { SiteFooter } from "@/components/SiteFooter";

export function LegalPage({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <>
      <header className="sticky top-0 z-50 border-b border-white/5 bg-black/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:px-8">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-7 w-7 items-center justify-center rounded-md border border-border-strong text-[11px] font-bold tracking-tight">
              JR
            </span>
            <span className="text-[15px] font-semibold tracking-tight">JustReddit</span>
          </Link>
          <Link
            href="/#waitlist"
            className="rounded-full bg-foreground px-4 py-2 text-sm font-semibold text-background transition hover:bg-white/90"
          >
            Join the waitlist
          </Link>
        </div>
      </header>
      <main className="mx-auto w-full max-w-3xl flex-1 px-5 py-16 sm:px-8 sm:py-20">
        <h1 className="font-serif text-4xl tracking-tight sm:text-5xl">{title}</h1>
        <div className="legal-body mt-10 space-y-5 text-sm leading-relaxed text-muted sm:text-base">
          {children}
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
