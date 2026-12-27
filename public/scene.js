// The living start photo of Sinner's Cup (kit/backdrop.js): the casino bar.
// Candles, glasses and slot machines light up near the pointer, a tap throws cards, the slots pay out, the neon flamingo buzzes.
const SUITS = ["♥", "♠", "♦", "♣"], RANKS = ["A", "K", "Q", "J", "10", "7"];
const SLOTS = [1037, 1064, 1099, 1134, 1172, 1208];
let bird = null, jackpot = 0;

function cards(s, x, y, n = 7) {
  const [px, py] = s.at(x, y);
  for (let i = 0; i < (s.calm ? 3 : n); i++) {
    const a = -Math.PI / 2 + (i / (n - 1) - 0.5) * 2.1, v = s.rnd(48, 74), suit = s.pick(SUITS);
    s.add({ x: px, y: py, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 82, drag: 0.7, life: s.rnd(1.5, 2.1), size: 3.3, rot: a + Math.PI / 2, vr: s.rnd(-3.5, 3.5), suit, rank: s.pick(RANKS), flip: s.rnd(5, 9), w: s.rnd(0, 6),
      draw(g, p, f, u) {
        const c = Math.cos(p.age * p.flip + p.w), h = p.size * u * 2, w = h * 0.7, red = p.suit === "♥" || p.suit === "♦"; g.rotate(p.rot); g.scale(Math.max(0.05, Math.abs(c)), 1); g.globalAlpha = Math.min(1, f * 4);
        g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, h * 0.09); g.fillStyle = c > 0 ? "#fdf6fa" : "#fc048c"; g.fill();
        if (c > 0) { g.fillStyle = red ? "#fc048c" : "#1b0d18"; g.textAlign = "center"; g.textBaseline = "middle"; g.font = `700 ${h * 0.44}px sans-serif`; g.fillText(p.suit, 0, h * 0.08); g.font = `800 ${h * 0.18}px sans-serif`; g.fillText(p.rank, -w * 0.3, -h * 0.36); }
        else { g.strokeStyle = "rgba(255,255,255,.75)"; g.lineWidth = h * 0.025; g.beginPath(); g.roundRect(-w * 0.4, -h * 0.43, w * 0.8, h * 0.86, h * 0.05); g.stroke(); g.fillStyle = "#fff"; g.textAlign = "center"; g.textBaseline = "middle"; g.font = `800 ${h * 0.24}px sans-serif`; g.fillText("SA", 0, 0); }
      } });
  }
}

function coin(s, x, y) {
  s.add({ x, y, vx: s.rnd(-26, 14), vy: s.rnd(-52, -22), g: 105, drag: 0.3, life: s.rnd(1, 1.6), size: s.rnd(0.8, 1.2), w: s.rnd(0, 6),
    draw(g, p, f, u) { const r = p.size * u, c = Math.cos(p.age * 12 + p.w); g.scale(Math.max(0.12, Math.abs(c)), 1); g.globalAlpha = Math.min(1, f * 4); g.fillStyle = c > 0 ? "#ffd76a" : "#e09a2c"; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.strokeStyle = "#fff1b8"; g.lineWidth = r * 0.18; g.stroke(); } });
}

// The flamingo of the neon sign, legs apart so they can dance.
const BIRD = new Path2D("M28 92 C20 78 34 64 56 66 C74 68 84 78 80 90 C76 100 60 104 46 102 C38 101 32 98 28 92 M28 92 L12 99 L26 99 L16 106 L32 99 M38 82 C50 74 64 78 74 88 M74 72 C84 60 74 48 64 40 C54 31 56 15 67 12 C75 10 81 16 80 22 M80 22 C86 22 90 28 88 35 C86 31 82 29 77 29");
const LEGS = [new Path2D("M53 102 L53 178 M45 178 L61 178 M61 101 L64 136 L49 127"), new Path2D("M61 102 L61 178 M53 178 L69 178 M53 101 L47 136 L64 129")];

export default {
  torch: { color: [255, 130, 205], size: 0.25, power: 0.85 },
  photos: {
    "home-bar": {
      eggs: [[0.12, 0.29, 0.05], [0.25, 0.09, 0.04]], // the champagne glasses on the lower shelf, on phones the palm above the shelves
      lamps: [[31, 122], [291, 154], [32, 240], [291, 246], [20, 333], [365, 320], [467, 315]].map(([x, y]) => ({ x: x / 1280, y: y / 720, r: 0.022, c: [255, 170, 95], kind: "candle" }))
        .concat(SLOTS.map((x) => ({ x: x / 1280, y: 0.37, r: 0.034, c: [255, 90, 190], kind: "slot" })), { x: 0.969, y: 0.05, r: 0.055, c: [255, 190, 230], kind: "chandelier" }, { x: 0.184, y: 0.45, r: 0.085, c: [252, 4, 140], kind: "bird" }),
    },
  },
  sounds: { conga: (t, k) => { [0, 0.18, 0.36, 0.54, 0.63].forEach((d, i) => { k.blip("triangle", [330, 330, 392, 262, 262][i], t + d, 0.12, 0.2, 180); k.noise(t + d, 0.03, 0.2, 2400, 1200, 3); k.blip("triangle", [330, 330, 392, 262, 262][i], t + 0.9 + d, 0.12, 0.2, 180); }); }, jackpot: (t, k) => { for (let i = 0; i < 14; i++) k.blip("square", [1319, 1568, 2093][i % 3], t + i * 0.06, 0.05, 0.07); }, cards: (t, k) => { for (let i = 0; i < 6; i++) k.noise(t + i * 0.035, 0.03, 0.22, 2600, 1400, 3); } },
  tick(s, dt) {
    const p = s.ptr, slots = s.spec.lamps.filter((l) => l.kind === "slot"), l = s.spec.lamps.find((q) => q.kind === "bird");
    bird ||= s.root.querySelector(".bg__neon"); if (bird && l) bird.style.filter = `brightness(${(0.92 + l.level * 0.6).toFixed(2)})`;
    if (jackpot > 0) { jackpot -= dt; slots.forEach((q, i) => { if (Math.floor(jackpot * 11) % slots.length === i) q.hit = 1.2; }); if (!s.calm && Math.random() < 0.8) { const q = s.pick(slots); coin(s, ...s.at(q.x, q.y + 0.03)); } }
    // the glasses on the shelves catch the light
    if (p.on > 0.3 && p.x < 0.42 && p.y < 0.5 && Math.random() < 0.3) { const [x, y] = s.at(p.x + s.rnd(-0.07, 0.07), p.y + s.rnd(-0.08, 0.08)); s.add({ x, y, size: s.rnd(0.3, 0.8), life: s.rnd(0.15, 0.4), c: s.pick([[255, 220, 245], [160, 240, 255]]) }); }
  },
  // Easter egg: rest the pointer on the champagne glasses on the lower shelf. The neon flamingo calls its friends for a conga along the bar.
  egg: {
    life: 10, sound: "conga",
    draw(s, k) {
      const { g } = s, u = s.unit, [l, r] = s.span, to = Math.min(r, 0.8), way = to - l + 0.3;
      for (let i = 0; i < 6; i++) {
        const x = l - 0.05 + k * way * 1.15 - i * 0.052, barY = 0.625 - x * 0.19, edge = Math.max(0, Math.min(1, (x - l + 0.02) * 30, (0.8 - x) * 25)); if (edge <= 0) continue;
        const beat = s.t * 5 - i * 0.7, hop = Math.abs(Math.sin(beat)) * 1.1, [px, py] = s.at(x, barY - 0.03, 0.72), z = u * (0.105 - x * 0.035), c = i % 2 ? [0, 224, 255] : [252, 4, 140];
        s.glow(px, py - u * 9, u * 9, c, 0.22 * edge);
        g.save(); g.translate(px, py - hop * u); g.rotate(Math.sin(beat) * 0.13); g.scale(z, z); g.translate(-57, -178); g.globalCompositeOperation = "lighter"; g.lineCap = g.lineJoin = "round";
        for (const [w, a, col] of [[9, 0.25, c.join()], [4.4, 0.95, c.join()], [1.6, 0.95, "255,225,245"]]) { g.strokeStyle = `rgba(${col},${a * edge})`; g.lineWidth = w; g.stroke(BIRD); g.stroke(Math.sin(beat) > 0 ? LEGS[0] : LEGS[1]); }
        g.restore();
        if (Math.random() < 0.05) s.add({ x: px, y: py - u * 14, vx: s.rnd(-9, 9), vy: s.rnd(-16, -4), g: 20, size: s.rnd(0.4, 0.9), life: 0.9, c });
      }
    },
  },
  click(s, x, y) {
    if (x > 0.78 && x < 0.97 && y > 0.28 && y < 0.44) { jackpot = 1.8; return "jackpot"; }
    const l = s.lampAt(x, y, 1.3);
    if (l?.kind === "bird") { [0, 160, 260].forEach((t) => setTimeout(() => { l.hit = 1.6; }, t)); s.burst(x, y, 34, { speed: 40, colors: [[252, 4, 140], [255, 170, 220]] }); return "reveal"; }
    if (l?.kind === "candle") { l.off = l.off > 0 ? 0.01 : 3.5; return "tap"; }
    if (l) l.hit = 1.5;
    cards(s, x, y); return "cards";
  },
};
