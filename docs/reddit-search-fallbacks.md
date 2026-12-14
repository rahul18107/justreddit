# Specific-to-category Reddit discovery

The brand tool now accepts indirect audience/category discussions when precise
feature queries find nothing useful. A Mac app directory can surface ordinary
Mac app discussions without a brand name, feature mention, complaint or buying
intent. The fallback remains grounded in the submitted website.

Monid AND-matches meaningful query words. Its
[current guidance](https://monid.ai/blog/guides/opengrowth-startup-growth-playbook)
recommends two or three keywords rather than sentences. The planner removes
padding and keeps short subjects, for example:

- `cool Mac window management tools` becomes `Mac window management`.
- `best Mac apps for productivity` becomes `Mac apps productivity`.

Identity queries preserve the actual brand name. Dates, unrelated names, URL
variants and navigation labels remain excluded. Planner, website and job cache
versions changed to avoid reusing the previous restrictive plans.

## Retrieval

1. Run the selected specific searches.
2. As soon as a confirmed response leaves no useful conversations, prioritize up
   to two broader category queries before the remaining narrow variants. Do not
   wait for all six narrow queries. For a site describing Mac apps, the broad
   queries start with `Mac apps` and `macOS apps`. Other businesses use their own
   evidence-backed categories and terminology, such as `Project management`.
3. If broad searches are empty, one known community feed may be retrieved via
   `/free/reddit/subreddit-posts`, using `top` and the selected time window. The
   community must come from the product profile or an observed related post;
   community names are not manufactured from keywords.
4. Semantic evaluation reads the real posts against the profile and its broader
   audience categories. If semantic evaluation rejects the initially retrieved
   posts, broader retrieval can still run. Already evaluated posts are retained
   without repeating inference for them.
5. Normalize, deduplicate and rank the real results. Broader retrieval is labeled
   on the cards and in the closed query dropdown. A post also found by a specific
   search retains that provenance.

Broad searches retain the selected week/month period; the app does not quietly
include older posts. No Boolean operators, web-search provider, paid endpoints,
or fabricated placeholder posts are added. This is an implementation of supported
retrieval techniques, not a claim to use every search technique or guarantee a
nonempty response.

## Relevance and limits

Two independently evidenced category concepts can establish an indirect match:
`Mac` plus `apps`, for example. In the explicitly labeled basic estimator, neutral
category discussion has a modest 45/100 minimum rather than being discarded as
generic. A Mac battery problem without app context and unrelated subjects remain
below the default threshold. AI evaluates the actual context and can still reject
a result; a broad retrieval query alone never forces an AI score or acceptance.

Fallback is enabled by `DISCOVERY_FALLBACK_SEARCHES` (default 2, maximum 3). The
existing concurrency, maximum total calls, durable free quotas, retry limits,
55-second preview and explicit continuation rules remain. Fallback does not
submit during rate-limit cooldowns or turn a provider outage into more queries.
Queries are deduplicated; broad queries already submitted are not submitted again.
The UI stays compact with search queries closed by default.

## Validation

The regression suite covers empty and irrelevant specific responses, useful
specific responses avoiding expansion, broad result provenance, unrelated result
filtering, total-call limits, provider outages, community retrieval, and expansion
after semantic rejection without repeat evaluation.

A live lookup of `Mac apps` on the free `/free/reddit/search` endpoint returned 10
posts in 38.1 seconds. This timed the broad lookup itself, not the entire website
and specific-search flow. Examples returned by the provider include:

- [New Mac user here! What are your must-have apps and hidden gems?](https://www.reddit.com/r/macbookair/comments/1ybmxvy/)
- [Just got a new Mac? Here are 20 apps worth checking out](https://www.reddit.com/r/MacAppScout/comments/1yj4m43/)
- [First Mac after 10+ years on Windows. What's the first app you install?](https://www.reddit.com/r/mac/comments/1ygzlt8/)

Captured public results are in `.data/broader-category-live.json`; structured
provider timing is in `.data/broader-category-live-log.jsonl`. Synthetic tests are
isolated from production results and require no provider calls.
