import { FirstPlacements } from "@/components/FirstPlacements";
import Link from "next/link";
import { BrandLogo } from "@/components/BrandLogo";
import { WaitlistForm } from "@/components/WaitlistForm";
import { HowItWorksVideo } from "@/components/HowItWorksVideo";
import { FounderNote } from "@/components/FounderNote";
import { Pricing } from "@/components/Pricing";
import { HeroWaitlist } from "@/components/HeroWaitlist";
import { WaitlistLink } from "@/components/WaitlistLink";
import { PaymentTerms } from "@/components/PaymentTerms";
import { SiteFooter } from "@/components/SiteFooter";
import { googleWaitlistEnabled } from "@/lib/waitlist-server";
import { homeStructuredData } from "@/lib/seo";
import { productFaqs } from "@/lib/site-content";

const faqs = [
  ...productFaqs,
  {
    q: "What is a placement?",
    a: "A placement is a Reddit post or comment created as part of a paid partnership. Creators receive 95% of the placement price for a post and 80% for a comment.",
  },
  {
    q: "Is this against Reddit's rules?",
    a: "Creators use their own accounts, disclose the partnership on the first line, and follow each subreddit's rules. Your brand account never posts and never comments.",
  },
  {
    q: "What subreddits can you do?",
    a: "Tell us the subreddit in your waitlist email. If we can't staff it, we say so before you pay and you don't join that thread.",
  },
  {
    q: "What if there's no good thread to answer?",
    a: "We don't invent one. You name the subreddit, we find threads where buyers are already asking, and if there isn't one we refund the placement instead of forcing a comment.",
  },
  {
    q: "How long until my placements go live?",
    a: "The creator is agreed first, then a thread is chosen with you, then the comment goes up within 3 days of payment. If that slips past 3 days, you get the placement back.",
  },
  {
    q: "What happens if a comment gets removed?",
    a: "Removed inside 48 hours, the placement is refunded in full and the creator isn't paid for it. Removed after 48 hours, it comes back as one replacement placement.",
  },
  {
    q: "How do creators get paid?",
    a: "Creators receive 95% of the placement price for posts and 80% for comments. Payment is released once the placement has stayed live for 48 hours.",
  },
  {
    q: "Can brands post from the creator's account?",
    a: "No. Creators keep their logins and publish every placement themselves. Handing over an account gets the account banned and that's the end of both businesses.",
  },
];

export default function Home() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(homeStructuredData()).replace(/</g, "\\u003c") }} />
      <header className="sticky top-0 z-50 bg-black/95">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:px-8">
          <a href="#top" className="flex items-center gap-2.5">
            <BrandLogo />
            <span className="text-[15px] font-semibold tracking-tight">PaidReply</span>
          </a>
          <nav className="hidden items-center gap-8 text-sm text-muted md:flex">
            <a href="#how" className="transition hover:text-foreground">
              How it works
            </a>
            <a href="#why-i-built-this" className="transition hover:text-foreground">
              Why
            </a>
            <a href="#pricing" className="transition hover:text-foreground">
              Pricing
            </a>
            <a href="#faq" className="transition hover:text-foreground">
              FAQ
            </a>
          </nav>
          <WaitlistLink role="brand" className="inline-flex min-h-9 shrink-0 items-center justify-center whitespace-nowrap rounded-full bg-foreground px-4 py-2 text-sm font-semibold leading-5 text-background focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-foreground">
            Get placements
          </WaitlistLink>
        </div>
      </header>

      <main id="top">
        <section className="relative overflow-hidden">
          <div className="dot-grid pointer-events-none absolute inset-0 opacity-40" />

          <div className="relative mx-auto max-w-6xl px-5 pb-8 pt-16 not-italic sm:px-8 sm:pb-12 sm:pt-24">
            <h1 className="fade-up fade-up-delay-1 mx-auto max-w-[62ch] text-center hero-headline text-[clamp(1.75rem,4.5vw,4.25rem)] font-bold not-italic leading-[1.08] tracking-tight text-foreground sm:whitespace-nowrap">
              Reddit marketing in your buyer&apos;s thread.
            </h1>
            <p className="fade-up fade-up-delay-2 mx-auto mt-6 max-w-[62ch] text-center text-base leading-relaxed text-muted sm:text-lg">
              Real accounts with history there. Every partnership disclosed.
            </p>

            <HeroWaitlist />
            <p className="fade-up fade-up-delay-4 mt-4 text-center text-xs font-bold normal-case tracking-normal text-muted-dim">
              2 placements $50. No retainer.
            </p>
          </div>

          <div className="fade-up fade-up-delay-4 relative mx-auto max-w-6xl px-5 pb-20 sm:px-8 sm:pb-28">
            <HowItWorksVideo />
          </div>
        </section>

        <section id="how" aria-label="How it works" className="scroll-mt-16">
          <div className="mx-auto max-w-6xl px-5 py-12 sm:px-8 sm:py-20">
            <FirstPlacements />
          </div>
        </section>

        <section id="discover" aria-label="Preview PaidReply" className="scroll-mt-20">
          <div className="mx-auto max-w-6xl px-5 pb-6 sm:px-8 sm:pb-10">
            <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:justify-center">
              <Link
                href="/brands"
                className="group inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#eaeaea] px-4 py-3 text-[13px] font-semibold text-[#161616] transition hover:bg-white sm:gap-2.5 sm:px-6 sm:text-sm"
              >
                <span className="whitespace-nowrap text-[9px] font-bold uppercase tracking-[0.12em] text-[#161616]/55 sm:text-[10px]">For brands</span>
                <span aria-hidden="true" className="text-[#161616]/30">·</span>
                <span className="whitespace-nowrap">Find threads</span>
                <span aria-hidden="true" className="transition-transform group-hover:translate-x-0.5">→</span>
              </Link>
              <Link
                href="/creators"
                className="group inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-border-strong px-4 py-3 text-[13px] font-semibold transition hover:bg-[#141414] sm:gap-2.5 sm:px-6 sm:text-sm"
              >
                <span className="whitespace-nowrap text-[9px] font-bold uppercase tracking-[0.12em] text-muted-dim sm:text-[10px]">For creators</span>
                <span aria-hidden="true" className="text-muted-dim/60">·</span>
                <span className="whitespace-nowrap">Preview your profile</span>
                <span aria-hidden="true" className="transition-transform group-hover:translate-x-0.5">→</span>
              </Link>
            </div>
          </div>
        </section>
        <Pricing />
        <PaymentTerms />
        <FounderNote />

        <section id="waitlist" aria-labelledby="waitlist-heading" className="scroll-mt-20">
          <div className="waitlist-content">
            <h2 id="waitlist-heading" className="font-heading text-4xl tracking-tight sm:text-5xl">Get in before launch</h2>
            <p className="mt-4 text-sm leading-relaxed text-muted sm:text-base">
              Brands and creators start on December 15, 2026.
            </p>
            <WaitlistForm googleEnabled={googleWaitlistEnabled()} />
          </div>
        </section>

        <section id="faq">
          <div className="mx-auto max-w-3xl px-5 py-20 sm:px-8 sm:py-28">
            <h2 className="text-center font-heading text-4xl tracking-tight sm:text-5xl">Questions</h2>
            <div className="mt-12 divide-y divide-border border-y border-border">
              {faqs.map((item) => (
                <details key={item.q} className="group py-5">
                  <summary className="flex cursor-pointer items-center justify-between gap-4 text-left text-base font-medium tracking-tight transition group-open:text-foreground">
                    {item.q}
                    <span className="text-muted-dim transition group-open:rotate-45">+</span>
                  </summary>
                  <p className="mt-3 pr-8 text-sm leading-relaxed text-muted">{item.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

      </main>

      <SiteFooter />
    </>
  );
}
