import { AI_BOTS, type AiBotSpec } from "./bots.ts";

export interface RobotsRule {
  type: "allow" | "disallow";
  path: string;
}

export interface RobotsGroup {
  agents: string[];
  rules: RobotsRule[];
}

export interface ParsedRobots {
  rawLength: number;
  groups: RobotsGroup[];
  sitemaps: string[];
  hasContentSignal: boolean;
  contentSignals: string[];
}

export interface BotAccessResult {
  id: string;
  token: string;
  owner: string;
  role: AiBotSpec["role"];
  criticalForCitations: boolean;
  status: "allowed" | "blocked" | "restricted";
  matchedAgent: string;
  matchedRule: string;
}

export function parseRobotsTxt(raw: string): ParsedRobots {
  const groups: RobotsGroup[] = [];
  const sitemaps: string[] = [];
  const contentSignals: string[] = [];

  let currentAgents: string[] = [];
  let currentRules: RobotsRule[] = [];
  let seenRuleInGroup = false;

  const flush = () => {
    if (currentAgents.length > 0) {
      groups.push({ agents: [...currentAgents], rules: [...currentRules] });
    }
    currentAgents = [];
    currentRules = [];
    seenRuleInGroup = false;
  };

  for (const rawLine of raw.split(/\r?\n/)) {
    const clean = rawLine.replace(/#.*$/, "").trim();
    if (!clean) continue;

    const colonIdx = clean.indexOf(":");
    if (colonIdx === -1) continue;

    const field = clean.slice(0, colonIdx).trim().toLowerCase();
    const value = clean.slice(colonIdx + 1).trim();

    if (field === "user-agent") {
      if (seenRuleInGroup) {
        flush();
      }
      if (value) currentAgents.push(value.toLowerCase());
    } else if (field === "disallow" || field === "allow") {
      if (currentAgents.length === 0) continue;
      seenRuleInGroup = true;
      currentRules.push({ type: field, path: value });
    } else if (field === "sitemap" && value) {
      sitemaps.push(value);
    } else if (field === "content-signal" && value) {
      contentSignals.push(value);
    }
  }
  flush();

  return {
    rawLength: raw.length,
    groups,
    sitemaps,
    hasContentSignal: contentSignals.length > 0,
    contentSignals
  };
}

function ruleMatchesRoot(pattern: string): boolean {
  if (pattern === "" || pattern === undefined) return false;
  if (pattern === "/" || pattern === "/*" || pattern === "*") return true;
  return false;
}

function evaluateGroupForRoot(rules: RobotsRule[]): { status: "allowed" | "blocked" | "restricted"; rule: string } {
  let bestAllowLen = -1;
  let bestDisallowLen = -1;
  let hasSubpathDisallow = false;

  for (const r of rules) {
    if (r.type === "disallow" && r.path === "") {
      // Empty Disallow means allow all per RFC 9309
      if (bestAllowLen < 0) bestAllowLen = 0;
      continue;
    }
    if (ruleMatchesRoot(r.path)) {
      const score = r.path.length;
      if (r.type === "allow" && score > bestAllowLen) bestAllowLen = score;
      if (r.type === "disallow" && score > bestDisallowLen) bestDisallowLen = score;
    } else if (r.type === "disallow" && r.path.startsWith("/")) {
      hasSubpathDisallow = true;
    }
  }

  if (bestDisallowLen > bestAllowLen) {
    return { status: "blocked", rule: "Disallow: /" };
  }
  if (hasSubpathDisallow) {
    return { status: "restricted", rule: "Partial path disallow (root allowed)" };
  }
  return { status: "allowed", rule: bestAllowLen > 0 ? "Explicit Allow: /" : "Default allow" };
}

export function evaluateAiBots(parsed: ParsedRobots | null): BotAccessResult[] {
  if (!parsed) {
    return AI_BOTS.map((bot) => ({
      id: bot.id,
      token: bot.token,
      owner: bot.owner,
      role: bot.role,
      criticalForCitations: bot.criticalForCitations,
      status: "allowed",
      matchedAgent: "(no robots.txt)",
      matchedRule: "Implicit allow"
    }));
  }

  return AI_BOTS.map((bot) => {
    const tokenLower = bot.token.toLowerCase();

    // RFC 9309: collect rules from exact token match first, else fallback to '*'
    const exactRules: RobotsRule[] = [];
    const wildcardRules: RobotsRule[] = [];

    for (const g of parsed.groups) {
      if (g.agents.some((a) => a === tokenLower)) {
        exactRules.push(...g.rules);
      } else if (g.agents.includes("*")) {
        wildcardRules.push(...g.rules);
      }
    }

    const useExact = exactRules.length > 0;
    const chosenRules = useExact ? exactRules : wildcardRules;
    const matchedAgent = useExact ? bot.token : wildcardRules.length > 0 ? "*" : "(unmatched)";

    if (chosenRules.length === 0) {
      return {
        id: bot.id,
        token: bot.token,
        owner: bot.owner,
        role: bot.role,
        criticalForCitations: bot.criticalForCitations,
        status: "allowed",
        matchedAgent,
        matchedRule: "Implicit allow"
      };
    }

    const evaluated = evaluateGroupForRoot(chosenRules);
    return {
      id: bot.id,
      token: bot.token,
      owner: bot.owner,
      role: bot.role,
      criticalForCitations: bot.criticalForCitations,
      status: evaluated.status,
      matchedAgent,
      matchedRule: evaluated.rule
    };
  });
}
