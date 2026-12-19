// Plays full Sinner's Cup games against a running server (wrangler dev) and checks the rules.
// Usage: node scripts/simulate.mjs [baseUrl] [adminToken] [playerCounts, e.g. 2,3,5]
const BASE = process.argv[2] || "http://127.0.0.1:8787";
const ADMIN = process.argv[3] || "dev-admin";
const COUNTS = (process.argv[4] || "2,3,5").split(",").map(Number);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let restore = null;
const assert = async (c, m) => { if (!c) { console.error("FAIL:", m); if (restore) await restore(); process.exit(1); } else console.log("ok  ", m); };
const pickOne = (a) => a[Math.floor(Math.random() * a.length)];

const admin = (method, path, body) => fetch(`${BASE}/api/admin/${path}`, { method, headers: { authorization: `Bearer ${ADMIN}`, "content-type": "application/json" }, body: body && JSON.stringify(body) }).then((r) => r.json());
const content = await admin("GET", "content");
const original = content.settings;
const count = (k) => content.items.filter((i) => i.kind === k).length;
await assert(count("confession") === 150 && count("trivia") >= 100 && count("truth") >= 50 && count("category") >= 40 && count("rule") >= 15,
  `seeded content: ${["confession", "truth", "trivia", "category", "rule"].map((k) => `${count(k)} ${k}`).join(", ")}`);
await assert((await fetch(`${BASE}/api/admin/content`, { headers: { authorization: "Bearer nope" } })).status === 401, "admin API rejects wrong token");
const added = await admin("POST", "items", { kind: "confession", text: "Never have I ever tested an admin panel." });
await assert(added.text === "tested an admin panel", `admin strips the opener: "${added.text}"`);
await admin("DELETE", `items/${added.id}`);
const tq = await admin("POST", "items", { kind: "trivia", text: "Test?", data: { o: ["Yes", "No"], x: "fact" } });
await assert(tq.data.o.length === 2 && tq.data.x === "fact", "admin saves a Track ID question with options");
await admin("DELETE", `items/${tq.id}`);

restore = () => admin("PUT", "settings", original);
const T = { drawSeconds: 2, pickSeconds: 2, answerSeconds: 2, checkSeconds: 2, truthSeconds: 2, quizSeconds: 2, bombMinSeconds: 1, bombMaxSeconds: 2, ruleSeconds: 2, cupSeconds: 2, voteSeconds: 2, resultSeconds: 1, afterhoursSeconds: 1 };
await admin("PUT", "settings", { ...original, timers: T });

async function game(N, { lazy = false, redeem = null, bots = 0 } = {}) {
  console.log(`\n===== ${N} players${bots ? ` + ${bots} bots` : ""}${lazy ? " (some never act: timers decide)" : ""} =====`);
  if (bots) await admin("PUT", "settings", { ...original, timers: Object.fromEntries(Object.entries(T).map(([k, v]) => [k, Math.max(v, 1) * 4])) });
  const { code } = await fetch(`${BASE}/api/rooms`, { method: "POST" }).then((r) => r.json());
  const names = ["Kim", "Lou", "Max", "Rae", "Ida", "Jo"].slice(0, N);
  const players = names.map((name) => {
    const p = { name, state: null, errors: [], ws: new WebSocket(`${BASE.replace("http", "ws")}/api/rooms/${code}/ws`) };
    p.ready = new Promise((res) => {
      p.ws.onopen = () => p.ws.send(JSON.stringify({ t: "join", name }));
      p.ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.t === "welcome") { p.pid = m.pid; res(); } if (m.t === "state") p.state = m; if (m.t === "error") p.errors.push(m.code); };
    });
    p.send = (m) => p.ws.send(JSON.stringify(m));
    return p;
  });
  for (const p of players) { await p.ready; await sleep(30); }
  const tv = { states: [], ws: new WebSocket(`${BASE.replace("http", "ws")}/api/rooms/${code}/ws`) };
  tv.ws.onopen = () => tv.ws.send(JSON.stringify({ t: "present" }));
  tv.ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.t === "state") tv.states.push(m); };
  await sleep(300);
  const host = players[0];
  await assert(tv.states.at(-1)?.screen && tv.states.at(-1).players.length === N && host.state.screens === 1, "Presentation Mode screen joins as spectator, not as a player");
  // Host moves the last player to the front of the turn order.
  const lastPid = players.at(-1).pid;
  for (let i = 0; i < N - 1; i++) { host.send({ t: "seat", pid: lastPid, dir: "up" }); await sleep(60); }
  await assert(host.state.players[0].id === lastPid, "host can reorder seats");
  for (let i = 0; i < bots; i++) { host.send({ t: "bot" }); await sleep(80); }
  const botIds = host.state.players.filter((x) => x.bot).map((x) => x.id);
  if (bots) await assert(botIds.length === bots && host.state.hostId === host.pid, `host adds ${bots} bots, stays host`);
  host.send({ t: "start" });
  const by = Object.fromEntries(players.map((p) => [p.pid, p]));
  const nameOf = (id) => host.state.players.find((x) => x.id === id)?.name ?? id;
  const expected = Object.fromEntries(host.state.players.map((p) => [p.id, 0]));
  let botDraws = 0, botAnswers = 0;
  const seen = new Set();
  let draws = 0, kings = 0, results = 0, lastResultKey = "", firstDrawer = null, buddy = null;
  const lazyIds = new Set([...(lazy ? players.filter((_, i) => i % 2 === 1).map((p) => p.pid) : []), ...botIds]);

  for (let guard = 0; guard < 60000; guard++) {
    const s = host.state;
    if (s.phase === "final") break;
    if (s.phase === "draw") {
      if (!firstDrawer) firstDrawer = s.turnPid;
      const key = `draw:${s.deckLeft}`;
      if (!seen.has(key)) { seen.add(key); if (!lazyIds.has(s.turnPid)) by[s.turnPid].send({ t: "draw" }); }
    }
    if (s.phase === "card" && s.play) {
      const p = s.play;
      const stepKey = `${s.deckLeft}:${p.step}`;
      if (!seen.has(stepKey)) {
        seen.add(stepKey);
        if (p.step !== "result") draws += 0;
        const drawer = by[p.drawer];
        const acts = !lazyIds.has(p.drawer);
        const others = players.filter((x) => x.pid !== p.drawer);
        switch (p.step) {
          case "pick": case "give": if (acts) drawer.send({ t: "pick", pid: pickOne(s.players.filter((x) => x.id !== p.drawer)).id }); break;
          case "answer": for (const x of players) if (!lazyIds.has(x.pid)) x.send({ t: "answer", a: pickOne(["guilty", "innocent"]) }); break;
          case "check": for (const x of players) if (!lazyIds.has(x.pid)) x.send({ t: "drink", yes: Math.random() < 0.5 }); break;
          case "truth": if (acts) drawer.send({ t: "truth", choice: pickOne(["truth", "drink"]) }); break;
          case "quiz": if (acts) drawer.send({ t: "quiz", i: Math.floor(Math.random() * p.options.length) }); break;
          case "bomb": (async () => { for (let k = 0; k < 3; k++) { await sleep(120); const h = host.state.play?.holder; if (h && !lazyIds.has(h) && host.state.play?.step === "bomb") by[h].send({ t: "pass" }); } })(); break;
          case "write": if (acts) drawer.send({ t: "rule", text: `Rule number ${s.deckLeft}` }); break;
          case "cup": if (acts) drawer.send({ t: "cup", choice: redeem === null ? pickOne(["cup", "redeem"]) : redeem ? "redeem" : "cup" }); break;
          case "vote": for (const x of others) if (!lazyIds.has(x.pid)) x.send({ t: "vote", yes: Math.random() < 0.6 }); break;
          case "result": break;
        }
      }
      if (p.step === "result") {
        const rk = `${s.deckLeft}`;
        if (rk !== lastResultKey) {
          lastResultKey = rk;
          results++;
          draws++;
          for (const [id, n] of Object.entries(p.sips)) expected[id] += n;
          if (botIds.includes(p.drawer)) botDraws++;
          if (p.card.r === "4") botAnswers += botIds.filter((id) => p.answers?.[id]).length;
          if (p.card.r === "K") kings++;
          if (p.card.r === "8") buddy = p.target ? { from: p.drawer, to: p.target } : null;
          if (p.card.r === "J") await assert(s.rules.at(-1)?.text?.length > 2, `J: house rule "${s.rules.at(-1)?.text}"`);
          if (p.card.r === "Q") await assert(s.temptress === p.drawer, "Q: drawer becomes Temptress");
          if (p.card.r === "A") await assert(Object.keys(p.sips).length >= players.length, "A: everyone drinks (Afterhours)");
          if (p.card.r === "3") await assert(p.sips[p.drawer] >= 3, "3: drawer drinks 3");
          if (p.card.r === "4") { const g = Object.entries(p.answers).filter(([, a]) => a === "guilty").map(([id]) => id); await assert(g.every((id) => p.sips[id] >= 1), `4: ${g.length} guilty drank`); }
          if (p.card.r === "9") await assert(p.correct != null && p.options.length >= 2, `9: Track ID ${p.chosen === p.correct ? "right" : "wrong"} (${Object.keys(p.sips).length} drinker)`);
          if (p.card.r === "10") await assert(p.sips[p.holder] >= 2, `10: bomb blew on the holder after ${p.passes} passes`);
          // Buddy drinks along with their partner.
          if (buddy && p.card.r !== "8" && p.sips[buddy.from] && expected[buddy.to] != null) await assert((p.sips[buddy.to] ?? 0) >= p.sips[buddy.from], `8: buddy ${nameOf(buddy.to)} drinks with ${nameOf(buddy.from)}`);
          if (p.last) await assert(s.cupHolder === p.drawer, `4th King: ${nameOf(p.drawer)} ${p.choice === "redeem" ? (s.redeemed ? "redeemed, everyone shares the cup" : "redemption denied") : "drinks the cup"}`);
          // Sin Meter = every sip ever shown.
          const ok = s.players.every((x) => x.sins === expected[x.id]);
          if (!ok) await assert(false, `sin meter mismatch ${JSON.stringify(s.players.map((x) => [x.name, x.sins, expected[x.id]]))}`);
          if (!lazyIds.has(p.drawer) && Math.random() < 0.7) by[p.drawer].send({ t: "next" });
        }
      }
    }
    await sleep(15);
  }
  const s = host.state;
  await assert(s.phase === "final", `game over after ${draws} cards`);
  await assert(kings === 4 && s.kings === 4, "the game ends with the 4th King");
  await assert(firstDrawer === lastPid, "first seat draws first");
  await assert(s.deckLeft === 52 - draws, `deck count adds up (${s.deckLeft} left)`);
  await assert(s.players.every((x) => x.sins === expected[x.id]), `final sin meter matches every sip (${s.players.map((x) => `${x.name} ${x.sins}`).join(", ")})`);
  await assert(tv.states.at(-1)?.phase === "final", "TV screen reached the final");
  if (bots) await assert(botDraws > 0, `bots drew ${botDraws} cards and answered ${botAnswers} confessions on their own`);
  if (bots) await admin("PUT", "settings", { ...original, timers: T });
  const unexpected = players.flatMap((p) => p.errors).filter((e) => !["answered", "bad_pick"].includes(e));
  await assert(!unexpected.length, `no unexpected errors (${unexpected.join(",") || "none"})`);
  host.send({ t: "again" });
  await sleep(200);
  await assert(host.state.phase === "lobby" && host.state.kings === 0, "Play again resets to the lobby");
  for (const p of players) p.ws.close();
  tv.ws.close();
}

try {
  for (const n of COUNTS) await game(n, { redeem: n % 2 === 1 });
  await game(4, { lazy: true });
  await game(1, { bots: 2 });
} finally {
  await restore();
}
console.log("\nall good");
process.exit(0);
