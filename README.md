# Fee Pig

Paste a pump.fun coin and see who gets its creator fees.

**https://dirtboydev.github.io/fee-pig/** · [@FeePigsol](https://x.com/FeePigsol)

Every trade on a pump.fun coin pays a creator fee. It can go to one wallet, get split, go to a GitHub account or a charity pot, or go to the people holding the coin. The pig reads that live from pump.fun's own programs on Solana and shows you.

- **Gold coins are real:** every few seconds he looks in each coin's fee pot. When it grew, that much drops on the pig, with the amount.
- **The pen:** every pig is a real trending coin. Paste yours and it walks in. The fatter the pig, the more fees it could have eaten in the last 24 hours.
- **The plate:** who gets paid, what share, whether it can still be changed, and what's waiting to be claimed.
- **The promise:** tell him what the dev said the fees are for. He checks it against the chain: checks out, only partly, not set up like that, or trust me bro (it lands in a plain wallet, so nothing proves it).
- **The race:** four real coins, 60 seconds. Pick a pig, and whoever takes in the most real fees wins. Points only, nothing to bet. Race any coin with `?race=` and its address.
- **Colors:** pink feeds one wallet, purple is a split, blue is GitHub, orange feeds the holders.

No wallet connect, no sign in, no build step.

## What's exact and what's an estimate

Who gets the fees, the split, the lock and the waiting amount are read from the chain. The 24 hour number is a ceiling: volume from DEX Screener times the coin's creator fee rate. The real number is lower, because swaps that only pass through a coin pay it no creator fee, and the rate moves with market cap. `scripts/rate.mjs` checks the rate against real trades, and `scripts/watch.mjs` watches real fees land. If one wallet made several coins, those coins share a pot.

Getting fees isn't shady by itself. It matters when it doesn't match what the coin promised. Nothing here is advice. Not made by pump.fun.

## Run it

Any static server works: `python3 -m http.server`. You need a free [Helius](https://dashboard.helius.dev) key in `config.js`, locked to your own site. `npm test` runs the tests, and `node scripts/check.mjs` runs the same code against real coins.
