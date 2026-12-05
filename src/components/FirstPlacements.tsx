import type { ReactNode } from "react";

function RedditIcon({ name }: { name: "up" | "down" | "comment" | "share" | "repost" | "search" | "award" }) {
  const paths = {
    up: "m12 3 8 9h-5v9H9v-9H4l8-9Z",
    down: "m12 21 8-9h-5V3H9v9H4l8 9Z",
    comment: "M21 11.5a9 9 0 0 1-9 9 10 10 0 0 1-4-.9L3 21l1.4-4.5A9 9 0 1 1 21 11.5Z",
    share: "m14 3 7 7-7 7v-5C8 12 5 15 3 20c0-9 4-13 11-13V3Z",
    repost: "m7 3-4 4 4 4M3 7h11a5 5 0 0 1 5 5m-2 9 4-4-4-4m4 4H10a5 5 0 0 1-5-5",
    search: "M21 21l-5-5M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0Z",
    award: "m7 14-3 6 4-1 2 3 2-6 2 6 2-3 4 1-3-6M18 9a6 6 0 1 1-12 0 6 6 0 0 1 12 0Z",
  };

  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]} /></svg>;
}

export function RedditActions({ comment = false }: { comment?: boolean }) {
  return (
    <div className={comment ? "reddit-comment-actions" : "reddit-post-actions"} aria-label={comment ? "Comment actions preview" : "Post actions preview"}>
      <span className="reddit-vote-control" aria-label={comment ? "1 upvote" : "14 upvotes"}><RedditIcon name="up" /><span>{comment ? "1" : "14"}</span><RedditIcon name="down" /></span>
      <span className="reddit-action-control" aria-label={comment ? "Reply" : "93 comments"}><RedditIcon name="comment" /><span>{comment ? "Reply" : "93"}</span></span>
      {comment ? <span className="reddit-action-control"><RedditIcon name="award" /><span>Award</span></span> : <span className="reddit-action-control" role="img" aria-label="Repost"><RedditIcon name="repost" /></span>}
      <span className="reddit-action-control"><RedditIcon name="share" /><span>Share</span></span>
      {comment && <span className="reddit-more" aria-hidden="true">•••</span>}
    </div>
  );
}

export function PlacementComment({ disclosureFirst = false, highlightDisclosure = false, children }: {
  disclosureFirst?: boolean;
  highlightDisclosure?: boolean;
  children?: ReactNode;
}) {
  const disclosure = (
    <p>{highlightDisclosure ? <span className="payment-disclosure">Disclosure</span> : "Disclosure"}: I&apos;m working with XOOZ on this one, and I do use it daily.</p>
  );

  return (
    <article className="reddit-placed-comment" aria-label="Comment by u/quiet_ledger">
      <div className="reddit-placed-comment-meta">
        <span className="reddit-comment-avatar" aria-hidden="true">
          <svg width="26" height="26" viewBox="0 0 32 32" fill="none"><path d="m16 10 2-6 6 2" stroke="currentColor" strokeWidth="1.5" /><circle cx="25" cy="6" r="2" fill="currentColor" /><circle cx="6" cy="17" r="3" fill="currentColor" /><circle cx="26" cy="17" r="3" fill="currentColor" /><ellipse cx="16" cy="19" rx="11" ry="8" fill="currentColor" /><circle cx="12" cy="18" r="1.5" fill="#3b3b3b" /><circle cx="20" cy="18" r="1.5" fill="#3b3b3b" /><path d="M12 23c2 1.5 6 1.5 8 0" stroke="#3b3b3b" strokeWidth="1.5" strokeLinecap="round" /></svg>
        </span>
        <strong>u/quiet_ledger</strong>
        <span>· 2 hr ago</span>
      </div>
      <div className="reddit-placed-comment-body">
        {disclosureFirst && disclosure}
        {children ?? <>
          <p>For sales calls I start recording before the call and search the account name after. Last week I pulled a March call back in about ten seconds, which is the bit I did not expect to care about.</p>
          <p>Ask me anything specific and I will answer honestly, including what it is bad at.</p>
        </>}
        {!disclosureFirst && disclosure}
      </div>
      <RedditActions comment />
    </article>
  );
}

export function FirstPlacements() {
  return (
    <figure className="mx-auto max-w-5xl" aria-label="Reddit thread with a disclosed comment placement">
      <div className="reddit-window">
        <div className="reddit-window-bar">
          <div className="reddit-window-dots" aria-hidden="true"><span /><span /><span /></div>
          <span className="reddit-window-address">reddit.com/r/SaaS</span>
          <span className="reddit-window-menu" aria-hidden="true">+</span>
        </div>

        <div className="reddit-thread" tabIndex={0} role="region" aria-label="Example Reddit thread">
          <article aria-labelledby="example-post-title">
            <div className="reddit-post-header">
              <span className="reddit-back" aria-hidden="true">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="m12 5-7 7 7 7M5 12h15" /></svg>
              </span>
              <span className="reddit-community-avatar" aria-hidden="true">r/</span>
              <div className="reddit-post-meta">
                <p><strong>r/SaaS</strong><span> · 3 hr ago</span></p>
                <p>u/tomasbuilds</p>
              </div>
              <span className="reddit-more" aria-hidden="true">•••</span>
            </div>

            <div className="reddit-post-content">
              <h2 id="example-post-title">What do you use to keep notes from sales calls?</h2>
              <div className="reddit-post-body">
                <p>I keep losing what was agreed on calls and rewriting it after.</p>
              </div>
              <RedditActions />
              <div className="reddit-conversation" aria-hidden="true">Join the conversation</div>
              <div className="reddit-comment-tools" aria-hidden="true">
                <span className="reddit-sort">Sort by: <strong>Best</strong><span className="reddit-chevron" /></span>
                <span className="reddit-search"><RedditIcon name="search" /><span>Search Comments</span></span>
              </div>
            </div>
          </article>

          <div className="reddit-comments">
            <PlacementComment />
          </div>
        </div>
      </div>
    </figure>
  );
}
