import { FirstPlacements } from "@/components/FirstPlacements";
import { WaitlistForm } from "@/components/WaitlistForm";
import { HowItWorksVideo } from "@/components/HowItWorksVideo";
import { FounderNote } from "@/components/FounderNote";
import { Pricing } from "@/components/Pricing";
import { HeroWaitlist } from "@/components/HeroWaitlist";
import { PaymentTerms } from "@/components/PaymentTerms";
import { WaitlistLink } from "@/components/WaitlistLink";
import { SiteFooter } from "@/components/SiteFooter";
import { launch } from "@/lib/launch";

const faqs = [
  {
    q: "Is this against Reddit’s rules?",
    a: "Creators use their own accounts, disclose the partnership, and follow subreddit rules. Your brand account never posts.",
  },
  {
    q: "What happens if a comment gets removed?",
    a: "If a placement is removed inside 48 hours, the brand gets a full refund and the creator is not paid for that placement.",
  },
  {
    q: "What does $50 get a brand?",
    a: "Two disclosed replies, each in one relevant existing thread.",
  },
  {
    q: "When am I charged?",
    a: "You pay before we start. $50 for two placements, $100 for five. Nothing is charged mid-way.",
  },
  {
    q: "How do creators get paid?",
    a: "Creators receive their share after a placement stays live for 48 hours. A removal inside that window means a full brand refund and no creator payout.",
  },
  {
    q: "Can brands post from the creator’s account?",
    a: "No. Creators keep their logins and publish every placement themselves.",
  },
];

export default function Home() {
  return (
    <>
      <header className="sticky top-0 z-50 border-b border-white/5 bg-black/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:px-8">
          <a href="#top" className="flex items-center gap-2.5">
            <span className="flex h-7 w-7 items-center justify-center rounded-md border border-border-strong text-[11px] font-bold tracking-tight">
              JR
            </span>
            <span className="text-[15px] font-semibold tracking-tight">JustReddit</span>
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
          <a
            href="#waitlist"
            className="rounded-full bg-foreground px-4 py-2 text-sm font-semibold text-background transition hover:bg-white/90"
          >
            Get placements
          </a>
        </div>
      </header>

      <main id="top">
        <section className="relative overflow-hidden">
          <div className="dot-grid pointer-events-none absolute inset-0 opacity-40" />
          <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent pulse-line" />

          <div className="relative mx-auto max-w-6xl px-5 pb-8 pt-16 not-italic sm:px-8 sm:pb-12 sm:pt-24">
            <h1 className="fade-up fade-up-delay-1 mx-auto max-w-[62ch] text-center font-[family-name:var(--font-instrument)] text-[clamp(1.75rem,4.5vw,4.25rem)] font-normal not-italic leading-[1.08] tracking-tight text-foreground sm:whitespace-nowrap">
              Be the answer in your buyer&apos;s thread.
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
            <FirstPlacements />
          </div>
        </section>

        <section id="how" aria-label="How it works" className="scroll-mt-16 border-t border-border">
          <div className="mx-auto max-w-6xl px-5 py-12 sm:px-8 sm:py-20">
            <HowItWorksVideo />
          </div>
        </section>

        <Pricing />
        <PaymentTerms />
        <FounderNote />

        <section id="waitlist" className="border-t border-border">
          <div className="mx-auto grid max-w-6xl gap-12 px-5 py-20 sm:px-8 sm:py-28 lg:grid-cols-2 lg:items-center">
            <div>
              <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-dim">Waitlist</p>
              <h2 className="mt-3 font-serif text-4xl tracking-tight sm:text-5xl">Early access</h2>
              <p className="mt-4 max-w-md text-sm leading-relaxed text-muted">
                {launch.liveSubreddits.length > 0
                  ? `Live subreddits: ${launch.liveSubreddits.join(", ")}`
                  : "Live subreddits: none staffed yet."}
              </p>
              <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-dim">
                Brands and creators onboard from {launch.onboardDate}.
              </p>
            </div>
            <WaitlistForm />
          </div>
        </section>

        <section id="faq" className="border-t border-border">
          <div className="mx-auto max-w-3xl px-5 py-20 sm:px-8 sm:py-28">
            <h2 className="text-center font-serif text-4xl tracking-tight sm:text-5xl">Questions</h2>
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

        <section className="border-t border-border">
          <div className="relative overflow-hidden px-5 py-24 text-center sm:px-8 sm:py-32">
            <div className="dot-grid pointer-events-none absolute inset-0 opacity-30" />
            <h2 className="relative font-serif text-4xl tracking-tight sm:text-5xl md:text-6xl">
              Brands pay.
              <br />
              <span className="italic text-muted">Creators answer.</span>
            </h2>
            <p className="relative mx-auto mt-5 max-w-md text-muted">
              One brief. Relevant placements. Every paid partnership disclosed.
            </p>
            <WaitlistLink
              className="relative mt-9 inline-flex h-12 items-center justify-center rounded-full bg-foreground px-8 text-sm font-semibold text-background transition hover:bg-white/90"
            >
              Join the waitlist
            </WaitlistLink>
          </div>
        </section>
      </main>

      <SiteFooter />
    </>
  );
}
