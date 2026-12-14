import "server-only";

import type { ProductContext, RedditPost } from "./discovery";
import { businessQueryAllowed, evidenceWords, primaryEvidence } from "./business-profile";

const filler = new Set("a an the for of in on to with and your our people cool good great interesting useful beautiful powerful best top new discover discovering discussions discussion experiences experience try find finding collection curated growing directory platform software online resources resource discovery awards award".split(" "));

// Monid AND-matches words. Keep the subject, rather than a sentence or adjectives.
export function compactSearchQuery(text: string) {
  const words = text.trim().split(/\s+/).filter(word => !filler.has(word.toLowerCase()) || /^(software|directory|platform)$/.test(word.toLowerCase()));
  const compact = words.length > 3 ? words.filter(word => !/^(tools?|software|platform)$/i.test(word)) : words;
  return compact.length >= 2 ? compact.slice(0, 4).join(" ") : text.trim();
}

export function broaderSearchQueries(product: ProductContext): string[] {
  const results: string[] = [];
  const seen = new Set<string>();
  const add = (text: string) => {
    const clean = text.replace(/[^\p{L}\p{N} +#'-]/gu, " ").replace(/\s+/g, " ").trim();
    const words = evidenceWords(clean);
    const key = clean.toLowerCase();
    if (words.length < 2 || clean.split(" ").length > 4 || seen.has(key) || !businessQueryAllowed(product, clean)) return;
    if ([product.name, ...product.aliases].some(name => name.toLowerCase() === key)) return;
    seen.add(key); results.push(clean);
  };
  const primary = primaryEvidence(product).sort((a, b) => (b.weight || 0) - (a.weight || 0));
  const identity = [product.description, product.purpose, ...primary.slice(0, 8).map(source => source.text)].filter(Boolean).join(" ");
  // Evidence-led platform/resource pairs prevent one featured tool from narrowing
  // an entire directory to its own feature. This applies to any submitted brand.
  const pairs = [...identity.matchAll(/\b(Mac|macOS|OSX|Windows|Android|iOS|Linux|Chrome|WordPress|Shopify|Figma|Notion)\s+(apps?|applications?|utilities|extensions?|plugins?|tools?|software)\b/gi)];
  // Support descriptions such as "a window manager for Mac. Apps stay ..." too.
  const separatePlatform = identity.match(/\b(Mac|macOS|OSX|Windows|Android|iOS|Linux|Chrome|WordPress|Shopify|Figma|Notion)\b/i)?.[1];
  const separateResource = identity.match(/\b(apps?|applications?|utilities|extensions?|plugins?|software)\b/i)?.[1];
  const pair = pairs[0] ? [pairs[0][1], pairs[0][2]] : separatePlatform && separateResource ? [separatePlatform, separateResource] : null;
  if (pair) {
    const platform = pair[0];
    const resource = /applications?|utilities/i.test(pair[1]) ? "apps" : pair[1].toLowerCase();
    if (/^(mac|macos|osx)$/i.test(platform)) {
      add("Mac apps"); add("macOS apps");
    } else {
      add(`${platform} ${resource}`);
      if (resource === "apps") add(`${platform} applications`);
    }
  }
  for (const phrase of [product.category, ...(product.terminology || []), ...product.features, ...(product.audienceDiscovery?.ecosystem || []), ...(product.useCases || [])]) {
    if (!phrase || /\b(?:19|20)\d{2}\b|https?:|\./i.test(phrase)) continue;
    const words = phrase.split(/\s+/).filter(word => !filler.has(word.toLowerCase()));
    if (words.length >= 2) add(words.slice(0, 3).join(" "));
    if (results.length >= 4) break;
  }
  return results.slice(0, 4);
}

export function broadAudienceMatch(post: RedditPost, product: ProductContext): string | null {
  const words = new Set(evidenceWords(`${post.title} ${post.text || ""}`));
  return broaderSearchQueries(product).find(query => {
    const anchor = evidenceWords(query);
    return anchor.length >= 2 && anchor.every(word => words.has(word));
  }) || null;
}
