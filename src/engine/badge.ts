export function renderScoreBadgeSvg(domain: string, score: number | null, grade: string): string {
  const safeDomain = domain.replace(/[<>&"']/g, "").slice(0, 32);
  const label = "CitePulse AI Ready";
  const value = score === null ? "Unrated" : `${score}/100 · ${grade}`;

  const color =
    score === null
      ? "#57606A"
      : score >= 85
      ? "#0D7A5F"
      : score >= 68
      ? "#B45309"
      : "#C93B2B";

  const labelW = 122;
  const valueW = Math.max(82, value.length * 7.6 + 18);
  const totalW = Math.round(labelW + valueW);

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${totalW}" height="24" role="img" aria-label="${label} ${safeDomain}: ${value}">
  <title>${label} (${safeDomain}): ${value}</title>
  <rect width="${totalW}" height="24" rx="4" fill="#141619"/>
  <rect x="${labelW}" width="${Math.round(valueW)}" height="24" rx="0" fill="${color}"/>
  <rect x="${totalW - 4}" width="4" height="24" rx="4" fill="${color}"/>
  <rect x="${labelW}" width="1" height="24" fill="rgba(255,255,255,0.16)"/>
  <g fill="#FFFFFF" font-family="ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace" font-size="11" font-weight="600" text-anchor="middle">
    <text x="${Math.round(labelW / 2)}" y="16">${label}</text>
    <text x="${Math.round(labelW + valueW / 2)}" y="16">${value}</text>
  </g>
</svg>`;
}

export function renderOgCardSvg(domain: string, score: number, grade: string, subtitle: string): string {
  const safeDomain = domain.replace(/[<>&"']/g, "").slice(0, 42);
  const safeSub = subtitle.replace(/[<>&"']/g, "").slice(0, 76);
  const accent = score >= 85 ? "#0D7A5F" : score >= 68 ? "#B45309" : "#C93B2B";

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="#FAF9F6"/>
  <rect x="48" y="0" width="1" height="630" fill="#E4E2DB"/>
  <rect x="1151" y="0" width="1" height="630" fill="#E4E2DB"/>
  <rect x="48" y="96" width="1104" height="1" fill="#E4E2DB"/>
  <rect x="48" y="534" width="1104" height="1" fill="#E4E2DB"/>
  <circle cx="96" cy="52" r="7" fill="#0D7A5F"/>
  <text x="116" y="59" fill="#111315" font-family="Inter,-apple-system,sans-serif" font-size="22" font-weight="600">CitePulse</text>
  <text x="1108" y="57" fill="#646A75" font-family="ui-monospace,Menlo,monospace" font-size="15" text-anchor="end">AI SEARCH &amp; AGENT READINESS OBSERVATORY</text>
  <text x="96" y="180" fill="#646A75" font-family="ui-monospace,Menlo,monospace" font-size="18" letter-spacing="2">LIVE EDGE AUDIT REPORT</text>
  <text x="96" y="268" fill="#111315" font-family="Georgia,serif" font-size="74">${safeDomain}</text>
  <text x="96" y="330" fill="#525866" font-family="Inter,-apple-system,sans-serif" font-size="26">${safeSub}</text>
  <rect x="96" y="384" width="380" height="106" fill="#FFFFFF" stroke="#111315" stroke-width="1"/>
  <text x="124" y="420" fill="#646A75" font-family="ui-monospace,Menlo,monospace" font-size="15">READINESS SCORE</text>
  <text x="124" y="470" fill="#111315" font-family="ui-monospace,Menlo,monospace" font-size="46" font-weight="600">${score}/100</text>
  <circle cx="348" cy="454" r="7" fill="${accent}"/>
  <text x="366" y="463" fill="${accent}" font-family="ui-monospace,Menlo,monospace" font-size="26" font-weight="600">${grade}</text>
  <text x="96" y="586" fill="#646A75" font-family="ui-monospace,Menlo,monospace" font-size="16">citepulse.wyb-iiqe.workers.dev · 18 AI CRAWLERS · 5 PILLARS · CLOUDFLARE EDGE</text>
</svg>`;
}
