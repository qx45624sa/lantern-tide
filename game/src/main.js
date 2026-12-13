// Lantern Tide — one lake, three waters, a day that ends in a ledger.
// Cast at shadows you can see, hook on the splash, then fight the fish
// on a tension line that punishes greed. Sell the basket, fill orders,
// upgrade the rod, and come back tomorrow for the fish you only glimpsed.

import { SPOTS, BAITS, SPECIES, UPGRADES, ORDERS, HOURS, RARITY_NAMES } from './data.js';

const cv = document.getElementById('lake');
const ctx = cv.getContext('2d');
const W = 1280, H = 720, SURFACE = 438;
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
let seed = Number(params.get('seed') || 7) >>> 0;
function rnd() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
function rr(a, b) { return a + rnd() * (b - a); }
function pick(arr) { return arr[Math.floor(rnd() * arr.length)]; }
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function lerp(a, b, t) { return a + (b - a) * t; }

const G = {
  screen: 'title', // title | play | dayend
  overlay: null, // log | shop
  phase: 'idle', // idle | charging | flying | waiting | bite | fight | card
  spot: 0,
  day: 1,
  dayT: 0.06, // 0..1 across dawn..night
  money: 34,
  earned: 0,
  baitIdx: 1,
  baitStock: { crumb: 999, worm: 8, spinner: 3, glow: 1 },
  basket: [],
  capacity: 6,
  upgrades: { rod: 0, line: 0, basket: 0, lantern: 0 },
  log: {}, // species id -> {count, best}
  recent: [],
  orderIdx: 0,
  orderDone: 0,
  casts: 0,
  catches: 0,
  escapes: 0,
  bestKg: 0,
  power: 0,
  powerDir: 1,
  aimX: 820,
  bobber: null,
  shadows: [],
  hooked: null,
  tension: 0,
  distance: 0,
  surge: 0,
  surgeT: 0,
  biteT: 0,
  waitT: 0,
  card: null,
  toast: '',
  toastT: 0,
  holding: false,
  muted: false,
  t: 0,
  ripples: [],
  particles: [],
  buttons: [],
  summary: null,
};

function hourIdx() { return clamp(Math.floor(G.dayT * 4), 0, 3); }
function spot() { return SPOTS[G.spot]; }
function bait() { return BAITS[G.baitIdx]; }

// ---------- sound: tiny plucks, no files ----------
let AC = null;
function tone(freq, dur, type = 'sine', gain = 0.08, slide = 0) {
  if (G.muted) return;
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    const o = AC.createOscillator(), g = AC.createGain();
    o.type = type; o.frequency.value = freq;
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), AC.currentTime + dur);
    g.gain.setValueAtTime(gain, AC.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, AC.currentTime + dur);
    o.connect(g).connect(AC.destination); o.start(); o.stop(AC.currentTime + dur);
  } catch (e) { /* silent lake */ }
}
const sfx = {
  cast: () => tone(620, 0.18, 'sine', 0.05, -380),
  splash: () => { tone(240, 0.22, 'triangle', 0.09, -140); tone(1180, 0.08, 'sine', 0.03); },
  bite: () => { tone(880, 0.1, 'square', 0.05); setTimeout(() => tone(1174, 0.12, 'square', 0.05), 90); },
  reel: () => tone(340 + Math.random() * 60, 0.05, 'triangle', 0.025),
  catch: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.22, 'sine', 0.07), i * 95)),
  coin: () => { tone(988, 0.09, 'square', 0.04); setTimeout(() => tone(1318, 0.16, 'square', 0.04), 70); },
  snap: () => tone(160, 0.3, 'sawtooth', 0.07, -110),
  ui: () => tone(700, 0.06, 'sine', 0.035),
};

// ---------- fish shadows ----------
function speciesPool() {
  const h = hourIdx(), bp = bait().power;
  return SPECIES.filter(s => s.spot === spot().id)
    .map(s => {
      let w = 10 / (s.rarity * s.rarity);
      if (s.hour.includes(h)) w *= 2.4; else w *= 0.25;
      if (bp >= s.bait) w *= 1 + (bp - s.bait) * 0.35; else w *= 0.12;
      w *= 1 + G.upgrades.lantern * 0.18 * (s.rarity - 1);
      return { s, w };
    });
}
function rollSpecies() {
  const pool = speciesPool();
  let total = pool.reduce((a, p) => a + p.w, 0), x = rnd() * total;
  for (const p of pool) { x -= p.w; if (x <= 0) return p.s; }
  return pool[0].s;
}
function spawnShadows() {
  G.shadows = [];
  for (let i = 0; i < 6; i++) {
    const s = rollSpecies();
    G.shadows.push({
      sp: s, x: rr(430, 1210), y: rr(SURFACE + 55, 655),
      vx: rr(14, 42) * (rnd() < 0.5 ? -1 : 1), ph: rr(0, 6.28),
      size: 26 + s.rarity * 7 + rr(0, 14),
    });
  }
}
function makeFish(sp) {
  const kg = rr(sp.kg[0], sp.kg[1]);
  const sizeFrac = (kg - sp.kg[0]) / Math.max(0.01, sp.kg[1] - sp.kg[0]);
  const price = Math.round(sp.price * (0.55 + sizeFrac * 0.9));
  return { sp, kg, price, sizeFrac };
}

// ---------- flow ----------
function toast(msg) { G.toast = msg; G.toastT = 3.2; }
function startDay() {
  G.dayT = 0.05; G.phase = 'idle'; G.bobber = null; G.hooked = null;
  G.orderIdx = (G.day - 1) % ORDERS.length;
  spawnShadows();
}
function endDay() {
  const basketValue = G.basket.reduce((a, f) => a + f.price, 0);
  G.summary = { basketValue, catches: G.catches, earned: G.earned, species: Object.keys(G.log).length };
  G.screen = 'dayend'; G.overlay = null; G.phase = 'idle';
}
function nextDay() {
  // the buyer takes the whole basket overnight at full price
  const v = G.basket.reduce((a, f) => a + f.price, 0);
  if (v) { G.money += v; G.earned += v; G.basket = []; }
  G.day++; G.screen = 'play'; startDay();
  toast('Day ' + G.day + ' — dawn on ' + spot().name);
}
function setSpot(i) {
  if (G.phase !== 'idle') { toast('Reel in first, then move.'); return; }
  G.spot = i; spawnShadows(); sfx.ui();
  toast(spot().name + ' — ' + spot().blurb);
}
function cycleBait() {
  for (let k = 0; k < BAITS.length; k++) {
    G.baitIdx = (G.baitIdx + 1) % BAITS.length;
    if (G.baitStock[bait().id] > 0) break;
  }
  sfx.ui(); spawnShadows();
  toast('Bait: ' + bait().name + ' — ' + bait().note);
}
function beginCharge() {
  if (G.screen !== 'play' || G.overlay) return;
  if (G.phase === 'idle') {
    if (G.basket.length >= G.capacity) { toast('Basket full — open the Shop (S) and sell.'); return; }
    if (G.baitStock[bait().id] <= 0) { toast('Out of ' + bait().name + ' — press B or buy more.'); return; }
    G.phase = 'charging'; G.power = 0; G.powerDir = 1;
  } else if (G.phase === 'bite') {
    hookFish();
  }
}
function releaseCast() {
  if (G.phase !== 'charging') return;
  const reach = 0.55 + G.upgrades.rod * 0.16;
  const targetX = clamp(360 + G.power * 880 * reach, 400, 1240);
  G.bobber = { x: 318, y: 300, tx: targetX, ty: SURFACE + 4, t: 0, sx: 318, sy: 300 };
  G.phase = 'flying'; G.casts++;
  if (bait().id !== 'crumb') G.baitStock[bait().id]--;
  sfx.cast();
}
function landBobber() {
  G.phase = 'waiting';
  G.bobber.y = SURFACE + 4;
  // nearest shadow decides who is curious; distance sets the wait
  let best = null, bd = 1e9;
  for (const sh of G.shadows) {
    const d = Math.abs(sh.x - G.bobber.x);
    if (d < bd) { bd = d; best = sh; }
  }
  G.hooked = { shadow: best, sp: best ? best.sp : rollSpecies(), near: bd };
  G.waitT = clamp(1.1 + bd / 130 - bait().power * 0.22, 0.7, 5.5) * rr(0.75, 1.35);
  ripple(G.bobber.x, SURFACE + 6, 26);
  sfx.splash();
  if (bd < 70) toast('Right on a shadow…');
  else if (bd > 320) toast('Far from any shadow. Patience, or recast (R).');
}
function startBite() {
  G.phase = 'bite'; G.biteT = 1.15 - G.hooked.sp.rarity * 0.09;
  ripple(G.bobber.x, SURFACE + 6, 44);
  sfx.bite();
}
function hookFish() {
  const perfect = G.biteT > 0.55;
  G.phase = 'fight';
  G.hooked.fish = makeFish(G.hooked.sp);
  G.hooked.perfect = perfect;
  G.distance = clamp((G.bobber.x - 330) / 9, 18, 100);
  G.tension = perfect ? 18 : 42;
  G.surge = 0; G.surgeT = rr(1.2, 2.4);
  toast(perfect ? 'Perfect hook! Reel with SPACE, ease off in the red.' : 'Hooked! Watch the tension.');
  tone(perfect ? 1046 : 784, 0.16, 'sine', 0.07);
}
function landFish() {
  const f = G.hooked.fish;
  G.basket.push(f); G.catches++;
  G.bestKg = Math.max(G.bestKg, f.kg);
  const isNew = !G.log[f.sp.id];
  const entry = G.log[f.sp.id] || { count: 0, best: 0 };
  entry.count++; entry.best = Math.max(entry.best, f.kg);
  G.log[f.sp.id] = entry;
  G.recent.unshift(f); G.recent = G.recent.slice(0, 8);
  // order check
  const order = ORDERS[G.orderIdx];
  let orderPaid = 0;
  if (f.sp.id === order.want) {
    const have = G.basket.filter(x => x.sp.id === order.want).length;
    if (have >= order.n) {
      let need = order.n;
      G.basket = G.basket.filter(x => !(x.sp.id === order.want && need-- > 0));
      orderPaid = order.pay; G.money += order.pay; G.earned += order.pay; G.orderDone++;
      G.orderIdx = (G.orderIdx + 1) % ORDERS.length;
    }
  }
  G.card = { fish: f, isNew, orderPaid, t: 0 };
  G.phase = 'card'; G.hooked = null; G.bobber = null;
  spawnShadows();
  sfx.catch(); if (orderPaid) setTimeout(sfx.coin, 420);
}
function loseFish(why) {
  G.escapes++;
  toast(why);
  G.phase = 'idle'; G.hooked = null; G.bobber = null; G.tension = 0;
  sfx.snap(); spawnShadows();
}
function ripple(x, y, r) { G.ripples.push({ x, y, r: 4, max: r, a: 0.75 }); }
function sparkle(x, y, color, n = 14) {
  for (let i = 0; i < n; i++) G.particles.push({
    x, y, vx: rr(-90, 90), vy: rr(-160, -20), life: rr(0.4, 0.9), color, r: rr(1.5, 3.5),
  });
}

// ---------- update ----------
function update(dt) {
  G.t += dt;
  if (G.toastT > 0) G.toastT -= dt;
  G.ripples = G.ripples.filter(r => (r.r += dt * 46, r.a -= dt * 0.9, r.a > 0));
  G.particles = G.particles.filter(p => (p.x += p.vx * dt, p.y += p.vy * dt, p.vy += 320 * dt, p.life -= dt, p.life > 0));
  for (const sh of G.shadows) {
    sh.x += sh.vx * dt; sh.ph += dt * 3;
    if (sh.x < 400) sh.vx = Math.abs(sh.vx);
    if (sh.x > 1230) sh.vx = -Math.abs(sh.vx);
    if (G.phase === 'waiting' && G.hooked && sh === G.hooked.shadow) {
      sh.x = lerp(sh.x, G.bobber.x, dt * 0.9);
      sh.y = lerp(sh.y, SURFACE + 46, dt * 0.9);
    }
  }
  if (G.screen !== 'play' || G.overlay) return;
  G.dayT += dt / 300; // a five-minute day, dawn to night
  if (G.dayT >= 1) { endDay(); return; }
  if (G.phase === 'charging') {
    G.power += G.powerDir * dt * 0.85;
    if (G.power >= 1) { G.power = 1; G.powerDir = -1; }
    if (G.power <= 0) { G.power = 0; G.powerDir = 1; }
  } else if (G.phase === 'flying' && G.bobber) {
    const b = G.bobber; b.t += dt * 1.5;
    b.x = lerp(b.sx, b.tx, b.t);
    b.y = lerp(b.sy, b.ty, b.t) - Math.sin(Math.min(1, b.t) * Math.PI) * 150;
    if (b.t >= 1) { b.x = b.tx; landBobber(); }
  } else if (G.phase === 'waiting') {
    G.waitT -= dt;
    if (Math.random() < dt * 0.7) ripple(G.bobber.x + rr(-14, 14), SURFACE + 6, 18);
    if (G.waitT <= 0) startBite();
  } else if (G.phase === 'bite') {
    G.biteT -= dt;
    if (G.biteT <= 0) loseFish('It spat the hook. Strike on the splash!');
  } else if (G.phase === 'fight' && G.hooked) {
    const temper = G.hooked.fish.sp.temper;
    G.surgeT -= dt;
    if (G.surgeT <= 0) { G.surge = rr(0.6, 1.5); G.surgeT = rr(1.4, 3.0); ripple(G.bobber.x, SURFACE + 6, 52); }
    G.surge = Math.max(0, G.surge - dt * 0.8);
    const forgive = 1 - G.upgrades.line * 0.16 - G.upgrades.rod * 0.08;
    if (G.holding) {
      G.distance -= dt * (13 - temper * 1.6);
      G.tension += dt * (26 + temper * 17 + G.surge * 34) * forgive;
      if (Math.random() < dt * 9) sfx.reel();
    } else {
      G.distance += dt * (3.2 + temper * 2.6 + G.surge * 7);
      G.tension -= dt * 44;
    }
    G.tension = clamp(G.tension, 0, 112);
    G.distance = clamp(G.distance, 0, 118);
    if (G.bobber) G.bobber.x = 330 + G.distance * 9;
    if (G.tension >= 100) loseFish('Line snapped in the red! Ease off during surges.');
    else if (G.distance >= 116) loseFish('It ran to the deep and shook free.');
    else if (G.distance <= 1) { sparkle(360, SURFACE - 30, '#ffd98a', 22); landFish(); }
  } else if (G.phase === 'card' && G.card) {
    G.card.t += dt;
  }
}

// ---------- drawing helpers ----------
function rr2(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function panel(x, y, w, h, fill = 'rgba(8,32,44,0.82)') {
  ctx.fillStyle = fill; rr2(x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,138,0.45)'; ctx.lineWidth = 1.5; ctx.stroke();
}
function text(str, x, y, size = 16, color = '#fff6e3', align = 'left', weight = '') {
  ctx.font = `${weight} ${size}px Georgia, serif`.trim();
  ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}
function button(id, x, y, w, h, label, opts = {}) {
  const active = opts.active, disabled = opts.disabled;
  ctx.fillStyle = disabled ? 'rgba(70,80,86,0.85)' : active ? '#e8a33d' : 'rgba(16,58,74,0.92)';
  rr2(x, y, w, h, 9); ctx.fill();
  ctx.strokeStyle = active ? '#ffe1a8' : 'rgba(255,217,138,0.55)'; ctx.lineWidth = 1.5; ctx.stroke();
  text(label, x + w / 2, y + h / 2 + 1, opts.size || 15, disabled ? '#9fb2ba' : active ? '#3a2408' : '#ffe9c4', 'center', 'bold');
  if (!disabled) G.buttons.push({ id, x, y, w, h });
}
function grad(x0, y0, x1, y1, stops) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  for (const [o, c] of stops) g.addColorStop(o, c);
  return g;
}

// A fish drawn from its species card: body plan, fins, markings, glow.
function drawFish(x, y, len, sp, dir = 1, alpha = 1, silhouette = false) {
  ctx.save();
  ctx.translate(x, y); ctx.scale(dir, 1); ctx.globalAlpha = alpha;
  const body = silhouette ? 'rgba(6,30,42,0.72)' : sp.hue;
  const belly = silhouette ? 'rgba(6,30,42,0.72)' : sp.belly;
  const fin = silhouette ? 'rgba(6,30,42,0.72)' : sp.fin;
  const hgt = len * (sp.shape === 'round' ? 0.62 : sp.shape === 'eel' ? 0.2 : sp.shape === 'pike' ? 0.3 : 0.42);
  if (sp.glow && !silhouette) {
    const gl = ctx.createRadialGradient(0, 0, 2, 0, 0, len * 0.95);
    gl.addColorStop(0, 'rgba(255,230,160,0.5)'); gl.addColorStop(1, 'rgba(255,230,160,0)');
    ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(0, 0, len * 0.95, 0, 7); ctx.fill();
  }
  // tail
  ctx.fillStyle = fin;
  ctx.beginPath();
  ctx.moveTo(-len * 0.42, 0);
  ctx.lineTo(-len * 0.72, -hgt * 0.72);
  ctx.quadraticCurveTo(-len * 0.6, 0, -len * 0.72, hgt * 0.72);
  ctx.closePath(); ctx.fill();
  // body
  ctx.fillStyle = body;
  ctx.beginPath();
  if (sp.shape === 'eel') {
    ctx.moveTo(-len * 0.55, 0);
    ctx.quadraticCurveTo(0, -hgt * 1.5, len * 0.52, -hgt * 0.2);
    ctx.quadraticCurveTo(len * 0.58, hgt * 0.3, len * 0.4, hgt * 0.55);
    ctx.quadraticCurveTo(0, hgt * 1.1, -len * 0.55, 0);
  } else {
    ctx.moveTo(-len * 0.48, 0);
    ctx.quadraticCurveTo(-len * 0.1, -hgt, len * 0.34, -hgt * 0.55);
    ctx.quadraticCurveTo(len * (sp.shape === 'pike' ? 0.72 : 0.55), 0, len * 0.34, hgt * 0.55);
    ctx.quadraticCurveTo(-len * 0.1, hgt, -len * 0.48, 0);
  }
  ctx.fill();
  // belly sheen
  ctx.fillStyle = belly; ctx.globalAlpha = alpha * 0.55;
  ctx.beginPath();
  ctx.ellipse(len * 0.02, hgt * 0.42, len * 0.3, hgt * 0.3, 0, 0, 7); ctx.fill();
  ctx.globalAlpha = alpha;
  // dorsal + pectoral fins
  ctx.fillStyle = fin;
  ctx.beginPath();
  ctx.moveTo(-len * 0.18, -hgt * 0.72);
  ctx.quadraticCurveTo(len * 0.02, -hgt * 1.35, len * 0.22, -hgt * 0.6);
  ctx.quadraticCurveTo(0, -hgt * 0.5, -len * 0.18, -hgt * 0.72); ctx.fill();
  ctx.beginPath();
  ctx.ellipse(len * 0.12, hgt * 0.42, len * 0.13, hgt * 0.3, 0.7, 0, 7); ctx.fill();
  if (!silhouette) {
    if (sp.shape === 'perch') {
      ctx.fillStyle = 'rgba(30,50,30,0.35)';
      for (let i = 0; i < 4; i++) ctx.fillRect(-len * 0.28 + i * len * 0.17, -hgt * 0.72, len * 0.07, hgt * 1.44);
    }
    if (sp.spots) {
      ctx.fillStyle = sp.spots;
      for (const [sx, sy, sr] of [[-0.2, -0.25, 0.16], [0.12, 0.18, 0.2], [0.3, -0.3, 0.12]]) {
        ctx.beginPath(); ctx.ellipse(sx * len, sy * hgt * 2, sr * len * 0.6, sr * hgt, 0.4, 0, 7); ctx.fill();
      }
    }
    if (sp.shape === 'cat') {
      ctx.strokeStyle = fin; ctx.lineWidth = Math.max(1.4, len * 0.02);
      for (const s of [-1, 1]) {
        ctx.beginPath(); ctx.moveTo(len * 0.46, s * hgt * 0.18);
        ctx.quadraticCurveTo(len * 0.68, s * hgt * 0.5, len * 0.8, s * hgt * 0.28); ctx.stroke();
      }
    }
    // gill + eye
    ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = Math.max(1.2, len * 0.018);
    ctx.beginPath(); ctx.arc(len * 0.24, 0, hgt * 0.62, -1.1, 1.1); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(len * 0.36, -hgt * 0.22, Math.max(2.4, len * 0.045), 0, 7); ctx.fill();
    ctx.fillStyle = '#12242e'; ctx.beginPath(); ctx.arc(len * 0.375, -hgt * 0.22, Math.max(1.3, len * 0.026), 0, 7); ctx.fill();
  }
  ctx.restore();
}

// ---------- scene ----------
function drawScene() {
  const sp = spot(), h = hourIdx();
  const night = [0.08, 0, 0.22, 0.62][h];
  ctx.fillStyle = grad(0, 0, 0, SURFACE, [[0, sp.sky[0]], [0.62, sp.sky[1]], [1, sp.sky[2]]]);
  ctx.fillRect(0, 0, W, SURFACE);
  // sun / moon travelling the day arc
  const ang = Math.PI * (0.08 + G.dayT * 0.84);
  const sx = 640 - Math.cos(ang) * 520, sy = SURFACE - Math.sin(ang) * 330;
  if (h < 3) {
    const sg = ctx.createRadialGradient(sx, sy, 4, sx, sy, 120);
    sg.addColorStop(0, 'rgba(255,240,190,0.95)'); sg.addColorStop(0.25, 'rgba(255,205,120,0.55)'); sg.addColorStop(1, 'rgba(255,205,120,0)');
    ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(sx, sy, 120, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff3cf'; ctx.beginPath(); ctx.arc(sx, sy, 30, 0, 7); ctx.fill();
  } else {
    ctx.fillStyle = '#eef1ff'; ctx.beginPath(); ctx.arc(sx, sy, 24, 0, 7); ctx.fill();
    ctx.fillStyle = sp.sky[1]; ctx.beginPath(); ctx.arc(sx + 11, sy - 6, 20, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 70; i++) {
      const x = (i * 173) % W, y = (i * 97) % 300;
      ctx.globalAlpha = 0.35 + 0.6 * Math.abs(Math.sin(G.t * 1.4 + i));
      ctx.fillRect(x, y, 2, 2);
    }
    ctx.globalAlpha = 1;
  }
  // clouds
  ctx.fillStyle = 'rgba(255,252,244,0.75)';
  for (let i = 0; i < 5; i++) {
    const cx = ((i * 310 + G.t * (6 + i * 2)) % (W + 260)) - 130, cy = 58 + i * 42;
    for (const [ox, oy, r] of [[0, 0, 34], [38, 6, 26], [-40, 8, 24], [12, -14, 26]]) {
      ctx.beginPath(); ctx.arc(cx + ox, cy + oy, r, 0, 7); ctx.fill();
    }
  }
  // far hills + pines
  ctx.fillStyle = sp.hill; ctx.globalAlpha = 0.55;
  ctx.beginPath(); ctx.moveTo(0, SURFACE);
  for (let x = 0; x <= W; x += 40) ctx.lineTo(x, SURFACE - 92 - Math.sin(x * 0.006 + 2) * 46 - Math.sin(x * 0.017) * 14);
  ctx.lineTo(W, SURFACE); ctx.closePath(); ctx.fill();
  ctx.globalAlpha = 0.9; ctx.fillStyle = sp.hill;
  ctx.beginPath(); ctx.moveTo(0, SURFACE);
  for (let x = 0; x <= W; x += 40) ctx.lineTo(x, SURFACE - 34 - Math.sin(x * 0.009 + 5) * 26);
  ctx.lineTo(W, SURFACE); ctx.closePath(); ctx.fill();
  ctx.globalAlpha = 1;
  for (let i = 0; i < 26; i++) {
    const x = 30 + i * 50 + Math.sin(i * 7) * 12, base = SURFACE - 26 - Math.sin(x * 0.009 + 5) * 26;
    const th = 42 + (i % 4) * 11;
    ctx.fillStyle = 'rgba(18,52,44,0.9)';
    ctx.beginPath(); ctx.moveTo(x, base - th); ctx.lineTo(x - 13, base); ctx.lineTo(x + 13, base); ctx.closePath(); ctx.fill();
    ctx.fillRect(x - 2, base - 4, 4, 8);
  }
  // water body (cutaway: we see the fish below)
  ctx.fillStyle = grad(0, SURFACE, 0, H, [[0, sp.water[0]], [0.45, sp.water[1]], [1, sp.water[2]]]);
  ctx.fillRect(0, SURFACE, W, H - SURFACE);
  // light shafts
  ctx.fillStyle = 'rgba(255,244,200,0.07)';
  for (let i = 0; i < 6; i++) {
    const x = 420 + i * 150 + Math.sin(G.t * 0.4 + i) * 18;
    ctx.beginPath(); ctx.moveTo(x, SURFACE); ctx.lineTo(x + 54, SURFACE);
    ctx.lineTo(x + 130, H); ctx.lineTo(x + 30, H); ctx.closePath(); ctx.fill();
  }
  // lake bed
  ctx.fillStyle = 'rgba(10,34,38,0.85)';
  ctx.beginPath(); ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 46) ctx.lineTo(x, H - 26 - Math.sin(x * 0.011 + 1) * 15);
  ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(140,170,150,0.5)';
  for (let i = 0; i < 40; i++) {
    const x = (i * 131) % W, y = H - 18 - ((i * 37) % 26);
    ctx.beginPath(); ctx.ellipse(x, y, 9 + (i % 5) * 3, 4.5, 0, 0, 7); ctx.fill();
  }
  // sunken bell at the deep spot
  if (sp.id === 'deep') {
    ctx.save(); ctx.translate(1035, 648); ctx.rotate(0.24);
    ctx.fillStyle = 'rgba(150,124,72,0.9)';
    ctx.beginPath(); ctx.moveTo(-34, 26); ctx.quadraticCurveTo(-30, -34, 0, -40);
    ctx.quadraticCurveTo(30, -34, 34, 26); ctx.closePath(); ctx.fill();
    ctx.fillRect(-40, 24, 80, 9);
    ctx.fillStyle = 'rgba(90,72,40,0.9)'; ctx.beginPath(); ctx.arc(0, 42, 9, 0, 7); ctx.fill();
    ctx.restore();
    text('the drowned bell', 1035, 700, 13, 'rgba(230,238,255,0.75)', 'center', 'italic');
  }
  // shadows / fish below
  for (const sh of G.shadows) {
    const wob = Math.sin(sh.ph) * 5;
    const near = G.phase === 'waiting' && G.hooked && sh === G.hooked.shadow;
    drawFish(sh.x, sh.y + wob * 0.4, sh.size * 1.45, sh.sp, sh.vx >= 0 ? 1 : -1, near ? 0.96 : 0.62, !near && sh.sp.rarity < 4);
    if (near) text('!', sh.x, sh.y - sh.size - 12, 22, '#ffd98a', 'center', 'bold');
  }
  // surface waves
  ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 2;
  for (let row = 0; row < 3; row++) {
    ctx.beginPath();
    for (let x = 330; x <= W; x += 14) {
      const y = SURFACE + 3 + row * 13 + Math.sin(x * 0.045 + G.t * 2.2 + row * 1.7) * 2.6;
      x === 330 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.globalAlpha = 0.55 - row * 0.15; ctx.stroke(); ctx.globalAlpha = 1;
  }
  // ripples
  for (const r of G.ripples) {
    ctx.strokeStyle = `rgba(255,246,220,${r.a})`; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(r.x, r.y, r.r, r.r * 0.24, 0, 0, 7); ctx.stroke();
  }
  // reeds + lilies
  const reedN = Math.round(46 * sp.reeds);
  ctx.strokeStyle = 'rgba(38,96,62,0.95)'; ctx.lineWidth = 3.4;
  for (let i = 0; i < reedN; i++) {
    const x = 400 + ((i * 197) % 850), sway = Math.sin(G.t * 1.3 + i) * 7, tall = 62 + (i % 5) * 17;
    ctx.beginPath(); ctx.moveTo(x, SURFACE + 16);
    ctx.quadraticCurveTo(x + sway * 0.4, SURFACE - tall * 0.6, x + sway, SURFACE - tall); ctx.stroke();
    if (i % 4 === 0) { ctx.fillStyle = '#7a5230'; ctx.fillRect(x + sway - 3, SURFACE - tall - 15, 6, 19); }
  }
  for (let i = 0; i < 7; i++) {
    const x = 470 + i * 118 + Math.sin(G.t + i * 2) * 4, y = SURFACE + 12 + (i % 3) * 15;
    ctx.fillStyle = 'rgba(52,130,84,0.92)';
    ctx.beginPath(); ctx.ellipse(x, y, 25, 7, 0, 0.35, 6.1); ctx.fill();
    if (i % 3 === 0) { ctx.fillStyle = '#f6b8c9'; ctx.beginPath(); ctx.arc(x + 8, y - 5, 6, 0, 7); ctx.fill(); }
  }
  drawDockAndAngler(night);
  if (night > 0.02) { ctx.fillStyle = `rgba(8,16,52,${night * 0.52})`; ctx.fillRect(0, 0, W, H); drawLanternGlow(); }
  // particles
  for (const p of G.particles) {
    ctx.globalAlpha = clamp(p.life, 0, 1); ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
}
function drawLanternGlow(strength = 0.55) {
  const r = 130 + G.upgrades.lantern * 45;
  const g = ctx.createRadialGradient(252, 356, 6, 252, 356, r);
  g.addColorStop(0, `rgba(255,206,110,${strength})`); g.addColorStop(1, 'rgba(255,206,110,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(252, 356, r, 0, 7); ctx.fill();
}
function rodTip() {
  const bend = G.phase === 'fight' ? G.tension / 100 * 52 : G.phase === 'charging' ? -G.power * 30 : 0;
  return { x: 332 + bend * 0.5, y: 252 + bend };
}
function drawDockAndAngler(night) {
  // shore + dock planks
  ctx.fillStyle = '#4a6b4e';
  ctx.beginPath(); ctx.moveTo(0, SURFACE + 26); ctx.quadraticCurveTo(210, SURFACE - 14, 392, SURFACE + 16);
  ctx.quadraticCurveTo(300, SURFACE + 120, 150, H); ctx.lineTo(0, H); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(74,107,78,0.55)';
  ctx.beginPath(); ctx.moveTo(392, SURFACE + 16); ctx.quadraticCurveTo(300, SURFACE + 120, 150, H);
  ctx.lineTo(260, H); ctx.quadraticCurveTo(380, SURFACE + 130, 430, SURFACE + 30); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#8a6238';
  for (let i = 0; i < 7; i++) ctx.fillRect(96 + i * 44, SURFACE + 6 + (i % 2) * 2, 41, 13);
  ctx.fillStyle = '#6e4c28';
  for (const x of [120, 238, 356]) ctx.fillRect(x, SURFACE + 14, 13, 86);
  // crate + bucket of the day's catch
  ctx.fillStyle = '#a67c4a'; ctx.fillRect(52, SURFACE - 34, 52, 40);
  ctx.strokeStyle = '#7a5830'; ctx.lineWidth = 3; ctx.strokeRect(52, SURFACE - 34, 52, 40);
  ctx.beginPath(); ctx.moveTo(52, SURFACE - 34); ctx.lineTo(104, SURFACE + 6); ctx.moveTo(104, SURFACE - 34); ctx.lineTo(52, SURFACE + 6); ctx.stroke();
  ctx.fillStyle = '#546e7c';
  ctx.beginPath(); ctx.moveTo(122, SURFACE - 22); ctx.lineTo(160, SURFACE - 22); ctx.lineTo(154, SURFACE + 8); ctx.lineTo(128, SURFACE + 8); ctx.closePath(); ctx.fill();
  if (G.basket.length) drawFish(141, SURFACE - 26, 44, G.basket[G.basket.length - 1].sp, 1, 1);
  text('×' + G.basket.length, 168, SURFACE - 12, 15, '#ffe9c4', 'left', 'bold');
  // lantern post
  ctx.fillStyle = '#4c3822'; ctx.fillRect(246, 344, 7, 96);
  ctx.fillRect(246, 344, 30, 6);
  drawLanternGlow(0.16 + night * 0.5);
  ctx.fillStyle = '#2e2a24'; rr2(262, 348, 20, 27, 4); ctx.fill();
  ctx.fillStyle = '#ffce6e'; ctx.beginPath(); ctx.arc(272, 361, 7.5 + Math.sin(G.t * 7) * 0.8, 0, 7); ctx.fill();
  // angler: hat, coat, boots — a silhouette with a warm scarf
  const ax = 196, ay = SURFACE + 4, bob = Math.sin(G.t * 1.8) * 1.6;
  ctx.fillStyle = '#26343c';
  ctx.fillRect(ax - 13, ay - 52 + bob, 11, 52); ctx.fillRect(ax + 4, ay - 52 + bob, 11, 52); // legs
  ctx.fillStyle = '#1c262c'; ctx.fillRect(ax - 16, ay - 7, 17, 8); ctx.fillRect(ax + 3, ay - 7, 17, 8); // boots
  ctx.fillStyle = '#31566b';
  ctx.beginPath(); ctx.moveTo(ax - 20, ay - 48 + bob); ctx.quadraticCurveTo(ax - 24, ay - 112 + bob, ax, ay - 118 + bob);
  ctx.quadraticCurveTo(ax + 24, ay - 112 + bob, ax + 20, ay - 48 + bob); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e8a33d'; ctx.fillRect(ax - 15, ay - 112 + bob, 31, 10); // scarf
  ctx.fillStyle = '#e8b98d'; ctx.beginPath(); ctx.arc(ax + 2, ay - 128 + bob, 15, 0, 7); ctx.fill();
  ctx.fillStyle = '#7a4a2a';
  ctx.beginPath(); ctx.ellipse(ax + 2, ay - 139 + bob, 27, 7, -0.06, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(ax + 2, ay - 141 + bob, 15, Math.PI, 0); ctx.fill();
  // arms to rod grip
  ctx.strokeStyle = '#31566b'; ctx.lineWidth = 11; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(ax + 14, ay - 100 + bob); ctx.lineTo(252, 368 + bob); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(ax + 10, ay - 88 + bob); ctx.lineTo(238, 384 + bob); ctx.stroke();
  // rod, bending under load
  const tip = rodTip();
  ctx.strokeStyle = '#5c3d20'; ctx.lineWidth = 4.5;
  ctx.beginPath(); ctx.moveTo(228, 392 + bob);
  ctx.quadraticCurveTo(292, 300 + (tip.y - 252) * 0.4, tip.x, tip.y); ctx.stroke();
  ctx.fillStyle = '#c9a86a'; ctx.beginPath(); ctx.arc(246, 374 + bob, 8, 0, 7); ctx.fill();
  // line + bobber
  if (G.bobber || G.phase === 'idle' || G.phase === 'charging') {
    const bx = G.bobber ? G.bobber.x : tip.x + 6;
    const by = G.bobber ? G.bobber.y + (G.phase === 'waiting' ? Math.sin(G.t * 3.2) * 3 : 0) : tip.y + 58 + Math.sin(G.t * 2) * 4;
    ctx.strokeStyle = 'rgba(255,250,235,0.85)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(tip.x, tip.y);
    ctx.quadraticCurveTo((tip.x + bx) / 2, Math.min(tip.y, by) + 26, bx, by); ctx.stroke();
    if (G.phase === 'fight' && G.hooked) {
      ctx.strokeStyle = 'rgba(255,250,235,0.55)';
      ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx - 26, SURFACE + 52 + Math.sin(G.t * 9) * 8); ctx.stroke();
      drawFish(bx - 62, SURFACE + 58 + Math.sin(G.t * 9) * 8, 88 + G.hooked.fish.sizeFrac * 40, G.hooked.fish.sp, -1, 0.97);
    }
    // bobber: red over white
    ctx.fillStyle = '#f4f1e6'; ctx.beginPath(); ctx.arc(bx, by, 8, 0, 7); ctx.fill();
    ctx.fillStyle = '#d63c2e'; ctx.beginPath(); ctx.arc(bx, by, 8, Math.PI, 0); ctx.fill();
    ctx.fillRect(bx - 1.4, by - 17, 2.8, 10);
    if (G.phase === 'bite') {
      text('STRIKE!', bx, by - 52, 30, '#ffd23e', 'center', 'bold');
      ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(bx, by, 20 + Math.sin(G.t * 16) * 5, 0, 7); ctx.stroke();
    }
  }
  if (night > 0.3) drawLanternGlow();
}

// ---------- HUD ----------
function drawHUD() {
  // top bar: day, hour arc, money, basket
  panel(14, 12, 430, 58);
  text('Day ' + G.day + ' · ' + HOURS[hourIdx()], 30, 32, 20, '#ffe9c4', 'left', 'bold');
  // day arc
  ctx.strokeStyle = 'rgba(255,233,196,0.35)'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(238, 52, 30, Math.PI, 0); ctx.stroke();
  const aa = Math.PI + G.dayT * Math.PI;
  ctx.fillStyle = hourIdx() === 3 ? '#dfe6ff' : '#ffd23e';
  ctx.beginPath(); ctx.arc(238 + Math.cos(aa) * 30, 52 + Math.sin(aa) * 30, 6, 0, 7); ctx.fill();
  text('◉ ' + G.money + ' coins', 292, 32, 19, '#ffd98a', 'left', 'bold');
  text('basket ' + G.basket.length + '/' + G.capacity + ' · caught ' + G.catches, 30, 56, 14, '#bfe0da');
  text('species ' + Object.keys(G.log).length + '/12', 292, 56, 14, '#bfe0da');
  // spot tabs
  SPOTS.forEach((s, i) => {
    button('spot' + i, 462 + i * 178, 12, 168, 42, (i + 1) + '  ' + s.name, { active: G.spot === i, size: 15 });
  });
  button('log', 1006, 12, 118, 42, '▤ Log (L)');
  button('shop', 1134, 12, 118, 42, '⚖ Shop (S)');
  // order card
  const order = ORDERS[G.orderIdx], want = SPECIES.find(s => s.id === order.want);
  const have = G.basket.filter(f => f.sp.id === order.want).length;
  panel(976, 66, 290, 92, 'rgba(46,32,14,0.88)');
  text('ORDER · ' + order.who, 992, 84, 13, '#ffce6e', 'left', 'bold');
  drawFish(1024, 118, 62, want, 1, 1);
  text(want.name + ' ×' + order.n + '  (' + Math.min(have, order.n) + '/' + order.n + ')', 1066, 110, 16, '#fff6e3', 'left', 'bold');
  text('pays ' + order.pay + ' coins', 1066, 132, 14, '#ffd98a');
  text('“' + order.line + '”', 992, 148, 12.5, '#e8d9b8');
  // bait card bottom-left
  panel(14, 612, 330, 92);
  text('BAIT (B to change)', 30, 630, 13, '#ffce6e', 'left', 'bold');
  text(bait().name, 30, 654, 20, '#fff6e3', 'left', 'bold');
  const stock = bait().id === 'crumb' ? '∞' : G.baitStock[bait().id];
  text('stock ' + stock + ' · ' + bait().note, 30, 680, 13.5, '#bfe0da');
  button('bait', 252, 634, 76, 38, 'Change', { size: 14 });
  // phase prompt / meters bottom centre
  if (G.phase === 'idle') {
    panel(420, 640, 520, 54);
    text('Hold SPACE / mouse to charge — cast at a fish shadow', 680, 667, 17, '#ffe9c4', 'center', 'bold');
  } else if (G.phase === 'charging') {
    panel(420, 616, 520, 78);
    text('CAST POWER — release to throw', 680, 634, 14, '#ffce6e', 'center', 'bold');
    ctx.fillStyle = 'rgba(255,255,255,0.18)'; rr2(448, 650, 464, 22, 8); ctx.fill();
    const sweet = spot().castMin;
    ctx.fillStyle = 'rgba(120,220,150,0.55)';
    ctx.fillRect(448 + sweet * 464, 650, (1 - sweet) * 464, 22);
    ctx.fillStyle = G.power < sweet ? '#7ec8c0' : '#ffd23e';
    rr2(448, 650, 464 * G.power, 22, 8); ctx.fill();
    text(G.power < sweet ? 'too short for this water…' : 'into the good water!', 680, 686, 13, '#d8f2e8', 'center');
  } else if (G.phase === 'waiting') {
    panel(470, 640, 420, 54);
    text('Watch the bobber…  R to recast', 680, 667, 17, '#ffe9c4', 'center', 'bold');
  } else if (G.phase === 'fight' && G.hooked) {
    panel(400, 600, 560, 104);
    text('REELING ' + G.hooked.fish.sp.name.toUpperCase() + (G.surge > 0.25 ? ' — IT SURGES, EASE OFF!' : ' — hold to reel'),
      680, 620, 15, G.surge > 0.25 ? '#ff9a7a' : '#ffe9c4', 'center', 'bold');
    text('tension', 432, 646, 13, '#bfe0da');
    ctx.fillStyle = 'rgba(255,255,255,0.18)'; rr2(500, 636, 420, 20, 8); ctx.fill();
    ctx.fillStyle = 'rgba(214,60,46,0.75)'; ctx.fillRect(500 + 420 * 0.78, 636, 420 * 0.22, 20);
    ctx.fillStyle = G.tension > 78 ? '#ff5030' : G.tension > 55 ? '#ffb03a' : '#7ed491';
    rr2(500, 636, 420 * clamp(G.tension, 0, 100) / 100, 20, 8); ctx.fill();
    text('distance', 432, 680, 13, '#bfe0da');
    ctx.fillStyle = 'rgba(255,255,255,0.18)'; rr2(500, 670, 420, 16, 8); ctx.fill();
    ctx.fillStyle = '#7ec8c0'; rr2(500, 670, 420 * clamp(G.distance, 0, 100) / 100, 16, 8); ctx.fill();
    text(Math.round(G.distance) + ' m', 932, 678, 13, '#ffe9c4');
  }
  if (G.toastT > 0 && G.toast) {
    ctx.globalAlpha = clamp(G.toastT, 0, 1);
    panel(340, 78, 600, 44, 'rgba(8,32,44,0.88)');
    text(G.toast, 640, 100, 16.5, '#ffe9c4', 'center', 'bold');
    ctx.globalAlpha = 1;
  }
}

function drawCard() {
  const c = G.card; if (!c) return;
  const f = c.fish, pop = clamp(c.t * 3.2, 0, 1), ease = 1 - Math.pow(1 - pop, 3);
  ctx.fillStyle = 'rgba(4,20,32,0.45)'; ctx.fillRect(0, 0, W, H);
  const w = 560, h = 380, x = (W - w) / 2, y = (H - h) / 2 - 20 + (1 - ease) * 40;
  panel(x, y, w, h, 'rgba(10,42,56,0.97)');
  text('CAUGHT!', x + w / 2, y + 42, 30, '#ffd23e', 'center', 'bold');
  // rarity stars
  let stars = '';
  for (let i = 0; i < 5; i++) stars += i < f.sp.rarity ? '★' : '☆';
  text(stars + '  ' + RARITY_NAMES[f.sp.rarity], x + w / 2, y + 76, 17, '#ffce6e', 'center', 'bold');
  // water tank with the fish
  ctx.fillStyle = grad(0, y + 96, 0, y + 236, [[0, spot().water[0]], [1, spot().water[2]]]);
  rr2(x + 36, y + 96, w - 72, 140, 14); ctx.fill();
  drawFish(x + w / 2, y + 168 + Math.sin(G.t * 2.4) * 5, 190 + f.sizeFrac * 60, f.sp, 1, 1);
  text(f.sp.name, x + w / 2, y + 266, 28, '#fff6e3', 'center', 'bold');
  text(f.kg.toFixed(2) + ' kg   ·   worth ' + f.price + ' coins   ·   basket ' + G.basket.length + '/' + G.capacity,
    x + w / 2, y + 300, 17, '#bfe0da', 'center');
  if (c.isNew) {
    ctx.save(); ctx.translate(x + w - 96, y + 118); ctx.rotate(-0.22);
    ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 3; rr2(-62, -20, 124, 40, 8); ctx.stroke();
    text('NEW SPECIES', 0, 1, 16, '#ffd23e', 'center', 'bold'); ctx.restore();
  }
  if (c.orderPaid) text('Order filled! +' + c.orderPaid + ' coins', x + w / 2, y + 328, 17, '#7ed491', 'center', 'bold');
  button('card-ok', x + w / 2 - 110, y + h - 58, 220, 44, 'Keep fishing  (Space)');
}

function drawLog() {
  ctx.fillStyle = 'rgba(4,20,32,0.72)'; ctx.fillRect(0, 0, W, H);
  panel(90, 56, 1100, 608, 'rgba(10,42,56,0.98)');
  text('The Catch Log', 130, 96, 32, '#ffe9c4', 'left', 'bold');
  const basketValue = G.basket.reduce((a, f) => a + f.price, 0);
  text('Day ' + G.day + ' · ' + G.catches + ' caught · best ' + G.bestKg.toFixed(2) + ' kg · basket worth ' +
    basketValue + ' · earned ' + G.earned + ' coins · orders filled ' + G.orderDone,
    130, 128, 16, '#bfe0da');
  SPECIES.forEach((sp, i) => {
    const col = i % 4, row = Math.floor(i / 4);
    const x = 130 + col * 268, y = 152 + row * 138;
    const e = G.log[sp.id];
    ctx.fillStyle = e ? 'rgba(24,74,92,0.95)' : 'rgba(14,44,58,0.95)';
    rr2(x, y, 252, 124, 12); ctx.fill();
    ctx.strokeStyle = e ? 'rgba(255,217,138,0.6)' : 'rgba(140,170,180,0.3)'; ctx.lineWidth = 1.4; ctx.stroke();
    drawFish(x + 126, y + 40, 96, sp, 1, e ? 1 : 0.85, !e);
    text(e ? sp.name : '???', x + 126, y + 88, 16, e ? '#fff6e3' : '#7d99a4', 'center', 'bold');
    const home = SPOTS.find(s => s.id === sp.spot).name;
    text(e ? '×' + e.count + ' · best ' + e.best.toFixed(2) + ' kg · ' + home
           : RARITY_NAMES[sp.rarity] + ' · ' + home + ' · ' + sp.hour.map(h => HOURS[h]).join('/'),
      x + 126, y + 110, 12.5, '#a8cbc2', 'center');
  });
  text('Recent: ' + (G.recent.length ? G.recent.map(f => f.sp.name + ' ' + f.kg.toFixed(1) + 'kg').join('  ·  ') : 'nothing yet — cast at a shadow'),
    130, 586, 14, '#e8d9b8');
  button('close-overlay', 1040, 600, 110, 44, 'Close (L)');
}

function drawShop() {
  ctx.fillStyle = 'rgba(4,20,32,0.72)'; ctx.fillRect(0, 0, W, H);
  panel(150, 48, 980, 624, 'rgba(10,42,56,0.98)');
  text('Dockside Shop', 190, 90, 32, '#ffe9c4', 'left', 'bold');
  text('◉ ' + G.money + ' coins', 1090, 90, 22, '#ffd98a', 'right', 'bold');
  const basketValue = G.basket.reduce((a, f) => a + f.price, 0);
  text('Basket: ' + G.basket.length + '/' + G.capacity + ' fish' +
    (G.basket.length ? ' — ' + G.basket.map(f => f.sp.name).join(', ') : ' — empty'),
    190, 126, 15, '#bfe0da');
  button('sell', 190, 146, 300, 46, 'Sell basket  +' + basketValue + ' coins', { disabled: !G.basket.length });
  text('BAIT  (packs of 5)', 190, 228, 15, '#ffce6e', 'left', 'bold');
  BAITS.slice(1).forEach((b, i) => {
    const y = 252 + i * 56;
    text(b.name + '  ·  stock ' + G.baitStock[b.id], 190, y + 20, 17, '#fff6e3', 'left', 'bold');
    text(b.note, 470, y + 20, 14, '#a8cbc2');
    button('buy-bait-' + b.id, 920, y, 170, 42, 'Buy ×5 · ' + b.cost * 5, { disabled: G.money < b.cost * 5 });
  });
  text('GEAR', 190, 436, 15, '#ffce6e', 'left', 'bold');
  UPGRADES.forEach((u, i) => {
    const y = 460 + i * 52, lvl = G.upgrades[u.id];
    text(u.levels[lvl] + (lvl < 2 ? '  →  ' + u.levels[lvl + 1] : '  (best)'), 190, y + 18, 17, '#fff6e3', 'left', 'bold');
    text(u.note, 560, y + 18, 14, '#a8cbc2');
    if (lvl < 2) button('buy-up-' + u.id, 920, y, 170, 42, 'Upgrade · ' + u.costs[lvl], { disabled: G.money < u.costs[lvl] });
    else text('★ max', 1005, y + 20, 16, '#ffd98a', 'center', 'bold');
  });
  button('close-overlay', 980, 604, 110, 44, 'Close (S)');
}

function drawTitle() {
  ctx.fillStyle = 'rgba(4,24,40,0.38)'; ctx.fillRect(0, 0, W, H);
  panel(290, 92, 700, 470, 'rgba(8,38,54,0.92)');
  text('🏮', 640, 152, 40, '#ffd98a', 'center');
  text('LANTERN TIDE', 640, 208, 58, '#ffe9c4', 'center', 'bold');
  text('a fishing day worth logging', 640, 248, 20, '#bfe0da', 'center', 'italic');
  const lines = [
    'Three waters, twelve species, one five-minute day.',
    'Cast at the shadows you can see. Strike on the splash.',
    'Fight on the tension line — ease off when it surges,',
    'or the red zone snaps your line and the story ends.',
    'Fill orders, sell the basket, upgrade your gear,',
    'and hunt the lantern-lit rarities after dusk.',
  ];
  lines.forEach((l, i) => text(l, 640, 292 + i * 27, 17.5, '#e8f2ec', 'center'));
  button('start', 490, 470, 300, 56, '▶  Start Day 1', { size: 20 });
  text('SPACE / mouse: cast & reel · 1/2/3: water · B: bait · L: log · S: shop · M: mute',
    640, 592, 14.5, '#a8cbc2', 'center');
}

function drawDayEnd() {
  ctx.fillStyle = 'rgba(4,16,36,0.66)'; ctx.fillRect(0, 0, W, H);
  panel(340, 110, 600, 460, 'rgba(10,42,56,0.97)');
  text('🌙  Day ' + G.day + ' is done', 640, 168, 36, '#ffe9c4', 'center', 'bold');
  const s = G.summary || { basketValue: 0, catches: 0, earned: 0, species: 0 };
  const rows = [
    ['Fish caught (all days)', String(G.catches)],
    ['Species in the log', s.species + ' / 12'],
    ['Heaviest fish', G.bestKg.toFixed(2) + ' kg'],
    ['Orders filled', String(G.orderDone)],
    ['Coins earned so far', String(G.earned)],
    ['Basket sells overnight for', s.basketValue + ' coins'],
  ];
  rows.forEach(([k, v], i) => {
    text(k, 420, 228 + i * 40, 18, '#bfe0da');
    text(v, 860, 228 + i * 40, 18, '#fff6e3', 'right', 'bold');
  });
  button('next-day', 470, 482, 340, 54, '▶  Dawn of Day ' + (G.day + 1), { size: 19 });
}

function render() {
  G.buttons = [];
  drawScene();
  if (G.screen === 'title') drawTitle();
  else if (G.screen === 'dayend') { drawHUD(); drawDayEnd(); }
  else {
    drawHUD();
    if (G.phase === 'card') drawCard();
    if (G.overlay === 'log') drawLog();
    if (G.overlay === 'shop') drawShop();
  }
}

// ---------- actions ----------
function doAction(id) {
  sfx.ui();
  if (id === 'start') { G.screen = 'play'; startDay(); toast('Dawn — hold SPACE to charge your first cast.'); }
  else if (id === 'next-day') nextDay();
  else if (id.startsWith('spot')) setSpot(Number(id.slice(4)));
  else if (id === 'log') G.overlay = G.overlay === 'log' ? null : 'log';
  else if (id === 'shop') G.overlay = G.overlay === 'shop' ? null : 'shop';
  else if (id === 'close-overlay') G.overlay = null;
  else if (id === 'bait') cycleBait();
  else if (id === 'card-ok') { G.phase = 'idle'; G.card = null; }
  else if (id === 'sell') {
    const v = G.basket.reduce((a, f) => a + f.price, 0);
    G.money += v; G.earned += v; G.basket = []; sfx.coin();
    toast('Sold for ' + v + ' coins.');
  } else if (id.startsWith('buy-bait-')) {
    const b = BAITS.find(x => 'buy-bait-' + x.id === id);
    if (b && G.money >= b.cost * 5) { G.money -= b.cost * 5; G.baitStock[b.id] += 5; sfx.coin(); }
  } else if (id.startsWith('buy-up-')) {
    const u = UPGRADES.find(x => 'buy-up-' + x.id === id);
    const lvl = G.upgrades[u.id];
    if (lvl < 2 && G.money >= u.costs[lvl]) {
      G.money -= u.costs[lvl]; G.upgrades[u.id]++;
      if (u.id === 'basket') G.capacity = [6, 10, 16][G.upgrades.basket];
      sfx.coin(); toast(u.levels[G.upgrades[u.id]] + ' — yours.');
      spawnShadows();
    }
  }
}

function press() {
  if (G.screen === 'title') { doAction('start'); return; }
  if (G.screen === 'dayend') { doAction('next-day'); return; }
  if (G.overlay) return;
  if (G.phase === 'card') { doAction('card-ok'); return; }
  G.holding = true;
  beginCharge();
}
function release() {
  G.holding = false;
  releaseCast();
}

cv.addEventListener('pointerdown', e => {
  const r = cv.getBoundingClientRect();
  const x = (e.clientX - r.left) * W / r.width, y = (e.clientY - r.top) * H / r.height;
  const b = [...G.buttons].reverse().find(b => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
  if (b) { doAction(b.id); return; }
  press();
});
window.addEventListener('pointerup', () => { if (G.holding) release(); });
window.addEventListener('keydown', e => {
  if (e.repeat) return;
  const k = e.key.toLowerCase();
  if (k === ' ' || k === 'enter') { e.preventDefault(); press(); }
  else if (k === '1' || k === '2' || k === '3') setSpot(Number(k) - 1);
  else if (k === 'b') cycleBait();
  else if (k === 'l') G.overlay = G.overlay === 'log' ? null : 'log';
  else if (k === 's') G.overlay = G.overlay === 'shop' ? null : 'shop';
  else if (k === 'm') { G.muted = !G.muted; toast(G.muted ? 'Muted.' : 'Sound on.'); }
  else if (k === 'r' && (G.phase === 'waiting' || G.phase === 'bite')) {
    G.phase = 'idle'; G.bobber = null; G.hooked = null; toast('Reeled in. Cast again.');
  } else if (k === 'escape') G.overlay = null;
});
window.addEventListener('keyup', e => {
  if (e.key === ' ') release();
});

// ---------- screenshot staging (?shot=start|cast|fight|log) ----------
function stage(shot) {
  G.screen = 'play'; G.day = 2; G.money = 148; G.earned = 412; G.catches = 17;
  G.bestKg = 6.84; G.orderDone = 2; G.orderIdx = 3;
  G.upgrades = { rod: 1, line: 1, basket: 1, lantern: 1 }; G.capacity = 10;
  const demo = ['sunfish', 'perch', 'tench', 'trout', 'koi'];
  G.basket = demo.map(id => makeFish(SPECIES.find(s => s.id === id)));
  for (const id of ['minnow', 'sunfish', 'perch', 'tench', 'trout', 'dockcat', 'koi']) {
    G.log[id] = { count: 2 + Math.floor(rnd() * 4), best: rr(0.4, 3.4) };
  }
  G.recent = G.basket.slice().reverse();
  if (shot === 'start') {
    G.screen = 'title'; G.dayT = 0.1; G.spot = 0; spawnShadows();
  } else if (shot === 'cast') {
    G.dayT = 0.3; G.spot = 1; spawnShadows();
    G.phase = 'waiting';
    G.bobber = { x: 905, y: SURFACE + 4, tx: 905, ty: SURFACE + 4, t: 1 };
    G.hooked = { shadow: G.shadows[0], sp: G.shadows[0].sp, near: 30 };
    G.shadows[0].x = 905; G.shadows[0].y = SURFACE + 52;
    ripple(905, SURFACE + 6, 40); ripple(905, SURFACE + 6, 24);
    toast('Right on a shadow…');
  } else if (shot === 'fight') {
    G.dayT = 0.62; G.spot = 2; spawnShadows();
    const sp = SPECIES.find(s => s.id === 'sturgeon');
    G.phase = 'fight';
    G.bobber = { x: 860, y: SURFACE + 4, tx: 860, ty: SURFACE + 4, t: 1 };
    G.hooked = { sp, fish: makeFish(sp), perfect: true };
    G.distance = 59; G.tension = 66; G.surge = 0.9;
    ripple(860, SURFACE + 6, 54);
  } else if (shot === 'log') {
    G.dayT = 0.82; G.spot = 0; spawnShadows();
    G.overlay = 'log';
  }
}
if (SHOT) stage(SHOT); else spawnShadows();

// ---------- main loop ----------
let last = performance.now();
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.05);
  last = now;
  if (!SHOT) update(dt); else { G.t += dt; G.ripples = G.ripples.filter(r => (r.r += dt * 30, r.a -= dt * 0.5, r.a > 0.15)); }
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// exposed for smoke tests
window.__lanternTide = { G, doAction, press, release, setSpot, cycleBait, SPECIES, SPOTS };
