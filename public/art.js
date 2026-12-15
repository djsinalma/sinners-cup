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

// Premium black deck: matte black stock with a fine grain, no printed border, foil-look ink.
// Pink foil = the traditional part (rank + suit), blue foil = the action (the card's name).
const STOCK = "#121114";
function stockDefs(id) {
  return `<filter id="${id}-grain" x="0" y="0" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency="1.4" numOctaves="2" seed="5" result="n"/>
      <feColorMatrix in="n" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 .9 -.38"/>
    </filter>
    <linearGradient id="${id}-sheen" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".09"/><stop offset=".35" stop-color="#fff" stop-opacity="0"/><stop offset=".7" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".35"/></linearGradient>
    <linearGradient id="${id}-pink" x1="0" y1="0" x2=".35" y2="1"><stop offset="0" stop-color="#ff9ad6"/><stop offset=".35" stop-color="${PINK}"/><stop offset=".55" stop-color="#ff5cb8"/><stop offset=".8" stop-color="#b8005f"/><stop offset="1" stop-color="#ff4faf"/></linearGradient>
    <linearGradient id="${id}-blue" x1="0" y1="0" x2=".35" y2="1"><stop offset="0" stop-color="#b9fbff"/><stop offset=".4" stop-color="${BLUE}"/><stop offset=".7" stop-color="#0098b8"/><stop offset="1" stop-color="#57eeff"/></linearGradient>
    <clipPath id="${id}-card"><rect x="0" y="0" width="250" height="350" rx="16"/></clipPath>`;
}
function stockFinish(id) {
  return `<g clip-path="url(#${id}-card)" pointer-events="none">
    <rect width="250" height="350" filter="url(#${id}-grain)" opacity=".22"/>
    <rect width="250" height="350" fill="url(#${id}-sheen)"/>
  </g>`;
}
const SERIF = "Didot, 'Bodoni 72', 'Playfair Display', Georgia, 'Times New Roman', serif";

// Card face, viewBox 250 x 350: pink foil corner indices, a small sunset + palms, the action name in blue foil.
export function cardFace({ r, s }, name, { id = "c" + Math.random().toString(36).slice(2, 7) } = {}) {
  const label = name.toUpperCase();
  const lsize = label.length > 12 ? 12.5 : label.length > 9 ? 14 : 16;
  const pink = `url(#${id}-pink)`;
  const corner = `<text x="27" y="46" text-anchor="middle" font-family="${SERIF}" font-weight="700" font-size="${r.length > 1 ? 30 : 36}" fill="${pink}" letter-spacing="-1.5">${r}</text>${suitIcon(s, 27, 66, 20).replace(/fill="[^"]+"/, `fill="${pink}"`)}`;
  return `<svg viewBox="0 0 250 350" xmlns="http://www.w3.org/2000/svg" class="pcard__svg" role="img" aria-label="${r} ${name}">
  <defs>${stockDefs(id)}<clipPath id="${id}-scene"><rect x="40" y="96" width="170" height="118"/></clipPath>
    <linearGradient id="${id}-fade" x1="0" y1="0" x2="0" y2="1"><stop offset=".75" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
    <mask id="${id}-m"><rect x="40" y="96" width="170" height="118" fill="url(#${id}-fade)"/></mask></defs>
  <rect width="250" height="350" rx="16" fill="${STOCK}"/>
  <g clip-path="url(#${id}-scene)" mask="url(#${id}-m)">
    ${sunset(125, 162, 40, { id: id + "-sun", bg: STOCK })}
    ${palm(76, 206, 74, { lean: 0.22, seed: 3, color: BLUE, fronds: 7 })}${palm(176, 206, 62, { lean: -0.26, seed: 7, color: BLUE, fronds: 7 })}
    <rect x="40" y="204" width="170" height="10" fill="${STOCK}"/>
  </g>
  <line x1="86" y1="232" x2="164" y2="232" stroke="url(#${id}-blue)" stroke-width="1" opacity=".7"/>
  <text x="125" y="258" text-anchor="middle" font-family="SC Deco, Michroma, sans-serif" font-size="${lsize}" fill="url(#${id}-blue)" letter-spacing="2">${label.replace(/&/g, "&amp;")}</text>
  ${corner}
  <g transform="rotate(180 125 175)">${corner}</g>
  ${stockFinish(id)}
</svg>`;
}

// Card back, viewBox 250 x 350: matte black with pink ridges (riffles), no border.
export function cardBack({ id = "b" + Math.random().toString(36).slice(2, 7) } = {}) {
  return `<svg viewBox="0 0 250 350" xmlns="http://www.w3.org/2000/svg" class="pcard__svg" aria-hidden="true">
  <defs>${stockDefs(id)}
    <pattern id="${id}-rib" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <rect width="12" height="12" fill="${STOCK}"/>
      <rect x="0" y="0" width="12" height="1.4" fill="${PINK}" opacity=".75"/>
      <rect x="0" y="6" width="6" height="1.4" fill="${PINK}" opacity=".45"/>
      <rect x="6" y="6" width="1.4" height="6" fill="${PINK}" opacity=".3"/>
    </pattern>
    <radialGradient id="${id}-vig" cx=".5" cy=".45" r=".75"><stop offset=".4" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".55"/></radialGradient>
  </defs>
  <rect width="250" height="350" rx="16" fill="${STOCK}"/>
  <g clip-path="url(#${id}-card)"><rect width="250" height="350" fill="url(#${id}-rib)"/><rect width="250" height="350" fill="url(#${id}-vig)"/></g>
  ${stockFinish(id)}
</svg>`;
}

// The logo's cocktail: a coupe filled with a sunset gradient and cut stripes. Centered at (cx, cy), radius-ish size r.
export function stripedCoupe(cx, cy, r, id = "sc") {
  const k = r / 152; // drawn at logo scale (bowl 304 wide), then scaled
  const T = (x, y) => `${(cx + (x - 320) * k).toFixed(1)} ${(cy + (y - 170) * k).toFixed(1)}`;
  const bowl = `M${T(168, 44)} L${T(472, 44)} C${T(470, 120)} ${T(410, 172)} ${T(320, 172)} C${T(230, 172)} ${T(170, 120)} ${T(168, 44)}Z`;
  let stripes = "";
  for (let i = 0; i < 6; i++) { const t = i / 6; const y = 92 + t * 78; stripes += `<rect x="${(cx - 160 * k).toFixed(1)}" y="${(cy + (y - 170) * k).toFixed(1)}" width="${(320 * k).toFixed(1)}" height="${((4 + t * 8) * k).toFixed(1)}" fill="${INK}"/>`; }
  return `<defs><linearGradient id="${id}-sg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd0ec"/><stop offset=".45" stop-color="#ff63bd"/><stop offset="1" stop-color="${PINK}"/></linearGradient><clipPath id="${id}-sb"><path d="${bowl}"/></clipPath></defs>
  <path d="${bowl}" fill="url(#${id}-sg)"/><g clip-path="url(#${id}-sb)">${stripes}</g>
  <path d="M${T(312, 168)} L${T(328, 168)} L${T(326, 276)} L${T(314, 276)}Z" fill="url(#${id}-sg)"/>
  <path d="M${T(250, 292)} Q${T(320, 262)} ${T(390, 292)} Z" fill="${PINK}"/>
  <path d="M${T(168, 44)} Q${T(320, 58)} ${T(472, 44)}" fill="none" stroke="${BLUE}" stroke-width="${(5 * k).toFixed(1)}" stroke-linecap="round"/>`;
}
