// Watches real fee pots for a few minutes with the same code as the site, and prints every fee that lands.
import { gzipSync } from 'node:zlib';
import { client } from '../chain.js';
import * as F from '../fees.js';
const tape = {}, rec = async (u, o) => { const r = await fetch(u, o); if (r.ok && !quiet) tape[o?.body || u] = await r.clone().json(); return r; };
let quiet = false;
const net = client(['https://api.mainnet-beta.solana.com', 'https://solana-rpc.publicnode.com', 'https://rpc.nodeflare.app/solana/public'], rec);
const list = await net.coins(await net.busy([])), top = list.slice(0, 12), full = [];
for (const k of ['dev', 'split', 'social', 'holders']) { const x = list.find((c) => c.kind === k); if (x) full.push(await net.coin(x.mint)); }
quiet = true;
const moves = [], t0 = Date.now(); let was = await net.pots(top), miss = 0;
while (Date.now() - t0 < 170e3) {
  await new Promise((r) => setTimeout(r, 5000));
  const now = await net.pots(top).catch(() => null);
  if (!now) { miss++; continue; }
  for (const m of F.changes(was, now)) { const c = top.find((x) => x.mint === m.mint); moves.push({ t: Date.now() - t0, mint: m.mint, sol: m.sol }); console.log('MOVE', Math.round((Date.now() - t0) / 1000) + 's', c.symbol, c.kind, m.sol.toFixed(6), (m.sol < 0 ? '-' : '+') + F.cents(Math.abs(m.sol * c.solPrice))); }
  was = now;
}
for (const c of top) { const s = moves.filter((m) => m.mint === c.mint && m.sol > 0).reduce((a, m) => a + m.sol * c.solPrice, 0); console.log('SUM', c.symbol, c.kind, 'landed', F.cents(s), 'ceiling for the same time', F.cents(c.today * (Date.now() - t0) / 864e5)); }
console.log('MISSED', miss);
const z = gzipSync(JSON.stringify({ tape, list, full, moves }, (k, v) => (typeof v === 'bigint' ? String(v) : v))).toString('base64');
for (let i = 0; i < z.length; i += 4000) console.log('TAPE ' + z.slice(i, i + 4000));
