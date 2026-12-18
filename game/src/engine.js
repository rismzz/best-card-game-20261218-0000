// HOLLOWDECK — pure battle engine. No DOM, no timers, no network:
// the same module drives the browser UI and the headless balance
// simulations, so what is tested is exactly what is played.
//
// You are the last lantern-keeper of the Gilded Hollow. Eight stations
// stand between you and the Hollow King: five duels, two shrines and
// the throne. Every foe telegraphs its next move (its "intent"), so a
// turn is a small puzzle: spend 3 Ember across a hand of five cards to
// deal damage, raise Block, or stack Burn / Vulnerable / Weak before
// the intent lands. Win a duel and draft 1 of 3 new cards into a deck
// that persists for the whole descent.

// ---------- deterministic RNG (mulberry32) ----------
export function rng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function shuffle(arr, rand) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ---------- the card pool ----------
// fx fields are all optional and compose: dmg (per hit), hits, block,
// draw, energy, burn, vuln, weak, str, heal, thorns, regen, emberheart,
// selfHp (pay life), bonusVsVuln, burnConsume (dmg = burn * n, clears
// burn), exhaust (leave the battle instead of discarding).
export const CARDS = {
  strike:    { name: 'Lantern Strike', cost: 1, type: 'attack', rarity: 'starter', glyph: '⚔', fx: { dmg: 6 }, text: 'Deal 6 damage.' },
  guard:     { name: 'Wax Guard', cost: 1, type: 'skill', rarity: 'starter', glyph: '🛡', fx: { block: 5 }, text: 'Gain 5 Block.' },
  kindle:    { name: 'Kindle', cost: 0, type: 'skill', rarity: 'starter', glyph: '✦', fx: { energy: 1, draw: 1, exhaust: true }, text: 'Gain 1 Ember. Draw 1. Exhaust.' },
  dart:      { name: 'Ember Dart', cost: 1, type: 'attack', rarity: 'starter', glyph: '➶', fx: { dmg: 3, burn: 2 }, text: 'Deal 3 damage. Apply 2 Burn.' },
  heavy:     { name: 'Bell Toll', cost: 2, type: 'attack', rarity: 'common', glyph: '🔔', fx: { dmg: 14 }, text: 'Deal 14 damage.' },
  twin:      { name: 'Twin Candles', cost: 1, type: 'attack', rarity: 'common', glyph: '🕯', fx: { dmg: 4, hits: 2 }, text: 'Deal 4 damage twice.' },
  jab:       { name: 'Wick Jab', cost: 0, type: 'attack', rarity: 'common', glyph: '✧', fx: { dmg: 3 }, text: 'Deal 3 damage.' },
  wall:      { name: 'Shieldwall', cost: 2, type: 'skill', rarity: 'common', glyph: '🧱', fx: { block: 11 }, text: 'Gain 11 Block.' },
  parry:     { name: 'Parry & Step', cost: 1, type: 'skill', rarity: 'common', glyph: '↩', fx: { block: 4, draw: 1 }, text: 'Gain 4 Block. Draw 1.' },
  oil:       { name: 'Lamp Oil', cost: 1, type: 'skill', rarity: 'common', glyph: '🫗', fx: { vuln: 2 }, text: 'Apply 2 Vulnerable.' },
  smoke:     { name: 'Smoke Veil', cost: 1, type: 'skill', rarity: 'common', glyph: '🌫', fx: { weak: 2, block: 3 }, text: 'Apply 2 Weak. Gain 3 Block.' },
  mend:      { name: 'Mend the Wick', cost: 1, type: 'skill', rarity: 'common', glyph: '✚', fx: { heal: 5, exhaust: true }, text: 'Heal 5 HP. Exhaust.' },
  study:     { name: 'Read the Flames', cost: 1, type: 'skill', rarity: 'common', glyph: '📖', fx: { draw: 2 }, text: 'Draw 2 cards.' },
  bomb:      { name: 'Ember Bomb', cost: 2, type: 'attack', rarity: 'common', glyph: '💣', fx: { dmg: 8, burn: 3 }, text: 'Deal 8 damage. Apply 3 Burn.' },
  deepcut:   { name: 'Deep Cut', cost: 1, type: 'attack', rarity: 'common', glyph: '🗡', fx: { dmg: 5, vuln: 1 }, text: 'Deal 5 damage. Apply 1 Vulnerable.' },
  siphon:    { name: 'Siphon Glow', cost: 1, type: 'attack', rarity: 'common', glyph: '🩸', fx: { dmg: 4, heal: 3 }, text: 'Deal 4 damage. Heal 3 HP.' },
  rally:     { name: 'Keeper’s Oath', cost: 1, type: 'power', rarity: 'uncommon', glyph: '♜', fx: { str: 1 }, text: 'Gain 1 Strength for this battle.' },
  flurry:    { name: 'Candle Flurry', cost: 2, type: 'attack', rarity: 'uncommon', glyph: '🌀', fx: { dmg: 3, hits: 3 }, text: 'Deal 3 damage 3 times.' },
  execution: { name: 'Executioner’s Bell', cost: 2, type: 'attack', rarity: 'uncommon', glyph: '⚖', fx: { dmg: 10, bonusVsVuln: 10 }, text: 'Deal 10 damage. +10 if the foe is Vulnerable.' },
  inferno:   { name: 'Inferno Verse', cost: 2, type: 'skill', rarity: 'uncommon', glyph: '🔥', fx: { burn: 5 }, text: 'Apply 5 Burn.' },
  thornmail: { name: 'Thornmail', cost: 1, type: 'power', rarity: 'uncommon', glyph: '🌵', fx: { thorns: 3, block: 4 }, text: 'Gain 4 Block and 3 Thorns for this battle.' },
  adrenaline:{ name: 'Adrenaline', cost: 0, type: 'skill', rarity: 'uncommon', glyph: '⚡', fx: { energy: 2, exhaust: true }, text: 'Gain 2 Ember. Exhaust.' },
  bastion:   { name: 'Bastion', cost: 2, type: 'skill', rarity: 'uncommon', glyph: '🏰', fx: { block: 14, draw: 1 }, text: 'Gain 14 Block. Draw 1.' },
  phoenix:   { name: 'Phoenix Down', cost: 2, type: 'skill', rarity: 'uncommon', glyph: '🪶', fx: { heal: 9, burn: 2, exhaust: true }, text: 'Heal 9 HP. Apply 2 Burn. Exhaust.' },
  regen:     { name: 'Slow Regrowth', cost: 1, type: 'power', rarity: 'uncommon', glyph: '🌱', fx: { regen: 2 }, text: 'Heal 2 HP at the start of each turn.' },
  gambit:    { name: 'Desperate Gambit', cost: 0, type: 'skill', rarity: 'uncommon', glyph: '🎲', fx: { draw: 3, selfHp: 2, exhaust: true }, text: 'Draw 3 cards. Lose 2 HP. Exhaust.' },
  dragon:    { name: 'Dragonbreath', cost: 3, type: 'attack', rarity: 'rare', glyph: '🐉', fx: { dmg: 22, burn: 4 }, text: 'Deal 22 damage. Apply 4 Burn.' },
  timewarp:  { name: 'Stolen Hour', cost: 2, type: 'skill', rarity: 'rare', glyph: '⏳', fx: { draw: 3, energy: 1, exhaust: true }, text: 'Draw 3. Gain 1 Ember. Exhaust.' },
  colossus:  { name: 'Colossus Form', cost: 2, type: 'power', rarity: 'rare', glyph: '🗿', fx: { str: 2, block: 6 }, text: 'Gain 2 Strength and 6 Block.' },
  finalflame:{ name: 'Final Flame', cost: 2, type: 'attack', rarity: 'rare', glyph: '☄', fx: { burnConsume: 3 }, text: 'Deal damage equal to 3× the foe’s Burn, then clear it.' },
  aegis:     { name: 'Aegis of Dawn', cost: 2, type: 'skill', rarity: 'rare', glyph: '☀', fx: { block: 20 }, text: 'Gain 20 Block.' },
  emberheart:{ name: 'Ember Heart', cost: 2, type: 'power', rarity: 'rare', glyph: '❤', fx: { emberheart: 1 }, text: 'Gain 1 extra Ember every turn.' },
};
export const STARTER_DECK = ['strike', 'strike', 'strike', 'strike', 'guard', 'guard', 'guard', 'guard', 'kindle', 'dart'];
const REWARD_POOL = Object.keys(CARDS).filter((id) => CARDS[id].rarity !== 'starter');

// ---------- foes & the descent ----------
// Each foe has a move table; chooseIntent walks it with conditions:
// `below` (only under that HP fraction), `every` (every n-th turn),
// `once` (a single telegraphed moment). Intents are shown to the
// player before they land — that honesty is the game.
export const FOES = {
  squire: { name: 'Hollow Squire', title: 'He still salutes an empty throne.', hp: 36, hue: 42, kind: 'knight',
    moves: [
      { kind: 'attack', value: 6, label: 'Rusty Cut' },
      { kind: 'attack', value: 8, label: 'Lunge' },
      { kind: 'defend', value: 8, label: 'Raise Shield' },
      { kind: 'attack', value: 6, hits: 2, label: 'Double Tap' },
    ] },
  witch: { name: 'Wax Witch', title: 'She melts other people’s candles first.', hp: 44, hue: 275, kind: 'witch',
    moves: [
      { kind: 'debuff', weak: 2, label: 'Dim Your Light' },
      { kind: 'attack', value: 7, burn: 2, label: 'Wax Spit' },
      { kind: 'attack', value: 10, label: 'Cackle Bolt' },
      { kind: 'buff', str: 2, label: 'Stir the Pot' },
    ] },
  golem: { name: 'Gilded Golem', title: 'An elite. The gold is load-bearing.', hp: 72, hue: 48, kind: 'golem', elite: true,
    moves: [
      { kind: 'attack', value: 12, label: 'Gilded Fist' },
      { kind: 'defend', value: 14, label: 'Plate Up' },
      { kind: 'attack', value: 16, label: 'Vault Slam' },
      { kind: 'attack', value: 7, hits: 2, label: 'Coin Barrage' },
      { kind: 'buff', str: 2, below: 0.5, label: 'Cracks Glow' },
    ] },
  duelist: { name: 'Mirror Duelist', title: 'Every move you make, rehearsed.', hp: 58, hue: 195, kind: 'duelist',
    moves: [
      { kind: 'attack', value: 5, hits: 3, label: 'Triple Reflection' },
      { kind: 'defend', value: 10, label: 'Mirror Guard' },
      { kind: 'attack', value: 13, label: 'Shatterpoint' },
      { kind: 'debuff', vuln: 2, label: 'Mark the Flaw' },
    ] },
  choir: { name: 'Candle Choir', title: 'Forty voices, one held note.', hp: 60, hue: 18, kind: 'choir',
    moves: [
      { kind: 'buff', str: 2, label: 'Crescendo' },
      { kind: 'attack', value: 9, label: 'Held Note' },
      { kind: 'attack', value: 4, hits: 3, label: 'Harmony Strikes' },
      { kind: 'defend', value: 12, label: 'Wall of Wax' },
    ] },
  king: { name: 'The Hollow King', title: 'The throne is a lantern with nobody inside.', hp: 112, hue: 350, kind: 'king', boss: true,
    moves: [
      { kind: 'attack', value: 13, label: 'Sceptre of Ash' },
      { kind: 'debuff', weak: 2, vuln: 1, label: 'Royal Dimming' },
      { kind: 'attack', value: 6, hits: 3, label: 'Edict of Embers' },
      { kind: 'defend', value: 16, label: 'Crown Aegis' },
      { kind: 'attack', value: 20, below: 0.55, label: 'The Hollow Roars' },
      { kind: 'buff', str: 3, below: 0.55, once: true, label: 'Second Coronation' },
    ] },
};
export const STATIONS = [
  { type: 'fight', foe: 'squire', name: 'Gate of First Light' },
  { type: 'fight', foe: 'witch', name: 'The Melting Stair' },
  { type: 'shrine', name: 'Shrine of the Wick' },
  { type: 'elite', foe: 'golem', name: 'The Gilded Vault' },
  { type: 'fight', foe: 'duelist', name: 'Hall of Mirrors' },
  { type: 'fight', foe: 'choir', name: 'The Candle Chapel' },
  { type: 'shrine', name: 'Last Shrine' },
  { type: 'boss', foe: 'king', name: 'The Hollow Throne' },
];

// ---------- run & battle state ----------
export function createRun(seed) {
  return {
    seed, station: 0, hp: 62, maxHp: 62,
    deck: STARTER_DECK.slice(), score: 0, turns: 0, damageDealt: 0,
    drafted: 0, over: false, won: false,
  };
}
export function startBattle(run, stationIdx, rand) {
  const st = STATIONS[stationIdx];
  const foe = FOES[st.foe];
  const b = {
    station: stationIdx, foeId: st.foe, foeName: foe.name, foeTitle: foe.title,
    enemyHp: foe.hp, enemyMaxHp: foe.hp, enemyBlock: 0,
    enemyBurn: 0, enemyVuln: 0, enemyWeak: 0, enemyStr: 0,
    playerBlock: 0, playerWeak: 0, playerVuln: 0,
    str: 0, thorns: 0, regen: 0, emberheart: 0,
    energy: 3, turn: 1, cardsPlayedThisTurn: 0,
    drawPile: shuffle(run.deck, rand), hand: [], discard: [], exhausted: [],
    intent: null, moveIdx: 0, usedOnce: {}, over: false, won: false,
    log: [`${foe.name} — ${foe.title}`],
  };
  b.intent = chooseIntent(b, rand);
  drawCards(b, 5, rand);
  return b;
}
function drawCards(b, n, rand) {
  for (let i = 0; i < n; i++) {
    if (b.hand.length >= 10) return;
    if (b.drawPile.length === 0) {
      if (b.discard.length === 0) return;
      b.drawPile = shuffle(b.discard, rand);
      b.discard = [];
    }
    b.hand.push(b.drawPile.pop());
  }
}
export function chooseIntent(b, rand) {
  const foe = FOES[b.foeId];
  for (let tries = 0; tries < foe.moves.length; tries++) {
    const m = foe.moves[b.moveIdx % foe.moves.length];
    b.moveIdx++;
    if (m.below !== undefined && b.enemyHp / b.enemyMaxHp > m.below) continue;
    if (m.once && b.usedOnce[m.label]) continue;
    if (m.once) b.usedOnce[m.label] = true;
    return { ...m };
  }
  const m = foe.moves[Math.floor(rand() * foe.moves.length)];
  return { ...m };
}
export function intentText(intent, enemyStr, enemyWeak) {
  if (!intent) return '';
  if (intent.kind === 'attack') {
    let v = intent.value + enemyStr;
    if (enemyWeak > 0) v = Math.floor(v * 0.75);
    return intent.hits ? `⚔ ${v}×${intent.hits}` : `⚔ ${v}`;
  }
  if (intent.kind === 'defend') return `🛡 +${intent.value} Block`;
  if (intent.kind === 'buff') return `▲ +${intent.str} Strength`;
  return '✦ Hex';
}

// ---------- combat resolution ----------
// Every resolver returns a list of events {kind, amount, text} so the
// UI can animate exactly what the engine decided (damage numbers,
// shakes, log lines) without re-deriving rules.
function hurtEnemy(run, b, raw, events, source) {
  let dmg = raw;
  if (b.enemyVuln > 0) dmg = Math.floor(dmg * 1.5);
  const blocked = Math.min(b.enemyBlock, dmg);
  b.enemyBlock -= blocked;
  const through = dmg - blocked;
  b.enemyHp = Math.max(0, b.enemyHp - through);
  run.damageDealt += through;
  events.push({ kind: 'enemyHit', amount: through, blocked, text: `${source}: ${through} damage${blocked ? ` (${blocked} blocked)` : ''}` });
  if (b.enemyHp <= 0 && !b.over) { b.over = true; b.won = true; events.push({ kind: 'victory', text: `${b.foeName} is snuffed out.` }); }
}
function hurtPlayer(run, b, raw, events, source) {
  let dmg = raw;
  if (b.playerVuln > 0) dmg = Math.floor(dmg * 1.5);
  const blocked = Math.min(b.playerBlock, dmg);
  b.playerBlock -= blocked;
  const through = dmg - blocked;
  run.hp = Math.max(0, run.hp - through);
  events.push({ kind: 'playerHit', amount: through, blocked, text: `${source}: you take ${through}${blocked ? ` (${blocked} blocked)` : ''}` });
  if (through > 0 && b.thorns > 0 && !b.over) hurtEnemy(run, b, b.thorns, events, 'Thorns');
  if (run.hp <= 0 && !b.over) { b.over = true; b.won = false; events.push({ kind: 'defeat', text: 'Your lantern goes dark.' }); }
}
export function canPlay(b, handIdx) {
  if (b.over || handIdx < 0 || handIdx >= b.hand.length) return false;
  return CARDS[b.hand[handIdx]].cost <= b.energy;
}
export function playCard(run, b, handIdx, rand) {
  const events = [];
  if (!canPlay(b, handIdx)) return events;
  const id = b.hand.splice(handIdx, 1)[0];
  const card = CARDS[id];
  const fx = card.fx;
  b.energy -= card.cost;
  b.cardsPlayedThisTurn++;
  events.push({ kind: 'play', card: id, text: `You play ${card.name}.` });
  if (fx.selfHp) { run.hp = Math.max(1, run.hp - fx.selfHp); events.push({ kind: 'playerHit', amount: fx.selfHp, text: `You pay ${fx.selfHp} HP.` }); }
  if (fx.burnConsume) {
    const dmg = b.enemyBurn * fx.burnConsume;
    b.enemyBurn = 0;
    if (dmg > 0) hurtEnemy(run, b, dmg, events, card.name);
    else events.push({ kind: 'fizzle', text: 'No Burn to consume — the flame gutters.' });
  }
  if (fx.dmg) {
    let per = fx.dmg + b.str;
    if (fx.bonusVsVuln && b.enemyVuln > 0) per += fx.bonusVsVuln;
    if (b.playerWeak > 0) per = Math.floor(per * 0.75);
    for (let h = 0; h < (fx.hits || 1) && !b.over; h++) hurtEnemy(run, b, per, events, card.name);
  }
  if (b.over) { finishCard(b, id, fx); return events; }
  if (fx.burn) { b.enemyBurn += fx.burn; events.push({ kind: 'status', text: `${b.foeName} gains ${fx.burn} Burn.` }); }
  if (fx.vuln) { b.enemyVuln += fx.vuln; events.push({ kind: 'status', text: `${b.foeName} is Vulnerable (${b.enemyVuln}).` }); }
  if (fx.weak) { b.enemyWeak += fx.weak; events.push({ kind: 'status', text: `${b.foeName} is Weak (${b.enemyWeak}).` }); }
  if (fx.block) { b.playerBlock += fx.block; events.push({ kind: 'block', amount: fx.block, text: `You gain ${fx.block} Block.` }); }
  if (fx.str) { b.str += fx.str; events.push({ kind: 'status', text: `You gain ${fx.str} Strength.` }); }
  if (fx.thorns) { b.thorns += fx.thorns; events.push({ kind: 'status', text: `Thorns ${b.thorns}.` }); }
  if (fx.regen) { b.regen += fx.regen; events.push({ kind: 'status', text: `Regrowth ${b.regen}/turn.` }); }
  if (fx.emberheart) { b.emberheart += fx.emberheart; events.push({ kind: 'status', text: 'Your Ember Heart beats stronger.' }); }
  if (fx.heal) { const healed = Math.min(run.maxHp - run.hp, fx.heal); run.hp += healed; events.push({ kind: 'heal', amount: healed, text: `You heal ${healed} HP.` }); }
  if (fx.energy) { b.energy += fx.energy; events.push({ kind: 'energy', amount: fx.energy, text: `+${fx.energy} Ember.` }); }
  if (fx.draw) drawCards(b, fx.draw, rand);
  finishCard(b, id, fx);
  return events;
}
function finishCard(b, id, fx) {
  if (CARDS[id].type === 'power' || fx.exhaust) b.exhausted.push(id);
  else b.discard.push(id);
}
export function endTurn(run, b, rand) {
  const events = [];
  if (b.over) return events;
  b.discard.push(...b.hand);
  b.hand = [];
  // Burn ticks before the foe acts, then fades by one.
  if (b.enemyBurn > 0) {
    const tick = b.enemyBurn;
    b.enemyBurn = Math.max(0, b.enemyBurn - 1);
    b.enemyHp = Math.max(0, b.enemyHp - tick);
    run.damageDealt += tick;
    events.push({ kind: 'burn', amount: tick, text: `Burn sears ${b.foeName} for ${tick}.` });
    if (b.enemyHp <= 0) { b.over = true; b.won = true; events.push({ kind: 'victory', text: `${b.foeName} burns away.` }); return events; }
  }
  const intent = b.intent;
  b.enemyBlock = 0; // foe block only guards during your turn
  if (intent.kind === 'attack') {
    let v = intent.value + b.enemyStr;
    if (b.enemyWeak > 0) v = Math.floor(v * 0.75);
    for (let h = 0; h < (intent.hits || 1) && !b.over; h++) hurtPlayer(run, b, v, events, intent.label);
    if (intent.burn && !b.over) { b.playerVuln += 0; events.push({ kind: 'status', text: 'Wax spatters your lantern.' }); }
  } else if (intent.kind === 'defend') {
    b.enemyBlock += intent.value;
    events.push({ kind: 'enemyBlock', amount: intent.value, text: `${b.foeName} gains ${intent.value} Block.` });
  } else if (intent.kind === 'buff') {
    b.enemyStr += intent.str;
    events.push({ kind: 'status', text: `${b.foeName} grows stronger (+${intent.str} Strength).` });
  } else if (intent.kind === 'debuff') {
    if (intent.weak) { b.playerWeak += intent.weak; events.push({ kind: 'status', text: `You are Weak (${b.playerWeak}).` }); }
    if (intent.vuln) { b.playerVuln += intent.vuln; events.push({ kind: 'status', text: `You are Vulnerable (${b.playerVuln}).` }); }
  }
  if (b.over) return events;
  // Status clocks tick down at the end of the foe's turn.
  if (b.enemyVuln > 0) b.enemyVuln--;
  if (b.enemyWeak > 0) b.enemyWeak--;
  if (b.playerWeak > 0) b.playerWeak--;
  if (b.playerVuln > 0) b.playerVuln--;
  // New player turn.
  b.turn++;
  run.turns++;
  b.playerBlock = 0;
  b.energy = 3 + b.emberheart;
  b.cardsPlayedThisTurn = 0;
  if (b.regen > 0) { const healed = Math.min(run.maxHp - run.hp, b.regen); run.hp += healed; if (healed) events.push({ kind: 'heal', amount: healed, text: `Regrowth heals ${healed}.` }); }
  b.intent = chooseIntent(b, rand);
  drawCards(b, 5, rand);
  events.push({ kind: 'turn', text: `— Turn ${b.turn} —` });
  return events;
}
// ---------- rewards & shrines ----------
export function rewardChoices(rand, eliteOrBoss) {
  const picks = [];
  const weights = eliteOrBoss ? { common: 2, uncommon: 5, rare: 3 } : { common: 6, uncommon: 3, rare: 1 };
  while (picks.length < 3) {
    const roll = rand() * 10;
    const rarity = roll < weights.common ? 'common' : roll < weights.common + weights.uncommon ? 'uncommon' : 'rare';
    const pool = REWARD_POOL.filter((id) => CARDS[id].rarity === rarity && !picks.includes(id));
    if (!pool.length) continue;
    picks.push(pool[Math.floor(rand() * pool.length)]);
  }
  return picks;
}
export function draftCard(run, id) {
  if (id) { run.deck.push(id); run.drafted++; }
  run.score += 120;
}
export function shrineHeal(run) { const h = Math.min(run.maxHp - run.hp, 18); run.hp += h; return h; }
export function shrineTrim(run, deckIdx) {
  if (deckIdx >= 0 && deckIdx < run.deck.length && run.deck.length > 6) return run.deck.splice(deckIdx, 1)[0];
  return null;
}
export function finishBattleScore(run, b) {
  const foe = FOES[b.foeId];
  let pts = foe.hp * 2 + (foe.elite ? 250 : 0) + (foe.boss ? 600 : 0);
  pts += Math.max(0, 60 - b.turn * 4); // brisk duels score more
  run.score += pts;
  return pts;
}
export function runGrade(run) {
  if (!run.won) return 'Snuffed';
  if (run.hp >= 40) return 'S — Undimmed';
  if (run.hp >= 25) return 'A — Bright';
  if (run.hp >= 12) return 'B — Flickering';
  return 'C — Barely Lit';
}
