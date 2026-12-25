import { mkdirSync, writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { runEdgeAudit, normalizeTargetUrl } from "../src/engine/auditor.ts";
import { SEED_DOMAINS } from "../src/data/seed-domains.ts";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, "..");

const SKIP_HOSTS = new Set([
  "github.com",
  "youtube.com",
  "youtu.be",
  "x.com",
  "twitter.com",
  "reddit.com",
  "medium.com",
  "substack.com",
  "news.ycombinator.com",
  "npmjs.com",
  "pypi.org",
  "arxiv.org"
]);

async function fetchShowHnDomains(limit = 8) {
  try {
    const res = await fetch(
      "https://hn.algolia.com/api/v1/search_by_date?tags=show_hn&hitsPerPage=30",
      { headers: { "User-Agent": "CitePulse-Benchmark/1.0" } }
    );
    if (!res.ok) return [];
    const data = await res.json();
    const seen = new Set(SEED_DOMAINS.map((d) => d.domain));
    const discovered = [];
    for (const hit of data.hits || []) {
      if (!hit.url) continue;
      try {
        const { domain } = normalizeTargetUrl(hit.url);
        if (seen.has(domain) || SKIP_HOSTS.has(domain)) continue;
        seen.add(domain);
        discovered.push({ domain, category: "Show HN Launch" });
        if (discovered.length >= limit) break;
      } catch {
        // Ignore invalid/private URLs
      }
    }
    return discovered;
  } catch {
    return [];
  }
}

async function main() {
  const freshHn = await fetchShowHnDomains(8);
  const targets = [...SEED_DOMAINS, ...freshHn];
  console.log(`Daily Benchmark: ${SEED_DOMAINS.length} flagship + ${freshHn.length} fresh Show HN domains`);

  const results = [];
  for (let i = 0; i < targets.length; i += 5) {
    const batch = targets.slice(i, i + 5);
    const settled = await Promise.all(
      batch.map(async (item) => {
        try {
          const report = await runEdgeAudit(item.domain);
          return {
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
          };
        } catch {
          return null;
        }
      })
    );
    for (const r of settled) if (r) results.push(r);
  }

  results.sort((a, b) => b.score - a.score || a.domain.localeCompare(b.domain));
  const payload = {
    generatedAt: new Date().toISOString(),
    totalAudited: results.length,
    stats: {
      avgScore: results.length ? Math.round(results.reduce((s, r) => s + r.score, 0) / results.length) : 0,
      wafBlockedCount: results.filter((r) => r.wafBlockedAiBot).length,
      missingLlmsTxtCount: results.filter((r) => !r.hasLlmsTxt).length,
      missingJsonLdCount: results.filter((r) => !r.hasJsonLd).length,
      csrShellCount: results.filter((r) => r.suspectedCsrShell).length,
      criticalBotBlockedCount: results.filter((r) => r.criticalBotsAllowed < r.criticalBotsTotal).length
    },
    entries: results
  };

  writeFileSync(resolve(root, "src/data/seed-snapshot.json"), JSON.stringify(payload, null, 2) + "\n", "utf8");
  const day = new Date().toISOString().slice(0, 10);
  const histDir = resolve(root, "data/daily-history");
  mkdirSync(histDir, { recursive: true });
  writeFileSync(resolve(histDir, `${day}.json`), JSON.stringify(payload, null, 2) + "\n", "utf8");
  console.log(`Updated seed-snapshot.json & data/daily-history/${day}.json (${results.length} sites)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
