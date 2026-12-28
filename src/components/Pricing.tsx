import { WaitlistLink } from "@/components/WaitlistLink";
import { CreatorCriteria } from "@/components/CreatorCriteria";
import { packs } from "@/lib/launch";
import "./PricingLayout.css";

export function Pricing() {
  return (
    <section id="pricing" aria-label="Placements for brands and creators" className="scroll-mt-20">
      <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8 sm:py-24">
        <div className="audience-bento">
          <article className="bento-card brand-bento">
            <h2 className="bento-role">Reddit marketing for brands</h2>
            <h3 className="font-heading">Be in the thread your buyer reads.</h3>
            <p className="bento-intro">Real accounts with history there. Live threads. Your account never posts.</p>

            <div className="tier-grid">
              {[packs.starter, packs.five].map(pack => (
                <div className="tier-card" key={pack.name}>
                  <span>{pack.name}</span>
                  <strong>${pack.price}</strong>
                  <span className="tier-detail">{pack.placements} placements</span>
                </div>
              ))}
            </div>
            <p className="placement-explainer">One comment in one live thread.</p>

            <WaitlistLink role="brand" className="pricing-cta">
              Get placements <span aria-hidden="true">&rarr;</span>
            </WaitlistLink>
          </article>

          <article className="bento-card creator-bento">
            <span className="founding-creator-badge">95% for posts. 80% for comments.</span>
            <h2 className="bento-role">For creators</h2>
            <h3 className="font-heading">Earn from the answers you write.</h3>
            <div className="earnings-display">95<span>%</span></div>
            <p className="earnings-caption">of each post · 80% of each comment</p>
            <p className="creator-standard-terms">Creators receive 95% of the placement price for posts and 80% for comments.</p>
            <div className="creator-metrics">
              <div><span>$0</span><small>to join</small></div>
              <div><small>Paid after</small><span>48h live</span></div>
            </div>

            <CreatorCriteria className="mb-6" />

            <WaitlistLink role="creator" className="pricing-cta pricing-cta-secondary">
              Become a creator <span aria-hidden="true">&rarr;</span>
            </WaitlistLink>
          </article>
        </div>
      </div>
    </section>
  );
}
