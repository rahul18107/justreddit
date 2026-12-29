"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { CreatorCriteria } from "./CreatorCriteria";
import type { CreatorProfile, DiscoveryJobView, SearchResults, WebsitePreview } from "@/lib/discovery";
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

function dateLabel(value: string | null) {
  return value ? new Date(value).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }) : "Unavailable";
}

function metric(value: number | null) {
  return value === null ? "—" : value.toLocaleString("en-US");
}

export function RedditDiscovery({ role }: { role: "brand" | "creator" }) {
  const [website, setWebsite] = useState("");
  const [brandBusy, setBrandBusy] = useState(false);
  const [brandError, setBrandError] = useState("");
  const [brandNotice, setBrandNotice] = useState("");
  const [results, setResults] = useState<SearchResults | null>(null);
  const searchVersion = useRef(0);
  const resultsRegion = useRef<HTMLDivElement>(null);
  useEffect(() => () => { searchVersion.current++; }, []);
  useEffect(() => {
    if (results && !brandBusy) resultsRegion.current?.focus({ preventScroll: true });
  }, [results, brandBusy]);
  const [username, setUsername] = useState("");
  const [creatorBusy, setCreatorBusy] = useState(false);
  const [creatorError, setCreatorError] = useState("");
  const [profile, setProfile] = useState<CreatorProfile | null>(null);

  async function searchBrand(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const version = ++searchVersion.current;
    const current = () => version === searchVersion.current;
    setBrandBusy(true); setBrandError(""); setBrandNotice(""); setResults(null);
    let latestResults: SearchResults | null = null;
    try {
      const { preview } = await previewRequest<{ preview: WebsitePreview }>("website", { website });
      if (!current()) return;
      const started = await previewRequest<DiscoveryJobView | SearchResults>("posts", {
        confirmed: true, website, topics: preview.topics, window: "this-month",
      });
      if (!current()) return;
      if (!("jobId" in started)) { setResults(started); return; }
      let job = started;
      let continuations = 0;
      let deadline = Date.now() + 65000;
      while (current()) {
        // Keep intermediate profiles, queries and scores out of the UI. Retain
        // the latest real posts so a lost response cannot erase successful work.
        latestResults = job.results;
        if (job.status !== "running") {
          if (job.canContinue && continuations < 2) {
            continuations++;
            job = await previewRequest<DiscoveryJobView>(`jobs/${job.jobId}`, { resume: true });
            deadline = Date.now() + 65000;
            continue;
          }
          if (job.status === "unavailable" || (job.status === "paused" && !job.results.posts.length)) {
            throw new Error("Reddit is taking longer than expected. Please try again shortly.");
          }
          setResults(job.results);
          if (job.results.posts.length && (job.status !== "complete" || job.results.warnings.length)) {
            setBrandNotice("Some conversations could not be checked. Available results are shown below.");
          }
          break;
        }
        if (Date.now() > deadline) throw new Error("Reddit is taking longer than expected. Please try again shortly.");
        await new Promise(resolve => setTimeout(resolve, job.nextPollMs));
        if (!current()) return;
        let next: DiscoveryJobView | null = null;
        for (let attempt = 0; attempt < 3 && !next && current(); attempt++) {
          try { next = await previewRequest<DiscoveryJobView>(`jobs/${job.jobId}`, {}); }
          catch (error) {
            // A lost response does not justify creating another provider search.
            const restored = await fetch(`/api/discover/jobs/${job.jobId}`, { cache: "no-store", signal: AbortSignal.timeout(10000) }).then(response => response.ok ? response.json() as Promise<DiscoveryJobView> : null).catch(() => null);
            if (restored) { next = restored; break; }
            if (attempt === 2) throw error;
            await new Promise(resolve => setTimeout(resolve, 1000 * 2 ** attempt));
          }
        }
        if (!current()) return;
        job = next!;
      }
    } catch (error) {
      if (!current()) return;
      if (latestResults?.posts.length) {
        setResults(latestResults);
        setBrandNotice("Some conversations could not be checked. Available results are shown below.");
      } else setBrandError(error instanceof Error ? error.message : "We couldn't find Reddit conversations. Please try again.");
    } finally { if (current()) setBrandBusy(false); }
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
          {role === "brand" && <article className="discovery-card" aria-labelledby="brand-discovery-title" aria-busy={brandBusy}>
            <h2 id="brand-discovery-title">Discover Reddit Discussions About Your Brand</h2>
            <p className="discovery-intro">Enter your website or domain. Our Reddit thread finder does the rest.</p>
            <form onSubmit={searchBrand} className="discovery-form">
              <label htmlFor="discovery-website">Website</label>
              <div className="discovery-input-row">
                <input id="discovery-website" name="website" type="text" inputMode="url" autoComplete="url" autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="yourbrand.com" value={website} maxLength={2048} required disabled={brandBusy} aria-describedby={brandError ? "brand-discovery-error" : "brand-discovery-note"} onChange={event => { setWebsite(event.target.value); setResults(null); setBrandError(""); setBrandNotice(""); }} />
                <button type="submit" disabled={brandBusy || !website.trim()}>{brandBusy ? "Searching…" : "Find Reddit posts"}<Arrow /></button>
              </div>
              <p id="brand-discovery-note" className="discovery-note">Public pages only. Searches run when you request them.</p>
            </form>
            {brandBusy && <Status>Finding relevant Reddit conversations…</Status>}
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

        {role === "brand" && results && !brandBusy && <div ref={resultsRegion} tabIndex={-1} className="discovery-results" role="region" aria-labelledby="discovery-results-heading">
          <header><h2 id="discovery-results-heading">Conversations your audience is having.</h2><span className="discovery-result-count">{results.posts.length} {results.posts.length === 1 ? "post" : "posts"}</span></header>
          {brandNotice && <p className="discovery-results-note" role="status">{brandNotice}</p>}
          {!results.posts.length && <p className="discovery-results-note" role="status">{(results.queriesFailed || 0) > 0 ? "Some conversations could not be checked. Please try again shortly." : "No relevant conversations found this time. Try another website or check back later."}</p>}
          <div className="discovery-posts">{results.posts.map(post => <article className="discovery-post" key={post.id}>
            <div className="discovery-post-meta"><span>r/{post.subreddit}</span>{post.postedAt && <time dateTime={post.postedAt}>{dateLabel(post.postedAt)}</time>}</div>
            <h3><a href={post.url} target="_blank" rel="noopener noreferrer">{post.title}<span aria-hidden="true"> ↗</span></a></h3>
            {post.text && <p className="discovery-post-text">{post.text}</p>}
            <footer>{post.score !== null && <span>↑ {metric(post.score)} upvotes</span>}{post.comments !== null && <span>{metric(post.comments)} comments</span>}</footer>
          </article>)}</div>
        </div>}
      </div>
    </section>
  );
}
