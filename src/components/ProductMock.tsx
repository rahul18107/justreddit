const sampleCreators = [
  { handle: "u/samplecreator1", karma: "1k sample karma", subreddit: "r/SaaS" },
  { handle: "u/samplecreator2", karma: "2k sample karma", subreddit: "r/startups" },
];

export function ProductMock() {
  return (
    <figure className="relative mx-auto w-full max-w-3xl">
      <span className="mb-4 inline-flex rounded-full border border-border-strong px-3 py-1 text-[10px] font-medium tracking-[0.16em] text-muted">SAMPLE BRIEF</span>
      <div className="overflow-hidden rounded-2xl border border-border bg-surface shadow-[0_40px_80px_-40px_rgba(0,0,0,0.9)]">
        <div className="flex items-center gap-2 border-b border-border px-4 py-3">
          {[0, 1, 2].map((dot) => <span key={dot} className="h-2.5 w-2.5 rounded-full bg-border-strong" />)}
          <span className="ml-3 text-xs text-muted-dim">justreddit.com / briefs</span>
        </div>
        <div className="grid md:grid-cols-[1.2fr_0.8fr]">
          <div className="border-b border-border p-5 md:border-b-0 md:border-r md:p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs font-medium uppercase tracking-[0.14em] text-muted-dim">Sample brief</p>
              <span className="rounded-full border border-border px-2.5 py-0.5 text-[11px] text-muted">2 placements · $50</span>
            </div>
            <h3 className="font-serif text-2xl leading-snug">Answer relevant threads in r/SaaS &amp; r/startups</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted">Each creator delivers one placement in an existing thread and tells the thread they are working with the brand.</p>
            <div className="mt-5 space-y-3">
              {sampleCreators.map((creator) => (
                <div key={creator.handle} className="rounded-xl border border-border bg-background px-4 py-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="break-words text-sm">{creator.handle}</p>
                      <p className="mt-1 text-xs text-muted-dim">{creator.karma}</p>
                      <p className="mt-1 text-xs text-muted">{creator.subreddit} · 1 placement</p>
                    </div>
                    <span className="shrink-0 text-sm font-medium">95%</span>
                  </div>
                </div>
              ))}
            </div>
            <p className="mt-3 text-[11px] text-muted-dim">Creators keep 95% — paid only after the placement stays live 48 hours.</p>
          </div>
          <div className="flex flex-col justify-between bg-background p-5 md:p-6">
            <div>
              <p className="text-xs font-medium uppercase tracking-[0.14em] text-muted-dim">Creator share</p>
              <p className="mt-3 font-serif text-4xl">95%</p>
              <p className="mt-2 text-sm text-muted">Paid only if the placement stays live for 48 hours. Removed sooner → brand refund, no creator payout.</p>
            </div>
            <dl className="mt-8 space-y-3 text-xs text-muted">
              <div className="flex justify-between gap-3 border-t border-border pt-4"><dt>Brand starter pack</dt><dd>$50</dd></div>
              <div className="flex justify-between gap-3"><dt>Creator payout</dt><dd>After 48h live</dd></div>
            </dl>
          </div>
        </div>
      </div>
      <figcaption className="mt-5 text-center text-xs leading-relaxed text-muted-dim">Preview of a live brief. Creator posts from their own account and discloses the partnership.</figcaption>
    </figure>
  );
}
