# CitePulse — AI Search & Agent Readiness Observatory

[![AI Search Readiness](https://citepulse.wyb-iiqe.workers.dev/badge/citepulse.wyb-iiqe.workers.dev.svg)](https://citepulse.wyb-iiqe.workers.dev)
[![Live Demo](https://img.shields.io/badge/Live_Observatory-citepulse.wyb--iiqe.workers.dev-0f766e?style=flat-square)](https://citepulse.wyb-iiqe.workers.dev)
[![Runtime](https://img.shields.io/badge/Cloudflare_Workers-Edge_KV_%2B_Cron-f38020?style=flat-square)](https://workers.cloudflare.com)

Live Edge Observatory auditing whether **ChatGPT Search (`OAI-SearchBot`)**, **Perplexity (`PerplexityBot`)**, **Claude (`Claude-SearchBot`)**, and **Google AI** can actually crawl, parse, and cite any public website — running on **Cloudflare Workers + KV + Cron** with a daily **GitHub Actions** benchmark pipeline.

- **Live App**: [https://citepulse.wyb-iiqe.workers.dev](https://citepulse.wyb-iiqe.workers.dev)
- **Live JSON API**: `GET https://citepulse.wyb-iiqe.workers.dev/api/v1/audit?url=stripe.com`
- **Public Leaderboard API**: `GET https://citepulse.wyb-iiqe.workers.dev/api/v1/leaderboard`
- **OpenAPI 3.1 Schema**: `GET https://citepulse.wyb-iiqe.workers.dev/api/v1/openapi.json`
- **Dynamic SVG Badge**: `https://citepulse.wyb-iiqe.workers.dev/badge/supabase.com.svg`

## What CitePulse Audits (5 Weighted Pillars · 100 pts)
1. **AI Crawler & Edge WAF Access (30 pts)**: RFC 9309 `robots.txt` evaluation across **18 AI crawlers** plus real dual-User-Agent HTTP comparison (`Browser` vs. `OAI-SearchBot/1.0`) to expose silent Cloudflare/WAF HTTP 403 blocks.
2. **SSR & Copy Extractability (25 pts)**: Raw HTML visible word density, text-to-markup ratio, semantic landmarks, and SPA Client-Side Rendering (CSR) empty-shell trap detection.
3. **Entity & Schema Graph (20 pts)**: Parses all `<script type="application/ld+json">` blocks (including `@graph`) for `Organization`, `WebSite`, `SoftwareApplication`, `Product`, and `FAQPage`.
4. **Citation & Q&A Structure (15 pts)**: Evaluates title, meta description, H1/H2 hierarchy, and question-style answer headings.
5. **Agent Discovery Protocol (10 pts)**: Verifies spec-compliant Markdown `/llms.txt` (rejecting SPA HTML 404 fallbacks) and valid `/sitemap.xml`.

## Autonomous Operations
- **Cloudflare Worker Cron (`0 */12 * * *`)**: Automatically refreshes flagship SaaS audits directly in `CITEPULSE_KV` every 12 hours.
- **GitHub Actions Daily Benchmark (`.github/workflows/daily-benchmark.yml`)**: Runs at `02:00 UTC` daily, auditing 25 flagship SaaS domains plus fresh **Show HN** launches via the official Algolia HN API, archiving daily history in `data/daily-history/`.

## Local Development & Testing
```bash
npm install
node --experimental-strip-types --test tests/engine.test.mjs
node --experimental-strip-types scripts/seed-leaderboard.mjs
npm run build
```

## Monetization Configuration (5-Minute Setup)
Edit `src/config/monetization.ts` to plug in your Stripe Payment Links, Polar.sh, or Gumroad URLs for the `$19` Pro Fix-Pack, `$29/mo` Drift Monitor, `$299` Done-For-You GEO Setup, and contextual partner links. Unconfigured CTAs automatically capture leads into Cloudflare KV (`POST /api/v1/leads`).
