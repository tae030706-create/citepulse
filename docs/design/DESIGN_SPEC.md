# CitePulse Design Constitution — Swiss Technical Observatory

**Status: LOCKED.** `tokens.css` is the source of truth for values; `preview.html` is the reference composition. Changes to palette, type or layout grammar require an explicit design decision.

## 1. Principles
1. **Instrument, not brochure.** Evidence first: score, status code, rule that blocked.
2. **Rules, not boxes.** Structure comes from 1px hairlines and alignment.
3. **One ink, three signals.** Color only ever means status.
4. **Numbers are typeset.** Every figure is mono and tabular.

## 2. Palette
| Token | Hex | Use |
|---|---|---|
| `--paper` | `#FAF9F6` | Page canvas |
| `--panel` | `#FFFFFF` | Primary audit input and primary-offer column; row hover |
| `--rail` | `#E4E2DB` | All hairlines |
| `--ink` / `--rail-strong` | `#111315` | Text, CTA, table-head and command-bar rule |
| `--ink-hover` | `#262A30` | CTA hover |
| `--ink-2` | `#525866` | Secondary text |
| `--ink-3` | `#646A75` | Micro-labels, smallest text |
| `--ink-faint` | `#7C828D` | Placeholders and non-text marks only |
| `--pass` / tint | `#0D7A5F` / `#EDF7F4` | Ready, ALLOW, PASS |
| `--warn` / tint | `#B45309` / `#FEF7EC` | Partial, WARN |
| `--fail` / tint | `#C93B2B` / `#FDF2F0` | BLOCK, MISS |
| `--term-bg` / rail | `#111315` / `#2A2E34` | Fix-Pack terminal |
| `--term-ink` / dim | `#E6E4DE` / `#9BA1AC` | Code / comments |
| `--term-key` / str | `#7FD1B9` / `#E8C38A` | Syntax |

`--ink-3` is an addition to the benchmark palette: `#7C828D` on paper is below 4.5:1, too faint for 11px text.

## 3. Typography
Google Fonts: **Instrument Serif** (400, italic) · **Inter** (400/500/600) · **JetBrains Mono** (400/500). Fallbacks: Newsreader/Georgia, system sans (PingFang SC for 中文), ui-monospace.

| Role | Face | Size / line | Tracking |
|---|---|---|---|
| Display (Hero H1 only) | Instrument Serif 400 | clamp(40–72px) / 1.02 | -0.015em |
| H2 | Inter 600 | 32 (27 mobile) / 1.15 | -0.03em |
| H3 | Inter 600 | 16 | -0.01em |
| Body | Inter 400 | 15 / 1.55 | 0 |
| Small | Inter 400–500 | 13 | 0 |
| KPI | JetBrains Mono 500 | 40 (32 mobile) / 1.1 | -0.04em |
| Data / code | JetBrains Mono 400 | 12.5 / 1.75 | 0, `tabular-nums` |
| Micro-label | JetBrains Mono 500 caps | 11 / 1.4 | 0.08em |

Inputs are 16px to prevent iOS zoom. In Chinese UI, drop italic and letter-spacing on CJK text.

## 4. Spacing & geometry
- 4px base: `4 · 8 · 12 · 16 · 24 · 32 · 48 · 64`.
- Gutter 32px (16px ≤720). Section padding 48px; hero top 64px.
- Radius 2px on controls; 0 on sections and panels; circle only for the 6px dot.
- Controls ≥44px high (terminal Copy: 32px).

## 5. Grid rails
- `.frame`: max-width 1160px with continuous 1px left/right rails (removed ≤720).
- Each section ends with one full-width 1px rule (`.band`).
- Columns are separated by a single 1px border, never a gap between boxes.
- Breakpoints: ≤900 splits stack and KPIs go 2×2; ≤640 bot matrix is one column, table drops Bots and llms.txt.

## 6. Page order
Nav → Hero URL command bar → 4-column KPI strip → 5-pillar diagnostic + 18-bot matrix → Fix-Pack terminal → 25-startup leaderboard → Monetization + lead capture → Footer.

## 7. Components
- **Status:** 6px flat dot + mono word (`ALLOW BLOCK PASS WARN MISS`, grade). Never color alone.
- **Bot matrix:** name, evidence line (`HTTP 200`, `HTTP 403`, `robots.txt disallow`, `robots token`), status. Blocked rows get the fail tint. `Google-Extended` and `Applebot-Extended` are robots tokens, so never show an HTTP code for them.
- **Meters:** 2px line, semantic color.
- **Terminal:** Resend-style `#111315`; tabs `robots.txt | json-ld | llms.txt | waf-guide`; underline marks selection; arrow-key navigation; file path + Copy button. Free tier gets `robots.txt` in full. Pro files are truncated, and the full content must not be sent to the client (CSS blur is not a paywall).
- **Training vs. search bots:** generated robots policy labels training crawlers as the owner's choice.
- **Buttons:** solid ink primary, hairline ghost secondary; one primary per decision area.
- **Affiliate links:** one inline text link inside a failing pillar only.

## 8. Anti-patterns (forbidden)
- Card-in-card, floating card grids, drop shadows
- Rounded pills or badges, pill spam (the embeddable SVG shield badge is an external asset, kept monochrome + signal green)
- Purple/blue gradients, rainbow top strips, neon glows, glassmorphism
- Colorful icon stickers, emoji as icons
- Fake animations: counting-up scores, typing terminals, artificial scan delays
- Low-contrast grey-on-grey text
- Serif anywhere except the Hero H1
- Color used decoratively
- Proportional figures in data
- Invented scores presented as real audits
- Dead buttons or placeholder checkout links

## 9. Before shipping to production
- Preview figures are **sample data**, including all leaderboard scores for real domains. Replace with live API results before publishing.
- Pillar weights in the preview (30/25/20/15/10) and grade cut-offs (A+ 93, A 85, B 75, C 60, D 45) are placeholders; the auditor's scoring logic wins.
- Wire checkout URLs from `src/config/monetization.ts`; fall back to `POST /api/v1/leads`.
- EN / 中文 toggle is not in this preview; place it at the right end of the nav as plain mono text.
