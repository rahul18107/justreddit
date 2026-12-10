import Image from "next/image";
import { BrandLogo } from "./BrandLogo";

const profileUrl = "https://x.com/not_rahul_";

export function FounderNote() {
  return (
    <section
      id="why-i-built-this"
      aria-labelledby="founder-heading"
      className="scroll-mt-16"
    >
      <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8 sm:py-28">
        <h2
          id="founder-heading"
          className="mb-10 font-heading text-4xl tracking-tight sm:mb-12 sm:text-5xl"
        >
          Why I built PaidReply
        </h2>

        <div className="text-[17px] leading-[1.85] text-[#b9b9b9] sm:text-xl">
            <p>
              Hey, I&apos;m{" "}
              <a href={profileUrl} target="_blank" rel="noopener noreferrer" aria-label="Rahul on X (opens in a new tab)" className="founder-person">
                <Image
                  src="/images/rahul-profile.png"
                  alt="Rahul, the builder of PaidReply"
                  width={46}
                  height={46}
                  sizes="46px"
                  className="founder-portrait"
                />
                <span>Rahul</span>
              </a>
              {". I built "}
              <a href="https://xooz.app" target="_blank" rel="noopener noreferrer" className="underline decoration-border-strong underline-offset-4 hover:decoration-foreground">
                Xooz
              </a>{" "}
              and other products, and I found that getting them in front of the right people was harder than building them.
            </p>

            <p className="mt-6">
              My first post promoting a brand on Reddit got me banned. I handled it irresponsibly, and that was my mistake. The experience taught me that promoting a product on Reddit means respecting the community and contributing something useful to the conversation.
            </p>

            <p className="mt-6">
              That&apos;s why I built PaidReply. It connects brands with creators who answer relevant questions in existing Reddit threads, in their own words and with every paid partnership disclosed.
            </p>

            <p className="mt-6">
              You can start with two placements for $50 to see whether these conversations are a useful way to introduce your product.
            </p>

            <a href={profileUrl} target="_blank" rel="noopener noreferrer" className="mt-6 inline-block text-[13px] leading-relaxed text-muted hover:text-foreground">
              @not_rahul_
            </a>
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-center gap-x-4 gap-y-3 pt-5 text-center text-xs font-bold leading-relaxed text-muted sm:mt-12">
          <span className="inline-flex items-center gap-2">
            <Image src="/images/verticality-mark.png" alt="Verticality logo" width={24} height={24} className="shrink-0 rounded-md object-contain" />
            <span>Verticality $1,500 monthly minimum.</span>
          </span>
          <span className="inline-flex items-center gap-2">
            <Image src="/images/needmylink-mark.png" alt="NeedMyLink logo" width={24} height={24} className="shrink-0 rounded-md object-contain" />
            <span>NeedMyLink from $150.</span>
          </span>
          <span className="inline-flex items-center gap-2">
            <BrandLogo size={24} />
            <span>PaidReply 2 placements for $50.</span>
          </span>
          <span>Prices checked 29 Nov 2026.</span>
        </div>
      </div>
    </section>
  );
}
