// Fee Pig core. Pure functions: no network, no page. Tested in test/fees.test.mjs.
// Account layouts come from pump.fun's own docs: https://github.com/pump-fun/pump-public-docs

export const PUMP = '6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P';
export const AMM = 'pAMMBay6oceH9fJKBRHGP5D4bD4sWpmSwMn52FMfXEA';
export const FEES = 'pfeeUxB6jkeY1Hxd7CsFCAjcbHA9rWtchMGdZ6VojVZ';
export const WSOL = 'So11111111111111111111111111111111111111112';
export const USDC = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
export const TOKEN = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA';
const ATA = 'ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL';
export const NOBODY = '11111111111111111111111111111111';

/* ---------- base58 ---------- */
const ALPHA = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
export function decode58(s) {
  let n = 0n;
  for (const c of s) { const i = ALPHA.indexOf(c); if (i < 0) throw new Error('not base58'); n = n * 58n + BigInt(i); }
  const out = [];
  while (n) { out.unshift(Number(n & 255n)); n >>= 8n; }
  for (const c of s) { if (c !== '1') break; out.unshift(0); }
  return Uint8Array.from(out);
}
export function encode58(bytes) {
  let n = 0n, s = '';
  for (const b of bytes) n = (n << 8n) | BigInt(b);
  while (n) { s = ALPHA[Number(n % 58n)] + s; n /= 58n; }
  for (const b of bytes) { if (b) break; s = '1' + s; }
  return s;
}
// Takes an address or a whole link, and returns the address inside it.
export function findAddress(text) {
  for (const m of String(text).match(/[1-9A-HJ-NP-Za-km-z]{32,44}/g) || []) if (decode58(m).length === 32) return m;
  return null;
}

/* ---------- program addresses ---------- */
const P = 2n ** 255n - 19n, mod = (a) => ((a % P) + P) % P;
function pow(b, e) { let r = 1n; b = mod(b); while (e) { if (e & 1n) r = (r * b) % P; b = (b * b) % P; e >>= 1n; } return r; }
const D = mod(-121665n * pow(121666n, P - 2n));
function onCurve(bytes) {
  let y = 0n;
  for (let i = 31; i >= 0; i--) y = (y << 8n) | BigInt(i === 31 ? bytes[i] & 127 : bytes[i]);
  if (y >= P) return false;
  const y2 = (y * y) % P, x2 = mod((y2 - 1n) * pow(D * y2 + 1n, P - 2n));
  return x2 === 0n || pow(x2, (P - 1n) / 2n) === 1n;
}
export async function derive(seeds, program) {
  const text = new TextEncoder(), parts = seeds.map((s) => (typeof s === 'string' ? text.encode(s) : s));
  for (let bump = 255; bump >= 0; bump--) {
    const all = [...parts, Uint8Array.of(bump), decode58(program), text.encode('ProgramDerivedAddress')];
    const buf = new Uint8Array(all.reduce((n, a) => n + a.length, 0));
    let at = 0;
    for (const a of all) { buf.set(a, at); at += a.length; }
    const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', buf));
    if (!onCurve(hash)) return encode58(hash);
  }
  throw new Error('no address found');
}
export const curveOf = (mint) => derive(['bonding-curve', decode58(mint)], PUMP);
export const splitOf = (mint) => derive(['sharing-config', decode58(mint)], FEES);
export const poolOf = async (mint, quote = WSOL) => derive(['pool', Uint8Array.of(0, 0), decode58(await derive(['pool-authority', decode58(mint)], PUMP)), decode58(mint), decode58(quote)], AMM);
export const rateTable = (program) => derive(['fee_config', decode58(program)], FEES);
// Fees wait in two places: one for bonding curve trades, one for PumpSwap trades.
export async function vaultsOf(creator) {
  const swap = await derive(['creator_vault', decode58(creator)], AMM);
  return [await derive(['creator-vault', decode58(creator)], PUMP), await derive([decode58(swap), decode58(TOKEN), decode58(WSOL)], ATA)];
}

/* ---------- account readers ---------- */
const starts = (b, d) => d.every((x, i) => b[i] === x);
function open(account, owner, disc) {
  if (!account || account.owner !== owner) return null;
  const b = Uint8Array.from(atob(account.data[0]), (c) => c.charCodeAt(0));
  return b.length > 8 && starts(b, disc) ? { b, v: new DataView(b.buffer) } : null;
}
const key = (b, at) => encode58(b.subarray(at, at + 32));
const u64 = (o, at) => (o.b.length >= at + 8 ? o.v.getBigUint64(at, true) : 0n);

export function readCurve(account) {
  const o = open(account, PUMP, [23, 183, 248, 55, 96, 216, 172, 96]);
  if (!o || o.b.length < 49) return null;
  const { b } = o, quote = b.length >= 115 ? key(b, 83) : WSOL;
  return {
    tokens: u64(o, 8), sol: u64(o, 16), supply: u64(o, 40), done: b[48] === 1,
    creator: b.length >= 81 ? key(b, 49) : NOBODY,
    cashback: b[82] === 1, quote: quote === NOBODY ? WSOL : quote,
    bps: u64(o, 115), holders: b[124] === 1, waiting: u64(o, 125),
  };
}
export function readPool(account, mint) {
  const o = open(account, AMM, [241, 154, 109, 4, 17, 177, 109, 188]);
  if (!o || key(o.b, 43) !== mint) return null;
  const { b } = o;
  return { quote: key(b, 75), creator: b.length >= 243 ? key(b, 211) : NOBODY, cashback: b[244] === 1, bps: u64(o, 261), holders: b[270] === 1, waiting: u64(o, 279) };
}
export function readSplit(account, mint) {
  const o = open(account, FEES, [216, 74, 9, 0, 56, 140, 93, 75]);
  if (!o || key(o.b, 11) !== mint) return null;
  const n = o.v.getUint32(76, true), list = [];
  if (n > 50 || o.b.length < 80 + n * 34) return null;
  for (let i = 0; i < n; i++) list.push({ address: key(o.b, 80 + i * 34), bps: o.v.getUint16(112 + i * 34, true) });
  return { active: o.b[10] === 1, boss: key(o.b, 43), locked: o.b[75] === 1, list };
}
// A fee account that belongs to a social login, like a GitHub account, instead of a wallet.
export function readSocial(account) {
  const o = open(account, FEES, [139, 96, 53, 17, 42, 169, 206, 150]);
  if (!o) return null;
  const n = o.v.getUint32(10, true), at = 14 + n;
  if (n > 64 || o.b.length < at + 17) return null;
  const id = new TextDecoder().decode(o.b.subarray(14, at)), claimed = u64(o, at + 1);
  return { id, platform: o.b[at], claimed, last: Number(u64(o, at + 9)) };
}
// pump.fun's charity pot for a coin.
export function readDonation(account) {
  const o = open(account, FEES, [246, 197, 96, 9, 193, 30, 93, 115]);
  return o && o.b.length >= 146 ? { given: u64(o, 138) } : null;
}
export function readRates(account) {
  const o = open(account, FEES, [143, 52, 146, 187, 219, 123, 76, 155]);
  if (!o) return null;
  let at = 8 + 1 + 32 + 24;
  const table = () => {
    const n = o.v.getUint32(at, true), out = [];
    at += 4;
    for (let i = 0; i < n; i++, at += 40) out.push({ from: o.v.getBigUint64(at, true) + (o.v.getBigUint64(at + 8, true) << 64n), bps: Number(u64(o, at + 32)) });
    return out;
  };
  const sol = table(); // newer tables add a second list for dollar pairs
  return { sol, usd: at + 4 <= o.b.length ? table() : [] };
}
export function rateFor(tiers, cap) {
  if (!tiers?.length) return null;
  let bps = tiers[0].bps;
  for (const t of tiers) if (cap >= t.from) bps = t.bps;
  return bps;
}
// Only native balances include rent. A missing account is empty, a missing quote is unknown.
export function aboveRent(account, rent) {
  if (!account) return 0n;
  if (typeof rent !== 'bigint' || rent <= 0n) return null;
  const left = BigInt(account.lamports) - rent;
  return left > 0n ? left : 0n;
}
export function vaultMoney(pump, swap, rent) {
  const a = aboveRent(pump, rent);
  if (a === null) return null;
  const d = swap?.owner === TOKEN ? Uint8Array.from(atob(swap.data[0]), (c) => c.charCodeAt(0)) : null;
  return a + (d?.length >= 72 ? new DataView(d.buffer).getBigUint64(64, true) : 0n);
}

/* ---------- who's eating ---------- */
// kind: dev (one wallet), split (a few), social (a login like GitHub), holders, traders, nobody
export function eaters({ curve, pool, split }) {
  const live = curve.done && pool ? pool : curve;
  if (live.holders || curve.holders) return { kind: 'holders', list: [] };
  if (live.cashback || curve.cashback) return { kind: 'traders', list: [] };
  if (split?.list.length) return { kind: split.list.length > 1 ? 'split' : 'dev', shared: true, locked: split.locked, boss: split.boss, list: split.list };
  if (live.creator === NOBODY) return { kind: 'nobody', list: [] };
  return { kind: 'dev', shared: false, locked: false, boss: live.creator, list: [{ address: live.creator, bps: 10000 }] };
}
// Creator fees over the last 24 hours: the volume on pump.fun's own markets times the coin's fee rate.
export function eatenToday({ pairs, curveKey, poolKey, curve, pool, rates }) {
  let usd = 0, bps = null, seen = false;
  for (const p of pairs) {
    const onPool = p.pairAddress === poolKey, onCurve = p.dexId === 'pumpfun' || p.pairAddress === curveKey;
    if (!onPool && !onCurve) continue;
    const quote = onPool && pool ? pool.quote : curve.quote, own = Number(onPool && pool ? pool.bps : curve.bps);
    const table = onPool ? rates.amm : rates.pump, price = Number(p.priceNative) || 0;
    const cap = BigInt(Math.round(price * Number(curve.supply) / 1e6 * (quote === USDC ? 1e6 : 1e9)));
    const r = quote === WSOL ? rateFor(table?.sol, cap) : quote === USDC ? rateFor(table?.usd, cap) : own || null;
    if (r === null) continue;
    seen = true;
    usd += (Number(p.volume?.h24) || 0) * r / 10000;
    if (bps === null || onPool) bps = r;
  }
  return seen ? { usd, bps } : null;
}

/* ---------- did they keep the promise? ---------- */
// yes: it's set up that way on the chain. part: some of it is. no: it's set up to go somewhere else.
// trust: it lands in a plain wallet, so the chain can't prove what happens next.
export const SAID = { holders: 'the holders', github: 'a GitHub', charity: 'charity', buyback: 'buybacks' };
export function promise(c, said) {
  const fits = (x) => (said === 'github' ? x.type === 'social' && x.platform === 2 : said === 'charity' ? x.type === 'donation' : false);
  const share = c.list.filter(fits).reduce((a, x) => a + x.bps, 0), plain = c.list.some((x) => x.type === 'wallet' || x.type === 'program');
  if ((said === 'holders' && c.kind === 'holders') || share >= 9999) return { answer: 'yes', share: 10000 };
  if (share) return { answer: 'part', share };
  return { answer: plain ? 'trust' : 'no', share: 0 };
}

/* ---------- watching the pots ---------- */
// A coin's pot is what's kept on its own markets plus its creator's vaults. One wallet can feed
// from many coins, so a shared vault only ever counts once, for the first coin on the list.
export function potOf(c, a, rent) {
  const curve = readCurve(a[c.curveKey]), pool = readPool(a[c.poolKey], c.mint);
  if (!curve) return null;
  const vault = vaultMoney(a[c.vaults[0]], a[c.vaults[1]], rent);
  if (vault === null) return null;
  return { own: curve.waiting + (pool?.waiting || 0n), vault, rent, id: c.vaults[0] };
}
export function changes(before, after) {
  const out = [], used = new Set();
  for (const [mint, now] of after) {
    const was = before.get(mint), first = !used.has(now?.id);
    if (now) used.add(now.id);
    if (!was || !now || was.id !== now.id) continue;
    // A rent change can move the spendable balance without any trade or payout.
    const repriced = was.rent != null && now.rent != null && was.rent !== now.rent;
    const move = now.own - was.own + (first && !repriced ? now.vault - was.vault : 0n);
    if (move) out.push({ mint, sol: Number(move) / 1e9 });
  }
  return out;
}

/* ---------- words ---------- */
export const short = (a) => `${a.slice(0, 4)}…${a.slice(-4)}`;
export const percent = (bps) => `${(bps / 100).toFixed(2).replace(/\.?0+$/, '')}%`;
export const cents = (n) => (n < .995 ? `${n > 0 ? Math.max(1, Math.round(n * 100)) : 0}¢` : n < 100 ? `$${n.toFixed(2)}` : usd(n));
export function usd(n) {
  if (n > 0 && n < 1) return 'under $1';
  if (n < 1e4) return `$${Math.round(n).toLocaleString('en-US')}`;
  if (n < 1e6) return `$${(n / 1e3).toFixed(n < 1e5 ? 1 : 0).replace(/\.0$/, '')}K`;
  return `$${(n / 1e6).toFixed(2).replace(/\.?0+$/, '')}M`;
}
