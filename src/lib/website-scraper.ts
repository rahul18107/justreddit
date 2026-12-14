import "server-only";

import { lookup } from "node:dns/promises";
import { request } from "node:https";
import { isIP } from "node:net";
import { DiscoveryError, type WebsitePreview } from "./discovery";
import { buildProductContext, productQueries } from "./product-context";
import { extractPageContent } from "./website-content";
import { classifyBusiness, businessQueryAllowed } from "./business-profile";

// Resolve once and pin the validated address to the HTTPS connection, including redirects.
export function isPublicAddress(address: string): boolean {
  if (isIP(address) === 4) {
    const [a, b, c] = address.split(".").map(Number);
    return !(a === 0 || a === 10 || a === 127 || a >= 224 ||
      (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) || (a === 192 && (b === 168 || b === 0 || (b === 88 && c === 99))) ||
      (a === 192 && b === 0 && c === 2) || (a === 198 && (b === 18 || b === 19 || (b === 51 && c === 100))) ||
      (a === 203 && b === 0 && c === 113));
  }
  // Only ordinary global unicast IPv6; exclude mapped IPv4, tunnels and documentation.
  return isIP(address) === 6 && /^[23]/i.test(address) && !/^(2001:|2002:|3fff:)/i.test(address);
}

export function normalizeWebsite(value: unknown): URL {
  if (typeof value !== "string" || value.length > 2048 || !value.trim()) throw new DiscoveryError("Enter your public website address.");
  let url: URL;
  const address = value.trim();
  try { url = new URL(address.startsWith("//") ? `https:${address}` : /^[a-z][a-z\d+.-]*:\/\//i.test(address) ? address : `https://${address}`); }
  catch { throw new DiscoveryError("Enter a valid website, such as yourbrand.com."); }
  if (url.protocol === "http:") url.protocol = "https:";
  if (url.protocol !== "https:" || url.username || url.password || url.port || isIP(url.hostname.replace(/^\[|\]$/g, "")) ||
    !url.hostname.includes(".") || /\.(localhost|local|internal|test|invalid|example)$/i.test(url.hostname)) {
    throw new DiscoveryError("Use a public website URL or domain without a custom port.");
  }
  url.hash = "";
  url.search = "";
  return url;
}

type Page = { url: string; html: string };

async function fetchPage(url: URL, deadline: number, redirects = 0): Promise<Page> {
  if (redirects > 3 || Date.now() >= deadline) throw new DiscoveryError("The website took too long to respond. Please try again.", 422);
  const safeUrl = normalizeWebsite(url.href);
  const addresses = await Promise.race([
    lookup(safeUrl.hostname, { all: true }),
    new Promise<never>((_, reject) => {
      const timer = setTimeout(() => reject(new DiscoveryError("We couldn’t resolve this website.", 422)), 4000);
      timer.unref();
    }),
  ]);
  if (!addresses.length || addresses.some(item => !isPublicAddress(item.address))) throw new DiscoveryError("This address does not point to a public website.");
  const pinned = addresses.find(item => item.family === 4) ?? addresses[0];
  const result = await new Promise<Page | URL>((resolve, reject) => {
    const req = request(safeUrl, {
      method: "GET",
      agent: false,
      lookup: (_hostname, options, callback) => options.all ? callback(null, [pinned]) : callback(null, pinned.address, pinned.family),
      headers: { "User-Agent": "PaidReplyPreview/1.0", Accept: "text/html", "Accept-Encoding": "identity" },
    }, res => {
      if ([301, 302, 303, 307, 308].includes(res.statusCode ?? 0) && res.headers.location) {
        res.destroy();
        try { resolve(new URL(res.headers.location, safeUrl)); } catch { reject(new DiscoveryError("The website returned an invalid redirect.", 422)); }
        return;
      }
      if ((res.statusCode ?? 500) >= 400 || !/text\/html|application\/xhtml\+xml/i.test(res.headers["content-type"] ?? "")) {
        res.destroy();
        reject(new DiscoveryError("We couldn’t read this page. Try the public homepage instead.", 422));
        return;
      }
      const chunks: Buffer[] = [];
      let bytes = 0;
      res.on("data", (chunk: Buffer) => {
        bytes += chunk.length;
        if (bytes > 1_500_000) {
          res.destroy(new DiscoveryError("This page is too large to preview. Try a smaller product page.", 422));
        } else chunks.push(chunk);
      });
      res.on("end", () => resolve({ url: safeUrl.href, html: Buffer.concat(chunks).toString("utf8") }));
      res.on("error", reject);
    });
    const timer = setTimeout(() => req.destroy(new DiscoveryError("The website took too long to respond.", 422)), Math.min(8000, deadline - Date.now()));
    req.on("close", () => clearTimeout(timer));
    req.on("error", reject);
    req.end();
  });
  return result instanceof URL ? fetchPage(result, deadline, redirects + 1) : result;
}

export function plainText(html: string) {
  return html.replace(/<!--[\s\S]*?-->/g, " ").replace(/<(script|style|noscript|svg|template)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, " ")
    .replace(/<[^>]+>/g, " ").replace(/&(#x[\da-f]+|#\d+|amp|quot|apos|lt|gt|nbsp);/gi, (_, entity: string) => {
      if (entity.startsWith("#")) {
        const code = parseInt(entity.slice(entity[1].toLowerCase() === "x" ? 2 : 1), entity[1].toLowerCase() === "x" ? 16 : 10);
        return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : " ";
      }
      return ({ amp: "&", quot: '"', apos: "'", lt: "<", gt: ">", nbsp: " " } as Record<string, string>)[entity.toLowerCase()] ?? " ";
    }).replace(/\s+/g, " ").trim();
}

function attributes(tag: string): Record<string, string> {
  return Object.fromEntries([...tag.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g)]
    .map(match => [match[1].toLowerCase(), match[2] ?? match[3] ?? match[4] ?? ""]));
}

export function extractWebsite(pages: Page[]): WebsitePreview {
  const home = pages[0];
  const content = pages.map((page, index) => extractPageContent(page.html, page.url, 'page' + index));
  const sourceBlocks = content.flatMap(page => page.blocks);
  const primary = sourceBlocks.filter(block => block.scope === 'primary').sort((a,b) => (b.weight || 0) - (a.weight || 0));
  const headings = [...new Set(content.flatMap(page => page.headings))].slice(0, 18);
  const meta = content[0].meta;
  const description = (meta.get('description') || meta.get('og:description') || primary.find(block => block.text.length > 45)?.text || '').slice(0, 900);
  if (!description && !headings.length) throw new DiscoveryError('This website does not expose enough readable business information. Try its About or service page.', 422);
  const name = (meta.get('og:site_name') || content[0].title.split(/\s[|\u2013\u2014-]\s/)[0] || new URL(home.url).hostname).slice(0, 100);
  const product = classifyBusiness(buildProductContext({
    name, url: home.url, description, headings, evidence: primary,
    structuredNames: content[0].schema.names, structuredFeatures: content.flatMap(page => page.schema.features),
  }), sourceBlocks, content.flatMap(page => page.secondaryNames));

  return {
    url: home.url, name, description, headings: headings.slice(0, 8), pages: pages.map(page => page.url),
    product, topics: productQueries(product).filter(query => businessQueryAllowed(product, query)),
  };
}

export async function scrapeWebsite(value: unknown): Promise<WebsitePreview> {
  const url = normalizeWebsite(value);
  const deadline = Date.now() + 24000;
  let home: Page;
  try { home = await fetchPage(url, deadline); }
  catch (error) {
    if (error instanceof DiscoveryError) throw error;
    throw new DiscoveryError("We couldn’t reach this website. Check the address or try a public product page.", 422);
  }
  const links: { url: URL; priority: number }[] = [];
  for (const tag of home.html.match(/<a\b[^>]*>/gi) ?? []) {
    const href = attributes(tag).href;
    if (!href) continue;
    try {
      const link = new URL(href, home.url);
      const path = link.pathname.replace(/\/$/, "");
      const supported = /\/(features?|products?|use-cases?|solutions?|integrations?|services?|about(?:-us)?|company|who-we-are|our-story|what-we-do|pricing)(\/|$)/i.test(path);
      if (link.origin === new URL(home.url).origin && supported && !links.some(existing => existing.url.pathname === link.pathname) && link.href !== home.url) {
        const priority = /about|company|who-we-are|our-story|what-we-do/.test(path) ? 5 : /services?|features?|products?/.test(path) ? 4 : /solutions?|use-cases?|integrations?/.test(path) ? 3 : 2;
        links.push({ url: link, priority });
      }
    } catch { /* Ignore malformed page links. */ }
    if (links.length >= 50) break;
  }
  const extra = await Promise.allSettled(links.sort((a, b) => b.priority - a.priority).slice(0, 4).map(link => fetchPage(link.url, deadline)));
  const preview = extractWebsite([home, ...extra.flatMap(result => result.status === "fulfilled" ? [result.value] : [])]);
  preview.product.domains = [...new Set([preview.product.domain, url.hostname.replace(/^www\./, "")])];
  return preview;
}
