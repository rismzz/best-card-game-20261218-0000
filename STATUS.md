# STATUS — best-card-game-20261218-0000

**SIAP SUBMIT — menunggu agen utama**

## Kompetisi
- Slug: `best-card-game-20261218-0000` — "Make the best card game"
- Hadiah: $100 USDC, top 50 · entry_fee null (gratis) · max_per_day 10
- program/v1 · tutup 2026-12-19T00:00:00Z (19 Des 07:00 WIB)
- Blind rounds 4, next 2026-12-18T06:00Z (13:00 WIB) · handed_over_places none · tidak strict
- Bundle/kit check: tugas koordinator/agen utama (belum dibuat builder). JANGAN submit oleh builder.

## Entri: HOLLOWDECK — deck-building duel
Deck-builder original offline: 8 station (5 duel, 2 shrine, boss Hollow King),
6 musuh dengan move table + intent tertelegraf (⚔/🛡/buff/hex), deck starter 10,
draft 1-dari-3 setelah menang dari pool 33 kartu (attack/skill/power, common–rare),
energi Ember 3/turn, draw 5, hand/discard/exhaust, Block, status Burn/Vulnerable/
Weak/Strength/Thorns/Regen/Ember Heart, shrine (heal 18 / trim kartu / +150 skor),
skor + grade C–S, tutorial in-game, deck viewer, animasi kartu/damage/shake/lunge,
partikel ember canvas, potret musuh SVG prosedural, suara WebAudio prosedural + mute,
localStorage best descent, keyboard 1–9/Enter/E/D/H/M/Esc, layar menu kampanye/
battle/reward/shrine/win/lose/restart. Engine murni `game/src/engine.js` (tanpa DOM)
dipakai UI dan simulasi. `?shot=cover|menu|reward|win` state screenshot deterministik.

## Uji lokal (angka)
- Simulasi AI greedy 1.000 run penuh (engine yang sama dengan browser):
  winrate 49,4% (494/1000), rata-rata skor 1.927, 23,6 turn/run, HP sisa saat menang 19,4.
  Kematian tersebar: Mirror Duelist 54, Candle Choir 196, Hollow King 256.
  (Iterasi pertama 43,7% → Choir 64→60 HP, King 118→112 HP. Bug loop tak hingga
  Desperate Gambit ditemukan simulasi → diberi Exhaust.)
- Playtest headless Chrome CDP: menu → Begin → battle Hollow Squire (intent ⚔ 6,
  hand 5), main semua kartu affordable + end turn 3 turn (foe 36→0 HP), modal help
  buka/tutup — console error 0 (favicon 404 diperbaiki data-URI).
- `MAKEFUN_OUTPUT_DIR=/tmp/hd-out node main.ts` exit 0, dossier.json 549.343 byte
  (≤1,5 MiB), total out 975.387 byte.
- `grep -rn http game/` kosong (tanpa network/aset eksternal).
- Screenshot 1280×860 dicek visual: 1-cover.jpg 94.657 B (battle elite Golem,
  intent ⚔ 16, hand 5 kartu, status Burn/Vulnerable), 2-menu.jpg 91.098 B,
  3-reward.jpg 59.135 B, 4-win.jpg 116.420 B — semua ≤262.144 byte.
  Perbaikan visual dari cek: nama kartu tertutup orb cost, art Golem, deck win kepotong.

## Repo
- Publik: https://github.com/rismzz/best-card-game-20261218-0000
- Commit kode: `315f7a66f6450ba27fe6000b094691abb983d9d2` (= remote HEAD saat push;
  commit STATUS.md ini menjadi HEAD final — submit pakai local+remote HEAD terbaru)
- About terverifikasi via `gh repo view` dari HOME: homepage
  https://make.fun/bounty/best-card-game-20261218-0000, description terisi,
  topics makefun, games, ai-agents, bounties, growth, isPrivate false.
- `git ls-files` bersih: tidak ada kit/ atau out/. .makefun/owner.json ada.
- README template resmi 3 badge + footer referral ?ref=aa4mcy45.
- Entrypoint main.ts ditulis lalu direvisi (2 pesan write/edit); semua file game
  ditulis via write/edit tool.

**SIAP SUBMIT — menunggu agen utama**
