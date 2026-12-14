# Audience-first Reddit query validation

Validated on 13 December 2026 against live public websites and the configured Cloudflare GLM-4.7-Flash model. These are captured outputs, not hand-written example queries. Audience statements are inferred hypotheses. The default six-query execution budget selects across categories; the remaining queries are inspectable but not automatically submitted.

This report records the earlier buyer-oriented planner. See
[the current audience ecosystem mode](audience-conversation-discovery.md)
for the new strategy and validation.

## TryMacApps

Public page: https://www.trymacapps.com/ . Audience: Mac users looking for new
software and indie app enthusiasts. Query planning completed using Cloudflare AI
in 12.5 seconds. Independent website-profile review timed out; the app retained
supported website facts and reported that limitation. Fourteen validated queries
remained; the alternatives category was not padded to meet its target.

| Category | Captured query | Source | Selected |
| --- | --- | --- | --- |
| Brand | TryMacApps review | AI | Yes |
| Brand | TryMacApps | Basic | No |
| Problem | Mac apps that actually work | AI | Yes |
| Problem | Mac apps that are genuinely useful | AI | No |
| Problem | Finding genuinely useful apps | Basic | No |
| Category | Best Mac apps for productivity | AI | Yes |
| Category | Best Mac apps for developers | AI | No |
| Category | Best Mac apps for design | AI | No |
| Audience | Mac users looking for new apps | AI | Yes |
| Audience | Indie Mac app lovers | AI | No |
| Alternatives | curated Mac app lists alternatives | Basic | Yes |
| Buying intent | Best paid Mac apps worth buying | AI | Yes |
| Buying intent | Best Mac apps for freelancers | AI | No |
| Buying intent | Best Mac apps for students | AI | No |

## Supabase

Public pages: https://supabase.com/ , /features, /solutions/ai-builders,
/solutions/no-code and /solutions/beginners. Audience: full-stack developers.
Query planning completed using Cloudflare AI in 4.8 seconds. The captured business
profile used the evidence-based classifier; query generation was AI-assisted.

| Category | Captured query | Source | Selected |
| --- | --- | --- | --- |
| Brand | Supabase | Basic | Yes |
| Brand | Supabase reviews | Basic | No |
| Problem | Postgres database hosting | AI | Yes |
| Problem | Slow development cycles | Basic | No |
| Problem | Postgres database problems | Basic | No |
| Category | Backend as a Service | AI | Yes |
| Category | Postgres database tools | AI | No |
| Category | Realtime database solutions | AI | No |
| Audience | Startup backend stack | AI | Yes |
| Audience | Full stack developer tools | AI | No |
| Alternatives | Postgres database alternatives | Basic | Yes |
| Alternatives | Backend development platform alternatives | Basic | No |
| Buying intent | Postgres database pricing | Basic | Yes |
| Buying intent | Backend development platform pricing | Basic | No |
| Buying intent | production grade applications pricing | Basic | No |

## Awwwards

Public pages: https://www.awwwards.com/ and https://www.awwwards.com/about-us/ .
Audience: digital design professionals and creative agencies. Website analysis
and independent review completed using Cloudflare AI. Query planning completed
using Cloudflare AI in 10.2 seconds.

| Category | Captured query | Source | Selected |
| --- | --- | --- | --- |
| Brand | Awwwards | Basic | Yes |
| Brand | Awwwards reviews | Basic | No |
| Problem | How to find web design inspiration | AI | Yes |
| Problem | Where to find top web design talent | AI | No |
| Problem | Struggling to find fresh design ideas | Basic | No |
| Category | Best way to showcase web design portfolio | AI | Yes |
| Category | Best web design inspiration sites | AI | No |
| Category | Top web design agencies directory | AI | No |
| Audience | Digital design professionals community | AI | Yes |
| Audience | Creative agency portfolio showcase | AI | No |
| Alternatives | sites for web design inspiration alternatives | Basic | Yes |
| Alternatives | Community for digital design professionals alternatives | Basic | No |
| Buying intent | Best web design award platform for agencies | AI | Yes |
| Buying intent | sites for web design inspiration pricing | Basic | No |
| Buying intent | Community for digital design professionals pricing | Basic | No |

## Live Monid execution check

Two guarded /free/reddit/search calls were executed after the fix: TryMacApps reviews (29.4 seconds) and Mac apps worth paying (7.6 seconds). Both returned HTTP 404 with COMPLETED execution envelopes, provider status 404, valid ULID receipts and zero results. The adapter returned complete/notFound for both; neither was incorrectly polled or retried. This check verifies actual empty-result handling, not a promise of matching Reddit posts. No posts were fabricated.

## Root causes and changes

- The previous planner promoted website topic edits, brand/domain defaults and brand-prefixed features. Its lexical validator excluded primary page descriptions and audience needs. Preview and execution could use different plans.
- The new planner infers end-user goals and decisions before proposing six categories. For directories it separates visitors finding solutions from developers contributing listings. Stale hypotheses are excluded from planner input.
- Brand queries are capped at two per plan and one in the default six-search execution. URLs, navigation headings, dates, unrelated featured entities and cosmetic duplicates are rejected. Category limits are guidelines; unsupported searches are not padded.
- Completed Monid POST /run responses can themselves have HTTP 404. The previous generic HTTP handler called those missing run references before reading their COMPLETED/no-match envelope. Missing GET /runs/:id receipts are now permanent failures; malformed receipts are rejected before polling and uncertain submissions use bounded read-only recovery.
- Primary page descriptions and separately labeled audience hypotheses support query validation. Missing profile classification remains explicit if independent AI review fails. A general curated/growing collection rule also recognizes resource directories without depending on a brand name.
- Hosted inference can still time out or exhaust its free allowance. Basic query sources are labeled in this report; the UI exposes query categories and reasons. Preview caches are short-lived when AI understanding or query planning fails. No paid fallback is enabled.

Full end-to-end Reddit searches were not run for all three websites: live website/query generation was validated for all three, and two free Reddit calls validated the real provider bug. Scheduler tests cover execution across categories, per-query retries, partial successes, stale receipts and quota handling without spending additional free calls.

## Automated and browser checks

- `node --test scripts/test-discovery.mjs scripts/test-waitlist.mjs`: 70 passed.
- `npm run lint`, `npx tsc --noEmit`, and `npm run build`: passed.
- Headless Chrome against the production build: query inspection and audience
  details, website confirmation, resumable result flow, separate creator profile,
  waitlist navigation, desktop/mobile layouts and overflow checks passed. API
  responses were mocked for this browser check; it made no provider calls.
