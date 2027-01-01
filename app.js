import * as F from './fees.js?v=14';
import { client } from './chain.js?v=14';
import { makePen } from './pen.js?v=14';
import { pig, coin as drawCoin, fatness, INK } from './pig.js?v=14';
import { HELIUS_KEY } from './config.js?v=14';

const q = new URLSearchParams(location.search), asked = q.get('coin');
const $ = (id) => document.getElementById(id), still = matchMedia('(prefers-reduced-motion: reduce)');
const HOME = 'https://dirtboydev.github.io/fee-pig/';
const net = client([`https://mainnet.helius-rpc.com/?api-key=${HELIUS_KEY}`, 'https://solana-rpc.publicnode.com', 'https://rpc.nodeflare.app/solana/public']);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const store = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* private window */ } } };
const tweet = (text, url = HOME) => window.open(`https://x.com/intent/post?${new URLSearchParams({ text, url })}`, '_blank', 'noopener');

/* ---------- sound, off until asked ---------- */
let audio = null, loud = false;
function blip(kind) {
  if (!loud || !audio) return;
  const t = audio.currentTime, g = audio.createGain(), o = audio.createOscillator(); o.connect(g).connect(audio.destination);
  if (kind === 'oink') { o.type = 'sawtooth'; o.frequency.setValueAtTime(150, t); o.frequency.linearRampToValueAtTime(240, t + .07); o.frequency.linearRampToValueAtTime(110, t + .2); g.gain.setValueAtTime(.09, t); g.gain.exponentialRampToValueAtTime(.001, t + .22); o.start(t); o.stop(t + .23); }
  else { o.type = 'square'; o.frequency.setValueAtTime(880, t); o.frequency.setValueAtTime(1320, t + .05); g.gain.setValueAtTime(.03, t); g.gain.exponentialRampToValueAtTime(.001, t + .16); o.start(t); o.stop(t + .17); }
}
$('sound').onclick = () => { loud = !loud; audio ||= new AudioContext(); audio.resume(); $('sound').setAttribute('aria-pressed', loud); blip('oink'); };

/* ---------- words ---------- */
const who = (c) => ({ dev: 'One wallet', split: `Split ${c.list.length} ways`, social: { 1: 'An X account', 2: 'A GitHub account' }[c.list[0]?.platform] || 'A linked account', holders: 'The holders', traders: 'The traders', nobody: 'Nobody' })[c.kind];
const whom = (c) => (c.kind === 'split' ? `${c.list.length} accounts` : who(c).replace(/^\w/, (x) => x.toLowerCase()).replace('an x ', 'an X '));
const nameOf = (x) => x.login || (x.type === 'donation' ? 'Charity pot' : x.type === 'social' ? ({ 1: 'An X account', 2: 'A GitHub account' }[x.platform] || 'A linked account') : F.short(x.address));
const linkOf = (x) => (x.login ? `https://github.com/${x.login}` : x.type === 'social' && x.platform === 1 && /^\d+$/.test(x.id) ? `https://x.com/i/user/${x.id}` : `https://solscan.io/account/${x.address}`);
function verdict(c) {
  const [big, small] = answer(c), to = { dev: 'this wallet', split: `these ${c.list.length}`, social: c.list[0] && nameOf(c.list[0]), holders: 'the people holding it', traders: 'the people trading it' }[c.kind];
  return [big, c.bps && to ? `Trade $100 of this coin and ${c.bps >= 100 ? F.cents(c.bps / 100) : `${c.bps}¢`} goes to ${to}.${c.kind === 'social' && !(c.list[0].claimed > 0) ? ' They’ve never claimed any.' : ''}` : small];
}
function answer(c) {
  const a = c.list[0];
  if (c.kind === 'holders') return ['The holders eat.', 'This coin’s creator fees go to the people holding it. pump.fun pays them out.'];
  if (c.kind === 'traders') return ['The traders eat.', 'The creator fee goes back to people trading it, as cashback.'];
  if (c.kind === 'nobody') return ['Nobody’s eating.', 'No wallet is set to get this coin’s creator fees.'];
  if (c.kind === 'split') return [`${c.list.length} at the trough.`, 'The creator fees get split like this.'];
  if (a.type === 'donation') return ['It goes to charity.', 'All of it is set to a pump.fun donation pot.'];
  if (c.kind === 'social') return [`${nameOf(a)} eats it all.`, a.claimed > 0 ? 'All the fees go to this account, and they’ve claimed fees before.' : 'All the fees go to this account. They’ve never claimed any.'];
  return ['One wallet eats it all.', 'Every creator fee from this coin is set to go to this wallet.'];
}
const changeable = (c) => (!['dev', 'split', 'social'].includes(c.kind) ? '' : c.locked ? 'Locked in. The owner gave up the power to change it.' : 'Not locked. Who gets the fees can still be changed.');
const money = (sol, c) => (c.solPrice ? F.usd(sol * c.solPrice) : `${sol.toFixed(sol < 10 ? 2 : 1)} SOL`);

/* ---------- the pen ---------- */
let open = null, gulps = [];
const pen = makePen($('pen'), { money: F.cents, onLane: (i) => $('picks').hidden || $('picks').children[i]?.click(), onPick: (d) => { blip('oink'); if (d.mint) lookup(d.mint); }, onEat: () => blip('coin'), top: () => $('top').getBoundingClientRect().bottom - $('pen').getBoundingClientRect().top });
pen.set(Array.from({ length: 6 }, () => ({})));
document.fonts.load('20px "Bagel Fat One"').then(pen.wake);

for (const cv of document.querySelectorAll('#key canvas')) { const x = cv.getContext('2d'); cv.width = cv.height = 84; pig(x, 42, 46, 31, { kind: cv.dataset.kind, fat: .2, legs: false, shadow: false, shades: cv.dataset.kind === 'dev', mood: cv.dataset.kind === 'split' ? 'greedy' : 'happy' }); }

let herd = [];
const BAD = /nig|fag|hitler|nazi|rape|kike|epstein|porn|cum\b|pedo|retard/i;
let ready;
async function loadHerd(again = true) {
  const seeds = ['9BB6NFEcjBCtnNLFko2FqVQBq8HHM13kCyYcdQbgpump', 'Ai66LHZG9MCzg1WKdawwqduVAXpNDUuV8M3uyq5ppump', '8LfGm2V7n27JRxdNuJsWoWJxHCwtDGZUxU3SU1wpump', '2qEHjDLDLbuBgRYvsxhc5D6uDWAivNFZGan56P1tpump', 'CzLSujWBLFsSjncfkh59rUFqvafWcY5tzedWJSuypump'];
  try {
    herd = (await net.coins(await net.busy(seeds))).filter((c) => !BAD.test(`${c.name} ${c.symbol}`));
    if (!herd.length) throw new Error('empty');
  } catch { if (again) { await new Promise((r) => setTimeout(r, 4000)); return loadHerd(false); } $('hint').textContent = 'Paste a coin to get a pig'; $('boardNote').textContent = 'He couldn’t load the trending coins. You can still paste one up top.'; return; }
  for (const c of herd) c.label = F.usd(c.today);
  pen.set(herd); if (open) { pen.add(open); raceable(); } board(); watch(); for (const b of document.querySelectorAll('[data-race]')) b.hidden = field().length < 3;
}
function picture(url) { if (!url) return el('span', 'noimg'); const i = el('img'); i.alt = ''; i.loading = 'lazy'; i.onerror = () => i.replaceWith(el('span', 'noimg')); i.src = url; return i; }
const kindOf = (c) => { const w = el('span', 'w', who(c)); w.dataset.kind = c.kind; return w; };
function board() {
  $('board').replaceChildren(...herd.slice(0, 10).map((c, i) => {
    const li = el('li'), b = el('button'); b.type = 'button';
    b.append(el('span', 'k', i + 1), picture(c.image), el('span', 'c', `${c.name} $${c.symbol}`), kindOf(c), el('b', 'n', F.usd(c.today)));
    b.onclick = () => lookup(c.mint); li.append(b); return li;
  }));
  $('postBoard').hidden = false;
}
$('postBoard').onclick = () => tweet(`fattest pigs on pump today, by creator fees\n\n${herd.slice(0, 5).map((c, i) => `${i + 1}. $${c.symbol} up to ${F.usd(c.today)}`).join('\n')}\n\nsee who's eating`);

/* ---------- watching real fees land ---------- */
// Every few seconds, look in each pot. If it grew, that much just got paid in, so drop it on the pig.
let heard = false;
let was = null, beat = 0, gap = 6000, total = 0;
const landed = new Map();
const live = (c) => { $('live').textContent = !c.solPrice || c.kind === 'nobody' ? '' : c.landed ? `${F.cents(c.landed)} landed since you opened this` : 'Watching the pot. New fees show up here.'; };
function watch() { clearTimeout(beat); if (racers.length) return; beat = setTimeout(look, was ? 300 : 0); }
async function look() {
  clearTimeout(beat); if (racers.length) return;
  const list = [...new Map([...(open ? [open] : []), ...pen.list()].map((c) => [c.mint, c])).values()];
  if (!document.hidden && list.length) {
    try {
      const now = await net.pots(list);
      if (racers.length) return;
      if (now) {
        let news = null;
        for (const m of was ? F.changes(was, now) : []) {
          const c = list.find((x) => x.mint === m.mint), v = Math.abs(m.sol) * (c?.solPrice || 0);
          if (!c || v < .005) continue;
          if (m.sol < 0) { pen.paid(c.mint, `${F.cents(v)} paid out`); continue; }
          total += v; landed.set(c.mint, 1); if (v >= (news?.v || 0)) news = { c, v }; pen.fee(c.mint, v, `+${F.cents(v)}`);
          if (open?.mint === c.mint) { open.landed += v; live(open); gulps.push(...Array.from({ length: Math.min(6, 1 + Math.round(Math.log2(1 + v))) }, (_, i) => performance.now() + i * 140)); blip('coin'); }
        }
        if (news) { $('feed').hidden = false; $('feed').dataset.kind = news.c.kind; $('feed').textContent = `${news.c.symbol} just fed ${whom(news.c)} ${F.cents(news.v)}`; }
        was = new Map([...(was || []), ...now]);
        for (const k of was.keys()) if (!now.has(k)) was.delete(k);
        $('hint').textContent = total ? `${F.cents(total)} eaten live` : 'Gold coins are real fees';
      }
      gap = 6000;
    } catch { gap = Math.min(gap * 2, 60000); }
  }
  clearTimeout(beat); beat = setTimeout(look, gap);
}
document.addEventListener('visibilitychange', () => { if (document.hidden) was = null; else if (herd.length || open) watch(); });

/* ---------- one coin ---------- */
let turn = 0, raf = 0;
const say = (t) => { $('status').textContent = t; };
async function lookup(text) {
  const mint = F.findAddress(text), mine = ++turn;
  if (!mint) return say('That’s not a coin address. Copy the long one from pump.fun.');
  say('Sniffing around…'); $('go').disabled = true;
  try {
    const c = await net.coin(mint);
    if (mine !== turn) return;
    if (!c) return say('That’s not a pump.fun coin, so there are no pump fees to follow.');
    say(''); serve(c);
  } catch { if (mine === turn) say('Solana didn’t answer. Try again in a second.'); } finally { if (mine === turn) $('go').disabled = false; }
}
function serve(c) {
  open = c;
  const [big, small] = verdict(c);
  $('name').textContent = c.name || F.short(c.mint); $('sym').textContent = c.name ? `$${c.symbol}` : '';
  $('pic').hidden = !c.image; if (c.image) { $('pic').onerror = () => { $('pic').hidden = true; }; $('pic').src = c.image; }
  $('verdict').textContent = big; $('line').textContent = small;
  $('list').replaceChildren(...c.list.slice().sort((a, b) => b.bps - a.bps).map((x) => {
    const li = el('li'), bar = el('i'), a = el('a'), l = el('span', '', nameOf(x));
    bar.style.width = `${x.bps / 100}%`; a.href = linkOf(x); a.target = '_blank'; a.rel = 'noopener';
    const note = x.type === 'social' ? `${x.login ? 'GitHub. ' : ''}${x.claimed > 0 ? `Claimed ${money(x.claimed, c)} so far, all coins` : 'Never claimed'}` : x.type === 'donation' ? `${money(x.claimed, c)} given so far` : x.address === c.boss && c.shared ? 'Also controls the split' : x.type === 'program' ? 'Owned by a program, not a person’s wallet' : '';
    if (note) l.append(el('small', '', note));
    a.append(l, el('span', '', F.percent(x.bps))); li.append(bar, a); return li;
  }));
  $('todayNote').textContent = c.today === null ? 'No volume found for the last 24 hours' : `is the most it ate in 24 hours`;
  $('waitBox').hidden = c.waiting === undefined;
  if (c.waiting !== undefined) { $('wait').textContent = money(c.waiting, c); $('waitNote').textContent = c.kind === 'dev' && !c.shared ? 'waiting to be claimed, from every coin this wallet made' : c.kind === 'holders' || c.kind === 'traders' ? 'in the fee pot right now' : 'waiting to be paid out'; }
  raceable(); $('promise').hidden = !c.x; if (c.x) $('promise').href = c.x;
  $('change').textContent = changeable(c); $('proof').href = `https://solscan.io/account/${c.shared ? c.splitKey : c.list[0]?.address || c.curveKey}`;
  if (!$('plate').open) $('plate').showModal();
  $('plate').scrollTop = 0; $('verdict').focus({ preventScroll: true });
  history.replaceState(null, '', `?coin=${c.mint}`); c.label = F.usd(c.today || 0); c.landed = 0; ask(c.mint === asked && F.SAID[q.get('said')] && !heard ? q.get('said') : ''); heard = true; live(c); pen.add(c); feast(c); watch();
}
function feast(c) {
  cancelAnimationFrame(raf);
  const cv = $('feast'), x = cv.getContext('2d'), d = Math.min(devicePixelRatio || 1, 2), W = cv.clientWidth, H = cv.clientHeight;
  cv.width = W * d; cv.height = H * d; x.setTransform(d, 0, 0, d, 0, 0);
  const goal = c.today ? fatness(c.today) : 0, fed = c.kind !== 'nobody' && c.today > 0, n = fed ? 8 + Math.round(goal * 26) : 0, t0 = performance.now(), T = 1700;
  const bits = Array.from({ length: n }, (_, i) => ({ at: i / n * T * .8, side: i % 2 ? 1 : -1, h: Math.random(), hit: false }));
  const mood = ['holders', 'traders', 'social'].includes(c.kind) ? 'happy' : c.kind === 'nobody' || !fed ? 'sad' : 'greedy';
  let gulp = 0; gulps = [];
  (function frame(now) {
    const t = still.matches ? 9999 : Math.max(0, now - t0), k = Math.min(1, t / T), e = 1 - (1 - k) ** 3;
    x.clearRect(0, 0, W, H); x.fillStyle = '#6cc41c'; x.beginPath(); x.ellipse(W / 2, H * 1.02, W * .8, H * .3, 0, 0, 7); x.fill();
    gulp *= .9; const r = H * (.25 + .1 * goal * e), cy = H * .55;
    pig(x, W / 2, cy, r, { kind: c.kind, fat: goal * e, mouth: (k < 1 && fed) || bits.some((b) => !b.hit) ? .55 + .45 * Math.sin(t / 55) : 0, blink: k >= 1 && t % 3200 < 130 ? 1 : 0, step: k < 1 ? 0 : t / 600, squash: gulp, shades: k >= 1 && c.kind === 'dev', crown: herd[0]?.mint === c.mint && k >= 1, mood, look: [Math.sin(t / 900) * .5, .2] });
    while (gulps.length && gulps[0] <= now) { gulps.shift(); bits.push({ at: t, side: Math.random() < .5 ? 1 : -1, h: Math.random(), hit: false }); }
    for (const b of bits) { const p = (t - b.at) / 380; if (p < 0) continue; if (p >= 1) { if (!b.hit) { b.hit = true; gulp = 1; if (k < 1) blip('coin'); } continue; } const sx = W / 2 + b.side * W * .6; drawCoin(x, sx + (W / 2 - sx) * p, H * (.1 + b.h * .3) + (cy + r * .55 - H * (.1 + b.h * .3)) * p - Math.sin(p * Math.PI) * 46, 11, t / 90); }
    $('today').textContent = c.today === null ? '—' : F.usd(c.today * e);
    if ($('plate').open && !still.matches) raf = requestAnimationFrame(frame);
  })(t0);
}
$('plate').addEventListener('close', () => { cancelAnimationFrame(raf); open = null; history.replaceState(null, '', location.pathname); });
$('plate').addEventListener('click', (e) => { if (e.target === $('plate')) $('plate').close(); });
$('close').onclick = () => $('plate').close();
$('form').addEventListener('submit', (e) => { e.preventDefault(); lookup($('coin').value); });
$('coin').addEventListener('paste', () => setTimeout(() => { if (F.findAddress($('coin').value)) lookup($('coin').value); }));

/* ---------- the promise ---------- */
let said = '';
const STAMP = { yes: 'Checks out', part: 'Only partly', trust: 'Trust me bro', no: 'Not set up like that' };
function explain(c, k) {
  const p = F.promise(c, k), to = F.SAID[k], now = c.kind === 'split' ? `${c.list.length} accounts` : whom(c);
  const text = { yes: `The fees are set to go to ${k === 'github' && c.list[0]?.login ? `${c.list[0].login} on GitHub` : to}.${c.shared && !c.locked ? ' It’s not locked, so look again later.' : ''}`, part: `${F.percent(p.share)} goes to ${to}. The rest goes somewhere else.`, trust: k === 'buyback' ? `The fees land in ${now}. They’d have to do the buybacks themselves, so watch ${c.list.length > 1 ? 'those wallets' : 'that wallet'}.` : `The fees land in ${now}, not ${to}. They’d have to pass it on themselves.`, no: k === 'buyback' ? `The fees go to ${now}, so there’s nothing left for buybacks.` : `The fees go to ${now}, not ${to}.` }[p.answer];
  return { ...p, text: text.replace('to nobody, so', 'nowhere, so') };
}
function ask(k) {
  said = k; for (const b of $('chips').children) b.setAttribute('aria-pressed', b.dataset.k === k);
  $('stamp').replaceChildren(); delete $('stamp').dataset.a; if (!k || !open) return;
  const e = explain(open, k); $('stamp').dataset.a = e.answer; $('stamp').append(el('b', '', STAMP[e.answer]), el('span', '', e.text));
  history.replaceState(null, '', `?coin=${open.mint}&said=${k}`); blip(e.answer === 'yes' ? 'coin' : 'oink');
}
$('chips').append(...Object.entries({ holders: 'The holders', github: 'A GitHub', charity: 'Charity', buyback: 'Buybacks' }).map(([k, t]) => { const b = el('button', '', t); b.type = 'button'; b.dataset.k = k; b.setAttribute('aria-pressed', 'false'); b.onclick = () => ask(said === k ? '' : k); return b; }));

/* ---------- sharing ---------- */
const plain = (c) => ({ holders: 'the holders', traders: 'the traders', nobody: 'nobody', split: `${c.list.length} accounts, split`, dev: 'one wallet', social: c.list[0] && nameOf(c.list[0]) })[c.kind];
$('post').onclick = () => {
  const c = open;
  if (said) { const e = explain(c, said); return tweet(`they said $${c.symbol} fees go to ${F.SAID[said]}\n\n${{ yes: 'checks out', part: `only ${F.percent(e.share)} does`, trust: 'trust me bro. it lands in ' + whom(c), no: `it’s set to go to ${whom(c)}` }[e.answer]}`, `${HOME}?coin=${c.mint}&said=${said}`); }
  tweet(`who's eating the fees on $${c.symbol}?\n\n${plain(c)}.${c.today ? ` up to ${F.usd(c.today)} in the last 24 hours` : ''}${['dev', 'split', 'social'].includes(c.kind) ? `\n${c.locked ? 'locked in' : 'not locked, it can still change'}` : ''}`, `${HOME}?coin=${c.mint}`);
};
export function poster(c) {
  const cv = document.createElement('canvas'), x = cv.getContext('2d'); cv.width = 1200; cv.height = 675;
  x.fillStyle = '#ff4f9e'; x.fillRect(0, 0, 1200, 675); x.fillStyle = '#7fd62b'; x.beginPath(); x.moveTo(0, 560); x.quadraticCurveTo(500, 500, 1200, 545); x.lineTo(1200, 675); x.lineTo(0, 675); x.fill();
  const goal = c.today ? fatness(c.today) : 0;
  pig(x, 930, 375, 165 + 40 * goal, { kind: c.kind, fat: goal, mood: ['dev', 'split'].includes(c.kind) ? 'greedy' : 'happy', shades: c.kind === 'dev', look: [-.8, .1], mouth: .8 });
  const line = (t, px, y, w, color = INK) => { x.fillStyle = color; do x.font = `${px}px "Bagel Fat One"`; while (x.measureText(t).width > w && (px -= 3) > 18); x.fillText(t, 56, y); };
  line(`$${c.symbol}`, 62, 112, 620); line(verdict(c)[0], 100, 222, 640, '#fff');
  if (c.today) { line(F.usd(c.today), 150, 400, 620); x.font = '700 28px Figtree'; x.fillText('most it ate in creator fees in 24 hours', 60, 446); }
  x.font = '700 28px Figtree'; x.fillStyle = INK; x.fillText(changeable(c).split('.')[0], 60, c.today ? 490 : 300); x.fillText('dirtboydev.github.io/fee-pig', 60, 638);
  if (said) {
    const e = explain(c, said), t = STAMP[e.answer]; x.save(); x.translate(820, 566); x.rotate(-.07); let px = 70; do x.font = `${px}px "Bagel Fat One"`; while (x.measureText(t).width > 560 && (px -= 2));
    const w = x.measureText(t).width + 56; x.fillStyle = '#fff'; x.beginPath(); x.roundRect(-w / 2, -52, w, 104, 20); x.fill(); x.lineWidth = 9; x.strokeStyle = { yes: '#157a2c', part: '#8a4b00', trust: '#b3125f', no: '#c21515' }[e.answer]; x.stroke(); x.fillStyle = x.strokeStyle; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, 0, 4); x.restore();
    x.fillStyle = INK; x.font = '700 28px Figtree'; x.fillText(`They said: ${F.SAID[said]}`, 60, 590);
  }
  return cv;
}
function photo(order, pick) {
  const cv = document.createElement('canvas'), x = cv.getContext('2d'), top = order[0], lanes = order.slice().sort((a, b) => a.i - b.i), h = 404 / lanes.length; cv.width = 1200; cv.height = 675;
  const text = (t, font, px, y, color = INK, w = 1e4) => { x.font = font; x.fillStyle = color; x.fillText(t, px, y, w); };
  x.fillStyle = '#ff4f9e'; x.fillRect(0, 0, 1200, 675); x.fillStyle = '#7fd62b'; x.fillRect(0, 176, 1200, 499);
  text(`$${top.c.symbol} wins`, '92px "Bagel Fat One"', 44, 112, '#fff', 760); text(`Most real fees in ${SECONDS} seconds`, '700 29px Figtree', 48, 156); x.textAlign = 'right'; text(F.cents(top.v), '92px "Bagel Fat One"', 1156, 112); x.textAlign = 'left';
  lanes.forEach((o, n) => {
    const y = 190 + n * h, m = y + h / 2; x.fillStyle = o.i === pick ? '#ffe07a' : n % 2 ? '#e0a763' : '#d89a54'; x.beginPath(); x.roundRect(14, y, 1172, h - 7, 18); x.fill();
    for (let k = 0; k < 2; k++) for (let j = 0; j * 15 < h - 7; j++) { x.fillStyle = (j + k) % 2 ? '#fff' : INK; x.fillRect(1112 + k * 15, y + j * 15, 15, Math.min(15, h - 7 - j * 15)); }
    text(o.c.symbol, '34px "Bagel Fat One"', 36, m - 2, INK, 210); text(o.v ? F.cents(o.v) : 'nothing', '28px "Bagel Fat One"', 36, m + 32, '#7a2a00');
    pig(x, 320 + 730 * (top.v ? o.v / top.v : 0), m - 6, h * .31, { kind: o.c.kind, fat: .3, shades: o.c.kind === 'dev', crown: o === top, mood: o === top ? 'happy' : 'sad' });
  });
  text(`dirtboydev.github.io/fee-pig${pick >= 0 ? '     Gold lane was my pick.' : ''}`, '700 28px Figtree', 44, 646); return cv;
}
$('save').onclick = () => share(poster(open), `fee-pig-${open.symbol.replace(/\W/g, '') || 'coin'}`);
async function share(cv, name) {
  const blob = await new Promise((r) => cv.toBlob(r, 'image/png')), file = new File([blob], `${name}.png`, { type: 'image/png' });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); } catch { /* closed it */ } return; }
  const a = el('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

/* ---------- the race ---------- */
// Four real coins, sixty seconds. Whoever's pot takes in the most real fees wins.
const SECONDS = 60, later = (ms) => new Promise((r) => setTimeout(r, ms));
let run = 0, points = 0, best = Number(store.get('fee-pig-best')) || 0, racers = [];
const banner = (big, small) => { $('raceBig').textContent = big; $('raceSmall').textContent = small; };
const score = () => { $('points').textContent = points; $('best').textContent = best; };
const payee = (c) => (c.pool?.creator && c.curve.done ? c.pool.creator : c.curve.creator);
const canRace = (c) => !!c.solPrice && c.curve.quote === F.WSOL && payee(c) !== F.NOBODY;
function field(guest) {
  const seen = new Set(guest ? [payee(guest)] : []), ok = herd.filter((c) => canRace(c) && c.mint !== guest?.mint && !seen.has(payee(c)) && seen.add(payee(c)));
  const size = (c) => Math.log(Math.max(c.today || 0, 20));
  // Your coin races coins its own size. Otherwise it's whoever's busiest right now.
  const warm = ok.sort((a, b) => (guest ? Math.abs(size(a) - size(guest)) - Math.abs(size(b) - size(guest)) : (landed.has(b.mint) - landed.has(a.mint)) || b.today - a.today)).slice(0, guest ? 3 : 7);
  for (let i = warm.length - 1; i > 0; i--) { const k = Math.random() * (i + 1) | 0; [warm[i], warm[k]] = [warm[k], warm[i]]; }
  const four = guest ? [guest, ...warm] : warm.slice(0, 4), sum = four.reduce((a, c) => a + Math.max(c.today || 0, 1), 0);
  return four.map((c) => ({ ...c, worth: Math.max(1, Math.min(12, Math.round(.5 / (Math.max(c.today || 0, 1) / sum)))) }));
}
const raceable = () => { if (open) $('raceIt').hidden = !canRace(open) || field(open).length < 3; };
let guest = null;
function lineup() {
  const list = field(guest); if (list.length < 3) return;
  const id = ++run; racers = list; clearTimeout(beat); was = null;
  document.body.classList.add('racing'); $('ask').hidden = true; $('race').hidden = false; $('hud').hidden = true; $('ended').hidden = true; $('picks').hidden = false; $('clock').hidden = true; score();
  banner(guest ? `${guest.symbol} is racing.` : 'Pick a pig.', `${guest ? 'Pick a pig. ' : ''}Whoever eats the most real fees in ${SECONDS} seconds wins. Long shots are worth more.`);
  $('picks').replaceChildren(...racers.map((c, i) => { const b = el('button'); b.type = 'button'; b.append(picture(c.image), el('b', '', c.symbol), el('span', '', c.worth === 1 ? '1 point' : `${c.worth} points`)); b.dataset.kind = c.kind; b.onclick = () => go(id, i); return b; }));
  pen.race(racers); scrollTo({ top: 0, behavior: still.matches ? 'auto' : 'smooth' }); $('raceBig').focus({ preventScroll: true });
}
function leave() { run++; racers = []; guest = null; if (location.search) history.replaceState(null, '', location.pathname); document.body.classList.remove('racing'); $('ask').hidden = false; $('race').hidden = true; $('hud').hidden = false; pen.graze(); was = null; watch(); }
async function go(id, pick) {
  if (id !== run || !$('ended').hidden || !$('clock').hidden) return;
  const mine = racers[pick], got = new Map(racers.map((c) => [c.mint, 0])), gone = () => id !== run;
  $('picks').hidden = true; $('clock').hidden = false; pen.mark({ pick }); $('raceBig').focus({ preventScroll: true });
  const first = net.pots(racers).catch(() => null);
  $('clock').classList.remove('hot');
  for (let n = 3; n > 0; n--) { $('clock').textContent = n; banner(`You picked ${mine.symbol}.`, 'Get ready.'); blip('coin'); await later(700); if (gone()) return; }
  let old = await first || await net.pots(racers).catch(() => null), missed = 0, lead = null, late = false;
  if (gone()) return;
  if (!old) return calledOff('Solana isn’t answering right now. Try again in a bit.');
  blip('oink'); const t0 = performance.now(), left = () => Math.max(0, SECONDS - (performance.now() - t0) / 1000);
  banner(`Go ${mine.symbol}!`, 'Gold is real fees landing right now.');
  (function tick() { if (gone() || !$('ended').hidden) return; const s = Math.ceil(left()); if ($('clock').textContent !== String(s)) { $('clock').textContent = s; $('clock').classList.toggle('hot', s <= 5); if (s <= 5 && s) blip('coin'); } pen.mark({ time: 1 - left() / SECONDS }); if (left() > 0) setTimeout(tick, 200); })();
  for (let end = false; !end;) {
    await later(Math.min(3000, left() * 1000 + 50)); if (gone()) return;
    end = left() <= 0;
    const now = await net.pots(racers).catch(() => null); if (gone()) return;
    if (!now) { if (++missed > 5) return calledOff('Solana stopped answering, so this one doesn’t count.'); continue; }
    missed = 0;
    for (const m of F.changes(old, now)) {
      const c = racers.find((x) => x.mint === m.mint), v = m.sol * c.solPrice; if (v < .005) continue;
      got.set(c.mint, got.get(c.mint) + v); total += v; landed.set(c.mint, 1); pen.feed(c.mint, v); pen.fee(c.mint, v, `+${F.cents(v)}`);
    }
    old = now;
    const ahead = racers.reduce((a, c) => (got.get(c.mint) > got.get(a.mint) ? c : a)), s = left();
    if (got.get(ahead.mint) && ahead !== lead) { $('raceSmall').textContent = lead ? `${ahead.symbol} takes the lead!` : `${ahead.symbol} eats first.`; if (lead) blip('oink'); lead = ahead; }
    else if (s < 12 && s > 0 && !late && lead) { late = true; $('raceSmall').textContent = lead === mine ? 'Almost there. You’re in front.' : `Almost over. ${lead.symbol} is in front.`; }
  }
  await later(still.matches ? 0 : 1500); if (gone()) return;
  const order = racers.map((c, i) => ({ c, i, v: got.get(c.mint) })).sort((a, b) => b.v - a.v), top = order[0];
  if (!top.v) return calledOff('No fees landed on any of them. Nobody moved, nobody loses.');
  const won = top.i === pick; points = won ? points + mine.worth : 0; if (points > best) { best = points; store.set('fee-pig-best', best); }
  pen.mark({ won: top.i, time: 1 }); score(); blip(won ? 'coin' : 'oink');
  banner(won ? `${mine.symbol} wins!` : `${top.c.symbol} wins.`, `It ate ${F.cents(top.v)} in ${SECONDS} seconds, fed to ${whom(top.c)}. ${won ? `+${mine.worth} for you.` : `${mine.symbol} ate ${got.get(mine.mint) ? F.cents(got.get(mine.mint)) : 'nothing'}. Back to zero.`}`);
  $('clock').hidden = true; $('ended').hidden = false; $('again').focus({ preventScroll: true });
  $('postRace').hidden = $('saveRace').hidden = false; $('saveRace').onclick = () => share(photo(order, pick), 'fee-pig-race');
  const url = guest ? `${HOME}?race=${guest.mint}` : HOME;
  $('postRace').onclick = () => tweet(`raced ${racers.length} pump coins for a minute. whoever ate the most real fees wins\n\n$${top.c.symbol} took it with ${F.cents(top.v)}${won ? ` and i called it. ${points} point${points === 1 ? '' : 's'}` : '. i picked wrong'}`, url);
}
function calledOff(why) { banner('Race called off.', why); $('clock').hidden = true; $('ended').hidden = false; $('postRace').hidden = $('saveRace').hidden = true; $('again').focus({ preventScroll: true }); }
for (const b of document.querySelectorAll('[data-race]')) b.onclick = () => { guest = null; lineup(); };
$('raceIt').onclick = () => { const c = open; $('plate').close(); guest = c; lineup(); };
$('again').onclick = lineup; $('quit').onclick = leave;
addEventListener('keydown', (e) => {
  if (!racers.length || $('plate').open || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === 'Escape') leave(); else if (/^[1-4]$/.test(e.key) && !$('picks').hidden) $('picks').children[e.key - 1]?.click();
});
document.addEventListener('visibilitychange', () => { if (document.hidden && !$('clock').hidden && racers.length) { run++; calledOff('You left the page, so this one doesn’t count.'); } });

ready = loadHerd();
Promise.all([document.fonts.load('40px "Bagel Fat One"'), document.fonts.load('700 28px Figtree')]);
const dare = F.findAddress(q.get('race') || '');
if (asked) { $('coin').value = asked.slice(0, 120); lookup(asked); }
else if (dare) {
  say('Getting the pigs to the gate…');
  (async () => {
    const [c] = await Promise.all([net.coin(dare), ready]); if (racers.length || open) return;
    if (!c || !canRace(c) || field(c).length < 3) { say('That coin can’t race right now, but you can still look it up.'); $('coin').value = dare; return; }
    say(''); c.label = F.usd(c.today || 0); pen.add(c); guest = c; lineup();
  })().catch(() => say('Solana didn’t answer. Refresh to try the race again.'));
}
