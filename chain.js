// Everything that talks to the internet: Solana, DEX Screener for volume, GitHub for names.
import * as F from './fees.js?v=15';

export function client(rpcUrls, fetcher = fetch) {
  const urls = [].concat(rpcUrls);
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  async function get(url, options, tries = 3) {
    for (let i = 0; ; i++) {
      let res;
      try { res = await fetcher(url, { ...options, signal: AbortSignal.timeout(12000) }); } catch { res = null; }
      if (res?.ok) return res.json();
      if (res && res.status !== 429 && res.status < 500) throw new Error(`answer ${res.status}`);
      if (i + 1 >= tries) throw new Error(res ? `busy ${res.status}` : 'no answer');
      await wait(500 * 2 ** i);
    }
  }
  let slot = 0;
  // Tries each Solana server in turn, so one being busy doesn't stop the pig.
  async function ask(body, list, valid = Boolean) {
    let wrong;
    for (const u of list) {
      try {
        const r = await get(u, { method: 'POST', headers: { 'content-type': 'application/json' }, body }, list.length > 1 ? 1 : 3);
        if (valid(r.result)) return r;
        wrong = new Error(r.error?.message || 'no answer');
      } catch (e) { wrong = e; }
    }
    throw wrong;
  }
  async function accounts(keys, list = urls) {
    const out = {};
    for (let i = 0; i < keys.length; i += 100) {
      const part = keys.slice(i, i + 100);
      const r = await ask(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'getMultipleAccounts', params: [part, { encoding: 'base64', commitment: 'confirmed' }] }), list);
      out.slot = r.result.context?.slot || 0;
      r.result.value.forEach((a, n) => { out[part[n]] = a; });
    }
    return out;
  }
  // Share each size's quote across the whole pen and overlapping refreshes.
  const rents = new Map();
  async function rentFor(account) {
    if (!account) return null;
    const size = account.space ?? atob(account.data[0]).length;
    const old = rents.get(size);
    if (old && old.until > Date.now()) return old.quote;
    const body = JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'getMinimumBalanceForRentExemption', params: [size, { commitment: 'confirmed' }] });
    const quote = ask(body, urls, (n) => Number.isSafeInteger(n) && n > 0).then((r) => BigInt(r.result)).catch(() => {
      if (rents.get(size)?.quote === quote) rents.delete(size);
      return null;
    });
    rents.set(size, { quote, until: Date.now() + 60000 });
    return quote;
  }
  let rateKeys;
  const keysFor = async (mint) => ({ mint, curveKey: await F.curveOf(mint), splitKey: await F.splitOf(mint), poolKey: await F.poolOf(mint) });
  const rateKey = () => (rateKeys ||= Promise.all([F.rateTable(F.PUMP), F.rateTable(F.AMM)]));

  function build(k, a, rates, pairs) {
    const curve = F.readCurve(a[k.curveKey]);
    if (!curve) return null;
    const pool = F.readPool(a[k.poolKey], k.mint), split = F.readSplit(a[k.splitKey], k.mint);
    const mine = pairs.filter((p) => p.baseToken?.address === k.mint);
    const best = mine.slice().sort((x, y) => (y.volume?.h24 || 0) - (x.volume?.h24 || 0))[0];
    const today = F.eatenToday({ pairs: mine, ...k, curve, pool, rates });
    return {
      ...k, curve, pool, ...F.eaters({ curve, pool, split }),
      name: best?.baseToken.name || '', symbol: best?.baseToken.symbol.replace(/^\$+/, '') || F.short(k.mint), image: best?.info?.imageUrl || '',
      x: best?.info?.socials?.map((s) => s.url).find((u) => /^https:\/\/(x|twitter)\.com\/\w/.test(u)) || '',
      today: today?.usd ?? null, bps: today?.bps ?? null,
      solPrice: mine.filter((p) => p.quoteToken?.address === F.WSOL && p.priceNative > 0).map((p) => p.priceUsd / p.priceNative)[0] || null,
    };
  }

  // One coin, with everything.
  async function coin(mint) {
    const k = await keysFor(mint), rk = await rateKey();
    const [a, pairs] = await Promise.all([accounts([k.curveKey, k.splitKey, k.poolKey, ...rk]), get(`https://api.dexscreener.com/token-pairs/v1/solana/${mint}`).catch(() => null)]);
    const c = build(k, a, { pump: F.readRates(a[rk[0]]), amm: F.readRates(a[rk[1]]) }, pairs || []);
    if (!c) return null;
    c.noMarket = !pairs;
    const live = c.curve.done && c.pool ? c.pool : c.curve;
    const vaults = live.creator !== F.NOBODY && live.quote === F.WSOL ? await F.vaultsOf(live.creator) : [];
    const b = vaults.length || c.list.length ? await accounts([...vaults, ...c.list.map((x) => x.address)]) : {};
    if (vaults.length) {
      const native = b[vaults[0]];
      const amount = F.vaultMoney(native, b[vaults[1]], await rentFor(native));
      if (amount !== null) c.waiting = Number(amount + c.curve.waiting + (c.pool?.waiting || 0n)) / 1e9;
    }
    await Promise.all(c.list.map(async (x) => {
      const s = F.readSocial(b[x.address]);
      const g = F.readDonation(b[x.address]);
      if (g) { x.type = 'donation'; x.claimed = Number(g.given) / 1e9; return; }
      if (!s) { x.type = b[x.address] && b[x.address].owner !== F.NOBODY ? 'program' : 'wallet'; return; }
      x.type = 'social'; x.claimed = Number(s.claimed) / 1e9; x.platform = s.platform; x.id = s.id;
      const left = F.aboveRent(b[x.address], await rentFor(b[x.address]));
      if (left !== null) x.left = Number(left) / 1e9;
      if (s.platform === 2 && /^\d+$/.test(s.id)) {
        const u = await get(`https://api.github.com/user/${s.id}`, {}, 1).catch(() => null);
        if (u?.login) { x.login = u.login; x.avatar = u.avatar_url; }
      }
    }));
    if (c.kind === 'dev' && c.list[0]?.type === 'social') c.kind = 'social';
    return c;
  }

  // Lots of coins at once, lighter: who's eating and how much today.
  async function coins(mints) {
    const keys = await Promise.all(mints.map(keysFor)), rk = await rateKey(), sets = [];
    for (let i = 0; i < mints.length; i += 10) sets.push(mints.slice(i, i + 10));
    const [a, ...pairs] = await Promise.all([
      accounts([...rk, ...keys.flatMap((k) => [k.curveKey, k.splitKey, k.poolKey])]),
      ...sets.map((s) => get(`https://api.dexscreener.com/tokens/v1/solana/${s.join(',')}`).catch(() => [])),
    ]);
    const rates = { pump: F.readRates(a[rk[0]]), amm: F.readRates(a[rk[1]]) };
    const list = keys.map((k) => build(k, a, rates, pairs.flat())).filter((c) => c && c.today > 0 && c.name);
    const solo = list.filter((c) => c.kind === 'dev' && c.shared);
    if (solo.length) {
      const b = await accounts(solo.map((c) => c.list[0].address));
      for (const c of solo) { const s = F.readSocial(b[c.list[0].address]); if (s) { c.kind = 'social'; c.list[0].platform = s.platform; } }
    }
    return list.sort((x, y) => y.today - x.today);
  }

  // Coins people are looking at right now, from DEX Screener's public lists.
  async function busy(extra = []) {
    const lists = await Promise.all(['token-boosts/top/v1', 'token-boosts/latest/v1', 'token-profiles/latest/v1'].map((u) => get(`https://api.dexscreener.com/${u}`, {}, 2).catch(() => [])));
    return [...new Set([...extra, ...lists.flat().filter((t) => t.chainId === 'solana' && t.tokenAddress.endsWith('pump')).map((t) => t.tokenAddress)])].slice(0, 50);
  }
  // What's in each coin's fee pot right now. Older answers than the last one are thrown away.
  async function pots(list) {
    const live = list.filter((c) => c.solPrice && c.curve.quote === F.WSOL && (c.pool?.creator || c.curve.creator) !== F.NOBODY);
    for (const c of live) c.vaults ||= await F.vaultsOf((c.curve.done && c.pool ? c.pool : c.curve).creator);
    const picked = live.slice(0, 24);
    if (!picked.length) return new Map();
    const a = await accounts([...new Set(picked.flatMap((c) => [c.curveKey, c.poolKey, ...c.vaults]))], urls.length > 1 ? [...urls.slice(1), urls[0]] : urls);
    const quotes = await Promise.all(picked.map((c) => rentFor(a[c.vaults[0]])));
    if (a.slot < slot || picked.some((c, i) => a[c.vaults[0]] && quotes[i] === null)) return null;
    slot = a.slot;
    return new Map(picked.map((c, i) => [c.mint, F.potOf(c, a, quotes[i])]));
  }
  return { coin, coins, busy, accounts, pots };
}
