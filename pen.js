// The pen. Every pig is a real coin with its own patch of grass. Gold coins only fall when a real
// fee lands in that coin's pot. Apples are just for fun: tap the grass to throw some.
import { pig, coin, apple, fatness, INK } from './pig.js?v=14';

const still = matchMedia('(prefers-reduced-motion: reduce)');
const rand = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function makePen(canvas, { onPick, onEat, onLane, money, top }) {
  const c = canvas.getContext('2d'), font = '"Bagel Fat One"';
  let track = null;
  let W = 0, H = 0, hz = 0, base = 40, cellW = 200, every = [], pigs = [], drops = [], pops = [], bits = [], last = 0, raf = 0, hover = null, seen = true;

  const room = () => (W < 380 ? 4 : W < 640 ? 6 : W < 1100 ? 8 : 12);
  function size() {
    const d = Math.min(devicePixelRatio || 1, 2), b = canvas.getBoundingClientRect();
    if (!b.width) return;
    W = b.width; H = b.height; canvas.width = W * d; canvas.height = H * d; c.setTransform(d, 0, 0, d, 0, 0);
    hz = Math.min(H * .74, top() + 46);
    settle(true); if (still.matches || track) draw();
  }
  // Lay out patches so the pigs are as big as they can be without standing on each other.
  function settle(jump) {
    const h = H - hz - 100;
    let n = Math.min(every.length, room()), cols = 1, best = 0;
    if (!n) return;
    // Fewer pigs on a short screen beats a crowd nobody can read.
    for (; n > 0; n--) {
      best = 0;
      for (let k = 1; k <= n; k++) { const s = W / k < 118 ? 0 : Math.min(W / k * .285, h / Math.ceil(n / k) / (W < 640 ? 3.75 : 3.45)); if (s > best) { best = s; cols = k; } }
      if (best >= (W < 640 ? 32 : 40) || n <= 3) break;
    }
    if (!best) { cols = n; best = W / n * .285; }
    pigs = every.slice(0, n);
    const rows = Math.ceil(n / cols), mid = (a) => Math.hypot(a.x - W / 2, (a.y - hz - h * .6) * 1.4);
    base = Math.min(best, 74); cellW = W / cols;
    const spots = Array.from({ length: n }, (_, i) => {
      const row = Math.floor(i / cols), inRow = row === rows - 1 ? n - row * cols : cols;
      return { x: W * ((i % cols) + .5) / inRow + (inRow === cols && inRow > 2 ? (row % 2 ? 1 : -1) * cellW * .08 : 0), y: hz + 6 + h * (row + .5) / rows };
    }).sort((a, b) => mid(a) - mid(b));
    pigs.forEach((p, i) => { p.home = spots[i]; if (jump || p.x === undefined) { p.x = p.home.x; p.y = p.home.y; } p.tx = p.home.x; p.ty = p.home.y; });
  }
  /* The race: four lanes. A pig's place on the track is its real fees against the leader's. */
  const lane = (i) => { const top = hz + 14, h = (H - 12 - top) / track.pigs.length; return { top: top + h * i, h, mid: top + h * (i + .5) }; };
  const ends = () => [W < 360 ? 126 : W < 640 ? 152 : W < 900 ? 236 : 350, W - clamp(W * .09, 46, 110)];
  function race(list) {
    track = { pigs: list.map((d) => Object.assign(make(d, 0), { born: 0, grow: 1, got: 0, at: 0, x: 0, y: 0 })), pick: -1, won: -1, time: 0 }; drops = []; pops = []; bits = []; hover = null; size(); place(0); wake(); draw();
  }
  function place(dt) {
    const [a, b] = ends(), lead = Math.max(...track.pigs.map((p) => p.got));
    track.pigs.forEach((p, i) => {
      const goal = lead > 0 ? p.got / lead * track.time : 0, gap = goal - p.at, l = lane(i);
      p.at += dt ? gap * Math.min(1, dt * 1.6) : gap * (still.matches ? 1 : 0); p.run = dt ? clamp(gap * 9, 0, 1) : 0;
      p.step += dt * (p.run > .04 ? 9 + 12 * p.run : 0); p.x = a + (b - a) * clamp(p.at, 0, 1); p.y = l.mid - l.h * .07;
    });
  }
  const mark = (o) => { if (track) { Object.assign(track, o); if (o.won >= 0 && o.won === track.pick && !still.matches) bits = Array.from({ length: 90 }, (_, i) => ({ x: rand(0, W), y: hz - rand(0, H * .6), v: rand(160, 340), s: rand(6, 12), a: rand(0, 6), c: ['#ffc81e', '#ff6fb0', '#b892ff', '#6cc4ff', '#ff9f43', '#fff'][i % 6] })); if (still.matches) { place(0); draw(); } } };
  const feed = (mint, usd) => { const p = track?.pigs.find((q) => q.data.mint === mint); if (p) p.got += usd; };
  function graze() { track = null; drops = []; pops = []; bits = []; size(); wake(); }
  const big = (p) => (track ? Math.min(lane(0).h * .31, W < 360 ? 30 : W < 640 ? 38 : 58) : base * (.72 + .75 * p.fat) * p.grow * (hover === p ? 1.07 : 1));
  function make(data, i) {
    const p = { data, fat: data.today ? fatness(data.today) : .2, rest: rand(0, 4), step: 0, mouth: 0, blink: 0, next: rand(1, 5), squash: 0, grow: still.matches ? 1 : 0, born: i * .06, look: [0, 0], food: null, glow: 0 };
    if (data.image) { const m = new Image(); m.onload = () => { p.face = m; if (still.matches) draw(); }; m.src = data.image; }
    return p;
  }
  function set(list) {
    every = list.slice(0, 12).map(make); if (every[0]?.data.today) every[0].king = true;
    drops = drops.filter((k) => !k.to); pops = []; hover = null; settle(true); wake();
  }
  // A coin somebody pasted walks in and takes a spot.
  function add(data) {
    let p = every.find((q) => q.data.mint === data.mint);
    if (!p) {
      p = make(data, 0); p.guest = true;
      if (!every[0]?.data.mint) every = [];
    }
    // Right behind the king, so he always makes it onto small screens.
    every = every.filter((q) => q !== p); every.splice(every[0]?.king ? 1 : 0, 0, p); settle(false);
    p.glow = 1; wake();
  }
  // A real fee landed. Bigger fee, more coins.
  function fee(mint, usd, label) {
    const p = (track?.pigs || pigs).find((q) => q.data.mint === mint);
    if (!p) return;
    if (still.matches) { pops.push({ p, t: 0, s: label, gold: true }); draw(); setTimeout(() => { pops = []; draw(); }, 2500); return; }
    if (document.hidden || !seen) return;
    const n = clamp(Math.round(1 + Math.log2(1 + usd)), 1, 7);
    for (let i = 0; i < n; i++) drops.push({ to: p, off: rand(-.6, .6), x: p.x, y: p.y, z: 280 + i * 70 + rand(0, 40), vz: 0, spin: rand(0, 6), say: i === n - 1 ? label : '' });
  }
  function paid(mint, label) { const p = track ? null : pigs.find((q) => q.data.mint === mint); if (p && !still.matches) { p.squash = -1.6; pops.push({ p, t: 0, s: label }); } }
  function toss(x, y) {
    for (let i = 0; i < 3; i++) drops.push({ apple: true, x: clamp(x + rand(-46, 46), 16, W - 16), y: clamp(y + rand(-22, 22), hz + 20, H - 70), z: 150 + i * 50, vz: 0, spin: rand(-.4, .4) });
    if (drops.length > 70) drops.splice(0, drops.length - 70);
  }
  const at = (x, y) => track ? undefined : pigs.slice().sort((a, b) => b.y - a.y).find((p) => { const r = big(p); return Math.abs(x - p.x) < r * 1.25 && y > p.y - r * 1.15 && y < p.y + r * 1.75; });

  function move(dt) {
    const ease = (k) => Math.min(1, dt * k);
    for (const k of drops) {
      if (k.to) { k.x = k.to.x + k.off * big(k.to); k.y = k.to.y; k.spin += dt * 8; }
      if (k.down) continue;
      k.vz += (k.to ? 900 : 1500) * dt; k.z -= k.vz * dt;
      if (k.z <= 0 && k.apple) { k.z = 0; if (k.vz > 240) k.vz *= -.36; else k.down = true; }
    }
    if (track) {
      hz += (Math.min(H * .74, top() + 34) - hz) * ease(5); place(dt);
      for (const p of track.pigs) {
        const gold = drops.find((k) => k.to === p); p.glow = Math.max(0, p.glow - dt / 1.5); p.mouth += ((gold ? 1 : 0) - p.mouth) * ease(12); p.squash *= Math.exp(-dt * 7); p.look = gold ? [0, -1] : [.9, 0];
        p.next -= dt; p.blink = p.next < .13 ? 1 : 0; if (p.next < 0) p.next = rand(2, 6);
        for (const k of drops.slice()) if (k.to === p && k.z < -big(p) * .25) { drops.splice(drops.indexOf(k), 1); p.squash = 1; p.glow = 1; onEat?.(); if (k.say) pops.push({ p, t: 0, s: k.say, gold: true }); }
      }
    } else for (const p of pigs) {
      if (p.born > 0) { p.born -= dt; continue; }
      p.grow += (1 - p.grow) * ease(7); p.glow = Math.max(0, p.glow - dt / 2.5);
      const r = big(p), gold = drops.find((k) => k.to === p);
      if (!drops.includes(p.food)) {
        p.food = null; let best = Math.max(190, cellW);
        if (!gold) for (const k of drops) if (k.apple && k.z < 50 && !pigs.some((q) => q !== p && q.food === k)) { const d = Math.hypot(k.x - p.x, k.y - p.y); if (d < best) { best = d; p.food = k; } }
      }
      let speed = 20;
      if (gold) speed = 0;
      else if (p.food) { p.tx = p.food.x; p.ty = p.food.y - r * .55; speed = 170 - 50 * p.fat; p.rest = .4; }
      else if (Math.hypot(p.x - p.home.x, p.y - p.home.y) > cellW * .3) { p.tx = p.home.x; p.ty = p.home.y; speed = 60; }
      else if (p.rest > 0) { p.rest -= dt; speed = 0; if (p.rest <= 0) { p.tx = p.home.x + rand(-.16, .16) * cellW; p.ty = p.home.y + rand(-12, 12); } }
      const dx = p.tx - p.x, dy = p.ty - p.y, d = Math.hypot(dx, dy);
      if (speed && hover !== p) {
        if (d < 4) { if (!p.food) p.rest = rand(1.5, 6); }
        else { const go = Math.min(speed * dt, d); p.x += dx / d * go; p.y += dy / d * go; p.step += dt * (speed > 50 ? 15 : 7); }
      }
      const eye = gold || p.food, lx = eye ? (eye.x - p.x) / 60 : speed ? dx / 60 : 0, ly = eye ? (eye.y - eye.z - p.y) / 80 : 0;
      p.look[0] += (clamp(lx, -1, 1) - p.look[0]) * ease(8); p.look[1] += (clamp(ly, -1, 1) - p.look[1]) * ease(8);
      p.mouth += ((gold || (p.food && d < r * 1.6) ? 1 : 0) - p.mouth) * ease(12);
      for (const k of drops.slice()) {
        if (!(k.to === p && k.z < -r * .25) && !(k === p.food && k.z < r && d < 16 + r * .3)) continue;
        drops.splice(drops.indexOf(k), 1); p.squash = 1;
        if (k.to) { p.glow = 1; onEat?.(); if (k.say) pops.push({ p, t: 0, s: k.say, gold: true }); } else pops.push({ p, t: 0, s: ['nom', 'chomp', 'oink', 'mine'][Math.random() * 4 | 0] });
      }
      p.squash *= Math.exp(-dt * 7); p.next -= dt; p.blink = p.next < .13 ? 1 : 0; if (p.next < 0) p.next = rand(2, 6);
      for (const q of pigs) if (q !== p) { const gx = p.x - q.x, gy = p.y - q.y, g = Math.hypot(gx, gy) || 1, need = (r + big(q)) * 1.05; if (g < need) { const m = (need - g) * ease(5) * .5; p.x += gx / g * m; p.y += gy / g * m; } }
      p.x = clamp(p.x, r * 1.25, W - r * 1.25); p.y = clamp(p.y, hz + r * .55, H - 76 - r * 1.16 - clamp(base * .29, 13, 20) * 1.9);
    }
    for (const k of bits) { k.y += k.v * dt; k.a += dt * 4; k.x += Math.sin(k.a) * 40 * dt; } bits = bits.filter((k) => k.y < H + 20);
    for (const k of pops) k.t += dt;
    pops = pops.filter((k) => k.t < (k.gold ? 2 : 1));
  }
  function tag(p) {
    const d = p.data; if (!d.symbol) return;
    const r = big(p), fs = clamp(base * .29, 13, 20), y = p.y + r * 1.16 + fs, pic = p.face ? fs * 1.5 : 0, lit = p.glow > 0;
    c.font = `${fs}px ${font}`; c.textBaseline = 'middle'; c.textAlign = 'left';
    const a = [...d.symbol].length > 11 ? `${[...d.symbol].slice(0, 10).join('')}…` : d.symbol, wa = c.measureText(a).width;
    const w = wa + c.measureText(d.label).width + pic + (pic ? 24 : 26), x = clamp(p.x - w / 2, 4, W - w - 4), tx = x + (pic ? pic + 8 : 10);
    c.fillStyle = lit ? '#ffc81e' : '#2b0a1c'; c.beginPath(); c.roundRect(x, y - fs * .9, w, fs * 1.8, fs * .9); c.fill();
    if (pic) { c.save(); c.beginPath(); c.arc(x + fs * .9, y, pic / 2, 0, 7); c.clip(); c.drawImage(p.face, x + fs * .9 - pic / 2, y - pic / 2, pic, pic); c.restore(); }
    c.fillStyle = lit ? '#2b0a1c' : '#fff'; c.fillText(a, tx, y + 1); c.fillStyle = lit ? '#2b0a1c' : '#ffc81e'; c.fillText(d.label, tx + wa + 7, y + 1);
  }
  function grass() {
    c.fillStyle = '#7fd62b'; c.beginPath(); c.moveTo(0, hz); c.quadraticCurveTo(W * .3, hz - 34, W * .62, hz - 6); c.quadraticCurveTo(W * .84, hz + 12, W, hz - 16); c.lineTo(W, H); c.lineTo(0, H); c.fill();
    c.fillStyle = '#6cc41c';
    for (let i = 0; i < W / 26; i++) { const x = ((i * .6180339) % 1) * W, y = hz + 24 + ((i * .7548777) % 1) * (H - hz - 40), s = 5 + (i % 4) * 2; c.beginPath(); c.moveTo(x, y); c.lineTo(x + s * .6, y - s * 1.6); c.lineTo(x + s * 1.2, y); c.lineTo(x + s * 2, y - s * 1.2); c.lineTo(x + s * 2.4, y); c.fill(); }
  }
  function lanes() {
    const [a, b] = ends(), sq = 9;
    track.pigs.forEach((p, i) => {
      const l = lane(i), r = big(p), mine = track.pick === i;
      c.fillStyle = mine ? '#ffe07a' : i % 2 ? '#e0a763' : '#d89a54'; c.beginPath(); c.roundRect(8, l.top + 2, W - 16, l.h - 4, 14); c.fill();
      if (mine) { c.strokeStyle = INK; c.lineWidth = 4; c.stroke(); }
      const fx = b + r * .9; for (let y = 0; y < l.h - 6; y += sq) for (let k = 0; k < 2; k++) { c.fillStyle = (Math.round(y / sq) + k) % 2 ? '#fff' : INK; c.fillRect(Math.min(fx, W - 30) + k * sq, l.top + 3 + y, sq, Math.min(sq, l.h - 6 - y)); }
      if (p.run > .08) for (let k = 0; k < 4; k++) { const t = (p.step * .16 + k / 4) % 1; c.fillStyle = `rgba(255,255,255,${.55 * (1 - t) * p.run})`; c.beginPath(); c.arc(p.x - r * (1.2 + t * 1.5), p.y + r * (1 - t * .5), r * (.1 + .2 * t), 0, 7); c.fill(); }
      pig(c, p.x, p.y - Math.abs(Math.sin(p.step)) * r * .16 * (p.run > .04), r, { kind: p.data.kind, fat: p.fat * .6, mouth: p.mouth, blink: p.blink, look: p.look, step: p.step, squash: p.squash, crown: track.won === i, shades: p.data.kind === 'dev', mood: track.won >= 0 ? (track.won === i ? 'happy' : 'sad') : 'greedy' });
      let fs = W < 360 ? 14 : W < 640 ? 16 : clamp(l.h * .2, 16, 26), text = track.time > 0 || track.won >= 0 ? money(p.got) : '';
      c.textAlign = 'left'; c.textBaseline = 'middle'; c.font = `${fs}px ${font}`; c.fillStyle = INK; const side = W >= 900 && p.face ? fs * 2.3 : 0, lx = 20 + (side ? side + 12 : 0), room = a - r * 1.4 - lx, name = [...p.data.symbol]; let s = name.join('');
      while (c.measureText(s).width > room && fs > 11.5) { fs -= .5; c.font = `${fs}px ${font}`; }
      while (c.measureText(s).width > room && name.length > 2) { name.pop(); s = name.join('') + '…'; }
      const tall = !side && p.face && l.h > 108, pic = side || (tall ? 34 : 0), cy = tall ? l.mid + 20 : l.mid;
      if (pic) { const px = 20 + pic / 2, py = tall ? l.mid - 24 : l.mid; c.save(); c.beginPath(); c.arc(px, py, pic / 2, 0, 7); c.clip(); c.drawImage(p.face, px - pic / 2, py - pic / 2, pic, pic); c.restore(); c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); c.arc(px, py, pic / 2, 0, 7); c.stroke(); }
      c.fillText(s, lx, cy - (text ? fs * .6 : 0)); if (text) { c.fillStyle = '#7a2a00'; c.fillText(text, lx, cy + fs * .66); }
      // What place he's in, once somebody has eaten.
      if (track.time > 0 && p.got > 0) { const n = 1 + track.pigs.filter((q) => q.got > p.got).length, t = ['1st', '2nd', '3rd', '4th'][n - 1], f2 = W < 640 ? 15 : 20; c.font = `${f2}px ${font}`; c.textAlign = 'center'; const bw = c.measureText(t).width + 16, bx = clamp(p.x, a, b - bw * .2), by = l.top + l.h - f2 * .95; c.fillStyle = n === 1 ? '#ffc81e' : '#fff'; c.beginPath(); c.roundRect(bx - bw / 2, by - f2 * .72, bw, f2 * 1.44, f2 * .5); c.fill(); c.strokeStyle = INK; c.lineWidth = 2.5; c.stroke(); c.fillStyle = INK; c.fillText(t, bx, by + 1); }
    });
  }
  function draw() {
    c.clearRect(0, 0, W, H); grass(); if (track) lanes();
    const small = clamp(base * .2, 9, 14), all = [...(track ? [] : pigs).map((p) => ({ y: p.y + big(p), p })), ...drops.map((k) => ({ y: k.to ? k.to.y + big(k.to) + 1 : k.y, k }))].sort((a, b) => a.y - b.y);
    for (const { p, k } of all) {
      if (k?.apple) { c.fillStyle = 'rgba(20,40,0,.2)'; c.beginPath(); c.ellipse(k.x, k.y + small * .8, small, small * .36, 0, 0, 7); c.fill(); apple(c, k.x, k.y - k.z, small, k.spin); continue; }
      if (k) { coin(c, k.x, k.y - k.z, small * 1.2, k.spin); continue; }
      const r = big(p); if (r < 2) continue;
      pig(c, p.x, p.y - Math.abs(Math.sin(p.step)) * r * .07, r, { kind: p.data.kind, fat: p.fat, mouth: p.mouth, blink: p.blink, look: p.look, step: p.step, squash: p.squash, crown: p.king, shades: p.data.kind === 'dev', mood: ['holders', 'social', 'traders'].includes(p.data.kind) || !p.data.mint ? 'happy' : p.data.kind === 'nobody' ? 'sad' : 'greedy' });
    }
    if (!track) for (const p of pigs) if (p.grow > .6) tag(p);
    c.textAlign = 'center'; c.textBaseline = 'middle';
    for (const k of pops) {
      const life = k.gold ? 2 : 1, up = 1 - (1 - Math.min(1, k.t / life)) ** 2, fs = k.gold ? clamp(base * .5, 20, 34) : 20, y = k.p.y - big(k.p) * 1.35 - up * 34;
      c.globalAlpha = clamp((life - k.t) * 3, 0, 1); c.font = `${fs}px ${font}`;
      const w = c.measureText(k.s).width + fs * .9, x = clamp(k.p.x, w / 2 + 4, W - w / 2 - 4);
      if (k.gold) { c.fillStyle = '#2b0a1c'; c.beginPath(); c.roundRect(x - w / 2, y - fs * .75, w, fs * 1.5, fs * .5); c.fill(); }
      c.fillStyle = k.gold ? '#ffc81e' : '#2b0a1c'; c.fillText(k.s, x, y + 1);
    }
    c.globalAlpha = 1;
    for (const k of bits) { c.save(); c.translate(k.x, k.y); c.rotate(k.a); c.fillStyle = k.c; c.fillRect(-k.s / 2, -k.s * .3, k.s, k.s * .6 * Math.abs(Math.cos(k.a * 1.7)) + 1); c.restore(); }
  }
  function frame(t) { raf = requestAnimationFrame(frame); const dt = clamp((t - last) / 1000 || 0, 0, .05); last = t; move(dt); draw(); }
  function wake() {
    cancelAnimationFrame(raf);
    if (still.matches) { for (const p of pigs) { p.grow = 1; p.born = 0; } drops = []; draw(); } else if (seen && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); }
  }

  const spot = (e) => { const b = canvas.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  canvas.addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; hover = at(...spot(e)) || null; canvas.style.cursor = hover?.data.mint ? 'pointer' : 'default'; });
  canvas.addEventListener('pointerleave', () => { hover = null; });
  canvas.addEventListener('click', (e) => { const [x, y] = spot(e), p = at(x, y); if (p) { p.squash = 1; onPick(p.data); } else if (track) onLane?.(track.pigs.findIndex((q, i) => y > lane(i).top && y < lane(i).top + lane(i).h)); else if (y > hz && !still.matches) toss(x, y); });
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; wake(); }).observe(canvas);
  document.addEventListener('visibilitychange', wake); still.addEventListener('change', wake); new ResizeObserver(size).observe(canvas);
  size();
  return { set, add, fee, paid, wake, race, feed, mark, graze, list: () => pigs.map((p) => p.data).filter((d) => d.mint) };
}
