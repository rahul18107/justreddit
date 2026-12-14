# Audience Conversation Discovery

The existing brand tool runs `audience-conversations` mode. It finds where the
business's audience shares, discovers, builds, compares and discusses relevant
products and activities. Brand monitoring and buying intent remain separate
signals; neither is required for audience fit or used as a ranking bonus.

Specific searches now expand to broad category queries and, when available, a
known community feed if no useful results are found. See
[Reddit search fallbacks](reddit-search-fallbacks.md) for the current retrieval
strategy, indirect-match policy and live Mac apps validation.

## Pipeline

1. The existing crawler and evidence-backed business classifier read the website.
   Planning extends that profile with inferred adjacent interests, ecosystem,
   activities, conversation types, audiences and goals. These hypotheses remain
   distinct from verified website facts. Directories include people discovering
   resources and relevant makers sharing their work.
2. AI proposes approximately 18 compact searches across category discussions (3),
   recommendations/favourite tools (3), discovery (3), workflows (3), community
   and showcases (2), alternatives/comparisons (2), and brand (2). These are upper
   guides; unsupported categories are not padded. Validation rejects URL variants,
   navigation labels, dated claims, unrelated entities and duplicates.
3. The existing resumable Monid scheduler selects a diverse subset. The default
   six-search budget covers the six audience dimensions; brand discovery is
   available in the full plan and selected when budget permits. Query reasons,
   sources and selection states are inspectable. Execution reuses the preview
   plan. Versioned website/job caches invalidate the previous strategy.
4. Real posts are normalized and deduplicated. Promising missing bodies use the
   existing free endpoint when at least eight seconds of search budget remain.
   Optional comments/community feeds require `DISCOVERY_ENRICHMENT=true` and
   available time and call budget. Successful results survive partial failures,
   preview checkpoints and quota exhaustion. A slow preview can pause with pending
   receipts intact; the visitor can check results without duplicate submissions.
5. The configured Cloudflare or local Ollama model reads the audience ecosystem,
   source titles/bodies/comments and available community restrictions. It returns
   independent audience-fit and participation scores, separate explanations,
   conversation category and buyer-intent signal. Brand mentions are verified
   independently. Legacy single-score AI output is rejected. Missing, invalid or
   timed-out inference is explicitly labeled basic.
6. Ranking uses audience fit, then participation opportunity, then recency.
   Popularity, brand mentions and purchase intent do not override audience fit.
   High-fit, low-opportunity conversations stay visible. `relevance` is only an
   internal compatibility alias of audience fit, not a combined score.

## Scores and participation

- **Audience fit (0–100):** audience, category, interests, activities and use cases.
  Useful finds, favourite resources, showcases and neutral discussions can score
  highly without complaints, purchases or brand mentions.
- **Participation opportunity (0–100):** whether a useful contribution fits this
  specific discussion. Locked/archived posts score zero. Supplied rules restricting
  promotion cap opportunity at 20 and allow only non-promotional guidance.
- **Rules unknown:** the inspected Monid endpoints do not provide community rules.
  Permission is never invented. When rules are absent, opportunity is capped at
  60, the UI explicitly asks the user to check rules, and promotional suggestions
  are withheld. This is a conservative app policy. Verified rule retrieval has
  not been added through another API.
- **Signals:** direct brand mention and buyer intent are separate booleans.
  Nine conversation categories cover recommendations, discovery, category
  discussions, favourite resources, showcases, workflows, comparisons, direct
  mentions, and buyer intent.

Basic estimates are labeled and never claimed to understand semantics.
`DISCOVERY_MIN_AUDIENCE_FIT` optionally sets the backend threshold; otherwise
the existing `DISCOVERY_MIN_RELEVANCE` setting is respected. Default: 40.

## Live Monid schema inspection

Read-only inspection was performed before implementation with
`node --env-file=.env scripts/check-monid-contracts.mjs`. All four tools were
confirmed `sft`, POST, price zero:

| Endpoint | Inspected body | Behavior |
| --- | --- | --- |
| `/free/reddit/search` | `query`, `limit`, `postedWithin` | Up to 10; AND matches meaningful words; bodies and metrics may be null |
| `/free/reddit/subreddit-posts` | `subreddit`, `sort`, `limit`, `postedWithin` | Up to 25; hot/new/top; time window applies to top |
| `/free/reddit/post` | `post` | One post; body may be truncated at 1,000 characters |
| `/free/reddit/comments` | `post`, `limit` | First page, up to 25, thread order; text may be truncated |

Existing price inspection, allowlist, shared atomic quotas, concurrency,
backoff/Retry-After, receipt recovery and partial-result handling are preserved.
No paid endpoint or model was added.

The inspected summaries do not promise crosspost metadata. When responses include
`crosspost_parent`, `crosspost_parent_list` or equivalent parent ID/URL fields,
families merge even with different titles. Original data is preferred when
available; crosspost links are preserved without mixing votes, dates or comments
from different posts. Without relationship metadata, IDs, canonical URLs and
conservative content similarity remain available. Relationships are not invented.

## Interface and checks

Existing dark cards and layout remain. Results say “Conversations your audience
is having.” Cards show source title/snippet, subreddit, date, votes, comments,
category, both scores, explanations and independent brand/buyer indicators.
Filters combine audience fit, conversation type, opportunity and recency without
new requests. Unknown dates stay visible until a recency filter is applied.
Original Reddit URLs and known crosspost links remain accessible.

Regression coverage includes the user's five Mac examples plus a maker showcase,
Awwwards/design discussions, a project-management SaaS ecosystem, unrelated
negatives, independent scores, restricted/unknown participation, original-last
crossposts, quotas and partial failures. Synthetic titles never become live
results. The browser check covers all four filters, reset, missing dates,
crosspost links and desktop/mobile flows.

```powershell
node --test scripts/test-discovery.mjs scripts/test-waitlist.mjs
npm run lint
npm run build
# With the production server on localhost:3100 and Chrome installed:
node scripts/check-audience-browser.mjs
# Live website/model diagnostic, using the existing free AI allowance:
node --env-file=.env scripts/check-audience-discovery.mjs https://trymacapps.com https://awwwards.com https://supabase.com
```

The browser diagnostic accepts `CHROME_PATH`. Live output is written under
ignored `.data/audience-validation`; no credentials are printed.

## Captured live website/model validation — 13 December 2026

These plans came from the real pipeline. AI/basic sources are recorded explicitly. The conversation titles below are labeled synthetic evaluation fixtures, not claimed Reddit search results.

### TryMacApps

Website: https://www.trymacapps.com/. Planning: **ai**. Website understanding: **active**. Cloudflare AI analyzed the website and completed an independent review. Unsupported suggestions were removed during evidence validation.

Audience: Mac users seeking app recommendations; Indie developers showcasing work.

| Category | Generated query | Source | Selected |
| --- | --- | --- | --- |
| category | best mac apps for productivity | ai | Yes |
| category | mac apps for creative work | ai | No |
| category | mac apps for developers | ai | No |
| recommendation | favorite mac apps | ai | Yes |
| recommendation | mac apps you cant live without | ai | No |
| recommendation | Must have Mac apps | basic | No |
| discovery | cool mac apps | ai | Yes |
| discovery | underrated mac apps | ai | No |
| discovery | mac apps for students | ai | No |
| use-case | mac apps for note taking | ai | Yes |
| use-case | mac apps for project management | ai | No |
| use-case | mac apps for design | ai | No |
| community | showcase your mac apps | ai | Yes |
| community | Mac apps experiences | basic | No |
| competitor | Mac apps alternatives | basic | Yes |
| competitor | Must have Mac apps alternatives | basic | No |
| brand | TryMacApps review | ai | No |
| brand | TryMacApps | basic | No |

### Awwwards

Website: https://www.awwwards.com/. Planning: **basic**. Website understanding: **active**. Cloudflare AI analyzed the website and completed an independent review. Unsupported suggestions were removed during evidence validation.

Audience: Web designers; Developers; Creative agencies.

| Category | Generated query | Source | Selected |
| --- | --- | --- | --- |
| category | Design inspiration and discovery discussions | basic | Yes |
| category | Design awards discussions | basic | No |
| category | Designer and agency discovery discussions | basic | No |
| recommendation | Design inspiration and discovery | basic | Yes |
| recommendation | favourite Design inspiration and discovery | basic | No |
| recommendation | Design awards recommendations | basic | No |
| discovery | lesser known Design inspiration and discovery | basic | Yes |
| discovery | discover Design awards | basic | No |
| discovery | lesser known Design awards | basic | No |
| use-case | Website submissions | basic | Yes |
| use-case | Website inspiration | basic | No |
| use-case | Designer and agency discovery | basic | No |
| community | Design inspiration and discovery showcase | basic | Yes |
| community | Design inspiration and discovery experiences | basic | No |
| competitor | Design inspiration and discovery alternatives | basic | Yes |
| competitor | Design awards alternatives | basic | No |
| brand | Awwwards | basic | No |
| brand | Awwwards reviews | basic | No |

Synthetic semantic evaluation: **active**. Cloudflare AI evaluated 3 Reddit posts against the business profile.

| Synthetic title | Audience fit | Participation | Category |
| --- | --- | --- | --- |
| Share your favourite web design inspiration resources | 95 | 60 | favourite-tools |
| I built a portfolio website and would love design feedback | 90 | 60 | product-discovery |
| Creative agency website design workflow | 85 | 60 | workflow-discussions |

### Supabase

Website: https://supabase.com/. Planning: **basic**. Website understanding: **repaired**. AI analysis did not pass the independent review. The profile retains supported website facts.

Audience: Developers; creators.

| Category | Generated query | Source | Selected |
| --- | --- | --- | --- |
| category | Postgres database discussions | basic | Yes |
| category | vector embeddings discussions | basic | No |
| category | vector search discussions | basic | No |
| recommendation | Postgres database | basic | Yes |
| recommendation | vector embeddings | basic | No |
| recommendation | vector search | basic | No |
| discovery | discover Postgres database | basic | Yes |
| discovery | lesser known Postgres database | basic | No |
| discovery | discover vector embeddings | basic | No |
| use-case | realtime database | basic | Yes |
| use-case | edge functions | basic | No |
| use-case | Postgres database workflow | basic | No |
| community | Postgres database showcase | basic | Yes |
| community | Postgres database experiences | basic | No |
| competitor | Postgres database alternatives | basic | Yes |
| competitor | vector embeddings alternatives | basic | No |
| brand | Supabase | basic | No |
| brand | Supabase reviews | basic | No |

Synthetic semantic evaluation: **active**. Cloudflare AI evaluated 3 Reddit posts against the business profile.

| Synthetic title | Audience fit | Participation | Category |
| --- | --- | --- | --- |
| Favourite Postgres database tools | 95 | 60 | favourite-tools |
| Sharing realtime database workflows | 90 | 60 | workflow-discussions |
| I built a backend with user authentication | 85 | 60 | product-discovery |

The Awwwards and Supabase query-generation calls exceeded their bounded 15-second AI budget in these captures. The pipeline exposed basic query sources instead of claiming AI planning succeeded. Semantic AI evaluation subsequently succeeded for both. No timeouts were increased and no paid fallback was used.

## Live Reddit execution

The quota-guarded TryMacApps run completed using the real Monid free endpoints: 6 successful queries, 5 successful empty searches, 0 final query failures, 10 total submissions including retries/context retrieval, and 9 displayed conversations after filtering 2 unrelated candidates. Successful results survived confirmed provider failures and bounded retries.

AI status: **partial**. Cloudflare AI evaluated 8 of 11 posts. Other scores use basic matching. AI evaluation unavailable: the model returned no valid evaluations. Scores use basic matching. This is not claimed as complete AI coverage: the last three-item batch returned no valid evaluations and retained labeled basic estimates.

| Real Reddit source | Audience fit | Participation | Evaluation |
| --- | --- | --- | --- |
| [What are the best productivity apps for Mac, actually? I think it's 9 boring categories, not 80 apps](https://www.reddit.com/r/macstack/comments/1ydp5tk/) | 95 | 60 | cloudflare-ai |
| [I just released LibreReplace v0.3 - it builds complete free Mac app stacks to replace expensive software](https://www.reddit.com/r/macstack/comments/1y29c8o/) | 90 | 60 | cloudflare-ai |
| [ytms - a truly native macOS Youtube Music Client](https://www.reddit.com/r/macstack/comments/1yfo7g5/) | 85 | 60 | cloudflare-ai |

Participation scores in this run are capped at 60 because community rules were not supplied. No promotional permission was inferred.

Final verification: 75 automated tests passed; ESLint, TypeScript/production build, and the headless desktop/mobile browser check passed. Browser fixtures made zero provider calls. The separate live execution above used only the inspected free Monid endpoints.
