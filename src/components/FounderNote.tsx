import Image from "next/image";

const profileUrl = "https://x.com/not_rahul_";

export function FounderNote() {
  return (
    <section
      id="why-i-built-this"
      aria-labelledby="founder-heading"
      className="scroll-mt-16 border-t border-border"
    >
      <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8 sm:py-28">
        <h2
          id="founder-heading"
          className="mb-10 font-serif text-4xl tracking-tight sm:mb-12 sm:text-5xl"
        >
          Why I built JustReddit
        </h2>

        <div className="founder-letter">
          <p>
            Hey, I&apos;m{" "}
            <a
              href={profileUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="founder-person"
              aria-label="Rahul on X (opens in a new tab)"
            >
              <Image
                src="/images/rahul-x-profile.jpg"
                alt="Rahul, the builder of JustReddit"
                width={46}
                height={46}
                className="founder-portrait"
              />
              <span>Rahul</span>
            </a>
            . I built{" "}
            <a href="https://xooz.app" target="_blank" rel="noopener noreferrer">
              Xooz
            </a>{" "}
            and other products. Building got easier.{" "}
            Getting noticed didn&apos;t.
          </p>

          <p>
            Reddit can bring organic visitors. But managed promotion adds up:{" "}
            <a
              href="https://www.verticality.co/reddit-marketing-agency/posting-and-comment-service/"
              target="_blank"
              rel="noopener noreferrer"
              className="founder-company"
              title="Verticality published pricing, checked November 29, 2026"
            >
              <Image src="/images/verticality-mark.png" alt="Verticality logo" width={30} height={30} />
              Verticality
            </a>{" "}
            has a $1,500 monthly minimum for managed Reddit promotion.{" "}
            <a
              href="https://needmylink.com/reddit-marketing-service/"
              target="_blank"
              rel="noopener noreferrer"
              className="founder-company"
              title="NeedMyLink Starting package, checked November 29, 2026"
            >
              <Image src="/images/needmylink-mark.png" alt="NeedMyLink logo" width={30} height={30} />
              NeedMyLink
            </a>{" "}
            has a starting package at $150.
          </p>

          <p>
            Code is becoming free. Distribution still isn&apos;t. I wanted a
            smaller starting point for builders just trying to find their first
            users.
          </p>

          <p>
            So I&apos;m building{" "}
            <span className="founder-inline-brand">
              <span aria-hidden="true" className="founder-brand-mark">JR</span>
              JustReddit
            </span>
            . Brands fund a brief. Reddit creators deliver placements in their
            own voice and tell the thread they are working with the brand.
          </p>

          <p>I wanted three things:</p>

          <ol className="founder-principles">
            <li>
              <strong>Affordable.</strong> $50 for two placements. No retainer or monthly minimum.
            </li>
            <li>
              <strong>Human.</strong> Real creators, their own accounts and words.
              Disclosed partnerships that respect community rules.
            </li>
            <li>
              <strong>Fair.</strong> Brands are charged when a placement goes live. Creators keep 95% and get paid only after 48 hours live — with an automatic refund if a placement is removed sooner.
            </li>
          </ol>

          <p>
            I&apos;m building products too. I want good work to get seen.
            {" "}That&apos;s why this matters to me.
          </p>

          <a
            href={profileUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="founder-follow"
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" className="h-3.5 w-3.5 fill-current">
              <path d="M18.9 2H22l-6.8 7.8L23.2 22h-6.3L12 14.6 5.5 22H2.3l8.2-9.4L.8 2h6.5l4.5 6.7L18.9 2Zm-1.1 18h1.7L6.3 3.9H4.5L17.8 20Z" />
            </svg>
            @not_rahul_
            <span aria-hidden="true">↗</span>
          </a>
        </div>
      </div>
    </section>
  );
}
