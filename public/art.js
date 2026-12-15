// Sinner's Cup art: 80s Miami neon motifs (palms, sunset, flamingo, cocktail) and the playing cards.
// Pure functions that return SVG markup. Used by the app (cards, cup) and by scripts/logo.mjs (logo).
// Colors: brand pink #fc048c, brand accent blue #00e0ff, black #121212.

export const PINK = "#fc048c";
export const BLUE = "#00e0ff";
export const INK = "#0b0b10";

const r1 = (n) => Math.round(n * 10) / 10;

// Seeded random so a palm always looks the same.
function rng(seed) {
  let x = seed * 9301 + 49297;
  return () => ((x = (x * 9301 + 49297) % 233280) / 233280);
}

// Palm tree silhouette, base at (x, y), height h, leaning `lean` (-1..1). Feathery fronds made of leaflets.
export function palm(x, y, h, { lean = 0.25, color = BLUE, seed = 1, fronds = 8 } = {}) {
  const rand = rng(seed);
  const topX = x + lean * h * 0.45, topY = y - h;
  const midX = x + lean * h * 0.05, midY = y - h * 0.5;
  const w0 = h * 0.045, w1 = h * 0.022;
  // Tapered, slightly curved trunk with ring marks.
  let out = `<path d="M${r1(x - w0)} ${r1(y)} Q${r1(midX - w0 * 0.8)} ${r1(midY)} ${r1(topX - w1)} ${r1(topY)} L${r1(topX + w1)} ${r1(topY)} Q${r1(midX + w0 * 0.8)} ${r1(midY)} ${r1(x + w0)} ${r1(y)}Z" fill="${color}"/>`;
  let rings = "";
  for (let i = 1; i < 14; i++) {
    const t = i / 14, it = 1 - t;
    const cx = it * it * x + 2 * it * t * midX + t * t * topX, cy = it * it * y + 2 * it * t * midY + t * t * topY;
    const w = w0 + (w1 - w0) * t;
    rings += `M${r1(cx - w)} ${r1(cy)} l${r1(w * 2)} ${r1(-w * 0.35)}`;
  }
  out += `<path d="${rings}" stroke="${INK}" stroke-width="${r1(h * 0.006)}" opacity=".55" fill="none"/>`;
  // Fronds: a curved spine with leaflets hanging off both sides.
  let leaf = "";
  for (let f = 0; f < fronds; f++) {
    const ang = -Math.PI / 2 + (f / (fronds - 1) - 0.5) * Math.PI * 1.55 + (rand() - 0.5) * 0.25 + lean * 0.3;
    const len = h * (0.42 + rand() * 0.16);
    const droop = h * (0.16 + rand() * 0.12) * (Math.abs(Math.cos(ang)) + 0.25);
    const ex = topX + Math.cos(ang) * len, ey = topY + Math.sin(ang) * len * 0.55 + droop;
    const cx = topX + Math.cos(ang) * len * 0.55, cy = topY + Math.sin(ang) * len * 0.7 - h * 0.06;
    leaf += `<path d="M${r1(topX)} ${r1(topY)} Q${r1(cx)} ${r1(cy)} ${r1(ex)} ${r1(ey)}" stroke="${color}" stroke-width="${r1(h * 0.012)}" fill="none" stroke-linecap="round"/>`;
    let lets = "";
    const n = 16;
    for (let i = 2; i <= n; i++) {
      const t = i / n, it = 1 - t;
      const px = it * it * topX + 2 * it * t * cx + t * t * ex, py = it * it * topY + 2 * it * t * cy + t * t * ey;
      const dx = 2 * it * (cx - topX) + 2 * t * (ex - cx), dy = 2 * it * (cy - topY) + 2 * t * (ey - cy);
      const dl = Math.hypot(dx, dy) || 1;
      const nx = -dy / dl, ny = dx / dl;
      const L = h * 0.11 * Math.sin(Math.PI * Math.min(1, t * 1.15)) + h * 0.015;
      for (const side of [1, -1]) {
        // leaflets point outwards and hang down
        const lx = px + (nx * side * 0.75 + dx / dl * 0.55) * L, ly = py + (ny * side * 0.75 + dy / dl * 0.55) * L + L * 0.55;
        lets += `M${r1(px)} ${r1(py)} L${r1(lx)} ${r1(ly)}`;
      }
    }
    leaf += `<path d="${lets}" stroke="${color}" stroke-width="${r1(h * 0.011)}" stroke-linecap="round" fill="none"/>`;
  }
  // coconuts
  leaf += `<circle cx="${r1(topX - h * 0.02)}" cy="${r1(topY + h * 0.03)}" r="${r1(h * 0.022)}" fill="${color}"/><circle cx="${r1(topX + h * 0.022)}" cy="${r1(topY + h * 0.028)}" r="${r1(h * 0.02)}" fill="${color}"/>`;
  return `<g>${out}${leaf}</g>`;
}

// Sunset disc with the classic horizontal cut stripes in the lower half.
export function sunset(cx, cy, r, { id = "sun", top = "#ffd0ec", bottom = PINK, stripes = 7, bg = INK } = {}) {
  let cuts = "";
  for (let i = 0; i < stripes; i++) {
    const t = i / stripes;
    const y = cy + r * (0.05 + t * 0.95);
    const hgt = r * (0.025 + t * 0.07);
    cuts += `<rect x="${r1(cx - r - 2)}" y="${r1(y)}" width="${r1(2 * r + 4)}" height="${r1(hgt)}" fill="${bg}"/>`;
  }
  return `<defs><linearGradient id="${id}-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset=".55" stop-color="#ff63bd"/><stop offset="1" stop-color="${bottom}"/></linearGradient>
  <clipPath id="${id}-c"><circle cx="${cx}" cy="${cy}" r="${r}"/></clipPath></defs>
  <g clip-path="url(#${id}-c)"><rect x="${cx - r}" y="${cy - r}" width="${2 * r}" height="${2 * r}" fill="url(#${id}-g)"/>${cuts}</g>`;
}

// Standing flamingo silhouette, feet at (x, y), height h. dir 1 = facing right.
export function flamingo(x, y, h, { color = PINK, dir = 1, stroke = null } = {}) {
  const s = h / 100;
  const st = stroke ? ` stroke="${stroke}" stroke-width="${r1(2.2 / s)}" stroke-linejoin="round"` : "";
  return `<g transform="translate(${r1(x)} ${r1(y)}) scale(${r1(s * dir * 100) / 100} ${r1(s * 100) / 100})">
    <path d="M-2 0 L-1 -38 M3 0 L1 -24 L9 -34" stroke="${color}" stroke-width="1.8" fill="none" stroke-linecap="round"/>
    <path d="M-16 -46 C-22 -58 -10 -68 6 -64 C16 -62 22 -54 18 -46 C14 -40 2 -36 -8 -38 C-14 -40 -18 -42 -24 -40 C-20 -44 -18 -44 -16 -46Z" fill="${color}"${st}/>
    <path d="M14 -58 C20 -70 10 -78 10 -88 C10 -96 18 -100 23 -96 C26 -94 26 -90 24 -88" stroke="${color}" stroke-width="4.2" fill="none" stroke-linecap="round"/>
    <path d="M22 -97 C27 -99 31 -96 31 -92 L29 -88 C28 -91 26 -92 23 -91Z" fill="${color}"/>
    <path d="M29 -91 L33 -86 L30 -85Z" fill="${INK}"/>
  </g>`;
}

// Cocktail coupe (the Sinner's Cup), base center at (x, y), height h, filled `fill` (0..1) with layered colors.
export function coupe(x, y, h, { layers = [], rim = BLUE, glow = true, id = "cup" } = {}) {
  const w = h * 0.62;
  const bowlTop = y - h, bowlBot = y - h * 0.62;
  const bowl = `M${r1(x - w)} ${r1(bowlTop)} Q${r1(x - w * 0.9)} ${r1(bowlBot)} ${r1(x)} ${r1(bowlBot)} Q${r1(x + w * 0.9)} ${r1(bowlBot)} ${r1(x + w)} ${r1(bowlTop)}Z`;
  let liquid = "";
  const n = layers.length;
  if (n) {
    const depth = bowlBot - bowlTop;
    const per = (depth * 0.9) / 4;
    let yb = bowlBot;
    layers.forEach((c, i) => {
      const yt = yb - per;
      liquid += `<rect x="${r1(x - w)}" y="${r1(yt - (i === n - 1 ? 0 : 1))}" width="${r1(2 * w)}" height="${r1(per + 2)}" fill="${c}" class="cup__layer" style="animation-delay:${i * 0.12}s"/>`;
      yb = yt;
    });
  }
  const g = glow ? `filter="url(#${id}-glow)"` : "";
  return `<defs><clipPath id="${id}-clip"><path d="${bowl}"/></clipPath>
    <filter id="${id}-glow" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="${r1(h * 0.02)}" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
    <g clip-path="url(#${id}-clip)">${liquid}</g>
    <g ${g} fill="none" stroke="${rim}" stroke-width="${r1(h * 0.028)}" stroke-linecap="round" stroke-linejoin="round">
      <path d="${bowl}"/>
      <path d="M${r1(x)} ${r1(bowlBot)} L${r1(x)} ${r1(y - h * 0.06)}"/>
      <path d="M${r1(x - w * 0.55)} ${r1(y)} Q${r1(x)} ${r1(y - h * 0.08)} ${r1(x + w * 0.55)} ${r1(y)}Z"/>
    </g>`;
}

// ---- playing cards -------------------------------------------------------------------------
const SUIT_PATHS = {
  h: "M0 9 C-9 1 -12 -3 -12 -7 C-12 -12 -6 -14 0 -8 C6 -14 12 -12 12 -7 C12 -3 9 1 0 9Z",
  d: "M0 -12 L9 0 L0 12 L-9 0Z",
  s: "M0 -12 C6 -5 12 -2 12 3 C12 8 6 9 2 5 L4 11 L-4 11 L-2 5 C-6 9 -12 8 -12 3 C-12 -2 -6 -5 0 -12Z",
  c: "M-5.2 -6.5 a5.2 5.2 0 1 0 10.4 0 a5.2 5.2 0 1 0 -10.4 0Z M-11.4 1.5 a5.2 5.2 0 1 0 10.4 0 a5.2 5.2 0 1 0 -10.4 0Z M1 1.5 a5.2 5.2 0 1 0 10.4 0 a5.2 5.2 0 1 0 -10.4 0Z M-1.6 1 L-3.6 11 L3.6 11 L1.6 1Z",
};
export const suitColor = (s) => (s === "h" || s === "d" ? PINK : BLUE);
export function suitIcon(s, x, y, size) {
  const k = size / 24;
  return `<path d="${SUIT_PATHS[s]}" transform="translate(${r1(x)} ${r1(y)}) scale(${r1(k * 100) / 100})" fill="${suitColor(s)}"/>`;
}

// Card face, viewBox 250 x 350. rank like "K", name like "Sinner's Cup".
export function cardFace({ r, s }, name, { id = "c" + Math.random().toString(36).slice(2, 7) } = {}) {
  const col = suitColor(s);
  const other = col === PINK ? BLUE : PINK;
  const big = r.length > 1 ? 62 : 76;
  const label = name.toUpperCase();
  const lsize = label.length > 12 ? 10 : label.length > 9 ? 11.5 : 13;
  return `<svg viewBox="0 0 250 350" xmlns="http://www.w3.org/2000/svg" class="pcard__svg" role="img" aria-label="${r} ${name}">
  <defs><filter id="${id}-n" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="2.4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
  <clipPath id="${id}-card"><rect x="6" y="6" width="238" height="338" rx="16"/></clipPath>
  <linearGradient id="${id}-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#14051a"/><stop offset=".7" stop-color="#2a0730"/><stop offset="1" stop-color="#0b0b10"/></linearGradient></defs>
  <rect x="2" y="2" width="246" height="346" rx="19" fill="${INK}"/>
  <g clip-path="url(#${id}-card)">
    <rect x="0" y="0" width="250" height="350" fill="url(#${id}-sky)"/>
    ${sunset(125, 178, 60, { id: id + "-sun", bg: "#1a0620" })}
    <g opacity=".95">${palm(42, 248, 118, { lean: 0.3, seed: 3, color: BLUE, fronds: 7 })}${palm(212, 248, 100, { lean: -0.35, seed: 7, color: BLUE, fronds: 7 })}</g>
    <g stroke="${other}" stroke-width="1.4" opacity=".55">${[0, 1, 2, 3, 4].map((i) => `<line x1="0" y1="${246 + i * i * 4}" x2="250" y2="${246 + i * i * 4}"/>`).join("")}${[-3, -2, -1, 0, 1, 2, 3].map((i) => `<line x1="${125 + i * 14}" y1="246" x2="${125 + i * 60}" y2="350"/>`).join("")}</g>
    <rect x="0" y="236" width="250" height="10" fill="${INK}" opacity=".8"/>
  </g>
  <rect x="9" y="9" width="232" height="332" rx="14" fill="none" stroke="${col}" stroke-width="3" filter="url(#${id}-n)"/>
  <text x="125" y="104" text-anchor="middle" font-family="SC Deco, Michroma, sans-serif" font-size="${big}" fill="${col}" filter="url(#${id}-n)" letter-spacing="2">${r}</text>
  <rect x="44" y="284" width="162" height="30" fill="${col === PINK ? BLUE : PINK}"/>
  <text x="125" y="304.5" text-anchor="middle" font-family="SC Deco, Michroma, sans-serif" font-size="${lsize}" fill="${INK}" letter-spacing="1.5">${label.replace(/&/g, "&amp;")}</text>
  <text x="24" y="46" text-anchor="middle" font-family="SC Deco, Michroma, sans-serif" font-size="22" fill="${col}">${r}</text>
  ${suitIcon(s, 24, 66, 18)}
  <g transform="rotate(180 125 175)"><text x="24" y="46" text-anchor="middle" font-family="SC Deco, Michroma, sans-serif" font-size="22" fill="${col}">${r}</text>${suitIcon(s, 24, 66, 18)}</g>
</svg>`;
}

// Card back, viewBox 250 x 350: neon diamond lattice with a sunset badge.
export function cardBack({ id = "b" + Math.random().toString(36).slice(2, 7) } = {}) {
  let lattice = "";
  for (let i = -8; i <= 16; i++) lattice += `<line x1="${i * 26}" y1="0" x2="${i * 26 + 350}" y2="350"/><line x1="${i * 26}" y1="350" x2="${i * 26 + 350}" y2="0"/>`;
  return `<svg viewBox="0 0 250 350" xmlns="http://www.w3.org/2000/svg" class="pcard__svg" aria-hidden="true">
  <defs><clipPath id="${id}-c"><rect x="14" y="14" width="222" height="322" rx="10"/></clipPath>
  <filter id="${id}-n" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="2.4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
  <rect x="2" y="2" width="246" height="346" rx="19" fill="${INK}"/>
  <rect x="9" y="9" width="232" height="332" rx="14" fill="none" stroke="${PINK}" stroke-width="3" filter="url(#${id}-n)"/>
  <g clip-path="url(#${id}-c)"><rect x="0" y="0" width="250" height="350" fill="#16061c"/><g stroke="${PINK}" stroke-width="1.2" opacity=".45">${lattice}</g></g>
  <circle cx="125" cy="175" r="62" fill="${INK}" stroke="${BLUE}" stroke-width="3" filter="url(#${id}-n)"/>
  ${sunset(125, 175, 52, { id: id + "-sun" })}
  ${coupe(125, 210, 70, { id: id + "-cup", rim: BLUE, layers: [] })}
</svg>`;
}
