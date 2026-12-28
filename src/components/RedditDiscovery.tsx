"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { CreatorCriteria } from "./CreatorCriteria";
import type { CreatorProfile, DiscoveryJobView, SearchResults, WebsitePreview } from "@/lib/discovery";
import { CONVERSATION_CATEGORY_LABELS, QUERY_CATEGORY_LABELS, type DiscoveryQuery } from "@/lib/discovery";
import "./RedditDiscovery.css";

async function previewRequest<T>(path: string, body: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api/discover/${path}`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body), signal: AbortSignal.timeout(65000),
    });
  } catch { throw new Error("We couldn’t finish the preview. Check your connection and try again."); }
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new Error(data?.error || "The preview is temporarily unavailable. Please try again.");
  return data;
}

function Arrow() {
  return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6" /></svg>;
}

function Status({ children }: { children: React.ReactNode }) {
  return <p className="discovery-status" role="status"><span className="discovery-spinner" aria-hidden="true" />{children}</p>;
}

function QueryPlanDetails({ queries, children }: { queries: (DiscoveryQuery & { selected?: boolean })[]; children?: React.ReactNode }) {
  const [type, setType] = useState("all");
  const typeId = useId();
  const categories = [...new Set(queries.map(query => query.category))];
  const visibleCategories = categories.filter(category => type === "all" || type === category);
  const visibleCount = queries.filter(query => type === "all" || type === query.category).length;
  return <details className="discovery-sources discovery-query-plan">
    <summary>Search queries <span className="discovery-summary-count">{queries.length}</span></summary>
    {children}
    <div className="discovery-query-toolbar">
      <label htmlFor={typeId}>Search type
        <select id={typeId} value={type} onChange={event => setType(event.target.value)}>
          <option value="all">All search types</option>
          {categories.map(category => <option key={category} value={category}>{QUERY_CATEGORY_LABELS[category] || category}</option>)}
        </select>
      </label>
      <span role="status">{visibleCount} of {queries.length} queries</span>
    </div>
    {visibleCount > 6 && <p className="discovery-query-scroll-hint">Scroll the list to see all search queries.</p>}
    <div className="discovery-query-list" tabIndex={0} role="region" aria-label="Search queries by type">
      {visibleCategories.map(category => <section className="discovery-query-group" key={category}>
        <h3>{QUERY_CATEGORY_LABELS[category] || category}<span>{queries.filter(query => query.category === category).length}</span></h3>
        <ul>{queries.filter(query => query.category === category).map(query => <li key={query.text}>
          <p className="discovery-query-text">{query.text}</p>
          {query.strategy === "broader" && <p className="discovery-query-reason">Broader category search</p>}
        </li>)}</ul>
      </section>)}
    </div>
  </details>;
}

function dateLabel(value: string | null) {
  return value ? new Date(value).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }) : "Unavailable";
}

function metric(value: number | null) {
  return value === null ? "—" : value.toLocaleString("en-US");
}

export function RedditDiscovery({ role }: { role: "brand" | "creator" }) {
  const [website, setWebsite] = useState("");
  const [preview, setPreview] = useState<WebsitePreview | null>(null);
  const [topics, setTopics] = useState("");
  const [window, setWindow] = useState("this-month");
  const [brandBusy, setBrandBusy] = useState<"website" | "posts" | null>(null);
  const [brandError, setBrandError] = useState("");
  const [results, setResults] = useState<SearchResults | null>(null);
  const [jobProgress, setJobProgress] = useState<DiscoveryJobView | null>(null);
  const searchVersion = useRef(0);
  useEffect(() => () => { searchVersion.current++; }, []);
  const [username, setUsername] = useState("");
  const [creatorBusy, setCreatorBusy] = useState(false);
  const [creatorError, setCreatorError] = useState("");
  const [profile, setProfile] = useState<CreatorProfile | null>(null);
  const [filters, setFilters] = useState({ fit: "0", type: "all", opportunity: "all", recency: "all", after: 0 });
  const visiblePosts = (results?.posts || []).filter(post =>
    (post.audienceFitScore ?? 0) >= Number(filters.fit) &&
    (filters.type === "all" || post.conversationCategory === filters.type) &&
    (filters.opportunity === "all" || (post.participationOpportunityScore !== undefined && (filters.opportunity === "low" ? post.participationOpportunityScore < 40 : post.participationOpportunityScore >= Number(filters.opportunity)))) &&
    (!filters.after || Boolean(post.postedAt && Date.parse(post.postedAt) >= filters.after)));

  async function inspectWebsite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    searchVersion.current++;
    setBrandBusy("website"); setBrandError(""); setPreview(null); setResults(null); setJobProgress(null);
    setFilters({ fit: "0", type: "all", opportunity: "all", recency: "all", after: 0 });
    try {
      const data = await previewRequest<{ preview: WebsitePreview }>("website", { website });
      setPreview(data.preview);
      setTopics(data.preview.topics.join(", "));
    } catch (error) { setBrandError(error instanceof Error ? error.message : "We couldn’t read this website."); }
    finally { setBrandBusy(null); }
  }

  async function confirmBrand(event: FormEvent<HTMLFormElement> | null, resumeId?: string) {
    event?.preventDefault();
    setBrandError("");
    const selected = topics.split(",").map(topic => topic.trim()).filter(Boolean);
    if (!selected.length || selected.length > 3) { setBrandError("Enter one to three topics, separated by commas."); return; }
    setBrandBusy("posts");
    if (!resumeId) { setResults(null); setJobProgress(null); }
    const version = ++searchVersion.current;
    try {
      const started = resumeId
        ? await previewRequest<DiscoveryJobView>(`jobs/${resumeId}`, { resume: true })
        : await previewRequest<DiscoveryJobView | SearchResults>("posts", { confirmed: true, website, topics: selected, window });
      if (!("jobId" in started)) { setResults(started); return; }
      let job = started;
      const deadline = Date.now() + 65000;
      while (version === searchVersion.current) {
        setJobProgress(job);
        setResults(job.results);
        if (job.status !== "running") {
          if (job.status === "unavailable") setBrandError("Reddit couldn’t complete this search. Please try different terms or try again later.");
          break;
        }
        if (Date.now() > deadline) throw new Error("The one-minute preview has ended. Results already collected are preserved; retry to reuse cached searches.");
        await new Promise(resolve => setTimeout(resolve, job.nextPollMs));
        if (version !== searchVersion.current) break;
        let next: DiscoveryJobView | null = null;
        for (let attempt = 0; attempt < 3 && !next; attempt++) {
          try { next = await previewRequest<DiscoveryJobView>(`jobs/${job.jobId}`, {}); }
          catch (error) {
            // Read the persisted job after a lost response before advancing it again.
            const restored = await fetch(`/api/discover/jobs/${job.jobId}`, { cache: "no-store", signal: AbortSignal.timeout(10000) }).then(response => response.ok ? response.json() as Promise<DiscoveryJobView> : null).catch(() => null);
            if (restored) { next = restored; break; }
            if (attempt === 2) throw error;
            await new Promise(resolve => setTimeout(resolve, 1000 * 2 ** attempt));
          }
        }
        job = next!;
      }
    }
    catch (error) { setBrandError(error instanceof Error ? error.message : "We couldn’t find Reddit posts."); }
    finally { setBrandBusy(null); }
  }

  async function inspectCreator(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCreatorBusy(true); setCreatorError(""); setProfile(null);
    try {
      const data = await previewRequest<{ profile: CreatorProfile }>("creator", { username });
      setProfile(data.profile);
    } catch (error) { setCreatorError(error instanceof Error ? error.message : "We couldn’t find this profile."); }
    finally { setCreatorBusy(false); }
  }

  return (
    <section id="discover" className={`discovery-section discovery-page discovery-page-${role} relative scroll-mt-20`} aria-labelledby="discovery-heading">
      <div aria-hidden="true" className="dot-grid pointer-events-none absolute inset-x-0 top-0 h-[560px] opacity-40 [mask-image:linear-gradient(to_bottom,black,transparent)]" />
      <div className="relative mx-auto max-w-6xl px-5 py-12 sm:px-8 sm:py-20">
        <div className="discovery-grid">
          <header className="discovery-heading">
            <p className="discovery-eyebrow">{role === "brand" ? "Reddit brand monitoring" : "For creators"}</p>
            <h1 id="discovery-heading" className="font-heading">{role === "brand" ? "Find Conversations About Your Brand on Reddit" : "See your numbers."}</h1>
            <p>{role === "brand" ? "Discover Reddit brand mentions, product recommendations and competitor comparisons—even when a relevant discussion never names your product." : "Your public Reddit profile."}</p>
          </header>

          <div className="discovery-tool">
          {role === "brand" && <article className="discovery-card" aria-labelledby="brand-discovery-title" aria-busy={Boolean(brandBusy)}>
            <div className="discovery-card-top"><span>01</span><span className="discovery-free">Free preview</span></div>
            <h2 id="brand-discovery-title">Discover Reddit Discussions About Your Brand</h2>
            <p className="discovery-intro">Start with your website or domain. Review your product profile, then use this Reddit thread finder to search public posts about your product and the problems it solves.</p>
            <form onSubmit={inspectWebsite} className="discovery-form">
              <label htmlFor="discovery-website">Website</label>
              <div className="discovery-input-row">
                <input id="discovery-website" name="website" type="text" inputMode="url" autoComplete="url" placeholder="yourbrand.com" value={website} maxLength={2048} required disabled={Boolean(brandBusy)} aria-describedby={brandError ? "brand-discovery-error" : "brand-discovery-note"} onChange={event => { setWebsite(event.target.value); setPreview(null); setResults(null); setBrandError(""); }} />
                <button type="submit" disabled={Boolean(brandBusy) || !website.trim()} aria-label="Read website">{brandBusy === "website" ? "Reading…" : "Read website"}<Arrow /></button>
              </div>
              <p id="brand-discovery-note" className="discovery-note">Public pages only. Searches run when you request them.</p>
            </form>

            {brandBusy === "website" && <Status>Understanding your product and preparing search queries…</Status>}

            {preview && <form className="discovery-review" onSubmit={confirmBrand}>
              <div className="discovery-review-label"><span className="discovery-check" aria-hidden="true">✓</span> Here’s what we found</div>
              <h3>{preview.name}</h3>
              <p className="discovery-summary">{preview.description}</p>
              {preview.product.audiences.length > 0 && <p className="discovery-audience-summary"><span>Audience</span>{preview.product.audiences.join(", ")}</p>}
              <details className="discovery-sources discovery-website-details"><summary>Website details</summary>
              {preview.product && <dl className="discovery-product-details">
                <div><dt>Product</dt><dd>{preview.product.name} <span>· {preview.product.domain}</span></dd></div>
                <div><dt>Business type</dt><dd>{preview.product.businessTypeLabel || preview.product.businessType || "Unknown"}</dd></div>
                {(preview.product.category || preview.product.industry) && <div><dt>Category / industry</dt><dd>{[preview.product.category, preview.product.industry].filter(Boolean).join(" · ")}</dd></div>}
                {preview.product.purpose && <div><dt>Main purpose</dt><dd>{preview.product.purpose}</dd></div>}
                {preview.product.classificationConfidence !== undefined && <div><dt>Classification confidence</dt><dd>{Math.round(preview.product.classificationConfidence * 100)}%</dd></div>}
                {preview.product.features.length > 0 && <div><dt>Product details found</dt><dd>{preview.product.features.slice(0, 5).join(" · ")}</dd></div>}
                {preview.product.audiences.length > 0 && <div><dt>Built for</dt><dd>{preview.product.audiences.join(", ")}</dd></div>}
                {Boolean(preview.product.problems?.length) && <div><dt>Problems solved</dt><dd>{preview.product.problems?.slice(0, 3).join(" · ")}</dd></div>}
              </dl>}
              {preview.product.aiUnderstanding && <p className="discovery-note" role="status">{preview.product.aiUnderstanding.reason}</p>}
              {preview.headings.length > 0 && <details className="discovery-sources"><summary>Website highlights &amp; sources</summary>
                <ul>{(preview.product?.evidence.length ? preview.product.evidence.slice(0, 4).map(item => item.text) : preview.headings).map((heading, index) => <li key={`${index}-${heading}`}>{heading}</li>)}</ul>
                {preview.pages.map(page => <a key={page} href={page} target="_blank" rel="noopener noreferrer">{new URL(page).hostname}{new URL(page).pathname} ↗</a>)}
              </details>}
              {preview.product.audienceDiscovery && <details className="discovery-sources"><summary>Audience ecosystem behind these searches</summary>
                <p>These are website-based audience hypotheses for finding relevant discussions, recommendations, and shared experiences.</p>
                <p><strong>Audience:</strong> {preview.product.audienceDiscovery.audiences.join(" · ") || "Not established"}</p>
                <p><strong>Goals:</strong> {preview.product.audienceDiscovery.goals.join(" · ")}</p>
                <p><strong>Adjacent interests:</strong> {preview.product.audienceDiscovery.adjacentInterests?.join(" · ") || "Not established"}</p>
                <p><strong>Ecosystem:</strong> {preview.product.audienceDiscovery.ecosystem?.join(" · ") || "Not established"}</p>
                <p><strong>Activities:</strong> {preview.product.audienceDiscovery.activities?.join(" · ") || "Not established"}</p>
                <p><strong>Conversations:</strong> {preview.product.audienceDiscovery.conversationTypes?.join(" · ") || "Not established"}</p>
              </details>}
              </details>
              <QueryPlanDetails queries={results?.queryPlan || preview.product?.queryPlan || []}>
                <div className="discovery-query-editor">
                  <label htmlFor="discovery-topics">Starting searches</label>
                  <textarea id="discovery-topics" rows={3} value={topics} onChange={event => { setTopics(event.target.value); setResults(null); }} maxLength={220} disabled={Boolean(brandBusy)} aria-describedby="discovery-topics-note" />
                  <p id="discovery-topics-note" className="discovery-note">Edit up to three, separated by commas.</p>
                </div>
              </QueryPlanDetails>
              <label htmlFor="discovery-window">Posted within</label>
              <select id="discovery-window" value={window} disabled={Boolean(brandBusy)} onChange={event => { setWindow(event.target.value); setResults(null); }}>
                <option value="this-week">Past week</option><option value="this-month">Past month</option>
              </select>
              <button className="discovery-primary" type="submit" disabled={Boolean(brandBusy)}>{brandBusy === "posts" ? "Searching Reddit…" : "Find Reddit posts"}<Arrow /></button>
            </form>}
            {brandBusy === "posts" && <div className="discovery-progress" aria-live="polite">
              <Status>{jobProgress?.message || "Generating Reddit search queries."}</Status>
              <p className="discovery-note">Usually under a minute.{jobProgress && ` ${jobProgress.queriesCompleted} of ${jobProgress.queriesPlanned} searches checked.`}</p>
            </div>}
            {brandError && <p id="brand-discovery-error" className="discovery-error" role="alert">{brandError}</p>}
          </article>}

          {role === "creator" && <article className="discovery-card discovery-creator" aria-labelledby="creator-discovery-title" aria-busy={creatorBusy}>
            <div className="discovery-card-top"><span>02</span><span className="discovery-free">Free preview</span></div>
            <h2 id="creator-discovery-title">Start with your username.</h2>
            <p className="discovery-intro">Your karma, posts, and account age.</p>
            <CreatorCriteria showProfileLink={false} className="mt-5" />
            <form id="creator-profile-check" className="discovery-form scroll-mt-24" onSubmit={inspectCreator}>
              <label htmlFor="discovery-username">Reddit username</label>
              <div className="discovery-input-row">
                <input id="discovery-username" name="username" type="text" autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="u/yourname" value={username} maxLength={200} required disabled={creatorBusy} aria-describedby={creatorError ? "creator-discovery-error" : "creator-discovery-note"} onChange={event => { setUsername(event.target.value); setProfile(null); setCreatorError(""); }} />
                <button type="submit" disabled={creatorBusy || !username.trim()} aria-label="Check your Reddit profile">{creatorBusy ? "Looking…" : "Check profile"}<Arrow /></button>
              </div>
              <p id="creator-discovery-note" className="discovery-note">Public info only.</p>
            </form>
            {creatorBusy && <Status>Looking up your public Reddit profile…</Status>}
            {creatorError && <p id="creator-discovery-error" className="discovery-error" role="alert">{creatorError}</p>}
            {profile && <div className="discovery-profile" role="region" aria-label="Your Reddit profile preview" tabIndex={-1}>
              <div className="discovery-profile-heading"><span className="discovery-avatar" aria-hidden="true">u/</span><div><h3>{profile.displayName || profile.handle}</h3><a href={profile.url} target="_blank" rel="noopener noreferrer">u/{profile.handle} ↗</a></div></div>
              {profile.bio && <p className="discovery-bio">{profile.bio}</p>}
              <dl className="discovery-metrics">
                <div><dt>Total karma</dt><dd>{metric(profile.totalKarma)}</dd></div>
                <div><dt>Post karma</dt><dd>{metric(profile.postKarma)}</dd></div>
                <div><dt>Comment karma</dt><dd>{metric(profile.commentKarma)}</dd></div>
                <div><dt>Posts</dt><dd>{metric(profile.posts)}</dd></div>
              </dl>
              <p className="discovery-joined">On Reddit since <strong>{dateLabel(profile.joinedAt)}</strong></p>
              <p className="discovery-note">Public snapshot. A dash means unavailable.</p>
              <Link href="/?role=creator#waitlist" className="discovery-primary">Join as a creator <Arrow /></Link>
            </div>}
            {!profile && !creatorBusy && <div className="discovery-creator-footer"><span aria-hidden="true">↗</span><p>Built a reputation?<br /><strong>Make it count.</strong></p></div>}
          </article>}
          </div>
        </div>

        {role === "brand" && results && <div className="discovery-results" role="region" aria-labelledby="discovery-results-heading">
          <header><h2 id="discovery-results-heading">Conversations your audience is having.</h2><span className="discovery-result-count">{visiblePosts.length} of {results.posts.length} posts</span></header>
          {!results.posts.length && <p className="discovery-results-note">{jobProgress?.status === "paused" ? "Some searches are still pending. Check results to continue." : brandBusy === "posts" ? "Conversations appear as searches finish." : (results.queriesFailed || 0) > 0 ? (results.queriesSucceeded || 0) > 0 ? "Completed searches found no matches. Some searches could not finish." : "Searches could not complete. Please try again." : "No matching conversations found. Try different searches or a wider time window."}</p>}
          {results.posts.some(post => post.discoveryScope === "broader") && <p className="discovery-note">Includes related conversations from broader category searches.</p>}
          {jobProgress?.canContinue && !brandBusy && <div className="discovery-continue">
            {results.posts.length > 0 && <p className="discovery-note">More searches are still pending.</p>}
            <button type="button" className="discovery-primary" onClick={() => void confirmBrand(null, jobProgress.jobId)}>Check results <Arrow /></button>
          </div>}
          {results.warnings.length > 0 && results.posts.length > 0 && <p className="discovery-note" role="status">Some searches could not finish. Available results are shown below.</p>}
          <details className="discovery-sources discovery-search-details"><summary>Search details</summary>
          {results.aiEvaluation ? <p className="discovery-note" role="status">{results.aiEvaluation.reason}</p> : results.analysisMode === "basic" && <p className="discovery-note">AI evaluation has not completed. These scores use basic website and topic matching.</p>}
          {results.queryStatuses && <>
            <p className="discovery-note" role="status">{results.queriesSucceeded || 0} queries succeeded · {results.queriesFailed || 0} failed · {results.queriesEmpty || 0} returned no matches{(results.queriesSkipped || 0) > 0 && ` · ${results.queriesSkipped} skipped`}</p>
            <ul>{results.queryStatuses.map(query => <li key={query.query}>{query.query} · {query.state}{["succeeded", "empty"].includes(query.state) && ` · ${query.resultCount} results`}{query.retryCount > 0 && ` · ${query.retryCount} retries`}{query.failureReason && ` · ${query.failureReason}`}</li>)}</ul>
          </>}
          {results.filteredCount > 0 && <p className="discovery-note">{results.filteredCount} unrelated {results.filteredCount === 1 ? "result" : "results"} filtered.</p>}
          {results.warnings.map(warning => <p className="discovery-warning" role="status" key={warning}>{warning}</p>)}
          </details>
          {results.posts.length > 0 && <details className="discovery-sources discovery-filter-options"><summary>Filter conversations</summary><div className="discovery-filters" aria-label="Filter audience conversations">
            <label>Audience fit<select value={filters.fit} onChange={event => setFilters({ ...filters, fit: event.target.value })}><option value="0">Any fit</option><option value="40">40 and above</option><option value="70">70 and above</option><option value="90">90 and above</option></select></label>
            <label>Conversation type<select value={filters.type} onChange={event => setFilters({ ...filters, type: event.target.value })}><option value="all">All conversations</option>{Object.entries(CONVERSATION_CATEGORY_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
            <label>Participation opportunity<select value={filters.opportunity} onChange={event => setFilters({ ...filters, opportunity: event.target.value })}><option value="all">Any opportunity</option><option value="40">40 and above</option><option value="60">60 and above</option><option value="low">Below 40 · observe</option></select></label>
            <label>Recency<select value={filters.recency} onChange={event => setFilters({ ...filters, recency: event.target.value, after: event.target.value === "all" ? 0 : Date.now() - Number(event.target.value) * 86400000 })}><option value="all">Any available date</option><option value="1">Past 24 hours</option><option value="7">Past week</option><option value="30">Past month</option></select></label>
          </div></details>}
          {results.posts.length > 0 && !visiblePosts.length && <p className="discovery-note" role="status">No conversations match these filters. Your retrieved results are preserved.</p>}
          <div className="discovery-posts">{visiblePosts.map(post => <article className="discovery-post" key={post.id}>
            <div className="discovery-post-meta"><span>r/{post.subreddit}</span><time dateTime={post.postedAt ?? undefined}>{post.postedAt ? dateLabel(post.postedAt) : "Date unavailable"}</time></div>
            <h3><a href={post.url} target="_blank" rel="noopener noreferrer">{post.title}<span aria-hidden="true"> ↗</span></a></h3>
            {post.text && <p className="discovery-post-text">{post.text}</p>}
            <dl className="discovery-audience-scores"><div><dt>Audience fit</dt><dd>{post.audienceFitScore === undefined ? "Pending" : `${post.audienceFitScore}/100`}</dd></div><div><dt>Participation opportunity</dt><dd>{post.participationOpportunityScore === undefined ? "Pending" : `${post.participationOpportunityScore}/100`}</dd></div></dl>
            <p className="discovery-note">{post.discoveryScope === "broader" && "Broader category result · "}{(post.evaluationMode === "local-ai" || post.evaluationMode === "cloudflare-ai") ? "AI evaluated" : "Basic estimate"}</p>
            <details className="discovery-sources discovery-match-details"><summary>Why this matches</summary>
            <div className="discovery-conversation-signals"><span>{post.conversationCategory ? CONVERSATION_CATEGORY_LABELS[post.conversationCategory] : "Category discussion"}</span>{post.brandMention && <span>Brand mentioned</span>}{post.buyerIntent && <span>Buyer intent</span>}</div>
            {(post.audienceFitReason || post.matchReason) && <p className="discovery-match-reason">{post.audienceFitReason || post.matchReason}</p>}
            {post.participationReason && <p className="discovery-note">{post.participationReason}</p>}
            {Boolean(post.crossposts?.length) && <details className="discovery-sources"><summary>Also shared in {post.crossposts!.length} {post.crossposts!.length === 1 ? "community" : "communities"}</summary>{post.crossposts!.map(reference => <a key={reference.id} href={reference.url} target="_blank" rel="noopener noreferrer">r/{reference.subreddit} ↗</a>)}</details>}
            <div className="discovery-post-topics">{post.topics.map(topic => <span key={topic}>{topic}</span>)}</div>
            </details>
            <footer><span>↑ {metric(post.score)} upvotes</span><span>{metric(post.comments)} comments</span>{post.author && <span className="discovery-post-author">u/{post.author}</span>}</footer>
          </article>)}</div>
          {results.posts.length > 0 && <div className="discovery-results-cta"><p>Found a relevant conversation?</p><Link href="/?role=brand#waitlist" className="discovery-primary">Join as a brand <Arrow /></Link></div>}
        </div>}
      </div>
    </section>
  );
}
