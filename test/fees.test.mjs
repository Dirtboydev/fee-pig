import test from 'node:test';
import assert from 'node:assert/strict';
import * as F from '../fees.js';
import { client } from '../chain.js';
const acct = (owner, bytes, lamports = 0) => ({ owner, lamports, data: [Buffer.from(bytes).toString('base64'), 'base64'] });
const A = '9BB6NFEcjBCtnNLFko2FqVQBq8HHM13kCyYcdQbgpump', W = F.PUMP;
test('finds the address inside a link', () => { assert.equal(F.findAddress(`https://pump.fun/coin/${A}?x=1`), A); assert.equal(F.findAddress('hello'), null); });
test('a social fee account is filed under the login', async () => assert.equal(await F.derive(['social-fee-pda', '9000900003', Uint8Array.of(2)], F.FEES), 'D9PSA3zx7jatCiZxLePEWMrPwmzq6G2jtmpK2iGJaXNs'));
test('reads a split', () => {
  const b = new Uint8Array(1024), v = new DataView(b.buffer);
  b.set([216, 74, 9, 0, 56, 140, 93, 75]); b[10] = 1; b.set(F.decode58(A), 11); b.set(F.decode58(W), 43); b[75] = 1; v.setUint32(76, 2, true);
  b.set(F.decode58(W), 80); v.setUint16(112, 7500, true); b.set(F.decode58(F.AMM), 114); v.setUint16(146, 2500, true);
  const s = F.readSplit(acct(F.FEES, b), A);
  assert.deepEqual(s, { active: true, boss: W, locked: true, list: [{ address: W, bps: 7500 }, { address: F.AMM, bps: 2500 }] });
  assert.equal(F.readSplit(acct(F.FEES, b), W), null, 'another coin');
  assert.equal(F.readSplit(acct(W, b), A), null, 'another program');
});
test('reads a curve, old and new', () => {
  const b = new Uint8Array(206), v = new DataView(b.buffer);
  b.set([23, 183, 248, 55, 96, 216, 172, 96]); v.setBigUint64(40, 10n ** 15n, true); b[48] = 1; b.set(F.decode58(W), 49); b[124] = 1; v.setBigUint64(125, 7n, true);
  const c = F.readCurve(acct(F.PUMP, b));
  assert.equal(c.creator, W); assert.equal(c.holders, true); assert.equal(c.waiting, 7n); assert.equal(c.quote, F.WSOL); assert.equal(c.done, true);
  const old = F.readCurve(acct(F.PUMP, b.slice(0, 81))); assert.equal(old.holders, false); assert.equal(old.waiting, 0n); assert.equal(old.creator, W);
});
test('who eats', () => {
  const curve = { done: false, creator: W, holders: false, cashback: false };
  assert.equal(F.eaters({ curve }).kind, 'dev');
  assert.equal(F.eaters({ curve: { ...curve, holders: true } }).kind, 'holders');
  assert.equal(F.eaters({ curve: { ...curve, creator: F.NOBODY } }).kind, 'nobody');
  assert.equal(F.eaters({ curve, split: { list: [{}, {}], locked: false } }).kind, 'split');
});
test('fee rate follows the market cap', () => { const t = [{ from: 0n, bps: 30 }, { from: 100n, bps: 95 }, { from: 200n, bps: 5 }]; assert.deepEqual([0n, 100n, 199n, 500n].map((x) => F.rateFor(t, x)), [30, 95, 95, 5]); });
test("today only counts pump.fun's own markets", () => {
  const curve = { quote: F.WSOL, supply: 10n ** 15n, bps: 0n }, t = { sol: [{ from: 0n, bps: 50 }] };
  const p = (dexId, pairAddress, h24) => ({ dexId, pairAddress, priceNative: '0.0001', volume: { h24 } });
  assert.deepEqual(F.eatenToday({ pairs: [p('pumpswap', 'POOL', 10000), p('raydium', 'X', 1e6), p('pumpswap', 'COPY', 1e6)], curveKey: 'C', poolKey: 'POOL', curve, pool: { quote: F.WSOL, bps: 0n }, rates: { amm: t, pump: t } }), { usd: 50, bps: 50 });
  assert.equal(F.eatenToday({ pairs: [], curve, rates: {} }), null);
});
test('money reads like money', () => assert.deepEqual([0, .4, 950, 12345, 1234567].map(F.usd), ['$0', 'under $1', '$950', '$12.3K', '$1.23M']));
test('a fee landing, a payout, and one wallet feeding from two coins', () => {
  const p = (own, vault, id) => ({ own: BigInt(own * 1e9), vault: BigInt(vault * 1e9), id });
  const a = new Map([['A', p(1, 5, 'v')], ['B', p(0, 5, 'v')], ['C', p(2, 9, 'w')]]);
  const b = new Map([['A', p(1.5, 6, 'v')], ['B', p(.25, 6, 'v')], ['C', p(0, 0, 'w')], ['D', p(1, 1, 'z')]]);
  assert.deepEqual(F.changes(a, b), [{ mint: 'A', sol: 1.5 }, { mint: 'B', sol: .25 }, { mint: 'C', sol: -11 }]);
  assert.deepEqual(F.changes(b, b), []);
  const sweep = new Map([['A', p(0, 6, 'v')]]); assert.deepEqual(F.changes(new Map([['A', p(1, 5, 'v')]]), sweep), [], 'moving fees between pots is not a new fee');
});
test('small money', () => assert.deepEqual([0, .004, .5, 3.1, 250].map(F.cents), ['0¢', '1¢', '50¢', '$3.10', '$250']));
test('promises: only says yes when the chain is set up that way', () => {
  const one = (type, platform) => ({ kind: type === 'social' ? 'social' : 'dev', list: [{ type, platform, bps: 10000 }] }), a = (c, s) => F.promise(c, s).answer;
  const holders = { kind: 'holders', list: [] }, split = { kind: 'split', list: [{ type: 'social', platform: 2, bps: 2500 }, { type: 'wallet', bps: 7500 }] };
  assert.equal(a(holders, 'holders'), 'yes'); assert.equal(a(holders, 'github'), 'no'); assert.equal(a(holders, 'buyback'), 'no');
  assert.equal(a(one('social', 2), 'github'), 'yes'); assert.equal(a(one('social', 1), 'github'), 'no'); assert.equal(a(one('social', 2), 'holders'), 'no');
  assert.equal(a(one('donation'), 'charity'), 'yes'); for (const s of ['holders', 'github', 'charity', 'buyback']) assert.equal(a(one('wallet'), s), 'trust');
  assert.deepEqual(F.promise(split, 'github'), { answer: 'part', share: 2500 }); assert.equal(a(split, 'holders'), 'trust'); assert.equal(a({ kind: 'nobody', list: [] }, 'holders'), 'no');
});

test('only native funds above current rent count, plus the wrapped token amount', () => {
  const native = { lamports: 1811082 }, bytes = new Uint8Array(165);
  new DataView(bytes.buffer).setBigUint64(64, 11n, true);
  const wrapped = acct(F.TOKEN, bytes, 754486);
  assert.equal(F.vaultMoney(native, null, 329600n), 1481482n);
  assert.equal(F.vaultMoney(native, null, 890880n), 920202n);
  assert.equal(F.vaultMoney(native, wrapped, 329600n), 1481493n);
  assert.equal(F.vaultMoney({ lamports: 5 }, wrapped, 329600n), 11n);
  assert.equal(F.vaultMoney(null, wrapped), 11n);
  assert.equal(F.vaultMoney(native, wrapped, null), null);
});
test('a reserve update alone is neither a trade nor a payout', () => {
  const sample = (vault, rent) => new Map([['A', { id: 'v', own: 0n, vault, rent }]]);
  assert.deepEqual(F.changes(sample(920202n, 890880n), sample(1481482n, 329600n)), []);
});
test('one quote per size, even during overlapping polls. Skip bad snapshots and retry', async () => {
  const curve = new Uint8Array(133);
  curve.set([23, 183, 248, 55, 96, 216, 172, 96]);
  const a = { k: acct(F.PUMP, curve), v: acct(F.NOBODY, [], 1811082), x: acct(F.NOBODY, [1], 470000) };
  const coin = (mint, id) => ({ mint, solPrice: 1, curve: { quote: F.WSOL, creator: W }, curveKey: 'k', poolKey: 'p', vaults: [id, 'w'] });
  const list = [coin('A', 'v'), coin('B', 'v'), coin('C', 'x')], sizes = [];
  let ready = false;
  const net = client('mock', async (_, { body }) => {
    const { method, params } = JSON.parse(body);
    let result;
    if (method === 'getMultipleAccounts') {
      result = { context: { slot: 1 }, value: params[0].map((key) => a[key] ?? null) };
    } else {
      assert.equal(method, 'getMinimumBalanceForRentExemption');
      sizes.push(params[0]);
      result = !ready ? 0 : params[0] ? 332175 : 329600;
    }
    return { ok: true, json: async () => ({ result }) };
  });
  assert.equal(await net.pots(list), null);
  ready = true;
  const [first, next] = await Promise.all([net.pots(list), net.pots(list)]);
  assert.equal(first.get('A').vault, 1481482n);
  assert.equal(next.get('C').vault, 137825n);
  await net.pots(list);
  assert.deepEqual(sizes, [0, 1, 0, 1]);
});
