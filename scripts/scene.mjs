// Home background: Phil's casino bar photo (Canva AI, full size in the project files: sin-alma-store/sinners-cup/casino-bar-source.png; web copies public/img/home-bar*.webp) plus a neon flamingo in brand pink
// that sits in the empty acrylic box on the bar and flickers. The overlay uses the photo's own pixel grid
// (2720 x 1536), so both layers line up when they are cropped the same way (object-fit: cover, same position).
//   node scripts/scene.mjs  ->  public/img/home-flamingo.svg
import { writeFileSync } from "node:fs";

const W = 2720, H = 1536;
const PINK = "#fc048c";
// Flamingo drawn in a 100 x 180 box (feet at the bottom), then placed into the acrylic box on the bar.
const S = 1.62, X = 412, Y = 592;

const tubes = [
  // body + tail
  "M28 92 C20 78 34 64 56 66 C74 68 84 78 80 90 C76 100 60 104 46 102 C38 101 32 98 28 92",
  "M28 92 L12 99 L26 99 L16 106 L32 99",
  // wing
  "M38 82 C50 74 64 78 74 88",
  // S-neck up to the head
  "M74 72 C84 60 74 48 64 40 C54 31 56 15 67 12 C75 10 81 16 80 22",
  // head + hooked beak
  "M80 22 C86 22 90 28 88 35 C86 31 82 29 77 29",
  // legs: one straight, one bent up
  "M53 102 L53 178",
  "M61 101 L64 136 L49 127",
  // feet
  "M45 178 L61 178",
];
const d = tubes.join(" ");

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
  <defs>
    <filter id="wide" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="22"/></filter>
    <filter id="mid" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="7"/></filter>
    <radialGradient id="spill" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="${PINK}" stop-opacity=".55"/><stop offset="1" stop-color="${PINK}" stop-opacity="0"/></radialGradient>
    <style>
      .neon { animation: flicker 5.5s linear infinite; }
      .spill { animation: flicker 5.5s linear infinite; mix-blend-mode: screen; }
      @keyframes flicker {
        0%, 18%, 22%, 25%, 53%, 57%, 100% { opacity: 1; }
        20%, 24% { opacity: .25; }
        55% { opacity: .5; }
        70% { opacity: .92; }
        71% { opacity: .35; }
        72% { opacity: 1; }
      }
      @media (prefers-reduced-motion: reduce) { .neon, .spill { animation: none; } }
    </style>
  </defs>
  <!-- pink light spilling onto the bar top and the acrylic -->
  <ellipse class="spill" cx="510" cy="880" rx="330" ry="70" fill="url(#spill)"/>
  <ellipse class="spill" cx="500" cy="760" rx="240" ry="200" fill="url(#spill)" opacity=".45"/>
  <g class="neon" transform="translate(${X} ${Y}) scale(${S})" fill="none" stroke-linecap="round" stroke-linejoin="round">
    <path d="${d}" stroke="${PINK}" stroke-width="10" filter="url(#wide)" opacity=".9"/>
    <path d="${d}" stroke="${PINK}" stroke-width="5" filter="url(#mid)"/>
    <path d="${d}" stroke="${PINK}" stroke-width="3.2"/>
    <path d="${d}" stroke="#ffd6ee" stroke-width="1.2" opacity=".95"/>
    <circle cx="71" cy="17" r="1.8" fill="#ffd6ee"/>
  </g>
</svg>
`;
writeFileSync(new URL("../public/img/home-flamingo.svg", import.meta.url), svg);
console.log("scene overlay written");
