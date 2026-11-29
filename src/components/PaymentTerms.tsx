const terms = [
  "Creators keep 95% of every placement. JustReddit keeps 5%.",
  "Creators are paid only after the placement stays live for 48 hours.",
  "Full refund to the brand if the comment is removed inside 48 hours.",
  "Every comment discloses the paid partnership. No retainer, no monthly minimum.",
];

export function PaymentTerms() {
  return (
    <section id="payment" aria-labelledby="payment-heading" className="border-t border-border">
      <div className="mx-auto grid max-w-6xl gap-8 px-5 py-16 sm:px-8 sm:py-20 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
        <h2 id="payment-heading" className="font-serif text-4xl tracking-tight sm:text-5xl">How payment works</h2>
        <ul className="divide-y divide-border border-y border-border">
          {terms.map((term, index) => (
            <li key={term} className="flex gap-4 py-5 text-sm leading-relaxed text-muted sm:text-base">
              <span aria-hidden="true" className="text-muted-dim">0{index + 1}</span><span>{term}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
