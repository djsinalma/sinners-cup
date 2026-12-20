// Game room: one Durable Object per room code.
// It is the single source of truth for a game: seats, the deck, whose turn it is, every card's
// mini-game, sips (the Sin Meter), the Sinner's Cup and the house rules.
//
// Flow: lobby -> draw (the player on turn taps the deck) -> card (the card's steps, then "result")
// -> draw for the next seat ... The 4th King fills the Sinner's Cup: drink it or try Redemption, then final.
import { DurableObject } from "cloudflare:workers";
import type { GameContent, GameItem } from "./content";
import { CUP_INGREDIENTS, type Settings } from "./seed";
import type { Env } from "./worker";
import { AVATARS, AVATAR_IDS } from "./avatars";
import { BUILD } from "./build";

type Phase = "lobby" | "draw" | "card" | "final";
export type Rank = "A" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9" | "10" | "J" | "Q" | "K";
type Suit = "s" | "h" | "d" | "c";
interface Card { r: Rank; s: Suit }
const RANKS: Rank[] = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
const SUITS: Suit[] = ["s", "h", "d", "c"];

// One name per rank, shown on the cards and in the rules.
export const CARD_NAMES: Record<Rank, string> = {
  A: "Afterhours", "2": "You", "3": "Me", "4": "Confession", "5": "Guys", "6": "Chicks", "7": "Truth or Drink",
  "8": "Drinking Buddy", "9": "Track ID", "10": "Genre Bomb", J: "House Rule", Q: "Temptress", K: "Sinner's Cup",
};

type Step = "pick" | "answer" | "check" | "truth" | "quiz" | "give" | "bomb" | "write" | "cup" | "vote" | "result";

interface Play {
  card: Card;
  drawer: string;
  step: Step;
  item?: GameItem | null; // confession / truth / trivia / category
  options?: string[]; // trivia options, shuffled
  correct?: number; // index into options
  chosen?: number | null; // drawer's trivia answer
  target?: string | null; // pick: card 2 victim, card 8 buddy, card 9 who gets the sips
  answers?: Record<string, "guilty" | "innocent">; // card 4
  drinks?: Record<string, boolean>; // cards 5 + 6
  choice?: "truth" | "drink" | "cup" | "redeem" | null; // card 7, 4th king
  holder?: string; // card 10: who holds the bomb
  passes?: number;
  rule?: string; // card J
  votes?: Record<string, boolean>; // redemption: "sinful enough?"
  sips: Record<string, number>;
  why: Record<string, string>;
  king?: number; // which king this is (1-4)
  last?: boolean; // the game ends after this card
}

interface Player {
  id: string;
  name: string;
  token: string;
  sins: number; // sips this game = Sin Meter
  connected: boolean;
  joinedAt: number;
  seat: number;
  color: number;
  avatar: string;
  bot?: boolean; // filled seat played by the server (host adds it in the lobby)
}

interface RoomState {
  build?: string;
  code: string;
  createdAt: number;
  lastActivity: number;
  phase: Phase;
  phaseEndsAt: number | null;
  hostId: string | null;
  players: Record<string, Player>;
  parked?: Record<string, Player>; // left the lobby before the first game; kept so a reload gets the same seat back
  settings: Settings | null;
  content: GameContent | null;
  used: number[]; // content ids used this game
  gameNo: number;
  deck: Card[];
  turnPid: string | null;
  play: Play | null;
  kings: number;
  rules: { text: string; by: string }[];
  temptress: string | null;
  buddy: { from: string; to: string } | null;
  history: { card: Card; drawer: string }[];
  cupHolder: string | null;
  redeemed: boolean | null;
  botAt?: number | null; // when the next bot move is due
}

const IDLE_TTL_MS = 3 * 60 * 60 * 1000; // rooms vanish 3 hours after the last activity
const PLAYER_COLORS = 8;
const BOT_DELAY_MS: [number, number] = [1400, 3400]; // bots "think" this long before each move
const BOT_GUILTY = 0.45; // chance a bot says "I have" to a confession
const BOT_QUIZ_RIGHT = 0.5; // chance a bot knows the Track ID answer

function clean(v: unknown, max: number): string {
  return String(v ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
}
export function rid(n = 8): string {
  const abc = "abcdefghijkmnpqrstuvwxyz23456789";
  return Array.from(crypto.getRandomValues(new Uint8Array(n)), (x) => abc[x % abc.length]).join("");
}
export function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function randInt(min: number, max: number): number {
  return min + (crypto.getRandomValues(new Uint32Array(1))[0] % (Math.max(min, max) - min + 1));
}
export function newDeck(): Card[] {
  return shuffle(RANKS.flatMap((r) => SUITS.map((s) => ({ r, s }))));
}

export class Room extends DurableObject<Env> {
  state: RoomState | null = null;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => {
      this.state = (await ctx.storage.get<RoomState>("state")) ?? null;
      const s = this.state;
      if (s && s.build !== BUILD) {
        // Room from an older version: keep the code and the players, drop any game in progress.
        s.build = BUILD;
        this.resetGame(s);
        const ids = AVATARS.map((a) => a.id);
        let seat = 0;
        for (const p of Object.values(s.players ?? {}).sort((a, b) => a.joinedAt - b.joinedAt)) {
          if (!p.avatar || !AVATAR_IDS.has(p.avatar)) p.avatar = shuffle(ids)[0];
          p.sins = 0; p.seat = seat++;
        }
        await ctx.storage.put("state", s);
      }
    });
  }

  resetGame(s: RoomState) {
    s.phase = "lobby"; s.phaseEndsAt = null; s.settings = null; s.content = null; s.used = []; s.deck = []; s.turnPid = null;
    s.play = null; s.kings = 0; s.rules = []; s.temptress = null; s.buddy = null; s.history = []; s.cupHolder = null; s.redeemed = null;
  }

  async save() {
    if (!this.state) return;
    this.planBots();
    await this.ctx.storage.put("state", this.state);
    await this.schedule();
  }

  async schedule() {
    if (!this.state) return;
    const idleAt = this.state.lastActivity + IDLE_TTL_MS;
    let at = this.state.phaseEndsAt ? Math.min(this.state.phaseEndsAt, idleAt) : idleAt;
    if (this.state.botAt) at = Math.min(at, this.state.botAt);
    await this.ctx.storage.setAlarm(at);
  }

  // ---- RPC from the worker ---------------------------------------------------
  async create(code: string): Promise<boolean> {
    if (this.state && Date.now() - this.state.lastActivity < IDLE_TTL_MS) return false;
    const now = Date.now();
    const s = { build: BUILD, code, createdAt: now, lastActivity: now, hostId: null, players: {}, gameNo: 0 } as unknown as RoomState;
    this.resetGame(s);
    this.state = s;
    await this.save();
    return true;
  }

  async exists(): Promise<boolean> {
    return !!this.state && Date.now() - this.state.lastActivity < IDLE_TTL_MS;
  }

  async fetch(req: Request): Promise<Response> {
    if (req.headers.get("Upgrade") !== "websocket") return new Response("Expected websocket", { status: 426 });
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ pid: null });
    if (!(await this.exists())) {
      server.send(JSON.stringify({ t: "error", code: "no_room", message: "This room doesn't exist (anymore)." }));
      server.close(4404, "no room");
    }
    return new Response(null, { status: 101, webSocket: client });
  }

  // ---- WebSocket handlers (hibernation API) ---------------------------------
  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) {
    try { await this.handleMessage(ws, raw); }
    catch (e: any) { console.error("room message failed", this.state?.code, e?.stack || e); try { this.sendError(ws, "server", "Something glitched. Try again."); } catch {} }
  }

  async handleMessage(ws: WebSocket, raw: string | ArrayBuffer) {
    if (!this.state) return;
    let msg: any;
    try { msg = JSON.parse(typeof raw === "string" ? raw : new TextDecoder().decode(raw)); } catch { return; }
    const att = (ws.deserializeAttachment() ?? {}) as { pid: string | null };
    const s = this.state;

    if (msg.t === "ping") { ws.send(JSON.stringify({ t: "pong", serverNow: Date.now() })); return; }
    s.lastActivity = Date.now();
    if (msg.t === "join") return this.onJoin(ws, msg);
    if (msg.t === "present") return this.onPresent(ws);

    const pid = att.pid;
    if (!pid || !s.players[pid]) { this.sendError(ws, "not_joined", "Join the room first."); return; }
    const isHost = s.hostId === pid;
    const p = s.play;
    const isDrawer = !!p && p.drawer === pid;

    switch (msg.t) {
      case "react":
        return this.onReact(pid, msg.e);
      case "start":
        if (!isHost) return this.sendError(ws, "not_host", "Only the host can start.");
        return this.startGame(ws);
      case "bot": {
        // Host fills an empty seat with a bot (lobby or final screen only).
        if (!isHost || (s.phase !== "lobby" && s.phase !== "final")) return;
        const max = (await this.contentStub().publicSettings()).game.maxPlayers;
        if (Object.keys(s.players).length >= max) return this.sendError(ws, "full", "The table is full.");
        this.addBot();
        return this.commit();
      }
      case "avatar":
        if (!AVATAR_IDS.has(msg.id)) return;
        s.players[pid].avatar = msg.id;
        return this.commit();
      case "seat": {
        // Host moves a player one seat up or down (the turn order around the table).
        if (!isHost || !s.players[msg.pid]) return;
        const order = this.seatOrder();
        const i = order.indexOf(msg.pid);
        const j = i + (msg.dir === "down" ? 1 : -1);
        if (i < 0 || j < 0 || j >= order.length) return;
        [order[i], order[j]] = [order[j], order[i]];
        order.forEach((id, n) => (s.players[id].seat = n));
        return this.commit();
      }
      case "draw":
        if (s.phase !== "draw" || s.turnPid !== pid) return;
        return this.drawCard();
      case "pick": {
        if (s.phase !== "card" || !p || !isDrawer || (p.step !== "pick" && p.step !== "give")) return;
        const target = String(msg.pid ?? "");
        if (!s.players[target]) return this.sendError(ws, "bad_pick", "Pick a player.");
        if (target === pid && p.card.r === "8") return this.sendError(ws, "bad_pick", "Pick someone else.");
        p.target = target;
        return this.resolve();
      }
      case "answer":
        if (s.phase !== "card" || p?.step !== "answer" || (msg.a !== "guilty" && msg.a !== "innocent")) return;
        if (p.answers![pid]) return this.sendError(ws, "answered", "You already answered. No take-backs.");
        p.answers![pid] = msg.a;
        await this.commit();
        return this.checkAllDone();
      case "drink":
        if (s.phase !== "card" || p?.step !== "check") return;
        if (pid in p.drinks!) return;
        p.drinks![pid] = !!msg.yes;
        await this.commit();
        return this.checkAllDone();
      case "truth":
        if (s.phase !== "card" || p?.step !== "truth" || !isDrawer) return;
        p.choice = msg.choice === "truth" ? "truth" : "drink";
        return this.resolve();
      case "quiz": {
        if (s.phase !== "card" || p?.step !== "quiz" || !isDrawer) return;
        const i = Number(msg.i);
        if (!Number.isInteger(i) || i < 0 || i >= (p.options?.length ?? 0)) return;
        p.chosen = i;
        return this.resolve();
      }
      case "pass":
        if (s.phase !== "card" || p?.step !== "bomb" || p.holder !== pid) return;
        this.passBomb(pid);
        return this.commit();
      case "rule": {
        if (s.phase !== "card" || p?.step !== "write" || !isDrawer) return;
        const text = clean(msg.text, 120);
        if (text.length < 3) return this.sendError(ws, "short", "Write a rule first.");
        p.rule = text;
        return this.resolve();
      }
      case "cup":
        if (s.phase !== "card" || p?.step !== "cup" || !isDrawer) return;
        p.choice = msg.choice === "redeem" ? "redeem" : "cup";
        if (p.choice === "redeem" && this.connectedIds().length >= 2) {
          p.step = "vote"; p.votes = {};
          this.setPhaseTimer(s.settings!.timers.voteSeconds);
          return this.commit();
        }
        p.choice = "cup";
        return this.resolve();
      case "vote":
        if (s.phase !== "card" || p?.step !== "vote" || isDrawer) return;
        if (pid in p.votes!) return;
        p.votes![pid] = !!msg.yes;
        await this.commit();
        return this.checkAllDone();
      case "next":
        // The drawer (or the host) closes the result screen.
        if (s.phase !== "card" || p?.step !== "result" || (!isDrawer && !isHost)) return;
        return this.advance();
      case "skip":
        if (!isHost || s.phase === "lobby" || s.phase === "final") return;
        return this.advance();
      case "again":
        if (!isHost || s.phase !== "final") return;
        this.resetGame(s);
        return this.commit();
      case "kick": {
        if (!isHost || msg.pid === pid || !s.players[msg.pid]) return;
        for (const other of this.ctx.getWebSockets()) {
          const a = other.deserializeAttachment() as { pid: string | null };
          if (a?.pid === msg.pid) { other.send(JSON.stringify({ t: "kicked" })); other.close(4000, "kicked"); }
        }
        delete s.players[msg.pid];
        if (s.buddy && (s.buddy.from === msg.pid || s.buddy.to === msg.pid)) s.buddy = null;
        await this.commit();
        return this.checkAllDone();
      }
    }
  }

  async commit() {
    await this.save();
    this.broadcast();
  }

  async webSocketClose(ws: WebSocket) { try { if ((ws.deserializeAttachment() as any)?.screen) { this.broadcast(ws); return; } await this.onDisconnect(ws); } catch (e: any) { console.error("close failed", e?.stack || e); } }
  async webSocketError(ws: WebSocket) { try { await this.onDisconnect(ws); } catch (e: any) { console.error("error handler failed", e?.stack || e); } }

  async onDisconnect(ws: WebSocket) {
    const s = this.state;
    if (!s) return;
    const att = ws.deserializeAttachment() as { pid: string | null } | null;
    const pid = att?.pid;
    if (!pid || !s.players[pid]) return;
    const stillOpen = this.ctx.getWebSockets().some((o) => o !== ws && o.readyState === WebSocket.OPEN && (o.deserializeAttachment() as any)?.pid === pid);
    if (stillOpen) return;
    s.players[pid].connected = false;
    if (s.phase === "lobby" && !s.gameNo) { (s.parked ??= {})[pid] = s.players[pid]; delete s.players[pid]; }
    if (s.hostId === pid) s.hostId = this.humanIds()[0] ?? s.hostId;
    await this.commit();
    await this.checkAllDone();
  }

  async alarm() {
    try { await this.onAlarm(); }
    catch (e: any) {
      console.error("room alarm failed", this.state?.code, e?.stack || e);
      if (this.state?.phaseEndsAt) { this.state.phaseEndsAt = Date.now() + 3000; await this.save(); }
    }
  }

  async onAlarm() {
    const s = this.state;
    if (!s) return;
    const now = Date.now();
    if (now - s.lastActivity >= IDLE_TTL_MS) {
      for (const ws of this.ctx.getWebSockets()) ws.close(4410, "expired");
      await this.ctx.storage.deleteAll();
      this.state = null;
      return;
    }
    if (s.botAt && now >= s.botAt - 100) {
      s.botAt = null;
      if (await this.runBots()) return;
    }
    if (s.phaseEndsAt && now >= s.phaseEndsAt - 250) await this.advance();
    else await this.schedule();
  }

  // ---- Actions ---------------------------------------------------------------
  async onJoin(ws: WebSocket, msg: any) {
    const s = this.state!;
    let player = msg.pid && s.players[msg.pid];
    // Back in the lobby after a reload, a wrong tap or an app switch: same name, avatar and seat as before.
    const back = msg.pid ? s.parked?.[msg.pid] : undefined;
    if (back) delete s.parked![msg.pid];
    const clash = (o: Player) => (["avatar", "color", "seat"] as const).some((k) => (back as any)?.[k] !== undefined && (o as any)[k] === (back as any)[k]);
    if (!player && back && back.token === msg.token && s.phase === "lobby" && !Object.values(s.players).some(clash)) player = s.players[back.id] = back;
    if (player && player.token === msg.token) {
      player.connected = true;
    } else {
      const max = s.settings?.game.maxPlayers ?? (await this.contentStub().publicSettings()).game.maxPlayers;
      if (Object.keys(s.players).length >= max) return this.sendError(ws, "full", "This room is full.");
      let name = clean(msg.name, 16) || "Player";
      const taken = new Set(Object.values(s.players).map((p) => p.name.toLowerCase()));
      let n = 2;
      const base = name;
      while (taken.has(name.toLowerCase())) name = `${base.slice(0, 14)}${n++}`;
      const used = new Set(Object.values(s.players).map((p) => p.color));
      let color = 0;
      while (used.has(color) && color < PLAYER_COLORS - 1) color++;
      const takenAv = new Set(Object.values(s.players).map((p) => p.avatar));
      const freeAv = AVATARS.map((a) => a.id).filter((a) => !takenAv.has(a));
      const avatar = shuffle(freeAv.length ? freeAv : AVATARS.map((a) => a.id))[0];
      const seat = Math.max(-1, ...Object.values(s.players).map((p) => p.seat ?? 0)) + 1;
      player = { id: rid(10), name, token: rid(24), sins: 0, connected: true, joinedAt: Date.now(), seat, color, avatar };
      s.players[player.id] = player;
    }
    if (!s.hostId || !s.players[s.hostId] || !s.players[s.hostId].connected || s.players[s.hostId].bot) s.hostId = player.id;
    ws.serializeAttachment({ pid: player.id });
    ws.send(JSON.stringify({ t: "welcome", pid: player.id, token: player.token, code: s.code, build: BUILD }));
    await this.commit();
  }

  // Live reactions: a phone throws an emoji onto the big screen. Not game state: nothing is saved,
  // only Presentation Mode screens get it. One per player every 400 ms.
  private reactAt = new Map<string, number>();
  onReact(pid: string, e: unknown) {
    const i = Number(e);
    if (!Number.isInteger(i) || i < 0 || i > 5) return;
    const now = Date.now();
    if (now - (this.reactAt.get(pid) ?? 0) < 400) return;
    this.reactAt.set(pid, now);
    const out = JSON.stringify({ t: "react", pid, e: i });
    for (const ws of this.ctx.getWebSockets()) {
      if (ws.readyState !== WebSocket.OPEN || !(ws.deserializeAttachment() as any)?.screen) continue;
      try { ws.send(out); } catch { /* closing */ }
    }
  }

  // Presentation Mode: a big screen (TV, beamer) that watches the room without playing.
  async onPresent(ws: WebSocket) {
    const s = this.state!;
    ws.serializeAttachment({ pid: null, screen: true });
    ws.send(JSON.stringify({ t: "welcome", screen: true, code: s.code, build: BUILD }));
    await this.commit();
  }

  async startGame(ws: WebSocket) {
    const s = this.state!;
    if (s.phase !== "lobby" && s.phase !== "final") return;
    const content = await this.contentStub().getGameContent();
    const connected = this.connectedIds();
    if (connected.length < content.settings.game.minPlayers) {
      return this.sendError(ws, "too_few", `You need at least ${content.settings.game.minPlayers} players.`);
    }
    this.resetGame(s);
    for (const p of Object.values(s.players)) {
      if (!p.connected) delete s.players[p.id];
      else p.sins = 0;
    }
    this.seatOrder().forEach((id, n) => (s.players[id].seat = n));
    s.content = content;
    s.settings = content.settings;
    s.deck = newDeck();
    s.gameNo += 1;
    s.turnPid = this.seatOrder()[0];
    this.setPhase("draw", s.settings.timers.drawSeconds);
    await this.commit();
  }

  // ---- Engine ----------------------------------------------------------------
  connectedIds(): string[] {
    return this.seatOrder().filter((id) => this.state!.players[id].connected);
  }

  humanIds(): string[] {
    return this.connectedIds().filter((id) => !this.state!.players[id].bot);
  }

  isBot(pid: string | null | undefined): boolean {
    return !!pid && !!this.state!.players[pid]?.bot;
  }

  passBomb(pid: string) {
    const p = this.state!.play!;
    const order = this.connectedIds();
    const i = order.indexOf(pid);
    p.holder = order[(i + 1) % order.length] ?? pid;
    p.passes = (p.passes ?? 0) + 1;
  }

  // ---- Bots ------------------------------------------------------------------
  // A bot takes a free character and plays under its name. It is always "connected", never host.
  addBot() {
    const s = this.state!;
    const takenAv = new Set(Object.values(s.players).map((p) => p.avatar));
    const freeAv = AVATARS.filter((a) => !takenAv.has(a.id));
    const av = shuffle(freeAv.length ? freeAv : AVATARS)[0];
    const taken = new Set(Object.values(s.players).map((p) => p.name.toLowerCase()));
    let name = clean(av.name, 16) || "Bot";
    const base = name;
    let n = 2;
    while (taken.has(name.toLowerCase())) name = `${base.slice(0, 14)}${n++}`;
    const used = new Set(Object.values(s.players).map((p) => p.color));
    let color = 0;
    while (used.has(color) && color < PLAYER_COLORS - 1) color++;
    const seat = Math.max(-1, ...Object.values(s.players).map((p) => p.seat ?? 0)) + 1;
    const bot: Player = { id: rid(10), name, token: rid(24), sins: 0, connected: true, joinedAt: Date.now(), seat, color, avatar: av.id, bot: true };
    s.players[bot.id] = bot;
  }

  // Which bot move is waiting right now (null = none). Bots only play while a human is at the table.
  botMove(): { kind: string; pid: string } | null {
    const s = this.state!;
    if (!this.humanIds().length) return null;
    if (s.phase === "draw") return this.isBot(s.turnPid) ? { kind: "draw", pid: s.turnPid! } : null;
    const p = s.play;
    if (s.phase !== "card" || !p) return null;
    const bots = this.connectedIds().filter((id) => this.isBot(id));
    const drawerBot = this.isBot(p.drawer);
    switch (p.step) {
      case "pick": case "give": case "truth": case "quiz": case "write": case "cup":
        return drawerBot ? { kind: p.step, pid: p.drawer } : null;
      case "answer": { const id = bots.find((b) => !p.answers![b]); return id ? { kind: "answer", pid: id } : null; }
      case "check": { const id = bots.find((b) => !(b in p.drinks!)); return id ? { kind: "check", pid: id } : null; }
      case "vote": { const id = bots.find((b) => b !== p.drawer && !(b in p.votes!)); return id ? { kind: "vote", pid: id } : null; }
      case "bomb": return this.isBot(p.holder) ? { kind: "bomb", pid: p.holder! } : null;
    }
    return null;
  }

  planBots() {
    const s = this.state!;
    if (!this.botMove()) { s.botAt = null; return; }
    if (!s.botAt) s.botAt = Date.now() + randInt(BOT_DELAY_MS[0], BOT_DELAY_MS[1]);
  }

  // Makes one bot move. Returns true when it changed the game (the state is then saved).
  async runBots(): Promise<boolean> {
    const s = this.state!;
    const m = this.botMove();
    if (!m) return false;
    const p = s.play;
    const others = this.connectedIds().filter((id) => id !== m.pid);
    const chance = (x: number) => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32 < x;
    switch (m.kind) {
      case "draw": await this.drawCard(); return true;
      case "pick": case "give":
        p!.target = others.length ? shuffle(others)[0] : m.pid;
        await this.resolve(); return true;
      case "truth": p!.choice = "drink"; await this.resolve(); return true; // a bot has no secrets to tell
      case "quiz": {
        const n = p!.options?.length ?? 0;
        const wrong = Array.from({ length: n }, (_, i) => i).filter((i) => i !== p!.correct);
        p!.chosen = chance(BOT_QUIZ_RIGHT) || !wrong.length ? p!.correct ?? 0 : shuffle(wrong)[0];
        await this.resolve(); return true;
      }
      case "write": p!.rule = this.pickItem("rule")?.text ?? "Drink with your weak hand only."; await this.resolve(); return true;
      case "cup": p!.choice = "cup"; await this.resolve(); return true;
      case "answer": p!.answers![m.pid] = chance(BOT_GUILTY) ? "guilty" : "innocent"; break;
      case "check": p!.drinks![m.pid] = chance(0.5); break;
      case "vote": p!.votes![m.pid] = chance(0.5); break;
      case "bomb": this.passBomb(m.pid); break;
    }
    await this.commit();
    await this.checkAllDone();
    return true;
  }

  seatOrder(): string[] {
    return Object.values(this.state!.players).sort((a, b) => (a.seat ?? 0) - (b.seat ?? 0) || a.joinedAt - b.joinedAt).map((p) => p.id);
  }

  setPhase(phase: Phase, seconds: number | null) {
    const s = this.state!;
    s.phase = phase;
    s.phaseEndsAt = seconds ? Date.now() + seconds * 1000 : null;
  }

  setPhaseTimer(seconds: number) {
    this.state!.phaseEndsAt = Date.now() + seconds * 1000;
  }

  // Next connected player clockwise after `pid` (seat order wraps around).
  nextSeat(pid: string | null): string | null {
    const s = this.state!;
    const order = this.seatOrder();
    if (!order.length) return null;
    const start = pid ? order.indexOf(pid) : -1;
    for (let k = 1; k <= order.length; k++) {
      const id = order[(start + k + order.length) % order.length];
      if (s.players[id]?.connected) return id;
    }
    return null;
  }

  pickItem(kind: keyof GameContent): GameItem | null {
    const s = this.state!;
    const pool = (s.content?.[kind] as GameItem[] | undefined) ?? [];
    if (!pool.length) return null;
    let fresh = pool.filter((x) => !s.used.includes(x.id));
    if (!fresh.length) { s.used = s.used.filter((id) => !pool.some((x) => x.id === id)); fresh = pool; }
    const item = fresh[randInt(0, fresh.length - 1)];
    s.used.push(item.id);
    return item;
  }

  async checkAllDone() {
    const s = this.state!;
    const p = s.play;
    if (s.phase === "draw" && s.turnPid && !s.players[s.turnPid]?.connected) {
      s.turnPid = this.nextSeat(s.turnPid);
      this.setPhase("draw", s.settings!.timers.drawSeconds);
      return this.commit();
    }
    if (s.phase !== "card" || !p) return;
    const online = this.connectedIds();
    if (p.step === "answer" && online.every((id) => p.answers![id])) return this.resolve();
    if (p.step === "check" && online.every((id) => id in p.drinks!)) return this.resolve();
    if (p.step === "vote" && online.filter((id) => id !== p.drawer).every((id) => id in p.votes!)) return this.resolve();
  }

  async drawCard() {
    const s = this.state!;
    const card = s.deck.shift();
    if (!card) { this.setPhase("final", null); return this.commit(); }
    const drawer = s.turnPid!;
    const t = s.settings!.timers;
    const play: Play = { card, drawer, step: "result", sips: {}, why: {} };
    s.play = play;
    s.history = [{ card, drawer }, ...s.history].slice(0, 8);
    this.setPhase("card", null);
    let timer = t.resultSeconds;
    switch (card.r) {
      case "A": this.everyoneDrinks(s.settings!.sips.group, "afterhours"); timer = t.afterhoursSeconds; break;
      case "2": play.step = "pick"; timer = t.pickSeconds; break;
      case "3": this.addSips(drawer, s.settings!.sips.me, "drew a 3"); break;
      case "4": play.step = "answer"; play.answers = {}; play.item = this.pickItem("confession"); timer = t.answerSeconds; break;
      case "5": case "6": play.step = "check"; play.drinks = {}; timer = t.checkSeconds; break;
      case "7": play.step = "truth"; play.item = this.pickItem("truth"); timer = t.truthSeconds; break;
      case "8": play.step = "pick"; timer = t.pickSeconds; break;
      case "9": {
        play.step = "quiz";
        play.item = this.pickItem("trivia");
        const opts: string[] = play.item?.data?.o ?? [];
        if (!play.item || opts.length < 2) { play.step = "result"; break; }
        play.options = shuffle(opts);
        play.correct = play.options.indexOf(opts[0]);
        play.chosen = null;
        timer = t.quizSeconds;
        break;
      }
      case "10": play.step = "bomb"; play.item = this.pickItem("category"); play.holder = drawer; play.passes = 0; timer = randInt(t.bombMinSeconds, t.bombMaxSeconds); break;
      case "J": play.step = "write"; timer = t.ruleSeconds; break;
      case "Q": s.temptress = drawer; break;
      case "K":
        s.kings += 1;
        play.king = s.kings;
        if (s.kings >= 4) { play.step = "cup"; play.last = true; timer = t.cupSeconds; }
        break;
    }
    this.setPhaseTimer(timer);
    await this.commit();
  }

  addSips(pid: string, n: number, why: string) {
    const s = this.state!;
    const p = s.play!;
    if (!s.players[pid] || n <= 0) return;
    p.sips[pid] = (p.sips[pid] ?? 0) + n;
    p.why[pid] = p.why[pid] ? `${p.why[pid]} + ${why}` : why;
    s.players[pid].sins += n;
    // Drinking Buddy (card 8): drinks along every time their partner drinks.
    const b = s.buddy;
    if (b && b.from === pid && b.to !== pid && s.players[b.to]) {
      p.sips[b.to] = (p.sips[b.to] ?? 0) + n;
      p.why[b.to] = p.why[b.to] ? `${p.why[b.to]} + buddy of ${s.players[pid].name}` : `buddy of ${s.players[pid].name}`;
      s.players[b.to].sins += n;
    }
  }

  everyoneDrinks(n: number, why: string) {
    for (const id of this.connectedIds()) this.addSips(id, n, why);
  }

  // A step is complete (player action or default after the timer): work out who drinks, show the result.
  async resolve() {
    const s = this.state!;
    const p = s.play!;
    const sp = s.settings!.sips;
    const t = s.settings!.timers;
    let timer = t.resultSeconds;
    const others = this.connectedIds().filter((id) => id !== p.drawer);
    switch (p.card.r) {
      case "2":
        if (!p.target || !s.players[p.target]) p.target = others.length ? shuffle(others)[0] : p.drawer;
        this.addSips(p.target, sp.you, `picked by ${s.players[p.drawer]?.name ?? "the drawer"}`);
        break;
      case "4":
        for (const [id, a] of Object.entries(p.answers ?? {})) if (a === "guilty") this.addSips(id, sp.confession, "guilty");
        break;
      case "5": case "6":
        for (const [id, yes] of Object.entries(p.drinks ?? {})) if (yes) this.addSips(id, sp.group, p.card.r === "5" ? "guys drink" : "chicks drink");
        break;
      case "7":
        if (p.choice !== "truth") { p.choice = "drink"; this.addSips(p.drawer, sp.truth, "chose to drink"); }
        else timer = Math.max(timer, 20);
        break;
      case "8":
        if (!p.target || !s.players[p.target] || p.target === p.drawer) p.target = others.length ? shuffle(others)[0] : null;
        s.buddy = p.target ? { from: p.drawer, to: p.target } : null;
        break;
      case "9":
        if (p.step === "quiz") {
          if (p.chosen != null && p.chosen === p.correct && others.length) {
            p.step = "give"; p.target = null;
            this.setPhaseTimer(t.pickSeconds);
            return this.commit();
          }
          if (p.chosen !== p.correct || p.chosen == null) this.addSips(p.drawer, sp.trivia, p.chosen == null ? "no answer" : "wrong answer");
        } else if (p.step === "give") {
          if (!p.target || !s.players[p.target]) p.target = others.length ? shuffle(others)[0] : p.drawer;
          this.addSips(p.target, sp.trivia, `${s.players[p.drawer]?.name ?? "the drawer"} knew the answer`);
        }
        break;
      case "10":
        if (p.holder) this.addSips(p.holder, sp.bomb, "holding the bomb");
        break;
      case "J": {
        let rule = p.rule;
        if (!rule) { rule = this.pickItem("rule")?.text ?? "Drink with your weak hand only."; p.rule = rule; }
        s.rules = [...s.rules, { text: rule, by: p.drawer }].slice(-6);
        break;
      }
      case "K":
        if (p.last) {
          if (p.choice === "redeem") {
            const votes = Object.entries(p.votes ?? {}).filter(([id]) => s.players[id]);
            const yes = votes.filter(([, v]) => v).length;
            s.redeemed = votes.length > 0 && yes * 2 >= votes.length; // ties go to the sinner
            if (s.redeemed) { this.everyoneDrinks(sp.group, "shared the Sinner's Cup"); s.cupHolder = p.drawer; }
            else { this.addSips(p.drawer, sp.cup + sp.redemptionFail, "redemption denied"); s.cupHolder = p.drawer; }
          } else {
            p.choice = "cup";
            s.redeemed = null;
            this.addSips(p.drawer, sp.cup, "drank the Sinner's Cup");
            s.cupHolder = p.drawer;
          }
        }
        break;
    }
    p.step = "result";
    this.setPhaseTimer(timer);
    await this.commit();
  }

  // Timer ran out or the host skipped: take the default for the current step.
  async advance() {
    const s = this.state!;
    const p = s.play;
    if (s.phase === "draw") {
      if (s.turnPid && s.players[s.turnPid]?.connected) return this.drawCard();
      s.turnPid = this.nextSeat(s.turnPid);
      this.setPhase("draw", s.settings!.timers.drawSeconds);
      return this.commit();
    }
    if (s.phase !== "card" || !p) return;
    if (p.step === "cup") { p.choice = "cup"; return this.resolve(); }
    if (p.step !== "result") return this.resolve();
    // Result shown: next player's turn, or the end after the 4th King.
    if (p.last || !s.deck.length) {
      this.setPhase("final", null);
      return this.commit();
    }
    s.turnPid = this.nextSeat(p.drawer);
    s.play = null;
    this.setPhase("draw", s.settings!.timers.drawSeconds);
    await this.commit();
  }

  // ---- Views -----------------------------------------------------------------
  contentStub() {
    return this.env.CONTENT.get(this.env.CONTENT.idFromName("global"));
  }

  sendError(ws: WebSocket, code: string, message: string) {
    ws.send(JSON.stringify({ t: "error", code, message }));
  }

  broadcast(closing?: WebSocket) {
    const sockets = this.ctx.getWebSockets().filter((w) => w !== closing);
    const screens = sockets.filter((w) => w.readyState === WebSocket.OPEN && (w.deserializeAttachment() as any)?.screen).length;
    let screenView: string | null = null;
    for (const ws of sockets) {
      const att = ws.deserializeAttachment() as { pid: string | null; screen?: boolean } | null;
      if (!att?.pid && !att?.screen) continue;
      try {
        if (att.screen) ws.send(screenView ??= JSON.stringify({ ...this.view(null), screen: true, screens }));
        else ws.send(JSON.stringify({ ...this.view(att.pid!), screens }));
      } catch { /* socket closing */ }
    }
  }

  // pid null = the Presentation Mode screen: sees what everyone sees.
  view(pid: string | null) {
    const s = this.state!;
    const p = s.play;
    const players = this.seatOrder().map((id) => s.players[id]).map((x) => ({
      id: x.id, name: x.name, sins: x.sins, connected: x.connected, color: x.color, avatar: x.avatar, seat: x.seat, bot: !!x.bot,
    }));
    const hideTimer = s.phase === "card" && p?.step === "bomb"; // the bomb's fuse is secret
    const out: any = {
      t: "state",
      build: BUILD,
      serverNow: Date.now(),
      code: s.code,
      me: pid,
      hostId: s.hostId,
      phase: s.phase,
      phaseEndsAt: hideTimer ? null : s.phaseEndsAt,
      gameNo: s.gameNo,
      players,
      turnPid: s.turnPid,
      deckLeft: s.deck?.length ?? 52,
      kings: s.kings ?? 0,
      cup: CUP_INGREDIENTS.slice(0, Math.min(4, s.kings ?? 0)),
      ingredients: CUP_INGREDIENTS,
      rules: s.rules ?? [],
      temptress: s.temptress,
      buddy: s.buddy,
      history: s.history ?? [],
      cupHolder: s.cupHolder,
      redeemed: s.redeemed,
      names: CARD_NAMES,
      sips: s.settings?.sips ?? null,
    };
    if (p) {
      const done = p.step === "result";
      out.play = {
        card: p.card, name: CARD_NAMES[p.card.r], drawer: p.drawer, step: p.step, king: p.king ?? null, last: !!p.last,
        text: p.item?.text ?? null,
        options: p.options ?? null,
        correct: done || p.step === "give" ? p.correct ?? null : null,
        chosen: p.chosen ?? null,
        fact: (done || p.step === "give") && p.card.r === "9" ? p.item?.data?.x ?? null : null,
        target: p.target ?? null,
        answers: p.answers ?? null,
        drinks: p.drinks ?? null,
        choice: p.choice ?? null,
        holder: p.holder ?? null,
        passes: p.passes ?? 0,
        rule: p.rule ?? null,
        votes: p.step === "vote" ? Object.fromEntries(Object.keys(p.votes ?? {}).map((id) => [id, true])) : p.votes ?? null, // secret until the result
        sips: done ? p.sips : {},
        why: done ? p.why : {},
      };
      if (p.card.r === "A") out.play.chain = this.chainFrom(p.drawer);
    }
    return out;
  }

  // Afterhours waterfall order: drawer first, then clockwise.
  chainFrom(pid: string): string[] {
    const order = this.connectedIds();
    const i = Math.max(0, order.indexOf(pid));
    return [...order.slice(i), ...order.slice(0, i)];
  }
}
