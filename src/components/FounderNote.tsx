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

        <div className="max-w-3xl text-[17px] leading-[1.85] text-[#b9b9b9] sm:text-xl">
            <p>
              Hey, I&apos;m{" "}
              <a href={profileUrl} target="_blank" rel="noopener noreferrer" aria-label="Rahul on X (opens in a new tab)" className="founder-person">
                <Image
                  src="/images/rahul-x-profile.jpg"
                  alt="Rahul, the builder of JustReddit"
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
            <p className="mt-2 text-xs leading-relaxed text-muted-dim">My own comments. Not a client&apos;s.</p>

            <p className="mt-6">Code is becoming free. Distribution still isn&apos;t.</p>

            <p className="mt-6">
              So here&apos;s a smaller starting point than the agencies offer. Real creators, live threads, every partnership disclosed, $50 to find out.
            </p>

            <a href={profileUrl} target="_blank" rel="noopener noreferrer" className="mt-6 inline-block text-[13px] leading-relaxed text-muted hover:text-foreground">
              @not_rahul_
            </a>
        </div>

        <p className="mt-10 border-t border-border pt-5 text-center text-xs leading-relaxed text-muted-dim sm:mt-12">
          Verticality $1,500 monthly minimum. NeedMyLink from $150. JustReddit 2 placements for $50. Prices checked 29 Nov 2026.
        </p>
      </div>
    </section>
  );
}
