# Reddit discovery: free-first implementation

> Current product mode: [Audience Conversation Discovery](audience-conversation-discovery.md).
> The audience mode supersedes the earlier buyer/problem-focused planning and
> single relevance score described in the historical investigation below.

## What was causing empty results

The previous route executed three searches and required a fairly literal match
against product features. Monid search applies AND matching to non-common query
words; adding more words can remove relevant discussions. Search responses often
contain `text: null`, even for useful conversations. Treating that as an unrelated
post loses evidence that `/free/reddit/post` can provide. Brand words can also be
ambiguous: a real Fathom search returned vehicle, firmware, and film discussions,
not just the meeting product. Popularity did not establish relevance.

Finally, a Monid execution can return `202` with a `runId` and remain running
longer than a web request. Retrying the entire search wastes quota; interpreting
an unfinished run as an empty result conceals a provider problem. `COMPLETED`
also needs a separate `providerResponse.httpStatus` check: a provider-level 404
means no match, while 429 means a quota limit, even when the run completed.

Live investigation also confirmed that `POST /run` itself returns HTTP 404 for
a completed no-match execution. The adapter recognizes its completed envelope
instead of calling it a missing run. Actual missing `GET /runs/:id` receipts are
permanent failures and are never re-polled. ULID format, provider, endpoint and
available query metadata are checked before a receipt is reused. Uncertain
submissions use bounded read-only reconciliation, never a duplicate execution.
See [captured live query plans and validation](reddit-query-validation.md).

## Flow and endpoints

1. `POST /api/discover/website` accepts a domain, `www` address, or website URL.
   HTTP and missing protocols normalize to HTTPS. The crawler reads at most five
   public pages, prioritizing About and service/product pages. DOM extraction
   separates primary business information from secondary listings, featured
   products, navigation, customer names and portfolio entries. Private addresses and DNS rebinding
   are blocked; redirects, time and response sizes are checked.
2. Business understanding uses the selected **Cloudflare Workers AI** or local
   Ollama provider when configured. Its structured profile contains product identity, description,
   industry/category, audience, features, problems, workflows, pain points,
   terminology and source-confirmed competitors. Unknown facts stay empty.
   Without configured AI, evidence-based business classification and query generation remain functional.
3. The existing brand page displays the profile and starting queries for review.
   The planner first infers end-user goals, problems, frustrations and decisions
   from primary website evidence, separating directory visitors from contributors.
   A plan contains about 15 queries: brand (2), problem (3), category (3),
   audience (2), alternatives (2) and buying intent (3). These are upper targets,
   not quotas to pad. Brand queries cannot occupy other categories. URL variants,
   navigation labels, dated searches and cosmetic duplicates are rejected.
   Audience hypotheses remain separate from verified business facts.
   Competitors are never invented just to fill a category. A sparse website can
   produce fewer useful variations.
4. Confirming sends `POST /api/discover/posts`, which creates/reuses a persisted
   job and returns `202` with a random job ID. The browser advances bounded steps
   with `POST /api/discover/jobs/:id`. `GET` reads the latest state without
   starting work. A lease prevents concurrent duplicate submissions. Existing
   upstream run IDs are polled rather than re-executed. Navigation can stop the
   browser loop; submitting the same inputs resumes/reuses the cached job.
5. A selected, diverse subset of queries runs through `RedditProvider`.
   The default six-search budget selects one query per available category, with
   at most one brand query. The UI exposes the full plan, reasons and which
   queries were selected. Preview and execution reuse the validated plan rather
   than making duplicate AI requests. Old plan and job signatures are invalidated.
   In basic mode searches stop early when sufficient strong conversations are found.
   With a configured AI provider, keyword scores do not stop discovery early. Partial
   failures do not erase other results. Successful query responses are cached
   across products and jobs. Promising posts can receive details, a relevant
   subreddit listing, and a small comments sample within the same call budget.
6. The selected AI provider evaluates candidates in bounded batches of eight, without requiring brand
   names or exact phrases. Otherwise the basic matcher uses product context,
   normalized concepts/synonyms, problem intent and competitor evidence.
   The UI labels basic matching honestly. Model output can only score existing
   post IDs and cannot replace source titles, URLs, users or engagement data.
7. Deduplication covers Reddit IDs, canonical URLs and high content similarity.
   Scores are 0–100: 90–100 direct/extremely relevant, 70–89 strong problem fit,
   40–69 indirect, below 40 irrelevant by default. Direct-mention labels need
   independently checkable product evidence. Results show the score, reason and
   direct/related/alternative classification. Ranking considers directness,
   relevance, recency and available engagement. Absent values remain absent.

Jobs and Reddit response caches expire after 15 minutes; website profiles after
one hour. Free endpoint pricing is inspected again after 15 minutes. Expired
records are ignored, not used to reset an active quota ledger.

## Exact Monid contract

Live schemas inspected on **December 12, 2026**. Provider is always `sft`.
Only these dedicated free Reddit endpoints can execute:

| Endpoint | Actual body | Use |
| --- | --- | --- |
| `/free/reddit/search` | `{query, limit: 10, postedWithin}` | Short Reddit searches; up to 10 posts |
| `/free/reddit/subreddit-posts` | `{subreddit, sort: "top", limit: 10, postedWithin}` | Relevant community coverage |
| `/free/reddit/post` | `{post: postId}` | Missing body/metrics for promising candidates |
| `/free/reddit/comments` | `{post: postId, limit: 10}` | Context for a promising discussion |
| `/free/reddit/user` | `{handle}` | Existing creator profile lookup |

All use the gateway, **not** an assumed direct HTTP endpoint:

```json
{
  "provider": "sft",
  "endpoint": "/free/reddit/search",
  "input": {
    "body": { "query": "call transcription", "limit": 10, "postedWithin": "this-month" }
  }
}
```

Submit to `POST https://api.monid.ai/v1/run` with the server-only Bearer key.
`POST /v1/inspect` checks current zero pricing before execution.
`GET /v1/runs/:runId` checks an existing run without spending another tool call.
`input.body` is important: the inspected schema uses this nesting.
The search window is `this-week` or `this-month` in the current UI.
Post bodies and comment bodies are truncated by the free provider; comments
are the first page, not a complete thread history.

Sources: [free tools](https://monid.ai/lp/free-social-api),
[execution contract](https://docs.monid.ai/api/run.html),
[inspection contract](https://docs.monid.ai/api/inspect.html).

## Quotas, concurrency and estimated calls

Defaults are conservative: **45/hour**, **190/day** for social data, and an
all-free-tools ceiling of **290/day**. Configuration is clamped to the published
50/hour, 200/day social and 300/day all-free-tools maxima. Since this application
executes only Reddit tools, each reservation counts in both daily allowances.
Reservations are atomic and persisted **before** execution, including retry
attempts. Failed submissions are conservatively counted rather than refunded.
The hour is rolling; daily counts reset at 00:00 UTC. Upstream 429 responses set
a persisted cooldown. Monid still enforces usage made outside this application.

Share `MONID_WORKSPACE_ID` and one store across deployments/keys belonging to
the same Monid workspace. Do not give separate replicas independent ledgers.

Default job budget: **at most 10 submissions**, including retries/enrichment.
Usually 2–6 searches, up to 2 detail lookups, 1 subreddit listing and 1 comments
lookup. Strong-result early stopping and cache hits reduce this; a fully cached
job makes **zero** new tool submissions. Creator lookups cost one free call
unless cached. Query planning/local AI uses no Reddit calls. Maximum concurrent
provider operations per job defaults to 1 and is capped at 2. Pending runs can be polled for up to three
minutes across browser requests; the whole job expires after 15 minutes.

The reported `apiCalls` is a conservative submission budget count: a rejected
price inspection or uncertain interrupted submission may reserve a job slot
without a billed execution. Polling and price inspection are excluded.

## Storage setup

### Timeout diagnosis and query recovery

Read-only Monid history on December 12, 2026 confirmed that the two displayed
timeouts were not equivalent to failed Reddit searches: `Website submissions`
completed with HTTP 200 and two posts in 43.724 seconds; `Awwwards reviews`
completed with provider HTTP 404 (no matches) in 51.968 seconds. The client had
lost both responses. Recent searches ranged from approximately 7 to 52 seconds;
the inspected runs showed no HTTP 429. Older runs included provider HTTP 503.
The former catch handler labeled every transport exception as a timeout and
discarded the submission receipt; 504s were never retried or reconciled.

The submission deadline stays configurable at 45 seconds (1-45 seconds), keeping
the 8-second price check plus submission inside the 60-second route budget.
Poll/history reads are capped at 6 seconds each. On a lost/uncertain POST response,
the persisted action enters `recovering`; read-only workspace history is checked
for the exact provider, endpoint, body and submission window. At most three
recovery attempts inspect up to three candidate receipts each. An accepted run
is polled instead of submitted again. If the receipt remains uncertain, the query
fails explicitly without a second POST. History-list pagination/retention limits
can prevent recovery in a very busy workspace; safety takes precedence over a
duplicate execution.

Confirmed retryable failures (408, 425, 429, 500, 502, 503, 504) receive bounded
retries: one by default, at most two. Only the failed query is retried. Backoff
starts at 2 seconds and doubles to a configurable ceiling; HTTP `Retry-After`
seconds and HTTP dates take precedence. Gateway and nested provider statuses
are handled separately. Short 429 cooldowns pause new submissions and persist
in the workspace ledger; hour/day limits beyond the session end the affected
work while retaining results. A configurable 3-minute per-query deadline and
the existing job/call budgets cap the whole process. Authentication, paid-price
and other permanent errors are not retried.

API results include per-query state, attempt/retry counts, result counts, duration,
gateway/provider status, failure reason and next-attempt time. Successful empty
searches count as successes and are distinguished from failed or skipped queries.
The existing UI shows these counts and a details list; successful posts remain
visible during other failures. A lost browser response triggers a job status
read before another advance request. Job signatures were bumped to avoid
reusing earlier jobs with incomplete status information.

Structured logs include query, provider, duration, gateway/provider HTTP status,
result count, retry/recovery count, failure code and AI evaluation state. Missing
HTTP status means no response was received. Keys, authorization headers, raw
responses, full post text and prompts are never logged.

**Local or one persistent server:** default `DISCOVERY_STORE=file`; state lives
under `.data/discovery`, excluded from Git and static serving. It uses atomic
compare-and-swap writes and filesystem locks, so restarts and simultaneous
processes on the same volume do not reset the ledger. Set `DISCOVERY_DATA_DIR`
to a persistent volume if needed. Do not delete the live quota files to clear a
cache. Files for expired jobs/caches may be removed during maintenance; active
quota entries must be retained.

**Vercel, multiple replicas, or ephemeral disks:** apply
`supabase/migrations/202612120001_discovery.sql`, configure the existing Supabase
URL/secret, and set `DISCOVERY_STORE=supabase`. Vercel defaults to Supabase and
rejects the file store. RLS and function grants restrict state to the server
service role. Atomic database CAS/advisory locking protects jobs and quota
updates across instances. If storage/migration is unavailable, execution stops
with a setup message; it never falls back to a nonshared in-memory quota.

The migration is provided but is not automatically applied to a remote project.
Expired database rows can be cleaned periodically with:

```sql
delete from public.discovery_state where expires_at < now();
```

All configuration settings and defaults are consolidated in the root `.env`, which Git ignores.

## Cloudflare Workers AI and optional local inference

`DISCOVERY_AI_PROVIDER=cloudflare` selects Cloudflare Workers AI for website
understanding, independent review, query planning and semantic relevance scoring.
The website crawler still fetches public HTML with the existing SSRF protections;
the model receives bounded, separated source evidence and does not browse URLs.

Fill these server-only variables in `.env`, and copy the same values into
Vercel's environment settings before redeploying:

```dotenv
DISCOVERY_AI_PROVIDER=cloudflare
CLOUDFLARE_API_TOKEN=
CLOUDFLARE_ACCOUNT_ID=
CLOUDFLARE_AI_MODEL=@cf/zai-org/glm-4.7-flash
CLOUDFLARE_AI_DAILY_NEURON_LIMIT=9000
DISCOVERY_AI_MAX_OUTPUT_TOKENS=2000
```

Use a Workers AI API token with **Workers AI Read and Edit**, rather than a global
Cloudflare API key. The Account ID is the 32-character account identifier, not a
Zone ID. Both credential placeholders are supplied blank; live AI is not active
until they are populated and inference succeeds.

The default GLM-4.7-Flash is an efficient instruction-following model with a
131,072-token context window. The smaller `@cf/ibm-granite/granite-4.0-h-micro`
is an allowed lower-compute alternative. These are the only allowed Cloudflare
models; deprecated and paid-only models are not silently substituted. Current
model support and pricing were checked December 13, 2026. Model quality on a
particular website still needs empirical evaluation; the default is a practical
choice, not a claim of the best performance on every site.

The adapter uses fetch against Cloudflare's fixed HTTPS Chat Completions endpoint,
server-side Bearer authentication, JSON-object output, temperature zero, bounded
completion tokens and no redirects. It sends the desired schema in the system
instructions; existing evidence and result validators check the returned facts.
For GLM, thinking is disabled through its chat-template option to conserve the
latency/output budget. Website inference receives up to 24 deduplicated primary
excerpts plus eight short secondary excerpts. Query/relevance calls receive a
compact validated profile rather than the entire crawler/source/citation tree.
An input exceeding 60,000 UTF-8 bytes is rejected before inference. No model SDK
or separate Worker deployment is required to call this service from Vercel.

**Use the Workers Free plan to enforce zero-charge operation.** Cloudflare includes
10,000 neurons per account per day; on Workers Free, calls fail when the allowance
is exhausted. Workers Paid can bill overages. The application additionally reserves
a conservative upper estimate of input/output neurons before each request using
atomic discovery storage, shared by Account ID and UTC day. The default app cap
is 9,000, configurable up to 10,000. Reservations include token/output headroom,
are not refunded on failure and survive restarts. This is an app-specific guard,
not a measurement of Cloudflare billing or use by other apps on the same account.
Storage failure stops inference rather than bypassing the ledger. Keep the existing
Supabase discovery migration/store configured for Vercel.

`npm run check:ai` checks the selected provider. With Cloudflare it runs one small,
budgeted JSON inference and reports a sanitized status without printing credentials.
It fails with the exact missing variables, authentication issue, free-allowance
error, timeout or invalid response. It never changes account plans or downloads
models. For a successful hosted setup, the browser labels website analysis and
Reddit evaluation as Cloudflare AI, with model/provider metadata in API results.
Provider/model/readiness changes produce different profile/job cache identities;
failed or unreviewed website profiles are cached for only 30 seconds.

For local inference, select `DISCOVERY_AI_PROVIDER=ollama`, set `OLLAMA_MODEL`
to an installed model, and optionally set `OLLAMA_BASE_URL` (default
`http://127.0.0.1:11434`). The existing local-only URL/model guards remain in place.
There is no automatic cross-provider fallback. A deployed Vercel function's
localhost is the deployed host, not your laptop. Missing, timed-out or invalid
inference keeps basic processing available with a visible explanation.

Sources: [model](https://developers.cloudflare.com/workers-ai/models/glm-4.7-flash/),
[Cloudflare free allowance](https://developers.cloudflare.com/workers-ai/platform/pricing/),
[API token setup](https://developers.cloudflare.com/workers-ai/get-started/rest-api/),
[Chat Completions](https://developers.cloudflare.com/workers-ai/configuration/open-ai-compatibility/).

The evaluator sends the validated business profile and actual post title/body
and optional comment excerpts to the model with a structured score/explanation/
classification schema. Returned IDs must match real candidates; unsupported
items cannot fabricate posts or engagement. The model's 0-100 score is retained
without a keyword-based minimum. Direct-mention labels require source evidence.
Every candidate is processed in batches across resumable job steps. Partial or
invalid model output, a missing model, connection failure, timeout and HTTP errors
have separate diagnostic codes and visible explanations. Each post identifies
whether its score used AI or basic matching. The UI labels evaluation active only
after valid inference results; the presence of an environment variable is not
proof that AI is working.

The basic fallback classifies the business before choosing capabilities. It
does not turn arbitrary headings or repeated phrases into product features.
Unknown fields stay null or empty instead of being filled with listing names.

## Business understanding and evidence

`website-content.ts` uses the free MIT-licensed `htmlparser2` DOM parser to
identify source context. Primary sources include metadata, first-party schema,
hero descriptions, About, services, product information and pricing. Listings,
nominees, featured websites, portfolio cards, customer names, navigation and
footer content are secondary. Secondary names cannot independently establish
the operator's identity, industry, category or capabilities. Functional actions
such as submitting a site can corroborate an independently established type.

`business-profile.ts` classifies SaaS, consumer applications, developer tools,
marketplaces, directories, communities, publications, agencies, shops,
showcases and education businesses. An unsupported type remains unknown.
Every populated important attribute has `fieldEvidence` containing its value,
source URL, supporting text, confidence and evidence ID. Conflicting business
models reduce confidence. No business-specific override is used.

When the selected AI provider is available, `business-understanding.ts` requests a profile
whose claims cite primary evidence IDs. A separate review checks identity,
category, offered features, audience, problems and displayed-content
contamination. A failed review triggers evidence-backed correction; unsupported
or unavailable output falls back to the conservative classifier. Both phases
have bounded time budgets and make no Reddit API calls.

Only then does the planner generate and validate Reddit queries, including
edited queries and model output. It removes secondary brand names, menu labels,
unrelated proper names, repeated terms and unsupported topics. Validated
brand/category/capability alternatives replace discarded candidates. Profiles
use a new cache namespace so earlier contaminated profiles are not reused.

Regression fixtures cover twelve types, including Awwwards and a separate
awards platform, SaaS, retail, developer tools, marketplace, directory, an agency
with several services, education, media, community and a consumer application.
Each fixture includes misleading featured names and navigation. These are
controlled extraction/classification tests, not live tests of twelve websites.
A separate check against live Awwwards homepage and About content identified
website awards, design inspiration, designers/developers/agencies, submissions
and community participation without treating featured nominees as its product.

[Ollama structured-output documentation](https://docs.ollama.com/capabilities/structured-outputs).
Local computation/hosting resources are required only for Ollama. Cloudflare
usage consumes the account's Workers AI allowance, with no paid-provider fallback.

## Free fallback investigation

No alternative search provider is enabled without verified accessible,
ongoing-zero-cost operation for this application. The provider interface allows
one to be added independently of the profile/query/relevance layers.

| Candidate | Finding checked December 12, 2026 | Decision |
| --- | --- | --- |
| Reddit public search/JSON | Current robots rules disallow `/search*` and `*.json`; API access has approval requirements. | No scraping or access circumvention |
| Brave Search API | Advertises recurring free calls alongside prepaid billing; needs a separate account/key. No credential or verified zero-charge integration is available here. | Not silently introduced as a free dependency |
| Public SearXNG | Instances apply bot/rate controls, and no usable authorized JSON instance is configured/verified. Self-hosting is open source but needs a running instance and upstream access. | No random public instance or CAPTCHA/proxy workaround |
| Open-source Reddit wrappers | Library licensing does not provide Reddit API access or establish the data service's ongoing cost. | No assumed free bypass |

Sources: [Reddit robots](https://www.reddit.com/robots.txt),
[Reddit access information](https://support.reddithelp.com/hc/en-us/articles/14945211791892-Developer-Platform-Accessing-Reddit-Data),
[Brave API](https://brave.com/search/api/),
[SearXNG limiter](https://docs.searxng.org/admin/searx.limiter.html).
Quota/provider failures surface explicitly and preserve already collected
results. There is no paid fallback and no fabricated filler.

## Validation and limitations

Implementation file map:

| Files | Responsibility |
| --- | --- |
| `src/lib/discovery.ts` | Shared product, query, result and progress types |
| `src/lib/website-scraper.ts`, `product-context.ts`, `website-preview.ts` | Safe crawling, structured extraction and persisted product profiles |
| `src/lib/discovery-ai.ts`, `discovery-ai-config.ts`, `cloudflare-ai.ts`, `discovery-planner.ts`, `discovery-relevance.ts` | Provider selection, bounded inference, shared AI usage budget, query expansion, scoring and ranking |
| `src/lib/reddit-provider.ts`, `discovery-server.ts` | Free-only provider contract, response normalization and creator compatibility |
| `src/lib/discovery-engine.ts`, `discovery-config.ts` | Resumable jobs, leases, scheduling, enrichment and bounded budgets |
| `src/lib/discovery-store.ts`, `discovery-quota.ts` | Persistent atomic storage, reservations, daily tracking and cooldowns |
| `src/app/api/discover/{website,posts}/route.ts`, `jobs/[id]/route.ts` | Website analysis, job creation, advancement and status APIs |
| `src/components/RedditDiscovery.tsx`, `RedditDiscovery.css` | Existing design with progress, plan preview and scored classifications |
| `supabase/migrations/202612120001_discovery.sql` | Shared store and restricted atomic CAS function |
| `scripts/test-discovery.mjs`, `scripts/check-discovery-ai.mjs` | Isolated regression tests and explicit provider diagnostics |
| `.env`, `.gitignore`, `README.md`, this guide | Private configuration, local state exclusion and operational documentation |

`npm run test:discovery` covers all five requested product scenarios with
controlled provider responses: established brand, new startup, unfamiliar name,
well-defined problem space and no relevant discussions. It also covers semantic
paraphrases, model-output validation, all enrichment schemas, early stopping,
canonical/content deduplication, async polling, concurrent leases, partial
quota failures, persisted atomic quota enforcement/restart/UTC reset, hard cap
clamping, SSRF protection, and refusal of paid/cloud endpoints. These tests do
not consume real quotas or claim to be live tests of five brands.

A separate live Supabase check read five website pages, generated 22 query
variations, and returned 10 real Reddit conversations within a deliberately
reduced four-submission budget. One query timed out; its warning was retained
while the successful conversations remained visible. That check exposed the
marketing/status-word issue described above, which now has a regression test.

Free search coverage and snippets remain limited; enrichment also consumes the
free allowance. Basic scoring is a transparent heuristic, not an LLM. A local
model improves semantic evaluation when available. Websites that require client
JavaScript, block the crawler, or contain too little product information can
produce a sparse profile. No search system can promise relevant conversations
exist in the selected time window. The browser must remain open to advance a
job; a persistent queue worker is not required or silently provisioned.
