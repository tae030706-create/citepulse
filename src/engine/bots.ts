export type BotRole = "search" | "retrieval" | "training";

export interface AiBotSpec {
  id: string;
  token: string;
  owner: string;
  role: BotRole;
  description: string;
  criticalForCitations: boolean;
}

export const AI_BOTS: AiBotSpec[] = [
  // Primary AI Search & Live Retrieval Bots (Critical for ChatGPT/Perplexity/Claude/Google AI citations)
  {
    id: "oai-searchbot",
    token: "OAI-SearchBot",
    owner: "OpenAI",
    role: "search",
    description: "Indexes web pages for ChatGPT Search links & citations",
    criticalForCitations: true
  },
  {
    id: "chatgpt-user",
    token: "ChatGPT-User",
    owner: "OpenAI",
    role: "retrieval",
    description: "Live user-triggered browsing inside ChatGPT sessions",
    criticalForCitations: true
  },
  {
    id: "perplexitybot",
    token: "PerplexityBot",
    owner: "Perplexity",
    role: "search",
    description: "Primary index crawler powering Perplexity answer citations",
    criticalForCitations: true
  },
  {
    id: "perplexity-user",
    token: "Perplexity-User",
    owner: "Perplexity",
    role: "retrieval",
    description: "Real-time user retrieval fetcher for Perplexity answers",
    criticalForCitations: true
  },
  {
    id: "claude-searchbot",
    token: "Claude-SearchBot",
    owner: "Anthropic",
    role: "search",
    description: "Indexes web results surfaced in Claude Search",
    criticalForCitations: true
  },
  {
    id: "claude-user",
    token: "Claude-User",
    owner: "Anthropic",
    role: "retrieval",
    description: "Live URL fetcher when Claude users browse or cite pages",
    criticalForCitations: true
  },
  {
    id: "claudebot",
    token: "ClaudeBot",
    owner: "Anthropic",
    role: "training",
    description: "Anthropic web crawler (blocking may affect broad model recall)",
    criticalForCitations: false
  },
  {
    id: "gptbot",
    token: "GPTBot",
    owner: "OpenAI",
    role: "training",
    description: "OpenAI model training & knowledge corpus crawler",
    criticalForCitations: false
  },
  {
    id: "google-extended",
    token: "Google-Extended",
    owner: "Google",
    role: "training",
    description: "Controls Gemini & Vertex AI grounding usage",
    criticalForCitations: true
  },
  {
    id: "googlebot",
    token: "Googlebot",
    owner: "Google",
    role: "search",
    description: "Core Google Search & AI Overviews indexing crawler",
    criticalForCitations: true
  },
  {
    id: "applebot-extended",
    token: "Applebot-Extended",
    owner: "Apple",
    role: "training",
    description: "Apple Intelligence & Siri web synthesis usage control",
    criticalForCitations: false
  },
  {
    id: "duckassistbot",
    token: "DuckAssistBot",
    owner: "DuckDuckGo",
    role: "search",
    description: "DuckDuckGo AI Assist instant answers crawler",
    criticalForCitations: true
  },
  {
    id: "mistralai-user",
    token: "MistralAI-User",
    owner: "Mistral AI",
    role: "retrieval",
    description: "Le Chat real-time browsing & citation fetcher",
    criticalForCitations: true
  },
  {
    id: "meta-externalagent",
    token: "Meta-ExternalAgent",
    owner: "Meta",
    role: "retrieval",
    description: "Meta AI web indexing & live answer retrieval",
    criticalForCitations: false
  },
  {
    id: "amazonbot",
    token: "Amazonbot",
    owner: "Amazon",
    role: "search",
    description: "Alexa & Rufus product/web answer indexing",
    criticalForCitations: false
  },
  {
    id: "youbot",
    token: "YouBot",
    owner: "You.com",
    role: "search",
    description: "You.com AI search & research agent crawler",
    criticalForCitations: false
  },
  {
    id: "bytespider",
    token: "Bytespider",
    owner: "ByteDance",
    role: "training",
    description: "Doubao / ByteDance AI corpus crawler",
    criticalForCitations: false
  },
  {
    id: "ccbot",
    token: "CCBot",
    owner: "Common Crawl",
    role: "training",
    description: "Open Common Crawl dataset used by open-weight models",
    criticalForCitations: false
  }
];
