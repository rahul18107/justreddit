import Image from "next/image";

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
          className="mb-10 font-serif text-4xl tracking-tight sm:mb-12 sm:text-5xl"
        >
          Why I built PaidReply
        </h2>

        <div className="text-[17px] leading-[1.85] text-[#b9b9b9] sm:text-xl">
            <p>
              Hey, I&apos;m{" "}
              <a href={profileUrl} target="_blank" rel="noopener noreferrer" aria-label="Rahul on X (opens in a new tab)" className="founder-person">
                <Image
                  src="/images/rahul-x-profile.jpg"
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
              and other products. Building got easier. Getting noticed didn&apos;t.
            </p>

            <p className="mt-6">
              Last month I left three comments on Reddit. They pulled 10k views and more than 100 replies.
            </p>

            <p className="mt-6">
              My first post promoting a brand got me banned. I handled it irresponsibly, and that was my mistake. But the experience also showed me how powerful Reddit can be when you contribute responsibly.
            </p>

            <p className="mt-6">Code is becoming free. Distribution still isn&apos;t.</p>

            <p className="mt-6">
              So here&apos;s a smaller starting point than the agencies offer. Real creators, live threads, every partnership disclosed, $50 to find out.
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
            <span aria-hidden="true" className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-border-strong text-[9px] text-foreground">PR</span>
            <span>PaidReply 2 placements for $50.</span>
          </span>
          <span>Prices checked 29 Nov 2026.</span>
        </div>
      </div>
    </section>
  );
}
