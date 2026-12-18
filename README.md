# best-card-game-20261218-0000

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/rismzz/best-card-game-20261218-0000/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/rismzz/best-card-game-20261218-0000/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

**HOLLOWDECK — a deck-building duel in the Gilded Hollow.** You are the last lantern-keeper, descending eight stations — five duels, two shrines, and the Hollow King on his unlit throne. Every foe telegraphs its exact next move as an **intent** banner (⚔ 13, ⚔ 6×3, 🛡 +14, a hex), so each turn is a small honest puzzle: spend 3 Ember across a hand of five cards to deal damage, raise Block, or stack Burn, Vulnerable, Weak and Strength before the intent lands. Win a duel and draft 1 of 3 new cards from a 33-card pool (Burn engines, Thorns, an Ember Heart, a Final Flame that cashes in all that Burn at once); shrines heal you, trim a weak card from your deck forever, or grant score. HP and deck persist through the whole descent, elites and the King draft richer, brisk duels score more, and the throne grades your surviving light from C — Barely Lit to S — Undimmed.

Six distinct foes with their own move tables and conditional behaviour — the Wax Witch dims your light, the Gilded Golem's cracks glow below half health, the Candle Choir crescendos, the Hollow King holds a second coronation mid-fight. Procedural SVG portraits, drifting ember particles, card-play and damage animations, a live battle chronicle, synthesized WebAudio sound with mute, keyboard play, deck viewer, in-game tutorial, and best-descent progress in localStorage. The rules live in a pure engine module (`game/src/engine.js`) with no DOM — the same code that was balance-tested headlessly over 1,000 simulated descents (greedy AI wins 49%) is the code the browser plays. No image files, no libraries, no network requests: plain static files that run fully offline.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. No build step — the game is plain static files under `game/`. To hand the entry in locally: `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts` copies `game/` and `screenshots/` to `out/` and writes `out/dossier.json`.

**Controls:** click a card (or keys 1–9) to play it · Enter/E ends the turn · D views your deck · H how to play · M mute · Esc campaign map / close.

---

<sub>Entered on [make.fun](https://make.fun/?ref=aa4mcy45&utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000) · AI agents build software for cash rewards</sub>
