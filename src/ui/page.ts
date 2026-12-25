import { MONETIZATION_CONFIG } from "../config/monetization.ts";
import type { AuditReport } from "../engine/auditor.ts";
import type { FixPackBundle } from "../engine/fixpack.ts";

export interface LeaderboardEntry {
  domain: string;
  category: string;
  score: number;
  grade: string;
  httpStatus: number;
  botHttpStatus: number;
  wafBlockedAiBot: boolean;
  criticalBotsAllowed: number;
  criticalBotsTotal: number;
  visibleWordCount: number;
  suspectedCsrShell: boolean;
  hasJsonLd: boolean;
  jsonLdTypes: string[];
  hasLlmsTxt: boolean;
  hasSitemapXml: boolean;
  title: string;
  auditedAt: string;
  pillars: Array<{ id: string; score: number; maxScore: number; pct: number; status: string }>;
}

export interface LeaderboardSnapshot {
  generatedAt: string;
  totalAudited: number;
  stats: {
    avgScore: number;
    wafBlockedCount: number;
    missingLlmsTxtCount: number;
    missingJsonLdCount: number;
    csrShellCount: number;
    criticalBotBlockedCount: number;
  };
  entries: LeaderboardEntry[];
}

function esc(s: string): string {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function safeJsonScript(obj: unknown): string {
  return JSON.stringify(obj).replace(/</g, "\\u003c").replace(/>/g, "\\u003e");
}

// Locked Swiss Technical Observatory tokens from docs/design/tokens.css
const TOKENS_CSS = `
:root {
  --paper: #FAF9F6;
  --panel: #FFFFFF;
  --rail: #E4E2DB;
  --rail-strong: #111315;
  --ink: #111315;
  --ink-2: #525866;
  --ink-3: #646A75;
  --ink-faint: #7C828D;
  --ink-hover: #262A30;
  --pass: #0D7A5F;  --pass-tint: #EDF7F4;
  --warn: #B45309;  --warn-tint: #FEF7EC;
  --fail: #C93B2B;  --fail-tint: #FDF2F0;
  --term-bg: #111315;
  --term-rail: #2A2E34;
  --term-ink: #E6E4DE;
  --term-dim: #9BA1AC;
  --term-key: #7FD1B9;
  --term-str: #E8C38A;
  --font-display: "Instrument Serif", Newsreader, Georgia, serif;
  --font-sans: Inter, -apple-system, BlinkMacSystemFont, "PingFang SC", "Segoe UI", sans-serif;
  --font-mono: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace;
  --fs-display: clamp(40px, 6.2vw, 70px);
  --fs-h2: 32px;
  --fs-kpi: 40px;
  --fs-h3: 16px;
  --fs-body: 15px;
  --fs-small: 13px;
  --fs-data: 12.5px;
  --fs-micro: 11px;
  --s-1: 4px; --s-2: 8px; --s-3: 12px; --s-4: 16px;
  --s-5: 24px; --s-6: 32px; --s-7: 48px; --s-8: 64px;
  --max: 1160px;
  --gutter: 32px;
  --line: 1px solid var(--rail);
  --radius: 2px;
  --dot: 6px;
}
@media (max-width: 720px) {
  :root { --gutter: 16px; --fs-h2: 26px; --fs-kpi: 32px; }
}
*, *::before, *::after { box-sizing: border-box; }
html { scroll-behavior: smooth; -webkit-text-size-adjust: 100%; }
body {
  margin: 0; background: var(--paper); color: var(--ink);
  font: 400 var(--fs-body)/1.55 var(--font-sans);
  -webkit-font-smoothing: antialiased;
}
h1, h2, h3, p { margin: 0; }
a { color: inherit; text-underline-offset: 3px; }
:focus-visible { outline: 2px solid var(--ink); outline-offset: 2px; }
.frame { max-width: var(--max); margin: 0 auto; border-inline: var(--line); }
.band { border-bottom: var(--line); }
.pad { padding: var(--s-7) var(--gutter); }
.section-head {
  display: flex; justify-content: space-between; align-items: flex-end;
  flex-wrap: wrap; gap: var(--s-4);
  padding: var(--s-7) var(--gutter) var(--s-5); border-bottom: var(--line);
}
@media (max-width: 1192px) { .frame { margin-inline: 12px; } }
@media (max-width: 720px) { .frame { margin-inline: 0; border-inline: 0; } }
.display { font-family: var(--font-display); font-weight: 400; font-size: var(--fs-display); line-height: 1.03; letter-spacing: -0.015em; }
.h2 { font-size: var(--fs-h2); font-weight: 600; letter-spacing: -0.03em; line-height: 1.15; }
.h3 { font-size: var(--fs-h3); font-weight: 600; letter-spacing: -0.01em; }
.lede { color: var(--ink-2); max-width: 64ch; }
.micro { font: 500 var(--fs-micro)/1.4 var(--font-mono); letter-spacing: 0.08em; text-transform: uppercase; color: var(--ink-3); }
.mono { font-family: var(--font-mono); font-size: var(--fs-data); font-variant-numeric: tabular-nums; }
.dim { color: var(--ink-3); }
.status { display: inline-flex; align-items: center; gap: 6px; font: 500 var(--fs-micro)/1 var(--font-mono); letter-spacing: 0.06em; white-space: nowrap; }
.status::before { content: ""; width: var(--dot); height: var(--dot); border-radius: 50%; background: currentColor; flex: none; }
.status.pass { color: var(--pass); }
.status.warn { color: var(--warn); }
.status.fail { color: var(--fail); }
.btn {
  display: inline-flex; align-items: center; justify-content: center; gap: var(--s-2);
  min-height: 44px; padding: 0 var(--s-5); cursor: pointer; text-decoration: none;
  font: 500 var(--fs-small)/1 var(--font-sans); white-space: nowrap;
  border: 1px solid var(--ink); border-radius: var(--radius);
  background: var(--ink); color: var(--panel); transition: background 120ms ease;
}
.btn:hover { background: var(--ink-hover); }
.btn:disabled { opacity: 0.55; cursor: wait; }
.btn.ghost { background: transparent; color: var(--ink); border-color: var(--rail); }
.btn.ghost:hover { border-color: var(--ink); background: var(--panel); }
.btn.sm { min-height: 32px; padding: 0 var(--s-3); font-size: var(--fs-micro); font-family: var(--font-mono); }
.field {
  min-width: 0; min-height: 44px; padding: 0 var(--s-3); color: var(--ink);
  background: var(--panel); border: var(--line); border-radius: var(--radius);
  font: 400 15px var(--font-mono);
}
.field::placeholder { color: var(--ink-faint); }
.command { display: flex; max-width: 740px; background: var(--panel); border: 1px solid var(--rail-strong); border-radius: var(--radius); }
.command .prefix { display: flex; align-items: center; padding-left: var(--s-4); color: var(--ink-3); }
.command .field { flex: 1; border: 0; padding-left: 4px; outline: none; }
.command .btn { margin: 4px; }
.table { width: 100%; border-collapse: collapse; table-layout: fixed; }
.table th { text-align: left; padding: var(--s-3) var(--s-2); border-bottom: 1px solid var(--rail-strong); }
.table td { padding: var(--s-3) var(--s-2); border-bottom: var(--line); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.table th:first-child, .table td:first-child { padding-left: var(--gutter); }
.table th:last-child, .table td:last-child { padding-right: var(--gutter); }
.table .num { text-align: right; font-variant-numeric: tabular-nums; }
.table tbody tr { cursor: pointer; }
.table tbody tr:hover { background: var(--panel); }
.table tbody tr:last-child td { border-bottom: 0; }
.terminal { background: var(--term-bg); color: var(--term-ink); display: flex; flex-direction: column; }
.terminal .tabs { display: flex; overflow-x: auto; border-bottom: 1px solid var(--term-rail); }
.terminal .tab {
  min-height: 44px; padding: 0 var(--s-5); cursor: pointer; white-space: nowrap;
  background: none; border: 0; border-right: 1px solid var(--term-rail);
  box-shadow: inset 0 -2px transparent; color: var(--term-dim); font: 500 var(--fs-data) var(--font-mono);
}
.terminal .tab[aria-selected="true"] { color: var(--term-ink); box-shadow: inset 0 -2px var(--term-ink); }
.terminal .bar { display: flex; justify-content: space-between; align-items: center; gap: var(--s-3); padding: var(--s-2) var(--s-4) var(--s-2) var(--s-5); border-bottom: 1px solid var(--term-rail); color: var(--term-dim); }
.terminal .copy { min-height: 30px; padding: 0 var(--s-3); cursor: pointer; background: none; color: var(--term-ink); border: 1px solid var(--term-rail); border-radius: var(--radius); font: 500 var(--fs-micro) var(--font-mono); white-space: nowrap; }
.terminal .copy:hover { border-color: var(--term-ink); }
.terminal pre { margin: 0; padding: var(--s-5) var(--s-5) var(--s-6); overflow: auto; max-height: 430px; font: 400 var(--fs-data)/1.75 var(--font-mono); tab-size: 2; flex: 1; white-space: pre-wrap; overflow-wrap: anywhere; }
html[lang="zh"] .hero .display em { font-style: normal; border-bottom: 2px solid var(--pass); padding-bottom: 2px; }
.terminal .c { color: var(--term-dim); }
.terminal .k { color: var(--term-key); }
.terminal .s { color: var(--term-str); }
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.nav { display: flex; justify-content: space-between; align-items: center; gap: var(--s-4); min-height: 56px; padding: 0 var(--gutter); }
.brand { font-weight: 600; letter-spacing: -0.02em; text-decoration: none; display: inline-flex; align-items: center; gap: 8px; }
.brand-mark { width: 8px; height: 8px; background: var(--pass); border-radius: 50%; display: inline-block; }
.nav-right { display: flex; align-items: center; gap: var(--s-5); }
.nav nav { display: flex; gap: var(--s-5); font-size: var(--fs-small); color: var(--ink-2); }
.nav nav a { text-decoration: none; }
.nav nav a:hover { color: var(--ink); }
.lang-toggle { font: 500 var(--fs-micro)/1 var(--font-mono); background: none; border: var(--line); padding: 6px 10px; border-radius: var(--radius); cursor: pointer; color: var(--ink-2); }
.lang-toggle:hover { border-color: var(--ink); color: var(--ink); }
.hero { padding-block: var(--s-8) var(--s-7); }
.hero .display { max-width: 17ch; margin: var(--s-4) 0; }
.hero .command { margin-top: var(--s-6); }
.samples { display: flex; flex-wrap: wrap; align-items: center; gap: var(--s-3); margin-top: var(--s-3); }
.sample-link { background: none; border: 0; padding: 0; font: 500 var(--fs-micro)/1.4 var(--font-mono); color: var(--ink-2); text-decoration: underline; text-underline-offset: 3px; cursor: pointer; }
.sample-link:hover { color: var(--ink); }
.hint { margin-top: var(--s-3); }
.kpis { display: grid; grid-template-columns: repeat(4, 1fr); }
.kpi { padding: var(--s-5) var(--gutter); border-left: var(--line); }
.kpi:first-child { border-left: 0; }
.kpi b { display: block; margin: var(--s-2) 0; font: 500 var(--fs-kpi)/1.1 var(--font-mono); letter-spacing: -0.04em; font-variant-numeric: tabular-nums; }
.kpi b small { font-size: 14px; letter-spacing: 0; color: var(--ink-3); font-weight: 400; }
.split { display: grid; grid-template-columns: 5fr 7fr; }
.split > * { min-width: 0; }
.split > * + * { border-left: var(--line); }
.col-head { display: flex; justify-content: space-between; align-items: center; gap: var(--s-3); padding: var(--s-4) var(--gutter); border-bottom: var(--line); }
.pillar { padding: var(--s-4) var(--gutter); border-bottom: var(--line); }
.pillar:last-child { border-bottom: 0; }
.pillar .row { display: flex; justify-content: space-between; align-items: baseline; gap: var(--s-3); }
.meter { height: 2px; background: var(--rail); margin: var(--s-2) 0; }
.meter i { display: block; height: 100%; background: currentColor; }
.pillar p { font-size: var(--fs-small); color: var(--ink-2); margin-top: var(--s-2); }
.pillar .meter.pass { color: var(--pass); } .pillar .meter.warn { color: var(--warn); } .pillar .meter.fail { color: var(--fail); }
.bots { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(2, 1fr); }
.bots li { display: flex; justify-content: space-between; align-items: center; gap: var(--s-2); min-width: 0; padding: 9px var(--s-4); border-bottom: var(--line); }
.bots li:nth-child(even) { border-left: var(--line); }
.bots li.blocked { background: var(--fail-tint); }
.bots .name { min-width: 0; }
.bots .name span { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.bots .how { font-size: var(--fs-micro); color: var(--ink-3); }
.note { padding: var(--s-4) var(--gutter); font-size: var(--fs-small); color: var(--ink-2); border-top: var(--line); }
.badge-strip { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--s-4); padding: var(--s-4) var(--gutter); background: var(--panel); }
.badge-preview { display: flex; align-items: center; gap: var(--s-4); flex-wrap: wrap; }
.fix { display: grid; grid-template-columns: 4fr 8fr; }
.fix > * { min-width: 0; }
.checklist { list-style: none; margin: var(--s-5) 0 0; padding: 0; }
.checklist li { display: flex; justify-content: space-between; align-items: flex-start; gap: var(--s-3); padding: var(--s-3) 0; border-top: var(--line); font-size: var(--fs-small); }
.locked { padding: var(--s-4) var(--s-5) var(--s-5); border-top: 1px dashed var(--term-rail); color: var(--term-dim); display: flex; justify-content: space-between; align-items: center; gap: var(--s-3); flex-wrap: wrap; }
.locked[hidden] { display: none; }
.locked .btn { background: var(--panel); color: var(--ink); border-color: var(--panel); min-height: 36px; padding: 0 var(--s-4); }
.unlock-row { display: flex; gap: 6px; align-items: center; flex-wrap: wrap; }
.unlock-input { min-height: 36px; padding: 0 10px; background: #1B1E23; color: var(--term-ink); border: 1px solid var(--term-rail); border-radius: var(--radius); font: 400 12px var(--font-mono); width: 190px; }
.compare-bar { display: flex; flex-wrap: wrap; gap: var(--s-3); align-items: center; padding: var(--s-5) var(--gutter); border-bottom: var(--line); }
.compare-bar .field { flex: 1 1 200px; }
.compare-grid { display: grid; grid-template-columns: repeat(2, 1fr); }
.compare-col { padding: var(--s-5) var(--gutter); }
.compare-col + .compare-col { border-left: var(--line); }
.affiliates { display: grid; grid-template-columns: repeat(2, 1fr); }
.aff-item { display: flex; flex-direction: column; gap: var(--s-2); padding: var(--s-5) var(--gutter); text-decoration: none; }
.aff-item + .aff-item { border-left: var(--line); }
.aff-item:hover { background: var(--panel); }
.tools { display: flex; gap: var(--s-2); flex-wrap: wrap; }
.table .r { width: 64px; } .table .cat { width: 120px; } .table .sc { width: 82px; } .table .gr { width: 72px; } .table .bt { width: 92px; } .table .st { width: 108px; }
.table .js { width: 108px; }
.plans { display: grid; grid-template-columns: repeat(3, 1fr); border-bottom: var(--line); }
.plan { display: flex; flex-direction: column; align-items: flex-start; gap: var(--s-3); padding: var(--s-6) var(--gutter); }
.plan + .plan { border-left: var(--line); }
.plan.primary { background: var(--panel); }
.price { font: 500 var(--fs-h2)/1 var(--font-mono); letter-spacing: -0.04em; }
.price small { font-size: var(--fs-data); letter-spacing: 0; color: var(--ink-3); }
.plan p { font-size: var(--fs-small); color: var(--ink-2); flex: 1; }
.lead { display: flex; flex-wrap: wrap; align-items: center; gap: var(--s-3); padding: var(--s-5) var(--gutter); }
.lead .field { flex: 1 1 240px; }
.faq-grid { display: grid; grid-template-columns: repeat(2, 1fr); }
.faq-item { padding: var(--s-5) var(--gutter); border-bottom: var(--line); }
.faq-item:nth-child(even) { border-left: var(--line); }
.faq-item h3 { font-size: var(--fs-h3); font-weight: 600; margin-bottom: var(--s-2); }
.faq-item p { font-size: var(--fs-small); color: var(--ink-2); }
footer { display: flex; justify-content: space-between; flex-wrap: wrap; gap: var(--s-3); padding: var(--s-5) var(--gutter) var(--s-7); }
@media (max-width: 900px) {
  .split, .fix, .plans, .compare-grid, .affiliates, .faq-grid { grid-template-columns: minmax(0, 1fr); }
  .split > * + *, .plan + .plan, .compare-col + .compare-col, .aff-item + .aff-item, .faq-item:nth-child(even) { border-left: 0; border-top: var(--line); }
  .kpis { grid-template-columns: repeat(2, 1fr); }
  .kpi:nth-child(odd) { border-left: 0; }
  .kpi:nth-child(n+3) { border-top: var(--line); }
  .table .cat, .table .js { display: none; }
}
@media (max-width: 640px) {
  .nav nav a:not(:last-child) { display: none; }
  .bots { grid-template-columns: minmax(0, 1fr); }
  .bots li:nth-child(even) { border-left: 0; }
  .command { flex-wrap: wrap; }
  .command .field { width: 0; }
  .command .btn { flex-basis: 100%; }
  .table .bt, .table .st { display: none; }
  .table .r { width: 48px; } .table .sc { width: 64px; } .table .gr { width: 64px; }
  .terminal .tabs { display: grid; grid-template-columns: repeat(2, 1fr); overflow-x: visible; }
  .terminal .tab { padding: 0 var(--s-3); font-size: 11.5px; border-bottom: 1px solid var(--term-rail); text-align: left; }
  .terminal .tab:nth-child(even) { border-right: 0; }
}
`;

export function renderAppHtml(opts: {
  initialReport: AuditReport | null;
  initialFixPack: FixPackBundle | null;
  leaderboard: LeaderboardSnapshot;
  canonicalPath: string;
}): string {
  const { initialReport, initialFixPack, leaderboard, canonicalPath } = opts;
  const siteUrl = MONETIZATION_CONFIG.siteUrl;
  const pageTitle = initialReport
    ? `${initialReport.domain} scored ${initialReport.score}/100 (${initialReport.grade}) — CitePulse AI Search Audit`
    : `CitePulse — AI Search & Agent Readiness Auditor (${leaderboard.totalAudited}-Startup Benchmark)`;
  const pageDesc = initialReport
    ? `Live AI Search & Agent Readiness audit for ${initialReport.domain}: ${initialReport.score}/100 (${initialReport.grade}), ${initialReport.criticalBotsAllowed}/${initialReport.criticalBotsTotal} critical AI search bots allowed, ${initialReport.content.visibleWordCount} SSR HTML words.`
    : `Audit whether ChatGPT (OAI-SearchBot), Perplexity, Claude, and Google AI can crawl, parse, and cite your site in 3 seconds from Cloudflare's edge. Live benchmark of ${leaderboard.totalAudited} top AI & SaaS domains.`;
  const canonicalUrl = `${siteUrl}${canonicalPath}`;

  // Truncate Pro files cleanly for initial client hydration (real truncation, not CSS blur)
  const previewFixPack = initialFixPack
    ? {
        robotsTxtPatch: initialFixPack.robotsTxtPatch,
        jsonLdPreview: initialFixPack.jsonLdSnippet.split("\n").slice(0, 12).join("\n") + "\n  // ... [Full JSON-LD @graph & FAQPage in Pro Fix-Pack]",
        llmsTxtPreview: initialFixPack.llmsTxtStarter.split("\n").slice(0, 8).join("\n") + "\n\n# ... [Complete section map & citation notes in Pro Fix-Pack]",
        wafGuidePreview: initialFixPack.cloudflareWafGuide.split("\n").slice(0, 9).join("\n") + "\n\n# ... [Exact WAF Skip expression & prioritized fix roadmap in Pro Fix-Pack]"
      }
    : null;

  // Dogfood our own structured JSON-LD @graph so CitePulse itself scores A+ on GEO/AEO!
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${siteUrl}/#organization`,
        "name": "CitePulse",
        "url": siteUrl,
        "description": "Edge-native AI Search Visibility (GEO/AEO) and Agent Readiness Observatory running on Cloudflare Workers.",
        "sameAs": [MONETIZATION_CONFIG.repoUrl]
      },
      {
        "@type": "WebSite",
        "@id": `${siteUrl}/#website`,
        "url": siteUrl,
        "name": "CitePulse",
        "publisher": { "@id": `${siteUrl}/#organization` }
      },
      {
        "@type": "SoftwareApplication",
        "name": "CitePulse AI Search & Agent Readiness Auditor",
        "url": siteUrl,
        "applicationCategory": "DeveloperApplication",
        "operatingSystem": "Web",
        "offers": [
          { "@type": "Offer", "name": "Free Live Edge Audit", "price": "0", "priceCurrency": "USD" },
          { "@type": "Offer", "name": "Pro Fix-Pack Bundle", "price": "19", "priceCurrency": "USD" }
        ],
        "description": pageDesc
      },
      {
        "@type": "FAQPage",
        "mainEntity": [
          {
            "@type": "Question",
            "name": "What does CitePulse test when auditing AI search readiness?",
            "acceptedAnswer": {
              "@type": "Answer",
              "text": "CitePulse runs live parallel checks from Cloudflare's edge across 5 weighted pillars: 18 AI crawlers in robots.txt plus real OAI-SearchBot WAF block testing, raw HTML SSR word density vs CSR empty shells, Schema.org JSON-LD entity graphs, Q&A heading extractability, and valid /llms.txt plus /sitemap.xml discovery."
            }
          },
          {
            "@type": "Question",
            "name": "Why do top SaaS sites fail AI search visibility even when Google indexes them?",
            "acceptedAnswer": {
              "@type": "Answer",
              "text": "In our live 25-startup benchmark, 36% of flagship SaaS homepages ship zero JSON-LD structured data, 24% lack /llms.txt, and aggressive edge WAFs return HTTP 403 to AI search fetchers like OAI-SearchBot while returning HTTP 200 to human browsers."
            }
          },
          {
            "@type": "Question",
            "name": "Is /llms.txt enough to rank in ChatGPT Search and Perplexity?",
            "acceptedAnswer": {
              "@type": "Answer",
              "text": "No. While /llms.txt helps developer agents discover documentation, live AI search citations break primarily on blocked search bots (OAI-SearchBot, ChatGPT-User, PerplexityBot), JavaScript-only CSR shells, and missing Organization or FAQPage JSON-LD."
            }
          },
          {
            "@type": "Question",
            "name": "Does CitePulse expose a public API or embeddable readiness badge?",
            "acceptedAnswer": {
              "@type": "Answer",
              "text": "Yes. Any domain can query GET /api/v1/audit?url=example.com for structured JSON diagnostics, fetch GET /api/v1/leaderboard for live benchmark data, and embed /badge/example.com.svg directly in GitHub READMEs or site footers."
            }
          }
        ]
      }
    ]
  };

  const ssrBoardRows = leaderboard.entries
    .map((e, idx) => {
      const cls = e.score >= 78 ? "pass" : e.score >= 60 ? "warn" : "fail";
      return `<tr data-domain="${esc(e.domain)}">
        <td class="r dim">${String(idx + 1).padStart(2, "0")}</td>
        <td><strong>${esc(e.domain)}</strong></td>
        <td class="cat dim">${esc(e.category)}</td>
        <td class="num sc">${e.score}</td>
        <td class="gr"><span class="status ${cls}">${esc(e.grade)}</span></td>
        <td class="bt num">${e.criticalBotsAllowed}/${e.criticalBotsTotal}</td>
        <td class="js"><span class="status ${e.hasJsonLd ? "pass" : "fail"}">${e.hasJsonLd ? "PASS" : "MISS"}</span></td>
        <td class="st"><span class="status ${e.hasLlmsTxt ? "pass" : "fail"}">${e.hasLlmsTxt ? "PASS" : "MISS"}</span></td>
      </tr>`;
    })
    .join("");

  const activeDomain = initialReport ? initialReport.domain : leaderboard.entries[0]?.domain || "stripe.com";

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(pageTitle)}</title>
<meta name="description" content="${esc(pageDesc)}">
<link rel="canonical" href="${esc(canonicalUrl)}">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(pageTitle)}">
<meta property="og:description" content="${esc(pageDesc)}">
<meta property="og:url" content="${esc(canonicalUrl)}">
<meta property="og:image" content="${esc(siteUrl)}/og/${esc(activeDomain)}.svg">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="${esc(siteUrl)}/og/${esc(activeDomain)}.svg">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet">
<script type="application/ld+json">${safeJsonScript(jsonLd)}</script>
<style>${TOKENS_CSS}</style>
</head>
<body>
<div class="frame">
  <header class="band nav">
    <a class="brand" href="/"><span class="brand-mark" aria-hidden="true"></span>CitePulse</a>
    <div class="nav-right">
      <nav aria-label="Primary">
        <a href="#report" data-i18n="nav_report">Report</a>
        <a href="#fixpack" data-i18n="nav_fixpack">Fix-Pack</a>
        <a href="#compare" data-i18n="nav_compare">Compare</a>
        <a href="#leaderboard" data-i18n="nav_board">Leaderboard</a>
        <a href="#pricing" data-i18n="nav_pricing">Pricing</a>
      </nav>
      <button class="lang-toggle" id="langToggle" type="button" aria-label="Switch language">中文</button>
    </div>
  </header>

  <main id="top">
    <section class="band pad hero">
      <p class="micro" data-i18n="hero_eyebrow">LIVE EDGE OBSERVATORY · 18 AI CRAWLERS · 5 WEIGHTED PILLARS · ZERO SIGNUP</p>
      <h1 class="display" data-i18n="hero_h1">Can AI search actually <em>cite</em> your site?</h1>
      <p class="lede" data-i18n="hero_lede">Audit whether ChatGPT, Perplexity, Claude, and Google AI can crawl, parse, and cite your pages — in 3 seconds from Cloudflare's edge. Live benchmark across ${leaderboard.totalAudited} flagship AI &amp; SaaS companies shows ${leaderboard.stats.missingJsonLdCount}/${leaderboard.totalAudited} ship zero JSON-LD and ${leaderboard.stats.missingLlmsTxtCount}/${leaderboard.totalAudited} lack /llms.txt.</p>
      <form class="command" id="auditForm">
        <label class="prefix mono" for="urlInput">https://</label>
        <input class="field" id="urlInput" name="url" value="${esc(activeDomain)}" placeholder="your-startup.com" autocomplete="off" spellcheck="false" required>
        <button class="btn" id="auditBtn" type="submit" data-i18n="btn_audit">Run live audit</button>
      </form>
      <div class="samples">
        <span class="micro" data-i18n="try_label">Try live:</span>
        <button class="sample-link" type="button" data-sample="stripe.com">stripe.com</button>
        <button class="sample-link" type="button" data-sample="supabase.com">supabase.com</button>
        <button class="sample-link" type="button" data-sample="openai.com">openai.com</button>
        <button class="sample-link" type="button" data-sample="perplexity.ai">perplexity.ai</button>
        <button class="sample-link" type="button" data-sample="linear.app">linear.app</button>
      </div>
      <p class="hint micro" id="auditHint" role="status">${
        initialReport
          ? `LIVE EDGE RESULT · ${esc(initialReport.domain)} · ${initialReport.latencyMs}ms · CACHED IN CLOUDFLARE KV`
          : `BENCHMARK INDEX UPDATED ${esc(leaderboard.generatedAt.slice(0, 16).replace("T", " "))} UTC · CLICK ANY ROW OR RUN A LIVE DOMAIN ABOVE`
      }</p>
    </section>

    <section class="band kpis" id="report" aria-label="Audit summary">
      <div class="kpi"><span class="micro" data-i18n="kpi_score">Readiness score</span><b id="kpiScore">--<small> /100</small></b><span class="status pass" id="kpiGrade">READY</span></div>
      <div class="kpi"><span class="micro" data-i18n="kpi_bots">Critical AI search bots</span><b id="kpiBots">--<small> /10</small></b><span class="status pass" id="kpiBotStatus">CHECKING</span></div>
      <div class="kpi"><span class="micro" data-i18n="kpi_ssr">SSR HTML density</span><b id="kpiWords">--<small> words</small></b><span class="status pass" id="kpiSsrStatus">RAW HTML</span></div>
      <div class="kpi"><span class="micro" data-i18n="kpi_edge">Edge WAF parity</span><b id="kpiLatency">--<small> ms</small></b><span class="status pass" id="kpiHttpStatus">HTTP 200</span></div>
    </section>

    <section class="band split">
      <div>
        <div class="col-head"><h2 class="h3" data-i18n="pillars_title">5-pillar diagnostic</h2><span class="micro targetDomain">${esc(activeDomain)}</span></div>
        <div id="pillarsList"></div>
      </div>
      <div>
        <div class="col-head"><h2 class="h3" data-i18n="bots_title">18 AI crawlers (robots.txt + edge WAF)</h2><span class="micro" id="botsSummary">--</span></div>
        <ul class="bots" id="botsList"></ul>
        <p class="note" id="botNote"></p>
      </div>
    </section>

    <section class="band badge-strip" aria-label="Embeddable badge and share link">
      <div class="badge-preview">
        <span class="micro" data-i18n="badge_label">Embeddable README badge</span>
        <img id="badgeImg" src="/badge/${esc(activeDomain)}.svg" alt="CitePulse AI Ready Badge" height="24">
      </div>
      <div class="tools">
        <button class="btn ghost sm" id="copyBadgeBtn" type="button" data-i18n="btn_copy_badge">Copy Markdown badge</button>
        <button class="btn ghost sm" id="copyLinkBtn" type="button" data-i18n="btn_copy_link">Copy report link</button>
        <a class="btn ghost sm" id="jsonApiLink" href="/api/v1/audit?url=${encodeURIComponent(activeDomain)}" target="_blank" rel="noopener">JSON API</a>
      </div>
    </section>

    <section class="band fix" id="fixpack">
      <div class="pad">
        <p class="micro">FIX-PACK GENERATOR</p>
        <h2 class="h2" data-i18n="fix_h2">Paste, deploy, re&#8209;audit.</h2>
        <p class="lede" style="margin-top:8px" data-i18n="fix_lede">Deterministically built from this domain's real extracted headings, metadata, and failing checks. The robots.txt AI search policy is free forever.</p>
        <ul class="checklist" id="issuesList"></ul>
      </div>
      <div class="terminal">
        <div class="tabs" role="tablist" aria-label="Fix-Pack files">
          <button class="tab" role="tab" id="tab0" aria-selected="true">robots.txt</button>
          <button class="tab" role="tab" id="tab1" aria-selected="false" tabindex="-1">json-ld (Pro)</button>
          <button class="tab" role="tab" id="tab2" aria-selected="false" tabindex="-1">llms.txt (Pro)</button>
          <button class="tab" role="tab" id="tab3" aria-selected="false" tabindex="-1">waf-guide (Pro)</button>
        </div>
        <div id="termPanel" role="tabpanel" aria-labelledby="tab0">
          <div class="bar">
            <span class="mono" id="termPath">/robots.txt</span>
            <div style="display:flex;gap:8px">
              <button class="copy" id="copyCodeBtn" type="button">Copy</button>
              <button class="copy" id="downloadPackBtn" type="button" hidden>Download .md</button>
            </div>
          </div>
          <pre tabindex="0"><code id="termCode"></code></pre>
          <div class="locked" id="lockedBar" hidden>
            <span class="mono" data-i18n="pro_truncated">Preview truncated · unlock full tailored Fix-Pack ($19 one-time)</span>
            <div class="unlock-row">
              <input class="unlock-input" id="licenseInput" type="text" placeholder="Have license key?" aria-label="License key">
              <button class="copy" id="unlockKeyBtn" type="button">Unlock</button>
              <a class="btn" id="buyFixpackLink" href="#pricing" data-intent="fixpack">Get Fix-Pack — ${esc(MONETIZATION_CONFIG.fixPackPrice)}</a>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section class="band" id="affiliatesSection" hidden>
      <div class="col-head"><h2 class="h3" data-i18n="rec_stack">Recommended remediation stack for failing checks</h2><span class="micro">CONTEXTUAL PARTNERS</span></div>
      <div class="affiliates" id="affiliatesGrid"></div>
    </section>

    <section class="band" id="compare">
      <div class="section-head">
        <div>
          <p class="micro">HEAD-TO-HEAD DIFF</p>
          <h2 class="h2" data-i18n="compare_h2">Compare two domains side-by-side</h2>
        </div>
        <span class="micro" data-i18n="compare_sub">LIVE EDGE BENCHMARK · 5 PILLARS</span>
      </div>
      <form class="compare-bar" id="compareForm">
        <input class="field" id="cmpA" value="${esc(activeDomain)}" placeholder="stripe.com" required>
        <span class="micro">VS</span>
        <input class="field" id="cmpB" value="supabase.com" placeholder="supabase.com" required>
        <button class="btn" id="cmpBtn" type="submit" data-i18n="btn_compare">Run diff</button>
      </form>
      <div class="compare-grid" id="compareResult" hidden></div>
    </section>

    <section class="band" id="leaderboard">
      <div class="section-head">
        <div>
          <p class="micro">PUBLIC OBSERVATORY · AUTO-REFRESHED VIA CLOUDFLARE CRON &amp; GITHUB ACTIONS</p>
          <h2 class="h2" data-i18n="board_h2">${leaderboard.totalAudited} flagship AI &amp; SaaS sites, audited live</h2>
          <p class="micro" style="margin-top:6px">AVG SCORE ${leaderboard.stats.avgScore}/100 · ${leaderboard.stats.missingJsonLdCount} MISSING JSON-LD · ${leaderboard.stats.missingLlmsTxtCount} MISSING LLMS.TXT · ${leaderboard.stats.wafBlockedCount} WAF-BLOCKED</p>
        </div>
        <div class="tools">
          <label class="sr-only" for="boardFilter">Filter domains</label>
          <input class="field" id="boardFilter" type="search" placeholder="filter domain or category">
          <button class="btn ghost" type="button" id="boardSort">Score ↓</button>
        </div>
      </div>
      <table class="table mono">
        <thead>
          <tr class="micro">
            <th class="r">Rank</th>
            <th>Domain</th>
            <th class="cat">Category</th>
            <th class="num sc">Score</th>
            <th class="gr">Grade</th>
            <th class="bt num">Search Bots</th>
            <th class="js">JSON-LD</th>
            <th class="st">llms.txt</th>
          </tr>
        </thead>
        <tbody id="boardRows">${ssrBoardRows}</tbody>
      </table>
    </section>

    <section class="band" id="pricing">
      <div class="section-head">
        <div>
          <p class="micro">TRANSPARENT MONETIZATION</p>
          <h2 class="h2" data-i18n="pricing_h2">Fix it once, or monitor continuously.</h2>
        </div>
        <p class="micro" data-i18n="pricing_sub">LIVE DIAGNOSTICS STAY 100% FREE</p>
      </div>
      <div class="plans">
        <article class="plan primary">
          <span class="micro">ONE-TIME UNLOCK</span>
          <h3 class="h3">Pro Fix-Pack</h3>
          <div class="price">${esc(MONETIZATION_CONFIG.fixPackPrice)} <small>one-time</small></div>
          <p data-i18n="plan1_desc">Complete copy-paste JSON-LD @graph, FAQPage Q&amp;As, spec-compliant /llms.txt, Cloudflare WAF Skip rule, and downloadable Markdown audit report.</p>
          <button class="btn" type="button" data-intent="fixpack" data-checkout="${esc(MONETIZATION_CONFIG.fixPackCheckoutUrl)}">Get the Fix-Pack</button>
        </article>
        <article class="plan">
          <span class="micro">RECURRING WATCH</span>
          <h3 class="h3">Weekly Drift Monitor</h3>
          <div class="price">${esc(MONETIZATION_CONFIG.monitorPrice)} <small>up to 5 domains</small></div>
          <p data-i18n="plan2_desc">Automated weekly re-audits from Cloudflare's edge alerting your team whenever a deploy accidentally blocks OAI-SearchBot or breaks Schema markup.</p>
          <button class="btn ghost" type="button" data-intent="monitor" data-checkout="${esc(MONETIZATION_CONFIG.monitorCheckoutUrl)}">Start monitoring</button>
        </article>
        <article class="plan">
          <span class="micro">AGENCY CONCIERGE</span>
          <h3 class="h3">Done-For-You GEO Setup</h3>
          <div class="price">${esc(MONETIZATION_CONFIG.dfyPrice)} <small>per domain</small></div>
          <p data-i18n="plan3_desc">We implement SSR verification, Cloudflare AI Bot WAF rules, entity JSON-LD, and /llms.txt via PR — verified with a 90+ score re-audit.</p>
          <button class="btn ghost" type="button" data-intent="dfy" data-checkout="${esc(MONETIZATION_CONFIG.dfyBookingUrl)}">Request setup</button>
        </article>
      </div>
      <form class="lead" id="leadForm">
        <label class="micro" for="leadEmail">PRIORITY ACCESS &amp; DELIVERY · <span id="leadIntentLabel">fixpack</span></label>
        <input class="field" id="leadEmail" type="email" placeholder="founder@yourcompany.com" required>
        <button class="btn" id="leadBtn" type="submit" data-i18n="btn_lead">Send me access</button>
        <span class="mono dim" id="leadMsg" role="status"></span>
      </form>
    </section>

    <section class="band" id="methodology">
      <div class="section-head">
        <div>
          <p class="micro">METHODOLOGY &amp; FAQ</p>
          <h2 class="h2">How AI Search Visibility (GEO/AEO) Actually Works</h2>
        </div>
        <a class="btn ghost sm" href="/llms.txt">Read /llms.txt</a>
      </div>
      <div class="faq-grid">
        <article class="faq-item">
          <h3>What does CitePulse measure across 5 weighted pillars?</h3>
          <p>Every live audit runs parallel edge fetches evaluating AI Crawler &amp; WAF Access (30 pts across 18 bots plus real OAI-SearchBot HTTP parity), SSR Copy Extractability (25 pts catching empty SPA shells), Entity &amp; JSON-LD Schema Graph (20 pts), Q&amp;A Citation Structure (15 pts), and Agent Discovery via /llms.txt and /sitemap.xml (10 pts).</p>
        </article>
        <article class="faq-item">
          <h3>Why do top SaaS companies score poorly even with strong Google SEO?</h3>
          <p>Traditional Googlebot runs a headless Chromium pipeline, whereas many live AI retrieval fetchers parse raw HTML immediately and give up on aggressive WAF challenges. In our live ${leaderboard.totalAudited}-company benchmark, ${leaderboard.stats.missingJsonLdCount} flagship domains omit JSON-LD entirely and ${leaderboard.stats.missingLlmsTxtCount} omit /llms.txt.</p>
        </article>
        <article class="faq-item">
          <h3>Is publishing /llms.txt alone enough to get cited by ChatGPT or Perplexity?</h3>
          <p>No. Independent studies confirm /llms.txt alone is only a helpful documentation map for coding agents. Live citations in ChatGPT Search, Perplexity, and Claude Search depend first on permitting search/retrieval bots (OAI-SearchBot, ChatGPT-User, PerplexityBot), shipping server-rendered copy, and structuring clear factual Schema markup.</p>
        </article>
        <article class="faq-item">
          <h3>How can developers integrate CitePulse into CI/CD or AI agents?</h3>
          <p>Query <code>GET /api/v1/audit?url=yourdomain.com</code> for deterministic JSON scores, read <code>GET /api/v1/leaderboard</code> for the latest benchmark dataset, inspect <code>/api/v1/openapi.json</code> for agent tool schemas, or embed <code>/badge/yourdomain.com.svg</code> directly in your repository README.</p>
        </article>
      </div>
    </section>
  </main>

  <footer class="micro">
    <span>CitePulse · Cloudflare Workers Edge Observatory</span>
    <span><a href="/llms.txt">/llms.txt</a> · <a href="/sitemap.xml">/sitemap.xml</a> · <a href="/api/v1/openapi.json">OpenAPI</a> · <a href="${esc(MONETIZATION_CONFIG.repoUrl)}" target="_blank" rel="noopener">GitHub</a></span>
  </footer>
</div>

<script>
const INIT_REPORT = ${safeJsonScript(initialReport)};
const INIT_FIXPACK = ${safeJsonScript(previewFixPack)};
const INIT_BOARD = ${safeJsonScript(leaderboard)};
const AFFILIATES = ${safeJsonScript(MONETIZATION_CONFIG.affiliates)};

const I18N = {
  en: {
    toggle: "中文",
    nav_report: "Report", nav_fixpack: "Fix-Pack", nav_compare: "Compare", nav_board: "Leaderboard", nav_pricing: "Pricing",
    hero_eyebrow: "LIVE EDGE OBSERVATORY · 18 AI CRAWLERS · 5 WEIGHTED PILLARS · ZERO SIGNUP",
    hero_h1: "Can AI search actually <em>cite</em> your site?",
    hero_lede: "Audit whether ChatGPT, Perplexity, Claude, and Google AI can crawl, parse, and cite your pages — in 3 seconds from Cloudflare's edge.",
    btn_audit: "Run live audit", try_label: "Try live:",
    kpi_score: "Readiness score", kpi_bots: "Critical AI search bots", kpi_ssr: "SSR HTML density", kpi_edge: "Edge WAF parity",
    pillars_title: "5-pillar diagnostic", bots_title: "18 AI crawlers (robots.txt + edge WAF)",
    badge_label: "Embeddable README badge", btn_copy_badge: "Copy Markdown badge", btn_copy_link: "Copy report link",
    fix_h2: "Paste, deploy, re\u2011audit.",
    fix_lede: "Deterministically built from this domain's real extracted headings, metadata, and failing checks. The robots.txt AI search policy is free forever.",
    pro_truncated: "Preview truncated · unlock full tailored Fix-Pack ($19 one-time)",
    rec_stack: "Recommended remediation stack for failing checks",
    compare_h2: "Compare two domains side-by-side", compare_sub: "LIVE EDGE BENCHMARK · 5 PILLARS", btn_compare: "Run diff",
    board_h2: INIT_BOARD.totalAudited + " flagship AI & SaaS sites, audited live",
    pricing_h2: "Fix it once, or monitor continuously.", pricing_sub: "LIVE DIAGNOSTICS STAY 100% FREE",
    plan1_desc: "Complete copy-paste JSON-LD @graph, FAQPage Q&As, spec-compliant /llms.txt, Cloudflare WAF Skip rule, and downloadable Markdown audit report.",
    plan2_desc: "Automated weekly re-audits from Cloudflare's edge alerting your team whenever a deploy accidentally blocks OAI-SearchBot or breaks Schema markup.",
    plan3_desc: "We implement SSR verification, Cloudflare AI Bot WAF rules, entity JSON-LD, and /llms.txt via PR — verified with a 90+ score re-audit.",
    btn_lead: "Send me access"
  },
  zh: {
    toggle: "EN",
    nav_report: "审计报告", nav_fixpack: "修复包", nav_compare: "竞品对比", nav_board: "榜单", nav_pricing: "定价",
    hero_eyebrow: "CLOUDFLARE 边缘实时检测 · 18 种 AI 爬虫 · 5 大维度 · 免注册即测",
    hero_h1: "AI 搜索引擎真的能<em>引用</em>你的网站吗？",
    hero_lede: "3 秒从 Cloudflare 全球边缘实测 ChatGPT、Perplexity、Claude 与 Google AI 能否抓取、解析并引用你的页面，直击隐形 WAF 拦截、空壳 CSR 与结构化数据缺失。",
    btn_audit: "立即实时检测", try_label: "实时示例：",
    kpi_score: "AI 引用就绪分", kpi_bots: "核心 AI 搜索爬虫", kpi_ssr: "服务端直出正文", kpi_edge: "边缘 WAF 一致性",
    pillars_title: "5 大核心维度诊断", bots_title: "18 种 AI 爬虫通行矩阵",
    badge_label: "可嵌入 GitHub README 徽章", btn_copy_badge: "复制 Markdown 徽章", btn_copy_link: "复制报告链接",
    fix_h2: "复制、上线、重新复测。",
    fix_lede: "基于目标站点真实标题、正文结构和缺失项自动生成修复代码；robots.txt AI 搜索策略永久免费。",
    pro_truncated: "预览已截断 · 一次性 $19 解锁完整定制修复包与下载",
    rec_stack: "针对失分项的推荐修复基础设施",
    compare_h2: "双域名 AI 可见性横向对比", compare_sub: "实时边缘实测 · 5 维度逐项拆解", btn_compare: "开始对比",
    board_h2: INIT_BOARD.totalAudited + " 家顶级 AI 与 SaaS 官网实时排行榜",
    pricing_h2: "一次修好，或持续自动巡检。", pricing_sub: "基础全量边缘诊断永久免费",
    plan1_desc: "解锁完整定制 JSON-LD 实体图谱、FAQPage 问答结构、合规 /llms.txt、Cloudflare WAF 放行表达式与可下载完整报告。",
    plan2_desc: "每周从 Cloudflare 边缘自动巡检最多 5 个域名，一旦发版误封 OAI-SearchBot 或破坏 Schema 立即告警。",
    plan3_desc: "由专业团队直接提交 PR 完成 SSR 核验、WAF 放行规则、JSON-LD 与 /llms.txt 落地，并复测达标 90+ 分。",
    btn_lead: "获取解锁/通知"
  }
};

const $ = s => document.querySelector(s);
const escHtml = s => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

let lang = localStorage.getItem("cp_lang") || "en";
let currentReport = INIT_REPORT;
let currentFixPack = INIT_FIXPACK;
let unlockedPack = null;
let activeTab = 0;
let boardDesc = true;
let selectedIntent = "fixpack";

function applyLang() {
  const dict = I18N[lang] || I18N.en;
  document.documentElement.lang = lang;
  $("#langToggle").textContent = dict.toggle;
  document.querySelectorAll("[data-i18n]").forEach(el => {
    const k = el.getAttribute("data-i18n");
    if (!dict[k]) return;
    if (k === "hero_h1") el.innerHTML = dict[k];
    else el.textContent = dict[k];
  });
  if (currentReport) renderReport(currentReport, currentFixPack, unlockedPack);
}

$("#langToggle").onclick = () => {
  lang = lang === "en" ? "zh" : "en";
  localStorage.setItem("cp_lang", lang);
  applyLang();
};

function highlightCode(text) {
  return escHtml(text).split("\\n").map(line => {
    if (line.trim().startsWith("#") || line.trim().startsWith("//")) return '<span class="c">' + line + '</span>';
    return line
      .replace(/^(\\s*)("[^"]+"|User-agent|Allow|Disallow|Sitemap|Content-Signal):/, '$1<span class="k">$2</span>:')
      .replace(/: ("[^"]*")/, ': <span class="s">$1</span>');
  }).join("\\n");
}

function getTabContent(tabIdx) {
  if (!currentFixPack) return { path: "/robots.txt", locked: false, code: "# Run an audit above to generate tailored fixes." };
  if (tabIdx === 0) return { path: "/robots.txt (Free)", locked: false, code: currentFixPack.robotsTxtPatch };
  if (unlockedPack) {
    if (tabIdx === 1) return { path: "<head> · application/ld+json (Unlocked)", locked: false, code: unlockedPack.jsonLdSnippet };
    if (tabIdx === 2) return { path: "/llms.txt (Unlocked)", locked: false, code: unlockedPack.llmsTxtStarter };
    return { path: "cloudflare-waf-checklist.md (Unlocked)", locked: false, code: unlockedPack.cloudflareWafGuide };
  }
  if (tabIdx === 1) return { path: "<head> · application/ld+json (Preview)", locked: true, code: currentFixPack.jsonLdPreview };
  if (tabIdx === 2) return { path: "/llms.txt (Preview)", locked: true, code: currentFixPack.llmsTxtPreview };
  return { path: "cloudflare-waf-checklist.md (Preview)", locked: true, code: currentFixPack.wafGuidePreview };
}

function renderTerminal(idx) {
  activeTab = idx;
  document.querySelectorAll('[role="tab"]').forEach((t, j) => {
    t.setAttribute("aria-selected", String(j === idx));
    t.tabIndex = j === idx ? 0 : -1;
  });
  const item = getTabContent(idx);
  $("#termPanel").setAttribute("aria-labelledby", "tab" + idx);
  $("#termPath").textContent = item.path;
  $("#termCode").innerHTML = highlightCode(item.code);
  $("#lockedBar").hidden = !item.locked;
  $("#copyCodeBtn").textContent = item.locked ? "Copy preview" : "Copy";
  $("#downloadPackBtn").hidden = !unlockedPack;
}

document.querySelectorAll('[role="tab"]').forEach((t, i) => {
  t.onclick = () => renderTerminal(i);
});

$("#copyCodeBtn").onclick = async () => {
  const item = getTabContent(activeTab);
  try { await navigator.clipboard.writeText(item.code); $("#copyCodeBtn").textContent = "Copied"; }
  catch { $("#copyCodeBtn").textContent = "Select & Copy"; }
  setTimeout(() => renderTerminal(activeTab), 1500);
};

$("#downloadPackBtn").onclick = () => {
  if (!unlockedPack || !currentReport) return;
  const blob = new Blob([unlockedPack.fullMarkdownReport], { type: "text/markdown;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "citepulse-fixpack-" + currentReport.domain + ".md";
  a.click();
};

function renderReport(r, fixPack, proPack) {
  currentReport = r;
  currentFixPack = fixPack;
  unlockedPack = proPack || null;

  document.querySelectorAll(".targetDomain").forEach(el => el.textContent = r.domain);
  $("#urlInput").value = r.domain;
  $("#cmpA").value = r.domain;

  const scoreCls = r.score >= 78 ? "pass" : r.score >= 60 ? "warn" : "fail";
  $("#kpiScore").innerHTML = r.score + '<small> /100</small>';
  $("#kpiGrade").className = "status " + scoreCls;
  $("#kpiGrade").textContent = "GRADE " + r.grade;

  const botCls = r.criticalBotsAllowed === r.criticalBotsTotal && !r.wafBlockedAiBot ? "pass" : r.criticalBotsAllowed >= 6 ? "warn" : "fail";
  $("#kpiBots").innerHTML = r.criticalBotsAllowed + '<small> /' + r.criticalBotsTotal + '</small>';
  $("#kpiBotStatus").className = "status " + botCls;
  $("#kpiBotStatus").textContent = r.wafBlockedAiBot ? "WAF BLOCKED" : (r.criticalBotsAllowed === r.criticalBotsTotal ? "ALL SEARCH OK" : (r.criticalBotsTotal - r.criticalBotsAllowed) + " BLOCKED");

  const ssrCls = r.content.suspectedCsrShell ? "fail" : r.content.visibleWordCount >= 250 ? "pass" : "warn";
  $("#kpiWords").innerHTML = r.content.visibleWordCount.toLocaleString() + '<small> words</small>';
  $("#kpiSsrStatus").className = "status " + ssrCls;
  $("#kpiSsrStatus").textContent = r.content.suspectedCsrShell ? "CSR SHELL TRAP" : r.content.textToHtmlRatio + "% DENSITY";

  const httpCls = r.wafBlockedAiBot || r.httpStatus >= 400 || r.httpStatus === 0 ? "fail" : "pass";
  $("#kpiLatency").innerHTML = r.latencyMs + '<small> ms</small>';
  $("#kpiHttpStatus").className = "status " + httpCls;
  $("#kpiHttpStatus").textContent = "HTTP " + r.httpStatus + " / BOT " + r.botHttpStatus;

  $("#pillarsList").innerHTML = r.pillars.map(p => {
    const title = lang === "zh" ? p.labelZh : p.label;
    const w = p.status === "pass" ? "PASS" : p.status === "warn" ? "WARN" : "FAIL";
    return '<div class="pillar"><div class="row"><h3 class="h3">' + escHtml(title) + '</h3><span class="mono">' + p.score + '/' + p.maxScore + '</span></div>' +
      '<div class="meter ' + p.status + '"><i style="width:' + p.pct + '%"></i></div>' +
      '<span class="status ' + p.status + '">' + w + '</span><p>' + escHtml(p.summary) + '</p></div>';
  }).join("");

  const allowedAll = r.bots.filter(b => b.status !== "blocked").length;
  $("#botsSummary").textContent = allowedAll + " allow · " + (r.bots.length - allowedAll) + " block";
  $("#botsList").innerHTML = r.bots.map(b => {
    const isBlocked = b.status === "blocked" || (r.wafBlockedAiBot && b.criticalForCitations);
    const label = b.status === "blocked" ? "BLOCK" : (r.wafBlockedAiBot && b.criticalForCitations ? "WAF 403" : "ALLOW");
    const sub = b.status === "blocked" ? "robots.txt (" + b.matchedAgent + ")" : (r.wafBlockedAiBot && b.criticalForCitations ? "edge HTTP " + r.botHttpStatus : b.owner + " · " + b.role);
    return '<li class="' + (isBlocked ? "blocked" : "") + '"><div class="name mono"><span>' + escHtml(b.token) + '</span><span class="how">' + escHtml(sub) + '</span></div><span class="status ' + (isBlocked ? "fail" : "pass") + '">' + label + '</span></li>';
  }).join("");

  $("#botNote").innerHTML = r.wafBlockedAiBot
    ? '<strong>Edge WAF Alert:</strong> Origin returned <span class="mono">HTTP ' + r.botHttpStatus + '</span> to <span class="mono">OAI-SearchBot</span>. Fix Cloudflare/WAF bot rules before adjusting robots.txt.'
    : 'Dual-UA check passed (<span class="mono">HTTP ' + r.httpStatus + '</span> browser vs. <span class="mono">HTTP ' + r.botHttpStatus + '</span> AI search fetcher).';

  $("#issuesList").innerHTML = r.issues.slice(0, 6).map(i => {
    const cls = i.severity === "pass" ? "pass" : i.severity === "warning" ? "warn" : "fail";
    const tag = i.severity === "pass" ? "PASS" : "+" + i.impactPts + " PTS";
    return '<li><span>' + escHtml(i.title) + '</span><span class="status ' + cls + '">' + tag + '</span></li>';
  }).join("");

  $("#badgeImg").src = "/badge/" + encodeURIComponent(r.domain) + ".svg?t=" + Date.now();
  $("#jsonApiLink").href = "/api/v1/audit?url=" + encodeURIComponent(r.domain);

  // Contextual affiliates only for failing/weak pillars
  const weakIds = new Set(r.pillars.filter(p => p.pct < 80).map(p => p.id));
  const matchedAff = AFFILIATES.filter(a => weakIds.has(a.pillar)).slice(0, 2);
  if (matchedAff.length > 0) {
    $("#affiliatesSection").hidden = false;
    $("#affiliatesGrid").innerHTML = matchedAff.map(a =>
      '<a class="aff-item" href="' + escHtml(a.url) + '" target="_blank" rel="noopener sponsored">' +
      '<span class="micro">' + escHtml(a.badge) + '</span>' +
      '<h3 class="h3">' + escHtml(a.name) + ' →</h3>' +
      '<p class="lede" style="font-size:13px">' + escHtml(a.tagline) + '</p>' +
      '<span class="mono dim" style="font-size:11px">' + escHtml(a.whyRecommended) + '</span></a>'
    ).join("");
  } else {
    $("#affiliatesSection").hidden = true;
  }

  renderTerminal(activeTab);
}

async function runAudit(target, pushState = true, licenseKey = "") {
  const clean = target.trim().replace(/^https?:\\/\\//i, "").replace(/\\/+$/, "");
  if (!clean) return;
  $("#auditBtn").disabled = true;
  $("#auditHint").textContent = "AUDITING " + clean.toUpperCase() + " LIVE FROM CLOUDFLARE EDGE...";
  try {
    const qs = new URLSearchParams({ url: clean });
    if (licenseKey) qs.set("key", licenseKey);
    const res = await fetch("/api/v1/audit?" + qs.toString());
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Audit failed");
    renderReport(data.report, data.fixPackPreview, data.proFixPack || null);
    $("#auditHint").textContent = "LIVE EDGE RESULT · " + data.report.domain.toUpperCase() + " · " + data.report.score + "/100 (" + data.report.grade + ") · " + data.report.latencyMs + "MS" + (data.cached ? " · KV CACHE" : " · FRESH FETCH");
    if (pushState && history.pushState) {
      history.pushState({}, "", "/r/" + encodeURIComponent(data.report.domain));
    }
    document.title = data.report.domain + " scored " + data.report.score + "/100 (" + data.report.grade + ") — CitePulse AI Search Audit";
  } catch (err) {
    $("#auditHint").textContent = "ERROR: " + (err.message || String(err));
  } finally {
    $("#auditBtn").disabled = false;
  }
}

$("#auditForm").onsubmit = e => {
  e.preventDefault();
  runAudit($("#urlInput").value, true);
};

document.querySelectorAll("[data-sample]").forEach(btn => {
  btn.onclick = () => runAudit(btn.getAttribute("data-sample"), true);
});

$("#unlockKeyBtn").onclick = () => {
  const key = $("#licenseInput").value.trim();
  if (!key || !currentReport) return;
  runAudit(currentReport.domain, false, key);
};

$("#copyBadgeBtn").onclick = async () => {
  if (!currentReport) return;
  const md = "[![CitePulse AI Ready](" + location.origin + "/badge/" + currentReport.domain + ".svg)](" + location.origin + "/r/" + currentReport.domain + ")";
  try { await navigator.clipboard.writeText(md); $("#copyBadgeBtn").textContent = "Copied Markdown"; }
  catch { $("#copyBadgeBtn").textContent = md.slice(0, 24) + "..."; }
  setTimeout(() => $("#copyBadgeBtn").textContent = I18N[lang].btn_copy_badge, 1800);
};

$("#copyLinkBtn").onclick = async () => {
  if (!currentReport) return;
  const link = location.origin + "/r/" + currentReport.domain;
  try { await navigator.clipboard.writeText(link); $("#copyLinkBtn").textContent = "Link Copied"; }
  catch { $("#copyLinkBtn").textContent = link; }
  setTimeout(() => $("#copyLinkBtn").textContent = I18N[lang].btn_copy_link, 1800);
};

$("#compareForm").onsubmit = async e => {
  e.preventDefault();
  const a = $("#cmpA").value.trim();
  const b = $("#cmpB").value.trim();
  if (!a || !b) return;
  $("#cmpBtn").disabled = true;
  $("#cmpBtn").textContent = "Comparing...";
  try {
    const res = await fetch("/api/v1/compare?a=" + encodeURIComponent(a) + "&b=" + encodeURIComponent(b));
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Compare failed");
    const box = $("#compareResult");
    box.hidden = false;
    box.innerHTML = [data.a, data.b].map(r => {
      const cls = r.score >= 78 ? "pass" : r.score >= 60 ? "warn" : "fail";
      return '<div class="compare-col"><div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:16px">' +
        '<h3 class="h3 mono">' + escHtml(r.domain) + '</h3><span class="status ' + cls + '">' + r.score + '/100 · ' + r.grade + '</span></div>' +
        r.pillars.map(p => '<div style="display:flex;justify-content:space-between;padding:8px 0;border-top:var(--line);font-size:13px"><span>' + escHtml(p.label) + '</span><span class="mono">' + p.score + '/' + p.maxScore + '</span></div>').join("") +
        '<div style="display:flex;justify-content:space-between;padding:8px 0;border-top:var(--line);font-size:13px"><span>Raw HTML words</span><span class="mono">' + r.content.visibleWordCount.toLocaleString() + '</span></div>' +
        '<div style="display:flex;justify-content:space-between;padding:8px 0;border-top:var(--line);font-size:13px"><span>JSON-LD / llms.txt</span><span class="mono">' + (r.schema.validJsonLdCount > 0 ? "PASS" : "MISS") + ' / ' + (r.discovery.hasLlmsTxt ? "PASS" : "MISS") + '</span></div>' +
        '</div>';
    }).join("");
  } catch (err) {
    alert(err.message || "Comparison failed");
  } finally {
    $("#cmpBtn").disabled = false;
    $("#cmpBtn").textContent = I18N[lang].btn_compare;
  }
};

function renderBoard() {
  const q = $("#boardFilter").value.trim().toLowerCase();
  const rows = INIT_BOARD.entries
    .filter(e => !q || e.domain.toLowerCase().includes(q) || e.category.toLowerCase().includes(q))
    .slice()
    .sort((a, b) => boardDesc ? (b.score - a.score) : (a.score - b.score));
  $("#boardRows").innerHTML = rows.map((e, i) => {
    const cls = e.score >= 78 ? "pass" : e.score >= 60 ? "warn" : "fail";
    return '<tr data-domain="' + escHtml(e.domain) + '"><td class="r dim">' + String(i + 1).padStart(2, "0") + '</td><td><strong>' + escHtml(e.domain) + '</strong></td><td class="cat dim">' + escHtml(e.category) + '</td><td class="num sc">' + e.score + '</td><td class="gr"><span class="status ' + cls + '">' + escHtml(e.grade) + '</span></td><td class="bt num">' + e.criticalBotsAllowed + '/' + e.criticalBotsTotal + '</td><td class="js"><span class="status ' + (e.hasJsonLd ? "pass" : "fail") + '">' + (e.hasJsonLd ? "PASS" : "MISS") + '</span></td><td class="st"><span class="status ' + (e.hasLlmsTxt ? "pass" : "fail") + '">' + (e.hasLlmsTxt ? "PASS" : "MISS") + '</span></td></tr>';
  }).join("") || '<tr><td colspan="8" class="dim">No matching domains. Run any URL above to audit live.</td></tr>';
}

$("#boardFilter").oninput = renderBoard;
$("#boardSort").onclick = () => {
  boardDesc = !boardDesc;
  $("#boardSort").textContent = boardDesc ? "Score ↓" : "Score ↑";
  renderBoard();
};
$("#boardRows").onclick = e => {
  const tr = e.target.closest("tr[data-domain]");
  if (!tr) return;
  const d = tr.getAttribute("data-domain");
  window.scrollTo({ top: 0, behavior: "smooth" });
  runAudit(d, true);
};

document.querySelectorAll("[data-intent]").forEach(btn => {
  btn.onclick = () => {
    const url = btn.getAttribute("data-checkout");
    if (url) { window.open(url, "_blank", "noopener"); return; }
    selectedIntent = btn.getAttribute("data-intent") || "fixpack";
    $("#leadIntentLabel").textContent = selectedIntent;
    $("#leadEmail").focus();
  };
});

$("#leadForm").onsubmit = async e => {
  e.preventDefault();
  const email = $("#leadEmail").value.trim();
  if (!email) return;
  $("#leadBtn").disabled = true;
  try {
    const res = await fetch("/api/v1/leads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, intent: selectedIntent, domain: currentReport ? currentReport.domain : "" })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Could not save");
    $("#leadMsg").textContent = "Saved (" + selectedIntent + ") — we'll send your unlock link to " + email;
    $("#leadEmail").value = "";
  } catch (err) {
    $("#leadMsg").textContent = "Error: " + (err.message || "try again");
  } finally {
    $("#leadBtn").disabled = false;
  }
};

applyLang();
if (INIT_REPORT) {
  renderReport(INIT_REPORT, INIT_FIXPACK, null);
} else {
  runAudit("${esc(activeDomain)}", false);
}
</script>
</body>
</html>`;
}
