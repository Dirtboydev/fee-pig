// Runs the same code as the site against real coins, then compares its fee rate with real trades.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { client } from '../chain.js';
import * as F from '../fees.js';
const src = ['https://api.mainnet-beta.solana.com', 'https://solana-rpc.publicnode.com'];
const tape = {}; // every answer, so the page can be tested offline with the same data
const rec = async (u, o) => { const r = await fetch(u, o); if (r.ok) tape[o?.body || u] = await r.clone().json(); return r; };
let rpc, c;
for (const u of src) { try { c = client(u, rec); await c.accounts([F.PUMP]); rpc = u; break; } catch (e) { console.log(u, e.message); } }
console.log('using', rpc);
const seeds = ['9BB6NFEcjBCtnNLFko2FqVQBq8HHM13kCyYcdQbgpump', 'Ai66LHZG9MCzg1WKdawwqduVAXpNDUuV8M3uyq5ppump', '8LfGm2V7n27JRxdNuJsWoWJxHCwtDGZUxU3SU1wpump', '2qEHjDLDLbuBgRYvsxhc5D6uDWAivNFZGan56P1tpump', 'CzLSujWBLFsSjncfkh59rUFqvafWcY5tzedWJSuypump'];
const mints = await c.busy(seeds), list = await c.coins(mints);
console.log(mints.length, 'coins asked,', list.length, 'eating');
const J = (x) => JSON.stringify(x, (k, v) => (typeof v === 'bigint' ? String(v) : v));
for (const x of list) console.log(x.kind.padEnd(8), F.usd(x.today).padStart(8), x.bps, x.symbol, x.mint, x.curve.done ? 'pool' : 'curve', x.list.length, x.locked ? 'locked' : '');
const call = async (method, params) => { for (let i = 0; i < 6; i++) { const r = await fetch(src[i % 2], { method: 'POST', headers: { 'content-type': 'application/json' }, body: J({ jsonrpc: '2.0', id: 1, method, params }) }).then((r) => r.json()).catch(() => null); if (r?.result) return r.result; if (i === 5) console.log('  no', method, JSON.stringify(r?.error || r)); await new Promise((s) => setTimeout(s, 1500)); } return null; };
const full = [];
const pick = []; for (const k of ['dev', 'split', 'social', 'holders', 'traders', 'nobody']) pick.push(...list.filter((x) => x.kind === k).slice(0, 2));
for (const x of pick) {
  const d = await c.coin(x.mint); full.push(d);
  console.log('\n' + d.kind, d.symbol, F.usd(d.today || 0), d.bps, 'waiting', d.waiting, d.solPrice, 'locked', d.locked, J(d.list).slice(0, 700));
  if (process.env.QUICK) continue;
  // Read the real fee rate out of the coin's latest trades.
  const where = d.curve.done ? d.poolKey : d.curveKey, sigs = (await call('getSignaturesForAddress', [where, { limit: 40 }])) || [];
  const disc = { buy: [103, 244, 82, 31, 44, 245, 119, 119], sell: [62, 47, 55, 10, 165, 3, 220, 42], trade: [189, 219, 127, 211, 78, 230, 97, 238] };
  const seen = [];
  for (const s of sigs.filter((s) => !s.err).slice(0, 14)) {
    if (seen.length > 1) break;
    const t = await call('getTransaction', [s.signature, { maxSupportedTransactionVersion: 1, encoding: 'json' }]);
    const datas = [...(t?.meta?.logMessages || []).filter((l) => l.startsWith('Program data: ')).map((l) => Buffer.from(l.slice(14), 'base64')), ...(t?.meta?.innerInstructions || []).flatMap((i) => i.instructions).map((i) => { try { return Buffer.from(F.decode58(i.data)).subarray(8); } catch { return Buffer.alloc(0); } })];
    for (const b of datas) {
      if (disc.trade.every((v, i) => b[i] === v) && F.encode58(b.subarray(8, 40)) === d.mint) { /* mint sol tok buy user ts vs vt rs rt feeRecipient bps fee creator cbps */ const at = 8 + 32 + 8 + 8 + 1 + 32 + 8 + 32 + 32 + 8 + 8 + 32; if (b.length >= at + 8) seen.push(Number(b.readBigUInt64LE(at))); }
      for (const k of ['buy', 'sell']) if (disc[k].every((v, i) => b[i] === v)) { const at = 8 + 8 * 14 + 32 * 7; if (b.length >= at + 8 && F.encode58(b.subarray(8 + 112, 8 + 144)) === d.poolKey) { seen.push(Number(b.readBigUInt64LE(at))); if (!seen.at(-1)) console.log('  zero: lp', b.readBigUInt64LE(72), 'protocol', b.readBigUInt64LE(88), 'creator', F.encode58(b.subarray(312, 344)), 'len', b.length, 'tail', b.subarray(344).toString('hex')); } }
    }
  }
  console.log('  trades read', sigs.length); console.log('  rate we say', d.bps, 'rate in real trades', J(seen));
}
mkdirSync('out', { recursive: true }); writeFileSync('out/real.json', J({ list, full })); writeFileSync('out/tape.json', JSON.stringify(tape));
if (process.env.QUICK) { const { gzipSync } = await import('node:zlib'); const z = gzipSync(JSON.stringify({ tape, list, full }, (k, v) => (typeof v === 'bigint' ? String(v) : v))).toString('base64'); for (let i = 0; i < z.length; i += 4000) console.log('TAPE ' + z.slice(i, i + 4000)); }
