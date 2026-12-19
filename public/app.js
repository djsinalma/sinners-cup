// Sinner's Cup client. Vanilla JS, no build step. All game logic lives on the server;
// this file only renders state and sends player actions.

// Must match src/build.ts. A different server build makes the page reload itself.
const BUILD = "2026-12-19.2";

import * as Fx from "/fx.js?v=2026-12-19.2";
import * as Stage from "/stage.js?v=2026-12-19.2";
import * as Art from "/art.js?v=2026-12-19.2";
// Sin Radio lives on sinlash (one playlist for all three games).
Fx.setRadio("https://sinlash.sinalma-official.workers.dev/audio/radio.json");

const $app = document.getElementById("app");
const $toast = document.getElementById("toast");
const params = new URLSearchParams(location.search);
// When embedded in the shop, the theme passes the page URL so invite links point to the shop.
const SHARE_BASE = params.get("share") || location.origin + location.pathname;

let ws = null;
let state = null;
let session = null; // { code, pid, token, name }
let clockOffset = 0;
let screenKey = "";
let retry = 0;
let retryTimer = null;
let wantSocket = false;
let ui = { confettiGame: null };

// ---- helpers ------------------------------------------------------------------
function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === "class") el.className = v;
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (k === "html") el.innerHTML = v; // only ever used with static strings
    else el.setAttribute(k, v === true ? "" : v);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  return el;
}
const pad2 = (n) => String(n).padStart(2, "0");
const me = () => state?.players.find((p) => p.id === state.me);
const isHost = () => state && state.hostId === state.me;
const avatar = (p, size) => p.avatar
  ? h("img", { class: `avatar avatar--img${size ? " avatar--" + size : ""}`, src: avSrc(p.avatar), alt: "", "aria-hidden": "true" })
  : h("span", { class: `avatar c${p.color % 8}`, "aria-hidden": "true" }, (p.name || "?")[0].toUpperCase());

// Avatar art URL, versioned so phones never keep showing an old drawing.
function avSrc(id) { return `/img/avatars/${id}.webp?v=${BUILD}`; }
const CROWN_SVG = '<svg viewBox="0 0 24 18" aria-hidden="true"><path d="M2 16 L1 4 L7 9 L12 1 L17 9 L23 4 L22 16Z" fill="#ffd84a" stroke="#121212" stroke-width="1.6" stroke-linejoin="round"/><circle cx="12" cy="11" r="1.8" fill="#fc048c"/></svg>';
function crownIcon(cls = "") { const el = h("span", { class: `crown ${cls}` }); el.innerHTML = CROWN_SVG; return el; }
// Devil horns for the Biggest Sinner, a halo for the Saint.
const HORNS_SVG = '<svg viewBox="0 0 32 18" aria-hidden="true"><path d="M3 17 C2 9 4 3 9 1 C8 6 9 10 13 14Z" fill="#fc048c" stroke="#121212" stroke-width="1.6" stroke-linejoin="round"/><path d="M29 17 C30 9 28 3 23 1 C24 6 23 10 19 14Z" fill="#fc048c" stroke="#121212" stroke-width="1.6" stroke-linejoin="round"/></svg>';
const HALO_SVG = '<svg viewBox="0 0 32 14" aria-hidden="true"><ellipse cx="16" cy="7" rx="13" ry="4.5" fill="none" stroke="#121212" stroke-width="5"/><ellipse cx="16" cy="7" rx="13" ry="4.5" fill="none" stroke="#ffd84a" stroke-width="2.6"/></svg>';
function hornsIcon(cls = "") { const el = h("span", { class: `crown horns ${cls}` }); el.innerHTML = HORNS_SVG; return el; }
function haloIcon(cls = "") { const el = h("span", { class: `crown halo ${cls}` }); el.innerHTML = HALO_SVG; return el; }

// Character-select roster (art in /img/avatars, film renders, see scripts/avatars.mjs for ids).
const ROSTER = [
  {
    "id": "sin-alma",
    "name": "Sin Alma",
    "tag": "your idol's favorite dj. born to sin!",
    "crown": "king"
  },
  {
    "id": "fur-fifi",
    "name": "SixSeven",
    "tag": "Arrived Friday, leaves Tuesday",
    "crown": "queen"
  },
  {
    "id": "tracksuit-tobi",
    "name": "Parasexx",
    "tag": "Whistle at every drop",
    "crown": "king"
  },
  {
    "id": "kinky-karo",
    "name": "Kinky K",
    "tag": "Knows every darkroom by name, position and taste.",
    "crown": "queen"
  },
  {
    "id": "latex-lana",
    "name": "Latex Lana",
    "tag": "Dress code is a lifestyle",
    "crown": "queen"
  },
  {
    "id": "afterhours-andy",
    "name": "Afterhours Arti",
    "tag": "Still going, somehow",
    "crown": "king"
  },
  {
    "id": "wodka-willy",
    "name": "Wodka Willy",
    "tag": "Just one more round",
    "crown": "king"
  },
  {
    "id": "hinge-heidi",
    "name": "Hinge Heidi",
    "tag": "Swiping between sets",
    "crown": "queen"
  },
  {
    "id": "poly-pascal",
    "name": "Poly Pascal",
    "tag": "Brought his partner, her partner and their partner",
    "crown": "king"
  },
  {
    "id": "horny-hannah",
    "name": "Horny Hannah",
    "tag": "Already flirting with the bouncer",
    "crown": "queen"
  },
  {
    "id": "sidequest-simon",
    "name": "Sidequest Simon",
    "tag": "Went for a lighter, came back with a band",
    "crown": "king"
  },
  {
    "id": "promiscuous-phil",
    "name": "Promiscuous P",
    "tag": "Shirt off by the second drop",
    "crown": "king"
  },
  {
    "id": "acrobatic-anna",
    "name": "Acrobatic Anna",
    "tag": "Best moves, right behind the decks",
    "crown": "queen"
  },
  {
    "id": "rambling-rosalie",
    "name": "Rambling Rosalie",
    "tag": "Long story short... it's not short",
    "crown": "queen"
  },
  {
    "id": "ursa",
    "name": "Kuma",
    "tag": "Free hugs, all night long",
    "crown": "queen"
  },
  {
    "id": "vesper",
    "name": "Vesper",
    "tag": "Only comes out after dark",
    "crown": "queen"
  }
];


function toast(msg, ms = 2600) {
  $toast.textContent = msg;
  $toast.hidden = false;
  clearTimeout(toast.t);
  toast.t = setTimeout(() => ($toast.hidden = true), ms);
}

function saveSession() { if (session) localStorage.setItem("scup:" + session.code, JSON.stringify(session)); localStorage.setItem("scup:name", session?.name || ""); }
function loadSession(code) { try { return JSON.parse(localStorage.getItem("scup:" + code) || "null"); } catch { return null; } }

function send(msg) { if (ws?.readyState === 1) ws.send(JSON.stringify(msg)); else toast("Reconnecting…"); }

// ---- connection ---------------------------------------------------------------
function connect() {
  wantSocket = true;
  clearTimeout(retryTimer);
  if (ws && ws.readyState <= 1) { ws.onclose = null; ws.close(); }
  const proto = location.protocol === "https:" ? "wss" : "ws";
  ws = new WebSocket(`${proto}://${location.host}/api/rooms/${session.code}/ws`);
  ws.onopen = () => {
    retry = 0;
    ws.send(JSON.stringify(session.present ? { t: "present" } : { t: "join", name: session.name, pid: session.pid, token: session.token }));
  };
  ws.onmessage = (e) => {
    const msg = JSON.parse(e.data);
    if (msg.build && msg.build !== BUILD) {
      // Old page open in a tab: reload once to get the current game.
      const key = "scup:reloaded:" + msg.build;
      if (!sessionStorage.getItem(key)) { sessionStorage.setItem(key, "1"); location.reload(); return; }
    }
    if (msg.t === "welcome" && msg.screen) { /* Presentation Mode: nothing to remember */ }
    else if (msg.t === "welcome") { session.pid = msg.pid; session.token = msg.token; saveSession(); }
    else if (msg.t === "state") {
      clockOffset = msg.serverNow - Date.now();
      const prev = state;
      state = msg;
      if (state.screen) stageOnState(prev, state);
      render();
      fxOnState(prev, state);
    }
    else if (msg.t === "react") stageOnReact(msg);
    else if (msg.t === "error") {
      if (msg.code === "no_room" || msg.code === "full") { leave(); toast(msg.message, 4000); }
      else toast(msg.message);
    } else if (msg.t === "kicked") { leave(); toast("The host removed you from the room."); }
  };
  ws.onclose = (e) => {
    if (!wantSocket || e.code === 4404 || e.code === 4000 || e.code === 4410) return;
    retry++;
    retryTimer = setTimeout(connect, Math.min(8000, 500 * 2 ** retry));
  };
}

function leave() {
  wantSocket = false;
  ws?.close();
  if (session && !session.present) localStorage.removeItem("scup:" + session.code);
  session = null; state = null; screenKey = "";
  Fx.radio(false); Fx.setRole("phone");
  document.body.classList.remove("is-present", "is-present-lobby");
  history.replaceState(null, "", location.pathname + (params.get("share") ? "?share=" + encodeURIComponent(params.get("share")) : ""));
  renderHome();
}

async function joinRoom(code, name) {
  code = code.toUpperCase().replace(/[^A-Z]/g, "");
  if (code.length !== 4) return toast("Room codes have 4 letters.");
  const res = await fetch(`/api/rooms/${code}`).then((r) => r.json()).catch(() => null);
  if (!res?.exists) return toast("Room not found. Check the code.");
  const prev = loadSession(code);
  session = prev && prev.pid ? { ...prev, name: name || prev.name } : { code, name };
  saveSession();
  const u = new URL(location.href); u.searchParams.set("room", code); history.replaceState(null, "", u);
  connect();
}

async function createRoom(name) {
  const res = await fetch("/api/rooms", { method: "POST" }).then((r) => r.json()).catch(() => null);
  if (!res?.code) return toast("Couldn't open a room. Try again.");
  await joinRoom(res.code, name);
}

// ---- timer loop -----------------------------------------------------------------
function tick() {
  requestAnimationFrame(tick);
  if (!state?.phaseEndsAt) return;
  const left = Math.max(0, state.phaseEndsAt - (Date.now() + clockOffset));
  const total = tick.total || 1;
  document.querySelectorAll("[data-timer-bar]").forEach((b) => {
    b.style.transform = `scaleX(${Math.min(1, left / total)})`;
    b.classList.toggle("low", left < 10000);
  });
  document.querySelectorAll("[data-secs]").forEach((s) => {
    const n = Math.ceil(left / 1000);
    s.textContent = n;
    s.classList.toggle("low", n <= 10);
  });
  fxTick(Math.ceil(left / 1000));
  if (state.screen) Stage.tense(["card"].includes(state.phase) && left > 0 && left <= 5500);
}
requestAnimationFrame(tick);

function confetti() {
  const box = h("div", { class: "confetti", "aria-hidden": "true" });
  const colors = ["#fc048c", "#00e0ff", "#ffffff", "#fc048c"];
  for (let i = 0; i < 70; i++) {
    const s = h("i");
    s.style.left = Math.random() * 100 + "vw";
    s.style.background = colors[i % colors.length];
    s.style.animationDuration = 2.2 + Math.random() * 2.5 + "s";
    s.style.animationDelay = Math.random() * 0.8 + "s";
    box.append(s);
  }
  document.body.append(box);
  setTimeout(() => box.remove(), 6000);
}



// QR code with the invite link: friends scan it with their camera and land on the join screen.
function qrBox(url) {
  if (typeof qrcode !== "function") return null;
  const qr = qrcode(0, "M");
  qr.addData(url);
  qr.make();
  const n = qr.getModuleCount(), m = 2;
  let d = "";
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.isDark(y, x)) d += `M${x + m} ${y + m}h1v1h-1z`;
  const box = h("figure", { class: "qr", role: "button", tabindex: "0", title: "Show big", onclick: () => qrFull(box.querySelector("svg").outerHTML) });
  box.innerHTML = `<svg viewBox="0 0 ${n + 2 * m} ${n + 2 * m}" shape-rendering="crispEdges" role="img" aria-label="QR code to join room ${state.code}"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#121212"/></svg>`;
  box.append(h("figcaption", { class: "label" }, "scan to join · no typing"));
  return box;
}
function qrFull(svg) {
  const el = h("div", { class: "qr-full", onclick: () => el.remove() },
    h("span", { class: "eyebrow" }, "scan to join"), h("div", { class: "qr-full__code", html: svg }),
    h("span", { class: "code-box__code" }, state.code), h("span", { class: "muted" }, "Tap anywhere to close"));
  document.body.append(el);
}


// ---- Presentation Mode ------------------------------------------------------------------
// A big screen (TV, beamer, laptop on HDMI) that watches a room without playing: room code + QR,
// every card, the live boards, who drinks, the Sinner's Cup and the sin meter. Players keep using their phones.
const TV_SVG = '<svg viewBox="0 0 24 20" aria-hidden="true"><rect x="1.5" y="1.5" width="21" height="13" rx="2" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M7 19h10M12 15v4" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M6 6h4M6 9.5h7" stroke="#fc048c" stroke-width="2" stroke-linecap="round"/></svg>';
function tvIcon(cls = "") { const el = h("span", { class: `tv ${cls}` }); el.innerHTML = TV_SVG; return el; }
const presentUrl = (code) => `${location.origin}/?present=${code}${params.get("share") ? "&share=" + encodeURIComponent(params.get("share")) : ""}`;
const joinUrl = () => `${SHARE_BASE}${SHARE_BASE.includes("?") ? "&" : "?"}room=${state.code}`;
const shortUrl = (u) => { try { const x = new URL(u); return (x.host + x.pathname).replace(/\/$/, ""); } catch { return u; } };
function qrSvg(text) {
  if (typeof qrcode !== "function") return "";
  const qr = qrcode(0, "M"); qr.addData(text); qr.make();
  const n = qr.getModuleCount(), q = 2;
  let d = "";
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d += `M${c + q} ${r + q}h1v1h-1z`;
  return `<svg viewBox="0 0 ${n + q * 2} ${n + q * 2}" shape-rendering="crispEdges" role="img" aria-label="QR code to join"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#121212"/></svg>`;
}

// Chip in the phone lobby: open the room on a TV, and see whether a screen is connected.
function presentChip() {
  const on = (state.screens || 0) > 0;
  return h("div", { class: `present-chip ${on ? "is-on" : ""}` },
    tvIcon(),
    h("span", { class: "present-chip__txt" }, h("b", {}, "Presentation Mode"), h("span", { class: "muted" }, on ? " · screen connected" : " · show the game on a TV or beamer")),
    h("a", { class: "btn btn--ghost btn--small", href: presentUrl(state.code), target: "_blank", rel: "noopener" }, on ? "Open again" : "Open"));
}

function renderPresentSetup() {
  $app.replaceChildren();
  document.body.classList.add("is-home");
  const codeIn = h("input", { class: "input input--code", maxlength: 4, placeholder: "CODE", autocapitalize: "characters", autocomplete: "off", value: (params.get("room") || "").toUpperCase() });
  const go = async (code) => {
    code = String(code || "").toUpperCase().replace(/[^A-Z]/g, "");
    if (code.length !== 4) return toast("Room codes have 4 letters.");
    const res = await fetch(`/api/rooms/${code}`).then((r) => r.json()).catch(() => null);
    if (!res?.exists) return toast("Room not found. Check the code.");
    startPresent(code);
  };
  const create = async () => {
    const res = await fetch("/api/rooms", { method: "POST" }).then((r) => r.json()).catch(() => null);
    if (!res?.code) return toast("Couldn't open a room. Try again.");
    startPresent(res.code);
  };
  $app.append(h("section", { class: "screen" },
    h("div", { class: "row", style: "justify-content:space-between" }, h("span", { class: "eyebrow" }, "presentation mode"), h("button", { class: "link", onclick: () => renderHome() }, "Back")),
    h("div", { class: "logo" }, h("h1", { class: "logo__mark" }, h("img", { src: LOGO(), alt: "Sinner's Cup", width: 640, height: 430 }))),
    h("div", { class: "card home-join" },
      h("div", { class: "row" }, tvIcon("tv--lg"), h("p", { style: "margin:0" }, "Put this screen on a TV or beamer. It doesn't play: it shows the room code, every card, the Sinner's Cup and the sin meter while everyone plays on their phone.")),
      h("button", { class: "btn", onclick: create }, "Open a new room on this screen"),
      h("div", { class: "divider pixel" }, "or show a room"),
      h("div", { class: "row" }, codeIn, h("button", { class: "btn btn--ghost", style: "width:auto;flex:none", onclick: () => go(codeIn.value) }, "Show")),
      h("p", { class: "muted", style: "font-size:13px;margin:0" }, "Tip: press F for fullscreen. The first player who joins becomes the host and starts the game."),
    ),
  ));
}

function startPresent(code) {
  session = { code, present: true };
  const u = new URL(location.href); u.searchParams.delete("room"); u.searchParams.set("present", code); history.replaceState(null, "", u);
  document.body.classList.add("is-present");
  Fx.setRole("screen");
  keepAwake();
  connect();
}

// Keep the TV from going to sleep while the game runs.
async function keepAwake() {
  try { keepAwake.lock = await navigator.wakeLock?.request("screen"); } catch { /* not supported */ }
}
document.addEventListener("visibilitychange", () => { if (session?.present && document.visibilityState === "visible") keepAwake(); });
function toggleFullscreen() {
  if (document.fullscreenElement) document.exitFullscreen?.();
  else document.documentElement.requestFullscreen?.().catch(() => {});
}
document.addEventListener("keydown", (e) => { if (session?.present && (e.key === "f" || e.key === "F") && !e.target.closest?.("input,textarea")) toggleFullscreen(); });


// ---- Sinner's Cup screens ------------------------------------------------------------------
const byId = (id) => state.players.find((p) => p.id === id);
const nameOf = (id) => byId(id)?.name ?? "someone";
const sipLabel = (n) => `${n} sip${n === 1 ? "" : "s"}`;
const LOGO = () => `/img/sinners-cup-logo.svg?v=${BUILD}`;
const play = () => state.play;
const iAmDrawer = () => state.play?.drawer === state.me;
const SUIT_NAME = { h: "hearts", d: "diamonds", s: "spades", c: "clubs" };

// What every card does, in one line (shown on the card screen and in "How to play").
const RULES = {
  A: "Waterfall. Everyone starts drinking with the drawer. You may only stop once the player before you stops.",
  "2": "You: the drawer picks someone who drinks.",
  "3": "Me: the drawer drinks.",
  "4": "Confession: a Never Have I Ever statement. Everyone who has, drinks.",
  "5": "Guys: all guys drink.",
  "6": "Chicks: all chicks drink.",
  "7": "Truth or Drink: answer the question honestly, or drink.",
  "8": "Drinking Buddy: pick a buddy who drinks every time you drink, until the next 8.",
  "9": "Track ID: answer a club music question. Right: hand out sips. Wrong: drink.",
  "10": "Genre Bomb: name something in the category, then pass the bomb. Hold it when it blows, drink.",
  J: "House Rule: make a rule that counts until the end of the game.",
  Q: "Temptress: whoever answers a question from you drinks, until the next Q.",
  K: "Sinner's Cup: pour a splash of your drink into the cup. The 4th King drinks it all, or tries Redemption.",
};

function cardEl(card, { back = false, flip = false, size = "" } = {}) {
  const tilt = card ? (((RANK_ORDER.indexOf(card.r) * 7 + "shdc".indexOf(card.s) * 3) % 7) - 3) : 0; // same card, same lie on the table
  const el = h("div", { class: `pcard ${size ? "pcard--" + size : ""} ${flip ? "is-flip" : ""}`, style: `--tilt:${tilt}deg` });
  el.innerHTML = back || !card ? Art.cardBack() : `<div class="pcard__inner"><div class="pcard__front">${Art.cardFace(card, state?.names?.[card.r] ?? "")}</div><div class="pcard__back">${Art.cardBack()}</div></div>`;
  return el;
}
function cupEl(size = 160) {
  const layers = (state.cup || []).map((c) => c.color);
  const el = h("div", { class: "cup", style: `width:${size}px` });
  el.innerHTML = `<svg viewBox="0 0 160 170" aria-hidden="true">${Art.coupe(80, 160, 150, { id: "cup" + Math.random().toString(36).slice(2, 6), layers })}</svg>`;
  return el;
}
function cupInfo() {
  const n = state.kings || 0;
  return h("div", { class: "cupinfo" },
    cupEl(96),
    h("div", {},
      h("span", { class: "eyebrow" }, "the sinner's cup"),
      h("p", { class: "cupinfo__kings" }, Array.from({ length: 4 }, (_, i) => h("span", { class: `king ${i < n ? "is-on" : ""}` }, "K"))),
      h("p", { class: "muted cupinfo__txt" }, n >= 4 ? "Served." : n === 3 ? "One more King and somebody drinks it all." : `${4 - n} Kings left · ${state.deckLeft} cards in the deck`)));
}

// Badges: temptress, buddy chain, house rules. Shown under the HUD while a game runs.
function statusBar() {
  const bits = [];
  if (state.temptress && byId(state.temptress)) bits.push(h("span", { class: "sbadge sbadge--pink" }, "♛ ", h("b", {}, nameOf(state.temptress)), " is the Temptress"));
  if (state.buddy && byId(state.buddy.from) && byId(state.buddy.to)) bits.push(h("span", { class: "sbadge" }, "⛓ ", h("b", {}, nameOf(state.buddy.to)), " drinks with ", h("b", {}, nameOf(state.buddy.from))));
  const rules = state.rules || [];
  return h("div", { class: "status" },
    bits.length ? h("div", { class: "status__badges" }, bits) : null,
    rules.length ? h("details", { class: "rules", open: !!state.screen },
      h("summary", {}, h("span", { class: "eyebrow" }, `house rules · ${rules.length}`), h("span", { class: "muted" }, "show")),
      h("ol", {}, rules.map((r) => h("li", {}, r.text, h("span", { class: "muted" }, ` · ${nameOf(r.by)}`))))) : null);
}

function hud() {
  const meP = me();
  return h("div", { class: "hud-wrap" },
    h("div", { class: "hud" },
      h("div", { class: "row hud__left" }, h("img", { class: "hud__logo", src: LOGO(), alt: "Sinner's Cup" }),
        h("span", { class: "kings" }, Array.from({ length: 4 }, (_, i) => h("span", { class: `king ${i < (state.kings || 0) ? "is-on" : ""}` }, "K")))),
      h("div", { class: "row" },
        isHost() && state.phase !== "lobby" && state.phase !== "final" ? h("button", { class: "btn btn--ghost btn--small", onclick: () => send({ t: "skip" }), title: "Host: skip to the next step" }, "skip >") : null,
        state.phaseEndsAt ? h("span", { class: "secs", "data-secs": "" }, "") : null,
        h("span", { class: "score-chip" }, sipLabel(meP?.sins ?? 0)),
      ),
    ),
    state.phaseEndsAt ? h("div", { class: "timer" }, h("div", { class: "timer__bar", "data-timer-bar": "" })) : null,
    statusBar(),
  );
}

function renderHome() {
  $app.replaceChildren();
  document.body.classList.add("is-home");
  const name = localStorage.getItem("scup:name") || "";
  const presetCode = (params.get("room") || "").toUpperCase();
  const nameIn = h("input", { class: "input", id: "name", maxlength: 16, placeholder: "Your name", autocomplete: "nickname", value: name, enterkeyhint: "next" });
  const codeIn = h("input", { class: "input input--code", id: "code", maxlength: 4, placeholder: "CODE", autocapitalize: "characters", autocomplete: "off", value: presetCode, inputmode: "text" });
  const getName = () => {
    const n = nameIn.value.trim();
    if (!n) { toast("Pick a name first."); nameIn.focus(); return null; }
    return n;
  };
  $app.append(h("section", { class: "screen" },
    h("div", { class: "logo" },
      h("h1", { class: "logo__mark" }, h("img", { src: LOGO(), alt: "Sinner's Cup", width: 640, height: 430 })),
      h("p", { class: "logo__tag" }, "Draw. ", h("b", {}, "Sin."), " Fill the cup."),
      h("p", { class: "age" }, h("span", { class: "age__badge" }, "18+"), "Adult content. Drink responsibly, water counts."),
    ),
    h("div", { class: "card home-join" },
      h("label", { class: "label", for: "name" }, "Your name"),
      nameIn,
      presetCode
        ? h("button", { class: "btn", onclick: () => { const n = getName(); if (n) joinRoom(codeIn.value, n); } }, `Join room ${presetCode}`)
        : h("button", { class: "btn", onclick: () => { const n = getName(); if (n) createRoom(n); } }, "Start a room"),
      h("div", { class: "divider pixel" }, presetCode ? "or other code" : "or join one"),
      h("div", { class: "row" },
        codeIn,
        h("button", { class: "btn btn--ghost", style: "width:auto;flex:none", onclick: () => { const n = getName(); if (n) joinRoom(codeIn.value, n); } }, "Join"),
      ),
    ),
    h("details", { class: "card" },
      h("summary", { class: "row", style: "justify-content:space-between" }, h("span", { class: "eyebrow" }, "How to play"), h("span", { class: "pixel muted" }, "+")),
      h("p", { class: "muted", style: "margin:8px 0" }, "Sit in a circle, put a cup in the middle, everyone plays on their phone. Take turns drawing a card. Every card has a rule:"),
      h("ul", { class: "cardrules" }, Object.entries(RULES).sort((a, b) => order(a[0]) - order(b[0])).map(([r, t]) => h("li", {}, h("b", { class: "cardrules__r" }, r), h("span", {}, t)))),
      h("p", { class: "muted", style: "margin:8px 0 0" }, "The 4th King ends the game: drink the cup, or confess a sin. If the room calls it sinful enough, everyone shares the cup. Every sip lands on your Sin Meter."),
    ),
    h("button", { class: "card present-entry", onclick: () => renderPresentSetup() },
      tvIcon("tv--lg"),
      h("span", {}, h("span", { class: "eyebrow" }, "Presentation Mode"), h("span", { class: "present-entry__txt" }, "Cast the game to a TV or beamer. This screen shows the cards and the cup, everyone plays on their phone.")),
      h("span", { class: "pixel muted" }, ">")),
    h("p", { class: "foot" }, h("a", { href: "https://sinalma.berlin", target: "_blank", rel: "noopener" }, "a sin alma game · sin in paradise")),
  ));
}
const RANK_ORDER = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
const order = (r) => RANK_ORDER.indexOf(r);

function renderLobby() {
  const host = isHost();
  const players = state.players;
  const enough = players.filter((p) => p.connected).length >= 2;
  const shareUrl = joinUrl();
  const share = async () => {
    const data = { title: "Sinner's Cup", text: `Join my Sinner's Cup room ${state.code}. Draw. Sin. Fill the cup.`, url: shareUrl };
    try {
      if (navigator.share) await navigator.share(data);
      else { await navigator.clipboard.writeText(shareUrl); toast("Invite link copied."); }
    } catch { /* cancelled */ }
  };
  const mine = me();
  const pick = ROSTER.find((a) => a.id === mine?.avatar) || ROSTER[0];
  return h("section", { class: "screen" },
    h("div", { class: "row", style: "justify-content:space-between" },
      h("span", { class: "eyebrow" }, state.gameNo ? "back in the lobby" : "lobby"),
      h("button", { class: "link", onclick: () => leave() }, "Leave"),
    ),
    h("div", { class: "code-box" },
      h("span", { class: "label" }, "Room code"),
      h("span", { class: "code-box__code" }, state.code),
      qrBox(shareUrl),
      h("button", { class: "btn btn--ghost btn--small", onclick: share }, "Invite friends"),
    ),
    presentChip(),
    h("div", { class: "card select" },
      h("span", { class: "eyebrow" }, "Choose your sinner"),
      h("div", { class: "select__hero" },
        h("img", { class: "select__big", src: avSrc(pick.id), alt: pick.name }),
        h("div", {}, h("p", { class: "select__name" }, pick.name), h("p", { class: "muted" }, pick.tag), h("p", { class: "pixel select__you" }, `player · ${mine?.name ?? ""}`))),
      h("div", { class: "select__grid" }, ROSTER.map((a) => {
        const others = players.filter((p) => p.avatar === a.id && p.id !== state.me);
        return h("button", { class: `select__opt ${a.id === pick.id ? "is-on" : ""}`, "aria-label": a.name, "aria-pressed": String(a.id === pick.id), onclick: () => send({ t: "avatar", id: a.id }) },
          h("img", { src: avSrc(a.id), alt: "" }),
          others.length ? h("span", { class: "select__taken" }, others.map((o) => o.name[0].toUpperCase()).join("")) : null);
      })),
    ),
    h("div", { class: "card" },
      h("div", { class: "row", style: "justify-content:space-between" },
        h("span", { class: "label" }, `Turn order · ${players.length}/12`),
        h("span", { class: "label" }, enough ? "ready" : "need 2+")),
      h("p", { class: "muted", style: "margin:0;font-size:13px" }, host ? "Sort the list the way you sit around the table. The first player draws first." : "The host sorts the list the way you sit around the table."),
      h("ol", { class: "players players--seats" }, players.map((p, i) =>
        h("li", { class: `player ${p.connected ? "" : "off"}` },
          h("span", { class: "pixel seatno" }, pad2(i + 1)), avatar(p),
          h("span", { class: "player__name" }, p.name),
          p.id === state.hostId ? h("span", { class: "player__tag" }, "host") : p.id === state.me ? h("span", { class: "player__tag" }, "you") : p.bot ? h("span", { class: "player__tag player__tag--bot" }, "bot") : null,
          host ? h("span", { class: "seatmove" },
            h("button", { class: "player__x", "aria-label": `Move ${p.name} up`, disabled: i === 0, onclick: () => send({ t: "seat", pid: p.id, dir: "up" }) }, "↑"),
            h("button", { class: "player__x", "aria-label": `Move ${p.name} down`, disabled: i === players.length - 1, onclick: () => send({ t: "seat", pid: p.id, dir: "down" }) }, "↓")) : null,
          host && p.id !== state.me ? h("button", { class: "player__x", "aria-label": `Remove ${p.name}`, onclick: () => send({ t: "kick", pid: p.id }) }, "×") : null,
        ))),
      host && players.length < 12 ? h("button", { class: "btn btn--ghost btn--small addbot", onclick: () => { Fx.fx("lock"); send({ t: "bot" }); } }, "+ Add a bot") : null,
      host ? h("p", { class: "muted", style: "margin:0;font-size:12px" }, "Short on sinners? Bots draw, answer and drink on their own. Tap × to send one home.") : null,
    ),
    h("div", { class: "card" },
      h("span", { class: "label" }, "The run"),
      h("ol", { class: "steps" },
        h("li", {}, h("span", { class: "pixel" }, "01"), h("span", {}, "Put an empty glass in the middle of the table: that's the Sinner's Cup.")),
        h("li", {}, h("span", { class: "pixel" }, "02"), h("span", {}, "Take turns drawing. Every card has a rule, your phone tells you what to do.")),
        h("li", {}, h("span", { class: "pixel" }, "03"), h("span", {}, "Kings fill the cup. The 4th King drinks it, or confesses for Redemption. Game over."))),
      h("p", { class: "muted", style: "font-size:13px" }, "What's said in the game stays in the game. Not drinking? Water counts."),
    ),
    h("div", { class: "sticky-cta" },
      host
        ? h("button", { class: "btn", disabled: !enough, onclick: () => send({ t: "start" }) }, enough ? "Shuffle & start" : "Waiting for players")
        : h("p", { class: "pixel center muted", style: "text-align:center" }, "Waiting for the host to start…"),
    ),
  );
}

function renderDraw() {
  const mine = state.turnPid === state.me;
  const drawer = byId(state.turnPid);
  const last = state.history?.[0];
  return h("section", { class: "screen" }, hud(),
    h("div", { class: "drawzone" },
      h("span", { class: "eyebrow" }, mine ? "your turn" : `${drawer?.name ?? "someone"}'s turn`),
      h("button", { class: `deck ${mine ? "is-mine" : ""}`, disabled: !mine, onclick: () => { Fx.fx("lock"); send({ t: "draw" }); }, "aria-label": "Draw a card" },
        h("span", { class: "deck__stack" }, cardEl(null, { back: true }), cardEl(null, { back: true }), cardEl(null, { back: true })),
        h("span", { class: "deck__count pixel" }, `${state.deckLeft} cards`)),
      mine ? h("p", { class: "pixel blink" }, "tap the deck to draw") : h("div", { class: "row center", style: "justify-content:center" }, drawer ? avatar(drawer) : null, h("p", { class: "muted", style: "margin:0" }, `${drawer?.name ?? "The next sinner"} is drawing…`)),
    ),
    cupInfo(),
    last ? h("p", { class: "muted", style: "text-align:center;font-size:13px" }, `Last card: ${last.card.r} · ${state.names[last.card.r]} by ${nameOf(last.drawer)}`) : null,
    sinMeter(),
  );
}

// Player picker used by You (2), Drinking Buddy (8) and Track ID (9, give sips).
function pickGrid(title, sub, { allowSelf = false } = {}) {
  const list = state.players.filter((p) => p.connected && (allowSelf || p.id !== state.me));
  return [
    h("div", { class: "card card--pink" }, h("span", { class: "eyebrow" }, title), h("p", { style: "margin:6px 0 0" }, sub)),
    h("div", { class: "buddygrid" }, list.map((p) => h("button", { class: "buddy", onclick: () => { Fx.fx("select"); send({ t: "pick", pid: p.id }); } },
      h("img", { src: avSrc(p.avatar), alt: "" }), h("span", {}, p.name)))),
  ];
}

function waitingFor(text) {
  return h("p", { class: "pixel muted", style: "text-align:center" }, text);
}

function cardHead(p) {
  const drawer = byId(p.drawer);
  return h("div", { class: "cardhead" },
    cardEl(p.card, { flip: true, size: "md" }),
    h("div", { class: "cardhead__txt" },
      h("span", { class: "eyebrow" }, p.drawer === state.me ? "you drew" : `${drawer?.name ?? "someone"} drew`),
      h("h2", { class: "cardhead__name" }, p.name),
      h("p", { class: "muted cardhead__rule" }, p.card.r === "K" && p.last ? "The 4th King. The cup is full." : p.card.r === "K" ? `King ${p.king} of 4: ${state.ingredients[(p.king || 1) - 1]?.name ?? "a splash"} goes into the cup. Everyone: pour a splash of your drink in.` : RULES[p.card.r])));
}

function renderCard() {
  const p = play();
  const parts = [hud(), cardHead(p)];
  const drawer = iAmDrawer();
  const sp = state.sips || {};
  switch (p.step) {
    case "pick":
      if (p.card.r === "2") parts.push(drawer ? pickGrid("who drinks?", `Pick someone. They drink ${sipLabel(sp.you ?? 2)}.`) : waitingFor(`${nameOf(p.drawer)} is choosing a victim…`));
      else parts.push(drawer ? pickGrid("pick your drinking buddy", "Until the next 8 is drawn, they drink every time you drink.") : waitingFor(`${nameOf(p.drawer)} is choosing a drinking buddy… pray it's not you.`));
      break;
    case "give":
      parts.push(quizBox(p));
      parts.push(drawer ? pickGrid("you know your stuff", `Pick who drinks ${sipLabel(sp.trivia ?? 2)}.`) : waitingFor(`Correct! ${nameOf(p.drawer)} is handing out sips…`));
      break;
    case "answer": {
      const mine = p.answers?.[state.me];
      parts.push(h("div", { class: "card card--pink confess" }, h("span", { class: "label" }, "Never have I ever…"), h("p", { class: "prompt confess__text" }, p.text, ".")));
      parts.push(h("div", { class: "vote2" },
        h("button", { class: `vote2__btn vote2__btn--guilty ${mine === "guilty" ? "is-on" : ""}`, disabled: !!mine, onclick: () => { Fx.fx("lock"); send({ t: "answer", a: "guilty" }); } }, h("span", { class: "vote2__icon" }, "😈"), h("span", {}, "I have")),
        h("button", { class: `vote2__btn vote2__btn--innocent ${mine === "innocent" ? "is-on" : ""}`, disabled: !!mine, onclick: () => { Fx.fx("select"); send({ t: "answer", a: "innocent" }); } }, h("span", { class: "vote2__icon" }, "😇"), h("span", {}, "Never"))));
      parts.push(answerBoard(p));
      break;
    }
    case "check": {
      const mine = state.me in (p.drinks || {});
      const who = p.card.r === "5" ? "guys" : "chicks";
      parts.push(h("div", { class: "card card--pink" }, h("span", { class: "eyebrow" }, `all ${who} drink`), h("p", { style: "margin:6px 0 0" }, "Tap if you're drinking, so it counts on the Sin Meter.")));
      parts.push(h("div", { class: "vote2" },
        h("button", { class: `vote2__btn vote2__btn--guilty ${p.drinks?.[state.me] === true ? "is-on" : ""}`, disabled: mine, onclick: () => { Fx.fx("lock"); send({ t: "drink", yes: true }); } }, h("span", { class: "vote2__icon" }, "🍸"), h("span", {}, "I'm drinking")),
        h("button", { class: `vote2__btn vote2__btn--innocent ${p.drinks?.[state.me] === false ? "is-on" : ""}`, disabled: mine, onclick: () => { Fx.fx("select"); send({ t: "drink", yes: false }); } }, h("span", { class: "vote2__icon" }, "🙅"), h("span", {}, "Not me"))));
      parts.push(answerBoard(p));
      break;
    }
    case "truth":
      parts.push(h("div", { class: "card card--pink confess" }, h("span", { class: "label" }, `truth for ${drawer ? "you" : nameOf(p.drawer)}`), h("p", { class: "prompt confess__text" }, p.text)));
      parts.push(drawer
        ? h("div", { class: "vote2" },
            h("button", { class: "vote2__btn vote2__btn--innocent", onclick: () => { Fx.fx("select"); send({ t: "truth", choice: "truth" }); } }, h("span", { class: "vote2__icon" }, "🗣️"), h("span", {}, "Truth")),
            h("button", { class: "vote2__btn vote2__btn--guilty", onclick: () => { Fx.fx("lock"); send({ t: "truth", choice: "drink" }); } }, h("span", { class: "vote2__icon" }, "🍸"), h("span", {}, `Drink ${sp.truth ?? 2}`)))
        : waitingFor(`Truth or drink, ${nameOf(p.drawer)}?`));
      break;
    case "quiz":
      parts.push(quizBox(p, drawer));
      if (!drawer) parts.push(waitingFor(`${nameOf(p.drawer)} is answering. No helping!`));
      break;
    case "bomb": {
      const holding = p.holder === state.me;
      parts.push(h("div", { class: `bomb ${holding ? "is-mine" : ""}` },
        h("span", { class: "eyebrow" }, "genre bomb"),
        h("p", { class: "bomb__cat" }, p.text || "Anything"),
        h("div", { class: "bomb__icon", "aria-hidden": "true" }, "💣"),
        holding
          ? h("button", { class: "btn bomb__pass", onclick: () => { Fx.fx("select"); send({ t: "pass" }); } }, "Pass the bomb >")
          : h("p", { class: "muted" }, h("b", {}, nameOf(p.holder)), " holds the bomb. Name something, then pass."),
        h("p", { class: "pixel muted" }, `${p.passes} passes · the fuse is secret`)));
      break;
    }
    case "write":
      parts.push(drawer ? ruleForm() : waitingFor(`${nameOf(p.drawer)} is writing a house rule…`));
      break;
    case "cup":
      parts.push(h("div", { class: "card card--shot cupcall" }, cupEl(150),
        h("span", { class: "eyebrow" }, "the 4th king"),
        h("p", {}, drawer ? "The Sinner's Cup is yours. Drink it all, or confess a sin out loud. If the room calls it sinful enough, everyone shares the cup." : `${nameOf(p.drawer)} holds the Sinner's Cup: drink it, or try Redemption?`)));
      if (drawer) parts.push(h("div", { class: "vote2" },
        h("button", { class: "vote2__btn vote2__btn--guilty", onclick: () => { Fx.fx("lock"); send({ t: "cup", choice: "cup" }); } }, h("span", { class: "vote2__icon" }, "🍹"), h("span", {}, "Drink the cup")),
        h("button", { class: "vote2__btn vote2__btn--innocent", onclick: () => { Fx.fx("select"); send({ t: "cup", choice: "redeem" }); } }, h("span", { class: "vote2__icon" }, "🙏"), h("span", {}, "Redemption"))));
      break;
    case "vote": {
      const voted = state.me in (p.votes || {});
      parts.push(h("div", { class: "card card--shot cupcall" }, h("span", { class: "eyebrow" }, "redemption"),
        h("p", {}, drawer ? "Confess your sin out loud now. The room votes: sinful enough?" : `${nameOf(p.drawer)} confesses. Sinful enough to share the cup?`)));
      if (!drawer) parts.push(voted ? waitingFor("vote locked · secret until the end") : h("div", { class: "vote2" },
        h("button", { class: "vote2__btn vote2__btn--guilty", onclick: () => { Fx.fx("lock"); send({ t: "vote", yes: true }); } }, h("span", { class: "vote2__icon" }, "😈"), h("span", {}, "Sinful enough")),
        h("button", { class: "vote2__btn vote2__btn--innocent", onclick: () => { Fx.fx("select"); send({ t: "vote", yes: false }); } }, h("span", { class: "vote2__icon" }, "🥱"), h("span", {}, "Boring, drink"))));
      parts.push(h("p", { class: "muted", style: "text-align:center" }, `${Object.keys(p.votes || {}).length} of ${state.players.filter((x) => x.connected && x.id !== p.drawer).length} votes in`));
      break;
    }
    case "result":
      parts.push(...resultParts(p));
      parts.push(iAmDrawer() || isHost()
        ? h("div", { class: "sticky-cta" }, h("button", { class: "btn", onclick: () => send({ t: "next" }) }, p.last ? "Final scores" : "Next player >"))
        : null);
      break;
  }
  if (p.step !== "result") parts.push(sinMeter(true));
  return h("section", { class: "screen" }, parts);
}

function quizBox(p, canAnswer = false) {
  const opts = p.options || [];
  return h("div", { class: "card card--pink quiz" },
    h("span", { class: "label" }, "track id"),
    h("p", { class: "prompt" }, p.text),
    h("div", { class: "quiz__opts" }, opts.map((o, i) => {
      const cls = p.correct === i ? "is-right" : p.chosen === i ? (p.correct != null ? "is-wrong" : "is-on") : "";
      return h("button", { class: `quiz__opt ${cls}`, disabled: !canAnswer, onclick: () => { Fx.fx("lock"); send({ t: "quiz", i }); } }, h("span", { class: "pixel" }, "ABCD"[i]), h("span", {}, o));
    })),
    p.fact ? h("p", { class: "muted quiz__fact" }, p.fact) : null);
}

function answerBoard(p) {
  const people = state.players.filter((x) => x.connected);
  const map = p.answers || p.drinks || {};
  const val = (id) => (p.answers ? map[id] : map[id] === true ? "guilty" : map[id] === false ? "innocent" : undefined);
  const col = (key, title) => h("div", { class: `verdict__col verdict__col--${key}` },
    h("span", { class: "label" }, title),
    h("div", { class: "verdict__list" }, people.filter((x) => (val(x.id) || "waiting") === key).map((x) =>
      h("span", { class: `verdict__p ${x.id === state.me ? "is-me" : ""}` }, avatar(x), h("span", {}, x.name)))));
  return h("div", { class: "verdict", "data-dyn": "verdict" },
    col("guilty", p.answers ? "I have 😈" : "Drinking 🍸"), col("innocent", p.answers ? "Never 😇" : "Not me"),
    people.some((x) => val(x.id) === undefined) ? col("waiting", "Thinking…") : null);
}

function ruleForm() {
  const ta = h("textarea", { class: "input textarea", maxlength: 120, rows: 2, placeholder: "e.g. No first names. Say a name, drink." });
  const ideas = ["No pointing. Point, drink.", "Drink with your weak hand only.", "Say 'sin in paradise' before every sip.", "Nobody says 'drink'."];
  return h("div", { class: "card card--pink" },
    h("span", { class: "eyebrow" }, "your house rule"),
    h("p", { class: "muted", style: "margin:6px 0" }, "It counts until the end of the game. Break it, drink."),
    ta,
    h("div", { class: "chips" }, ideas.map((i) => h("button", { class: "chip", onclick: () => { ta.value = i; } }, i))),
    h("button", { class: "btn", style: "margin-top:10px", onclick: () => send({ t: "rule", text: ta.value }) }, "Make it law"));
}

function resultParts(p) {
  const sips = p.sips || {};
  const drinkers = Object.keys(sips).map(byId).filter(Boolean).sort((a, b) => sips[b.id] - sips[a.id]);
  const out = [];
  const head = resultHeadline(p);
  out.push(h("div", { class: "card card--shot" },
    h("span", { class: "eyebrow" }, head.eyebrow),
    h("p", { class: "shot__text" }, head.text),
    drinkers.length ? h("ul", { class: "drinkers" }, drinkers.map((x, i) => h("li", { class: "drinker", style: `animation-delay:${i * 0.12}s` }, avatar(x),
      h("span", { class: "drinker__name" }, x.name, h("span", { class: "muted drinker__why" }, p.why?.[x.id] || "")),
      h("span", { class: "drinker__sips" }, `${sips[x.id]}× `, "🍸")))) : null,
  ));
  if (p.card.r === "9") out.push(quizBox(p));
  if (p.card.r === "K") out.push(h("div", { class: "cupcall" }, cupEl(p.last ? 150 : 120)));
  if (p.card.r === "A") out.push(h("div", { class: "chainrow" }, (p.chain || []).map((id, i) => [i ? h("span", { class: "chainrow__arrow" }, "→") : null, h("span", { class: "chainrow__p" }, avatar(byId(id) || { name: "?", color: 0 }), h("span", {}, nameOf(id)))])));
  return out;
}

function resultHeadline(p) {
  const d = nameOf(p.drawer);
  const sp = state.sips || {};
  switch (p.card.r) {
    case "A": return { eyebrow: "afterhours", text: `Waterfall! Everyone drinks. Start with ${d}, stop only after the one before you.` };
    case "2": return { eyebrow: "you", text: `${nameOf(p.target)} drinks ${sipLabel(sp.you ?? 2)}.` };
    case "3": return { eyebrow: "me", text: `${d} drinks ${sipLabel(sp.me ?? 3)}.` };
    case "4": { const g = Object.values(p.answers || {}).filter((a) => a === "guilty").length; return { eyebrow: "confession", text: g ? `${g} guilty sinner${g === 1 ? "" : "s"}. Drink up.` : "A room full of saints. Allegedly." }; }
    case "5": return { eyebrow: "guys", text: "Guys drank." };
    case "6": return { eyebrow: "chicks", text: "Chicks drank." };
    case "7": return p.choice === "truth" ? { eyebrow: "truth", text: `${d} spills the truth. Out loud, now.` } : { eyebrow: "drink", text: `${d} would rather drink.` };
    case "8": return { eyebrow: "drinking buddy", text: p.target ? `${nameOf(p.target)} drinks every time ${d} drinks, until the next 8.` : "No buddy this time." };
    case "9": return p.chosen != null && p.chosen === p.correct ? { eyebrow: "track id", text: `${d} knew it. ${nameOf(p.target)} drinks.` } : { eyebrow: "track id", text: `${d} got it wrong and drinks.` };
    case "10": return { eyebrow: "boom", text: `The bomb blew up on ${nameOf(p.holder)}.` };
    case "J": return { eyebrow: "new house rule", text: `“${p.rule}”` };
    case "Q": return { eyebrow: "temptress", text: `${d} is the Temptress. Answer a question from them, drink.` };
    case "K":
      if (!p.last) return { eyebrow: `king ${p.king} of 4`, text: `${state.ingredients[(p.king || 1) - 1]?.name ?? "A splash"} goes into the cup. Everyone pour a splash.` };
      if (p.choice === "redeem") return state.redeemed ? { eyebrow: "redemption granted", text: `${d}'s sin was sinful enough. Everyone shares the cup!` } : { eyebrow: "redemption denied", text: `Not sinful enough. ${d} drinks the cup and ${sipLabel(sp.redemptionFail ?? 3)} on top.` };
      return { eyebrow: "bottoms up", text: `${d} drinks the Sinner's Cup.` };
  }
  return { eyebrow: "", text: "" };
}

function sinMeter(compact = false) {
  const sorted = [...state.players].sort((a, b) => b.sins - a.sins);
  const top = Math.max(1, sorted[0]?.sins ?? 0);
  return h("div", { class: `card meter ${compact ? "meter--compact" : ""}`, "data-dyn": "meter" },
    h("span", { class: "label" }, "sin meter"),
    h("ol", { class: "meter__list" }, sorted.map((x) => h("li", { class: `${x.id === state.me ? "me" : ""} ${x.id === state.turnPid ? "is-turn" : ""}` },
      avatar(x), h("span", { class: "meter__name" }, x.name),
      h("span", { class: "meter__bar" }, h("span", { style: `width:${Math.round((x.sins / top) * 100)}%` })),
      h("span", { class: "meter__n" }, x.sins)))));
}

function awards() {
  const sorted = [...state.players].sort((a, b) => b.sins - a.sins);
  const top = sorted[0]?.sins ?? 0;
  const low = sorted[sorted.length - 1]?.sins ?? 0;
  return {
    sinners: sorted.filter((p) => p.sins === top),
    saints: top > low ? sorted.filter((p) => p.sins === low) : [],
    top,
    holder: state.cupHolder ? byId(state.cupHolder) : null,
  };
}

function renderFinal() {
  const a = awards();
  if (ui.confettiGame !== state.gameNo) { ui.confettiGame = state.gameNo; setTimeout(confetti, 200); }
  return h("section", { class: "screen" },
    h("div", { class: "podium" },
      h("span", { class: "podium__crown" }, a.sinners.length > 1 ? "shared shame" : "biggest sinner of the night"),
      h("div", { class: "podium__avatars" }, a.sinners.map((w) => h("span", { class: "av-wrap" }, avatar(w, "xl"), hornsIcon("crown--xl")))),
      h("h2", { class: "podium__name" }, a.sinners.map((w) => w.name).join(" & ")),
      h("p", { class: "pixel muted" }, `${a.top} sips · sin in paradise`),
    ),
    a.holder ? h("div", { class: "card saint" },
      h("div", { class: "row" }, cupEl(60),
        h("div", {}, h("span", { class: "eyebrow" }, state.redeemed ? "redeemed sinner" : "cup holder"), h("p", { style: "margin:4px 0 0;font-weight:700" }, a.holder.name), h("p", { class: "muted", style: "margin:2px 0 0;font-size:13px" }, state.redeemed ? "Confessed so hard that everyone shared the cup." : "Drew the 4th King and drank the Sinner's Cup.")))) : null,
    a.saints.length ? h("div", { class: "card saint" },
      h("div", { class: "row" }, h("span", { class: "podium__avatars" }, a.saints.map((w) => h("span", { class: "av-wrap" }, avatar(w), haloIcon("crown--on")))),
        h("div", {}, h("span", { class: "eyebrow" }, "saint of the night"), h("p", { style: "margin:4px 0 0;font-weight:700" }, a.saints.map((w) => w.name).join(" & ")), h("p", { class: "muted", style: "margin:2px 0 0;font-size:13px" }, "Either an angel or a liar.")))) : null,
    sinMeter(),
    h("div", { class: "sticky-cta", style: "display:grid;gap:10px" },
      isHost() ? h("button", { class: "btn", onclick: () => send({ t: "again" }) }, "Play again") : h("p", { class: "pixel muted", style: "text-align:center" }, "The host can start a rematch"),
      h("button", { class: "btn btn--ghost", onclick: () => leave() }, "Leave room"),
    ),
  );
}

// ---- Presentation Mode screens -------------------------------------------------------------------
const pAv = (p) => h("img", { src: avSrc(p.avatar), alt: "" });

function pBar() {
  const inGame = state.phase !== "lobby" && state.phase !== "final";
  return h("header", { class: "pres__bar" },
    h("img", { class: "pres__logo", src: LOGO(), alt: "Sinner's Cup" }),
    inGame ? h("span", { class: "kings pres__kings" }, Array.from({ length: 4 }, (_, i) => h("span", { class: `king ${i < (state.kings || 0) ? "is-on" : ""}` }, "K"))) : null,
    inGame ? h("span", { class: "pres__round" }, `${state.deckLeft} cards left`) : h("span"),
    h("span", { class: "grow" }),
    state.phaseEndsAt && inGame ? h("span", { class: "pres__secs secs", "data-secs": "" }, "") : null,
    state.phase !== "lobby" ? h("span", { class: "pres__code" }, h("span", { class: "muted" }, shortUrl(SHARE_BASE) + " · "), h("b", {}, state.code)) : null,
    h("button", { class: "pres__fs", onclick: toggleFullscreen, title: "Fullscreen (F)", "aria-label": "Fullscreen" }, "⛶"),
  );
}

function pFrame(phase, ...stage) {
  return h("section", { class: `pres pres--${phase}` },
    pBar(),
    phase !== "lobby" && phase !== "final" ? statusBar() : null,
    h("main", { class: "pres__stage" }, ...stage),
    state.phaseEndsAt && phase !== "lobby" ? h("div", { class: "timer pres__timer" }, h("div", { class: "timer__bar", "data-timer-bar": "" })) : null,
  );
}

function pPlayer(p, { sub = null, big = false, mark = null, done = null } = {}) {
  return h("div", { class: `pp ${big ? "pp--big" : ""} ${p.connected ? "" : "off"} ${done === true ? "is-done" : done === false ? "is-wait" : ""}` },
    h("span", { class: "pp__av av-wrap" }, pAv(p), mark, done === true ? h("span", { class: "pp__ok" }, "✓") : null),
    h("span", { class: "pp__name" }, p.id === state.hostId && state.phase === "lobby" ? "★ " : "", p.name),
    sub != null ? h("span", { class: "pp__sub" }, sub) : null);
}

function pMeter() {
  const sorted = [...state.players].filter((p) => p.connected || p.sins).sort((a, b) => b.sins - a.sins);
  const top = Math.max(1, sorted[0]?.sins ?? 0);
  return h("div", { class: "pmeter" }, h("span", { class: "pres__h" }, "sin meter"),
    h("ol", { class: "meter__list" }, sorted.map((x) => h("li", { class: x.id === state.turnPid ? "is-turn" : "" },
      h("img", { class: "avatar avatar--img", src: avSrc(x.avatar), alt: "" }), h("span", { class: "meter__name" }, x.name),
      h("span", { class: "meter__bar" }, h("span", { style: `width:${Math.round((x.sins / top) * 100)}%` })),
      h("span", { class: "meter__n" }, x.sins)))));
}

function pLobby() {
  const players = state.players.filter((p) => p.connected);
  const host = byId(state.hostId);
  const qr = h("div", { class: "pres__qr" }); qr.innerHTML = qrSvg(joinUrl());
  return pFrame("lobby",
    h("div", { class: "pres__join" },
      h("span", { class: "eyebrow" }, "scan to join"),
      qr,
      h("span", { class: "pres__or muted" }, "or go to ", h("b", {}, shortUrl(SHARE_BASE)), " and enter"),
      h("span", { class: "pres__bigcode" }, state.code),
    ),
    h("div", { class: "pres__side" },
      h("div", { class: "row", style: "justify-content:space-between" },
        h("span", { class: "pres__h" }, state.gameNo ? "back in the lobby" : "the sinners"),
        h("span", { class: "pres__count" }, `${players.length}/12`)),
      players.length
        ? h("div", { class: "pres__roster" }, players.map((p) => pPlayer(p, { big: true })))
        : h("p", { class: "pres__empty muted" }, "Nobody here yet. Grab your phone and scan the code."),
      h("div", { class: "pres__info" },
        h("p", {}, players.length < 2 ? "Need 1 more to start (2 to 12 players, 18+)." : host ? `${host.name} starts the game on their phone.` : "Ready when you are."),
        h("p", { class: "muted" }, "Put an empty glass in the middle: that's the Sinner's Cup. The 4th King drinks it."),
      ),
    ),
  );
}

function pDraw() {
  const drawer = byId(state.turnPid);
  const last = state.history?.[0];
  return pFrame("draw",
    h("div", { class: "pres__cols" },
      h("div", { class: "pres__main pres__center" },
        h("div", { class: "deck deck--tv" }, h("span", { class: "deck__stack" }, cardEl(null, { back: true }), cardEl(null, { back: true }), cardEl(null, { back: true }))),
        drawer ? h("div", { class: "pres__turn" }, pAv(drawer), h("span", {}, h("span", { class: "eyebrow" }, "next sinner"), h("h2", { class: "pres__headline" }, `${drawer.name}, draw!`))) : null,
        last ? h("p", { class: "muted" }, `Last: ${last.card.r} · ${state.names[last.card.r]} (${nameOf(last.drawer)})`) : null),
      h("div", { class: "pres__aside" }, h("div", { class: "pres__cup" }, cupEl(220), h("p", { class: "muted" }, `${4 - (state.kings || 0)} Kings left`)), pMeter())));
}

function pCard() {
  const p = play();
  const sp = state.sips || {};
  const main = [];
  const d = nameOf(p.drawer);
  main.push(h("div", { class: "pres__cardrow" },
    cardEl(p.card, { flip: true, size: "tv" }),
    h("div", { class: "pres__cardtxt" },
      h("span", { class: "eyebrow" }, `${d} drew`),
      h("h2", { class: "pres__title" }, p.name),
      h("p", { class: "pres__rules" }, p.card.r === "K" && !p.last ? `King ${p.king} of 4: ${state.ingredients[(p.king || 1) - 1]?.name}. Everyone pour a splash into the cup.` : p.last ? "The 4th King. The cup is full." : RULES[p.card.r]))));
  switch (p.step) {
    case "pick": main.push(h("p", { class: "pres__rules" }, p.card.r === "2" ? `${d} picks who drinks ${sipLabel(sp.you ?? 2)}…` : `${d} picks a drinking buddy…`)); break;
    case "give": main.push(pQuiz(p), h("p", { class: "pres__rules" }, `Correct! ${d} hands out ${sipLabel(sp.trivia ?? 2)}…`)); break;
    case "answer": case "check": {
      const map = p.answers || p.drinks || {};
      const val = (id) => (p.answers ? map[id] : map[id] === true ? "guilty" : map[id] === false ? "innocent" : undefined);
      if (p.answers) main.push(h("p", { class: "pres__prompt" }, "Never have I ever ", p.text, "."));
      const people = state.players.filter((x) => x.connected);
      const col = (key, title) => h("div", { class: `pres__answer pres__vcol pres__vcol--${key}` },
        h("span", { class: "pres__letter" }, title),
        h("div", { class: "pres__roster" }, people.filter((x) => (val(x.id) || "waiting") === key).map((x) => pPlayer(x))));
      main.push(h("div", { class: "pres__duel" }, col("guilty", p.answers ? "😈 I have" : "🍸 drinking"), col("waiting", "🤔 …"), col("innocent", p.answers ? "😇 Never" : "🙅 not me")));
      break;
    }
    case "truth": main.push(h("p", { class: "pres__prompt" }, p.text), h("p", { class: "pres__rules" }, `Truth or drink, ${d}?`)); break;
    case "quiz": main.push(pQuiz(p)); break;
    case "bomb": main.push(h("div", { class: "bomb bomb--tv" }, h("p", { class: "bomb__cat" }, p.text), h("div", { class: "bomb__icon" }, "💣"),
      h("p", { class: "pres__rules" }, h("b", {}, nameOf(p.holder)), " holds the bomb · ", `${p.passes} passes`))); break;
    case "write": main.push(h("p", { class: "pres__rules" }, `${d} is writing a house rule…`)); break;
    case "cup": main.push(h("div", { class: "pres__cupbig" }, cupEl(260), h("p", { class: "pres__rules" }, `${d}: drink the Sinner's Cup, or confess for Redemption?`))); break;
    case "vote": main.push(h("div", { class: "pres__cupbig" }, cupEl(220), h("h2", { class: "pres__headline" }, `${d} confesses…`),
      h("p", { class: "pres__rules" }, `Sinful enough? Vote on your phone. ${Object.keys(p.votes || {}).length} votes in.`))); break;
    case "result": {
      const head = resultHeadline(p);
      const sips = p.sips || {};
      const drinkers = Object.keys(sips).map(byId).filter(Boolean).sort((a, b) => sips[b.id] - sips[a.id]);
      if (p.card.r === "9") main.push(pQuiz(p));
      main.push(h("div", { class: "pres__result" }, h("span", { class: "eyebrow" }, head.eyebrow), h("h2", { class: "pres__headline" }, head.text),
        drinkers.length ? h("div", { class: "pres__roster pres__drinkers" }, drinkers.map((x, i) => {
          const el = pPlayer(x, { big: true, sub: p.why?.[x.id] || "" });
          el.style.animationDelay = `${i * 0.1}s`;
          el.append(h("span", { class: "pp__sips" }, `${sips[x.id]}× 🍸`));
          return el;
        })) : null));
      break;
    }
  }
  return pFrame("card", h("div", { class: "pres__cols" }, h("div", { class: "pres__main" }, ...main), h("div", { class: "pres__aside" }, h("div", { class: "pres__cup" }, cupEl(160)), pMeter())));
}

function pQuiz(p) {
  return h("div", { class: "pquiz" }, h("p", { class: "pres__prompt" }, p.text),
    h("div", { class: "quiz__opts" }, (p.options || []).map((o, i) => h("div", { class: `quiz__opt ${p.correct === i ? "is-right" : p.chosen === i ? (p.correct != null ? "is-wrong" : "is-on") : ""}` }, h("span", { class: "pixel" }, "ABCD"[i]), h("span", {}, o)))),
    p.fact ? h("p", { class: "muted" }, p.fact) : null);
}

function pFinal() {
  const reel = stageReel();
  if (reel) return reel;
  const a = awards();
  if (ui.confettiGame !== state.gameNo) { ui.confettiGame = state.gameNo; setTimeout(confetti, 200); }
  return pFrame("final",
    h("div", { class: "pres__cols" },
      h("div", { class: "pres__main podium" },
        h("span", { class: "podium__crown" }, a.sinners.length > 1 ? "shared shame" : "biggest sinner of the night"),
        h("div", { class: "podium__avatars" }, a.sinners.map((w) => h("span", { class: "av-wrap pres__hero" }, pAv(w), hornsIcon("crown--xl")))),
        h("h2", { class: "podium__name pres__title" }, a.sinners.map((w) => w.name).join(" & ")),
        h("p", { class: "pixel muted" }, `${a.top} sips · sin in paradise`),
        h("div", { class: "row", style: "gap:18px;justify-content:center;flex-wrap:wrap" },
          a.holder ? h("div", { class: "card saint pres__saint" }, h("div", { class: "row" }, cupEl(64), h("div", {}, h("span", { class: "eyebrow" }, state.redeemed ? "redeemed sinner" : "cup holder"), h("p", { class: "law__text" }, a.holder.name)))) : null,
          a.saints.length ? h("div", { class: "card saint pres__saint" }, h("div", { class: "row" }, h("span", { class: "podium__avatars" }, a.saints.map((w) => h("span", { class: "av-wrap" }, pAv(w), haloIcon("crown--on")))),
            h("div", {}, h("span", { class: "eyebrow" }, "saint of the night"), h("p", { class: "law__text" }, a.saints.map((w) => w.name).join(" & "))))) : null)),
      h("div", { class: "pres__aside" }, pMeter(), h("p", { class: "muted" }, "The host can start a rematch on their phone."))));
}

function presentKey(s) {
  const p = s.play;
  const ppl = JSON.stringify(s.players.map((x) => [x.id, x.connected, x.name, x.avatar, x.sins]));
  return `P:${s.phase}:${s.gameNo}:${s.deckLeft}:${p?.step ?? ""}:${ppl}:${JSON.stringify([p?.answers, p?.drinks, p?.holder, p?.passes, p && Object.keys(p.votes || {}).length])}:${s.hostId}:${s.turnPid}:${JSON.stringify(s.rules)}`;
}

function renderPresent() {
  const key = presentKey(state);
  if (key === screenKey) return;
  const samePhase = screenKey.split(":").slice(0, 5).join(":") === key.split(":").slice(0, 5).join(":");
  screenKey = key;
  document.body.classList.remove("is-home");
  document.body.classList.add("is-present");
  document.body.classList.toggle("is-present-lobby", state.phase === "lobby");
  if (!samePhase) tick.total = state.phaseEndsAt ? Math.max(1, state.phaseEndsAt - (Date.now() + clockOffset)) : 1;
  const view = { lobby: pLobby, draw: pDraw, card: pCard, final: pFinal }[state.phase];
  const el = view();
  if (samePhase) el.classList.add("no-anim");
  if (!samePhase) stageCut(el);
  $app.replaceChildren(el);
  el.start?.();
}

// ---- sound + haptics ---------------------------------------------------------------------
// The big screen carries Sin Radio and the public moments. Phones buzz for their own moments.
const fxMem = { tick: "", hurry: "" };
function fxOnState(prev, s) {
  Fx.radio(true);
  const screen = !!s.screen;
  const ph = s.phase, was = prev?.phase;
  const step = s.play?.step, wasStep = prev?.play?.step;
  const newCard = ph === "card" && (was !== "card" || prev?.deckLeft !== s.deckLeft);
  const newResult = step === "result" && (wasStep !== "result" || newCard);
  if (screen) {
    const on = (l) => (l || []).filter((p) => p.connected).length;
    if (prev && ph === "lobby" && was === "lobby") {
      if (on(s.players) > on(prev.players)) Fx.sfx("join");
      else if (on(s.players) < on(prev.players)) Fx.sfx("leave");
    }
    if (newCard) { Fx.sfx("whoosh"); if (s.play.card.r === "K") Fx.sfx("crown", 0.4); }
    if (newResult) {
      if (s.play.last) Fx.drop();
      else if (s.play.card.r === "10") Fx.sfx("impact");
      else if (Object.keys(s.play.sips || {}).length) Fx.sfx("shot", 0.2);
      else Fx.sfx("reveal");
    }
    if (ph === "card" && step === "bomb" && prev?.play?.holder && prev.play.holder !== s.play.holder) Fx.sfx("tap");
    if (ph === "final" && was !== "final") { Fx.drop(); Fx.sfx("win", 0.9); }
    return;
  }
  const meP = s.players.find((p) => p.id === s.me);
  if (!meP) return;
  if (ph === "draw" && s.turnPid === s.me && (was !== "draw" || prev?.turnPid !== s.me)) Fx.fx("select");
  if (newResult && s.play.sips?.[s.me]) setTimeout(() => Fx.fx("shot"), 300);
  if (ph === "card" && step === "bomb" && s.play.holder === s.me && prev?.play?.holder !== s.me) Fx.haptic("hurry");
  if (ph === "card" && (step === "pick" || step === "give") && s.play.target == null && s.play.drawer !== s.me && prev?.play?.step !== step) Fx.haptic("tick");
  if (ph === "final" && was !== "final") {
    const top = Math.max(...s.players.map((p) => p.sins));
    setTimeout(() => Fx.fx(meP.sins === top ? "win" : "reveal"), 400);
  }
}
// Countdown: the big screen ticks through the last 5 seconds; a phone that still owes something buzzes at 5.
function fxTick(n) {
  if (!state || !state.phaseEndsAt || state.phase === "lobby") return;
  const key = `${state.phase}:${state.gameNo}:${state.deckLeft}:${state.play?.step ?? ""}`;
  if (state.screen) {
    if (n >= 1 && n <= 5 && state.play?.step !== "result" && fxMem.tick !== key + n) { fxMem.tick = key + n; Fx.sfx(n === 1 ? "tickLast" : "tick"); }
    return;
  }
  const p = state.play;
  const owes = (state.phase === "draw" && state.turnPid === state.me)
    || (p && ((p.step === "answer" && !p.answers?.[state.me]) || (p.step === "check" && !(state.me in (p.drinks || {}))) || (p.step === "vote" && p.drawer !== state.me && !(state.me in (p.votes || {})))
      || (["pick", "give", "truth", "quiz", "write", "cup"].includes(p.step) && p.drawer === state.me)));
  if (owes && n === 5 && fxMem.hurry !== key) { fxMem.hurry = key; Fx.haptic("hurry"); }
}

// ---- render dispatch -----------------------------------------------------------------
function keyFor(s) {
  const p = s.play;
  const base = `${s.phase}:${s.gameNo}:${s.deckLeft}`;
  if (s.phase === "lobby") return base + ":" + JSON.stringify(s.players.map((x) => [x.id, x.connected, x.name, x.avatar])) + s.hostId + ":" + (s.screens || 0);
  if (s.phase === "draw") return base + `:${s.turnPid}:${s.hostId}:${JSON.stringify(s.players.map((x) => [x.id, x.sins, x.connected]))}`;
  if (s.phase === "card") return base + `:${p?.step}:${s.hostId}:${p?.answers?.[s.me] ?? ""}:${p?.drinks?.[s.me] ?? ""}:${p?.holder ?? ""}:${p?.passes ?? 0}:${s.me in (p?.votes || {})}`;
  return base + ":" + s.hostId;
}

function render() {
  if (!state) return;
  if (state.screen) return renderPresent();
  const key = keyFor(state);
  if (key !== screenKey) {
    const prevPhase = screenKey.split(":").slice(0, 3).join(":");
    const newPhase = key.split(":").slice(0, 3).join(":");
    screenKey = key;
    document.body.classList.remove("is-home");
    tick.total = state.phaseEndsAt ? Math.max(1, state.phaseEndsAt - (Date.now() + clockOffset)) : 1;
    const view = { lobby: renderLobby, draw: renderDraw, card: renderCard, final: renderFinal }[state.phase];
    const el = view();
    if (prevPhase === newPhase) el.classList.add("no-anim");
    // A TV is watching: phones get a reaction strip that throws emojis onto the big screen.
    if (state.screens && state.phase !== "lobby") el.append(Stage.reactBar((e) => send({ t: "react", e })));
    $app.replaceChildren(el);
    if (prevPhase !== newPhase) window.scrollTo({ top: 0 });
  } else {
    // Same screen: only refresh live parts.
    const v = $app.querySelector('[data-dyn="verdict"]');
    if (v && state.play) v.replaceWith(answerBoard(state.play));
    const chip = $app.querySelector(".score-chip");
    if (chip) chip.textContent = sipLabel(me()?.sins ?? 0);
  }
}

// ---- boot -----------------------------------------------------------------------------
const bootCode = (params.get("room") || "").toUpperCase();
const presentCode = (params.get("present") || "").toUpperCase().replace(/[^A-Z]/g, "");
const saved = bootCode && loadSession(bootCode);
Fx.mount();
Stage.mount({ level: Fx.level });
Fx.autoTap();
if (presentCode.length === 4) startPresent(presentCode);
else if (params.has("present")) renderPresentSetup();
else if (saved?.pid) { session = saved; connect(); } else renderHome();
setInterval(() => { if (ws?.readyState === 1) ws.send(JSON.stringify({ t: "ping" })); }, 25000);
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && session && wantSocket && (!ws || ws.readyState >= 2)) { retry = 0; connect(); }
});

// ---- TV stage (camera, lights, live reactions, moments of the night; see stage.js) ------
// stageMove(), stageOnState() and STAGE_GAME are this game's part; the rest is the same in every game.
const stagePlayer = (id) => state.players.find((p) => p.id === id);
const stageWho = (ids, s = state) => ids.map((id) => s.players.find((p) => p.id === id)).filter(Boolean).map((p) => ({ name: p.name, avatar: p.avatar }));
function stageCut(el) {
  const [move, flash, mood] = stageMove();
  Stage.mood(mood);
  if (move && !el.classList.contains("stg-reel")) Stage.cut(el, move, { flash });
}
function stageNight() {
  const key = `${STAGE_GAME}:${state.code}:${state.gameNo}`;
  if (ui.night?.key !== key) ui.night = Stage.night(key);
  return ui.night;
}
function stageOnReact(msg) {
  if (!state?.screen) return;
  Stage.react(stagePlayer(msg.pid), msg.e, avSrc);
  if (state.phase !== "lobby") stageNight().react(msg.e);
  const now = Date.now();
  if (now - (stageOnReact.at || 0) > 220) { stageOnReact.at = now; Fx.sfx("tap"); }
}
// Final on the TV: first the replay of the night's best moments, then the podium.
function stageReel() {
  const key = `${state.code}:${state.gameNo}`;
  if (ui.reelDone === key) return null;
  if (ui.reel?.key === key) return ui.reel;
  const night = stageNight();
  const best = night.reel(3).filter((m) => m.kind !== "pending");
  if (!best.length) { ui.reelDone = key; return null; }
  ui.reel = Stage.reel(best, { avatarSrc: avSrc, brand: STAGE_BRAND, onDone: () => { ui.reelDone = key; ui.reel = null; screenKey = ""; render(); } });
  ui.reel.key = key;
  return ui.reel;
}
const STAGE_GAME = "sinners-cup";
const STAGE_BRAND = "sinner's cup · tonight";
function stageMove() {
  const ph = state.phase;
  const result = ph === "card" && state.play?.step === "result";
  const move = ph === "draw" ? "whip" : ph === "card" ? (result ? "crash" : "pan") : ph === "final" ? "crane" : null;
  const mood = ph === "lobby" ? "off" : result || state.play?.step === "cup" ? "spot" : ph === "final" ? "party" : "sweep";
  return [move, result ? "pink" : null, mood];
}
// Every card is a moment. The 4th King (the cup), a redemption vote, the bomb and a big round of drinkers stand out.
function stageOnState(prev, s) {
  const p = s.play;
  if (s.phase !== "card" || !p) return;
  const id = `${s.deckLeft}`;
  const night = stageNight();
  if (prev?.phase !== "card" || prev?.deckLeft !== s.deckLeft) night.moment(id, { kind: "pending", eyebrow: `${nameOf(p.drawer)} drew ${p.card.r}`, title: "", text: "" });
  if (p.step !== "result" || (prev?.play?.step === "result" && prev?.deckLeft === s.deckLeft)) return;
  const head = resultHeadline(p);
  const drinkers = Object.keys(p.sips || {});
  const kind = p.card.r === "K" && p.last ? (p.choice === "redeem" ? "redemption" : "cup") : p.card.r === "10" ? "bomb" : p.card.r === "J" ? "rule" : drinkers.length >= 3 ? "round" : `card-${p.card.r}`;
  const drama = { cup: 5, redemption: 5, bomb: 2, rule: 2, round: 1 }[kind] ?? 0;
  night.moment(id, { kind, eyebrow: `${nameOf(p.drawer)} drew ${p.card.r} · ${head.eyebrow}`, title: p.name, text: head.text, people: stageWho(drinkers.length ? drinkers.sort((a, b) => p.sips[b] - p.sips[a]) : [p.drawer], s), drama });
}
