export interface SeedDomain {
  domain: string;
  category: string;
}

export const SEED_DOMAINS: SeedDomain[] = [
  { domain: "stripe.com", category: "Fintech" },
  { domain: "linear.app", category: "DevTools" },
  { domain: "vercel.com", category: "Cloud & Edge" },
  { domain: "cloudflare.com", category: "Cloud & Edge" },
  { domain: "supabase.com", category: "Database" },
  { domain: "anthropic.com", category: "AI Lab" },
  { domain: "openai.com", category: "AI Lab" },
  { domain: "perplexity.ai", category: "AI Search" },
  { domain: "cursor.com", category: "AI DevTools" },
  { domain: "resend.com", category: "DevTools" },
  { domain: "raycast.com", category: "Productivity" },
  { domain: "posthog.com", category: "Analytics" },
  { domain: "cal.com", category: "Scheduling" },
  { domain: "dub.co", category: "Marketing" },
  { domain: "elevenlabs.io", category: "AI Audio" },
  { domain: "huggingface.co", category: "AI Infra" },
  { domain: "replicate.com", category: "AI Infra" },
  { domain: "polar.sh", category: "Payments" },
  { domain: "gumroad.com", category: "Commerce" },
  { domain: "framer.com", category: "Design" },
  { domain: "webflow.com", category: "Design" },
  { domain: "notion.so", category: "Productivity" },
  { domain: "figma.com", category: "Design" },
  { domain: "shopify.com", category: "Commerce" },
  { domain: "sentry.io", category: "DevTools" }
];
