// Builds the Sinner's Cup logo (80s Miami neon style, original artwork) into public/img/sinners-cup-logo.svg.
//   python3 scripts/logo/text-paths.py > scripts/logo/text-paths.json   (only when the words or fonts change)
//   node scripts/logo.mjs
// Fonts: Mr Dafoe (script) and Michroma (CUP), both SIL OFL, converted to paths so the SVG needs no font.
import { readFileSync, writeFileSync } from "node:fs";
import { palm, sunset, flamingo, PINK, BLUE, INK } from "../public/art.js";

const T = JSON.parse(readFileSync(new URL("./logo/text-paths.json", import.meta.url), "utf8"));
const W = 640, H = 430;

// "Sinner's": scaled to ~560 px wide, slight upward slant.
const sb = T.script.bounds;
const sS = 560 / (sb[2] - sb[0]);
const sX = (W - (sb[2] - sb[0]) * sS) / 2 - sb[0] * sS;
const sY = 318;
// "CUP": pink letters in a blue block.
const cb = T.cup.bounds;
const cS = 58 / (cb[3] - cb[1]);
const cW = (cb[2] - cb[0]) * cS;
const cX = (W - cW) / 2 - cb[0] * cS;
const boxY = 334, boxH = 82;
const cY = boxY + boxH / 2 + 29;

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Sinner's Cup">
  <defs>
    <filter id="glow" x="-20%" y="-40%" width="140%" height="180%"><feGaussianBlur stdDeviation="5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    <linearGradient id="ink" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff7ccb"/><stop offset=".5" stop-color="${PINK}"/><stop offset="1" stop-color="#c2006b"/></linearGradient>
    <path id="script" d="${T.script.d}"/>
  </defs>
  ${sunset(320, 178, 128, { id: "logo-sun", bg: INK })}
  <rect x="${320 - 128}" y="292" width="256" height="18" fill="${INK}"/>
  ${palm(150, 312, 250, { lean: 0.32, seed: 4, color: BLUE, fronds: 9 })}
  ${palm(488, 312, 214, { lean: -0.36, seed: 11, color: BLUE, fronds: 8 })}
    <g transform="rotate(-6 320 ${sY - 30})">
    <use href="#script" transform="translate(${(sX + 6).toFixed(1)} ${sY + 7}) scale(${sS.toFixed(4)})" fill="${INK}"/>
    <use href="#script" transform="translate(${sX.toFixed(1)} ${sY}) scale(${sS.toFixed(4)})" fill="url(#ink)" stroke="${INK}" stroke-width="${(3 / sS).toFixed(2)}" paint-order="stroke" filter="url(#glow)"/>
    <use href="#script" transform="translate(${sX.toFixed(1)} ${sY}) scale(${sS.toFixed(4)})" fill="none" stroke="#ffd0ec" stroke-width="${(0.9 / sS).toFixed(2)}" opacity=".7"/>
  </g>
  <rect x="${((W - cW) / 2 - 34).toFixed(1)}" y="${boxY}" width="${(cW + 68).toFixed(1)}" height="${boxH}" fill="${BLUE}" stroke="${INK}" stroke-width="4"/>
  <path d="${T.cup.d}" transform="translate(${cX.toFixed(1)} ${cY.toFixed(1)}) scale(${cS.toFixed(4)})" fill="${PINK}" stroke="${PINK}" stroke-width="${(3.4 / cS).toFixed(2)}" stroke-linejoin="round"/>
  ${flamingo((W - cW) / 2 - 62, boxY + boxH, 92, { dir: 1, color: PINK, stroke: INK })}
  ${flamingo((W + cW) / 2 + 62, boxY + boxH, 92, { dir: -1, color: PINK, stroke: INK })}
  <path d="M600 92 l4 -11 l4 11 l11 4 l-11 4 l-4 11 l-4 -11 l-11 -4z" fill="#fff"/>
  <path d="M42 130 l3 -8 l3 8 l8 3 l-8 3 l-3 8 l-3 -8 l-8 -3z" fill="${BLUE}"/>
</svg>
`;
writeFileSync(new URL("../public/img/sinners-cup-logo.svg", import.meta.url), svg);
console.log("logo written", (svg.length / 1024).toFixed(1) + " KB");
