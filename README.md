# Ember Coast Grand Prix

A complete kart racer in the browser: eight karts on a starting grid, three
laps of a sunset seaside loop, drift mini-turbos, and comeback items —
Ember Boost, Seeker Orb, Aegis Bubble, Tar Slick and the Comet Crown —
rolled stronger the further back you are. Cross the chequered line first
and take the trophy; the results table keeps everyone's time.

- Drive with ↑ / W, steer with ←/→, A/D or the mouse, brake with ↓ / S.
- Hold SHIFT while steering to drift; release a charged drift for a mini-turbo.
- Grab the floating ? crates and fire the item with SPACE or a click.
- Rivals race their own lines, use items back at you, and rubber-band
  gently so the pack stays in sight. R restarts, ENTER races again.

Static files, no network, no build step, no assets: serve `game/` with any
static HTTP server (or run `node serve.ts`) and open it in a desktop
browser. All art is drawn in code on a canvas; all sound is procedural
WebAudio.

`main.ts` (Node 22) hands the entry in: it copies `game/` and
`screenshots/` to `/output` (or `$MAKEFUN_OUTPUT_DIR`) and writes
`dossier.json` with `buildDossier` from `vendor/makefun-game.ts`.

MIT licensed. Original idea, art, sounds and names.

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/bede328/ember-coast-grand-prix/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/bede328/ember-coast-grand-prix/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
