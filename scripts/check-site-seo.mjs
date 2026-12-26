import assert from 'node:assert/strict';
import { parseDocument, DomUtils } from 'htmlparser2';

// Read-only checks against a running production build. No forms or API calls.
const base = process.env.SITE_CHECK_URL || 'http://localhost:3100';
const expectedOrigin = process.env.SEO_EXPECTED_ORIGIN || 'https://justreddit.vercel.app';
const paths = ['/', '/brands', '/creators', '/terms', '/privacy', '/refunds'];
const titles = new Set();
const descriptions = new Set();
const assets = new Set();

for (const path of paths) {
  const response = await fetch(new URL(path, base));
  assert.equal(response.status, 200, path);
  const html = await response.text();
  const doc = parseDocument(html);
  const tags = DomUtils.findAll(node => node.type === 'tag' || node.type === 'script', doc.children);
  const meta = name => tags.find(node => node.name === 'meta' && (node.attribs.name === name || node.attribs.property === name))?.attribs.content;
  const links = rel => tags.filter(node => node.name === 'link' && node.attribs.rel === rel);
  const title = DomUtils.textContent(tags.find(node => node.name === 'title'));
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
  assert.equal(meta('og:title'), title);
  assert.equal(meta('og:description'), description);
  assert.equal(meta('og:site_name'), 'PaidReply');
  assert.equal(meta('twitter:card'), 'summary_large_image');
  assert.equal(meta('twitter:title'), title);
  assert.ok(meta('og:image')?.startsWith(expectedOrigin));
  assert.ok(meta('twitter:image')?.startsWith(expectedOrigin));
  assert.ok(!meta('robots')?.includes('noindex'), 'Production pages are indexable');
  assert.equal(tags.filter(node => node.name === 'h1').length, 1, `${path}: one page heading`);
  assert.ok(tags.some(node => node.name === 'html' && node.attribs.lang === 'en'));
  for (const image of tags.filter(node => node.name === 'img')) assert.ok('alt' in image.attribs);
  for (const link of tags.filter(node => node.name === 'a')) {
    const href = link.attribs.href;
    if (!href?.startsWith('#') || href === '#') continue;
    assert.ok(tags.some(node => node.attribs.id === href.slice(1)), `${path}: valid anchor ${href}`);
  }
  for (const link of [...links('icon'), ...links('apple-touch-icon')]) assets.add(link.attribs.href);
  assets.add(new URL(meta('og:image')).pathname + new URL(meta('og:image')).search);
  assets.add(new URL(meta('twitter:image')).pathname);
  if (path === '/') {
    const data = JSON.parse(DomUtils.textContent(tags.find(node => node.name === 'script' && node.attribs.type === 'application/ld+json')));
    assert.equal(data['@context'], 'https://schema.org');
    assert.deepEqual(data['@graph'].map(node => node['@type']), ['Organization', 'WebSite', 'WebPage']);
    for (const node of data['@graph']) assert.equal(node.url, `${expectedOrigin}/`);
    assets.add('/videos/paidreply-storyboard-poster.webp');
    assets.add('/images/paidreply-logo-small.webp');
  }
}

const sitemapResponse = await fetch(`${base}/sitemap.xml`);
assert.equal(sitemapResponse.status, 200);
const sitemap = await sitemapResponse.text();
const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1]);
assert.deepEqual(urls.sort(), paths.map(path => new URL(path, expectedOrigin).href).sort());
const robotsResponse = await fetch(`${base}/robots.txt`);
assert.equal(robotsResponse.status, 200);
const robots = await robotsResponse.text();
for (const rule of ['Allow: /', 'Disallow: /api/', 'Disallow: /auth/', `Sitemap: ${expectedOrigin}/sitemap.xml`]) assert.ok(robots.includes(rule));
for (const asset of assets) {
  const response = await fetch(new URL(asset, base));
  assert.equal(response.status, 200, `SEO/media asset: ${asset}`);
  assert.match(response.headers.get('content-type'), /^image\//);
}
assert.equal((await fetch(`${base}/this-page-does-not-exist`)).status, 404);
console.log(JSON.stringify({ passed: true, pages: paths.length, uniqueTitles: titles.size, canonicalOrigin: expectedOrigin, assets: assets.size, sitemap: 'valid', robots: 'valid' }, null, 2));
