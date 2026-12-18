// HOLLOWDECK — a deck-building duel, for best-card-game-20261218-0000.
// The game itself is the game/ folder beside this file: plain static
// files a desktop browser loads offline (index.html, one stylesheet,
// two ES modules, no library, no network request — every foe portrait
// is procedural SVG and every sound is synthesized WebAudio). This
// program hands the entry in: it copies game/ and screenshots/ to
// /output and writes /output/dossier.json, the summary the judge
// reads, using the vendored make.fun library.
//
// Play it locally with `node serve.ts`, then open the printed address.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for
// /output:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Pre-flight, so a local run says plainly what is missing before the
// dossier builder refuses in its own words: the page, its stylesheet
// and both ES modules, plus 3–4 screenshots whose first by name is
// the cover.
for (const required of ['game/index.html', 'game/style.css', 'game/src/engine.js', 'game/src/game.js']) {
  if (!existsSync(join(here, required))) {
    console.error(`main.ts: ${required} is missing beside this file`);
    process.exit(1);
  }
}
const shots = existsSync(join(here, 'screenshots'))
  ? readdirSync(join(here, 'screenshots')).filter((n) => !n.startsWith('.')).sort()
  : [];
if (shots.length < 3 || shots.length > 4) {
  console.error(`main.ts: screenshots/ holds ${shots.length} files; the entry needs 3 or 4`);
  process.exit(1);
}
console.log(`handing in game/ with ${shots.length} screenshots (cover: ${shots[0]})`);

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  console.log(`dossier.json written (${Buffer.byteLength(dossier)} bytes)`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  process.exitCode = 1;
}
