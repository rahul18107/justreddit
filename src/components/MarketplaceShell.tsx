import Link from "next/link";
import { SiteFooter } from "./SiteFooter";

export function MarketplaceHeader() {
  return <header className="sticky top-0 z-50 border-b border-border bg-black/85 backdrop-blur-md"><div className="mx-auto flex min-h-16 max-w-6xl items-center justify-between gap-4 px-5 sm:px-8">
    <Link href="/" className="flex items-center gap-2.5"><span className="flex h-7 w-7 items-center justify-center rounded-md border border-border-strong text-[11px] font-bold">JR</span><span className="text-[15px] font-semibold tracking-tight">JustReddit</span></Link>
    <nav aria-label="Main navigation" className="flex items-center gap-4 text-xs text-muted sm:gap-7 sm:text-sm"><Link href="/brands">Brands</Link><Link href="/creators">Creators</Link><Link href="/login" className="rounded-full border border-border-strong px-3 py-2 text-foreground">Sign in</Link></nav>
  </div></header>;
}
export function MarketplaceShell({ eyebrow, title, intro, children, wide = false }: { eyebrow: string; title: string; intro?: string; children: React.ReactNode; wide?: boolean }) {
  return <><MarketplaceHeader /><main className={`mx-auto w-full flex-1 px-5 py-14 sm:px-8 sm:py-20 ${wide ? "max-w-6xl" : "max-w-3xl"}`}><span className="eyebrow mono">{eyebrow}</span><h1 className="max-w-4xl font-serif text-4xl leading-[1.1] tracking-tight sm:text-6xl">{title}</h1>{intro && <p className="mt-5 max-w-2xl text-sm leading-7 text-muted sm:text-base">{intro}</p>}<div className="mt-10 space-y-8">{children}</div></main><SiteFooter /></>;
}
export function Notice({ children }: { children: React.ReactNode }) { return <p className="rounded-xl border border-border bg-surface p-5 text-sm leading-7 text-muted">{children}</p>; }
export function Status({ value }: { value: string }) { return <span className="comment-pill mono">{value.replaceAll("_", " ")}</span>; }
