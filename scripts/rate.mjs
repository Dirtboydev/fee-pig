// How much of a coin's volume really pays the creator fee? Reads the latest trades on its pool.
import * as F from '../fees.js';
const rpc = ['https://api.mainnet-beta.solana.com', 'https://solana-rpc.publicnode.com'], nap = (ms) => new Promise((r) => setTimeout(r, ms));
async function call(method, params) { for (let i = 0; i < 9; i++) { const r = await fetch(rpc[i % 2], { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) }).then((r) => r.json()).catch(() => null); if (r?.result) return r.result; await nap(700); } return null; }
const coins = process.argv.slice(2);
await Promise.all(coins.map(async (mint) => {
  const pool = await F.poolOf(mint), sigs = (await call('getSignaturesForAddress', [pool, { limit: 150 }]) || []).filter((s) => !s.err).slice(0, 45), rows = [];
  for (const s of sigs) {
    const t = await call('getTransaction', [s.signature, { maxSupportedTransactionVersion: 1, encoding: 'json' }]);
    for (const i of (t?.meta?.innerInstructions || []).flatMap((x) => x.instructions)) {
      if (!i.data || i.data.length < 400) continue;
      const b = Buffer.from(F.decode58(i.data)).subarray(8), k = b[0] === 103 && b[1] === 244 ? 'buy' : b[0] === 62 && b[1] === 47 ? 'sell' : '';
      if (!k || F.encode58(b.subarray(120, 152)) !== pool) continue;
      rows.push({ q: Number(b.readBigUInt64LE(64)) / 1e9, p: Number(b.readBigUInt64LE(88)), c: Number(b.readBigUInt64LE(344)), fee: Number(b.readBigUInt64LE(352)) / 1e9 });
    }
  }
  const by = {}; for (const r of rows) { const k = `protocol ${r.p} creator ${r.c}`; by[k] ||= { n: 0, sol: 0, fee: 0 }; by[k].n++; by[k].sol += r.q; by[k].fee += r.fee; }
  const sol = rows.reduce((a, r) => a + r.q, 0), fee = rows.reduce((a, r) => a + r.fee, 0);
  console.log(`RATE ${mint} trades ${rows.length} of ${sigs.length} tx, real rate ${(fee / sol * 10000).toFixed(1)} bps`, JSON.stringify(by));
}));
