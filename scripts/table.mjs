// In-game background: a retro casino poker table seen from above. Brand-pink felt (Phil) with grain, a gold printed
// "pay line" arc with the game's name, a padded leather rail with a pink neon trim along the screen edges.
//   node scripts/table.mjs  ->  public/img/table-felt.svg (the rail itself is CSS, so it hugs any screen size)
import { writeFileSync } from "node:fs";

const W = 1200, H = 1200;
const GOLD = "#121212"; // printed black ink on the pink felt
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" preserveAspectRatio="xMidYMid slice">
  <defs>
    <radialGradient id="felt" cx=".5" cy=".42" r=".75"><stop offset="0" stop-color="#fc048c"/><stop offset=".55" stop-color="#d0037a"/><stop offset="1" stop-color="#7a0248"/></radialGradient>
    <filter id="grain" x="0" y="0" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="3" seed="11" result="n"/>
      <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1.4 -0.55"/>
    </filter>
    <filter id="fibre" x="0" y="0" width="100%" height="100%">
      <feTurbulence type="turbulence" baseFrequency=".02 .9" numOctaves="2" seed="3" result="n"/>
      <feColorMatrix in="n" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 .6 -.3"/>
    </filter>
    <path id="arc" d="M240 820 A420 420 0 0 1 960 820"/>
    <path id="arc2" d="M330 830 A310 310 0 0 1 870 830"/>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#felt)"/>
  <rect width="${W}" height="${H}" filter="url(#grain)" opacity=".9"/>
  <rect width="${W}" height="${H}" filter="url(#fibre)" opacity=".05"/>
  <!-- printed pay lines and the house name, like an old casino layout -->
  <g fill="none" stroke="${GOLD}" opacity=".2">
    <path d="M200 860 A440 440 0 0 1 1000 860" stroke-width="3"/>
    <path d="M280 860 A360 360 0 0 1 920 860" stroke-width="1.5"/>
  </g>
  <g font-family="Didot, 'Bodoni 72', Georgia, serif" fill="${GOLD}" opacity=".22" letter-spacing="10" font-size="30" font-weight="700">
    <text text-anchor="middle"><textPath href="#arc" startOffset="50%">SINNER'S CUP · SIN IN PARADISE</textPath></text>
  </g>
  <g font-family="Didot, 'Bodoni 72', Georgia, serif" fill="${GOLD}" opacity=".18" letter-spacing="6" font-size="18">
    <text text-anchor="middle"><textPath href="#arc2" startOffset="50%">THE 4TH KING DRINKS THE CUP</textPath></text>
  </g>
</svg>
`;
writeFileSync(new URL("../public/img/table-felt.svg", import.meta.url), svg);
console.log("table felt written");
