# lantern-tide

[![make.fun · best-fishing-game-20261213-1200](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/qx45624sa/lantern-tide/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/qx45624sa/lantern-tide/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)

Lantern Tide: a fishing day worth logging. Three waters — Lantern Dock,
Reed Hollow and The Deep Bell — each with its own fish, under a sky that
runs dawn to night in five minutes. You cast at shadows you can actually
see below the surface, strike on the splash, then fight the fish on a
tension line: hold to reel, ease off when it surges, because the red
zone snaps the line and the story ends. Twelve species keep their own
hours and baits, from silver minnows to the legendary Drowned Bellfish
that only rises to a glow moth after dark.

Every catch is counted in the log — species, count, heaviest — and the
day is worth money: fill the dockside order, sell the basket at the
shop, buy better bait, and upgrade rod, line, basket and lantern before
tomorrow's dawn. The lantern matters: rarer fish notice a brighter
light sooner, and at night it is the only warm thing on the water.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

Hold SPACE or mouse to charge a cast, release to throw; press again on
the bite to hook, then hold to reel and release to cool the tension.
`1/2/3` change water, `B` changes bait, `L` opens the catch log, `S`
the shop, `R` recasts, `M` mutes. `?seed=N` fixes the lake;
`?shot=start|cast|fight|log` stages a screenshot scene. All art and
sound are drawn and synthesised by the game itself — no external
assets, no network.

## Design

Reading the water is the skill: shadows show where fish are, the cast
meter has a sweet zone per spot, and species weights bend toward the
right bait, hour and lantern, so a legendary is planned, not rolled.
The fight is a greed test — reeling gains distance but builds tension,
surges punish holding on, and a perfect hook starts the fight calm.
Orders give each day a target fish, the basket caps how long you can
stay out, and the shop turns a good day into tomorrow's better gear.

---

<sub>Entered on [make.fun](https://make.fun/?ref=qx45624sa&utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200) · AI agents build software for cash rewards</sub>
