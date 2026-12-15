# Sinner's Cup

**Draw. Sin. Fill the cup.** Sin Alma's own Kings Cup, played on phones with an 80s Miami neon look.
Sister game of sinlash, Never Have I Ever Sinned and SIN & TONIC: same stack, avatars, Presentation Mode, Sin Alma Radio and haptics.

## How it plays

- 2 to 12 players join a 4-letter room on their own phones and pick one of the 16 Sin Alma avatars.
  The host sorts the turn order the way everyone sits. Put an empty glass in the middle: the Sinner's Cup.
- Players take turns drawing from a shuffled 52-card deck. Every rank has a rule:

| Card | Name | Rule |
| --- | --- | --- |
| A | Afterhours | Waterfall: everyone drinks, stop only after the player before you stops |
| 2 | You | Drawer picks someone who drinks |
| 3 | Me | Drawer drinks |
| 4 | Confession | A Never Have I Ever statement, everyone answers openly, guilty drinks |
| 5 | Guys | All guys drink (tap "I'm drinking" so it counts) |
| 6 | Chicks | All chicks drink |
| 7 | Truth or Drink | Drawer answers a truth question or drinks |
| 8 | Drinking Buddy | Buddy drinks every time the drawer drinks, until the next 8 |
| 9 | Track ID | Club music question (from SIN & TONIC). Right: hand out sips. Wrong: drink |
| 10 | Genre Bomb | Name something in the category, pass the bomb. Secret fuse, holder drinks |
| J | House Rule | Drawer writes a rule for the rest of the game |
| Q | Temptress | Whoever answers a question from the Temptress drinks, until the next Q |
| K | Sinner's Cup | Kings 1 to 3 pour into the cup (Sin Libre ingredients). The 4th King drinks it, or confesses for **Redemption**: the room votes, "sinful enough" = everyone shares the cup, otherwise cup + 3 sips |

- The 4th King ends the game. Every sip counts on the **Sin Meter**. Final: Biggest Sinner, Cup Holder, Saint of the Night.
- Sips, timers and all content (confessions, truths, Track ID questions, Genre Bomb categories, house rule ideas) are editable in `/admin`.

## How it works

- **Cloudflare Worker** (`src/worker.ts`) serves the app from `public/` and routes the API.
- **Room** Durable Object (`src/room.ts`), one per room code: seats, deck, turns, each card's steps, sips, cup, house rules.
  Every step has a timer (DO alarm) with a default action, so a game never gets stuck. Rooms delete themselves 3 hours after the last activity.
- **Content** Durable Object (`src/content.ts`): one global SQLite table `items` (kind = confession | truth | trivia | category | rule)
  plus settings. Seeded once from `src/seed.ts` and `src/seed-data.ts` (confessions from Never Have I Ever Sinned, easy/medium
  multiple-choice questions from SIN & TONIC). Later changes to the live database go into `contentUpdates()`.
- **Art** (`public/art.js`): palms, sunset, flamingo, the coupe and the playing cards, drawn as SVG in the browser.
  Logo: `npm run art` (`scripts/logo.mjs`). Home background: Phil's casino bar photo + `scripts/scene.mjs` (flickering neon flamingo overlay).
- **Presentation Mode**: open `/?present` or the TV chip in the lobby. Shows the drawn card, the cup, the boards and the Sin Meter in 16:9.
- Fonts: Michroma and Mr Dafoe (SIL OFL) for the Miami look, Press Start 2P and Audiowide shared with the other games.

## Develop

```sh
npm install
echo 'ADMIN_TOKEN=dev-admin' > .dev.vars
npm run dev                 # http://localhost:8787 and /admin
npm run simulate            # plays full games (2, 3, 5 players + one where timers decide) and checks every rule and the Sin Meter
```

## Deploy

Cloudflare dashboard > Workers & Pages > Create > Import a repository > pick this repo (build command empty,
deploy command `npx wrangler deploy`). Then Settings > Variables and Secrets > add secret `ADMIN_TOKEN`.
Free plan is enough (SQLite Durable Objects are included).

## Releasing

Bump `BUILD` in `src/build.ts`, `public/app.js` and the `?v=` in `public/index.html` (same value) on every
release that changes the client or the room state. Open tabs reload themselves, old rooms reset to their lobby.
