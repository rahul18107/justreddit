import "server-only";

import { parseDocument, DomUtils } from "htmlparser2";
import type { WebsiteEvidence } from "./discovery";

type Node = ReturnType<typeof parseDocument>["children"][number];
type Element = Extract<Node, { attribs: unknown }>;
type SchemaFacts = { names: string[]; descriptions: string[]; features: string[] };

function isElement(node: Node): node is Element {
  return "attribs" in node;
}

function textOf(node: Node) { return DomUtils.textContent(node).replace(/\s+/g, " ").trim(); }
function tokens(node: Element) { return `${node.attribs.class || ""} ${node.attribs.id || ""} ${node.attribs.role || ""} ${node.attribs["aria-label"] || ""}`.toLowerCase(); }

export function pagePurpose(url: string): "home" | "about" | "product" | "service" | "pricing" {
  const path = new URL(url).pathname;
  if (/\/(about(?:-us)?|company|who-we-are|our-(?:story|mission)|what-we-do)(?:\/|$)/i.test(path)) return "about";
  if (/\/pricing(?:\/|$)/i.test(path)) return "pricing";
  if (/\/(services?|solutions?)(?:\/|$)/i.test(path)) return "service";
  if (/\/(features?|products?|use-cases?|integrations?)(?:\/|$)/i.test(path)) return "product";
  return "home";
}

function catalogLink(href: string, url: string) {
  try {
    const target = new URL(href, url);
    return target.origin !== new URL(url).origin || /\/(sites|nominees|winners|showcases|projects|portfolio|listings|articles|blog|products|courses|tools|companies|agencies)\/.+/i.test(target.pathname);
  } catch { return false; }
}

function hasCatalogLink(node: Element, url: string) {
  let found = false; let count = 0;
  const visit = (child: Node, depth: number) => {
    if (found || depth > 5 || count++ > 100) return;
    if (isElement(child) && child.name === "a" && catalogLink(child.attribs.href || "", url)) found = true;
    if ("children" in child) child.children.forEach(item => visit(item, depth + 1));
  };
  visit(node, 0); return found;
}

function schemaFacts(document: ReturnType<typeof parseDocument>, url: string, kind: ReturnType<typeof pagePurpose>, identityHints: string[]): SchemaFacts {
  const result: SchemaFacts = { names: [], descriptions: [], features: [] };
  const origin = new URL(url).origin;
  const visit = (value: unknown, depth = 0) => {
    if (depth > 7) return;
    if (Array.isArray(value)) { value.slice(0, 40).forEach(item => visit(item, depth + 1)); return; }
    if (!value || typeof value !== "object") return;
    const item = value as Record<string, unknown>;
    const types = Array.isArray(item["@type"]) ? item["@type"].map(String) : [String(item["@type"])];
    let own = true;
    if (typeof item.url === "string") {
      try {
        const target = new URL(item.url, url);
        own = target.origin === origin && (kind !== "home" || target.pathname.replace(/\/$/, "") === new URL(url).pathname.replace(/\/$/, ""));
      } catch { own = false; }
    }
    // List items and a catalog's Product nodes describe displayed content, not its operator.
    const organization = types.some(type => ["Organization", "WebSite", "Corporation", "LocalBusiness", "EducationalOrganization"].includes(type));
    const application = types.some(type => ["SoftwareApplication", "WebApplication", "MobileApplication"].includes(type));
    const product = types.includes("Product") && kind === "product";
    if (!item.url && (organization || application)) {
      const identity = typeof item.name === "string" ? item.name.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "") : "";
      own = Boolean(identity && identityHints.some(hint => {
        const known = hint.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
        return known.includes(identity) || identity.includes(known);
      }));
    }
    if (own && (organization || application || product)) {
      if (typeof item.name === "string" && organization) result.names.push(item.name.slice(0, 100));
      if (typeof item.description === "string") result.descriptions.push(item.description.replace(/<[^>]*>/g, " ").slice(0, 900));
      const features = Array.isArray(item.featureList) ? item.featureList : [item.featureList];
      if (application || product) result.features.push(...features.filter((feature): feature is string => typeof feature === "string").map(feature => feature.slice(0, 180)));
      // A first-party application name can complement, but cannot replace, site metadata.
      if (application && typeof item.name === "string") result.names.push(item.name.slice(0, 100));
    }
    if (item["@graph"]) visit(item["@graph"], depth + 1);
    if (item.publisher && organization) visit(item.publisher, depth + 1);
    // Deliberately do not follow itemListElement, hasPart, offers, reviews or customers.
  };
  const scripts = DomUtils.getElementsByTagName("script", document.children, true);
  for (const script of scripts) {
    if (!isElement(script) || script.attribs.type?.toLowerCase() !== "application/ld+json") continue;
    const raw = DomUtils.textContent(script);
    if (raw.length > 150000) continue;
    try { visit(JSON.parse(raw)); } catch { /* Ignore malformed optional schema. */ }
  }
  return result;
}

export function extractPageContent(html: string, url: string, prefix: string) {
  const document = parseDocument(html, { decodeEntities: true });
  const purpose = pagePurpose(url);
  const meta = new Map<string, string>();
  for (const node of DomUtils.getElementsByTagName("meta", document.children, true)) {
    if (!isElement(node)) continue;
    const key = node.attribs.name || node.attribs.property;
    if (key && node.attribs.content) meta.set(key.toLowerCase(), node.attribs.content.replace(/\s+/g, " ").trim());
  }
  const title = DomUtils.getElementsByTagName("title", document.children, true)[0];
  const schema = schemaFacts(document, url, purpose, [new URL(url).hostname.replace(/^www\./, "").split(".")[0], meta.get("og:site_name") || "", title ? textOf(title).split(/\s[|–—-]\s/)[0] : ""].filter(Boolean));
  const blocks: WebsiteEvidence[] = [];
  const secondaryNames: string[] = [];
  const headings: string[] = [];
  const seen = new Set<string>();
  const add = (text: string, scope: "primary" | "secondary", kind: WebsiteEvidence["kind"], weight: number) => {
    text = text.replace(/\s+/g, " ").trim().slice(0, 1100);
    if (text.length < 3 || seen.has(`${scope}:${text.toLowerCase()}`)) return;
    if (blocks.filter(block => block.scope === scope).length >= (scope === "primary" ? 65 : 110)) return;
    seen.add(`${scope}:${text.toLowerCase()}`);
    blocks.push({ id: `${prefix}-${blocks.length + 1}`, text, url, scope, kind, weight });
  };
  for (const description of [meta.get("description"), meta.get("og:description"), ...schema.descriptions]) if (description) add(description, "primary", "metadata", 100);
  schema.features.forEach(feature => add(feature, "primary", "schema", 94));

  const walk = (node: Node, inherited: WebsiteEvidence["kind"] = "body", secondary = false, depth = 0) => {
    if (depth > 100 || !isElement(node)) { if ("children" in node && depth <= 100) node.children.forEach(child => walk(child, inherited, secondary, depth + 1)); return; }
    const label = tokens(node);
    if (["script", "style", "noscript", "svg", "template", "head"].includes(node.name)) return;
    let kind = inherited;
    let excluded = secondary;
    if (node.name === "nav" || /(?:^|[\s_-])(navigation|navbar|menu|breadcrumb|cookie|modal|mega-menu)(?:$|[\s_-])/.test(label)) { excluded = true; kind = "navigation"; }
    else if (node.name === "footer" || /(?:site|main)[-_]footer/.test(label)) { excluded = true; kind = "footer"; }
    else if (/(?:sotd|nominee|featured|winner[-_]card|card[-_]slide|figure[-_]rollover|collectable|portfolio[-_]item|listing[-_]item|project[-_]card|customer[-_]logo|testimonial|blog[-_]card|(?:product|course|directory|result)[-_](?:card|item)|card[-_](?:product|course|listing))/.test(label) ||
      (purpose === "home" && node.name === "article") ||
      (/^h[1-6]$/.test(node.name) && hasCatalogLink(node, url)) ||
      (node.name === "a" && catalogLink(node.attribs.href || "", url))) { excluded = true; kind = "listing"; }
    else if (/\bhero\b|masthead|value[-_]proposition/.test(label)) kind = "hero";
    else if (!excluded && purpose !== "home") kind = purpose;
    const text = textOf(node);
    const heading = /^h[1-3]$/.test(node.name);
    if (heading && text.length <= 180) {
      if (excluded) secondaryNames.push(text);
      else if (!/^(latest|nominees|winners|featured|menu|navigation|more|news|blog|learn more|about us)$/i.test(text)) headings.push(text);
    }
    const actionable = node.name === "a" && !excluded && /^(submit|join|browse|discover|explore|learn|hire|buy|sell|apply|start)\b/i.test(text) && text.length < 110;
    if (heading || ["p", "dt", "dd"].includes(node.name) || (node.name === "li" && node.children.every(child => !isElement(child) || ["a", "span", "strong", "em"].includes(child.name))) || actionable) {
      const weight = excluded ? 10 : purpose === "about" ? 98 : kind === "hero" ? 96 : actionable ? 72 : heading ? 86 : purpose === "home" ? 75 : 90;
      add(text, excluded ? "secondary" : "primary", actionable ? "functional-action" : kind, weight);
    }
    // A nav action can corroborate functionality only after business classification.
    if (excluded && kind === "navigation" && node.name === "a" && /^(submit|join|browse|hire|buy|sell)\b/i.test(text) && text.length < 90 && !catalogLink(node.attribs.href || "", url)) add(text, "secondary", "functional-action", 35);
    node.children.forEach(child => walk(child, kind, excluded, depth + 1));
  };
  walk(document);
  return { title: title ? textOf(title) : "", meta, schema, blocks, headings: [...new Set(headings)], secondaryNames: [...new Set(secondaryNames)].slice(0, 100) };
}
