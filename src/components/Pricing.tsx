import { WaitlistLink } from "@/components/WaitlistLink";
import { launch } from "@/lib/launch";

const money = (amount: number | null) => amount === null ? "To be announced" : `$${amount}`;

export function Pricing() {
  const packs = [
    { name: "Starter", quantity: "2 placements", price: "$50" },
    { name: "Pack of 5", quantity: "5 placements", price: money(launch.fivePlacementPrice) },
    {
      name: "Custom",
      quantity: launch.customMinimumPlacements === null
        ? "Placements in a subreddit of your choice"
        : `${launch.customMinimumPlacements}+ placements · your choice of subreddit`,
      price: launch.customStartingPrice === null ? "From: to be announced" : `From ${money(launch.customStartingPrice)}`,
    },
  ];

  return (
    <section id="pricing" aria-labelledby="pricing-heading" className="scroll-mt-16 border-t border-border">
      <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8 sm:py-20">
        <h2 id="pricing-heading" className="pricing-heading text-center font-serif tracking-tight">Pick a side to join.</h2>
        <p className="pricing-subtitle text-center text-muted">
          {launch.openingMonth ? `Both open in ${launch.openingMonth}.` : "Both open in a month to be announced."}
        </p>
        <p className="mx-auto mt-5 max-w-xl text-center text-sm leading-relaxed text-muted">
          A placement is one creator comment in one existing thread.
        </p>
        <div className="pricing-panel">
          <div className="pricing-brand" aria-labelledby="brand-pricing-heading">
            <h3 id="brand-pricing-heading" className="pricing-role-label">Brand</h3>
            <dl className="pricing-rows">
              {packs.map((pack) => (
                <div key={pack.name} className="pricing-row">
                  <dt><span className="pricing-pack-name">{pack.name}</span><span className="pricing-pack-quantity">{pack.quantity}</span></dt>
                  <dd className={pack.name === "Custom" ? "pricing-pending-price" : "pricing-pack-price"}>
                    {pack.name === "Custom" ? (
                      <button type="button" className="pricing-book-call" disabled title="Call booking coming soon">Book a call</button>
                    ) : pack.price}
                  </dd>
                </div>
              ))}
            </dl>
            <WaitlistLink role="brand" className="pricing-cta pricing-cta-secondary">Join the waitlist as a brand</WaitlistLink>
          </div>
          <div className="pricing-creator" aria-labelledby="creator-pricing-heading">
            <h3 id="creator-pricing-heading" className="pricing-role-label">Creator</h3>
            <p className="pricing-creator-share">Creators keep <span className="font-serif">95%</span></p>
            <p className="pricing-creator-cost"><span className="font-serif">$0</span> to join</p>
            <ul className="pricing-features">
              <li>Paid only after 48 hours live</li>
              <li>Choose your placements</li>
              <li>Use your own Reddit account</li>
              <li>Disclose every paid partnership</li>
            </ul>
            <WaitlistLink role="creator" className="pricing-cta">Join the waitlist as a creator</WaitlistLink>
          </div>
        </div>
      </div>
    </section>
  );
}
