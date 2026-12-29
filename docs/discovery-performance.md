# Discovery preview timing

The search step after website confirmation returns a first preview within about
a minute. Slow work pauses with a **Check results** action rather than declaring
accepted requests failed. A preview is not a promise of complete provider results.
The initial website crawl, business understanding, independent review and query
generation remain a separate review step, with a 45-second planning envelope.
User time reviewing the profile is not counted as processing time. This is not a
guarantee that a cold crawl plus every Reddit search and AI evaluation completes
within a minute, or that slow providers return a particular number of results.

The previous scheduler ran one provider execution at a time. Existing live logs
recorded a 20.5-second search and a separate 45-second request timeout. Queries
could run for three minutes apiece, polling inserted 1.8-second pauses, and
optional comments/community feeds delayed relevance evaluation. Degraded website
previews expired after 30 seconds, allowing confirmation to trigger another crawl
and three more AI calls.

Current defaults, also applied in the single ignored `.env`:

| Setting | Default |
| --- | --- |
| `DISCOVERY_CONCURRENCY` | 2 provider executions |
| `DISCOVERY_JOB_TIMEOUT_MS` | 55000 |
| `DISCOVERY_SEARCH_BUDGET_MS` | 35000 |
| `DISCOVERY_REQUEST_TIMEOUT_MS` | 25000 |
| `DISCOVERY_RECEIPT_TIMEOUT_MS` | 10000, independently configurable for read-only history/result requests |
| `DISCOVERY_AI_EVALUATION_TIMEOUT_MS` | 15000 per batch, bounded by remaining job time |
| `DISCOVERY_POLL_INTERVAL_MS` | 350 when work is ready |
| `DISCOVERY_ENRICHMENT` | false for optional comments/community feeds |
| `DISCOVERY_MAX_CONTINUATIONS` | 2 explicit checks after the first preview |

Price inspection, execution, polling and receipt recovery share the absolute
search deadline. When no candidates are available, the app can use the scoring
reserve to read accepted runs until five seconds before the preview deadline.
An accepted async execution occupies its concurrency slot.
Retries and Retry-After still apply within the deadline; uncertain submissions
are recovered without duplicate execution. Successful posts remain available
while the job progresses. Unfinished queries retain running/recovering/queued
states at a preview checkpoint. Only confirmed no-match receipts become empty.
The **Check results** action resumes the same persisted job, reads saved receipts,
and starts only queries that were not submitted. It does not replay accepted
POSTs, and successful AI scores are retained. There are at most two explicit
continuations; the third preview ends unresolved queries with a distinct limit
reason. Jobs failed by the former cutoff are repaired from their saved receipts.
Retryable receipt transport failures can also be checked within this bound.
Slow work cannot extend the AI phase indefinitely. Remaining estimates
are explicitly basic, and invalid model output is never labeled AI evaluation.

AI scores the most promising candidates first in batches of eight; other posts
remain preserved. Final ranking now completes in the last evaluation response
instead of requiring another browser poll. Website previews are retained for an
hour, or five minutes for degraded analysis, so confirmation normally reuses the
reviewed profile. Website cache hits, crawl time, generation time and final job
duration have structured logs without credentials.

## Validation

- 77 discovery regression tests cover shared deadlines, stopped
  submissions after price inspection, preservation of successful partial results,
  explicit unscored estimates, reuse after a 45-second confirmation delay,
  late empty receipts, explicit continuation, old-cutoff migration, transport
  recovery without duplicate submissions, and continuation limits.
- Lint and production build pass.
- Before resumable checkpoints were added, one real free-provider run using the previously captured TryMacApps profile
  completed in 38.8 seconds including diagnostic startup (37.6 seconds inside the
  job). Four queries were submitted: two completed, two stopped without confirmed
  results; two others were never submitted. One real post was preserved. The
  result was explicitly partial. Cloudflare responded in 2.1 seconds but returned
  no valid relevance evaluations, so the post retained an explicit basic score.
  This run validates the deadline and preservation behavior, not complete coverage
  or successful semantic scoring. Logs: `.data/discovery-speed-live.jsonl`.

Provider latency and storage/network overhead can vary. The deadline limits work
performed by the app; it cannot force a third-party execution to finish, and
remote executions already accepted may continue on the provider after the app
stops waiting. Inspection of the two receipts in the reported screenshot found
both completed with provider 404 (no match), after 30.3 and 41.4 seconds. The former
35-second cutoff had mislabeled pending results as failures. A live read-only
check verified those statuses; a later receipt-recovery check also ingested both
as empty without resubmitting them. The four other queries were not verified as
successful: the first local recovery test had outbound-network restrictions and
its uncertain submissions were not replayed. UI regression coverage checks the
pending message, explicit continuation, and absence of duplicate search creation.
No paid endpoints, extra model fallback, or quota resets were added.

## Completed runs and lost responses (December 29, 2026)

A read-only check of the reported workspace found recent Reddit search runs
completed with provider HTTP 200 after 19.3 and 27.6 seconds. The latter exceeds
the 25-second submission-response timeout: the provider can finish even though
the app has lost its original connection. Reading a completed receipt took
4.4 seconds in this check. These are observations, not latency guarantees.

Previously all receipt reads had a fixed six-second timeout, and any failed
candidate read aborted recovery before checking the next candidate. Nearby runs
can belong to the other concurrently submitted query. Recovery now skips a slow
or expired neighbouring receipt and checks the remaining candidates, still capped
at three and bounded by the same search deadline. If no candidate can be
confirmed, read failures remain errors rather than becoming empty search results.
HTTP 429 stops recovery immediately and retains Retry-After handling. Exact input,
provider, endpoint and run ID checks prevent using unrelated results.

Receipt reads now use `DISCOVERY_RECEIPT_TIMEOUT_MS` (default 10 seconds, maximum
15 seconds); the 25-second submission timeout, two-query execution concurrency,
retry limits and preview deadlines are unchanged. Recovering queries explain that
the app is checking saved Monid runs without resubmitting. Once a running receipt
is recovered, its stale submission-timeout message is cleared. A paused preview
still needs **Check results** to continue; Monid's dashboard cannot update the app
by itself.
