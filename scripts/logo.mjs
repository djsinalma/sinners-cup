// Builds the Sinner's Cup logo (80s Miami neon style, original artwork) into public/img/sinners-cup-logo.svg.
//   python3 scripts/logo/text-paths.py > scripts/logo/text-paths.json   (only when the words or fonts change)
//   node scripts/logo.mjs
// Fonts: Mr Dafoe (script) and Michroma (CUP), both SIL OFL, converted to paths so the SVG needs no font.
import { readFileSync, writeFileSync } from "node:fs";
import { flamingo, PINK, BLUE, INK } from "../public/art.js";

const T = JSON.parse(readFileSync(new URL("./logo/text-paths.json", import.meta.url), "utf8"));
const W = 640, H = 430;

// "Sinner's": scaled to ~560 px wide, slight upward slant.
const sb = T.script.bounds;
const sS = 560 / (sb[2] - sb[0]);
const sX = (W - (sb[2] - sb[0]) * sS) / 2 - sb[0] * sS;
const sY = 318;
// "CUP": pink letters in a blue block.
const cb = T.cup.bounds;
const cS = 66 / (cb[3] - cb[1]);
const cW = (cb[2] - cb[0]) * cS;
const cX = (W - cW) / 2 - cb[0] * cS;
const boxY = 330, boxH = 94;
const cY = boxY + boxH / 2 + 33;

// Coupe bowl: wide rim from x 168 to 472 at y 44, round bottom at y 172.
const BOWL = "M168 44 L472 44 C470 120 410 172 320 172 C230 172 170 120 168 44Z";
let STRIPES = "";
for (let i = 0; i < 6; i++) { const t = i / 6; const y = 92 + t * 78; STRIPES += `<rect x="150" y="${y.toFixed(1)}" width="340" height="${(4 + t * 8).toFixed(1)}" fill="${INK}"/>`; }
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Sinner's Cup">
  <defs>
    <filter id="glow" x="-20%" y="-40%" width="140%" height="180%"><feGaussianBlur stdDeviation="5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    <linearGradient id="ink" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff7ccb"/><stop offset=".5" stop-color="${PINK}"/><stop offset="1" stop-color="#c2006b"/></linearGradient>
    <path id="script" d="${T.script.d}"/>
  </defs>
  <defs>
    <linearGradient id="glass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd0ec"/><stop offset=".45" stop-color="#ff63bd"/><stop offset="1" stop-color="${PINK}"/></linearGradient>
    <clipPath id="bowl"><path d="${BOWL}"/></clipPath>
  </defs>
  <!-- the Sinner's Cup: a coupe in the striped sunset style -->
  <path d="${BOWL}" fill="url(#glass)"/>
  <g clip-path="url(#bowl)">${STRIPES}</g>
  <path d="M312 168 L328 168 L326 276 L314 276Z" fill="url(#glass)"/>
  <path d="M250 292 Q320 262 390 292 Z" fill="${PINK}"/>
  <rect x="250" y="290" width="140" height="6" rx="3" fill="${PINK}"/>
  <path d="M168 44 Q320 58 472 44" fill="none" stroke="${BLUE}" stroke-width="5" stroke-linecap="round"/>
  <path d="M206 70 Q232 120 290 150" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".55"/>
  <g transform="translate(430 30) rotate(18)"><rect x="-4" y="-2" width="8" height="120" rx="4" fill="${BLUE}" stroke="${INK}" stroke-width="2"/></g>
  <circle cx="444" cy="30" r="15" fill="${PINK}" stroke="${INK}" stroke-width="3"/><path d="M444 16 C450 4 462 0 470 2" stroke="${INK}" stroke-width="3" fill="none" stroke-linecap="round"/>
  <g transform="rotate(-6 320 ${sY - 30})">
    <use href="#script" transform="translate(${(sX + 6).toFixed(1)} ${sY + 7}) scale(${sS.toFixed(4)})" fill="${INK}"/>
    <use href="#script" transform="translate(${sX.toFixed(1)} ${sY}) scale(${sS.toFixed(4)})" fill="url(#ink)" stroke="${INK}" stroke-width="${(3 / sS).toFixed(2)}" paint-order="stroke" filter="url(#glow)"/>
    <use href="#script" transform="translate(${sX.toFixed(1)} ${sY}) scale(${sS.toFixed(4)})" fill="none" stroke="#ffd0ec" stroke-width="${(0.9 / sS).toFixed(2)}" opacity=".7"/>
  </g>
  <rect x="${((W - cW) / 2 - 34).toFixed(1)}" y="${boxY}" width="${(cW + 68).toFixed(1)}" height="${boxH}" fill="${BLUE}" stroke="${INK}" stroke-width="4"/>
  <path d="${T.cup.d}" transform="translate(${cX.toFixed(1)} ${cY.toFixed(1)}) scale(${cS.toFixed(4)})" fill="${PINK}" stroke="${PINK}" stroke-width="${(7 / cS).toFixed(2)}" stroke-linejoin="round"/>
  ${flamingo((W - cW) / 2 - 62, boxY + boxH, 92, { dir: 1, color: PINK, stroke: INK })}
  ${flamingo((W + cW) / 2 + 62, boxY + boxH, 92, { dir: -1, color: PINK, stroke: INK })}
  <path d="M600 92 l4 -11 l4 11 l11 4 l-11 4 l-4 11 l-4 -11 l-11 -4z" fill="#fff"/>
  <path d="M42 130 l3 -8 l3 8 l8 3 l-8 3 l-3 8 l-3 -8 l-8 -3z" fill="${BLUE}"/>
</svg>
`;
writeFileSync(new URL("../public/img/sinners-cup-logo.svg", import.meta.url), svg);
console.log("logo written", (svg.length / 1024).toFixed(1) + " KB");
