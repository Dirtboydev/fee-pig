import * as F from './fees.js?v=3';
import { client } from './chain.js?v=3';
import { makePen } from './pen.js?v=3';
import { pig, coin as drawCoin, fatness, INK } from './pig.js?v=3';
import { HELIUS_KEY } from './config.js?v=3';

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
const who = (c) => ({ dev: 'One wallet', split: `Split ${c.list.length} ways`, social: 'A linked account', holders: 'The holders', traders: 'The traders', nobody: 'Nobody' })[c.kind];
const nameOf = (x) => x.login || (x.type === 'donation' ? 'Charity pot' : x.type === 'social' ? ({ 1: 'An X account', 2: 'A GitHub account' }[x.platform] || 'A linked account') : F.short(x.address));
const linkOf = (x) => (x.login ? `https://github.com/${x.login}` : x.type === 'social' && x.platform === 1 && /^\d+$/.test(x.id) ? `https://x.com/i/user/${x.id}` : `https://solscan.io/account/${x.address}`);
function verdict(c) {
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
const pen = makePen($('pen'), { onPick: (d) => { blip('oink'); if (d.mint) lookup(d.mint); }, onEat: () => blip('coin'), top: () => $('top').getBoundingClientRect().bottom - $('pen').getBoundingClientRect().top });
pen.set(Array.from({ length: 6 }, () => ({})));
document.fonts.load('20px "Bagel Fat One"').then(pen.wake);

let herd = [];
const BAD = /nig|fag|hitler|nazi|rape|kike|epstein|porn|cum\b|pedo|retard/i;
async function loadHerd(again = true) {
  const seeds = ['9BB6NFEcjBCtnNLFko2FqVQBq8HHM13kCyYcdQbgpump', 'Ai66LHZG9MCzg1WKdawwqduVAXpNDUuV8M3uyq5ppump', '8LfGm2V7n27JRxdNuJsWoWJxHCwtDGZUxU3SU1wpump', '2qEHjDLDLbuBgRYvsxhc5D6uDWAivNFZGan56P1tpump', 'CzLSujWBLFsSjncfkh59rUFqvafWcY5tzedWJSuypump'];
  try {
    herd = (await net.coins(await net.busy(seeds))).filter((c) => !BAD.test(`${c.name} ${c.symbol}`));
    if (!herd.length) throw new Error('empty');
  } catch { if (again) return setTimeout(loadHerd, 4000, false); $('boardNote').textContent = 'He couldn’t load the trending coins. You can still paste one up top.'; $('playNote').textContent = 'The coins didn’t load, so there’s no game right now. Refresh to try again.'; return; }
  for (const c of herd) c.label = F.usd(c.today);
  pen.set(herd); if (open) pen.add(open); board(); duel(); watch();
}
function picture(url) { if (!url) return el('span', 'noimg'); const i = el('img'); i.alt = ''; i.loading = 'lazy'; i.onerror = () => i.replaceWith(el('span', 'noimg')); i.src = url; return i; }
function board() {
  $('board').replaceChildren(...herd.slice(0, 10).map((c, i) => {
    const li = el('li'), b = el('button'); b.type = 'button';
    b.append(el('span', 'k', i + 1), picture(c.image), el('span', 'c', `${c.name} $${c.symbol}`), el('span', 'w', who(c)), el('b', 'n', F.usd(c.today)));
    b.onclick = () => lookup(c.mint); li.append(b); return li;
  }));
  $('postBoard').hidden = false;
}
$('postBoard').onclick = () => tweet(`fattest pigs on pump today, by creator fees\n\n${herd.slice(0, 5).map((c, i) => `${i + 1}. $${c.symbol} up to ${F.usd(c.today)}`).join('\n')}\n\nsee who's eating`);

/* ---------- watching real fees land ---------- */
// Every few seconds, look in each pot. If it grew, that much just got paid in, so drop it on the pig.
let was = null, beat = 0, gap = 6000, total = 0;
const live = (c) => { $('live').textContent = !c.solPrice || c.kind === 'nobody' ? '' : c.landed ? `${F.cents(c.landed)} landed since you opened this` : 'Watching the pot. New fees show up here.'; };
function watch() { clearTimeout(beat); beat = setTimeout(look, was ? 300 : 0); }
async function look() {
  clearTimeout(beat);
  const list = [...new Map([...(open ? [open] : []), ...pen.list()].map((c) => [c.mint, c])).values()];
  if (!document.hidden && list.length) {
    try {
      const now = await net.pots(list);
      if (now) {
        for (const m of was ? F.changes(was, now) : []) {
          const c = list.find((x) => x.mint === m.mint), v = Math.abs(m.sol) * (c?.solPrice || 0);
          if (!c || v < .005) continue;
          if (m.sol < 0) { pen.paid(c.mint, `${F.cents(v)} paid out`); continue; }
          total += v; pen.fee(c.mint, v, `+${F.cents(v)}`);
          if (open?.mint === c.mint) { open.landed += v; live(open); gulps.push(...Array.from({ length: Math.min(6, 1 + Math.round(Math.log2(1 + v))) }, (_, i) => performance.now() + i * 140)); blip('coin'); }
        }
        was = new Map([...(was || []), ...now]);
        for (const k of was.keys()) if (!now.has(k)) was.delete(k);
        $('hint').textContent = total ? `${F.cents(total)} in real fees since you got here` : 'Gold coins are real fees landing';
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
  $('todayNote').textContent = c.today === null ? 'No volume found for the last 24 hours' : `is the most it ate in 24 hours. Creator fee right now: ${F.percent(c.bps)}`;
  $('waitBox').hidden = c.waiting === undefined;
  if (c.waiting !== undefined) { $('wait').textContent = money(c.waiting, c); $('waitNote').textContent = c.kind === 'dev' && !c.shared ? 'waiting to be claimed, from every coin this wallet made' : c.kind === 'holders' || c.kind === 'traders' ? 'in the fee pot right now' : 'waiting to be paid out'; }
  $('promise').hidden = !c.x; if (c.x) $('promise').href = c.x;
  $('change').textContent = changeable(c); $('proof').href = `https://solscan.io/account/${c.shared ? c.splitKey : c.list[0]?.address || c.curveKey}`;
  if (!$('plate').open) $('plate').showModal();
  $('plate').scrollTop = 0; $('verdict').focus({ preventScroll: true });
  history.replaceState(null, '', `?coin=${c.mint}`); c.label = F.usd(c.today || 0); c.landed = 0; live(c); pen.add(c); feast(c); watch();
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
    const t = still.matches ? 9999 : now - t0, k = Math.min(1, t / T), e = 1 - (1 - k) ** 3;
    x.clearRect(0, 0, W, H); x.fillStyle = '#6cc41c'; x.beginPath(); x.ellipse(W / 2, H * 1.02, W * .8, H * .3, 0, 0, 7); x.fill();
    gulp *= .9; const r = H * (.25 + .1 * goal * e), cy = H * .55;
    pig(x, W / 2, cy, r, { fat: goal * e, mouth: (k < 1 && fed) || bits.some((b) => !b.hit) ? .55 + .45 * Math.sin(t / 55) : 0, blink: k >= 1 && t % 3200 < 130 ? 1 : 0, step: k < 1 ? 0 : t / 600, squash: gulp, shades: k >= 1 && c.kind === 'dev' && goal > .5, crown: herd[0]?.mint === c.mint && k >= 1, mood, look: [Math.sin(t / 900) * .5, .2] });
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

/* ---------- sharing ---------- */
const plain = (c) => ({ holders: 'the holders', traders: 'the traders', nobody: 'nobody', split: `${c.list.length} accounts, split`, dev: 'one wallet', social: c.list[0] && nameOf(c.list[0]) })[c.kind];
$('post').onclick = () => { const c = open; tweet(`who's eating the fees on $${c.symbol}?\n\n${plain(c)}.${c.today ? ` up to ${F.usd(c.today)} in the last 24 hours` : ''}${['dev', 'split', 'social'].includes(c.kind) ? `\n${c.locked ? 'locked in' : 'not locked, it can still change'}` : ''}`, `${HOME}?coin=${c.mint}`); };
export function poster(c) {
  const cv = document.createElement('canvas'), x = cv.getContext('2d'); cv.width = 1200; cv.height = 675;
  x.fillStyle = '#ff4f9e'; x.fillRect(0, 0, 1200, 675); x.fillStyle = '#7fd62b'; x.beginPath(); x.moveTo(0, 560); x.quadraticCurveTo(500, 500, 1200, 545); x.lineTo(1200, 675); x.lineTo(0, 675); x.fill();
  const goal = c.today ? fatness(c.today) : 0;
  pig(x, 930, 375, 165 + 40 * goal, { fat: goal, mood: ['dev', 'split'].includes(c.kind) ? 'greedy' : 'happy', shades: c.kind === 'dev' && goal > .5, look: [-.8, .1], mouth: .8 });
  const line = (t, px, y, w, color = INK) => { x.fillStyle = color; do x.font = `${px}px "Bagel Fat One"`; while (x.measureText(t).width > w && (px -= 3) > 18); x.fillText(t, 56, y); };
  line(`$${c.symbol}`, 62, 112, 620); line(verdict(c)[0], 100, 222, 640, '#fff');
  if (c.today) { line(F.usd(c.today), 150, 400, 620); x.font = '700 28px Figtree'; x.fillText('most it ate in creator fees in 24 hours', 60, 446); }
  x.font = '700 28px Figtree'; x.fillStyle = INK; x.fillText(changeable(c).split('.')[0], 60, c.today ? 490 : 300); x.fillText('dirtboydev.github.io/fee-pig', 60, 638);
  return cv;
}
$('save').onclick = async () => {
  await Promise.all([document.fonts.load('40px "Bagel Fat One"'), document.fonts.load('700 28px Figtree')]);
  const c = open, blob = await new Promise((r) => poster(c).toBlob(r, 'image/png')), file = new File([blob], `fee-pig-${c.symbol.replace(/\W/g, '') || 'coin'}.png`, { type: 'image/png' });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); } catch { /* closed it */ } return; }
  const a = el('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
};

/* ---------- the game ---------- */
let pair = [], streak = 0, lastRun = 0, best = Number(store.get('fee-pig-best')) || 0;
$('best').textContent = best;
function stall(cv, fat, mouth, sad) { const d = Math.min(devicePixelRatio || 1, 2), W = cv.clientWidth, H = cv.clientHeight, x = cv.getContext('2d'); if (cv.width !== Math.round(W * d)) { cv.width = Math.round(W * d); cv.height = Math.round(H * d); } x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, W, H); pig(x, W / 2, H * .54, Math.min(W * .26, H * .24) + H * .09 * fat, { fat, mouth, mood: sad ? 'sad' : 'greedy' }); }
function duel() {
  const pool = herd.filter((c) => c.today >= 20);
  if (pool.length < 4) { $('playNote').textContent = 'Not enough coins moving right now to play.'; return; }
  let a, b, tries = 0;
  do { a = pool[Math.random() * pool.length | 0]; b = pool[Math.random() * pool.length | 0]; } while ((a === b || Math.max(a.today, b.today) / Math.min(a.today, b.today) < 1.15 || (pair.includes(a) && pair.includes(b))) && ++tries < 80);
  if (a === b) b = pool.find((c) => c !== a);
  pair = [a, b]; $('again').hidden = true; $('postStreak').hidden = true; $('playNote').textContent = 'Two real coins. Pick the one with more fees today.';
  $('duel').replaceChildren(...pair.map((c, i) => { const q = el('button'); q.type = 'button'; q.append(el('canvas'), picture(c.image), el('b', '', `$${c.symbol}`), el('span', '', c.name)); q.onclick = () => pick(i); return q; }));
  for (const q of $('duel').children) stall(q.firstChild, .3, 0);
}
function pick(i) {
  const won = pair[i].today >= pair[1 - i].today, cards = [...$('duel').children];
  cards.forEach((q, n) => { q.disabled = true; q.classList.add(pair[n].today >= pair[1 - n].today ? 'win' : 'lose'); q.lastChild.textContent = `up to ${F.usd(pair[n].today)}, ${who(pair[n]).toLowerCase()}`; });
  blip(won ? 'coin' : 'oink'); lastRun = streak; streak = won ? streak + 1 : 0; if (streak > best) { best = streak; store.set('fee-pig-best', best); }
  $('streak').textContent = streak; $('best').textContent = best;
  $('playNote').textContent = won ? 'You know your pigs.' : `Nope. $${pair[1 - i].symbol} ate more.${lastRun > 1 ? ` Your streak ended at ${lastRun}.` : ''}`;
  const run = won ? streak : lastRun; $('postStreak').hidden = run < 2; $('postStreak').onclick = () => tweet(`guessed which coin ate more fees ${run} times in a row\n\nbeat that`, `${HOME}#play`);
  const t0 = performance.now(); (function grow(now) { const k = still.matches ? 1 : Math.min(1, Math.max(0, now - t0) / 700), e = 1 - (1 - k) ** 3; cards.forEach((q, n) => q.isConnected && stall(q.firstChild, .3 + (fatness(pair[n].today) - .3) * e, k < 1 ? .6 + .4 * Math.sin(now / 50) : 0, k === 1 && pair[n].today < pair[1 - n].today)); if (k < 1) requestAnimationFrame(grow); })(t0);
  $('again').hidden = false; $('again').focus({ preventScroll: true });
}
$('again').onclick = duel;
addEventListener('resize', () => { if (pair.length && $('again').hidden) for (const q of $('duel').children) stall(q.firstChild, .3, 0); });

loadHerd();
const asked = new URLSearchParams(location.search).get('coin'); if (asked) { $('coin').value = asked.slice(0, 120); lookup(asked); }
