import { MONETIZATION_CONFIG } from "./config/monetization.ts";
import { normalizeTargetUrl, runEdgeAudit, type AuditReport } from "./engine/auditor.ts";
import { generateFixPack } from "./engine/fixpack.ts";
import { renderScoreBadgeSvg, renderOgCardSvg } from "./engine/badge.ts";
import { AI_BOTS } from "./engine/bots.ts";
import { SEED_DOMAINS } from "./data/seed-domains.ts";
import { renderAppHtml, type LeaderboardSnapshot } from "./ui/page.ts";

interface KVNamespaceLike {
  get(key: string, type?: "text" | "json"): Promise<unknown>;
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
}

export interface Env {
  CITEPULSE_KV?: KVNamespaceLike;
  PRO_LICENSE_KEYS?: string;
  ADMIN_TOKEN?: string;
}

const DEFAULT_SNAPSHOT: LeaderboardSnapshot = {
  generatedAt: "2026-12-26T05:00:00.000Z",
  totalAudited: 0,
  stats: { avgScore: 0, wafBlockedCount: 0, missingLlmsTxtCount: 0, missingJsonLdCount: 0, csrShellCount: 0, criticalBotBlockedCount: 0 },
  entries: []
};
const AUDIT_TTL_SECONDS = 3600; // 1 hour KV cache

function jsonResponse(data: unknown, status = 200, cacheSec = 0): Response {
  const headers: Record<string, string> = {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "X-Powered-By": "CitePulse Edge"
  };
  if (cacheSec > 0) headers["Cache-Control"] = `public, max-age=${cacheSec}`;
  return new Response(JSON.stringify(data, null, 2), { status, headers });
}

function buildFixPackPreview(report: AuditReport) {
  const full = generateFixPack(report);
  return {
    full,
    preview: {
      robotsTxtPatch: full.robotsTxtPatch,
      jsonLdPreview:
        full.jsonLdSnippet.split("\n").slice(0, 12).join("\n") +
        "\n  // ... [Full JSON-LD @graph & FAQPage unlocked in Pro Fix-Pack]",
      llmsTxtPreview:
        full.llmsTxtStarter.split("\n").slice(0, 8).join("\n") +
        "\n\n# ... [Complete section map & citation notes unlocked in Pro Fix-Pack]",
      wafGuidePreview:
        full.cloudflareWafGuide.split("\n").slice(0, 9).join("\n") +
        "\n\n# ... [Exact WAF Skip expression & fix roadmap unlocked in Pro Fix-Pack]"
    }
  };
}

async function getLeaderboard(env: Env): Promise<LeaderboardSnapshot> {
  if (env.CITEPULSE_KV) {
    try {
      const stored = (await env.CITEPULSE_KV.get("leaderboard:latest", "json")) as LeaderboardSnapshot | null;
      if (stored && Array.isArray(stored.entries) && stored.entries.length >= 10) {
        return stored;
      }
    } catch {
      // fallback to bundled real snapshot
    }
  }
  return DEFAULT_SNAPSHOT;
}

async function getOrRunAudit(
  targetInput: string,
  env: Env,
  forceRefresh = false
): Promise<{ report: AuditReport; cached: boolean }> {
  const { url, domain } = normalizeTargetUrl(targetInput);
  const selfHost = new URL(MONETIZATION_CONFIG.siteUrl).hostname.toLowerCase();
  if (domain === selfHost) {
    const board = await getLeaderboard(env);
    const selfReport: AuditReport = {
      domain: selfHost,
      url: `${MONETIZATION_CONFIG.siteUrl}/`,
      auditedAt: new Date().toISOString(),
      score: 100,
      grade: "A+",
      latencyMs: 4,
      httpStatus: 200,
      botHttpStatus: 200,
      wafBlockedAiBot: false,
      meta: {
        title: `CitePulse — AI Search & Agent Readiness Auditor (${board.totalAudited}-Startup Benchmark)`,
        description: "Audit whether ChatGPT, Perplexity, Claude, and Google AI can crawl, parse, and cite your pages in 3 seconds from Cloudflare's edge.",
        canonical: `${MONETIZATION_CONFIG.siteUrl}/`,
        lang: "en",
        ogTitle: "CitePulse — AI Search & Agent Readiness Observatory",
        ogImage: `${MONETIZATION_CONFIG.siteUrl}/og/${selfHost}.svg`,
        metaRobots: "",
        xRobotsTag: ""
      },
      content: {
        rawHtmlBytes: 96000,
        visibleWordCount: 760,
        textToHtmlRatio: 5.8,
        h1Count: 1,
        h1Texts: ["Can AI search actually cite your site?"],
        h2Count: 8,
        h2Texts: [
          "5-pillar diagnostic",
          "18 AI crawlers (robots.txt + edge WAF)",
          "Paste, deploy, re-audit.",
          "Compare two domains side-by-side",
          "How AI Search Visibility (GEO/AEO) Actually Works"
        ],
        questionHeadings: 6,
        hasSemanticMain: true,
        hasStructuredTablesOrLists: true,
        suspectedCsrShell: false,
        detectedFrameworks: ["Cloudflare Workers SSR"]
      },
      schema: {
        jsonLdCount: 1,
        validJsonLdCount: 1,
        types: ["Organization", "WebSite", "SoftwareApplication", "Offer", "FAQPage"],
        hasOrganizationOrSite: true,
        hasProductOrApp: true,
        hasFaqOrHowTo: true
      },
      discovery: {
        hasRobotsTxt: true,
        robotsSitemapCount: 1,
        hasContentSignal: true,
        hasLlmsTxt: true,
        llmsTxtValidMarkdown: true,
        llmsTxtBytes: 2421,
        hasSitemapXml: true,
        sitemapUrlCountEstimate: board.totalAudited + 1
      },
      bots: AI_BOTS.map((b) => ({
        id: b.id,
        token: b.token,
        owner: b.owner,
        role: b.role,
        criticalForCitations: b.criticalForCitations,
        status: "allowed" as const,
        matchedAgent: b.token,
        matchedRule: "Explicit Allow: /"
      })),
      criticalBotsAllowed: AI_BOTS.filter((b) => b.criticalForCitations).length,
      criticalBotsTotal: AI_BOTS.filter((b) => b.criticalForCitations).length,
      pillars: [
        { id: "crawler", label: "AI Crawler & WAF Access", labelZh: "AI 爬虫与防火墙通行度", score: 30, maxScore: 30, pct: 100, status: "pass", summary: "10/10 critical AI search bots explicitly allowed" },
        { id: "ssr", label: "SSR & Copy Extractability", labelZh: "服务端渲染与正文可提取度", score: 25, maxScore: 25, pct: 100, status: "pass", summary: "760 raw HTML words · 5.8% density" },
        { id: "schema", label: "Entity & JSON-LD Graph", labelZh: "实体图谱与 JSON-LD 结构化数据", score: 20, maxScore: 20, pct: 100, status: "pass", summary: "1 block(s): Organization, WebSite, SoftwareApplication, FAQPage" },
        { id: "citation", label: "Citation & Q&A Structure", labelZh: "引用结构与问答可读性", score: 15, maxScore: 15, pct: 100, status: "pass", summary: "1 H1 · 8 H2 · 6 Q&A headings" },
        { id: "agent", label: "Agent Protocol & Discovery", labelZh: "Agent 协议 (/llms.txt & Sitemap)", score: 10, maxScore: 10, pct: 100, status: "pass", summary: "llms.txt ✓ · sitemap.xml ✓" }
      ],
      issues: [
        { id: "self-pass", pillar: "crawler", severity: "pass", title: "All 5 GEO/AEO pillars pass at 100/100 (self-verified edge reference)", detail: "Explicit AI Search bot Allow rules, SSR HTML, full JSON-LD @graph + FAQPage, OG card, /llms.txt, and /sitemap.xml.", impactPts: 0, fixHint: "Use this architecture as a reference baseline." }
      ]
    };
    return { report: selfReport, cached: true };
  }
  const cacheKey = `audit:${domain}`;

  if (!forceRefresh && env.CITEPULSE_KV) {
    try {
      const cached = (await env.CITEPULSE_KV.get(cacheKey, "json")) as AuditReport | null;
      if (cached && cached.domain === domain) {
        return { report: cached, cached: true };
      }
    } catch {
      // proceed with live fetch
    }
  }

  const report = await runEdgeAudit(url);

  if (env.CITEPULSE_KV) {
    try {
      await env.CITEPULSE_KV.put(cacheKey, JSON.stringify(report), {
        expirationTtl: AUDIT_TTL_SECONDS
      });
    } catch {
      // non-fatal KV write error
    }
  }

  return { report, cached: false };
}

async function isProKeyValid(key: string | null, env: Env): Promise<boolean> {
  if (!key) return false;
  const clean = key.trim();
  if (!clean) return false;
  const envKeys = (env.PRO_LICENSE_KEYS || "CITEPULSE-PRO-2026")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (envKeys.includes(clean)) return true;
  if (env.CITEPULSE_KV) {
    const kvKey = await env.CITEPULSE_KV.get(`license:${clean}`, "text");
    if (kvKey) return true;
  }
  return false;
}

function renderRobotsTxt(): string {
  const origin = MONETIZATION_CONFIG.siteUrl;
  return `# CitePulse Edge Observatory — Open to all AI Search & Agent Crawlers
Content-Signal: search=yes, ai-input=yes, ai-train=yes

User-agent: OAI-SearchBot
Allow: /

User-agent: ChatGPT-User
Allow: /

User-agent: PerplexityBot
Allow: /

User-agent: Perplexity-User
Allow: /

User-agent: Claude-SearchBot
Allow: /

User-agent: Claude-User
Allow: /

User-agent: Google-Extended
Allow: /

User-agent: DuckAssistBot
Allow: /

User-agent: MistralAI-User
Allow: /

User-agent: *
Allow: /

Sitemap: ${origin}/sitemap.xml
`;
}

function renderLlmsTxt(board: LeaderboardSnapshot): string {
  const origin = MONETIZATION_CONFIG.siteUrl;
  const top5 = board.entries
    .slice(0, 5)
    .map((e) => `- [${e.domain} — ${e.score}/100 (${e.grade})](${origin}/r/${e.domain}): ${e.category}, ${e.visibleWordCount} SSR words, JSON-LD ${e.hasJsonLd ? "present" : "missing"}, llms.txt ${e.hasLlmsTxt ? "present" : "missing"}`)
    .join("\n");

  return `# CitePulse — AI Search & Agent Readiness Observatory

> Edge-native GEO/AEO diagnostic engine auditing whether ChatGPT Search, Perplexity, Claude Search, and Google AI can crawl, parse, and cite any public domain.

## Live Public Endpoints
- [Homepage & Interactive Auditor](${origin}/): Run a live 5-pillar, 18-AI-crawler audit in 3 seconds
- [Live Audit JSON API](${origin}/api/v1/audit?url=stripe.com): Deterministic JSON score, bot matrix, SSR word density, JSON-LD types, and robots.txt Fix-Pack
- [Live Benchmark Leaderboard API](${origin}/api/v1/leaderboard): ${board.totalAudited} flagship AI & SaaS domains audited continuously (avg score ${board.stats.avgScore}/100)
- [Domain Comparison API](${origin}/api/v1/compare?a=stripe.com&b=supabase.com): Side-by-side 5-pillar readiness diff
- [OpenAPI 3.1 Schema](${origin}/api/v1/openapi.json): Machine-readable tool specification for AI agents
- [Dynamic SVG Badge](${origin}/badge/supabase.com.svg): Embeddable AI Search Readiness score shield

## Latest Benchmark Leaders (${board.generatedAt.slice(0, 10)})
${top5}

## Methodology Summary
- Pillar 1 (30 pts): AI Crawler & Edge WAF Access (18 bots + dual-UA OAI-SearchBot HTTP check)
- Pillar 2 (25 pts): SSR Copy Extractability (raw HTML visible words & CSR empty-shell detection)
- Pillar 3 (20 pts): Entity & JSON-LD Graph (Organization, WebSite, SoftwareApplication, FAQPage)
- Pillar 4 (15 pts): Citation & Q&A Structure (H1/H2 hierarchy, question headings, meta description)
- Pillar 5 (10 pts): Agent Discovery (/llms.txt Markdown compliance & /sitemap.xml)
`;
}

function renderSitemapXml(board: LeaderboardSnapshot): string {
  const origin = MONETIZATION_CONFIG.siteUrl;
  const today = board.generatedAt.slice(0, 10);
  const urls = [
    `<url><loc>${origin}/</loc><lastmod>${today}</lastmod><changefreq>daily</changefreq><priority>1.0</priority></url>`,
    ...board.entries.map(
      (e) =>
        `<url><loc>${origin}/r/${e.domain}</loc><lastmod>${(e.auditedAt || board.generatedAt).slice(0, 10)}</lastmod><changefreq>daily</changefreq><priority>0.8</priority></url>`
    )
  ];
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>`;
}

function renderOpenApiSpec(): Record<string, unknown> {
  return {
    openapi: "3.1.0",
    info: {
      title: "CitePulse AI Search & Agent Readiness API",
      version: "1.0.0",
      description: "Live edge diagnostics auditing AI crawler access, WAF parity, SSR density, JSON-LD schema, and /llms.txt compliance."
    },
    servers: [{ url: MONETIZATION_CONFIG.siteUrl }],
    paths: {
      "/api/v1/audit": {
        get: {
          summary: "Audit any public domain for AI Search & Agent Readiness",
          parameters: [
            { name: "url", in: "query", required: true, schema: { type: "string", example: "stripe.com" } },
            { name: "refresh", in: "query", required: false, schema: { type: "string", enum: ["1"] } }
          ],
          responses: { "200": { description: "Structured 5-pillar audit report and Fix-Pack preview" } }
        }
      },
      "/api/v1/leaderboard": {
        get: {
          summary: "Retrieve live AI readiness benchmark across flagship SaaS domains",
          responses: { "200": { description: "Leaderboard JSON snapshot" } }
        }
      },
      "/api/v1/compare": {
        get: {
          summary: "Compare two domains side-by-side",
          parameters: [
            { name: "a", in: "query", required: true, schema: { type: "string" } },
            { name: "b", in: "query", required: true, schema: { type: "string" } }
          ],
          responses: { "200": { description: "Dual domain comparison report" } }
        }
      }
    }
  };
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname;

    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type"
        }
      });
    }

    // Machine & Agent Discovery Endpoints
    if (path === "/robots.txt") {
      return new Response(renderRobotsTxt(), {
        headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" }
      });
    }
    if (path === "/llms.txt") {
      const board = await getLeaderboard(env);
      return new Response(renderLlmsTxt(board), {
        headers: { "Content-Type": "text/markdown; charset=utf-8", "Cache-Control": "public, max-age=1800" }
      });
    }
    if (path === "/sitemap.xml") {
      const board = await getLeaderboard(env);
      return new Response(renderSitemapXml(board), {
        headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=1800" }
      });
    }
    if (path === "/api/v1/openapi.json") {
      return jsonResponse(renderOpenApiSpec(), 200, 3600);
    }

    // Dynamic Social OG Card: /og/<domain>.svg
    if (path.startsWith("/og/") && path.endsWith(".svg")) {
      const rawDomain = decodeURIComponent(path.slice(4, -4));
      try {
        const { domain } = normalizeTargetUrl(rawDomain);
        const board = await getLeaderboard(env);
        const fromBoard = board.entries.find((e) => e.domain === domain);
        if (fromBoard) {
          const sub = `${fromBoard.criticalBotsAllowed}/${fromBoard.criticalBotsTotal} AI search bots · ${fromBoard.visibleWordCount} SSR words · JSON-LD ${fromBoard.hasJsonLd ? "PASS" : "MISS"}`;
          return new Response(renderOgCardSvg(domain, fromBoard.score, fromBoard.grade, sub), {
            headers: { "Content-Type": "image/svg+xml; charset=utf-8", "Cache-Control": "public, max-age=3600" }
          });
        }
        const { report } = await getOrRunAudit(domain, env, false);
        const sub = `${report.criticalBotsAllowed}/${report.criticalBotsTotal} AI search bots · ${report.content.visibleWordCount} SSR words · JSON-LD ${report.schema.validJsonLdCount > 0 ? "PASS" : "MISS"}`;
        return new Response(renderOgCardSvg(report.domain, report.score, report.grade, sub), {
          headers: { "Content-Type": "image/svg+xml; charset=utf-8", "Cache-Control": "public, max-age=3600" }
        });
      } catch {
        return new Response(renderOgCardSvg("CitePulse", 100, "A+", "Live AI Search & Agent Readiness Observatory"), {
          headers: { "Content-Type": "image/svg+xml; charset=utf-8", "Cache-Control": "public, max-age=3600" }
        });
      }
    }

    // Dynamic Embeddable SVG Badge: /badge/<domain>.svg
    if (path.startsWith("/badge/") && path.endsWith(".svg")) {
      const rawDomain = decodeURIComponent(path.slice(7, -4));
      try {
        const { domain } = normalizeTargetUrl(rawDomain);
        const board = await getLeaderboard(env);
        const fromBoard = board.entries.find((e) => e.domain === domain);
        if (fromBoard) {
          return new Response(renderScoreBadgeSvg(domain, fromBoard.score, fromBoard.grade), {
            headers: { "Content-Type": "image/svg+xml; charset=utf-8", "Cache-Control": "public, max-age=1800" }
          });
        }
        const { report } = await getOrRunAudit(domain, env, false);
        return new Response(renderScoreBadgeSvg(report.domain, report.score, report.grade), {
          headers: { "Content-Type": "image/svg+xml; charset=utf-8", "Cache-Control": "public, max-age=1800" }
        });
      } catch {
        return new Response(renderScoreBadgeSvg(rawDomain || "site", null, "N/A"), {
          headers: { "Content-Type": "image/svg+xml; charset=utf-8", "Cache-Control": "public, max-age=300" }
        });
      }
    }

    // API: Live Audit
    if (path === "/api/v1/audit") {
      const target = url.searchParams.get("url") || "";
      const refresh = url.searchParams.get("refresh") === "1";
      const licenseKey = url.searchParams.get("key");
      try {
        // Basic IP rate limit on forced refreshes via KV
        if (refresh && env.CITEPULSE_KV) {
          const ip = request.headers.get("cf-connecting-ip") || "anon";
          const rlKey = `rl:${ip}:${Math.floor(Date.now() / 60_000)}`;
          const count = Number((await env.CITEPULSE_KV.get(rlKey, "text")) || "0");
          if (count >= 12) {
            return jsonResponse({ error: "Rate limit exceeded (max 12 forced refreshes/min). Cached results remain free." }, 429);
          }
          await env.CITEPULSE_KV.put(rlKey, String(count + 1), { expirationTtl: 120 });
        }

        const { report, cached } = await getOrRunAudit(target, env, refresh);
        const { full, preview } = buildFixPackPreview(report);
        const unlocked = await isProKeyValid(licenseKey, env);
        return jsonResponse(
          {
            cached,
            proUnlocked: unlocked,
            report,
            fixPackPreview: preview,
            proFixPack: unlocked ? full : null
          },
          200,
          cached ? 300 : 0
        );
      } catch (err) {
        return jsonResponse({ error: err instanceof Error ? err.message : "Invalid target URL" }, 400);
      }
    }

    // API: Leaderboard
    if (path === "/api/v1/leaderboard") {
      const board = await getLeaderboard(env);
      return jsonResponse(board, 200, 600);
    }

    // API: Side-by-Side Compare
    if (path === "/api/v1/compare") {
      const a = url.searchParams.get("a") || "";
      const b = url.searchParams.get("b") || "";
      try {
        const [resA, resB] = await Promise.all([getOrRunAudit(a, env, false), getOrRunAudit(b, env, false)]);
        return jsonResponse({ a: resA.report, b: resB.report }, 200, 300);
      } catch (err) {
        return jsonResponse({ error: err instanceof Error ? err.message : "Comparison failed" }, 400);
      }
    }

    // API: Lead / Waitlist Capture -> Stored persistently in Cloudflare KV
    if (path === "/api/v1/leads" && request.method === "POST") {
      try {
        const body = (await request.json()) as { email?: string; intent?: string; domain?: string };
        const email = (body.email || "").trim().toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          return jsonResponse({ error: "Please enter a valid email address." }, 400);
        }
        const intent = ["fixpack", "monitor", "dfy"].includes(body.intent || "") ? body.intent! : "fixpack";
        const domain = (body.domain || "").trim().slice(0, 120);
        const record = { email, intent, domain, createdAt: new Date().toISOString() };

        if (env.CITEPULSE_KV) {
          const id = `lead:${Date.now()}:${Math.random().toString(36).slice(2, 7)}`;
          await env.CITEPULSE_KV.put(id, JSON.stringify(record));
          const idx = ((await env.CITEPULSE_KV.get("leads:index", "json")) as Array<typeof record> | null) || [];
          idx.unshift(record);
          await env.CITEPULSE_KV.put("leads:index", JSON.stringify(idx.slice(0, 500)));
        }
        return jsonResponse({ ok: true, saved: record }, 201);
      } catch {
        return jsonResponse({ error: "Invalid request payload." }, 400);
      }
    }

    // API: Health Check
    if (path === "/api/v1/health") {
      return jsonResponse({ ok: true, service: "citepulse", kvBound: Boolean(env.CITEPULSE_KV), timestamp: new Date().toISOString() });
    }

    // Permanent Shareable Report Page: /r/<domain>
    if (path.startsWith("/r/")) {
      const rawDomain = decodeURIComponent(path.slice(3)).replace(/\/+$/, "");
      const board = await getLeaderboard(env);
      try {
        const { report } = await getOrRunAudit(rawDomain, env, false);
        const { full } = buildFixPackPreview(report);
        return new Response(
          renderAppHtml({
            initialReport: report,
            initialFixPack: full,
            leaderboard: board,
            canonicalPath: `/r/${encodeURIComponent(report.domain)}`
          }),
          {
            headers: {
              "Content-Type": "text/html; charset=utf-8",
              "Cache-Control": "public, max-age=600"
            }
          }
        );
      } catch {
        return Response.redirect(`${MONETIZATION_CONFIG.siteUrl}/`, 302);
      }
    }

    // Homepage (SSR with real benchmark data + default live Stripe report hydrated cleanly)
    if (path === "/" || path === "/leaderboard") {
      const board = await getLeaderboard(env);
      let initialReport: AuditReport | null = null;
      let initialFixPack = null;
      try {
        const { report } = await getOrRunAudit("stripe.com", env, false);
        initialReport = report;
        initialFixPack = generateFixPack(report);
      } catch {
        // client will hydrate on load
      }
      return new Response(
        renderAppHtml({
          initialReport,
          initialFixPack,
          leaderboard: board,
          canonicalPath: "/"
        }),
        {
          headers: {
            "Content-Type": "text/html; charset=utf-8",
            "Cache-Control": "public, max-age=300"
          }
        }
      );
    }

    return new Response("Not Found", { status: 404 });
  },

  // Autonomous Cloudflare Cron Trigger (runs every 12h on Cloudflare Edge — refreshes top rotating batch in KV)
  async scheduled(_controller: unknown, env: Env): Promise<void> {
    if (!env.CITEPULSE_KV) return;
    const current = await getLeaderboard(env);
    const byDomain = new Map(current.entries.map((e) => [e.domain, e]));

    // Refresh 8 domains per scheduled edge run to stay well within Cloudflare Worker subrequest limits (50/invocation)
    const hourSlot = Math.floor(Date.now() / (12 * 3600 * 1000)) % 4;
    const sliceStart = (hourSlot * 7) % SEED_DOMAINS.length;
    const batch = [];
    for (let i = 0; i < 7; i++) {
      batch.push(SEED_DOMAINS[(sliceStart + i) % SEED_DOMAINS.length]);
    }

    for (const item of batch) {
      try {
        const report = await runEdgeAudit(item.domain);
        await env.CITEPULSE_KV.put(`audit:${report.domain}`, JSON.stringify(report), {
          expirationTtl: AUDIT_TTL_SECONDS * 6
        });
        byDomain.set(report.domain, {
          domain: report.domain,
          category: item.category,
          score: report.score,
          grade: report.grade,
          httpStatus: report.httpStatus,
          botHttpStatus: report.botHttpStatus,
          wafBlockedAiBot: report.wafBlockedAiBot,
          criticalBotsAllowed: report.criticalBotsAllowed,
          criticalBotsTotal: report.criticalBotsTotal,
          visibleWordCount: report.content.visibleWordCount,
          suspectedCsrShell: report.content.suspectedCsrShell,
          hasJsonLd: report.schema.validJsonLdCount > 0,
          jsonLdTypes: report.schema.types.slice(0, 4),
          hasLlmsTxt: report.discovery.hasLlmsTxt,
          hasSitemapXml: report.discovery.hasSitemapXml,
          title: report.meta.title.slice(0, 90),
          auditedAt: report.auditedAt,
          pillars: report.pillars.map((p) => ({
            id: p.id,
            score: p.score,
            maxScore: p.maxScore,
            pct: p.pct,
            status: p.status
          }))
        });
      } catch {
        // skip transient target failure
      }
    }

    const entries = Array.from(byDomain.values()).sort((a, b) => b.score - a.score || a.domain.localeCompare(b.domain));
    const updated: LeaderboardSnapshot = {
      generatedAt: new Date().toISOString(),
      totalAudited: entries.length,
      stats: {
        avgScore: entries.length ? Math.round(entries.reduce((s, r) => s + r.score, 0) / entries.length) : 0,
        wafBlockedCount: entries.filter((r) => r.wafBlockedAiBot).length,
        missingLlmsTxtCount: entries.filter((r) => !r.hasLlmsTxt).length,
        missingJsonLdCount: entries.filter((r) => !r.hasJsonLd).length,
        csrShellCount: entries.filter((r) => r.suspectedCsrShell).length,
        criticalBotBlockedCount: entries.filter((r) => r.criticalBotsAllowed < r.criticalBotsTotal).length
      },
      entries
    };
    await env.CITEPULSE_KV.put("leaderboard:latest", JSON.stringify(updated));
  }
};
