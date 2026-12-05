import { PlacementComment } from "@/components/FirstPlacements";

export function PaymentTerms() {
  return (
    <section id="payment" aria-labelledby="payment-heading" className="border-t border-border">
      <div className="mx-auto w-full max-w-[1164px] px-5 py-20 sm:px-8 sm:py-24">
        <h2 id="payment-heading" className="max-w-[720px] font-serif text-4xl tracking-tight sm:text-5xl">
          If it gets removed, you don&apos;t pay for it.
        </h2>

        <div className="payment-rows">
          <article className="payment-row" aria-labelledby="payment-pay-heading">
            <div className="payment-row-copy">
              <p className="payment-row-label">Pay</p>
              <h3 id="payment-pay-heading" className="font-serif">You pay before we start.</h3>
              <p className="payment-row-body">$50 for two placements, $100 for five. Nothing is charged mid-way.</p>
            </div>
            <figure className="payment-checkout" aria-label="Illustrative checkout for two placements">
              <div className="payment-checkout-item">
                <div><p>Starter</p><p>2 placements</p></div>
                <strong>$50</strong>
              </div>
              <div className="payment-checkout-total"><span>Total</span><strong>$50</strong></div>
              <div className="payment-checkout-pay" aria-hidden="true">Pay $50</div>
            </figure>
          </article>

          <article className="payment-row payment-row-reversed" aria-labelledby="payment-post-heading">
            <div className="payment-row-copy">
              <p className="payment-row-label">Post</p>
              <h3 id="payment-post-heading" className="font-serif">A creator answers in the thread.</h3>
              <p className="payment-row-body">In their own words, with the partnership disclosed on the first line.</p>
            </div>
            <div className="payment-comment-preview" aria-label="Preview of a disclosed creator comment">
              <PlacementComment disclosureFirst highlightDisclosure />
            </div>
          </article>

          <article className="payment-row" aria-labelledby="payment-check-heading">
            <div className="payment-row-copy">
              <p className="payment-row-label">Check</p>
              <h3 id="payment-check-heading" className="font-serif">The creator is paid 48 hours later.</h3>
              <p className="payment-row-body">If the comment is gone by then, that placement comes back to you in full.</p>
            </div>
            <div className="payment-outcomes" role="group" aria-label="Placement outcomes after 48 hours">
              <div className="payment-outcome">
                <p className="payment-outcome-status">Still up at 48h</p>
                <div className="payment-comment-lines" aria-hidden="true"><span /><span /><span /></div>
                <p className="payment-outcome-result">Creator paid <strong>95%</strong></p>
              </div>
              <div className="payment-outcome payment-outcome-removed">
                <p className="payment-outcome-status"><s>Removed</s></p>
                <div className="payment-comment-lines" aria-hidden="true"><span /><span /><span /></div>
                <p className="payment-outcome-result">Placement refunded in full</p>
              </div>
            </div>
          </article>
        </div>

        <p className="mt-16 text-sm leading-relaxed text-muted-dim">Full refund inside 48 hours. No exceptions.</p>
      </div>
    </section>
  );
}
