export function PlacementExample() {
  return (
    <section
      id="placement-example"
      aria-labelledby="placement-example-heading"
      className="border-t border-border"
    >
      <div className="mx-auto max-w-3xl px-5 py-16 sm:px-8 sm:py-20">
        <h2
          id="placement-example-heading"
          className="font-serif text-4xl tracking-tight sm:text-5xl"
        >
          What a placement looks like.
        </h2>

        <figure className="placement-example-card mt-10">
          <p className="mb-5 text-xs uppercase tracking-widest text-muted-dim">Illustrative example · not a delivered placement</p>
          <blockquote className="placement-example-comment">
            <p className="placement-example-disclosure">
              Disclosure: I&apos;m working with [BRAND] on this one. Everything below is my own take after using it.
            </p>
            <p className="mt-4 text-sm leading-relaxed text-muted sm:text-base">
              I tried it for a week on a side project. Setup was quick, and the part that mattered for me was getting
              into threads where people were already asking for this kind of tool — not dropping a link out of nowhere.
            </p>
          </blockquote>
          <figcaption className="sr-only">
            Example of a disclosed JustReddit placement comment.
          </figcaption>
        </figure>

        <ul className="mt-8 space-y-3 text-sm leading-relaxed text-muted">
          <li className="flex gap-3">
            <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-foreground" />
            Posted from the creator&apos;s own account
          </li>
          <li className="flex gap-3">
            <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-foreground" />
            In an existing thread where someone asked
          </li>
          <li className="flex gap-3">
            <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-foreground" />
            Brand account never posts
          </li>
        </ul>
      </div>
    </section>
  );
}
