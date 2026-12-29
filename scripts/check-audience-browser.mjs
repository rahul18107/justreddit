import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const profile = resolve(`.next/discovery-chrome-profile-${process.pid}`);
await mkdir(profile, { recursive: true });
const chrome = spawn(process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', [
  '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
  '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows',
  '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank',
], { windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] });
let socket;
try {
  const browserUrl = await new Promise((done, fail) => {
    let output = '';
    const timer = setTimeout(() => fail(new Error('Chrome startup timed out')), 15000);
    chrome.stderr.on('data', chunk => {
      output += chunk;
      const match = output.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (match) { clearTimeout(timer); done(match[1]); }
    });
    chrome.on('error', fail);
  });
  const port = new URL(browserUrl).port;
  const tabs = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  socket = new WebSocket(tabs.find(tab => tab.type === 'page').webSocketDebuggerUrl);
  await new Promise((done, fail) => { socket.onopen = done; socket.onerror = fail; });
  let id = 0;
  const pending = new Map();
  const requests = [];
  const exceptions = [];
  socket.onmessage = event => {
    const data = JSON.parse(event.data);
    if (data.id) {
      const callbacks = pending.get(data.id);
      if (callbacks) { pending.delete(data.id); if (data.error) callbacks.fail(new Error(JSON.stringify(data.error))); else callbacks.done(data.result); }
    }
    if (data.method === 'Network.requestWillBeSent' && data.params.request.url.includes('/api/discover/')) requests.push(data.params.request.url);
    if (data.method === 'Runtime.exceptionThrown') exceptions.push(data.params.exceptionDetails.text);
  };
  const send = (method, params = {}) => new Promise((done, fail) => {
    const requestId = ++id;
    const timer = setTimeout(() => { pending.delete(requestId); fail(new Error(`Browser command timed out: ${method}`)); }, 30000);
    pending.set(requestId, { done: value => { clearTimeout(timer); done(value); }, fail: error => { clearTimeout(timer); fail(error); } });
    socket.send(JSON.stringify({ id: requestId, method, params }));
  });
  const evaluate = async expression => {
    const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }).catch(error => { throw new Error(`${error.message}: ${expression.slice(0,180)}`); });
    if (result.exceptionDetails) throw new Error(JSON.stringify(result.exceptionDetails));
    return result.result.value;
  };
  const until = async (expression, timeout = 65000) => {
    const deadline = Date.now() + timeout;
    while (Date.now() < deadline) {
      if (await evaluate(expression)) return;
      await new Promise(done => setTimeout(done, 200));
    }
    throw new Error(`Timed out: ${expression}`);
  };
  const fill = async (selector, value) => {
    await evaluate(`document.querySelector(${JSON.stringify(selector)}).focus(); document.querySelector(${JSON.stringify(selector)}).select()`);
    await send('Input.insertText', { text: value });
  };
  const screenshot = async name => {
    if (process.env.SKIP_SCREENSHOTS === '1') return;
    const rect = await evaluate(`(() => { const r = (Array.from(document.querySelectorAll('#discover')).find(el => el.checkVisibility()) || document.querySelector('main a[href="/brands"]').closest('div').parentElement).getBoundingClientRect(); return { x: r.x + scrollX, y: r.y + scrollY, width: r.width, height: r.height, scale: 1 }; })()`);
    const { data } = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: rect });
    await writeFile(resolve('.next', name), Buffer.from(data, 'base64'));
  };
  await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1050, deviceScaleFactor: 1, mobile: false });
  const focused = process.env.DISCOVERY_UI_ONLY === '1';
  await send('Page.navigate', { url: focused ? 'http://localhost:3100/brands' : 'http://localhost:3100' });

  if (!focused) {
  await until(`Boolean(document.querySelector('main a[href="/brands"]'))`);
  assert.equal(await evaluate(`Boolean(document.querySelector('#discovery-website') || document.querySelector('#discovery-username'))`), false, 'Landing page has links, no tools');
  assert.equal(requests.length, 0);
  await evaluate('document.fonts.ready');
  await new Promise(done => setTimeout(done, 1000));
  await screenshot('discovery-landing-links.png');
  await evaluate(`document.querySelector('main a[href="/brands"]').click()`);
  }
  await until(`location.pathname === '/brands' && Boolean(document.querySelector('#discovery-website'))`);
  await until(`(() => { const form=document.querySelector('#discovery-website').form; const key=Object.keys(form).find(key=>key.startsWith('__reactProps')); return Boolean(key && typeof form[key].onSubmit==='function'); })()`);
  assert.equal(await evaluate(`Boolean(document.querySelector('#discovery-username'))`), false);
  await screenshot('discovery-brands-page.png');
  await evaluate(`(() => {
    const original = window.fetch.bind(window);
    window.__discoveryCalls = [];
    window.fetch = async (url, options) => {
      if (typeof url !== 'string' || !url.startsWith('/api/discover/')) return original(url, options);
      window.__discoveryCalls.push(url); if (url.endsWith('/posts')) { window.__lastSearch = JSON.parse(options.body); }
      const fixtures = {
        '/api/discover/website': { preview: { url: 'https://brand.com/', name: 'CallNotes', description: 'Meeting notes for sales teams.', headings: ['Remember every call'], pages: ['https://brand.com/'], topics: ['CallNotes', 'brand.com'], product: { name: 'CallNotes', domain: 'brand.com', aliases: ['CallNotes'], features: ['meeting notes', 'CRM updates'], audiences: ['sales teams'], evidence: [{ text: 'Meeting notes with automated CRM updates for sales teams.', url: 'https://brand.com/' }] } } },
        '/api/discover/posts': { posts: [{ id: 'abc', url: 'https://www.reddit.com/r/sales/comments/abc/topic/', title: 'Has anyone tried CallNotes for meeting notes?', matchReason: 'Mentions CallNotes ? meeting notes', relevance: 100, subreddit: 'sales', author: 'example', text: null, score: 12, comments: 4, postedAt: '2026-12-12T10:00:00Z', topics: ['meeting notes'] }, { id: 'related', url: 'https://www.reddit.com/r/sales/comments/related/topic/', title: 'How do I sync meeting notes into HubSpot?', subreddit: 'sales', author: 'buyer', text: null, score: 20, comments: 8, postedAt: '2026-12-12T10:00:00Z', topics: ['HubSpot meeting notes'], matchType: 'use-case', matchReason: 'Matches meeting notes ? hubspot', relevance: 50 }], topics: ['meeting notes'], warnings: [], productName: 'CallNotes', filteredCount: 4, fetchedAt: '2026-12-12T10:00:00Z' },
        '/api/discover/creator': { profile: { handle: 'nasa', displayName: 'NASA', bio: 'Explore the universe.', totalKarma: 100, postKarma: 80, commentKarma: 20, posts: 10, joinedAt: '2018-05-15T00:00:00Z', url: 'https://www.reddit.com/user/nasa/' } }
      };
      const baseResults = fixtures['/api/discover/posts'];
      const queryPlan = [{text:'meeting notes discussions',category:'category',priority:90,source:'ai',reason:'Audience category discussions'}, {text:'favourite meeting note tools',category:'recommendation',priority:85,source:'ai',reason:'Teams share useful tools'}, {text:'meeting note showcases',category:'community',priority:80,source:'ai',reason:'Makers share projects'}];
      for (let index=0; index<15; index++) queryPlan.push({text:'sales meeting workflow discussion '+index,category:'use-case',priority:70,source:'ai',reason:'Sales teams share their workflows and discuss how meeting notes help them keep their CRM up to date.'});
      const preview = fixtures['/api/discover/website'].preview;
      preview.topics = queryPlan.slice(0,3).map(query=>query.text); preview.product.queryPlan = queryPlan;
      preview.product.audienceDiscovery = {offering:'Meeting notes',audiences:['sales teams'],goals:['Share useful tools'],problems:[],frustrations:[],alternatives:[],recommendations:[],buyingDecisions:[],adjacentInterests:['Sales workflows'],ecosystem:['Meeting software'],activities:['Sharing workflows'],conversationTypes:['Tool recommendations'],inferred:true};
      baseResults.queryPlan = queryPlan.map(query=>({...query,selected:true}));
      baseResults.discoveryMode = 'audience-conversations';
      baseResults.posts[0] = {...baseResults.posts[0],audienceFitScore:82,participationOpportunityScore:55,conversationCategory:'direct-brand-mentions',brandMention:true,buyerIntent:false,audienceFitReason:'Relevant sales team discussion.',participationReason:'Community rules are unknown. Contribute useful context without promotion.'};
      baseResults.posts[1] = {...baseResults.posts[1],audienceFitScore:95,participationOpportunityScore:12,conversationCategory:'workflow-discussions',brandMention:false,buyerIntent:false,postedAt:null,audienceFitReason:'The audience shares a relevant workflow.',participationReason:'An opportunity to observe rather than promote.',crossposts:[{id:'cross',url:'https://www.reddit.com/r/productivity/comments/cross/',subreddit:'productivity'}]};
      baseResults.posts.push({...baseResults.posts[0],id:'recent',title:'What are your favourite meeting note tools?',audienceFitScore:90,participationOpportunityScore:60,conversationCategory:'product-recommendations',brandMention:false,postedAt:new Date(Date.now()-3600000).toISOString()});
      baseResults.posts.push({...baseResults.posts[0],id:'old',title:'Sharing a useful note-taking discovery',audienceFitScore:70,participationOpportunityScore:60,conversationCategory:'product-discovery',brandMention:false,postedAt:new Date(Date.now()-45*86400000).toISOString()});
      baseResults.posts[1].discoveryScope='broader'; baseResults.broaderSearchUsed=true;
      const job = (stage, status, posts) => ({ jobId: '11111111-1111-4111-a111-111111111111', stage, status, message: stage === 'discovering' ? 'Discovering Reddit conversations.' : stage === 'evaluating' ? 'Evaluating relevance.' : stage === 'ranking' ? 'Ranking results.' : 'Generating Reddit search queries.', queriesCompleted: stage === 'generating' ? 0 : 3, queriesPlanned: 3, nextPollMs: 800, results: { ...baseResults, posts, analysisMode: 'basic', apiCalls: 4 } });
      if (url === '/api/discover/posts') { window.__jobSteps = 0; return new Response(JSON.stringify(job('generating','running',[]))); }
      if (url.includes('/api/discover/jobs/')) {
        if (JSON.parse(options.body || '{}').resume) { window.__resumeChecks=(window.__resumeChecks||0)+1; window.__pauseNextSearch=false; window.__jobSteps=1; return new Response(JSON.stringify(job('discovering','running',[]))); }
        window.__jobSteps++; const stages = ['discovering','evaluating','ranking','complete']; const stage = stages[Math.min(window.__jobSteps - 1, 3)];
        if (stage === 'complete' && (window.__pauseNextSearch || window.__resultMode==='bounded')) return new Response(JSON.stringify({...job('complete','paused',[]),canContinue:true,results:{...baseResults,posts:[],queriesSucceeded:0,queriesFailed:0,queriesEmpty:0,aiEvaluation:{state:'pending',evaluated:0,total:0,reason:'Waiting for confirmed search results.'}}}));
        if (stage === 'complete' && ['empty','failed'].includes(window.__resultMode)) return new Response(JSON.stringify({...job('complete',window.__resultMode==='failed'?'unavailable':'complete',[]),results:{...baseResults,posts:[],queriesSucceeded:window.__resultMode==='failed'?0:3,queriesEmpty:window.__resultMode==='failed'?0:3,queriesFailed:window.__resultMode==='failed'?2:0}}));
        if (stage === 'complete' && window.__resultMode==='partial') return new Response(JSON.stringify({...job('complete','partial',baseResults.posts),results:{...baseResults,warnings:['A provider query failed'],queriesFailed:1}}));
        return new Response(JSON.stringify(job(stage,stage === 'complete' ? 'complete' : 'running',stage === 'complete' ? baseResults.posts : baseResults.posts.slice(0,1))));
      }
      return new Response(JSON.stringify(fixtures[url]), { headers: { 'Content-Type': 'application/json' } });
    };
  })()`);
  const assertSimple = async () => {
    assert.equal(await evaluate(`document.querySelectorAll('.discovery-review, .discovery-query-plan, .discovery-search-details, .discovery-filter-options, .discovery-audience-scores, .discovery-match-details, #discovery-topics, #discovery-window, .discovery-continue').length`), 0, 'No review, queries, diagnostics, filters or continuation controls');
  };
  const submit = async () => {
    await until(`!document.querySelector('#discovery-website').disabled`);
    await evaluate(`document.querySelector('#discovery-website').form.requestSubmit()`);
  };
  await fill('#discovery-website', 'brand.com');
  await submit();
  await until(`window.__jobSteps>=1`);
  assert.equal(await evaluate(`Boolean(document.querySelector('.discovery-results'))`),false,'Intermediate posts stay hidden');
  assert.equal(await evaluate(`document.querySelectorAll('.discovery-status').length`),1,'One loading message');
  assert.equal(await evaluate(`document.querySelector('#discovery-website').disabled`),true,'Duplicate submissions disabled');
  await assertSimple();
  await screenshot('discovery-job-progress.png');
  await until(`document.querySelectorAll('.discovery-post').length===4`);
  await assertSimple();
  assert.equal(await evaluate(`Boolean(document.querySelector('.discovery-status'))`),false);
  assert.equal(await evaluate(`document.querySelector('.discovery-result-count').textContent`),'4 posts');
  assert.equal(await evaluate(`getComputedStyle(document.querySelector('.discovery-results')).outlineStyle`),'none','Programmatic result focus has no distracting page-sized outline');
  assert.equal(await evaluate(`document.querySelector('.discovery-post h3 a').getAttribute('href')`),'https://www.reddit.com/r/sales/comments/abc/topic/');
  assert.equal(await evaluate('window.__lastSearch.website'),'brand.com');
  assert.equal(await evaluate('window.__lastSearch.confirmed'),true);
  assert.equal(await evaluate('window.__lastSearch.window'),'this-month');
  assert.equal(await evaluate('window.__lastSearch.topics.length'),3,'Website-derived topics stay internal');
  assert.equal(await evaluate(`window.__discoveryCalls.filter(url=>url==='/api/discover/website').length`),1);
  assert.equal(await evaluate(`window.__discoveryCalls.filter(url=>url==='/api/discover/posts').length`),1);
  await screenshot('discovery-specific-results.png');
  await send('Emulation.setDeviceMetricsOverride', { width: 375, height: 812, deviceScaleFactor: 1, mobile: true });
  await screenshot('discovery-results-mobile.png');
  assert.equal(await evaluate('document.documentElement.scrollWidth > innerWidth'),false,'Simple search and results fit mobile');
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1050, deviceScaleFactor: 1, mobile: false });

  await evaluate(`window.__pauseNextSearch=true`);
  await submit();
  await until(`window.__resumeChecks===1`);
  assert.equal(await evaluate(`Boolean(document.querySelector('.discovery-results'))`),false,'Paused jobs continue without intermediate output');
  await until(`document.querySelectorAll('.discovery-post').length===4 && !document.querySelector('.discovery-status')`);
  await assertSimple();
  assert.equal(await evaluate(`window.__discoveryCalls.filter(url=>url==='/api/discover/posts').length`),2,'Continuation reuses the existing job instead of creating another search');

  await evaluate(`window.__resultMode='empty'`);
  await submit();
  await until(`Boolean(document.querySelector('.discovery-results-note'))`);
  assert.match(await evaluate(`document.querySelector('.discovery-results-note').textContent`),/No relevant conversations/);
  assert.equal(await evaluate(`Boolean(document.querySelector('#brand-discovery-error'))`),false,'Confirmed zero results are not an API error');

  await evaluate(`window.__resultMode='failed'`);
  await submit();
  await until(`Boolean(document.querySelector('#brand-discovery-error'))`);
  assert.equal(await evaluate(`Boolean(document.querySelector('.discovery-results'))`),false,'Provider failure is not reported as zero matches');

  await evaluate(`window.__resultMode='partial'`);
  await submit();
  await until(`document.querySelectorAll('.discovery-post').length===4`);
  assert.match(await evaluate(`document.querySelector('.discovery-results-note').textContent`),/Available results/);
  await assertSimple();

  await evaluate(`window.__resultMode='bounded'; window.__resumeChecks=0`);
  await submit();
  await until(`Boolean(document.querySelector('#brand-discovery-error'))`);
  assert.equal(await evaluate(`window.__resumeChecks`),2,'Automatic continuation has a strict limit');
  assert.equal(await evaluate(`Boolean(document.querySelector('.discovery-status'))`),false);

  if (focused) {
    assert.deepEqual(exceptions, []);
    console.log(JSON.stringify({passed:true,checks:['single-click website search','final results only','no queries or filters','automatic saved-job continuation','bounded continuation','distinct empty and error states','partial results preserved','mobile overflow'],providerCalls:0}));
    process.exitCode = 0;
  } else {
  await evaluate(`document.querySelector('nav a[href="/creators"]').click()`);
  await until(`location.pathname === '/creators' && Boolean(document.querySelector('#discovery-username'))`);
  assert.equal(await evaluate(`Array.from(document.querySelectorAll('#discovery-website, .discovery-post')).some(el => el.checkVisibility())`), false);
  await screenshot('discovery-creators-page.png');
  await fill('#discovery-username', 'u/NASA');
  await evaluate(`document.querySelector('#discovery-username').form.requestSubmit()`);
  await until(`Boolean(document.querySelector('.discovery-profile'))`);
  await evaluate(`document.querySelector('.discovery-profile a[href="/?role=creator#waitlist"]').click()`);
  await until(`location.pathname === '/' && document.querySelector('input[name="role"][value="creator"]')?.checked`);
  await send('Emulation.setDeviceMetricsOverride', { width: 375, height: 812, deviceScaleFactor: 1, mobile: true });
  await screenshot('discovery-landing-links-mobile.png');
  assert.equal(await evaluate('document.documentElement.scrollWidth > innerWidth'), false);
  await evaluate(`document.querySelector('main a[href="/brands"]').click()`);
  await until(`location.pathname === '/brands' && Boolean(document.querySelector('#discovery-website'))`);
  await screenshot('discovery-brands-mobile.png');
  assert.equal(await evaluate('document.documentElement.scrollWidth > innerWidth'), false);
  await evaluate(`document.querySelector('nav a[href="/creators"]').click()`);
  await until(`location.pathname === '/creators' && Boolean(document.querySelector('#discovery-username'))`);
  await screenshot('discovery-creators-mobile.png');
  assert.equal(await evaluate('document.documentElement.scrollWidth > innerWidth'), false);
  assert.deepEqual(exceptions, []);
  console.log(JSON.stringify({ passed: true, checks: ['single-click website search', 'intermediate results hidden', 'no query controls or filters', 'automatic bounded continuation', 'empty and error states', 'partial results preserved', 'creator profile lookup unchanged', 'desktop and mobile navigation', 'no horizontal overflow'], providerCalls: 0 }));
  }
} finally {
  socket?.close();
  chrome.kill();
}

