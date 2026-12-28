import assert from 'node:assert/strict';
import { parseDocument, DomUtils } from 'htmlparser2';
import sharp from 'sharp';

// Read-only checks against a running production build. No forms or API calls.
const base = process.env.SITE_CHECK_URL || 'http://localhost:3100';
const expectedOrigin = process.env.SEO_EXPECTED_ORIGIN || 'https://www.paidreply.app';
const expectedImage = 'https://www.paidreply.app/paidreply-reddit-marketing-clouds-og.png';
const preview = process.env.SEO_EXPECT_PREVIEW === '1';
const paths = ['/', '/brands', '/creators', '/terms', '/privacy', '/refunds'];
const titles = new Set();
const descriptions = new Set();
const assets = new Set();
const internalLinks = new Map();
const documents = new Map();

for (const path of paths) {
  const response = await fetch(new URL(path, base));
  assert.equal(response.status, 200, path);
  const html = await response.text();
  const doc = parseDocument(html);
  documents.set(path, doc);
  const tags = DomUtils.findAll(node => node.type === 'tag' || node.type === 'script', doc.children);
  const meta = name => tags.find(node => node.name === 'meta' && (node.attribs.name === name || node.attribs.property === name))?.attribs.content;
  const links = rel => tags.filter(node => node.name === 'link' && node.attribs.rel === rel);
  const title = DomUtils.textContent(tags.find(node => node.name === 'title'));
  assert.equal(tags.filter(node => node.name === 'title').length, 1, `${path}: one title tag`);
  assert.equal(tags.filter(node => node.name === 'meta' && node.attribs.name === 'description').length, 1, `${path}: one meta description`);
  assert.ok(title.includes('PaidReply'));
  assert.equal(titles.has(title), false, `Unique title: ${path}`);
  titles.add(title);
  const description = meta('description');
  assert.ok(description?.length >= 70 && description.length <= 180, `${path}: useful description`);
  assert.equal(descriptions.has(description), false);
  descriptions.add(description);
  assert.equal(links('canonical').length, 1);
  assert.equal(new URL(links('canonical')[0].attribs.href).href, new URL(path, expectedOrigin).href);
  assert.equal(new URL(meta('og:url')).href, new URL(path, expectedOrigin).href);
  const shareTitle = title;
  const shareDescription = description;
  if (path === '/') {
    assert.equal(title, 'Reddit Marketing Platform for Authentic Conversations | PaidReply');
    assert.equal(description, 'PaidReply helps brands reach relevant Reddit conversations through transparent, disclosed partnerships with established Reddit accounts.');
    assert.match(DomUtils.textContent(tags.find(node => node.name === 'h1')), /Reddit marketing/i);
  }
  if (path === '/brands') {
    assert.equal(title, 'Reddit Brand Monitoring – Find Conversations About Your Brand | PaidReply');
    assert.equal(description, 'Discover Reddit threads where people discuss your brand, mention your products, compare competitors, and ask for recommendations.');
    assert.equal(DomUtils.textContent(tags.find(node => node.name === 'h1')), 'Find Conversations About Your Brand on Reddit');
    assert.equal(DomUtils.textContent(tags.find(node => node.name === 'h2')), 'Discover Reddit Discussions About Your Brand');
    const visibleText = DomUtils.textContent(tags.find(node => node.name === 'main'));
    for (const phrase of ['Reddit brand monitoring', 'Reddit brand mentions', 'Reddit thread finder', 'competitor comparisons', 'product recommendations', 'never names your product', 'Searches run when you request them.']) {
      assert.ok(visibleText.includes(phrase), `Brand search intent is server-rendered: ${phrase}`);
    }
    const scripts = tags.filter(node => node.name === 'script' && node.attribs.type === 'application/ld+json');
    assert.equal(scripts.length, 1, 'One brand structured-data graph');
    const data = JSON.parse(DomUtils.textContent(scripts[0]));
    assert.equal(data['@context'], 'https://schema.org');
    assert.deepEqual(data['@graph'].map(node => node['@type']), ['WebPage', 'WebApplication']);
    const [page, app] = data['@graph'];
    assert.equal(page.url, `${expectedOrigin}/brands`);
    assert.equal(page.name, title);
    assert.equal(page.description, description);
    assert.equal(page.mainEntity['@id'], app['@id']);
    assert.equal(app['@id'], `${expectedOrigin}/#discovery-application`);
    assert.equal(app.url, page.url);
    assert.equal(app.applicationCategory, 'BusinessApplication');
    assert.equal(app.featureList.length, 4);
    for (const node of data['@graph']) {
      for (const field of ['aggregateRating', 'review', 'offers']) assert.equal(node[field], undefined, `No invented ${field}`);
    }
    assert.ok(tags.some(node => node.name === 'a' && node.attribs.href === '/'), 'Brand page links home');
  }
  assert.equal(meta('og:title'), shareTitle);
  assert.equal(meta('og:description'), shareDescription);
  assert.equal(meta('og:type'), 'website');
  assert.equal(meta('og:site_name'), 'PaidReply');
  assert.equal(meta('twitter:card'), 'summary_large_image');
  assert.equal(meta('twitter:title'), shareTitle);
  assert.equal(meta('twitter:description'), shareDescription);
  assert.equal(meta('og:image'), expectedImage);
  assert.equal(meta('twitter:image'), expectedImage);
  assert.equal(meta('og:image:alt'), "PaidReply Reddit marketing — Be the answer in your buyer's thread, against dark clouds.");
  assert.equal(meta('twitter:image:alt'), meta('og:image:alt'));
  assert.equal(meta('og:image:width'), '1200');
  assert.equal(meta('og:image:height'), '630');
  const head = tags.find(node => node.name === 'head');
  const headTags = DomUtils.findAll(node => node.type === 'tag', head.children);
  for (const field of ['og:title', 'og:description', 'og:image', 'og:url', 'og:type', 'twitter:card', 'twitter:title', 'twitter:description', 'twitter:image']) {
    assert.equal(headTags.filter(node => node.name === 'meta' && (node.attribs.name === field || node.attribs.property === field)).length, 1, `${path}: ${field} appears exactly once in head`);
  }
  assert.equal(Boolean(meta('robots')?.includes('noindex')), preview, 'Only preview pages are noindexed');
  assert.equal(links('describedby').length, 1);
  assert.equal(links('describedby')[0].attribs.href, '/llms.txt');
  assert.equal(tags.filter(node => node.name === 'h1').length, 1, `${path}: one page heading`);
  let previousLevel = 0;
  for (const heading of tags.filter(node => /^h[1-6]$/.test(node.name))) {
    const level = Number(heading.name[1]);
    assert.ok(level <= previousLevel + 1, `${path}: heading level ${previousLevel} to ${level} skips a level`);
    assert.ok(DomUtils.textContent(heading).trim(), `${path}: headings have text`);
    previousLevel = level;
  }
  assert.ok(tags.some(node => node.name === 'html' && node.attribs.lang === 'en'));
  for (const image of tags.filter(node => node.name === 'img')) assert.ok('alt' in image.attribs);
  for (const link of tags.filter(node => node.name === 'a')) {
    const href = link.attribs.href;
    if (href) {
      const url = new URL(href, new URL(path, expectedOrigin));
      if (url.origin === expectedOrigin) internalLinks.set(url.href, url);
    }
    if (!href?.startsWith('#') || href === '#') continue;
    assert.ok(tags.some(node => node.attribs.id === href.slice(1)), `${path}: valid anchor ${href}`);
  }
  for (const link of [...links('icon'), ...links('apple-touch-icon')]) assets.add(link.attribs.href);
  assets.add(new URL(meta('og:image')).pathname + new URL(meta('og:image')).search);
  assets.add(new URL(meta('twitter:image')).pathname);
  if (path === '/') {
    assert.ok(tags.some(node => node.name === 'a' && node.attribs.href === '/brands' && DomUtils.textContent(node).includes('Reddit Brand Monitoring')), 'Descriptive homepage link to brand discovery');
    const data = JSON.parse(DomUtils.textContent(tags.find(node => node.name === 'script' && node.attribs.type === 'application/ld+json')));
    assert.equal(data['@context'], 'https://schema.org');
    const graph = data['@graph'];
    assert.deepEqual(graph.map(node => node['@type']), ['Organization', 'WebSite', 'WebPage', 'Service', 'SoftwareApplication']);
    const ids = new Set(graph.map(node => node['@id']));
    assert.equal(ids.size, graph.length, 'Schema entities have unique IDs');
    const references = value => {
      if (!value || typeof value !== 'object') return;
      if (value['@id']) assert.ok(ids.has(value['@id']), `Known schema reference ${value['@id']}`);
      for (const child of Object.values(value)) {
        if (Array.isArray(child)) child.forEach(references);
        else if (child && typeof child === 'object') references(child);
      }
    };
    references(graph);
    for (const node of graph.filter(node => node['@type'] !== 'SoftwareApplication')) assert.equal(node.url, `${expectedOrigin}/`);
    const app = graph.find(node => node['@type'] === 'SoftwareApplication');
    assert.equal(app.url, `${expectedOrigin}/brands`);
    assert.equal(app.applicationCategory, 'BusinessApplication');
    assert.equal(app.operatingSystem, 'Web browser');
    assert.equal(app.featureList.length, 3);
    for (const node of graph) {
      for (const field of ['aggregateRating', 'review', 'offers', 'address', 'foundingDate']) assert.equal(node[field], undefined, `No invented ${field}`);
    }
    assert.equal(data['@graph'].find(node => node['@type'] === 'WebPage').mainEntity['@id'], `${expectedOrigin}/#service`);
    const questions = tags.filter(node => node.name === 'section' && node.attribs.id === 'faq');
    const faqText = DomUtils.textContent(questions[0]);
    for (const question of ['What does PaidReply do?', 'How much do placements cost?', 'What are the creator criteria?']) assert.ok(faqText.includes(question));
    assets.add('/videos/paidreply-storyboard-poster.webp');
    assets.add('/images/paidreply-logo-small.webp');
  }
}

for (const url of internalLinks.values()) {
  const response = await fetch(new URL(url.pathname + url.search, base), { method: 'HEAD', redirect: 'follow' });
  assert.equal(response.status, 200, `Internal link: ${url.href}`);
  if (url.hash) {
    let doc = documents.get(url.pathname);
    if (!doc) {
      doc = parseDocument(await (await fetch(new URL(url.pathname, base))).text());
      documents.set(url.pathname, doc);
    }
    const id = decodeURIComponent(url.hash.slice(1));
    assert.ok(DomUtils.findOne(node => node.attribs?.id === id, doc.children), `Internal fragment: ${url.href}`);
  }
}

const sitemapResponse = await fetch(`${base}/sitemap.xml`);
assert.equal(sitemapResponse.status, 200);
const sitemap = await sitemapResponse.text();
const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1]);
assert.deepEqual(urls.sort(), preview ? [] : paths.map(path => new URL(path, expectedOrigin).href).sort());
const robotsResponse = await fetch(`${base}/robots.txt`);
assert.equal(robotsResponse.status, 200);
const robots = await robotsResponse.text();
for (const rule of preview ? ['Disallow: /'] : ['Allow: /', 'Disallow: /api/', 'Disallow: /auth/', `Sitemap: ${expectedOrigin}/sitemap.xml`]) assert.ok(robots.includes(rule));
for (const path of ['/llms.txt', '/llms-full.txt']) {
  const response = await fetch(`${base}${path}`);
  assert.equal(response.status, preview ? 404 : 200);
  assert.match(response.headers.get('content-type'), /^text\/plain; charset=utf-8/);
  assert.ok(response.headers.get('x-robots-tag')?.includes('noindex'));
  const text = await response.text();
  if (preview) { assert.equal(text, 'Not found\n'); continue; }
  assert.ok(text.startsWith('# PaidReply'));
  assert.ok(!text.includes('localhost') && !text.includes('<script'));
  const references = [...text.matchAll(/\]\((https?:\/\/[^)]+)\)/g)].map(match => new URL(match[1]));
  assert.ok(references.length >= 6);
  for (const url of references.filter(url => url.origin === expectedOrigin)) {
    assert.ok(paths.includes(url.pathname) || ['/llms-full.txt', '/sitemap.xml'].includes(url.pathname));
  }
  if (path === '/llms-full.txt') {
    for (const fact of ['2 years old', '1,000 total karma', '$50', '$100', 'not automatically', 'no online']) assert.ok(text.includes(fact));
    const home = parseDocument(await (await fetch(base)).text());
    const sections = DomUtils.findAll(node => node.type === 'tag' && node.attribs.id === 'faq', home.children);
    const details = DomUtils.findAll(node => node.type === 'tag' && node.name === 'details', sections[0].children).slice(0, 4);
    for (const detail of details) {
      const answer = DomUtils.findOne(node => node.type === 'tag' && node.name === 'p', detail.children);
      assert.ok(text.includes(DomUtils.textContent(answer)), 'Machine-readable answers match visible FAQ');
    }
  }
}
for (const path of ['/api/waitlist', '/auth/google']) {
  const response = await fetch(`${base}${path}`);
  assert.equal(response.status, 405);
  assert.equal(response.headers.get('x-robots-tag'), 'noindex, nofollow');
}
for (const asset of assets) {
  const response = await fetch(new URL(asset, base));
  assert.equal(response.status, 200, `SEO/media asset: ${asset}`);
  assert.match(response.headers.get('content-type'), /^image\//);
  if (asset === '/paidreply-reddit-marketing-clouds-og.png') {
    assert.match(response.headers.get('content-type'), /^image\/png/);
    const png = Buffer.from(await response.arrayBuffer());
    const image = await sharp(png).metadata();
    assert.equal(image.width, 1200);
    assert.equal(image.height, 630);
    assert.ok(png.length < 1_000_000, 'OG image stays lightweight for social crawlers');
  }
}
for (const retired of ['/og-image.png', '/paidreply-reddit-marketing-og.png', '/opengraph-image']) {
  assert.equal((await fetch(`${base}${retired}`, { method: 'HEAD' })).status, 404, `Retired OG asset removed: ${retired}`);
}
assert.equal((await fetch(`${base}/this-page-does-not-exist`)).status, 404);
assert.equal((await fetch(`${base}/blog`, { method: 'HEAD' })).status, 404, 'No empty blog landing page published');
console.log(JSON.stringify({ passed: true, preview, pages: paths.length, uniqueTitles: titles.size, uniqueDescriptions: descriptions.size, canonicalOrigin: expectedOrigin, internalLinks: internalLinks.size, headings: 'valid', structuredData: 'valid', assets: assets.size, sitemap: 'valid', robots: 'valid', aeoDocuments: 'valid', apiAuthIndexing: 'noindex' }, null, 2));
