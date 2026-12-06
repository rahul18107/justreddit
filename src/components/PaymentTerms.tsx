import { PlacementComment, RedditActions } from "@/components/FirstPlacements";
import { RedditAvatar } from "./RedditAvatar";
import "./PaymentCheck.css";

const reviewTitle = "Used [BRAND] for [X months] for [use case]. Honest thoughts, including what I didn't like (affiliate disclosure inside)";
const reviewParagraphs = [
  "I keep seeing people ask here whether [BRAND] is worth it, so I figured I'd write down my experience after using it for about [X months] for [specific use case].",
  "Short version: it's good if you [type of person], but probably not worth it if you [type of person].",
  "What I liked most was [specific thing #1, with a real detail or number]. [Specific thing #2] also made a real difference for me, and [specific thing #3] was a nice surprise because I didn't expect it going in.",
  "It's not perfect though. [Real downside #1] bothered me the most, and [real downside #2] took some getting used to. I also found [something that annoyed you], which might not matter to you but is worth knowing about.",
  "If you [situation], I'd honestly look at [ALTERNATIVE] instead. It's [cheaper / simpler / better at X] and I don't get anything from recommending it.",
];

function CheckRedditPost({ removed }: { removed: boolean }) {
  const titleId = removed ? "check-removed-post-title" : "check-live-post-title";

  return (
    <article className={`payment-check-card${removed ? " payment-check-removed" : ""}`} aria-label={removed ? "Removed Reddit post" : "Live Reddit post"}>
      <div className="payment-check-post" tabIndex={0} role="region" aria-labelledby={titleId}>
        <header className="payment-check-post-header">
          <RedditAvatar kind="community" className="payment-check-community-avatar" />
          <div className="payment-check-post-meta">
            <p><strong>r/SaaS</strong><span> · 3 hr ago</span></p>
            <p className="reddit-author-meta"><RedditAvatar kind="creator" className="reddit-inline-author-avatar" />u/quiet_ledger</p>
          </div>
          <span className="payment-check-more" aria-hidden="true">•••</span>
        </header>
        <h4 id={titleId} className="payment-check-post-title">{removed ? "[Removed by Reddit]" : reviewTitle}</h4>
        {removed ? (
          <div className="payment-check-removal-notice">
            <span className="payment-check-removal-symbol" aria-hidden="true" />
            <p>Sorry, this post was removed by Reddit.</p>
          </div>
        ) : (
          <div className="payment-check-post-body">{reviewParagraphs.map(paragraph => <p key={paragraph}>{paragraph}</p>)}</div>
        )}
      </div>
      <div className="payment-check-post-actions"><RedditActions /></div>
      <footer className="payment-check-footer">
        <RedditAvatar kind="creator" className="payment-check-avatar" />
        <span className="payment-check-username">u/quiet_ledger</span>
        <span className="payment-check-state">{removed ? "Removed · refunded in full" : "Live · creator paid 95%"}</span>
      </footer>
    </article>
  );
}

export function PaymentTerms() {
  return (
    <section id="payment" aria-labelledby="payment-heading">
      <div className="mx-auto w-full max-w-[1164px] px-5 py-20 sm:px-8 sm:py-24">
        <h2 id="payment-heading" className="max-w-[720px] font-heading text-4xl tracking-tight sm:text-5xl">
          If it gets removed, you don&apos;t pay for it.
        </h2>

        <div className="payment-rows">
          <article className="payment-row" aria-labelledby="payment-pay-heading">
            <div className="payment-row-copy">
              <p className="payment-row-label">Pay</p>
              <h3 id="payment-pay-heading" className="font-heading">You pay before we start.</h3>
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
              <h3 id="payment-post-heading" className="font-heading">A creator answers in the thread.</h3>
              <p className="payment-row-body">In their own words, with the partnership disclosed at the end.</p>
            </div>
            <div className="payment-comment-preview" aria-label="Preview of a disclosed creator comment">
              <PlacementComment highlightDisclosure>
                <p>I kept losing what we&apos;d agreed on sales calls, then wasting time rewriting notes.</p>
                <p>I use XOOZ to record the call and search the account name afterwards. That way I can go back to what was actually said instead of guessing.</p>
              </PlacementComment>
            </div>
          </article>

          <article className="payment-row payment-check-row" aria-labelledby="payment-check-heading">
            <div className="payment-row-copy">
              <p className="payment-row-label">Check</p>
              <h3 id="payment-check-heading" className="font-heading">The creator is paid 48 hours later.</h3>
              <p className="payment-row-body">If the comment is gone by then, that placement comes back to you in full.</p>
            </div>
            <div className="payment-check-preview">
              <div className="payment-check-grid" role="group" aria-label="Placement outcomes after 48 hours">
                <CheckRedditPost removed={false} />
                <CheckRedditPost removed />
              </div>
              <p className="payment-check-note">Full refund inside 48 hours. No exceptions.</p>
            </div>
          </article>
        </div>

      </div>
    </section>
  );
}
