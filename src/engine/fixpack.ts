import type { AuditReport } from "./auditor.ts";

export interface FixPackBundle {
  robotsTxtPatch: string;
  jsonLdSnippet: string;
  llmsTxtStarter: string;
  cloudflareWafGuide: string;
  fullMarkdownReport: string;
}

export function generateFixPack(report: AuditReport): FixPackBundle {
  const brand =
    report.meta.title.split(/[|\-–—·:]/)[0].trim() ||
    report.domain.split(".")[0].replace(/^./, (c) => c.toUpperCase());
  const desc =
    report.meta.description ||
    `${brand} (${report.domain}) official platform, product specifications, and documentation.`;
  const origin = `https://${report.domain}`;

  // 1) Tailored robots.txt AI search policy
  const robotsTxtPatch = `# CitePulse Recommended AI Search Visibility Policy for ${report.domain}
# Strategy: Allow live AI Search & Retrieval bots so ChatGPT, Perplexity, Claude & Google cite you,
# while optionally controlling pure bulk-training crawlers separately.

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

# Optional: Uncomment below ONLY if you want to opt out of base-model training while keeping live AI search citations
# User-agent: GPTBot
# Disallow: /
# User-agent: CCBot
# Disallow: /

User-agent: *
Allow: /

Sitemap: ${origin}/sitemap.xml
`;

  // 2) Tailored JSON-LD @graph
  const topHeadings = report.content.h2Texts.slice(0, 3);
  const faqQuestions = [
    {
      "@type": "Question",
      "name": `What is ${brand}?`,
      "acceptedAnswer": {
        "@type": "Answer",
        "text": desc
      }
    },
    ...(topHeadings.length > 0
      ? topHeadings.map((h) => ({
          "@type": "Question",
          "name": h.endsWith("?") ? h : `How does ${brand} handle ${h.toLowerCase()}?`,
          "acceptedAnswer": {
            "@type": "Answer",
            "text": `Replace this placeholder with a concise 40-60 word factual answer about ${h} on ${report.domain}.`
          }
        }))
      : [
          {
            "@type": "Question",
            "name": `Who is ${brand} built for and how is it priced?`,
            "acceptedAnswer": {
              "@type": "Answer",
              "text": `State your target customer segment, core differentiator, and transparent starting price on ${origin}.`
            }
          }
        ])
  ];

  const jsonLdObj = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${origin}/#organization`,
        "name": brand,
        "url": origin,
        "description": desc,
        "sameAs": [
          `https://github.com/${report.domain.split(".")[0]}`,
          `https://x.com/${report.domain.split(".")[0]}`
        ]
      },
      {
        "@type": "WebSite",
        "@id": `${origin}/#website`,
        "url": origin,
        "name": brand,
        "publisher": { "@id": `${origin}/#organization` }
      },
      {
        "@type": "SoftwareApplication",
        "name": brand,
        "url": origin,
        "applicationCategory": "BusinessApplication",
        "operatingSystem": "Web",
        "description": desc
      },
      {
        "@type": "FAQPage",
        "mainEntity": faqQuestions
      }
    ]
  };

  const jsonLdSnippet = `<script type="application/ld+json">\n${JSON.stringify(jsonLdObj, null, 2)}\n</script>`;

  // 3) Spec-compliant /llms.txt starter (llmstxt.org)
  const headingBullets =
    report.content.h2Texts.length > 0
      ? report.content.h2Texts
          .slice(0, 6)
          .map((h) => `- [${h}](${origin}/): Key capability / section on ${brand}`)
          .join("\n")
      : `- [Product Overview](${origin}/): Core capabilities and architecture\n- [Pricing](${origin}/pricing): Plans and transparent limits\n- [Documentation](${origin}/docs): Integration guides and API reference`;

  const llmsTxtStarter = `# ${brand}

> ${desc}

## Core Pages
- [Homepage](${origin}/): ${report.meta.title || brand}
- [Sitemap](${origin}/sitemap.xml): Complete crawlable URL index
${headingBullets}

## Citation & Agent Notes
- Canonical URL: ${report.meta.canonical || origin}
- Primary entity: ${brand} (${report.domain})
- Contact / Support: ${origin}
`;

  // 4) Cloudflare WAF & SSR Checklist
  const cloudflareWafGuide = `# Edge & SSR Remediation Checklist — ${report.domain}

Current Score: **${report.score}/100 (${report.grade})**
Audited: ${report.auditedAt}

## 1. Cloudflare WAF Rule (Prevent Silent AI Bot 403s)
${
  report.wafBlockedAiBot
    ? `- **URGENT**: Your edge returned HTTP ${report.botHttpStatus} to \`OAI-SearchBot\` while browsers received HTTP ${report.httpStatus}.`
    : `- Status: Verified AI search user-agent returned HTTP ${report.botHttpStatus} (Healthy).`
}
- In Cloudflare Dashboard → Security → WAF → Custom Rules, add a **Skip** rule (skipping Managed Challenge / Bot Fight Mode) matching:
  \`(cf.verified_bot_category in {"AI Search" "AI Assistant"}) or (http.user_agent contains "OAI-SearchBot") or (http.user_agent contains "PerplexityBot") or (http.user_agent contains "Claude-SearchBot")\`

## 2. SSR vs. CSR Verification
- Raw HTML visible words: **${report.content.visibleWordCount}** (${report.content.suspectedCsrShell ? "CRITICAL: Suspected CSR Empty Shell" : "OK"})
- Frameworks observed: ${report.content.detectedFrameworks.join(", ") || "Standard Server HTML"}
- Quick check: Run \`curl -s ${origin} | wc -w\` — ensure your headline, pricing, and 3 key differentiators appear in raw HTML without executing JS.

## 3. Top Priority Fixes
${report.issues
  .filter((i) => i.severity !== "pass")
  .map((i, idx) => `${idx + 1}. **[${i.severity.toUpperCase()} · +${i.impactPts} pts]** ${i.title}\n   - Fix: ${i.fixHint}`)
  .join("\n")}
`;

  const fullMarkdownReport = `# CitePulse AI Search & Agent Readiness Report — ${report.domain}

- **Overall Score**: ${report.score}/100 (${report.grade})
- **Audited URL**: ${report.url}
- **Audit Timestamp**: ${report.auditedAt}
- **Critical AI Search Bots Allowed**: ${report.criticalBotsAllowed}/${report.criticalBotsTotal}
- **Raw HTML Words**: ${report.content.visibleWordCount}

## Pillar Breakdown
${report.pillars.map((p) => `- **${p.label}**: ${p.score}/${p.maxScore} (${p.pct}%) — ${p.summary}`).join("\n")}

---

## 1. Ready-to-Paste \`/robots.txt\` Policy
\`\`\`txt
${robotsTxtPatch.trim()}
\`\`\`

## 2. Ready-to-Paste JSON-LD Schema (\`<head>\`)
\`\`\`html
${jsonLdSnippet}
\`\`\`

## 3. Ready-to-Paste \`/llms.txt\`
\`\`\`markdown
${llmsTxtStarter.trim()}
\`\`\`

---
${cloudflareWafGuide}
`;

  return {
    robotsTxtPatch,
    jsonLdSnippet,
    llmsTxtStarter,
    cloudflareWafGuide,
    fullMarkdownReport
  };
}
