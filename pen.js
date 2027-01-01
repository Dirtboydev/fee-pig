// The pen: every pig is a real coin. Bigger pig, more fees eaten today. Tap grass to throw him a coin.
import { pig, coin, fatness } from './pig.js?v=2';

const still = matchMedia('(prefers-reduced-motion: reduce)');
const rand = (a, b) => a + Math.random() * (b - a);

export function makePen(canvas, { onPick, onEat, top }) {
  const c = canvas.getContext('2d');
  let W = 0, H = 0, hz = 0, pigs = [], coins = [], pops = [], last = 0, raf = 0, hover = null, font = 'Bagel Fat One', seen = true, rain = 0;

  function size() {
    const d = Math.min(devicePixelRatio || 1, 2), b = canvas.getBoundingClientRect();
    W = b.width; H = b.height; canvas.width = W * d; canvas.height = H * d; c.setTransform(d, 0, 0, d, 0, 0);
    hz = Math.min(H * .74, top() + 46);
    for (const p of pigs) { p.x = Math.min(Math.max(p.x, 40), W - 40); p.y = Math.min(Math.max(p.y, hz + 40), H - 30); }
    if (still.matches) draw(0);
  }
  const base = () => Math.min(70, Math.max(34, Math.sqrt(W * (H - hz)) / 11));
  const depth = (y) => .78 + .3 * (y - hz) / Math.max(1, H - hz);
  const big = (p) => base() * (.52 + .95 * p.fat) * depth(p.y) * p.grow;

  function set(list) {
    const n = Math.max(5, Math.min(list.length, W < 380 ? 5 : W < 640 ? 7 : W < 1100 ? 9 : 12));
    pigs = list.slice(0, n).map((data, i) => ({
      data, fat: data.today ? fatness(data.today) : .25, x: W * ((i * .618 + .12) % 1) * .86 + W * .07, y: hz + 50 + (H - hz - 90) * ((i * .37 + .2) % 1),
      tx: 0, ty: 0, rest: rand(0, 3), step: rand(0, 6), mouth: 0, blink: 0, next: rand(1, 5), squash: 0, grow: still.matches ? 1 : 0, born: i * .07, king: i === 0 && !!data.today, chase: null,
    }));
    if (still.matches) draw(0);
  }
  function toss(x, y, n = 1) {
    for (let i = 0; i < n; i++) {
      const gy = Math.max(hz + 20, Math.min(H - 20, y + rand(-26, 26) * (n > 1)));
      coins.push({ x: Math.max(16, Math.min(W - 16, x + rand(-70, 70) * (n > 1))), y: gy, z: gy + rand(0, 120), vz: 0, spin: rand(0, 6), down: false });
    }
    if (coins.length > 60) coins.splice(0, coins.length - 60);
  }
  const at = (x, y) => pigs.slice().sort((a, b) => b.y - a.y).find((p) => { const r = big(p); return Math.hypot((x - p.x) / 1.2, y - p.y) < Math.max(r * 1.05, 24); });

  function move(dt) {
    rain -= dt;
    if (rain < 0 && pigs.some((p) => p.data.today)) { rain = rand(.7, 1.8); if (coins.length < 14) toss(rand(30, W - 30), rand(hz + 30, H - 30)); }
    for (const k of coins) { k.spin += dt * 7; if (!k.down) { k.vz += 1500 * dt; k.z -= k.vz * dt; if (k.z <= 0) { k.z = 0; if (k.vz > 260) k.vz *= -.38; else { k.down = true; } } } }
    for (const p of pigs) {
      if (p.born > 0) { p.born -= dt; continue; }
      p.grow += (1 - p.grow) * Math.min(1, dt * 7);
      const r = big(p);
      if (!p.chase || !coins.includes(p.chase)) {
        p.chase = null; let best = Math.min(W * .45, 300);
        for (const k of coins) if (k.z < 60 && !pigs.some((q) => q !== p && q.chase === k)) { const d = Math.hypot(k.x - p.x, k.y - p.y) - r; if (d < best) { best = d; p.chase = k; } }
      }
      let speed = 26;
      if (p.chase) { p.tx = p.chase.x; p.ty = p.chase.y - r * .25; speed = 128 - 46 * p.fat; p.rest = 0; }
      else if (p.rest > 0) { p.rest -= dt; speed = 0; }
      else if (Math.hypot(p.tx - p.x, p.ty - p.y) < 8 || !p.tx) { p.tx = rand(50, W - 50); p.ty = rand(hz + 46, H - 110); p.rest = rand(.5, 3); }
      const dx = p.tx - p.x, dy = p.ty - p.y, d = Math.hypot(dx, dy) || 1;
      if (speed && hover !== p) { const go = Math.min(speed * dt, d); p.x += dx / d * go; p.y += dy / d * go; p.step += dt * (speed > 60 ? 15 : 7); }
      p.look = [Math.max(-1, Math.min(1, dx / 90)), Math.max(-1, Math.min(1, dy / 90))];
      const close = p.chase && Math.hypot(p.chase.x - p.x, p.chase.y - p.y) < r * .95;
      p.mouth += ((p.chase && d < r * 2.4 ? 1 : 0) - p.mouth) * Math.min(1, dt * 12);
      if (close && p.chase.z < r) { coins.splice(coins.indexOf(p.chase), 1); p.chase = null; p.squash = 1; pops.push({ x: p.x, y: p.y - r * 1.2, t: 0, s: ['nom', 'chomp', 'oink', 'mine'][Math.random() * 4 | 0] }); onEat?.(); }
      p.squash *= Math.exp(-dt * 7);
      p.next -= dt; p.blink = p.next < .13 ? 1 : 0; if (p.next < 0) p.next = rand(2, 6);
      for (const q of pigs) if (q !== p) { const gx = p.x - q.x, gy = p.y - q.y, g = Math.hypot(gx, gy) || 1, need = (r + big(q)) * 1.28; if (g < need) { const f = (need - g) * Math.min(1, dt * 6) * .5; p.x += gx / g * f; p.y += gy / g * f; } }
      p.x = Math.max(r, Math.min(W - r, p.x)); p.y = Math.max(hz + r * .7, Math.min(H - r * 1.3 - 62, p.y));
    }
    for (const k of pops) k.t += dt;
    pops = pops.filter((k) => k.t < .8);
  }
  function draw() {
    c.clearRect(0, 0, W, H);
    c.fillStyle = '#7fd62b'; c.beginPath(); c.moveTo(0, hz); c.quadraticCurveTo(W * .3, hz - 34, W * .62, hz - 6); c.quadraticCurveTo(W * .84, hz + 12, W, hz - 16); c.lineTo(W, H); c.lineTo(0, H); c.fill();
    c.fillStyle = '#6cc41c'; for (let i = 0; i < W / 26; i++) { const x = ((i * .6180339) % 1) * W, y = hz + 24 + ((i * .7548777) % 1) * (H - hz - 40), s = 5 + (i % 4) * 2; c.beginPath(); c.moveTo(x, y); c.lineTo(x + s * .6, y - s * 1.6); c.lineTo(x + s * 1.2, y); c.lineTo(x + s * 2, y - s * 1.2); c.lineTo(x + s * 2.4, y); c.fill(); }
    const all = [...pigs.map((p) => ({ y: p.y + big(p), p })), ...coins.map((k) => ({ y: k.y, k }))].sort((a, b) => a.y - b.y);
    const tags = [];
    for (const { p, k } of all) {
      if (k) { c.fillStyle = 'rgba(20,40,0,.2)'; c.beginPath(); c.ellipse(k.x, k.y + 9, 10, 4, 0, 0, 7); c.fill(); coin(c, k.x, k.y - k.z, 11, k.down ? .0 : k.spin); continue; }
      const r = big(p); if (r < 2) continue;
      pig(c, p.x, p.y - Math.abs(Math.sin(p.step)) * r * .07, r * (hover === p ? 1.08 : 1), { fat: p.fat, mouth: p.mouth, blink: p.blink, look: p.look, step: p.step, squash: p.squash, crown: p.king, shades: p.data.kind === 'dev' && p.fat > .5, mood: p.data.kind === 'holders' || p.data.kind === 'social' ? 'happy' : 'greedy' });
      if (!p.data.symbol) continue;
      tags.push([p, r]);
    }
    for (const [p, r] of tags) {
      const a = `$${p.data.symbol.slice(0, 12)}`, fs = Math.max(13, Math.min(20, r * .36)), y = p.y + r * 1.18 + 8;
      c.font = `${fs}px "${font}"`; c.textAlign = 'center'; c.textBaseline = 'middle';
      const b = p.data.label, wa = c.measureText(a).width, wb = c.measureText(b).width, w = wa + wb + 26, px = Math.max(w / 2 + 4, Math.min(W - w / 2 - 4, p.x));
      c.fillStyle = '#2b0a1c'; c.beginPath(); c.roundRect(px - w / 2, y - fs * .8, w, fs * 1.6, fs * .8); c.fill();
      c.textAlign = 'left'; c.fillStyle = '#fff'; c.fillText(a, px - w / 2 + 10, y + 1); c.fillStyle = '#ffc81e'; c.fillText(b, px - w / 2 + 16 + wa, y + 1);
    }
    c.textAlign = 'center';
    for (const k of pops) { c.globalAlpha = 1 - k.t / .8; c.font = `20px "${font}"`; c.fillStyle = '#2b0a1c'; c.fillText(k.s, k.x, k.y - k.t * 40); c.globalAlpha = 1; }
  }
  function frame(t) { raf = requestAnimationFrame(frame); const dt = Math.min(.05, (t - last) / 1000 || 0); last = t; move(dt); draw(); }
  const wake = () => { cancelAnimationFrame(raf); if (still.matches) { for (const p of pigs) { p.grow = 1; p.born = 0; } draw(); } else if (seen && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); } };

  const spot = (e) => { const b = canvas.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  canvas.addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; hover = at(...spot(e)) || null; canvas.style.cursor = hover?.data.mint ? 'pointer' : 'default'; });
  canvas.addEventListener('pointerleave', () => { hover = null; });
  canvas.addEventListener('click', (e) => { const [x, y] = spot(e), p = at(x, y); if (p) { p.squash = 1; onPick(p.data); } else if (y > hz) toss(x, y, 6); });
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; wake(); }).observe(canvas);
  document.addEventListener('visibilitychange', wake); still.addEventListener('change', wake); new ResizeObserver(size).observe(canvas);
  size();
  return { set, toss: (n) => toss(W / 2, hz + (H - hz) * .5, n), wake, count: () => pigs.length, where: () => pigs.map((p) => ({ x: p.x, y: p.y, mint: p.data.mint })) };
}
