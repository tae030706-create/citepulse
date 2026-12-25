import { writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { runEdgeAudit } from "../src/engine/auditor.ts";
import { SEED_DOMAINS } from "../src/data/seed-domains.ts";

const __dirname = dirname(fileURLToPath(import.meta.url));
const outPath = resolve(__dirname, "../src/data/seed-snapshot.json");

async function main() {
  console.log(`Auditing ${SEED_DOMAINS.length} real flagship AI & SaaS domains...`);
  const results = [];
  const concurrency = 5;

  for (let i = 0; i < SEED_DOMAINS.length; i += concurrency) {
    const batch = SEED_DOMAINS.slice(i, i + concurrency);
    const settled = await Promise.all(
      batch.map(async (item) => {
        try {
          const report = await runEdgeAudit(item.domain);
          console.log(
            `  [OK] ${item.domain.padEnd(18)} score=${String(report.score).padStart(3)} (${report.grade.padEnd(2)}) ` +
            `http=${report.httpStatus}/${report.botHttpStatus} wafBlock=${report.wafBlockedAiBot} ` +
            `words=${report.content.visibleWordCount} llms=${report.discovery.hasLlmsTxt} jsonld=${report.schema.validJsonLdCount}`
          );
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
            pillars: report.pillars.map((p) => ({ id: p.id, score: p.score, maxScore: p.maxScore, pct: p.pct, status: p.status }))
          };
        } catch (err) {
          console.error(`  [ERR] ${item.domain}:`, err?.message || err);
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

  writeFileSync(outPath, JSON.stringify(payload, null, 2) + "\n", "utf8");
  console.log(`\nSaved ${results.length} real domain audits to ${outPath}`);
  console.log("Summary Stats:", JSON.stringify(payload.stats));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
