// Centralized Monetization & Affiliate Configuration for CitePulse
// Morning 5-Minute Plug-in: Replace empty checkout URLs with your real Stripe Payment Links / Polar.sh / Gumroad URLs.
// Until replaced, every CTA gracefully routes to the built-in Cloudflare KV Lead & Waitlist Capture modal so ZERO intent is lost.

export interface AffiliateItem {
  id: string;
  pillar: "crawler" | "ssr" | "schema" | "citation" | "agent";
  name: string;
  tagline: string;
  whyRecommended: string;
  url: string;
  badge: string;
}

export const MONETIZATION_CONFIG = {
  brandName: "CitePulse",
  siteUrl: "https://citepulse.wyb-iiqe.workers.dev",
  repoUrl: "https://github.com/tae030706-create/citepulse",
  supportEmail: "wyubo8170@gmail.com",

  // 1) Primary Impulse Offer: $19 One-Time Full Fix-Pack + Competitor 3-Way Diff
  // Plug in your Stripe Payment Link, Polar.sh, or Gumroad URL here:
  fixPackPrice: "$19",
  fixPackCheckoutUrl: "https://buy.polar.sh/polar_cl_pWpUA1DaNppLKvbi5pTv0QCJCzkrhEhtndT4D3bVbMz",

  // 2) Recurring Offer: $29/mo Weekly Drift Monitor + Slack/Email Alerts
  monitorPrice: "$29/mo",
  monitorCheckoutUrl: "https://buy.polar.sh/polar_cl_KfAPbgVNLGNUwtd1ukZhhTHptQyjf3IXxPP6D0oKaZv",

  // 3) High-Ticket B2B Agency Offer: $299 Done-For-You GEO & Edge Setup
  dfyPrice: "$299",
  dfyBookingUrl: "", // e.g. "https://cal.com/..." or Stripe link

  // Valid promo/pro unlock keys (comma-separated in KV or env, plus launch preview key for owner verification)
  demoUnlockHint: "Paste your license key from checkout receipt to unlock full downloadable bundle immediately.",

  // 4) Contextual High-CPC Affiliates (shown ONLY when the matching audit pillar scores < 80)
  // Replace URLs with your affiliate referral links whenever approved.
  affiliates: [
    {
      id: "cloudflare-workers",
      pillar: "crawler",
      name: "Cloudflare Workers & Bot Rules",
      tagline: "Allow verified AI search bots while blocking scrapers at the edge",
      whyRecommended: "Detected AI crawler restriction or WAF challenge mismatch.",
      url: "https://www.cloudflare.com/developer-platform/workers/",
      badge: "Edge Infrastructure"
    },
    {
      id: "vercel-ssr",
      pillar: "ssr",
      name: "Vercel / Astro Edge SSR",
      tagline: "Ship pre-rendered HTML so AI search fetchers see 100% of your copy",
      whyRecommended: "Low server-rendered word density or client-side SPA shell detected.",
      url: "https://vercel.com/",
      badge: "SSR Migration"
    },
    {
      id: "ahrefs-geo",
      pillar: "schema",
      name: "Ahrefs Brand & AI Visibility",
      tagline: "Track citations, backlinks, and entity authority across AI Overviews",
      whyRecommended: "Missing structured entity JSON-LD or weak citation graph.",
      url: "https://ahrefs.com/",
      badge: "SEO & Entity"
    },
    {
      id: "framer-sites",
      pillar: "citation",
      name: "Framer High-Speed Marketing Sites",
      tagline: "Semantic SSR pages with built-in JSON-LD and sub-second TTFB",
      whyRecommended: "Heading hierarchy and quotable answer structure need tightening.",
      url: "https://www.framer.com/",
      badge: "Landing Page"
    }
  ] as AffiliateItem[]
};
