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
