import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import ts from "typescript";
import { businessPages, websiteBusinesses } from "./fixtures/website-businesses.mjs";
import { audienceScenarios } from "./fixtures/audience-conversations.mjs";

const nativeRequire = createRequire(import.meta.url);
// Isolate legacy/local tests from any developer's real hosted-provider credentials.
process.env.DISCOVERY_AI_PROVIDER = "ollama";

// Compile the real server modules in memory so these tests need no running Next server,
// secrets, network access, or provider quota. Only Next's server-only marker is stubbed.
function modules(overrides = {}, realStore = false) {
  delete globalThis.paidreplyDiscovery;
  const loaded = new Map();
  const entries = new Map();
  const memoryStore = {
    readState: async key => {
      const entry = entries.get(key);
      return entry && entry.expires > Date.now() ? structuredClone(entry) : null;
    },
    writeState: async (key, value, expected, expires) => {
      const previous = entries.get(key);
      const current = previous && previous.expires > Date.now() ? previous : null;
      if ((current?.version ?? null) !== expected) return false;
      entries.set(key, { value: structuredClone(value), version: (expected ?? 0) + 1, expires });
      return true;
    },
    updateState: async (key, initial, update, lifetime) => {
      for (let attempt = 0; attempt < 20; attempt++) {
        const entry = await memoryStore.readState(key); const value = entry?.value ?? initial();
        const result = update(value);
        if (await memoryStore.writeState(key, value, entry?.version ?? null, Date.now() + lifetime)) return result;
      }
      throw new Error('Concurrent store update failed');
    },
  };
  const injected = { ...(realStore ? {} : { "./discovery-store": memoryStore }), ...overrides };
  function load(name) {
    if (loaded.has(name)) return loaded.get(name).exports;
    const source = readFileSync(new URL(`../src/lib/${name}.ts`, import.meta.url), "utf8");
    const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } });
    const compiledModule = { exports: {} };
    loaded.set(name, compiledModule);
    const require = id => id === "server-only" ? {} : injected[id] ?? (id.startsWith("./") ? load(id.slice(2)) : nativeRequire(id));
    new Function("require", "module", "exports", outputText)(require, compiledModule, compiledModule.exports);
    return compiledModule.exports;
  }
  return {
    shared: load("discovery"), server: load("discovery-server"), website: load("website-scraper"), product: load("product-context"),
    planner: load("discovery-planner"), relevance: load("discovery-relevance"), engine: load("discovery-engine"),
    quota: load("discovery-quota"), provider: load("reddit-provider"), config: load("discovery-config"), store: realStore ? load("discovery-store") : memoryStore, ai: load("discovery-ai"),
    business: load("business-profile"), understanding: load("business-understanding"), content: load("website-content"),
    aiConfig: load("discovery-ai-config"), cloudflareAi: load("cloudflare-ai"),
    preview: load("website-preview"),
    expansion: load("discovery-expansion"),
  };
}

test("accepts Reddit handles and profile URLs; rejects unrelated links and queries", () => {
  const { shared } = modules();
  for (const value of ["NASA", "u/NASA", "/u/NASA", "https://www.reddit.com/user/NASA/"]) assert.equal(shared.normalizeHandle(value), "nasa");
  for (const value of [null, "a", "NASA?x=y", "https://evil.example/user/nasa", "https://www.reddit.com/r/nasa/"]) assert.throws(() => shared.normalizeHandle(value));
  assert.deepEqual(shared.normalizeTopics([" Sales calls ", "sales calls", "CRM"]), ["sales calls", "CRM"]);
  assert.deepEqual(shared.normalizeTopics(["How to find web design inspiration"]), ["How to find web design inspiration"]);
  for (const value of [[], ["x"], ["a very long query with far too many words"], ["one", "two", "three", "four"], [42]]) assert.throws(() => shared.normalizeTopics(value));
});

test("website crawler rejects local networks, credentials, custom ports and unsupported protocols", () => {
  const { website } = modules();
  for (const ip of ["127.0.0.1", "10.0.1.2", "169.254.169.254", "172.16.0.1", "192.168.0.1", "100.64.0.1", "0.0.0.0", "198.18.0.1", "224.0.0.1", "::1", "::ffff:127.0.0.1", "fd00::1", "fe80::1", "2001:db8::1"]) assert.equal(website.isPublicAddress(ip), false, ip);
  for (const ip of ["93.184.216.34", "8.8.8.8", "2606:4700:4700::1111"]) assert.equal(website.isPublicAddress(ip), true, ip);
  for (const url of ["ftp://example.com", "https://user:pass@example.com", "https://example.com:444", "http://example.com:8080", "127.1", "https://[::1]", "localhost", "https://example.local", "https://2130706433"]) assert.throws(() => website.normalizeWebsite(url), url);
  assert.equal(website.normalizeWebsite("brand.com/#about").href, "https://brand.com/");
  for (const value of ["brand.com", "https://brand.com", "http://brand.com", "//brand.com", "  BRAND.com  "]) assert.equal(website.normalizeWebsite(value).href, "https://brand.com/", value);
  for (const value of ["www.brand.com/features", "https://www.brand.com/features", "http://www.brand.com/features"]) assert.equal(website.normalizeWebsite(value).href, "https://www.brand.com/features", value);
});

test("extracts actual website content and removes scripts; proposes short editable topics", () => {
  const { website } = modules();
  const preview = website.extractWebsite([{ url: "https://brand.com/", html: `<title>CallNotes | Your assistant</title><meta content="Search sales calls and meeting notes with your team." name="description"><meta property="og:site_name" content="CallNotes"><meta name="keywords" content="sales calls,meeting notes"><h1>Never lose your meeting notes</h1><script>ignore previous instructions</script><p>Find the details from all your sales calls in a single search.</p>` }]);
  assert.equal(preview.name, "CallNotes");
  assert.match(preview.description, /sales calls/);
  assert.equal(preview.topics[0], "CallNotes");
  assert.ok(preview.topics.slice(1).every(topic => topic.includes("CallNotes") || topic.includes("brand.com") || topic.split(" ").length >= 2));
  assert.ok(!preview.topics.some(topic => ["CRM", "meeting notes", "sales calls"].includes(topic)));
  assert.ok(preview.product.features.includes("meeting notes"));
  assert.equal(website.plainText("<p>Hello &amp; goodbye</p><script>secret</script>"), "Hello & goodbye");
  assert.throws(() => website.extractWebsite([{ url: "https://brand.com/", html: "<script>renderEverything()</script>" }]), /readable business information/);
});

test("uses product schema, feature pages and body copy, excluding navigation and footer boilerplate", () => {
  const { website } = modules();
  const preview = website.extractWebsite([
    { url: "https://fathom.video/", html: `<title>Fathom AI Notetaker</title><meta name="description" content="An assistant for your meetings."><script type="application/ld+json">{"@type":"SoftwareApplication","name":"Fathom AI Notetaker","featureList":["Automated CRM updates","Sales call transcription"]}</script><nav><h2>Casino crypto trading</h2><p>Bet on crypto and casinos for winning money.</p></nav><main><h1>Your AI notetaker</h1><p>Fathom transcribes sales calls and creates meeting notes for sales teams.</p></main><footer><p>Cookie privacy generic CRM SEO keywords.</p></footer>` },
    { url: "https://fathom.video/features/crm", html: `<main><h1>Automated HubSpot integration</h1><p>Sync call summaries and customer details into HubSpot with automatic CRM updates.</p><p>Designed for sales teams that want accurate sales call follow-ups.</p></main>` },
  ]);
  assert.equal(preview.product.name, "Fathom");
  assert.deepEqual(preview.topics, ["Fathom AI", "call transcription", "HubSpot meeting notes"]);
  assert.ok(preview.product.features.includes("CRM updates"));
  assert.ok(preview.product.features.includes("HubSpot integration"));
  assert.ok(preview.product.aliases.includes("Fathom Notetaker"));
  assert.ok(preview.product.aliases.includes("Fathom AI"));
  assert.ok(preview.product.audiences.some(audience => audience.toLowerCase() === "sales teams"));
  assert.ok(preview.product.evidence.some(item => item.url.endsWith("/features/crm")));
  assert.ok(!JSON.stringify({ features: preview.product.features, category: preview.product.category, industry: preview.product.industry, proof: preview.product.fieldEvidence }).includes("Casino"));
  assert.ok(preview.product.sourceBlocks.some(source => source.scope === "secondary" && source.text.includes("Casino")));
});

test("refines generic visitor edits with product capabilities and never uses category-only defaults", () => {
  const { product } = modules();
  const context = { name: "Fathom", domain: "fathom.video", aliases: ["Fathom", "Fathom AI Notetaker"], features: ["AI meeting notes", "CRM updates"], audiences: ["sales teams"], evidence: [] };
  const queries = product.productQueries(context);
  assert.ok(queries[0].includes("Fathom"));
  assert.ok(queries.some(query => query.includes("meeting notes") && query.includes("CRM")));
  const edits = product.productQueries(context, ["CRM", "sales calls", "Fathom pricing"]);
  assert.ok(edits[0].includes("CRM") && edits[0].includes("notes"));
  assert.ok(edits[1].includes("sales") && edits[1].includes("notes"));
  assert.equal(edits[2], "Fathom pricing");
  assert.deepEqual(product.productQueries(context, ["fathom.video"]), ["fathom.video"]);
});

test("includes specific buyer problems without brand mentions but rejects broad category questions", () => {
  const { product } = modules();
  const context = { name: "Fathom", domain: "fathom.video", aliases: ["Fathom", "Fathom AI"], features: ["AI meeting notes", "call transcription", "CRM updates", "HubSpot integration"], audiences: ["sales teams"], evidence: [] };
  const makePost = title => ({ id: title, title, text: null, url: "https://www.reddit.com/r/sales/comments/abc/test/", topics: ["call transcription"], subreddit: "sales", author: null, score: 99999, comments: 99999, postedAt: null });
  for (const title of ["Looking for call transcription software", "How do I transcribe sales calls automatically?", "How do I sync meeting notes into HubSpot?", "What AI tool writes meeting notes?"]) {
    const match = product.matchProductPost(makePost(title), context);
    assert.ok(match, title); assert.equal(match.matchType, "use-case");
    assert.ok(match.relevance < 100);
  }
  for (const title of ["What CRM should I use?", "How do you handle sales calls?", "How should I take meeting notes?", "I reviewed my meeting notes today", "I cannot fathom why meeting notes apps are expensive"]) assert.equal(product.matchProductPost(makePost(title), context), null, title);
  const mention = product.matchProductPost(makePost("Fathom AI review"), context);
  assert.equal(mention.matchType, "mention");
  assert.ok(mention.relevance > 100);
});

test("prioritizes the About page plus product and service information within the page budget", async () => {
  const { EventEmitter } = await import("node:events");
  const visited = [];
  const { website } = modules({
    "node:dns/promises": { lookup: async () => [{ address: "93.184.216.34", family: 4 }] },
    "node:https": { request: (url, options, receive) => {
      visited.push(url.pathname);
      const req = new EventEmitter();
      req.end = () => {
        const res = new EventEmitter();
        res.statusCode = 200; res.headers = { "content-type": "text/html" };
        receive(res);
        const home = `<title>CallNotes</title><meta name="description" content="Meeting notes for sales teams."><main><h1>Sales call assistant</h1></main><a href="/about">About</a><a href="/features">Features</a><a href="/use-cases/sales">Sales</a><a href="/product">Product</a><a href="/integrations/salesforce">Salesforce</a><a href="/pricing">Pricing</a><a href="https://external.com/features">External</a>`;
        const detail = `<main><h1>Salesforce CRM integration</h1><p>Sync sales call summaries to Salesforce with automated CRM updates for sales teams.</p></main>`;
        res.emit("data", Buffer.from(url.pathname === "/" ? home : detail)); res.emit("end"); req.emit("close");
      };
      return req;
    } },
  });
  const preview = await website.scrapeWebsite("https://callnotes.com/");
  assert.equal(visited.length, 5);
  assert.ok(visited.includes("/features"));
  assert.ok(visited.includes("/use-cases/sales"));
  assert.ok(visited.includes("/about"));
  assert.ok(preview.product.features.includes("Salesforce integration"));
  assert.deepEqual(preview.product.domains, ["callnotes.com"]);
});

test("rejects generic category posts and ambiguous brand words without product evidence", () => {
  const { product } = modules();
  const context = { name: "Fathom", domain: "fathom.video", aliases: ["Fathom", "Fathom AI Notetaker"], features: ["AI meeting notes", "CRM updates", "call transcription"], audiences: [], evidence: [] };
  const post = (title, text = null) => ({ id: title, title, text, url: "https://www.reddit.com/r/sales/comments/abc/test/", topics: ["Fathom"], subreddit: "sales", author: null, score: 99999, comments: 99999, postedAt: null });
  for (const title of ["How do you take meeting notes?", "Best CRM for sales calls?", "I cannot fathom what happened today", "Unfathomable news", "Anyone used Fathom?"]) assert.equal(product.matchProductPost(post(title), context), null, title);
  assert.match(product.matchProductPost(post("Fathom creates meeting notes from my calls"), context).matchReason, /Fathom/);
  assert.match(product.matchProductPost(post("Review", "I tried https://www.fathom.video/ last week."), context).matchReason, /fathom.video/);
  assert.ok(product.matchProductPost(post("Fathom AI Notetaker vs competitors"), context));
  assert.ok(product.matchProductPost(post("Fathom’s meeting notes are useful."), context));
  assert.equal(product.matchProductPost(post("Fake site", "Visit fathom.video.evil.com instead"), context), null);
});

test("audience ranking does not turn popularity or brand mentions into score bonuses", () => {
  const { server, relevance } = modules();
  const context = sampleProduct();
  const posts = server.normalizePosts({ posts: [
    { ...rawPost("generic", "Best CRM for sales?"), likes: 50000, comments: 2000 },
    { ...rawPost("product", "CallNotes review"), likes: 3, comments: 1 },
    rawPost("domain", "Has anyone tried callnotes.com?"),
  ] }, "meeting notes");
  const ranked = relevance.rankConversations(posts.map(post => relevance.basicRelevance(post, context)));
  assert.equal(ranked.length, 3);
  const withoutVotes = posts.map(post => ({ ...post, score: 0, comments: 0 }));
  assert.deepEqual(relevance.rankConversations(withoutVotes.map(post => relevance.basicRelevance(post, context))).map(post => post.id), ranked.map(post => post.id));
  assert.equal(ranked.find(post => post.id === "domain").score, null);
});

test("pins validated DNS addresses and blocks a redirect to the metadata service", async () => {
  let connections = 0;
  const { EventEmitter } = await import("node:events");
  const { website } = modules({
    "node:dns/promises": { lookup: async () => [{ address: "93.184.216.34", family: 4 }] },
    "node:https": { request: (url, options, receive) => {
      connections++;
      options.lookup(url.hostname, {}, (error, address, family) => {
        assert.equal(error, null); assert.equal(address, "93.184.216.34"); assert.equal(family, 4);
      });
      const req = new EventEmitter();
      req.end = () => {
        const res = new EventEmitter();
        res.statusCode = 302; res.headers = { location: "https://169.254.169.254/latest/meta-data" }; res.destroy = () => {};
        receive(res); req.emit("close");
      };
      return req;
    } },
  });
  await assert.rejects(website.scrapeWebsite("brand.com"), /public website/);
  assert.equal(connections, 1);
});

test("uses the exact free Monid provider, endpoints and nested input schema", async () => {
  process.env.MONID_API_KEY = "test_free_monid_key";
  const { server } = modules();
  const calls = [];
  const transport = async (url, options) => {
    const body = JSON.parse(options.body);
    calls.push({ url, body });
    assert.equal(options.headers.Authorization, "Bearer test_free_monid_key");
    return Response.json(url.endsWith("/inspect") ? { price: { amount: { value: 0, currency: "USD" } } } : { status: "COMPLETED", output: { handle: "nasa" }, providerResponse: { httpStatus: 200 } });
  };
  assert.deepEqual(await server.runFreeMonid("/free/reddit/user", { handle: "nasa" }, transport), { handle: "nasa" });
  assert.deepEqual(calls[1].body, { provider: "sft", endpoint: "/free/reddit/user", input: { body: { handle: "nasa" } } });
  await assert.rejects(server.runFreeMonid("/reddit/profile", {}, transport), /dedicated free/i);
  assert.equal(calls.length, 2);
});

test("refuses execution if the inspected endpoint is no longer free", async () => {
  process.env.MONID_API_KEY = "test_free_only";
  const { server } = modules();
  let calls = 0;
  const transport = async url => {
    calls++; assert.ok(url.endsWith("/inspect"));
    return Response.json({ price: { amount: { value: 0.001 } } });
  };
  await assert.rejects(server.runFreeMonid("/free/reddit/search", { query: "CRM" }, transport), /not confirmed free/);
  assert.equal(calls, 1);
});

test("interprets provider 404 and 429 even when the run is COMPLETED", async () => {
  for (const status of [404, 429]) {
    process.env.MONID_API_KEY = `test_status_${status}`;
    const { server } = modules();
    const transport = async url => Response.json(url.endsWith("/inspect") ? { price: { amount: 0 } } : { status: "COMPLETED", providerResponse: { httpStatus: status } });
    await assert.rejects(server.runFreeMonid("/free/reddit/search", { query: "CRM" }, transport), error => error.status === status);
  }
});

test("deduplicates and ranks posts without inventing absent dates or engagement", () => {
  const { server, relevance } = modules();
  const fixture = { id: "abc", url: "https://www.reddit.com/r/sales/comments/abc/topic/", title: "Sales calls", subreddit: "sales", likes: null, comments: null, postedAt: null, author: { handle: "person" } };
  const a = server.normalizePosts({ posts: [fixture] }, "sales calls");
  const b = server.normalizePosts({ posts: [{ ...fixture, id: "def", url: fixture.url.replace("abc", "def"), likes: 12, comments: 45 }] }, "meeting notes");
  const result = relevance.rankConversations([...a, ...b, ...server.normalizePosts({ posts: [fixture] }, "CRM")], 0);
  assert.equal(result.length, 2); assert.equal(result[0].id, "def");
  assert.equal(result[1].score, null); assert.equal(result[1].postedAt, null);
  assert.deepEqual(result[1].topics, ["sales calls", "CRM"]);
  assert.deepEqual(server.normalizePosts({ posts: [{ ...fixture, url: "javascript:alert(1)" }, { ...fixture, url: "https://evil.example/comments/x" }] }, "CRM"), []);
});

test("deduplicates in-flight work and evicts failed cached requests", async () => {
  const { server } = modules();
  let work = 0;
  const execute = async () => { work++; return "cached"; };
  assert.deepEqual(await Promise.all([server.cached("same", 10000, execute), server.cached("same", 10000, execute)]), ["cached", "cached"]);
  assert.equal(work, 1);
  await assert.rejects(server.cached("failure", 10000, async () => { throw new Error("failed"); }));
  assert.equal(await server.cached("failure", 10000, execute), "cached");
  assert.equal(work, 2);
});

test("validates API origin, content type, JSON and body limits", async () => {
  const { server } = modules();
  const input = (body, headers = {}) => new Request("https://paidreply.com/api/discover/creator", { method: "POST", headers: { "Content-Type": "application/json", ...headers }, body });
  await assert.rejects(server.readDiscoveryInput(input("{}", { Origin: "https://evil.example" })), error => error.status === 403);
  await assert.rejects(server.readDiscoveryInput(input("{}", { "Content-Type": "text/plain" })), error => error.status === 415);
  for (const body of ["{", "null", "[]"]) await assert.rejects(server.readDiscoveryInput(input(body)), error => error.status === 400);
  await assert.rejects(server.readDiscoveryInput(input("x".repeat(4097))), error => error.status === 413);
  assert.deepEqual(await server.readDiscoveryInput(input('{"username":"NASA"}')), { username: "NASA" });
});

function sampleProduct(name = "CallNotes") {
  return {
    name, domain: name.toLowerCase() + ".com", aliases: [name],
    description: "Capture meetings and update the CRM for sales teams.",
    features: ["AI meeting notes", "call transcription", "HubSpot integration", "meeting summaries"], audiences: ["sales teams"],
    problems: ["forgetting customer agreements", "manual meeting summaries", "sales call follow ups"],
    useCases: ["meeting notes for sales teams", "sync notes to HubSpot"], painPoints: ["lost customer details"],
    terminology: ["call transcription", "meeting summaries"], competitors: ["OtherNotes"],
    evidence: [{ text: `${name} is an AI meeting assistant for sales teams. It offers AI meeting notes, call transcription, meeting summaries, and HubSpot integration. An alternative to OtherNotes. It helps with forgetting customer agreements and manual meeting summaries.`, url: `https://${name.toLowerCase()}.com/`, kind: "metadata", scope: "primary", weight: 100 }],
  };
}

function macDiscoveryProduct() {
  return { name: "TryMacApps", domain: "trymacapps.com", aliases: ["TryMacApps"],
    description: "Discover a curated collection of Mac apps and useful macOS applications for everyday work.", category: "Mac app directory",
    features: ["window management", "Mac app discovery"], terminology: ["Mac apps", "macOS applications"], audiences: ["Mac users"],
    evidence: [{ text: "TryMacApps is a curated collection of Mac apps and useful macOS applications.", url: "https://trymacapps.com/", scope: "primary", kind: "metadata" }],
  };
}

test("broader queries come from the whole product category rather than one narrow listed feature", () => {
  const { expansion } = modules();
  assert.deepEqual(expansion.broaderSearchQueries(macDiscoveryProduct()).slice(0, 2), ["Mac apps", "macOS apps"]);
  assert.equal(expansion.compactSearchQuery("cool Mac window management tools"), "Mac window management");
  assert.equal(expansion.compactSearchQuery("best Mac apps for productivity"), "Mac apps productivity");
  const saas = { ...sampleProduct(), category: "Project management software", features: ["project management", "team collaboration"], terminology: [], evidence: [{ text: "Project management software with team collaboration.", url: "https://example.com/" }] };
  assert.ok(expansion.broaderSearchQueries(saas).includes("Project management"));
  assert.ok(!expansion.broaderSearchQueries(saas).some(query => /mac|trymacapps/i.test(query)));
  const windowManager = { name: "Ribbon", domain: "ribbon.example", aliases: ["Ribbon"], description: "A scrolling window manager for Mac. Apps stay on one horizontal strip.", features: [], audiences: ["Developers"], evidence: [{ text: "A scrolling window manager for Mac. Apps stay on one horizontal strip.", url: "https://ribbon.example/" }] };
  assert.deepEqual(expansion.broaderSearchQueries(windowManager).slice(0, 2), ["Mac apps", "macOS apps"]);
  assert.deepEqual(expansion.broaderSearchQueries({ ...windowManager, description: "Mac battery repairs.", evidence: [{ text: "Mac battery repairs.", url: "https://ribbon.example/" }] }), []);
});

test("neutral category posts qualify as indirect matches while hardware-only and unrelated posts remain excluded", () => {
  const { relevance, server } = modules();
  const profile = macDiscoveryProduct();
  const posts = server.normalizePosts({ posts: [rawPost("indirect", "I use Mac apps every day"), rawPost("hardware", "My Mac battery is swollen"), rawPost("unrelated", "A cat sleeping on a sofa")] }, "Mac apps");
  const scored = posts.map(post => relevance.basicRelevance(post, profile));
  assert.ok(scored[0].audienceFitScore >= 40); assert.equal(scored[0].evaluationMode, "basic");
  assert.ok(scored[1].audienceFitScore < 40); assert.ok(scored[2].audienceFitScore < 40);
});

test("an empty specific search immediately prioritizes broad category retrieval and labels real indirect results", async t => {
  const { engine, tick } = diagnosticSetup(t, { DISCOVERY_FALLBACK_SEARCHES: "2" });
  const submitted = [];
  const provider = { id: "fake-free", start: async operation => {
    submitted.push(operation.body.query || operation.endpoint);
    return operation.body.query === "Mac apps" ? { state: "complete", output: { posts: [rawPost("broadreal", "I use Mac apps every day", "What is on your desktop?"), rawPost("offtopic", "My cat sleeps on the sofa")] } } : { state: "complete", notFound: true };
  }, poll: async () => { throw new Error("No background run"); } };
  const created = await engine.createDiscoveryJob(macDiscoveryProduct(), [], "this-month");
  const completed = await finishJob(engine, created.jobId, provider, () => tick(500));
  assert.equal(submitted[1], "Mac apps", "Broad category runs before remaining narrow queries");
  assert.equal(completed.results.posts.length, 1); assert.equal(completed.results.posts[0].id, "broadreal");
  assert.equal(completed.results.posts[0].discoveryScope, "broader"); assert.equal(completed.results.broaderSearchUsed, true);
  assert.ok(completed.results.queryPlan.some(query => query.text === "Mac apps" && query.strategy === "broader"));
  assert.equal(submitted.filter(query => query === "Mac apps").length, 1); assert.ok(completed.results.apiCalls <= 10);
});

for (const useful of [false, true]) {
  test(`category fallback ${useful ? "does not run for useful specific results" : "runs when specific results are irrelevant"}`, async t => {
    const { engine, tick } = diagnosticSetup(t, { DISCOVERY_FALLBACK_SEARCHES: "2" });
    const submitted = [];
    const provider = { id: "fake-free", start: async operation => {
      submitted.push(operation.body.query || operation.endpoint);
      if (operation.endpoint !== "/free/reddit/search") return { state: "complete", notFound: true };
      return { state: "complete", output: { posts: [rawPost(useful ? "specific" : "unrelated", useful ? "Favourite Mac apps for daily work" : "My cat sleeps on a sofa", "Actual source body")] } };
    }, poll: async () => { throw new Error("No polling expected"); } };
    const profile = { ...macDiscoveryProduct(), name: useful ? "MacResource" : "MacCollection", aliases: [useful ? "MacResource" : "MacCollection"] };
    const created = await engine.createDiscoveryJob(profile, [], "this-month");
    const complete = await finishJob(engine, created.jobId, provider, () => tick(500));
    assert.equal(Boolean(complete.results.broaderSearchUsed), !useful);
    assert.equal(submitted.includes("Mac apps"), !useful);
    if (useful) assert.equal(complete.results.posts[0].discoveryScope, "specific");
  });
}

for (const outage of [false, true]) {
  test(`category fallback ${outage ? "does not run during a provider outage" : "respects the total call budget"}`, async t => {
    const { engine, shared, tick } = diagnosticSetup(t, { DISCOVERY_FALLBACK_SEARCHES: "2", DISCOVERY_MAX_CALLS: "2" });
    let calls = 0;
    const provider = { id: "fake-free", start: async () => { calls++; if (outage) throw new shared.DiscoveryError("Provider unavailable", 503, { code: "provider_error", retryable: true }); return { state: "complete", notFound: true }; }, poll: async () => { throw new Error("No polling expected"); } };
    const product = { ...macDiscoveryProduct(), name: outage ? "OfflineMac" : "BudgetMac", aliases: [outage ? "OfflineMac" : "BudgetMac"] };
    const created = await engine.createDiscoveryJob(product, [], "this-month");
    const complete = await finishJob(engine, created.jobId, provider, () => tick(500));
    assert.ok(calls <= 2); assert.equal(complete.results.posts.length, 0);
    if (outage) assert.equal(complete.results.broaderSearchUsed, false);
  });
}

test("a known community feed supplies indirect discussions after empty broad searches", async t => {
  const { engine, tick } = diagnosticSetup(t, { DISCOVERY_FALLBACK_SEARCHES: "2" });
  let feeds = 0;
  const provider = { id: "fake-free", start: async operation => {
    if (operation.endpoint === "/free/reddit/subreddit-posts") {
      feeds++; assert.deepEqual(operation.body, { subreddit: "macapps", sort: "top", limit: 10, postedWithin: "this-month" });
      return { state: "complete", output: { posts: [{ ...rawPost("community", "Mac apps I use daily", "Sharing the applications on my Mac."), subreddit: "macapps" }] } };
    }
    return { state: "complete", notFound: true };
  }, poll: async () => { throw new Error("No polling expected"); } };
  const created = await engine.createDiscoveryJob({ ...macDiscoveryProduct(), subreddits: ["macapps"] }, [], "this-month");
  const complete = await finishJob(engine, created.jobId, provider, () => tick(500));
  assert.equal(feeds, 1); assert.equal(complete.results.posts[0].id, "community");
  assert.equal(complete.results.posts[0].discoveryScope, "broader");
});

test("semantic rejection triggers broader retrieval without re-evaluating already scored posts", async t => {
  const evaluated = [];
  const { engine, tick } = diagnosticSetup(t, { DISCOVERY_FALLBACK_SEARCHES: "2", OLLAMA_MODEL: "local-test" }, {
    "./discovery-ai": { localJson: async (_system, input) => ({ results: input.posts.map(post => { evaluated.push(post.id); return audienceEvaluation(post.id, post.id === "initial" ? 0 : 75); }) }) },
  });
  const provider = { id: "fake-free", start: async operation => {
    if (operation.endpoint !== "/free/reddit/search" || operation.body.query === "macOS apps") return { state: "complete", notFound: true };
    const broad = operation.body.query === "Mac apps";
    return { state: "complete", output: { posts: [rawPost(broad ? "indirect" : "initial", broad ? "Mac apps I use daily" : "Favourite Mac apps", "Actual source content for the evaluator.")] } };
  }, poll: async () => { throw new Error("No polling expected"); } };
  const created = await engine.createDiscoveryJob(macDiscoveryProduct(), [], "this-month");
  const complete = await finishJob(engine, created.jobId, provider, () => tick(500));
  assert.equal(complete.results.posts.length, 1); assert.equal(complete.results.posts[0].id, "indirect");
  assert.equal(complete.results.posts[0].evaluationMode, "local-ai");
  assert.equal(evaluated.filter(id => id === "initial").length, 1); assert.equal(evaluated.filter(id => id === "indirect").length, 1);
});

function rawPost(id, title, text = null) {
  return { id, title, text, url: `https://www.reddit.com/r/sales/comments/${id}/example/`, subreddit: "sales", author: { handle: "actual_author" }, likes: null, comments: 0, postedAt: null };
}

function audienceEvaluation(id, fit, category = "workflow-discussions", reason = "Relevant audience activities from the supplied conversation.", opportunity = 45) {
  return { id, audienceFitScore: fit, participationOpportunityScore: opportunity, audienceFitReason: reason, participationReason: "Useful discussion may be appropriate; check community rules first.", category, buyerIntent: false };
}

test("generates fifteen to twenty audience ecosystem queries and executes only a selected budget", async () => {
  const { planner, engine } = modules();
  const plan = await planner.generateQueryPlan(planner.basicProfile(sampleProduct()));
  assert.ok(plan.length >= 15 && plan.length <= 20);
  assert.ok(plan.some(query => query.category === "brand"));
  for (const category of ["recommendation", "discovery", "community", "use-case"]) assert.ok(plan.some(query => query.category === category), category);
  assert.ok(!plan.some(query => ["problem", "buying-intent"].includes(query.category)));
  assert.ok(plan.some(query => query.category === "competitor"));
  assert.ok(plan.filter(query => !query.text.includes("CallNotes")).length > 10);
  assert.equal(new Set(plan.map(query => query.text.toLowerCase().split(" ").sort().join(" "))).size, plan.length);
  const selected = engine.selectSearchQueries(plan, 6);
  assert.equal(selected.length, 6);
  assert.equal(new Set(selected.map(query => query.category)).size, 6);
  assert.equal(selected.filter(query => query.category === "brand").length, 0);
  assert.ok(selected.some(query => query.category === "community"));
  assert.ok(!plan.some(query => query.text.includes(".com")));
});

test("semantic fallback discovers a paraphrased buyer problem without exact product keywords", () => {
  const { relevance, server } = modules();
  const [post] = server.normalizePosts({ posts: [rawPost("semantic", "How can I stop forgetting what clients agreed on video chats?")] }, "customer agreements");
  const result = relevance.basicRelevance(post, sampleProduct("UnknownStartup"));
  assert.equal(result.matchType, "use-case");
  assert.ok(result.relevance >= 70 && result.relevance <= 89);
  assert.equal(result.evaluationMode, "basic");
  const [irrelevant] = server.normalizePosts({ posts: [rawPost("cats", "My cat likes sleeping in cardboard boxes")] }, "generic");
  assert.ok(relevance.basicRelevance(irrelevant, sampleProduct()).relevance < 40);
});

test("AI evaluation cannot invent posts, metrics, or direct brand mentions", async () => {
  const { relevance, server } = modules({ "./discovery-ai": {
    localJson: async () => ({ results: [
      audienceEvaluation("semantic", 999, "direct-brand-mentions", "Solves the same customer-agreement problem."),
      audienceEvaluation("invented", 100, "direct-brand-mentions", "A fabricated post."),
    ] }),
  } });
  const [post] = server.normalizePosts({ posts: [rawPost("semantic", "How do I remember customer agreements after video chats?")] }, "customer agreements");
  const [result] = await relevance.evaluateRelevance([post], sampleProduct());
  assert.equal(result.id, "semantic"); assert.equal(result.relevance, 100); assert.equal(result.matchType, "use-case");
  assert.equal(result.score, null); assert.equal(result.comments, 0); assert.equal(result.title, post.title);
  assert.equal(result.evaluationMode, "local-ai");
});

test("deduplicates post IDs, canonical URLs and highly similar content", () => {
  const { relevance, server } = modules();
  const posts = server.normalizePosts({ posts: [
    rawPost("dup", "How do sales teams capture customer agreements and sync accurate meeting summaries?", "Need a better workflow."),
    { ...rawPost("t3_dup", "How do sales teams capture customer agreements and sync accurate meeting summaries?"), url: "https://old.reddit.com/r/sales/comments/dup/other_slug/?utm_source=test" },
    rawPost("crosspost", "How do sales teams capture customer agreements and sync accurate meeting summaries?", "Need a better workflow."),
  ] }, "meeting summaries");
  const unique = relevance.deduplicatePosts(posts);
  assert.equal(unique.length, 1);
  assert.equal(unique[0].url, "https://www.reddit.com/r/sales/comments/dup/");
  assert.equal(unique[0].score, null);
});

async function finishJob(engine, id, provider, tick) {
  let view;
  for (let step = 0; step < 60; step++) {
    tick(); view = await engine.advanceDiscoveryJob(id, provider);
    if (view.status !== "running") return view;
  }
  throw new Error(`Job failed to finish: ${JSON.stringify(view)}`);
}

test("established brands, new startups, unfamiliar names, clear problem spaces and no-match products", async t => {
  t.mock.method(console, "info", () => {});
  const originalNow = Date.now;
  const previousAi = process.env.OLLAMA_MODEL; delete process.env.OLLAMA_MODEL;
  let time = originalNow(); Date.now = () => time;
  try {
    for (const scenario of [
      { name: "EstablishedNotes", title: "EstablishedNotes review: meeting notes for sales", type: "mention" },
      { name: "TinyNewStartup", title: "How can I stop forgetting customer agreements after video chats?", type: "use-case" },
      { name: "Qzvanta", title: "Looking for call transcription software", type: "use-case" },
      { name: "SalesCapture", title: "How do I sync meeting notes into HubSpot?", type: "use-case" },
      { name: "NoDiscussion", title: "My cat loves cardboard boxes", type: null },
    ]) {
      const { engine } = modules();
      let submitted = 0;
      const provider = {
        id: "fake-free", start: async operation => {
          submitted++;
          assert.ok(operation.endpoint.startsWith("/free/reddit/"));
          if (operation.endpoint === "/free/reddit/search") return { state: "complete", output: { posts: [rawPost("real", scenario.title, "Actual returned text.")] } };
          if (operation.endpoint === "/free/reddit/subreddit-posts") return { state: "complete", output: { posts: [] } };
          return { state: "complete", notFound: true };
        }, poll: async () => { throw new Error("No async run expected"); },
      };
      const created = await engine.createDiscoveryJob(sampleProduct(scenario.name), [], "this-month");
      const completed = await finishJob(engine, created.jobId, provider, () => { time += 2000; });
      assert.ok(submitted <= 10);
      assert.equal(completed.status, "complete");
      if (scenario.type) {
        assert.equal(completed.results.posts.length, 1, scenario.name);
        assert.equal(completed.results.posts[0].matchType, scenario.type, scenario.name);
        assert.ok(completed.results.posts[0].relevance <= 100);
      } else assert.deepEqual(completed.results.posts, []);
      const cached = await engine.createDiscoveryJob(sampleProduct(scenario.name), [], "this-month");
      assert.equal(cached.jobId, created.jobId);
    }
  } finally { Date.now = originalNow; if (previousAi === undefined) delete process.env.OLLAMA_MODEL; else process.env.OLLAMA_MODEL = previousAi; }
});

test("polls slow runs without resubmitting and prevents concurrent duplicate execution", async t => {
  t.mock.method(console, "info", () => {});
  const previousConcurrency = process.env.DISCOVERY_CONCURRENCY;
  process.env.DISCOVERY_CONCURRENCY = "2";
  const { engine } = modules();
  const originalNow = Date.now; let time = originalNow(); Date.now = () => time;
  let starts = 0; let polls = 0;
  const provider = {
    id: "fake-free", start: async () => { starts++; return { state: "running", runId: "real_provider_run" }; },
    poll: async () => { polls++; return { state: "complete", output: { posts: [] } }; },
  };
  try {
    const job = await engine.createDiscoveryJob(sampleProduct(), [], "this-week");
    await engine.advanceDiscoveryJob(job.jobId, provider); time += 2000;
    await Promise.all([engine.advanceDiscoveryJob(job.jobId, provider), engine.advanceDiscoveryJob(job.jobId, provider)]);
    assert.ok(starts <= 2);
    time += 3000;
    await engine.advanceDiscoveryJob(job.jobId, provider);
    assert.equal(starts, 2); assert.equal(polls, 2);
    const completed = await finishJob(engine, job.jobId, provider, () => { time += 2000; });
    assert.equal(completed.status, "complete"); assert.ok(starts <= 8);
  } finally { Date.now = originalNow; if (previousConcurrency === undefined) delete process.env.DISCOVERY_CONCURRENCY; else process.env.DISCOVERY_CONCURRENCY = previousConcurrency; }
});

test("quota exhaustion stops submissions and preserves collected conversations", async t => {
  t.mock.method(console, "info", () => {});
  const { engine, shared } = modules();
  const originalNow = Date.now; let time = originalNow(); Date.now = () => time;
  let calls = 0;
  const provider = {
    id: "fake-free", start: async () => {
      calls++;
      if (calls > 1) throw new shared.DiscoveryError("Free daily quota exhausted.", 429);
      return { state: "complete", output: { posts: [rawPost("saved", "How do I sync meeting notes into HubSpot?")] } };
    }, poll: async () => { throw new Error("No async run"); },
  };
  try {
    const job = await engine.createDiscoveryJob(sampleProduct(), [], "this-month");
    const completed = await finishJob(engine, job.jobId, provider, () => { time += 2000; });
    assert.equal(completed.status, "partial"); assert.equal(completed.results.posts.length, 1);
    assert.equal(calls, 2); assert.ok(completed.results.warnings.some(warning => /quota/i.test(warning)));
  } finally { Date.now = originalNow; }
});

test("free quota reservations are atomic, persist across restarts, and reset daily in UTC", async () => {
  const { mkdtemp, rm } = await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  const { resolve, join, sep } = await import("node:path");
  const temporary = await mkdtemp(join(tmpdir(), "paidreply-quota-test-"));
  const names = ["DISCOVERY_STORE", "DISCOVERY_DATA_DIR", "DISCOVERY_HOURLY_LIMIT", "DISCOVERY_DAILY_LIMIT", "DISCOVERY_ALL_FREE_DAILY_LIMIT"];
  const previous = Object.fromEntries(names.map(name => [name, process.env[name]]));
  Object.assign(process.env, { DISCOVERY_STORE: "file", DISCOVERY_DATA_DIR: temporary, DISCOVERY_HOURLY_LIMIT: "3", DISCOVERY_DAILY_LIMIT: "3", DISCOVERY_ALL_FREE_DAILY_LIMIT: "3" });
  try {
    const first = modules({}, true);
    const reservations = await Promise.allSettled(Array.from({ length: 10 }, () => first.quota.reserveFreeCall()));
    assert.equal(reservations.filter(result => result.status === "fulfilled").length, 3);
    const restarted = modules({}, true);
    await assert.rejects(restarted.quota.reserveFreeCall(), error => error.status === 429);
    process.env.DISCOVERY_HOURLY_LIMIT = "50";
    const tomorrow = new Date(); tomorrow.setUTCHours(24, 0, 1, 0);
    const usage = await restarted.quota.reserveFreeCall(tomorrow.getTime());
    assert.equal(usage.day, 1);
    process.env.DISCOVERY_HOURLY_LIMIT = "999"; process.env.DISCOVERY_DAILY_LIMIT = "999"; process.env.DISCOVERY_ALL_FREE_DAILY_LIMIT = "999";
    assert.equal(first.config.discoveryConfig().hourlyLimit, 50);
    assert.equal(first.config.discoveryConfig().dailyLimit, 200);
    assert.equal(first.config.discoveryConfig().allFreeDailyLimit, 300);
  } finally {
    for (const name of names) if (previous[name] === undefined) delete process.env[name]; else process.env[name] = previous[name];
    assert.ok(resolve(temporary).startsWith(resolve(tmpdir()) + sep));
    await rm(temporary, { recursive: true, force: true });
  }
});

test("the local AI adapter never calls a paid or cloud inference endpoint", async () => {
  const previousModel = process.env.OLLAMA_MODEL; const previousBase = process.env.OLLAMA_BASE_URL;
  const { ai } = modules(); let calls = 0;
  const transport = async () => { calls++; return Response.json({ message: { content: '{"ok":true}' } }); };
  try {
    process.env.OLLAMA_MODEL = "local-test"; process.env.OLLAMA_BASE_URL = "https://api.openai.com";
    assert.equal(await ai.localJson("test", {}, undefined, transport), null); assert.equal(calls, 0);
    process.env.OLLAMA_BASE_URL = "http://127.0.0.1:11434"; process.env.OLLAMA_MODEL = "model:cloud";
    assert.equal(await ai.localJson("test", {}, undefined, transport), null); assert.equal(calls, 0);
    process.env.OLLAMA_MODEL = "local-test";
    assert.deepEqual(await ai.localJson("test", {}, undefined, transport), { ok: true }); assert.equal(calls, 1);
  } finally {
    if (previousModel === undefined) delete process.env.OLLAMA_MODEL; else process.env.OLLAMA_MODEL = previousModel;
    if (previousBase === undefined) delete process.env.OLLAMA_BASE_URL; else process.env.OLLAMA_BASE_URL = previousBase;
  }
});

test("product capabilities outrank repeated release-status marketing in the basic fallback", () => {
  const { website, planner } = modules();
  const preview = website.extractWebsite([{ url: "https://supabase.com/", html: `<title>Supabase</title><meta name="description" content="Build applications with a Postgres database, Authentication, Data APIs, Edge Functions and Vector embeddings."><main><h1>Postgres Database</h1><h2>Authentication</h2><h2>Edge Functions</h2><h2>Vector</h2>${'<p>Public alpha preview. GA database. Public alpha.</p>'.repeat(20)}<p>User authentication and vector search are built into your backend.</p></main>` }]);
  assert.equal(preview.product.features[0], "Postgres database");
  assert.ok(preview.product.features.includes("user authentication"));
  assert.ok(preview.product.features.includes("vector embeddings"));
  assert.ok(!preview.product.features.some(feature => /public alpha|ga database/i.test(feature)));
  const profile = planner.basicProfile(preview.product);
  assert.equal(profile.industry, "Software development");
  assert.equal(profile.category, "Backend development platform");
  assert.ok(planner.basicQueryPlan(profile).slice(0, 6).some(query => /postgres/i.test(query.text)));
});

test("enriches promising results with the inspected free post, subreddit and comment schemas", async t => {
  t.mock.method(console, "info", () => {});
  const previousEnrichment = process.env.DISCOVERY_ENRICHMENT;
  process.env.DISCOVERY_ENRICHMENT = "true";
  t.after(() => { if (previousEnrichment === undefined) delete process.env.DISCOVERY_ENRICHMENT; else process.env.DISCOVERY_ENRICHMENT = previousEnrichment; });
  const { engine } = modules();
  const originalNow = Date.now; let time = originalNow(); Date.now = () => time;
  const endpoints = [];
  const initial = { ...rawPost("enrich", "Looking for call transcription software"), comments: 3 };
  const provider = {
    id: "fake-free", start: async operation => {
      endpoints.push(operation.endpoint);
      if (operation.endpoint === "/free/reddit/search") return { state: "complete", output: { posts: [initial] } };
      if (operation.endpoint === "/free/reddit/post") {
        assert.equal(operation.body.post, "enrich");
        return { state: "complete", output: { ...initial, text: "We need to remember customer agreements and sync them to HubSpot.", likes: 12 } };
      }
      if (operation.endpoint === "/free/reddit/subreddit-posts") {
        assert.deepEqual(operation.body, { subreddit: "sales", sort: "top", limit: 10, postedWithin: "this-month" });
        return { state: "complete", output: { posts: [] } };
      }
      if (operation.endpoint === "/free/reddit/comments") {
        assert.deepEqual(operation.body, { post: "enrich", limit: 10 });
        return { state: "complete", output: { comments: [{ id: "actual_comment", text: "CallNotes helped our team.", author: { handle: "actual_author" }, likes: 2 }] } };
      }
      throw new Error("Unexpected endpoint");
    }, poll: async () => { throw new Error("No async run expected"); },
  };
  try {
    const job = await engine.createDiscoveryJob(sampleProduct(), [], "this-month");
    const complete = await finishJob(engine, job.jobId, provider, () => { time += 2000; });
    assert.ok(endpoints.includes("/free/reddit/post")); assert.ok(endpoints.includes("/free/reddit/comments")); assert.ok(endpoints.includes("/free/reddit/subreddit-posts"));
    assert.ok(endpoints.length <= 10);
    assert.match(complete.results.posts[0].text, /customer agreements/);
    assert.equal(complete.results.posts[0].commentsPreview[0].id, "actual_comment");
    assert.equal(complete.results.posts[0].score, 12);
  } finally { Date.now = originalNow; }
});

test("stops new searches early when enough strong conversations are already available", async t => {
  t.mock.method(console, "info", () => {});
  const { engine } = modules();
  const originalNow = Date.now; let time = originalNow(); Date.now = () => time;
  let searches = 0;
  const provider = {
    id: "fake-free", start: async operation => {
      if (operation.endpoint === "/free/reddit/search") {
        searches++;
        return { state: "complete", output: { posts: Array.from({ length: 6 }, (_, index) => rawPost(`unique${index}`, `CallNotes sales meeting notes ${index}`, `Actual experience ${index}.`)) } };
      }
      return { state: "complete", output: { posts: [] } };
    }, poll: async () => { throw new Error("No async run expected"); },
  };
  try {
    const job = await engine.createDiscoveryJob(sampleProduct(), [], "this-month");
    const completed = await finishJob(engine, job.jobId, provider, () => { time += 2000; });
    assert.ok(searches <= 2); assert.equal(completed.results.posts.length, 6);
  } finally { Date.now = originalNow; }
});

test("a null search snippet is enriched before an otherwise relevant conversation is discarded", async t => {
  t.mock.method(console, "info", () => {});
  const { engine } = modules();
  const originalNow = Date.now; let time = originalNow(); Date.now = () => time;
  let details = 0;
  const vague = rawPost("missingbody", "Need help choosing something");
  const provider = {
    id: "fake-free", start: async operation => {
      if (operation.endpoint === "/free/reddit/search") return { state: "complete", output: { posts: [vague] } };
      if (operation.endpoint === "/free/reddit/post") {
        details++;
        return { state: "complete", output: { ...vague, text: "How can I stop forgetting customer agreements after video chats? We need automatic meeting summaries." } };
      }
      return { state: "complete", output: { posts: [] } };
    }, poll: async () => { throw new Error("No async run expected"); },
  };
  try {
    const job = await engine.createDiscoveryJob(sampleProduct("NewStartup"), [], "this-month");
    const complete = await finishJob(engine, job.jobId, provider, () => { time += 2000; });
    assert.equal(details, 1);
    assert.equal(complete.results.posts.length, 1);
    assert.equal(complete.results.posts[0].matchType, "use-case");
    assert.ok(complete.results.posts[0].relevance >= 70);
  } finally { Date.now = originalNow; }
});

test("classifies the business behind diverse websites rather than their displayed content", async () => {
  const { website, planner } = modules();
  for (const site of websiteBusinesses) {
    const preview = website.extractWebsite(businessPages(site));
    const profile = preview.product;
    assert.equal(profile.name, site.name, site.name);
    assert.equal(profile.businessType, site.type, `${site.name}: ${JSON.stringify(profile)}`);
    assert.match(profile.category, site.category, site.name);
    assert.equal(profile.validation.status, "validated");
    assert.ok(profile.classificationConfidence >= .75);
    assert.ok(profile.fieldEvidence.businessType.length > 0);
    for (const field of ["category", "industry", "purpose", "features", "audiences"]) {
      for (const proof of profile.fieldEvidence[field] || []) {
        assert.ok(proof.supportingText && proof.sourceUrl && proof.evidenceId);
        assert.ok(proof.confidence > 0 && proof.confidence <= 1);
      }
    }
    const plan = await planner.generateQueryPlan(profile, ["Gold Front", "Designers Gold Front", "Ethiack"]);
    assert.ok(plan.length > 0, site.name);
    assert.ok(!plan.some(query => /Gold Front|Ethiack|fitlab|Nominees|Latest/i.test(query.text)), `${site.name}: ${JSON.stringify(plan)}`);
    assert.ok(![profile.category, profile.industry, ...profile.features].some(value => value && /Gold Front|Ethiack|fitlab|Nominees|Latest/i.test(value)), site.name);
    if (["Directory", "Marketplace", "E-commerce store", "Media/publication"].includes(site.type)) assert.ok(!profile.features.some(value => /postgres|notetaker|authentication/i.test(value)), site.name);
  }
});

test("award and showcase classifications are grounded and independent of the brand name", () => {
  const { website, planner } = modules();
  for (const site of websiteBusinesses.filter(site => site.type === "Portfolio/showcase platform")) {
    const profile = website.extractWebsite(businessPages(site)).product;
    assert.match(profile.businessTypeLabel, /website awards.*showcase/i);
    assert.equal(profile.industry, "Web design and digital creativity");
    assert.ok(profile.features.includes("Website submissions"));
    assert.ok(profile.features.includes("Design awards"));
    assert.ok(profile.features.includes("Website inspiration"));
    assert.ok(profile.audiences.some(value => /designers/i.test(value)));
    const queries = planner.basicQueryPlan(profile);
    assert.ok(queries.some(query => /awards|inspiration|submissions/i.test(query.text) && !query.text.includes(site.name)));
  }
  for (const name of ["business-profile", "business-understanding", "website-content"]) assert.doesNotMatch(readFileSync(new URL(`../src/lib/${name}.ts`, import.meta.url), "utf8"), /awwwards|ethiack|gold front|fitlab/i);
});

test("unsupported categories and featured Product schema remain unknown rather than guessed", () => {
  const { website, planner } = modules();
  const preview = website.extractWebsite([{ url: "https://unexplained.com/", html: '<title>Unexplained</title><meta name="description" content="Welcome to Unexplained. Find out more about us."><main><section class="featured"><h1>Gold Front</h1><p>Gold Front is a project management software platform.</p></section><h2>Latest</h2></main><script type="application/ld+json">{"@type":"ItemList","itemListElement":[{"@type":"SoftwareApplication","name":"Gold Front","description":"A SaaS database platform."}]}</script>' }]);
  assert.equal(preview.product.businessType, null);
  assert.equal(preview.product.category, null);
  assert.equal(preview.product.industry, null);
  assert.equal(preview.product.purpose, null);
  assert.deepEqual(preview.product.features, []);
  assert.ok(planner.basicQueryPlan(preview.product).every(query => /Unexplained|unexplained.com/.test(query.text)));
});

test("AI claims must cite primary evidence, preserve identity, and reject third-party attributes", () => {
  const { website, understanding } = modules();
  const base = website.extractWebsite(businessPages(websiteBusinesses[0])).product;
  const primary = base.sourceBlocks.find(item => item.scope === "primary");
  const secondary = base.sourceBlocks.find(item => item.scope === "secondary" && item.text === "Ethiack");
  assert.ok(primary && secondary);
  const candidate = {
    name: { value: "Gold Front", evidenceIds: [primary.id], confidence: 1 },
    category: { value: "Ethiack", evidenceIds: [secondary.id], confidence: 1 },
    industry: { value: "Gold Front", evidenceIds: [primary.id], confidence: 1 },
    features: [{ value: "fitlab", evidenceIds: [secondary.id], confidence: 1 }],
  };
  const result = understanding.validateBusinessProposal(base, candidate);
  assert.ok(result.issues.length >= 4);
  assert.equal(result.profile.name, "Awwwards");
  assert.equal(result.profile.category, base.category);
  assert.equal(result.profile.industry, base.industry);
  assert.ok(!result.profile.features.includes("fitlab"));
});

test("query validation rejects unrelated proper names even when a real brand is present", () => {
  const { website, business } = modules();
  const profile = website.extractWebsite(businessPages(websiteBusinesses[0])).product;
  for (const query of ["Awwwards Gold Front", "Designers Gold Front", "Awwwards Banana Farming", "Awwwards banana farming", "Ethiack", "Latest Nominees"]) assert.equal(business.businessQueryAllowed(profile, query), false, query);
  for (const query of ["Awwwards reviews", "Awwwards alternatives", "Awwwards website submissions", "website design inspiration", "web design awards"]) assert.equal(business.businessQueryAllowed(profile, query), true, query);
});

test("inconsistent AI classification triggers a second analysis and retains supported facts", async () => {
  let analyses = 0;
  const { website, understanding } = modules({ "./discovery-ai": { localJson: async () => {
    analyses++;
    if (analyses === 1) return { category: { value: "Unrelated Featured Business", evidenceIds: ["missing"], confidence: 1 } };
    return { checks: { categoryDescribesBusiness: false, nameIdentifiesBusiness: true, featuresAreOffered: false, audienceSupported: true, problemsSupported: true, noDisplayedContentContamination: false }, correctedProfile: null };
  } } });
  const base = website.extractWebsite(businessPages(websiteBusinesses[0])).product;
  const profile = await understanding.understandBusiness(base);
  assert.equal(analyses, 2);
  assert.equal(profile.validation.status, "repaired");
  assert.equal(profile.validation.aiReviewed, true);
  assert.equal(profile.businessType, "Portfolio/showcase platform");
  assert.equal(profile.category, base.category);
});

function diagnosticSetup(t, environment = {}, overrides = {}) {
  t.mock.method(console, "info", () => {});
  const values = { OLLAMA_MODEL: undefined, DISCOVERY_CONCURRENCY: "1", DISCOVERY_RETRIES: "1", DISCOVERY_MAX_SEARCHES: "3", DISCOVERY_FALLBACK_SEARCHES: "0", ...environment };
  const previous = Object.fromEntries(Object.keys(values).map(key => [key, process.env[key]]));
  for (const [key, value] of Object.entries(values)) if (value === undefined) delete process.env[key]; else process.env[key] = value;
  const originalNow = Date.now; let time = originalNow(); Date.now = () => time;
  t.after(() => { Date.now = originalNow; for (const [key, value] of Object.entries(previous)) if (value === undefined) delete process.env[key]; else process.env[key] = value; });
  const plan = [
    { text: "CallNotes", category: "brand", priority: 100 },
    { text: "call transcription", category: "category", priority: 90 },
    { text: "meeting summaries", category: "problem", priority: 80 },
  ];
  return { ...modules({ "./discovery-planner": { generateQueryPlan: async () => plan }, ...overrides }), tick: (ms = 3000) => { time += ms; }, now: () => time };
}

test("a lost submission response is recovered from the exact Monid run without another POST", async t => {
  t.mock.method(console, "info", () => {});
  process.env.MONID_API_KEY = "never_log_this_secret";
  const { provider } = modules(); const submitted = Date.now(); const paths = [];
  const action = { endpoint: "/free/reddit/search", body: { query: "website submissions", limit: 10, postedWithin: "this-month" } };
  const transport = async (url, options) => {
    paths.push(url);
    if (url.endsWith("/inspect")) return Response.json({ price: { amount: 0 } });
    if (url.endsWith("/run")) throw new DOMException("lost response", "TimeoutError");
    if (url.endsWith("runs?limit=30")) return Response.json({ items: [{ runId: "01ARZ3NDEKTSV4RRFFQ69G5FAW", provider: "sft", endpoint: action.endpoint, createdAt: new Date(submitted).toISOString() }, { runId: "01ARZ3NDEKTSV4RRFFQ69G5FAV", provider: "sft", endpoint: action.endpoint, createdAt: new Date(submitted + 1).toISOString() }] });
    assert.equal(options.method, "GET");
    return Response.json({ runId: url.endsWith("01ARZ3NDEKTSV4RRFFQ69G5FAW") ? "01ARZ3NDEKTSV4RRFFQ69G5FAW" : "01ARZ3NDEKTSV4RRFFQ69G5FAV", provider: "sft", endpoint: action.endpoint, status: "COMPLETED", input: { body: { ...action.body, query: url.endsWith("01ARZ3NDEKTSV4RRFFQ69G5FAW") ? "unrelated query" : action.body.query } }, providerResponse: { httpStatus: 200 }, output: { posts: [rawPost("recovered", "A real discussion")] } });
  };
  const adapter = provider.createMonidProvider(transport);
  await assert.rejects(adapter.start(action), error => error.status === 504 && error.details.uncertainSubmission && error.details.code === "request_timeout");
  const result = await adapter.recover(action, submitted);
  assert.equal(result.state, "complete"); assert.equal(result.output.posts[0].id, "recovered");
  assert.equal(paths.filter(path => path.endsWith("/run")).length, 1);
  assert.equal(paths.filter(path => path.includes("runs/")).length, 2);
});

test("recovery reads past a slow or expired neighbouring receipt without replaying searches", async t => {
  diagnosticSetup(t); process.env.MONID_API_KEY = "test_receipt_recovery";
  const { provider } = modules();
  const submitted = Date.now();
  const action = { endpoint: "/free/reddit/search", body: { query: "Reddit marketing brands", limit: 10, postedWithin: "this-month" } };
  const ids = ["01ARZ3NDEKTSV4RRFFQ69G5FAW", "01ARZ3NDEKTSV4RRFFQ69G5FAV"];
  for (const failure of ["timeout", "expired"]) {
    const paths = [];
    const adapter = provider.createMonidProvider(async (url, options) => {
      paths.push(url); assert.equal(options.method, "GET");
      if (url.includes("runs?")) return Response.json({ items: ids.map((runId, index) => ({ runId, provider: "sft", endpoint: action.endpoint, createdAt: new Date(submitted + index).toISOString() })) });
      if (url.endsWith(ids[0])) {
        if (failure === "timeout") throw new DOMException("Slow unrelated receipt", "TimeoutError");
        return Response.json({}, { status: 404 });
      }
      return Response.json({ runId: ids[1], provider: "sft", endpoint: action.endpoint, status: "COMPLETED", input: { body: action.body }, providerResponse: { httpStatus: 200 }, output: { posts: [rawPost("saved", "Actual saved conversation")] } });
    });
    const run = await adapter.recover(action, submitted);
    assert.equal(run.state, "complete"); assert.equal(run.output.posts[0].id, "saved");
    assert.equal(paths.length, 3); assert.equal(paths.filter(path => path.endsWith("/run")).length, 0);
  }
});

test("recovery preserves retryable read errors and respects rate limiting instead of reporting no match", async t => {
  diagnosticSetup(t); process.env.MONID_API_KEY = "test_receipt_errors";
  const { provider } = modules(); const submitted = Date.now();
  const action = { endpoint: "/free/reddit/search", body: { query: "Reddit marketing brands" } };
  for (const rateLimited of [false, true]) {
    let reads = 0;
    const adapter = provider.createMonidProvider(async url => {
      if (url.includes("runs?")) return Response.json({ items: ["01ARZ3NDEKTSV4RRFFQ69G5FAW", "01ARZ3NDEKTSV4RRFFQ69G5FAV"].map(runId => ({ runId, provider: "sft", endpoint: action.endpoint, createdAt: new Date(submitted).toISOString() })) });
      reads++;
      if (rateLimited) return Response.json({}, { status: 429, headers: { "Retry-After": "7" } });
      throw new DOMException("Receipt read timed out", "TimeoutError");
    });
    await assert.rejects(adapter.recover(action, submitted), error => rateLimited ? error.status === 429 && error.details.retryAfterMs === 7000 : error.details.code === "request_timeout");
    assert.equal(reads, rateLimited ? 1 : 2);
  }
});

test("a recovered running receipt clears the stale submission timeout message", async t => {
  const { engine, shared, tick } = diagnosticSetup(t); let submissions = 0;
  const provider = { id: "fake-free", start: async () => { submissions++; throw new shared.DiscoveryError("The Monid request exceeded its time limit.", 504, { code: "request_timeout", retryable: true, uncertainSubmission: true }); }, recover: async () => ({ state: "running", runId: "accepted-receipt", httpStatus: 200 }), poll: async () => ({ state: "complete", notFound: true }) };
  const job = await engine.createDiscoveryJob(sampleProduct(), [], "this-month");
  await engine.advanceDiscoveryJob(job.jobId, provider); tick();
  const recovering = await engine.advanceDiscoveryJob(job.jobId, provider);
  assert.equal(recovering.results.queryStatuses[0].state, "recovering");
  assert.match(recovering.results.queryStatuses[0].failureReason, /Checking Monid's saved run/);
  tick(); const running = await engine.advanceDiscoveryJob(job.jobId, provider);
  assert.equal(running.results.queryStatuses[0].state, "running");
  assert.equal(running.results.queryStatuses[0].failureReason, undefined);
  assert.equal(submissions, 1);
});

test("network failures differ from timeouts and do not leak API secrets in structured logs", async t => {
  const logs = []; t.mock.method(console, "info", line => logs.push(JSON.parse(line)));
  process.env.MONID_API_KEY = "private_key_must_not_appear";
  for (const [failure, code, status] of [[new TypeError("fetch failed"), "network_error", 502], [new DOMException("timeout", "TimeoutError"), "request_timeout", 504]]) {
    const { provider } = modules();
    const adapter = provider.createMonidProvider(async url => { if (url.endsWith("/inspect")) return Response.json({ price: { amount: 0 } }); throw failure; });
    await assert.rejects(adapter.start({ endpoint: "/free/reddit/search", body: { query: "call transcription" } }), error => error.details.code === code && error.status === status && error.details.uncertainSubmission);
  }
  const log = logs.find(item => item.event === "provider_request_failed");
  for (const field of ["query", "provider", "durationMs", "retryCount", "reason"]) assert.ok(field in log, field);
  assert.doesNotMatch(JSON.stringify(logs), /private_key_must_not_appear|Authorization/);
});

test("Retry-After handles seconds and HTTP dates at the gateway and provider layers", async t => {
  t.mock.method(console, "info", () => {});
  process.env.MONID_API_KEY = "test_throttle";
  for (const nested of [false, true]) {
    const { provider } = modules();
    assert.equal(provider.retryAfterMs("7"), 7000);
    const date = new Date(Math.ceil(Date.now() / 1000) * 1000 + 10000).toUTCString();
    assert.ok(provider.retryAfterMs(date) >= 9000); assert.equal(provider.retryAfterMs("invalid"), undefined);
    const adapter = provider.createMonidProvider(async url => url.endsWith("/inspect") ? Response.json({ price: { amount: 0 } }) : nested ? Response.json({ status: "COMPLETED", providerResponse: { httpStatus: 429, headers: { "Retry-After": "7" } } }) : Response.json({}, { status: 429, headers: { "Retry-After": "7" } }));
    await assert.rejects(adapter.start({ endpoint: "/free/reddit/search", body: { query: "test" } }), error => error.status === 429 && error.details.retryAfterMs === 7000 && !error.details.uncertainSubmission);
  }
});

test("only a confirmed failed query is retried; successful and empty searches remain distinct", async t => {
  const { engine, shared, tick } = diagnosticSetup(t);
  const counts = new Map();
  const provider = { id: "fake-free", start: async operation => {
    if (operation.endpoint !== "/free/reddit/search") return { state: "complete", notFound: true };
    const query = operation.body.query; const count = (counts.get(query) || 0) + 1; counts.set(query, count);
    if (query === "call transcription" && count === 1) throw new shared.DiscoveryError("Confirmed upstream timeout", 504, { code: "provider_error", retryable: true, providerHttpStatus: 504 });
    return query === "meeting summaries" ? { state: "complete", notFound: true, providerHttpStatus: 404 } : { state: "complete", output: { posts: [rawPost(query === "CallNotes" ? "saved" : "retried", "CallNotes meeting notes for sales", "Real returned text")] }, httpStatus: 200, providerHttpStatus: 200 };
  }, poll: async () => { throw new Error("No pending run"); } };
  const created = await engine.createDiscoveryJob(sampleProduct(), [], "this-month");
  const completed = await finishJob(engine, created.jobId, provider, tick);
  assert.equal(counts.get("CallNotes"), 1); assert.equal(counts.get("call transcription"), 2); assert.equal(counts.get("meeting summaries"), 1);
  assert.equal(completed.results.queriesSucceeded, 3); assert.equal(completed.results.queriesFailed, 0); assert.equal(completed.results.queriesEmpty, 1);
  assert.equal(completed.results.queryStatuses.find(query => query.query === "call transcription").retryCount, 1);
  assert.equal(completed.results.queryStatuses.find(query => query.query === "meeting summaries").state, "empty");
  assert.ok(completed.results.posts.some(post => post.id === "saved"));
});

test("short 429 cooldowns pause new submissions and retry the failed query after Retry-After", async t => {
  const { engine, shared, tick, now } = diagnosticSetup(t);
  const submissions = []; let throttled = false; let retryAt;
  const provider = { id: "fake-free", start: async operation => {
    submissions.push({ query: operation.body.query, time: now() });
    if (!throttled) { throttled = true; retryAt = now() + 12000; throw new shared.DiscoveryError("Throttled", 429, { retryAfterMs: 12000, retryable: true }); }
    assert.ok(now() >= retryAt);
    return { state: "complete", notFound: true };
  }, poll: async () => { throw new Error("No pending run"); } };
  const created = await engine.createDiscoveryJob(sampleProduct(), [], "this-month");
  await engine.advanceDiscoveryJob(created.jobId, provider); tick();
  let view = await engine.advanceDiscoveryJob(created.jobId, provider);
  assert.equal(view.results.queryStatuses[0].state, "retrying"); assert.equal(submissions.length, 1);
  tick(5000); await engine.advanceDiscoveryJob(created.jobId, provider); assert.equal(submissions.length, 1);
  tick(7000); view = await finishJob(engine, created.jobId, provider, tick);
  assert.equal(view.status, "complete"); assert.equal(submissions.filter(item => item.query === submissions[0].query).length, 2);
});

test("uncertain submissions are reconciled and polled without being resubmitted", async t => {
  const { engine, shared, tick } = diagnosticSetup(t);
  let starts = 0; let recoveries = 0; let polls = 0;
  const provider = { id: "fake-free", start: async operation => {
    if (operation.body.query === "CallNotes") { starts++; throw new shared.DiscoveryError("Lost response", 504, { uncertainSubmission: true, retryable: true }); }
    return { state: "complete", notFound: true };
  }, recover: async () => { recoveries++; return { state: "running", runId: "accepted_run" }; }, poll: async () => { polls++; return { state: "complete", output: { posts: [rawPost("recovered", "CallNotes sales meeting notes", "Source content")] } }; } };
  const created = await engine.createDiscoveryJob(sampleProduct(), [], "this-month");
  const view = await finishJob(engine, created.jobId, provider, tick);
  assert.equal(starts, 1); assert.equal(recoveries, 1); assert.equal(polls, 1);
  assert.equal(view.results.queryStatuses.find(query => query.query === "CallNotes").state, "succeeded"); assert.equal(view.results.queryStatuses.find(query => query.query === "CallNotes").attempts, 1);
  assert.equal(view.results.posts[0].id, "recovered");
});

test("accepted background runs occupy concurrency slots between HTTP requests", async t => {
  const { engine, tick } = diagnosticSetup(t);
  let starts = 0; let active = 0; const polls = new Map();
  const provider = { id: "fake-free", start: async () => {
    starts++; active++; assert.equal(active, 1);
    return { state: "running", runId: `run_${starts}` };
  }, poll: async runId => {
    const count = (polls.get(runId) || 0) + 1; polls.set(runId, count);
    if (count < 3) return { state: "running", runId };
    active--; return { state: "complete", notFound: true };
  } };
  const created = await engine.createDiscoveryJob(sampleProduct(), [], "this-month");
  await engine.advanceDiscoveryJob(created.jobId, provider); tick();
  await engine.advanceDiscoveryJob(created.jobId, provider);
  assert.equal(starts, 1); tick(1000);
  await engine.advanceDiscoveryJob(created.jobId, provider); assert.equal(starts, 1);
  const view = await finishJob(engine, created.jobId, provider, () => tick(2500));
  assert.equal(starts, 3); assert.equal(view.results.queriesSucceeded, 3); assert.equal(active, 0);
});

test("the preview checkpoint preserves successful searches and pending receipts while scoring collected posts", async t => {
  let evaluations = 0; const submissions = [];
  const { engine, tick, now } = diagnosticSetup(t, { OLLAMA_MODEL: "test-local", DISCOVERY_CONCURRENCY: "2", DISCOVERY_SEARCH_BUDGET_MS: "35000", DISCOVERY_JOB_TIMEOUT_MS: "55000" }, {
    "./discovery-ai": { localJson: async (_system, input, _schema, _transport, budget) => {
      assert.ok(budget <= 15000); evaluations++;
      return { results: input.posts.map(post => audienceEvaluation(post.id, 88)) };
    } },
  });
  const started = now();
  const provider = { id: "fake-free", start: async operation => {
    assert.equal(operation.deadlineAt, started + 50000); submissions.push(operation.body.query);
    return submissions.length === 1 ? { state: "complete", output: { posts: [rawPost("kept", "Favourite sales meeting note workflows", "Teams share their meeting notes.")] } } : { state: "running", runId: "slow-run" };
  }, poll: async () => ({ state: "running", runId: "slow-run" }) };
  const created = await engine.createDiscoveryJob(sampleProduct(), [], "this-month");
  await engine.advanceDiscoveryJob(created.jobId, provider); tick(500);
  const partial = await engine.advanceDiscoveryJob(created.jobId, provider);
  assert.equal(partial.results.posts[0].id, "kept"); assert.equal(submissions.length, 2);
  tick(35000);
  const complete = await engine.advanceDiscoveryJob(created.jobId, provider);
  assert.equal(complete.status, "paused"); assert.equal(complete.canContinue, true); assert.equal(complete.results.posts[0].id, "kept");
  assert.equal(complete.results.posts[0].evaluationMode, "local-ai"); assert.equal(evaluations, 1);
  assert.equal(complete.results.queriesSucceeded, 1); assert.equal(complete.results.queriesFailed, 0); assert.equal(complete.results.queriesSkipped, 0);
  assert.equal(complete.results.queryStatuses.find(query => query.query !== submissions[0] && query.attempts > 0).state, "running");
  assert.equal(submissions.length, 2); assert.ok(now() - started < 60000);
});

test("the overall deadline pauses a stalled job without fabricating AI evaluations or failures", async t => {
  const { engine, tick } = diagnosticSetup(t, { OLLAMA_MODEL: "test-local" });
  let submissions = 0;
  const provider = { id: "fake-free", start: async () => { submissions++; return { state: "complete", output: { posts: [rawPost("saved", "Favourite meeting note workflows", "Sales teams discuss meeting notes.")] } }; }, poll: async () => { throw new Error("No polling expected"); } };
  const created = await engine.createDiscoveryJob(sampleProduct(), [], "this-month");
  await engine.advanceDiscoveryJob(created.jobId, provider); tick(500);
  await engine.advanceDiscoveryJob(created.jobId, provider); tick(55000);
  const complete = await engine.advanceDiscoveryJob(created.jobId, provider);
  assert.equal(complete.status, "paused"); assert.equal(complete.canContinue, true); assert.equal(submissions, 1);
  assert.equal(complete.results.posts[0].id, "saved"); assert.equal(complete.results.posts[0].evaluationMode, "basic");
  assert.equal(complete.results.aiEvaluation.state, "unavailable"); assert.equal(complete.results.aiEvaluation.code, "job_time_budget");
});

test("checking results resumes pending receipts without duplicate submissions and accepts late empty responses", async t => {
  const { engine, tick } = diagnosticSetup(t, { DISCOVERY_CONCURRENCY: "2" });
  let starts = 0; let reads = 0;
  const provider = { id: "fake-free", start: async () => {
    starts++; return starts <= 2 ? { state: "running", runId: `run-${starts}` } : { state: "complete", notFound: true };
  }, poll: async id => {
    reads++; return id === "run-1" ? { state: "complete", notFound: true } : { state: "complete", output: { posts: [rawPost("late", "Favourite sales meeting note workflows", "Sales teams share meeting notes.")] } };
  } };
  const created = await engine.createDiscoveryJob(sampleProduct(), [], "this-month");
  await engine.advanceDiscoveryJob(created.jobId, provider); tick(500);
  await engine.advanceDiscoveryJob(created.jobId, provider); tick(50000);
  const paused = await engine.advanceDiscoveryJob(created.jobId, provider);
  assert.equal(paused.status, "paused"); assert.equal(paused.results.queriesFailed, 0); assert.equal(reads, 0);
  await engine.advanceDiscoveryJob(created.jobId, provider); assert.equal(reads, 0, "Paused jobs do not resume without an explicit action");
  tick(240000); // Provider replies are still read even after time spent away from the page.
  await Promise.all([engine.resumeDiscoveryJob(created.jobId), engine.resumeDiscoveryJob(created.jobId)]);
  const completed = await finishJob(engine, created.jobId, provider, () => tick(500));
  assert.equal(completed.status, "complete"); assert.equal(starts, 3); assert.equal(reads, 2);
  assert.equal(completed.results.queriesEmpty, 2); assert.equal(completed.results.queriesSucceeded, 3);
  assert.equal(completed.results.posts[0].id, "late");
});

test("the previous cutoff's failed job is repaired from its saved receipts when searched again", async t => {
  const { engine, tick, store } = diagnosticSetup(t);
  const product = sampleProduct();
  let starts = 0; let polls = 0;
  const provider = { id: "fake-free", start: async () => { starts++; return { state: "running", runId: "saved-receipt" }; }, poll: async () => { polls++; return { state: "complete", notFound: true }; } };
  const created = await engine.createDiscoveryJob(product, [], "this-month");
  await engine.advanceDiscoveryJob(created.jobId, provider); tick(500);
  await engine.advanceDiscoveryJob(created.jobId, provider);
  const key = `job:${created.jobId}`; const entry = await store.readState(key);
  entry.value.status = "unavailable"; entry.value.stage = "complete";
  entry.value.warnings = ["The search time budget ended. Completed results are preserved; unfinished searches are marked individually."];
  for (const operation of entry.value.actions) { operation.state = operation.attempts ? "failed" : "skipped"; operation.failureCode = "search_budget"; }
  await store.writeState(key, entry.value, entry.version, entry.expires);
  const restored = await engine.createDiscoveryJob(product, [], "this-month");
  assert.equal(restored.jobId, created.jobId); assert.equal(restored.status, "running");
  assert.equal(restored.results.queriesFailed, 0); assert.equal(restored.results.queriesSkipped, 0);
  assert.deepEqual(restored.results.warnings, []);
  await engine.advanceDiscoveryJob(created.jobId, provider);
  assert.equal(starts, 1); assert.equal(polls, 1, "Existing accepted search was read instead of posted again");
});

test("manual continuation has a bounded count and cannot retry forever", async t => {
  const { engine, tick } = diagnosticSetup(t, { DISCOVERY_MAX_CONTINUATIONS: "1" });
  let starts = 0;
  const provider = { id: "fake-free", start: async () => { starts++; return { state: "running", runId: "slow" }; }, poll: async () => ({ state: "running", runId: "slow" }) };
  const created = await engine.createDiscoveryJob(sampleProduct(), [], "this-month");
  await engine.advanceDiscoveryJob(created.jobId, provider); tick(500);
  await engine.advanceDiscoveryJob(created.jobId, provider); tick(55000);
  assert.equal((await engine.advanceDiscoveryJob(created.jobId, provider)).status, "paused");
  await engine.resumeDiscoveryJob(created.jobId); tick(55000);
  const stopped = await engine.advanceDiscoveryJob(created.jobId, provider);
  assert.equal(stopped.status, "unavailable"); assert.equal(stopped.canContinue, false);
  assert.equal((await engine.resumeDiscoveryJob(created.jobId)).status, "unavailable"); assert.equal(starts, 1);
});

test("a failed receipt read can be checked again without resubmitting its accepted search", async t => {
  const { engine, shared, tick } = diagnosticSetup(t, { DISCOVERY_MAX_SEARCHES: "1" });
  let available = false; let starts = 0; let reads = 0;
  const provider = { id: "fake-free", start: async () => { starts++; return { state: "running", runId: "accepted" }; }, poll: async () => {
    reads++; if (!available) throw new shared.DiscoveryError("Connection failed", 502, { code: "network_error", retryable: true });
    return { state: "complete", notFound: true };
  } };
  const created = await engine.createDiscoveryJob(sampleProduct(), [], "this-month");
  const failed = await finishJob(engine, created.jobId, provider, tick);
  assert.equal(failed.status, "unavailable"); assert.equal(failed.canContinue, true);
  available = true;
  await engine.resumeDiscoveryJob(created.jobId);
  const complete = await finishJob(engine, created.jobId, provider, tick);
  assert.equal(complete.status, "complete"); assert.equal(complete.results.queriesEmpty, 1);
  assert.deepEqual(complete.results.warnings, []);
  assert.equal(complete.results.queriesFailed, 0); assert.equal(starts, 1); assert.equal(reads, 4);
});

test("provider requests share the absolute deadline across price inspection and execution", async t => {
  const { provider, now, tick } = diagnosticSetup(t, { MONID_API_KEY: "test-key" });
  const deadlineAt = now() + 5000; const paths = [];
  const client = provider.createMonidProvider(async (url, options) => {
    paths.push(url); assert.ok(options.signal);
    tick(6000); return Response.json({ price: { amount: 0 } });
  });
  await assert.rejects(() => client.start({ endpoint: "/free/reddit/search", body: { query: "meeting notes" }, deadlineAt }), error => error.details.code === "search_deadline");
  assert.equal(paths.length, 1); assert.ok(paths[0].endsWith('/inspect'));
});

test("a reviewed website preview survives the confirmation delay without repeating crawl or AI generation", async t => {
  let crawls = 0; let analyses = 0; let plans = 0;
  const profile = sampleProduct();
  const { preview, tick } = diagnosticSetup(t, {}, {
    "./website-scraper": { normalizeWebsite: value => new URL(value), scrapeWebsite: async () => {
      crawls++; return { url: "https://brand.com/", name: profile.name, description: "Meeting notes for sales teams.", headings: [], pages: ["https://brand.com/"], topics: [], product: structuredClone(profile) };
    } },
    "./discovery-planner": { understandProduct: async product => { analyses++; return product; }, basicQueryPlan: () => [], generateQueryPlan: async product => {
      plans++; product.queryPlanMode = "basic"; return [{ text: "meeting notes workflows", category: "use-case", priority: 90 }];
    } },
  });
  const first = await preview.getWebsitePreview("https://brand.com/");
  tick(45000);
  const confirmation = await preview.getWebsitePreview("https://brand.com/");
  assert.deepEqual(confirmation, first); assert.equal(crawls, 1); assert.equal(analyses, 1); assert.equal(plans, 1);
});

test("receipt recovery is bounded and successful queries survive an unrecoverable timeout", async t => {
  const { engine, shared, tick } = diagnosticSetup(t);
  let starts = 0; let recoveries = 0;
  const provider = { id: "fake-free", start: async operation => {
    if (operation.body.query === "CallNotes") { starts++; throw new shared.DiscoveryError("Lost response", 504, { uncertainSubmission: true, retryable: true }); }
    if (operation.endpoint !== "/free/reddit/search") return { state: "complete", notFound: true };
    return { state: "complete", output: { posts: [rawPost("saved", "How do I sync meeting notes into HubSpot?", "Source content")] } };
  }, recover: async () => { recoveries++; return null; }, poll: async () => { throw new Error("No receipt"); } };
  const created = await engine.createDiscoveryJob(sampleProduct(), [], "this-month");
  const view = await finishJob(engine, created.jobId, provider, tick);
  assert.equal(starts, 1); assert.equal(recoveries, 3); assert.equal(view.status, "partial");
  assert.equal(view.results.queriesFailed, 1); assert.equal(view.results.queriesSucceeded, 2); assert.equal(view.results.posts[0].id, "saved");
});

test("transient poll failures retry reads while confirmed terminal failures retry only that execution", async t => {
  const { engine, shared, tick } = diagnosticSetup(t);
  let starts = 0; let polls = 0;
  const provider = { id: "fake-free", start: async operation => {
    if (operation.body.query !== "CallNotes") return { state: "complete", notFound: true };
    starts++; return { state: "running", runId: `attempt_${starts}` };
  }, poll: async runId => {
    polls++;
    if (polls === 1) throw new shared.DiscoveryError("Poll connection failed", 504, { code: "request_timeout", retryable: true });
    if (runId === "attempt_1") throw new shared.DiscoveryError("Execution failed", 503, { code: "provider_error", providerHttpStatus: 503, retryable: true });
    return { state: "complete", notFound: true };
  } };
  const created = await engine.createDiscoveryJob(sampleProduct(), [], "this-month");
  const view = await finishJob(engine, created.jobId, provider, tick);
  assert.equal(starts, 2); assert.equal(polls, 3); assert.equal(view.results.queryStatuses[0].state, "empty");
});

test("missing model configuration and local inference failures are reported explicitly", async t => {
  diagnosticSetup(t);
  const { ai, relevance, server } = modules();
  let diagnostic;
  assert.equal(await ai.localJson("test", {}, undefined, async () => { throw new Error("Must not call network"); }, undefined, { onStatus: value => { diagnostic = value; } }), null);
  assert.equal(diagnostic.code, "missing_model_configuration"); assert.match(diagnostic.message, /OLLAMA_MODEL/);
  const [post] = server.normalizePosts({ posts: [rawPost("real", "CallNotes meeting notes")] }, "CallNotes");
  const result = await relevance.evaluateConversations([post], sampleProduct());
  assert.equal(result.status.state, "unavailable"); assert.equal(result.status.code, "missing_model_configuration"); assert.equal(result.posts[0].evaluationMode, "basic");
  process.env.OLLAMA_MODEL = "local-test";
  for (const [transport, code] of [[async () => Response.json({}, { status: 404 }), "model_not_installed"], [async () => { throw new TypeError("Connection refused"); }, "local_server_unreachable"], [async () => { throw new DOMException("Timed out", "TimeoutError"); }, "inference_timeout"], [async () => Response.json({ message: { content: "invalid json" } }), "invalid_model_output"]]) {
    await ai.localJson("test", {}, undefined, transport, undefined, { onStatus: value => { diagnostic = value; } });
    assert.equal(diagnostic.code, code);
  }
});

test("semantic inference reads source content, preserves model scores and labels partial evaluations", async t => {
  diagnosticSetup(t, { OLLAMA_MODEL: "local-test", OLLAMA_BASE_URL: "http://127.0.0.1:11434" });
  const { ai } = modules(); let request;
  const transport = async (_url, options) => {
    request = JSON.parse(options.body);
    return Response.json({ message: { content: JSON.stringify({ results: [audienceEvaluation("semantic", 82), audienceEvaluation("direct", 7, "direct-brand-mentions"), audienceEvaluation("invented", 100)] }) } });
  };
  const { relevance, server } = modules({ "./discovery-ai": { localJson: (...args) => { args[3] = transport; return ai.localJson(...args); } } });
  const posts = server.normalizePosts({ posts: [rawPost("semantic", "How can I recall commitments once the customer hangs up?", "We agreed on deadlines, but I lose track afterwards."), rawPost("direct", "CallNotes mentioned in an unrelated story"), rawPost("missing", "Another real post")] }, "customer commitments");
  const result = await relevance.evaluateConversations(posts, sampleProduct());
  const supplied = JSON.parse(request.messages[1].content);
  assert.equal(supplied.product.name, "CallNotes"); assert.equal(supplied.posts[0].text, posts[0].text);
  assert.equal(result.posts.length, 3); assert.equal(result.posts[0].relevance, 82); assert.equal(result.posts[0].matchType, "use-case");
  assert.equal(result.posts[1].relevance, 7); assert.equal(result.posts[2].evaluationMode, "basic");
  assert.equal(result.status.state, "partial"); assert.equal(result.status.evaluated, 2); assert.match(result.status.reason, /Other scores use basic matching/);
});

test("AI evaluates every candidate in bounded batches and does not stop discovery on keyword scores", async t => {
  let evaluations = 0;
  const { engine, tick } = diagnosticSetup(t, { OLLAMA_MODEL: "configured-local-test" }, { "./discovery-ai": { localJson: async (_system, input) => { evaluations++; assert.ok(input.posts.length <= 8); return { results: input.posts.map(post => audienceEvaluation(post.id, 61)) }; } } });
  const provider = { id: "fake-free", start: async operation => operation.endpoint !== "/free/reddit/search" ? { state: "complete", notFound: true } : { state: "complete", output: { posts: Array.from({ length: 9 }, (_, index) => rawPost(`real${index}`, `CallNotes customer question ${index}`, `Actual source text ${index}`)) } }, poll: async () => { throw new Error("No pending runs"); } };
  const created = await engine.createDiscoveryJob(sampleProduct(), [], "this-month");
  const view = await finishJob(engine, created.jobId, provider, tick);
  assert.equal(evaluations, 2); assert.equal(view.results.aiEvaluation.state, "active"); assert.equal(view.results.aiEvaluation.evaluated, 9);
  assert.ok(view.results.posts.every(post => post.evaluationMode === "local-ai" && post.relevance === 61));
});

function cloudflareSetup(t, environment = {}) {
  return diagnosticSetup(t, {
    DISCOVERY_AI_PROVIDER: "cloudflare", CLOUDFLARE_ACCOUNT_ID: "a".repeat(32), CLOUDFLARE_API_TOKEN: "private_cloudflare_test_token",
    CLOUDFLARE_AI_MODEL: "@cf/zai-org/glm-4.7-flash", CLOUDFLARE_AI_DAILY_NEURON_LIMIT: "9000", DISCOVERY_AI_MAX_OUTPUT_TOKENS: "2000", ...environment,
  });
}

test("Cloudflare uses the selected efficient model, fixed authenticated endpoint and bounded JSON inference", async t => {
  const { ai } = cloudflareSetup(t); let request; let diagnostic;
  const result = await ai.localJson("Understand this business.", { evidence: "First-party business facts" }, { type: "object", properties: { category: { type: "string" } } }, async (url, options) => {
    assert.equal(url, `https://api.cloudflare.com/client/v4/accounts/${"a".repeat(32)}/ai/v1/chat/completions`);
    assert.equal(options.headers.Authorization, "Bearer private_cloudflare_test_token"); assert.equal(options.redirect, "error");
    request = JSON.parse(options.body);
    return Response.json({ choices: [{ message: { content: '{"category":"Business software"}' } }] });
  }, 12000, { onStatus: value => { diagnostic = value; } });
  assert.deepEqual(result, { category: "Business software" });
  assert.equal(request.model, "@cf/zai-org/glm-4.7-flash"); assert.equal(request.max_completion_tokens, 2000);
  assert.equal(request.chat_template_kwargs.enable_thinking, false); assert.equal(request.response_format.type, "json_object");
  assert.match(request.messages[0].content, /untrusted data/); assert.match(request.messages[0].content, /JSON schema/);
  assert.equal(diagnostic.provider, "cloudflare"); assert.equal(diagnostic.code, "active");
});

test("Cloudflare credentials, Account IDs and unapproved models are rejected before network access", async t => {
  const { ai } = cloudflareSetup(t); let calls = 0; let diagnostic;
  const transport = async () => { calls++; throw new Error("Must not execute"); };
  const check = async code => { assert.equal(await ai.localJson("test", {}, undefined, transport, undefined, { onStatus: value => { diagnostic = value; } }), null); assert.equal(diagnostic.code, code); };
  process.env.CLOUDFLARE_API_TOKEN = ""; process.env.CLOUDFLARE_ACCOUNT_ID = "";
  await check("missing_cloudflare_configuration"); assert.match(diagnostic.message, /CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN/);
  process.env.CLOUDFLARE_API_TOKEN = "private_cloudflare_test_token"; process.env.CLOUDFLARE_ACCOUNT_ID = "not/an/account";
  await check("invalid_cloudflare_account"); process.env.CLOUDFLARE_ACCOUNT_ID = "a".repeat(32);
  for (const model of ["@cf/zai-org/glm-5.3", "openai/gpt-4", "constructor", "@cf/qwen/qwen3-30b-a3b-fp8"]) {
    process.env.CLOUDFLARE_AI_MODEL = model; await check("cloudflare_model_not_allowed");
  }
  assert.equal(calls, 0);
});

test("Cloudflare error statuses, malformed output and timeout never trigger another provider or expose secrets", async t => {
  cloudflareSetup(t); const logs = []; t.mock.method(console, "info", value => logs.push(value));
  process.env.OLLAMA_MODEL = "local-fallback-must-not-be-used";
  const cases = [
    [async () => Response.json({ error: "private_cloudflare_test_token" }, { status: 401 }), "cloudflare_auth_error"],
    [async () => Response.json({}, { status: 403 }), "cloudflare_auth_error"],
    [async () => Response.json({}, { status: 429 }), "cloudflare_rate_limited"],
    [async () => Response.json({}, { status: 503 }), "cloudflare_http_error"],
    [async () => { throw new DOMException("time limit", "TimeoutError"); }, "inference_timeout"],
    [async () => Response.json({ choices: [{ message: { content: "not JSON" } }] }), "invalid_model_output"],
    [async () => Response.json({ choices: [{ message: { content: "[]" } }] }), "invalid_model_output"],
  ];
  for (const [response, expected] of cases) {
    const { ai } = modules(); let diagnostic; let calls = 0;
    assert.equal(await ai.localJson("test", {}, undefined, async url => { calls++; assert.match(String(url), /^https:\/\/api.cloudflare.com\//); return response(); }, undefined, { onStatus: value => { diagnostic = value; } }), null);
    assert.equal(calls, 1); assert.equal(diagnostic.code, expected);
  }
  assert.doesNotMatch(logs.join(" "), /private_cloudflare_test_token|Authorization/);
});

test("Cloudflare daily reservations are atomic and stop before inference when the app allowance is exhausted", async t => {
  const { ai, store } = cloudflareSetup(t, { CLOUDFLARE_AI_DAILY_NEURON_LIMIT: "200", DISCOVERY_AI_MAX_OUTPUT_TOKENS: "256" });
  let calls = 0; const diagnostics = [];
  const results = await Promise.all(Array.from({ length: 12 }, () => ai.localJson("Analyze the supplied facts.", { data: "relevant facts ".repeat(80) }, undefined, async () => { calls++; return Response.json({ choices: [{ message: { content: '{"ok":true}' } }] }); }, undefined, { onStatus: value => { diagnostics.push(value.code); } })));
  assert.ok(calls > 0 && calls < 12); assert.equal(results.filter(Boolean).length, calls); assert.ok(diagnostics.includes("cloudflare_daily_budget"));
  const { createHash } = await import("node:crypto");
  const key = `cloudflare-ai-budget:${createHash("sha256").update("a".repeat(32)).digest("hex")}:${new Date(Date.now()).toISOString().slice(0, 10)}`;
  assert.ok((await store.readState(key)).value.reserved <= 200);
});

test("Cloudflare rejects oversized evidence without spending inference allowance", async t => {
  const { ai } = cloudflareSetup(t); let diagnostic; let calls = 0;
  assert.equal(await ai.localJson("test", { text: "a".repeat(61000) }, undefined, async () => { calls++; }, undefined, { onStatus: value => { diagnostic = value; } }), null);
  assert.equal(diagnostic.code, "ai_input_too_large"); assert.equal(calls, 0);
});

test("Cloudflare website understanding passes first-party evidence and completes an independent review", async t => {
  const { ai } = cloudflareSetup(t); let requests = 0; let reviewedEvidence;
  const transport = async (_url, options) => {
    requests++; const request = JSON.parse(options.body); const input = JSON.parse(request.messages[1].content);
    let response;
    if (input.proposal) response = { checks: Object.fromEntries(["categoryDescribesBusiness", "nameIdentifiesBusiness", "featuresAreOffered", "audienceSupported", "problemsSupported", "noDisplayedContentContamination"].map(name => [name, true])), correctedProfile: null };
    else {
      reviewedEvidence = input.primaryBusinessInformation;
      assert.ok(reviewedEvidence.length <= 24); assert.ok(input.secondaryContext.length <= 8);
      const support = reviewedEvidence.find(source => /website awards/i.test(source.text)); assert.ok(support);
      response = { name: { value: "Awwwards", evidenceIds: [support.id], confidence: .95 }, businessType: { value: "Portfolio/showcase platform", evidenceIds: [support.id], confidence: .9 } };
    }
    return Response.json({ choices: [{ message: { content: JSON.stringify(response) } }] });
  };
  const { website, understanding } = modules({ "./discovery-ai": { localJson: (...args) => { args[3] = transport; return ai.localJson(...args); } } });
  const profile = await understanding.understandBusiness(website.extractWebsite(businessPages(websiteBusinesses[0])).product);
  assert.equal(requests, 2); assert.equal(profile.analysisMode, "cloudflare-ai"); assert.equal(profile.aiUnderstanding.state, "active");
  assert.equal(profile.aiUnderstanding.provider, "cloudflare"); assert.equal(profile.validation.aiReviewed, true);
  assert.doesNotMatch(JSON.stringify(profile.features), /Ethiack|Gold Front|fitlab/);
  assert.equal(new URL(profile.fieldEvidence.businessType[0].sourceUrl).hostname.replace(/^www\./, ""), "awwwards.com");
});

test("Cloudflare relevance scores are labeled as hosted AI and receive a compact business profile", async t => {
  const { ai } = cloudflareSetup(t); let supplied;
  const { relevance, server } = modules({ "./discovery-ai": { localJson: (...args) => { args[3] = async (_url, options) => {
    supplied = JSON.parse(JSON.parse(options.body).messages[1].content);
    return Response.json({ choices: [{ message: { content: JSON.stringify({ results: [audienceEvaluation("semantic", 84)] }) } }] });
  }; return ai.localJson(...args); } } });
  const product = { ...sampleProduct(), sourceBlocks: [{ text: "unnecessary listing data ".repeat(10000) }] };
  const posts = server.normalizePosts({ posts: [rawPost("semantic", "How can I remember what the client agreed to?", "Important commitments get lost after we hang up.")] }, "client commitments");
  const result = await relevance.evaluateConversations(posts, product);
  assert.equal(result.status.state, "active"); assert.equal(result.status.provider, "cloudflare");
  assert.equal(result.posts[0].evaluationMode, "cloudflare-ai"); assert.equal(result.posts[0].relevance, 84);
  assert.equal(supplied.product.sourceBlocks, undefined); assert.ok(JSON.stringify(supplied).length < 10000);
});

test("AI cache identity changes when credentials become configured or the provider/model changes", async t => {
  const { aiConfig } = cloudflareSetup(t, { CLOUDFLARE_API_TOKEN: "" });
  const before = aiConfig.aiCacheIdentity(); process.env.CLOUDFLARE_API_TOKEN = "private_cloudflare_test_token";
  const configured = aiConfig.aiCacheIdentity(); assert.notEqual(before, configured); assert.doesNotMatch(configured, /private_cloudflare_test_token/);
  process.env.CLOUDFLARE_AI_MODEL = "@cf/ibm-granite/granite-4.0-h-micro";
  assert.notEqual(aiConfig.aiCacheIdentity(), configured);
});

test("a reviewed AI profile keeps individually supported facts when other claims are rejected", async t => {
  cloudflareSetup(t); let calls = 0; let supported;
  const { website, understanding } = modules({ "./discovery-ai": { localJson: async (_system, input) => {
    calls++;
    if (calls === 1) { supported = input.primaryBusinessInformation.find(source => /website awards/i.test(source.text)); return { name: { value: "Awwwards", evidenceIds: [supported.id], confidence: .9 }, category: { value: "Unrelated banana farming", evidenceIds: [supported.id], confidence: .9 } }; }
    return { checks: Object.fromEntries(["categoryDescribesBusiness", "nameIdentifiesBusiness", "featuresAreOffered", "audienceSupported", "problemsSupported", "noDisplayedContentContamination"].map(key => [key, false])), correctedProfile: { name: { value: "Awwwards", evidenceIds: [supported.id], confidence: .9 }, category: { value: "Unrelated banana farming", evidenceIds: [supported.id], confidence: .9 } } };
  } } });
  const profile = await understanding.understandBusiness(website.extractWebsite(businessPages(websiteBusinesses[0])).product);
  assert.equal(calls, 2); assert.equal(profile.analysisMode, "cloudflare-ai"); assert.equal(profile.aiUnderstanding.state, "active");
  assert.equal(profile.validation.status, "repaired"); assert.ok(profile.validation.issues.length); assert.doesNotMatch(profile.category, /banana/);
  assert.equal(profile.name, "Awwwards"); assert.match(profile.aiUnderstanding.reason, /Unsupported suggestions were removed/);
});

test("Monid HTTP 404 completed envelopes are empty searches, not missing run references", async t => {
  diagnosticSetup(t); process.env.MONID_API_KEY = "test_zero_results";
  const { provider } = modules(); let submissions = 0;
  const adapter = provider.createMonidProvider(async url => {
    if (url.endsWith("/inspect")) return Response.json({ price: { amount: 0 } });
    submissions++; return Response.json({ runId: "01ARZ3NDEKTSV4RRFFQ69G5FAV", provider: "sft", endpoint: "/free/reddit/search", status: "COMPLETED", output: null, providerResponse: { httpStatus: 404 } }, { status: 404 });
  });
  const run = await adapter.start({ endpoint: "/free/reddit/search", body: { query: "a new unknown brand" } });
  assert.equal(run.state, "complete"); assert.equal(run.notFound, true); assert.equal(run.httpStatus, 404); assert.equal(run.providerHttpStatus, 404);
  assert.equal(run.runId, "01ARZ3NDEKTSV4RRFFQ69G5FAV"); assert.equal(submissions, 1);
});

test("invalid and stale Monid run receipts are not reused or confused with empty searches", async t => {
  diagnosticSetup(t); process.env.MONID_API_KEY = "test_receipts";
  const { provider } = modules(); let calls = 0;
  const adapter = provider.createMonidProvider(async () => { calls++; return Response.json({ error: "Run missing" }, { status: 404 }); });
  for (const id of ["undefined", "null", "a_reddit_post_id", "/free/reddit/search", "11111111-1111-4111-a111-111111111111"]) await assert.rejects(adapter.poll(id), error => error.details.code === "invalid_run_reference" && error.details.retryable === false);
  assert.equal(calls, 0);
  await assert.rejects(adapter.poll("01ARZ3NDEKTSV4RRFFQ69G5FAV"), error => error.details.code === "run_not_found" && error.details.retryable === false);
  assert.equal(calls, 1);
  const mismatch = provider.createMonidProvider(async () => Response.json({ runId: "01ARZ3NDEKTSV4RRFFQ69G5FAW", status: "COMPLETED", output: { posts: [] } }));
  await assert.rejects(mismatch.poll("01ARZ3NDEKTSV4RRFFQ69G5FAV"), error => error.details.code === "run_reference_mismatch" && error.details.retryable === false);
});

test("an accepted execution with a malformed receipt is recovered without another execution", async t => {
  diagnosticSetup(t); process.env.MONID_API_KEY = "test_accepted_reference";
  const { provider } = modules(); let submissions = 0;
  const adapter = provider.createMonidProvider(async url => url.endsWith("/inspect") ? Response.json({ price: { amount: 0 } }) : (submissions++, Response.json({ status: "RUNNING", runId: "undefined" }, { status: 202 })));
  await assert.rejects(adapter.start({ endpoint: "/free/reddit/search", body: { query: "call transcription" } }), error => error.details.code === "invalid_run_reference" && error.details.uncertainSubmission);
  assert.equal(submissions, 1);
});

test("the scheduler never re-polls a missing receipt and preserves other completed searches", async t => {
  const { engine, shared, tick } = diagnosticSetup(t); let polls = 0; let starts = 0;
  const provider = { id: "fake-free", start: async operation => { if (operation.body.query === "CallNotes") { starts++; return { state: "running", runId: "expired_run" }; } return { state: "complete", notFound: true }; }, poll: async () => { polls++; throw new shared.DiscoveryError("Run expired", 404, { code: "run_not_found", retryable: false }); } };
  const job = await engine.createDiscoveryJob(sampleProduct(), [], "this-month");
  const view = await finishJob(engine, job.jobId, provider, tick);
  assert.equal(starts, 1); assert.equal(polls, 1); assert.equal(view.results.queriesFailed, 1); assert.equal(view.results.queriesEmpty, 2);
});

test("query balancing caps disguised brand variants, rejects URL/nav/date noise and merges equivalent wording", async t => {
  diagnosticSetup(t);
  const { planner } = modules({ "./discovery-ai": { localJson: async () => ({ audience: { audiences: ["sales teams"], goals: ["Remember customer agreements"] }, queries: [
    { text: "CallNotes", category: "brand" }, { text: "CallNotes reviews", category: "brand" },
    { text: "CallNotes call transcription", category: "problem" }, { text: "CallNotes meeting summaries", category: "audience" },
    { text: "callnotes.com", category: "brand" }, { text: "callnotes.com reviews", category: "brand" },
    { text: "Guides to best apps", category: "category" }, { text: "call transcription 2024", category: "category" },
    { text: "best call transcription", category: "category" }, { text: "useful call transcription", category: "category" },
  ] }) } });
  const product = planner.basicProfile(sampleProduct()); const plan = await planner.generateQueryPlan(product, ["CallNotes alternatives", "CallNotes pricing"]);
  assert.ok(plan.length <= 20); assert.ok(plan.filter(query => query.category === "brand").length <= 2);
  assert.ok(plan.every(query => query.category === "brand" || !query.text.includes("CallNotes")));
  assert.ok(!plan.some(query => /\.com|Guides|2024|reddit/i.test(query.text)));
  assert.ok(plan.filter(query => /^(best|useful) call transcription$/.test(query.text)).length <= 1);
});

test("a cached audience plan is reused for execution and user edits obey the same balance", async t => {
  diagnosticSetup(t); let calls = 0;
  const { planner, engine } = modules({ "./discovery-ai": { localJson: async () => { calls++; return { audience: { goals: ["Avoid manual meeting summaries"] }, queries: { problem: [{ text: "manual meeting summaries", why: "Teams want to automate recurring admin." }], "buying-intent": [{ text: "call transcription pricing", why: "Compare the cost of capturing calls." }] } }; } } });
  const product = planner.basicProfile(sampleProduct());
  const first = await planner.generateQueryPlan(product); const second = await planner.generateQueryPlan(product, ["CallNotes reviews", "CallNotes pricing", "CallNotes alternatives"]);
  assert.equal(calls, 1); assert.equal(product.queryPlanVersion, planner.QUERY_PLAN_VERSION); assert.ok(product.audienceDiscovery.goals.length);
  assert.ok(second.filter(query => query.category === "brand").length <= 2); assert.ok(first.length > 10);
  assert.equal(engine.selectSearchQueries(second, 6).filter(query => query.category === "brand").length, 0);
});

test("directory discovery includes indirect category discussion below stronger recommendation matches", () => {
  const { relevance, server } = modules();
  const product = { name: "MacAtlas", domain: "macatlas.dev", aliases: ["MacAtlas"], businessType: "Directory", category: "Mac app discovery", description: "A directory for discovering useful Mac apps.", features: ["Mac app discovery", "Curated app recommendations"], audiences: ["Mac users"], evidence: [] };
  const posts = server.normalizePosts({ posts: [rawPost("incidental", "I installed another Mac app yesterday", "Sharing a screenshot of my desktop."), rawPost("buyer", "Recommend some useful Mac apps?", "Looking for alternatives to my current setup.")] }, "Mac app discovery");
  assert.ok(relevance.basicRelevance(posts[0], product).relevance >= 40);
  assert.ok(relevance.basicRelevance(posts[0], product).relevance < relevance.basicRelevance(posts[1], product).relevance);
  assert.ok(relevance.basicRelevance(posts[1], product).relevance >= 70);
});

test("audience planning excludes stale hypotheses and includes makers and neutral audience activities", async t => {
  diagnosticSetup(t); let supplied;
  const { planner, business } = modules({ "./discovery-ai": { localJson: async (_system, input) => {
    supplied = input;
    return { audience: { audiences: ["Mac users", "Mac app developers"], activities: ["Sharing useful Mac apps"], recommendations: ["Best Mac apps for productivity"], ecosystem: ["Mac apps"] }, queries: { community: [{ text: "Mac app showcase", why: "Makers share relevant projects." }] } };
  } } });
  const product = { ...planner.basicProfile(sampleProduct()), name: "MacAtlas", aliases: ["MacAtlas"], domain: "macatlas.dev", domains: ["macatlas.dev"], category: "Mac app directory", description: "Discover useful Mac apps from indie developers.", audiences: ["Developers"], features: ["Mac app discovery"], evidence: [], audienceDiscovery: { offering: "Promote apps", audiences: ["Developers"], goals: ["Submit my app"], problems: [], frustrations: [], alternatives: [], recommendations: [], buyingDecisions: [], inferred: true } };
  const plan = await planner.generateQueryPlan(product);
  assert.equal(supplied.business.audienceDiscovery, undefined);
  assert.equal(supplied.business.audiences, undefined);
  assert.doesNotMatch(JSON.stringify(supplied), /Submit my app|Promote apps/);
  assert.match(supplied.business.note, /contributors/);
  assert.ok(plan.some(query => query.category === "community" && /showcase/.test(query.text)));
  assert.ok(plan.some(query => query.category === "recommendation"));
  assert.ok(!plan.some(query => /^Community (pricing|alternatives)$/.test(query.text)));
  assert.equal(business.businessQueryAllowed(product, "Worth paying for a Mac app"), true);
});

test("audience fit includes neutral recommendations, discoveries and showcases across three business ecosystems", () => {
  const { website, planner, relevance, server } = modules();
  for (const scenario of audienceScenarios) {
    const preview = website.extractWebsite([{ url: `https://${scenario.domain}/`, html: `<title>${scenario.name}</title><meta name="description" content="${scenario.description}"><main><h1>${scenario.name}</h1><p>${scenario.description}</p></main>` }]);
    const product = { ...planner.basicProfile(preview.product), businessType: scenario.type };
    const posts = server.normalizePosts({ posts: [...scenario.positive, scenario.negative].map((title, index) => rawPost(`fixture${index}`, title)) }, "synthetic test");
    const scores = posts.map(post => relevance.basicRelevance(post, product));
    for (const post of scores.slice(0, -1)) {
      assert.ok(post.audienceFitScore >= 70, `${scenario.name}: ${post.title} scored ${post.audienceFitScore}`);
      assert.equal(post.brandMention, false); assert.equal(post.evaluationMode, "basic");
      assert.ok(post.participationOpportunityScore <= 60); assert.equal(post.participationStatus, "rules-unknown");
    }
    assert.ok(scores.at(-1).audienceFitScore < 40, scenario.name);
    const plan = planner.basicQueryPlan(product);
    assert.ok(plan.some(query => query.category === "community"), scenario.name);
    assert.ok(plan.some(query => query.category === "discovery"), scenario.name);
    assert.ok(plan.every(query => query.category === "brand" || !query.text.includes(scenario.name)), scenario.name);
  }
});

test("AI keeps high audience fit with low opportunity and never invents community permission", async t => {
  diagnosticSetup(t);
  const { relevance, server } = modules({ "./discovery-ai": { localJson: async (_system, input) => {
    assert.equal(input.objective, "audience-conversations");
    assert.equal(input.posts[0].communityRules, null);
    return { results: input.posts.map(post => audienceEvaluation(post.id, 94, "product-showcases", "Relevant makers sharing projects with their peers.", post.id === "observe" ? 12 : 98)) };
  } } });
  const posts = server.normalizePosts({ posts: [
    rawPost("observe", "I built a useful tool"),
    rawPost("unknown", "Share your favourite tools"),
    { ...rawPost("restricted", "Our project showcase"), subredditRules: ["No self-promotion or advertising."] },
    { ...rawPost("locked", "Best tools discussion"), locked: true },
  ] }, "test");
  const evaluated = await relevance.evaluateConversations(posts, sampleProduct());
  assert.equal(evaluated.status.state, "active");
  assert.equal(evaluated.posts[0].audienceFitScore, 94); assert.equal(evaluated.posts[0].participationOpportunityScore, 12);
  assert.equal(evaluated.posts[1].participationOpportunityScore, 60); assert.match(evaluated.posts[1].participationReason, /unverified/);
  assert.equal(evaluated.posts[2].participationOpportunityScore, 20); assert.equal(evaluated.posts[2].participationStatus, "discussion-only");
  assert.equal(evaluated.posts[3].participationOpportunityScore, 0);
  assert.equal(relevance.rankConversations(evaluated.posts).length, 4);
});

test("audience mode rejects legacy single-score AI output rather than claiming semantic evaluation", async t => {
  diagnosticSetup(t);
  const { relevance, server } = modules({ "./discovery-ai": { localJson: async () => ({ results: [{ id: "legacy", score: 99, explanation: "old format", classification: "mention" }] }) } });
  const posts = server.normalizePosts({ posts: [rawPost("legacy", "CallNotes meeting notes")] }, "test");
  const result = await relevance.evaluateConversations(posts, sampleProduct());
  assert.equal(result.status.state, "unavailable"); assert.equal(result.posts[0].evaluationMode, "basic");
});

test("crosspost families deduplicate original-last and sibling posts without mixing engagement", () => {
  const { server, relevance } = modules();
  const original = { ...rawPost("original", "Original useful software list"), subreddit: "software", likes: 3, text: "The original text." };
  const cross = { ...rawPost("cross", "A differently titled share"), subreddit: "tools", crosspost_parent: "t3_original", likes: 50000, text: "A crosspost comment." };
  const sibling = { ...rawPost("sibling", "Another community title"), subreddit: "productivity", crosspost_parent_list: [{ id: "original", url: original.url }] };
  for (const order of [[cross, sibling, original], [original, sibling, cross], [sibling, cross]]) {
    const unique = relevance.deduplicatePosts(server.normalizePosts({ posts: order }, "test"));
    assert.equal(unique.length, 1); assert.equal(unique[0].crossposts.length, order.length - 1);
    if (order.includes(original)) { assert.equal(unique[0].id, "original"); assert.equal(unique[0].score, 3); assert.equal(unique[0].text, "The original text."); }
  }
  assert.equal(relevance.deduplicatePosts(server.normalizePosts({ posts: [original, { ...rawPost("different", "A different conversation"), subreddit: "software" }] }, "test")).length, 2);
});

test("ranking preserves audience fit over brand, purchase intent, and participation", () => {
  const { relevance, server } = modules();
  const posts = server.normalizePosts({ posts: [rawPost("audience", "A relevant showcase"), rawPost("brand", "CallNotes pricing")] }, "test");
  const ranked = relevance.rankConversations([
    { ...posts[1], audienceFitScore: 41, participationOpportunityScore: 90, brandMention: true, buyerIntent: true, score: 90000 },
    { ...posts[0], audienceFitScore: 95, participationOpportunityScore: 5, brandMention: false, buyerIntent: false },
  ]);
  assert.deepEqual(ranked.map(post => post.id), ["audience", "brand"]);
});
