import test from "node:test";
import assert from "node:assert/strict";
import { parseRobotsTxt, evaluateAiBots } from "../src/engine/robots.ts";
import { normalizeTargetUrl } from "../src/engine/auditor.ts";
import { renderScoreBadgeSvg } from "../src/engine/badge.ts";

test("normalizeTargetUrl cleans domains and blocks SSRF/private hosts", () => {
  const res = normalizeTargetUrl("stripe.com");
  assert.equal(res.domain, "stripe.com");
  assert.equal(res.url, "https://stripe.com/");

  const res2 = normalizeTargetUrl("https://www.linear.app/features");
  assert.equal(res2.domain, "linear.app");
  assert.equal(res2.url, "https://www.linear.app/features");

  assert.throws(() => normalizeTargetUrl("http://127.0.0.1:8080"), /Private/);
  assert.throws(() => normalizeTargetUrl("http://localhost/admin"), /Private/);
  assert.throws(() => normalizeTargetUrl("http://169.254.169.254/latest/meta-data"), /Private/);
  assert.throws(() => normalizeTargetUrl("ftp://example.com"), /http/);
});

test("parseRobotsTxt respects RFC 9309 exact vs wildcard precedence", () => {
  const robots = `
User-agent: *
Disallow: /

User-agent: OAI-SearchBot
Allow: /

User-agent: PerplexityBot
Allow: /

User-agent: GPTBot
Disallow: /

Sitemap: https://example.com/sitemap.xml
Content-Signal: search=yes, ai-train=no
`;
  const parsed = parseRobotsTxt(robots);
  assert.equal(parsed.sitemaps.length, 1);
  assert.equal(parsed.hasContentSignal, true);

  const evals = evaluateAiBots(parsed);
  const oai = evals.find((b) => b.token === "OAI-SearchBot");
  const pplx = evals.find((b) => b.token === "PerplexityBot");
  const gpt = evals.find((b) => b.token === "GPTBot");
  const claude = evals.find((b) => b.token === "Claude-SearchBot");

  assert.equal(oai?.status, "allowed");
  assert.equal(pplx?.status, "allowed");
  assert.equal(gpt?.status, "blocked");
  assert.equal(claude?.status, "blocked"); // falls back to User-agent: * Disallow: /
});

test("renderScoreBadgeSvg emits clean valid SVG with sanitized domain", () => {
  const svg = renderScoreBadgeSvg("linear.app", 92, "A");
  assert.match(svg, /^<svg /);
  assert.match(svg, /92\/100 · A/);
  assert.match(svg, /#0D7A5F/);
});
