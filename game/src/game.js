// HOLLOWDECK — browser UI. All rules live in engine.js; this file
// renders state, animates the events the engine returns, and plays
// procedural WebAudio. No assets, no network, works from file://.
import {
  CARDS, FOES, STATIONS, rng, createRun, startBattle, canPlay, playCard,
  endTurn, intentText, rewardChoices, draftCard, shrineHeal, shrineTrim,
  finishBattleScore, runGrade,
} from './engine.js';

const $ = (sel) => document.querySelector(sel);
const stage = $('#stage');
const shot = new URLSearchParams(location.search).get('shot');

// ---------- persistent progress ----------
const store = {
  get best() { try { return JSON.parse(localStorage.getItem('hollowdeck-best') || 'null'); } catch { return null; } },
  set best(v) { try { localStorage.setItem('hollowdeck-best', JSON.stringify(v)); } catch { /* private mode */ } },
  get muted() { try { return localStorage.getItem('hollowdeck-muted') === '1'; } catch { return false; } },
  set muted(v) { try { localStorage.setItem('hollowdeck-muted', v ? '1' : '0'); } catch { /* ignore */ } },
};

// ---------- procedural sound ----------
let audio = null;
function tone(freq, dur, type = 'sine', gain = 0.12, slide = 0) {
  if (store.muted) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const t = audio.currentTime;
    const osc = audio.createOscillator();
    const g = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(audio.destination);
    osc.start(t); osc.stop(t + dur);
  } catch { /* audio unavailable */ }
}
const sfx = {
  play: () => { tone(520, 0.12, 'triangle', 0.1, 240); },
  hit: () => { tone(160, 0.18, 'sawtooth', 0.12, -90); tone(90, 0.22, 'square', 0.06, -40); },
  hurt: () => { tone(220, 0.25, 'sawtooth', 0.11, -130); },
  block: () => { tone(340, 0.14, 'triangle', 0.1); tone(510, 0.18, 'triangle', 0.07); },
  heal: () => { [523, 659, 784].forEach((f, i) => setTimeout(() => tone(f, 0.22, 'sine', 0.09), i * 90)); },
  burn: () => { tone(700, 0.3, 'sawtooth', 0.05, -420); },
  win: () => { [392, 523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.34, 'triangle', 0.11), i * 130)); },
  lose: () => { [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.4, 'sine', 0.11), i * 190)); },
  draft: () => { tone(880, 0.16, 'triangle', 0.1); setTimeout(() => tone(1318, 0.24, 'triangle', 0.09), 110); },
};

// ---------- ember particle backdrop ----------
(function embers() {
  const cv = $('#embers');
  const ctx = cv.getContext('2d');
  let W; let H; let parts = [];
  function resize() {
    W = cv.width = innerWidth; H = cv.height = innerHeight;
    parts = Array.from({ length: 70 }, () => ({
      x: Math.random() * W, y: Math.random() * H,
      r: 0.8 + Math.random() * 2.2, s: 0.25 + Math.random() * 0.8,
      drift: Math.random() * Math.PI * 2,
    }));
  }
  resize(); addEventListener('resize', resize);
  (function frame(t) {
    ctx.clearRect(0, 0, W, H);
    for (const p of parts) {
      p.y -= p.s; p.x += Math.sin(t / 900 + p.drift) * 0.35;
      if (p.y < -6) { p.y = H + 6; p.x = Math.random() * W; }
      const glow = 0.35 + 0.3 * Math.sin(t / 500 + p.drift * 3);
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255, ${150 + Math.floor(glow * 60)}, 60, ${glow})`;
      ctx.fill();
    }
    requestAnimationFrame(frame);
  })(0);
})();

// ---------- foe portraits (procedural SVG per kind) ----------
function foeArt(foe) {
  const h = foe.hue;
  const robe = `hsl(${h} 38% 26%)`;
  const robeDark = `hsl(${h} 42% 16%)`;
  const trim = `hsl(${h} 70% 58%)`;
  const face = `hsl(${h} 30% 72%)`;
  let extra = '';
  if (foe.kind === 'knight') extra = `
    <path d="M118 62 L182 62 L176 22 L124 22 Z" fill="#8d99ae"/><rect x="146" y="30" width="8" height="34" fill="#2b2d42"/>
    <path d="M196 150 L246 138 L246 210 Q221 236 196 210 Z" fill="#6d7b94" stroke="${trim}" stroke-width="4"/>
    <path d="M221 150 L221 214 M202 172 L240 172" stroke="${trim}" stroke-width="5"/>`;
  if (foe.kind === 'witch') extra = `
    <path d="M96 66 L204 66 L168 6 Q150 -8 138 18 L126 52 Z" fill="#2d1b4e"/>
    <ellipse cx="150" cy="68" rx="66" ry="12" fill="#3c2566"/>
    <circle cx="222" cy="196" r="26" fill="#4a2c6d"/><path d="M204 182 Q222 168 240 182" stroke="#c9a7eb" stroke-width="5" fill="none"/>
    <circle cx="214" cy="190" r="4" fill="#a7f3c9"/><circle cx="232" cy="200" r="3" fill="#a7f3c9"/>`;
  if (foe.kind === 'golem') extra = `
    <rect x="46" y="116" width="54" height="96" rx="14" fill="#96762a"/><rect x="200" y="116" width="54" height="96" rx="14" fill="#96762a"/>
    <rect x="46" y="116" width="54" height="26" rx="12" fill="#b8933a"/><rect x="200" y="116" width="54" height="26" rx="12" fill="#b8933a"/>
    <path d="M104 128 L124 152 L112 178 M196 128 L176 152 L188 178" stroke="#5e4a14" stroke-width="4" fill="none"/>
    <circle cx="150" cy="196" r="19" fill="#ffd166"/><circle cx="150" cy="196" r="9" fill="#ff8a3c"/>`;
  if (foe.kind === 'duelist') extra = `
    <ellipse cx="238" cy="140" rx="34" ry="52" fill="#bcd9f2" stroke="#7fa8c9" stroke-width="6"/>
    <path d="M222 108 L254 172" stroke="#ffffff" stroke-width="6" opacity=".65"/>
    <path d="M116 58 Q150 30 184 58 L184 84 Q150 66 116 84 Z" fill="#dfe9f5"/>
    <path d="M70 210 L118 128" stroke="#dfe9f5" stroke-width="7" stroke-linecap="round"/>`;
  if (foe.kind === 'choir') extra = [62, 96, 204, 238].map((x, i) => `
    <rect x="${x - 9}" y="${150 + (i % 2) * 22}" width="18" height="74" rx="4" fill="#e8dcc0"/>
    <ellipse cx="${x}" cy="${140 + (i % 2) * 22}" rx="7" ry="13" fill="#ffb347"/>
    <ellipse cx="${x}" cy="${143 + (i % 2) * 22}" rx="3" ry="7" fill="#fff3b0"/>`).join('');
  if (foe.kind === 'king') extra = `
    <path d="M104 58 L112 16 L136 44 L150 8 L164 44 L188 16 L196 58 Z" fill="#e8b64c" stroke="#8a5410" stroke-width="3"/>
    <circle cx="150" cy="34" r="6" fill="#e5484d"/>
    <path d="M228 236 L228 110" stroke="#8a5410" stroke-width="8"/><circle cx="228" cy="96" r="17" fill="#3a3a4a"/>
    <ellipse cx="228" cy="96" rx="6" ry="11" fill="#5a5a72"/>`;
  const head = foe.kind === 'golem' ? '' : `
    <ellipse cx="150" cy="76" rx="37" ry="42" fill="${face}"/>
    <ellipse cx="136" cy="74" rx="6" ry="9" fill="#1a1024"/><ellipse cx="164" cy="74" rx="6" ry="9" fill="#1a1024"/>
    <circle cx="136" cy="74" r="2.4" fill="#ffb347"/><circle cx="164" cy="74" r="2.4" fill="#ffb347"/>
    <path d="M136 100 Q150 ${foe.kind === 'king' ? 92 : 108} 164 100" stroke="#4a2c3a" stroke-width="4" fill="none" stroke-linecap="round"/>`;
  const golemEyes = foe.kind === 'golem' ? `
    <rect x="102" y="26" width="96" height="84" rx="14" fill="#a8842c"/>
    <rect x="102" y="26" width="96" height="20" rx="10" fill="#c39a3e"/>
    <rect x="118" y="58" width="22" height="9" rx="4.5" fill="#ffb347"/><rect x="160" y="58" width="22" height="9" rx="4.5" fill="#ffb347"/>
    <rect x="130" y="86" width="40" height="7" rx="3.5" fill="#5e4a14"/>
    <path d="M112 34 L126 50 M188 34 L176 48" stroke="#7a5f1e" stroke-width="4" stroke-linecap="round"/>` : '';
  return `<svg viewBox="0 0 300 262" role="img" aria-label="${foe.name}">
    <ellipse cx="150" cy="248" rx="104" ry="13" fill="rgba(0,0,0,.5)"/>
    <path d="M150 92 C104 92 84 150 78 246 L222 246 C216 150 196 92 150 92 Z" fill="${robe}"/>
    <path d="M150 92 C126 92 112 160 110 246 L190 246 C188 160 174 92 150 92 Z" fill="${robeDark}"/>
    <path d="M118 118 L150 176 L182 118" stroke="${trim}" stroke-width="6" fill="none"/>
    <circle cx="150" cy="188" r="10" fill="none" stroke="${trim}" stroke-width="4"/>
    ${head}${golemEyes}${extra}</svg>`;
}

// ---------- game state ----------
let run = null;
let battle = null;
let rand = rng(1);
let screen = 'menu';
let logLines = [];
let busy = false;

function esc(s) { return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
function hpBar(hp, max) {
  const pct = Math.max(0, Math.round((hp / max) * 100));
  return `<div class="hpbar"><div class="fill" style="width:${pct}%"></div><div class="hptext">❤ ${hp} / ${max}</div></div>`;
}
function cardHtml(id, opts = {}) {
  const c = CARDS[id];
  const tag = opts.button ? 'button' : 'div';
  const attrs = opts.button
    ? `data-hand="${opts.index}" ${opts.disabled ? 'disabled' : ''} title="Play (key ${opts.index + 1})"`
    : (opts.pickable ? `data-pick="${opts.index}" title="Remove this card"` : '');
  return `<${tag} class="card ${c.type} ${c.rarity} ${opts.pickable ? 'pickable' : ''}" ${attrs}>
    <span class="cost">${c.cost}</span>${opts.button ? `<span class="key">${opts.index + 1}</span>` : ''}
    <div class="cname">${esc(c.name)}</div>
    <div class="art">${c.glyph}</div>
    <div class="ctype">${c.type}</div>
    <div class="ctext">${esc(c.text)}</div>
    <div class="rarity">${c.rarity}</div></${tag}>`;
}
function renderTop() {
  $('#deck-count').textContent = run ? run.deck.length : 10;
  $('#btn-mute').textContent = store.muted ? '🔇' : '🔊';
  $('#runstats').innerHTML = run
    ? `<span>❤ <b>${run.hp}/${run.maxHp}</b></span><span>Station <b>${Math.min(run.station + 1, 8)}/8</b></span>
       <span>Score <b>${run.score}</b></span><span>Deck <b>${run.deck.length} cards</b></span>`
    : '<span>A deck-building duel in eight stations</span>';
}

// ---------- menu / campaign map ----------
function stationIcon(st) {
  return { fight: '⚔', elite: '♜', shrine: '🕯', boss: '♚' }[st.type];
}
function renderMenu() {
  screen = 'menu'; battle = null; renderTop();
  const at = run ? run.station : 0;
  const best = store.best;
  stage.innerHTML = `
  <div class="hero">
    <h1>HOLLOWDECK</h1>
    <p class="sub">You are the last lantern-keeper of the Gilded Hollow. Descend eight stations,
    draft a deck card by card, read every foe’s telegraphed intent — and snuff out the Hollow King
    before your own light goes dark.</p>
  </div>
  <div class="map">${STATIONS.map((st, i) => `
    <div class="node ${i < at ? 'done' : ''} ${i === at ? 'now' : ''} ${st.type === 'boss' ? 'boss' : ''}">
      <div class="dot">${i < at ? '✓' : stationIcon(st)}</div>
      <div class="ntag">${st.type}</div>
      <div class="nname">${esc(st.name)}${st.foe ? `<br>${esc(FOES[st.foe].name)}` : ''}</div>
    </div>`).join('')}
  </div>
  <div class="menu-actions">
    ${run && !run.over
      ? `<button class="btn primary" id="btn-continue">▶ Continue — ${esc(STATIONS[run.station].name)}</button>
         <button class="btn" id="btn-new">Abandon &amp; restart</button>`
      : `<button class="btn primary" id="btn-new">🕯 Begin the descent</button>`}
    <button class="btn" id="btn-how">How to play</button>
  </div>
  ${best ? `<p class="bestline">Best descent: <b>${best.score} pts</b> · reached station <b>${best.station}/8</b>${best.won ? ` · <b>${esc(best.grade)}</b>` : ''} · ${best.wins} throne${best.wins === 1 ? '' : 's'} snuffed</p>` : ''}
  <div class="rules">
    <div class="rule"><h3>⚔ Read the intent</h3><p>Every foe shows its next move above its head — <b>⚔ 13</b> means 13 damage is coming. Block it, weaken it, or kill it first. No surprises, only arithmetic.</p></div>
    <div class="rule"><h3>🃏 Draft your deck</h3><p>Start with 10 humble cards. Win a duel, draft <b>1 of 3</b> new ones — Burn engines, Thorns, Ember Hearts. Shrines heal you or trim a weak card for good.</p></div>
    <div class="rule"><h3>🔥 Stack the statuses</h3><p><b>Burn</b> ticks every turn, <b>Vulnerable</b> makes hits land half again as hard, <b>Weak</b> blunts attacks, <b>Strength</b> grows every blow. Combos are how lanterns beat kings.</p></div>
  </div>`;
  $('#hintbar').textContent = 'Enter — begin / continue · H — how to play · D — deck · M — mute';
  const cont = $('#btn-continue');
  if (cont) cont.onclick = () => enterStation();
  $('#btn-new').onclick = () => newRun();
  $('#btn-how').onclick = showHelp;
}
function newRun(seed) {
  const s = seed ?? Math.floor(Math.random() * 2 ** 31);
  rand = rng(s);
  run = createRun(s);
  logLines = [];
  enterStation();
}
function enterStation() {
  const st = STATIONS[run.station];
  if (st.type === 'shrine') return renderShrine();
  battle = startBattle(run, run.station, rand);
  logLines = battle.log.slice();
  renderBattle();
}

// ---------- battle screen ----------
function chips(list) {
  return `<div class="chips">${list.filter(Boolean).map(([cls, txt]) => `<span class="chip ${cls}">${txt}</span>`).join('')}</div>`;
}
function renderBattle(floaters = []) {
  screen = 'battle'; renderTop();
  const b = battle;
  const foe = FOES[b.foeId];
  const st = STATIONS[b.station];
  const calm = b.intent.kind !== 'attack';
  stage.innerHTML = `
  <div class="battle">
    <section class="panel keeper">
      <div class="avatar">🏮</div>
      <h2>The Lantern-Keeper</h2>
      <p class="role">Station ${b.station + 1}/8 · ${esc(st.name)} · Turn ${b.turn}</p>
      ${hpBar(run.hp, run.maxHp)}
      ${chips([
        b.playerBlock > 0 && ['block', `🛡 Block ${b.playerBlock}`],
        b.str > 0 && ['good', `▲ Strength ${b.str}`],
        b.thorns > 0 && ['good', `🌵 Thorns ${b.thorns}`],
        b.regen > 0 && ['good', `🌱 Regrowth ${b.regen}`],
        b.emberheart > 0 && ['good', `❤ Ember Heart +${b.emberheart}`],
        b.playerWeak > 0 && ['bad', `▼ Weak ${b.playerWeak}`],
        b.playerVuln > 0 && ['bad', `◎ Vulnerable ${b.playerVuln}`],
      ])}
      <div class="energy" title="Ember">${Array.from({ length: Math.max(3, b.energy) }, (_, i) =>
        `<span class="orb ${i < b.energy ? '' : 'spent'}">${i < b.energy ? '✦' : '·'}</span>`).join('')}</div>
      <div style="color:var(--dim);font-size:13px">${b.energy} Ember</div>
      <div class="piles">
        <div><b>${b.drawPile.length}</b>draw</div>
        <div><b>${b.hand.length}</b>hand</div>
        <div><b>${b.discard.length}</b>discard</div>
        <div><b>${b.exhausted.length}</b>exhaust</div>
      </div>
      <button class="btn primary" id="btn-endturn" ${busy ? 'disabled' : ''}>End turn ⏎</button>
    </section>
    <section class="arena">
      <div class="intent ${calm ? 'calm' : ''}">
        <div class="ilabel">Intent — next move</div>
        <div class="ivalue">${intentText(b.intent, b.enemyStr, b.enemyWeak)}</div>
        <div class="iname">${esc(b.intent.label)}</div>
      </div>
      <div class="floaters">${floaters.map((f) => `<span class="floater ${f.cls}" style="left:${f.x || 50}%">${esc(f.text)}</span>`).join('')}</div>
      <div class="foe-art" id="foe-art">${foeArt(foe)}</div>
      <div class="panel foe">
        <h2>${esc(foe.name)}${foe.elite ? ' <span style="color:var(--ember)">· ELITE</span>' : ''}${foe.boss ? ' <span style="color:var(--blood)">· BOSS</span>' : ''}</h2>
        <p class="title">${esc(foe.title)}</p>
        ${hpBar(b.enemyHp, b.enemyMaxHp)}
        ${chips([
          b.enemyBlock > 0 && ['block', `🛡 Block ${b.enemyBlock}`],
          b.enemyBurn > 0 && ['burn', `🔥 Burn ${b.enemyBurn}`],
          b.enemyVuln > 0 && ['bad', `◎ Vulnerable ${b.enemyVuln}`],
          b.enemyWeak > 0 && ['bad', `▼ Weak ${b.enemyWeak}`],
          b.enemyStr > 0 && ['bad', `▲ Strength ${b.enemyStr}`],
        ])}
      </div>
    </section>
    <aside class="panel log" id="log"><h3>CHRONICLE</h3>${logLines.map((l) =>
      l.startsWith('—') ? `<div class="turnline">${esc(l)}</div>` : `<div>${esc(l)}</div>`).join('')}</aside>
    <section class="handwrap">
      <div class="hand">${b.hand.map((id, i) => cardHtml(id, { button: true, index: i, disabled: busy || !canPlay(b, i) })).join('')
        || '<p style="color:var(--dim);font-style:italic;padding:30px">Your hand is empty — end the turn.</p>'}</div>
    </section>
  </div>`;
  $('#hintbar').textContent = 'Click a card (or keys 1–9) to play it · Enter/E — end turn · D — deck · H — help · M — mute · Esc — campaign map';
  const logEl = $('#log'); logEl.scrollTop = logEl.scrollHeight;
  stage.querySelectorAll('[data-hand]').forEach((el) => {
    el.onclick = () => doPlay(Number(el.dataset.hand), el);
  });
  $('#btn-endturn').onclick = doEndTurn;
}
function pushEvents(events) {
  for (const e of events) if (e.text && e.kind !== 'play') logLines.push(e.text);
  else if (e.kind === 'play') logLines.push(e.text);
}
function floatersFrom(events) {
  const out = [];
  let slot = 38;
  for (const e of events) {
    if (e.kind === 'enemyHit' && e.amount > 0) out.push({ cls: '', text: `-${e.amount}`, x: slot += 9 });
    else if (e.kind === 'enemyHit' && e.blocked > 0) out.push({ cls: 'blocked', text: `🛡 ${e.blocked}`, x: slot += 9 });
    else if (e.kind === 'burn') out.push({ cls: '', text: `🔥 -${e.amount}`, x: slot += 9 });
    else if (e.kind === 'heal' && e.amount > 0) out.push({ cls: 'heal', text: `+${e.amount} ❤`, x: 18 });
  }
  return out;
}
function doPlay(idx, el) {
  if (busy || screen !== 'battle' || !canPlay(battle, idx)) return;
  busy = true;
  sfx.play();
  if (el) el.classList.add('playing');
  setTimeout(() => {
    const events = playCard(run, battle, idx, rand);
    pushEvents(events);
    if (events.some((e) => e.kind === 'enemyHit' && e.amount > 0)) sfx.hit();
    if (events.some((e) => e.kind === 'block')) sfx.block();
    if (events.some((e) => e.kind === 'heal')) sfx.heal();
    busy = false;
    if (battle.over) return afterBattle(events);
    renderBattle(floatersFrom(events));
    const art = $('#foe-art');
    if (art && events.some((e) => e.kind === 'enemyHit')) art.classList.add('hit');
  }, el ? 300 : 0);
}
function doEndTurn() {
  if (busy || screen !== 'battle' || battle.over) return;
  busy = true;
  renderBattle();
  const art = $('#foe-art');
  if (art && battle.intent.kind === 'attack') art.classList.add('lunge');
  setTimeout(() => {
    const events = endTurn(run, battle, rand);
    pushEvents(events);
    if (events.some((e) => e.kind === 'playerHit' && e.amount > 0)) sfx.hurt();
    if (events.some((e) => e.kind === 'burn')) sfx.burn();
    busy = false;
    if (battle.over) return afterBattle(events);
    renderBattle(floatersFrom(events));
  }, 480);
}
function afterBattle(events) {
  renderBattle(floatersFrom(events));
  const won = battle.won;
  if (won) { sfx.win(); finishBattleScore(run, battle); } else sfx.lose();
  setTimeout(() => {
    if (!won) { run.over = true; run.won = false; saveBest(); return renderEnd(); }
    if (battle.station === STATIONS.length - 1) {
      run.over = true; run.won = true;
      run.score += run.hp * 10;
      saveBest();
      return renderEnd();
    }
    renderReward();
  }, 1250);
}
function saveBest() {
  const prev = store.best || { score: 0, station: 0, wins: 0, won: false, grade: '' };
  store.best = {
    score: Math.max(prev.score, run.score),
    station: Math.max(prev.station, run.station + 1),
    wins: prev.wins + (run.won ? 1 : 0),
    won: prev.won || run.won,
    grade: run.won ? runGrade(run) : prev.grade,
  };
}

// ---------- reward / shrine / end ----------
function renderReward(choices) {
  screen = 'reward'; renderTop();
  const foe = FOES[battle.foeId];
  const picks = choices || rewardChoices(rand, Boolean(foe.elite));
  stage.innerHTML = `
  <div class="center-screen">
    <h1>🕯 ${esc(foe.name)} snuffed</h1>
    <p class="sub">The Hollow exhales. Draft <b style="color:var(--ink)">one card</b> into your deck
    (${run.deck.length} cards, ❤ ${run.hp}/${run.maxHp}) — or walk on leaner and meaner.
    Next: <b style="color:var(--ink)">${esc(STATIONS[run.station + 1].name)}</b>.</p>
    <div class="reward-row">${picks.map((id) => cardHtml(id)).join('')}</div>
    <div class="menu-actions"><button class="btn" id="btn-skip">Skip — keep the deck lean</button></div>
  </div>`;
  $('#hintbar').textContent = 'Click a card to draft it · S — skip';
  stage.querySelectorAll('.reward-row .card').forEach((el, i) => {
    el.style.cursor = 'pointer';
    el.onclick = () => { draftCard(run, picks[i]); sfx.draft(); advance(); };
  });
  $('#btn-skip').onclick = () => { draftCard(run, null); advance(); };
}
function advance() {
  run.station++;
  if (run.station >= STATIONS.length) { run.over = true; run.won = true; saveBest(); return renderEnd(); }
  enterStation();
}
function renderShrine() {
  screen = 'shrine'; renderTop();
  const st = STATIONS[run.station];
  stage.innerHTML = `
  <div class="center-screen">
    <h1>🕯 ${esc(st.name)}</h1>
    <p class="sub">A quiet flame in a loud place. Choose one blessing, keeper.
    (❤ ${run.hp}/${run.maxHp} · deck of ${run.deck.length})</p>
    <div class="shrine-opts">
      <div class="panel shrine-opt" id="sh-heal"><div class="icon">✚</div><h3>Rest by the flame</h3>
        <p>Heal <b>18 HP</b>. The wax on your wounds sets hard and clean.</p></div>
      <div class="panel shrine-opt" id="sh-trim"><div class="icon">✂</div><h3>Trim the wick</h3>
        <p>Remove <b>one card</b> from your deck forever. A lean deck draws its best cards more often.</p></div>
      <div class="panel shrine-opt" id="sh-score"><div class="icon">✦</div><h3>Offer a prayer</h3>
        <p>Gain <b>150 score</b> and walk on. The Hollow remembers the polite.</p></div>
    </div>
  </div>`;
  $('#hintbar').textContent = 'Choose one blessing to continue the descent';
  $('#sh-heal').onclick = () => { shrineHeal(run); sfx.heal(); advance(); };
  $('#sh-score').onclick = () => { run.score += 150; sfx.draft(); advance(); };
  $('#sh-trim').onclick = renderTrim;
}
function renderTrim() {
  screen = 'trim'; renderTop();
  stage.innerHTML = `
  <div class="center-screen">
    <h1>✂ Trim the wick</h1>
    <p class="sub">Click a card to remove it from your deck forever (${run.deck.length} cards).</p>
    <div class="deckgrid">${run.deck.map((id, i) => cardHtml(id, { pickable: true, index: i })).join('')}</div>
    <div class="menu-actions"><button class="btn" id="btn-back">← Back to the shrine</button></div>
  </div>`;
  stage.querySelectorAll('[data-pick]').forEach((el) => {
    el.onclick = () => { shrineTrim(run, Number(el.dataset.pick)); sfx.draft(); advance(); };
  });
  $('#btn-back').onclick = renderShrine;
}
function renderEnd() {
  screen = 'end'; renderTop();
  const won = run.won;
  stage.innerHTML = `
  <div class="center-screen">
    <h1>${won ? '☀ The Hollow King is snuffed' : '🌑 Your lantern goes dark'}</h1>
    <p class="sub">${won
      ? `Dawn, of a sort. You relight the throne-room yourself and sit a while — grade <b style="color:var(--gold)">${esc(runGrade(run))}</b>.`
      : `The Hollow keeps what it catches. You fell at <b style="color:var(--ink)">${esc(STATIONS[run.station].name)}</b> — the next keeper will read your chronicle.`}</p>
    <div class="stats-row">
      <div class="stat"><b>${run.score}</b><span>Score</span></div>
      <div class="stat"><b>${run.station + 1}/8</b><span>Stations</span></div>
      <div class="stat"><b>${run.damageDealt}</b><span>Damage dealt</span></div>
      <div class="stat"><b>${run.turns}</b><span>Turns</span></div>
      <div class="stat"><b>${run.deck.length}</b><span>Deck size</span></div>
      <div class="stat"><b>${run.hp}</b><span>HP left</span></div>
    </div>
    <div class="deckgrid">${run.deck.map((id) => cardHtml(id)).join('')}</div>
    <div class="menu-actions">
      <button class="btn primary" id="btn-again">🕯 Descend again</button>
      <button class="btn" id="btn-menu">Campaign map</button>
    </div>
  </div>`;
  $('#hintbar').textContent = 'Enter — descend again';
  $('#btn-again').onclick = () => newRun();
  $('#btn-menu').onclick = () => { run = null; renderMenu(); };
}

// ---------- modal: help & deck ----------
function openModal(html) {
  const m = $('#modal');
  m.innerHTML = `<div class="modal-box">${html}<div class="modal-close"><button class="btn primary" id="modal-x">Close (Esc)</button></div></div>`;
  m.classList.remove('hidden');
  $('#modal-x').onclick = closeModal;
  m.onclick = (e) => { if (e.target === m) closeModal(); };
}
function closeModal() { $('#modal').classList.add('hidden'); }
function modalOpen() { return !$('#modal').classList.contains('hidden'); }
function showHelp() {
  openModal(`<h2>HOW TO PLAY — HOLLOWDECK</h2>
  <p>Descend <b>8 stations</b>: five duels, two shrines, and the Hollow King. Your HP and deck carry
  through the whole descent — every card you draft is a promise you keep.</p>
  <ul>
    <li><b>Each turn</b> you gain <b>3 Ember</b> and draw <b>5 cards</b>. Play cards by clicking them
    (or keys <b>1–9</b>), then <b>End turn</b> (Enter). Unplayed cards are discarded.</li>
    <li><b>Intent:</b> the banner above the foe is its exact next move. <b>⚔ 6×2</b> = two hits of 6.
    Block raised this turn absorbs it, then fades.</li>
    <li><b>Burn 🔥</b> damages the foe at the end of your turn, then fades by 1. <b>Vulnerable ◎</b>:
    takes 50% more damage. <b>Weak ▼</b>: deals 25% less. <b>Strength ▲</b>: +damage on every hit.</li>
    <li><b>Draft:</b> after each duel pick 1 of 3 cards (or skip). Elites and the King offer richer drafts.
    <b>Shrines</b> heal 18, remove a card forever, or grant score.</li>
    <li><b>Score</b> rewards brisk duels, elites, the throne, and HP you bring home.</li>
  </ul>
  <p>Keys: <b>1–9</b> play card · <b>Enter/E</b> end turn · <b>D</b> deck · <b>H</b> help · <b>M</b> mute · <b>Esc</b> map/close.</p>`);
}
function showDeck() {
  const deck = run ? run.deck : ['strike', 'strike', 'strike', 'strike', 'guard', 'guard', 'guard', 'guard', 'kindle', 'dart'];
  const counts = {};
  deck.forEach((id) => { counts[id] = (counts[id] || 0) + 1; });
  openModal(`<h2>YOUR DECK — ${deck.length} CARDS</h2>
  <p>${Object.entries(counts).map(([id, n]) => `${esc(CARDS[id].name)} ×${n}`).join(' · ')}</p>
  <div class="deckgrid">${deck.map((id) => cardHtml(id)).join('')}</div>`);
}
$('#btn-help').onclick = showHelp;
$('#btn-deck').onclick = showDeck;
$('#btn-mute').onclick = () => { store.muted = !store.muted; renderTop(); };
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { if (modalOpen()) closeModal(); else if (screen === 'battle') renderMenu(); return; }
  if (modalOpen()) return;
  const k = e.key.toLowerCase();
  if (k === 'm') { store.muted = !store.muted; renderTop(); return; }
  if (k === 'h') return showHelp();
  if (k === 'd') return showDeck();
  if (screen === 'battle') {
    if (e.key === 'Enter' || k === 'e') { e.preventDefault(); doEndTurn(); }
    else if (/^[1-9]$/.test(e.key)) {
      const idx = Number(e.key) - 1;
      doPlay(idx, stage.querySelector(`[data-hand="${idx}"]`));
    }
  } else if (screen === 'menu' && e.key === 'Enter') {
    if (run && !run.over) enterStation(); else newRun();
  } else if (screen === 'end' && e.key === 'Enter') newRun();
  else if (screen === 'reward' && k === 's') { draftCard(run, null); advance(); }
});

// ---------- deterministic screenshot states (?shot=...) ----------
function shotState(name) {
  rand = rng(20261218);
  run = createRun(20261218);
  if (name === 'menu') { run = null; renderMenu(); return; }
  if (name === 'cover' || name === 'battle') {
    // Mid-duel against the elite Golem: a drafted deck, statuses up,
    // a heavy intent on the table and a hand full of answers.
    run.station = 3; run.hp = 47; run.score = 840;
    run.deck = ['strike', 'strike', 'guard', 'guard', 'kindle', 'dart', 'heavy', 'oil', 'twin', 'bomb', 'rally', 'bastion', 'execution'];
    battle = startBattle(run, 3, rand);
    battle.enemyHp = 44; battle.enemyBurn = 4; battle.enemyVuln = 2;
    battle.playerBlock = 5; battle.str = 1; battle.turn = 4; battle.energy = 3;
    battle.intent = { kind: 'attack', value: 16, label: 'Vault Slam' };
    battle.hand = ['execution', 'bomb', 'bastion', 'twin', 'kindle'];
    battle.drawPile = run.deck.slice(0, 5); battle.discard = ['strike', 'guard', 'dart'];
    logLines = ['Gilded Golem — An elite. The gold is load-bearing.', '— Turn 3 —',
      'You play Lamp Oil.', 'Gilded Golem is Vulnerable (2).', 'Ember Bomb: 12 damage (0 blocked)',
      'Gilded Golem gains 3 Burn.', 'Coin Barrage: you take 9 (5 blocked)', '— Turn 4 —',
      'Burn sears Gilded Golem for 4.'];
    renderBattle([{ cls: '', text: '🔥 -4', x: 56 }]);
    return;
  }
  if (name === 'reward') {
    run.station = 1; run.hp = 51; run.score = 390;
    run.deck = ['strike', 'strike', 'strike', 'strike', 'guard', 'guard', 'guard', 'guard', 'kindle', 'dart', 'twin'];
    battle = startBattle(run, 1, rand);
    renderReward(['dragon', 'thornmail', 'study']);
    return;
  }
  if (name === 'win') {
    run.station = 7; run.hp = 28; run.score = 2860; run.over = true; run.won = true;
    run.damageDealt = 412; run.turns = 31;
    run.deck = ['strike', 'guard', 'guard', 'kindle', 'dart', 'heavy', 'oil', 'twin', 'bomb', 'rally', 'bastion', 'execution', 'dragon', 'emberheart'];
    renderEnd();
    return;
  }
  renderMenu();
}
if (shot) shotState(shot);
else renderMenu();
