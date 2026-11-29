import { ProductMock } from "@/components/ProductMock";
import { WaitlistForm } from "@/components/WaitlistForm";
import { HowItWorksVideo } from "@/components/HowItWorksVideo";
import { FounderNote } from "@/components/FounderNote";
import { Pricing } from "@/components/Pricing";
import { HeroWaitlist } from "@/components/HeroWaitlist";
import { PaymentTerms } from "@/components/PaymentTerms";
import { launch } from "@/lib/launch";

const brandPoints = [
  "Vetted creators who already post in the subreddit you are targeting",
  "Every comment discloses that it is a paid partnership, in the creator’s own words",
  "Your brand account never posts, so it is never the one at risk",
  "$50 for 2 placements, no retainer, no minimum",
];

const creatorPoints = [
  "Get paid for placements where you already hang out",
  "Keep 95% — paid only after your placement stays live 48 hours",
  "You control voice, subreddits, and what you’ll accept",
  "Free to join — no fees to list yourself",
];

const faqs = [
  {
    q: "Is this against Reddit’s rules?",
    a: "Every creator posts from their own account, discloses the partnership in the comment, and follows the rules of the subreddit; the brand account never posts. A placement is one creator comment in one existing thread. Each subreddit decides whether paid partnerships are allowed.",
  },
  {
    q: "What happens if a comment gets removed?",
    a: "If a placement is removed inside 48 hours, the brand gets a full refund and the creator is not paid for that placement.",
  },
  {
    q: "What does $50 get a brand?",
    a: "Two placements. Each placement is one creator comment in one existing thread, with the paid partnership disclosed. The starter pack has no retainer or monthly minimum.",
  },
  {
    q: "Is there a 50% upfront payment?",
    a: "No. There is no half-upfront split. Creators are paid only after the placement stays live for 48 hours. Creators keep 95% of the placement; JustReddit keeps 5%.",
  },
  {
    q: "How do creators get paid?",
    a: "Creators keep 95% of each placement and are paid only after that placement has stayed live for 48 hours. If it is removed sooner, there is no creator payout for it.",
  },
  {
    q: "Can brands post from the creator’s account?",
    a: "No. Creators always publish placements themselves and disclose that they are working with the brand. Brands never take over creator accounts, and the brand account never posts.",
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
              Why I built this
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
            Join the waitlist
          </a>
        </div>
      </header>

      <main id="top">
        {/* Hero — brand first, one composition */}
        <section className="relative overflow-hidden">
          <div className="dot-grid pointer-events-none absolute inset-0 opacity-40" />
          <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent pulse-line" />

          <div className="relative mx-auto max-w-6xl px-5 pb-16 pt-16 sm:px-8 sm:pb-24 sm:pt-24">
            <p className="fade-up text-center text-xs font-medium uppercase tracking-[0.22em] text-muted">
              JustReddit
            </p>
            <h1 className="fade-up fade-up-delay-1 mx-auto mt-5 max-w-3xl text-center font-serif text-[2.6rem] leading-[1.08] tracking-tight text-foreground sm:text-6xl md:text-[4.25rem]">
              Reddit that sells.
              <br />
              <span className="italic text-muted">Without the risk.</span>
            </h1>
            <p className="fade-up fade-up-delay-2 mx-auto mt-6 max-w-xl text-center text-base leading-relaxed text-muted sm:text-lg">
              The marketplace where brands fund a brief and vetted Reddit creators answer in their own voice, telling the thread they are working with the brand. Your brand account never posts.
            </p>

            <HeroWaitlist />
            <p className="fade-up fade-up-delay-4 mt-4 text-center text-xs text-muted-dim">
              Waitlist open · 2 placements $50 · Creators keep 95% · Paid after 48h live
            </p>
          </div>

          <div className="fade-up fade-up-delay-4 relative mx-auto max-w-6xl px-5 pb-20 sm:px-8 sm:pb-28">
            <ProductMock />
          </div>
        </section>

        {/* How it works */}
        <section id="how" aria-label="How it works" className="scroll-mt-16 border-t border-border">
          <div className="mx-auto max-w-6xl px-5 py-12 sm:px-8 sm:py-20">
            <HowItWorksVideo />
          </div>
        </section>

        {/* Dual audience */}
        <section className="border-t border-border">
          <div className="mx-auto grid max-w-6xl gap-0 lg:grid-cols-2">
            <div className="border-b border-border px-5 py-16 sm:px-8 sm:py-20 lg:border-b-0 lg:border-r">
              <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-dim">
                For brands
              </p>
              <h2 className="mt-3 font-serif text-3xl tracking-tight sm:text-4xl">
                Get answered in the threads that matter.
                <br />
                Keep your brand account out of it.
              </h2>
              <ul className="mt-8 space-y-4">
                {brandPoints.map((p) => (
                  <li key={p} className="flex gap-3 text-sm leading-relaxed text-muted">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-foreground" />
                    {p}
                  </li>
                ))}
              </ul>
            </div>
            <div className="px-5 py-16 sm:px-8 sm:py-20">
              <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-dim">
                For creators
              </p>
              <h2 className="mt-3 font-serif text-3xl tracking-tight sm:text-4xl">
                Monetize the karma
                <br />
                you already earned.
              </h2>
              <ul className="mt-8 space-y-4">
                {creatorPoints.map((p) => (
                  <li key={p} className="flex gap-3 text-sm leading-relaxed text-muted">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-foreground" />
                    {p}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        <Pricing />
        <PaymentTerms />
        <FounderNote />

        {/* Waitlist */}
        <section id="waitlist" className="border-t border-border">
          <div className="mx-auto grid max-w-6xl gap-12 px-5 py-20 sm:px-8 sm:py-28 lg:grid-cols-2 lg:items-center">
            <div>
              <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-dim">Waitlist</p>
              <h2 className="mt-3 font-serif text-4xl tracking-tight sm:text-5xl">
                Early access
              </h2>
              <p className="mt-4 max-w-md text-sm leading-relaxed text-muted">
                {launch.liveSubreddits.length > 0
                  ? `Subreddits live right now: ${launch.liveSubreddits.join(", ")}`
                  : `First subreddits coming online — ${launch.firstSubredditsDate || "date to be announced"}.`}
              </p>
            </div>
            <WaitlistForm />
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="border-t border-border">
          <div className="mx-auto max-w-3xl px-5 py-20 sm:px-8 sm:py-28">
            <h2 className="text-center font-serif text-4xl tracking-tight sm:text-5xl">
              Questions
            </h2>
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

        {/* Closing CTA */}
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
            <a
              href="#waitlist"
              className="relative mt-9 inline-flex h-12 items-center justify-center rounded-full bg-foreground px-8 text-sm font-semibold text-background transition hover:bg-white/90"
            >
              Join the waitlist
            </a>
          </div>
        </section>
      </main>

      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-5 py-10 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <div className="flex items-center gap-2.5">
            <span className="flex h-7 w-7 items-center justify-center rounded-md border border-border-strong text-[11px] font-bold">
              JR
            </span>
            <span className="text-sm font-semibold">JustReddit</span>
          </div>
          <p className="text-xs text-muted-dim">
            © 2026 JustReddit. Reddit marketplace for brands & creators.
          </p>
        </div>
      </footer>
    </>
  );
}
