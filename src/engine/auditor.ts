import { evaluateAiBots, parseRobotsTxt, type BotAccessResult } from "./robots.ts";

export interface PillarScore {
  id: "crawler" | "ssr" | "schema" | "citation" | "agent";
  label: string;
  labelZh: string;
  score: number;
  maxScore: number;
  pct: number;
  status: "pass" | "warn" | "fail";
  summary: string;
}

export interface AuditIssue {
  id: string;
  pillar: PillarScore["id"];
  severity: "critical" | "warning" | "pass";
  title: string;
  detail: string;
  impactPts: number;
  fixHint: string;
}

export interface AuditReport {
  domain: string;
  url: string;
  auditedAt: string;
  score: number;
  grade: string;
  latencyMs: number;
  httpStatus: number;
  botHttpStatus: number;
  wafBlockedAiBot: boolean;
  meta: {
    title: string;
    description: string;
    canonical: string;
    lang: string;
    ogTitle: string;
    ogImage: string;
    metaRobots: string;
    xRobotsTag: string;
  };
  content: {
    rawHtmlBytes: number;
    visibleWordCount: number;
    textToHtmlRatio: number;
    h1Count: number;
    h1Texts: string[];
    h2Count: number;
    h2Texts: string[];
    questionHeadings: number;
    hasSemanticMain: boolean;
    hasStructuredTablesOrLists: boolean;
    suspectedCsrShell: boolean;
    detectedFrameworks: string[];
  };
  schema: {
    jsonLdCount: number;
    validJsonLdCount: number;
    types: string[];
    hasOrganizationOrSite: boolean;
    hasProductOrApp: boolean;
    hasFaqOrHowTo: boolean;
  };
  discovery: {
    hasRobotsTxt: boolean;
    robotsSitemapCount: number;
    hasContentSignal: boolean;
    hasLlmsTxt: boolean;
    llmsTxtValidMarkdown: boolean;
    llmsTxtBytes: number;
    hasSitemapXml: boolean;
    sitemapUrlCountEstimate: number;
  };
  bots: BotAccessResult[];
  criticalBotsAllowed: number;
  criticalBotsTotal: number;
  pillars: PillarScore[];
  issues: AuditIssue[];
}

const PRIVATE_HOST_RE =
  /^(localhost|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[0-1])\.|0\.|::1$|fc|fd|fe80)|(\.local$|\.internal$|\.localhost$)/i;

export function normalizeTargetUrl(input: string): { url: string; domain: string } {
  const trimmed = (input || "").trim();
  if (!trimmed) throw new Error("Please provide a website URL or domain (e.g., stripe.com).");

  const hasExplicitScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(trimmed);
  const withProto = hasExplicitScheme ? trimmed : `https://${trimmed}`;
  let parsed: URL;
  try {
    parsed = new URL(withProto);
  } catch {
    throw new Error("Invalid URL format. Example: linear.app or https://stripe.com");
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Only http:// and https:// URLs are supported.");
  }

  const host = parsed.hostname.toLowerCase().replace(/\.$/, "");
  if (!host.includes(".") || PRIVATE_HOST_RE.test(host)) {
    throw new Error("Private, local, or invalid hostnames cannot be audited.");
  }

  const domain = host.replace(/^www\./, "");
  return { url: `${parsed.protocol}//${host}${parsed.pathname === "/" ? "/" : parsed.pathname}`, domain };
}

interface FetchResult {
  ok: boolean;
  status: number;
  text: string;
  contentType: string;
  headers: Record<string, string>;
  error?: string;
}

async function safeFetch(url: string, userAgent: string, timeoutMs = 6500, maxBytes = 450_000): Promise<FetchResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: "GET",
      redirect: "follow",
      signal: controller.signal,
      headers: {
        "User-Agent": userAgent,
        "Accept": "text/html,application/xhtml+xml,text/plain,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9"
      }
    });
    const contentType = (res.headers.get("content-type") || "").toLowerCase();
    const headers: Record<string, string> = {};
    for (const k of ["x-robots-tag", "server", "cf-ray", "content-signal", "x-powered-by"]) {
      const v = res.headers.get(k);
      if (v) headers[k] = v;
    }

    let text = "";
    if (res.body) {
      const reader = res.body.getReader();
      const decoder = new TextDecoder("utf-8", { fatal: false });
      let received = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          received += value.byteLength;
          text += decoder.decode(value, { stream: true });
          if (received >= maxBytes) {
            try { await reader.cancel(); } catch {}
            break;
          }
        }
      }
      text += decoder.decode();
    } else {
      text = (await res.text()).slice(0, maxBytes);
    }

    return { ok: res.ok, status: res.status, text, contentType, headers };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      text: "",
      contentType: "",
      headers: {},
      error: err instanceof Error ? err.message : String(err)
    };
  } finally {
    clearTimeout(timer);
  }
}

function decodeHtmlEntities(s: string): string {
  return s
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&nbsp;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function stripTags(html: string): string {
  return decodeHtmlEntities(html.replace(/<[^>]+>/g, " "));
}

function extractMetaContent(html: string, attrName: string, attrVal: string): string {
  const re1 = new RegExp(`<meta[^>]*\\b${attrName}=["']${attrVal}["'][^>]*\\bcontent=["']([^"']*)["'][^>]*>`, "i");
  const re2 = new RegExp(`<meta[^>]*\\bcontent=["']([^"']*)["'][^>]*\\b${attrName}=["']${attrVal}["'][^>]*>`, "i");
  const m = html.match(re1) || html.match(re2);
  return m ? decodeHtmlEntities(m[1]) : "";
}

function extractJsonLd(html: string): { count: number; validCount: number; types: string[] } {
  const re = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let count = 0;
  let validCount = 0;
  const typeSet = new Set<string>();

  const collectTypes = (node: unknown) => {
    if (!node || typeof node !== "object") return;
    if (Array.isArray(node)) {
      for (const item of node) collectTypes(item);
      return;
    }
    const obj = node as Record<string, unknown>;
    const t = obj["@type"];
    if (typeof t === "string") typeSet.add(t);
    else if (Array.isArray(t)) {
      for (const x of t) if (typeof x === "string") typeSet.add(x);
    }
    if (Array.isArray(obj["@graph"])) collectTypes(obj["@graph"]);
    for (const v of Object.values(obj)) {
      if (v && typeof v === "object") collectTypes(v);
    }
  };

  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null) {
    count++;
    try {
      const parsed = JSON.parse(m[1].trim());
      validCount++;
      collectTypes(parsed);
    } catch {
      // Malformed JSON-LD
    }
  }

  return { count, validCount, types: Array.from(typeSet).slice(0, 20) };
}

function gradeFromScore(score: number): string {
  if (score >= 93) return "A+";
  if (score >= 86) return "A";
  if (score >= 78) return "B+";
  if (score >= 70) return "B";
  if (score >= 58) return "C";
  if (score >= 45) return "D";
  return "F";
}

function pillarStatus(pct: number): "pass" | "warn" | "fail" {
  if (pct >= 78) return "pass";
  if (pct >= 50) return "warn";
  return "fail";
}

export async function runEdgeAudit(targetInput: string): Promise<AuditReport> {
  const started = Date.now();
  const { url, domain } = normalizeTargetUrl(targetInput);
  const origin = new URL(url).origin;

  const browserUa =
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
  const aiBotUa =
    "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; OAI-SearchBot/1.0; +https://openai.com/searchbot";

  const [homeRes, botHomeRes, robotsRes, llmsRes, sitemapRes] = await Promise.all([
    safeFetch(url, browserUa, 7000, 400_000),
    safeFetch(url, aiBotUa, 6500, 60_000),
    safeFetch(`${origin}/robots.txt`, aiBotUa, 5000, 120_000),
    safeFetch(`${origin}/llms.txt`, aiBotUa, 5000, 80_000),
    safeFetch(`${origin}/sitemap.xml`, aiBotUa, 5000, 120_000)
  ]);

  const html = homeRes.text || "";
  const rawHtmlBytes = html.length;

  // Detect WAF blocking against AI Search bot UA (HTTP 401/403/429 OR real small WAF interstitial page)
  const botHead = botHomeRes.text.slice(0, 8000);
  const botChallengePattern =
    /<title[^>]*>\s*(just a moment|attention required|access denied|verify you are human|one more step)/i;
  const botHtmlLooksChallenged =
    botHomeRes.status === 403 ||
    botHomeRes.status === 429 ||
    botHomeRes.status === 401 ||
    (botHomeRes.text.length < 40_000 &&
      (botChallengePattern.test(botHead) || /cf-browser-verification|__cf_chl_opt/i.test(botHead)));
  const wafBlockedAiBot = botHtmlLooksChallenged;

  // 1) Parse robots.txt & AI bots
  const hasRobotsTxt = robotsRes.ok && !robotsRes.contentType.includes("text/html") && robotsRes.text.trim().length > 0;
  const parsedRobots = hasRobotsTxt ? parseRobotsTxt(robotsRes.text) : null;
  const bots = evaluateAiBots(parsedRobots);
  const criticalBots = bots.filter((b) => b.criticalForCitations);
  const criticalBotsAllowed = criticalBots.filter((b) => b.status !== "blocked").length;

  // 2) Metadata extraction
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? decodeHtmlEntities(titleMatch[1]).slice(0, 180) : "";
  const description = extractMetaContent(html, "name", "description").slice(0, 320);
  const metaRobots = extractMetaContent(html, "name", "robots");
  const ogTitle = extractMetaContent(html, "property", "og:title");
  const ogImage = extractMetaContent(html, "property", "og:image");
  const canonicalMatch = html.match(/<link[^>]*rel=["']canonical["'][^>]*href=["']([^"']+)["'][^>]*>/i)
    || html.match(/<link[^>]*href=["']([^"']+)["'][^>]*rel=["']canonical["'][^>]*>/i);
  const canonical = canonicalMatch ? canonicalMatch[1].trim() : "";
  const langMatch = html.match(/<html[^>]*\blang=["']([^"']+)["']/i);
  const lang = langMatch ? langMatch[1].trim() : "";
  const xRobotsTag = homeRes.headers["x-robots-tag"] || "";

  // 3) Content & SSR vs CSR extraction
  const stripped = html
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<svg[\s\S]*?<\/svg>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ");
  const visibleText = stripTags(stripped);
  const words = visibleText.split(/\s+/).filter((w) => w.length > 1);
  const visibleWordCount = words.length;
  const textToHtmlRatio = rawHtmlBytes > 0 ? Number(((visibleText.length / rawHtmlBytes) * 100).toFixed(1)) : 0;

  const h1Matches = Array.from(html.matchAll(/<h1[^>]*>([\s\S]*?)<\/h1>/gi))
    .map((m) => stripTags(m[1]))
    .filter(Boolean);
  const h2Matches = Array.from(html.matchAll(/<h2[^>]*>([\s\S]*?)<\/h2>/gi))
    .map((m) => stripTags(m[1]))
    .filter(Boolean);
  const h3Matches = Array.from(html.matchAll(/<h3[^>]*>([\s\S]*?)<\/h3>/gi))
    .map((m) => stripTags(m[1]))
    .filter(Boolean);

  const allSubHeadings = [...h2Matches, ...h3Matches];
  const questionHeadings = allSubHeadings.filter((h) =>
    /\?$|^(what|why|how|when|which|does|is|can|compare|vs\.?|pricing|faq)/i.test(h.trim())
  ).length;

  const hasSemanticMain = /<main[\s>]|<article[\s>]|role=["']main["']/i.test(html);
  const hasStructuredTablesOrLists = /<table[\s>]|<dl[\s>]|<ul[\s>]/i.test(html);

  const detectedFrameworks: string[] = [];
  if (/__NEXT_DATA__|_next\/static/i.test(html)) detectedFrameworks.push("Next.js");
  if (/__NUXT__|_nuxt\//i.test(html)) detectedFrameworks.push("Nuxt");
  if (/astro-island|generator["'][^>]*Astro/i.test(html)) detectedFrameworks.push("Astro");
  if (/framerusercontent|data-framer/i.test(html)) detectedFrameworks.push("Framer");
  if (/data-wf-page|webflow/i.test(html)) detectedFrameworks.push("Webflow");
  if (/cdn\.shopify\.com/i.test(html)) detectedFrameworks.push("Shopify");
  if (/<div[^>]+id=["'](root|app|__next)["'][^>]*>\s*<\/div>/i.test(html)) detectedFrameworks.push("SPA Root Shell");

  const hasEnableJsTrap = /enable javascript|requires javascript|turn on javascript/i.test(html);
  const suspectedCsrShell =
    (visibleWordCount < 120 && rawHtmlBytes > 1500) ||
    (visibleWordCount < 220 && detectedFrameworks.includes("SPA Root Shell")) ||
    (visibleWordCount < 160 && hasEnableJsTrap);

  // 4) JSON-LD Schema
  const jsonLd = extractJsonLd(html);
  const lowerTypes = jsonLd.types.map((t) => t.toLowerCase());
  const hasOrganizationOrSite = lowerTypes.some((t) =>
    ["organization", "corporation", "website", "webpage", "localbusiness"].includes(t)
  );
  const hasProductOrApp = lowerTypes.some((t) =>
    ["softwareapplication", "webapplication", "product", "service", "saas"].includes(t)
  );
  const hasFaqOrHowTo = lowerTypes.some((t) => ["faqpage", "howto", "qapage", "article", "techarticle"].includes(t));

  // 5) llms.txt & sitemap.xml validation (anti-SPA-404 check!)
  const llmsBody = llmsRes.text.trim();
  const llmsIsHtml = /<!doctype\s+html|<html[\s>]/i.test(llmsBody.slice(0, 400));
  const hasLlmsTxt = llmsRes.ok && !llmsIsHtml && llmsBody.length > 20;
  const llmsTxtValidMarkdown = hasLlmsTxt && /^#\s+\S+/m.test(llmsBody) && (/\[[^\]]+\]\(https?:\/\//.test(llmsBody) || /^>\s+/m.test(llmsBody));

  const sitemapBody = sitemapRes.text.trim();
  const hasSitemapXml =
    sitemapRes.ok && /<(urlset|sitemapindex)\b/i.test(sitemapBody.slice(0, 2000));
  const sitemapUrlCountEstimate = hasSitemapXml
    ? (sitemapBody.match(/<loc>/gi) || []).length
    : 0;

  // === SCORING (100 Points Total) ===
  const issues: AuditIssue[] = [];

  // Pillar 1: AI Crawler & WAF Access (30 pts)
  let crawlerScore = 0;
  const critRatio = criticalBots.length > 0 ? criticalBotsAllowed / criticalBots.length : 1;
  crawlerScore += Math.round(critRatio * 18);

  const metaNoIndex = /noindex|noai/i.test(metaRobots) || /noindex|noai/i.test(xRobotsTag);
  if (!wafBlockedAiBot) crawlerScore += 9;
  if (!metaNoIndex) crawlerScore += 3;
  if (homeRes.status === 0 || homeRes.status >= 400) crawlerScore = Math.min(crawlerScore, 6);

  const blockedCritical = criticalBots.filter((b) => b.status === "blocked");
  if (wafBlockedAiBot) {
    issues.push({
      id: "waf-blocks-ai",
      pillar: "crawler",
      severity: "critical",
      title: `Edge WAF blocked OAI-SearchBot (HTTP ${botHomeRes.status}) while browser got ${homeRes.status}`,
      detail: "Your firewall or Bot Fight Mode rejects AI search fetchers before they can read your page.",
      impactPts: 9,
      fixHint: "Add a Cloudflare WAF Skip rule for verified AI search bots (OAI-SearchBot, ChatGPT-User, PerplexityBot, Claude-SearchBot)."
    });
  } else {
    issues.push({
      id: "waf-parity-pass",
      pillar: "crawler",
      severity: "pass",
      title: "AI Search bot user-agent reaches origin without WAF block",
      detail: `Browser HTTP ${homeRes.status} vs. OAI-SearchBot HTTP ${botHomeRes.status}.`,
      impactPts: 0,
      fixHint: "Maintain verified-bot allow rules as you tighten scraping protection."
    });
  }

  if (blockedCritical.length > 0) {
    issues.push({
      id: "robots-blocks-search-bots",
      pillar: "crawler",
      severity: "critical",
      title: `${blockedCritical.length} critical AI Search bots blocked in robots.txt`,
      detail: `Blocked: ${blockedCritical.map((b) => b.token).join(", ")}. Blocking search/retrieval bots erases live citations in ChatGPT & Perplexity.`,
      impactPts: Math.max(4, Math.round((blockedCritical.length / criticalBots.length) * 18)),
      fixHint: "Explicitly Allow OAI-SearchBot, ChatGPT-User, PerplexityBot, and Claude-SearchBot even if you Disallow training-only crawlers."
    });
  } else {
    issues.push({
      id: "robots-search-pass",
      pillar: "crawler",
      severity: "pass",
      title: `All ${criticalBots.length} critical AI Search & Retrieval bots are allowed`,
      detail: "ChatGPT Search, Perplexity, Claude Search, and Google indexing crawlers are permitted by robots.txt.",
      impactPts: 0,
      fixHint: "Consider adding explicit Allow rules so future wildcard updates don't regress visibility."
    });
  }

  // Pillar 2: SSR & Content Extractability (25 pts)
  let ssrScore = 0;
  if (homeRes.status >= 200 && homeRes.status < 400) {
    if (!suspectedCsrShell) ssrScore += 10;
    if (visibleWordCount >= 400) ssrScore += 9;
    else if (visibleWordCount >= 180) ssrScore += 6;
    else if (visibleWordCount >= 80) ssrScore += 3;
    if (hasSemanticMain) ssrScore += 3;
    if (hasStructuredTablesOrLists) ssrScore += 3;
  }

  if (suspectedCsrShell) {
    issues.push({
      id: "csr-empty-shell",
      pillar: "ssr",
      severity: "critical",
      title: `Client-Side Rendered (CSR) shell detected (${visibleWordCount} raw HTML words)`,
      detail: "Many AI retrieval bots do not execute heavy JavaScript bundles. Shipping an empty root div makes your copy invisible.",
      impactPts: 15,
      fixHint: "Enable SSR/SSG (Astro, Next.js App Router SSR, or Cloudflare HTML edge pre-rendering) for marketing & docs pages."
    });
  } else if (visibleWordCount < 250) {
    issues.push({
      id: "thin-html-copy",
      pillar: "ssr",
      severity: "warning",
      title: `Thin server-rendered copy (${visibleWordCount} visible words)`,
      detail: "Pages under 250 server-rendered words give LLMs very little factual context to quote accurately.",
      impactPts: 5,
      fixHint: "Add concise, factual product definitions, pricing numbers, and comparison tables directly in SSR HTML."
    });
  } else {
    issues.push({
      id: "ssr-pass",
      pillar: "ssr",
      severity: "pass",
      title: `Strong SSR extractable content (${visibleWordCount.toLocaleString()} words in raw HTML)`,
      detail: `Text-to-HTML ratio: ${textToHtmlRatio}%. AI fetchers can read your copy without executing JavaScript.`,
      impactPts: 0,
      fixHint: "Keep core value propositions and comparison tables rendered server-side."
    });
  }

  // Pillar 3: Entity & Schema Graph (20 pts)
  let schemaScore = 0;
  if (jsonLd.validCount > 0) schemaScore += 7;
  if (hasOrganizationOrSite) schemaScore += 4;
  if (hasProductOrApp) schemaScore += 3;
  if (hasFaqOrHowTo) schemaScore += 3;
  if (canonical) schemaScore += 2;
  if (ogTitle && ogImage) schemaScore += 1;

  if (jsonLd.validCount === 0) {
    issues.push({
      id: "missing-jsonld",
      pillar: "schema",
      severity: "critical",
      title: "No valid JSON-LD structured data found",
      detail: "AI answer engines rely on Schema.org graphs (Organization, SoftwareApplication, FAQPage) to disambiguate brand facts.",
      impactPts: 14,
      fixHint: "Embed the generated JSON-LD Fix-Pack inside your <head> with Organization, WebSite, and FAQPage nodes."
    });
  } else if (!hasFaqOrHowTo || !hasProductOrApp) {
    issues.push({
      id: "partial-jsonld",
      pillar: "schema",
      severity: "warning",
      title: `JSON-LD found (${jsonLd.types.slice(0, 4).join(", ")}), but missing Product/App or FAQPage schema`,
      detail: "Adding FAQPage and SoftwareApplication/Product schema increases direct feature & pricing citations.",
      impactPts: 6,
      fixHint: "Extend your JSON-LD @graph with FAQPage Q&As and explicit pricing/category offers."
    });
  } else {
    issues.push({
      id: "schema-pass",
      pillar: "schema",
      severity: "pass",
      title: `Rich JSON-LD entity graph detected (${jsonLd.types.slice(0, 5).join(", ")})`,
      detail: `${jsonLd.validCount} valid JSON-LD block(s) plus ${canonical ? "canonical URL" : "missing canonical"}.`,
      impactPts: 0,
      fixHint: "Keep sameAs links (GitHub, X, LinkedIn, Wikipedia) synced inside Organization schema."
    });
  }

  // Pillar 4: Citation Structure & Q&A Readiness (15 pts)
  let citationScore = 0;
  if (title.length >= 12 && title.length <= 80) citationScore += 3;
  else if (title.length > 0) citationScore += 1;
  if (description.length >= 60 && description.length <= 200) citationScore += 4;
  else if (description.length > 0) citationScore += 2;
  if (h1Matches.length === 1) citationScore += 3;
  else if (h1Matches.length > 1) citationScore += 1;
  if (h2Matches.length >= 3) citationScore += 3;
  else if (h2Matches.length >= 1) citationScore += 1;
  if (questionHeadings >= 2) citationScore += 2;
  else if (questionHeadings >= 1) citationScore += 1;

  if (questionHeadings === 0 || !description) {
    issues.push({
      id: "weak-citation-hooks",
      pillar: "citation",
      severity: "warning",
      title: "Low Q&A / quotable citation structure",
      detail: `${questionHeadings} question-style H2/H3 headings found; meta description is ${description ? `${description.length} chars` : "missing"}.`,
      impactPts: 5,
      fixHint: "Add 3–5 concrete H2/H3 question blocks ('What does X cost?', 'How does X compare to Y?') with 40–60 word direct answers."
    });
  } else {
    issues.push({
      id: "citation-pass",
      pillar: "citation",
      severity: "pass",
      title: `Clean heading hierarchy (${h1Matches.length} H1, ${h2Matches.length} H2, ${questionHeadings} Q&A headings)`,
      detail: "Page structure maps cleanly to how LLMs chunk and extract answer snippets.",
      impactPts: 0,
      fixHint: "Lead each H2 section with a concise one-sentence factual summary."
    });
  }

  // Pillar 5: Agent Protocol & Discovery (10 pts)
  let agentScore = 0;
  if (hasRobotsTxt) agentScore += 2;
  if (hasSitemapXml) agentScore += 3;
  if (hasLlmsTxt) agentScore += 3;
  if (llmsTxtValidMarkdown) agentScore += 2;

  if (!hasLlmsTxt) {
    issues.push({
      id: "missing-llms-txt",
      pillar: "agent",
      severity: "warning",
      title: "Missing /llms.txt agent discovery index",
      detail: llmsIsHtml
        ? "/llms.txt returned HTML (SPA fallback) instead of clean text/markdown."
        : "No /llms.txt file found at site root. Coding agents & docs crawlers use it as a curated Markdown map.",
      impactPts: 5,
      fixHint: "Deploy the generated /llms.txt file at your domain root linking to your core docs, pricing, and API pages."
    });
  } else {
    issues.push({
      id: "llms-txt-pass",
      pillar: "agent",
      severity: "pass",
      title: llmsTxtValidMarkdown ? "Valid Markdown /llms.txt index detected" : "/llms.txt found (could follow llmstxt.org H1+links format more closely)",
      detail: `${llmsBody.length.toLocaleString()} bytes served as clean text.`,
      impactPts: 0,
      fixHint: "Keep /llms.txt synced whenever major docs or pricing pages ship."
    });
  }

  if (!hasSitemapXml) {
    issues.push({
      id: "missing-sitemap",
      pillar: "agent",
      severity: "warning",
      title: "No valid /sitemap.xml found at root",
      detail: "AI search crawlers use XML sitemaps to discover fresh pages quickly.",
      impactPts: 3,
      fixHint: "Expose /sitemap.xml and declare its URL inside /robots.txt."
    });
  }

  const pillars: PillarScore[] = [
    {
      id: "crawler",
      label: "AI Crawler & WAF Access",
      labelZh: "AI 爬虫与防火墙通行度",
      score: crawlerScore,
      maxScore: 30,
      pct: Math.round((crawlerScore / 30) * 100),
      status: pillarStatus(Math.round((crawlerScore / 30) * 100)),
      summary: wafBlockedAiBot
        ? `WAF blocked OAI-SearchBot (HTTP ${botHomeRes.status})`
        : `${criticalBotsAllowed}/${criticalBots.length} critical AI search bots allowed`
    },
    {
      id: "ssr",
      label: "SSR & Copy Extractability",
      labelZh: "服务端渲染与正文可提取度",
      score: ssrScore,
      maxScore: 25,
      pct: Math.round((ssrScore / 25) * 100),
      status: pillarStatus(Math.round((ssrScore / 25) * 100)),
      summary: suspectedCsrShell
        ? `CSR empty shell (${visibleWordCount} raw words)`
        : `${visibleWordCount.toLocaleString()} raw HTML words · ${textToHtmlRatio}% density`
    },
    {
      id: "schema",
      label: "Entity & JSON-LD Graph",
      labelZh: "实体图谱与 JSON-LD 结构化数据",
      score: schemaScore,
      maxScore: 20,
      pct: Math.round((schemaScore / 20) * 100),
      status: pillarStatus(Math.round((schemaScore / 20) * 100)),
      summary: jsonLd.validCount > 0
        ? `${jsonLd.validCount} block(s): ${jsonLd.types.slice(0, 3).join(", ") || "Untyped"}`
        : "No valid JSON-LD detected"
    },
    {
      id: "citation",
      label: "Citation & Q&A Structure",
      labelZh: "引用结构与问答可读性",
      score: citationScore,
      maxScore: 15,
      pct: Math.round((citationScore / 15) * 100),
      status: pillarStatus(Math.round((citationScore / 15) * 100)),
      summary: `${h1Matches.length} H1 · ${h2Matches.length} H2 · ${questionHeadings} Q&A headings`
    },
    {
      id: "agent",
      label: "Agent Protocol & Discovery",
      labelZh: "Agent 协议 (/llms.txt & Sitemap)",
      score: agentScore,
      maxScore: 10,
      pct: Math.round((agentScore / 10) * 100),
      status: pillarStatus(Math.round((agentScore / 10) * 100)),
      summary: `${hasLlmsTxt ? "llms.txt ✓" : "llms.txt ✗"} · ${hasSitemapXml ? "sitemap.xml ✓" : "sitemap.xml ✗"}`
    }
  ];

  const score = Math.max(0, Math.min(100, pillars.reduce((acc, p) => acc + p.score, 0)));

  // Sort issues: critical first, then warning, then pass
  const order = { critical: 0, warning: 1, pass: 2 };
  issues.sort((a, b) => order[a.severity] - order[b.severity] || b.impactPts - a.impactPts);

  return {
    domain,
    url,
    auditedAt: new Date().toISOString(),
    score,
    grade: gradeFromScore(score),
    latencyMs: Date.now() - started,
    httpStatus: homeRes.status,
    botHttpStatus: botHomeRes.status,
    wafBlockedAiBot,
    meta: {
      title,
      description,
      canonical,
      lang,
      ogTitle,
      ogImage,
      metaRobots,
      xRobotsTag
    },
    content: {
      rawHtmlBytes,
      visibleWordCount,
      textToHtmlRatio,
      h1Count: h1Matches.length,
      h1Texts: h1Matches.slice(0, 3),
      h2Count: h2Matches.length,
      h2Texts: h2Matches.slice(0, 10),
      questionHeadings,
      hasSemanticMain,
      hasStructuredTablesOrLists,
      suspectedCsrShell,
      detectedFrameworks
    },
    schema: {
      jsonLdCount: jsonLd.count,
      validJsonLdCount: jsonLd.validCount,
      types: jsonLd.types,
      hasOrganizationOrSite,
      hasProductOrApp,
      hasFaqOrHowTo
    },
    discovery: {
      hasRobotsTxt,
      robotsSitemapCount: parsedRobots ? parsedRobots.sitemaps.length : 0,
      hasContentSignal: parsedRobots ? parsedRobots.hasContentSignal : false,
      hasLlmsTxt,
      llmsTxtValidMarkdown,
      llmsTxtBytes: hasLlmsTxt ? llmsBody.length : 0,
      hasSitemapXml,
      sitemapUrlCountEstimate
    },
    bots,
    criticalBotsAllowed,
    criticalBotsTotal: criticalBots.length,
    pillars,
    issues
  };
}
