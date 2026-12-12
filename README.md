# Canaan: Tribes of the Covenant — Twelve Banners

Local playable browser prototype for beta-testing core mechanics.

## Launch

```bash
npm install
npm run dev
```

Open the URL Vite prints (usually `http://localhost:5173`).

## Checks

```bash
npm test        # rules-engine + design-data test suite
npm run lint    # oxlint
npm run build   # tsc -b && vite build
npm run balance # 300 all-bot games; prints how the rules are behaving
```

`npm run balance` is the tuning instrument, and it is only as good as the bot:
anything the bot never plays, it cannot measure. Read `scripts/balance.test.ts`
for the `BALANCE_*` environment overrides that sweep a dial without editing the
shipped defaults.

## What you can do

- Solo play vs **1–5 bots** (2–6 total players)
- Pick any of the **13 tribes** from the design package
- Full round loop: Crisis → Place Influence → Action → Reveal → Champions → Covenant
- **The Cycle of the Judges** — Judgment on the Covenant summons an Oppressor that
  worsens each round; players Cry Out with Faith to break it, which restores the
  Covenant and raises a Judge from the *least* among the tribes, followed by a
  round of rest
- **The Snare** — every tribe but Levi left someone in its land (Judges 1). Each
  generation you play a face-down stance toward them: Drive Them Out, or Make
  Peace for tribute and a Snare that costs you under an Oppressor and at the end
- Per-tribe **round income** from round 2 onward
- **Leader upgrades** at Glory thresholds (default 3 / 6 / 9), with UI feedback
- **Tuning** drawer for thresholds, rewards, rounds, bot aggression, and more
- **Player Aid** modal with the core sequence

## Playing it on a table

[`rulebook/first-game.md`](rulebook/first-game.md) is the rulebook for a first
tabletop game: four players, six tribes, level I leaders, the full ten
generations. It is the one document written for people at a table rather than
for the designer — short, procedural, and with no argument in it.

```bash
npm run export:rulebook   # rebuild rulebook/first-game.md
npm run export:print      # rebuild the component data in print/
```

The rulebook is **generated**. Its numbers come from `src/config/tuning.ts`, its
tribes and cards from `src/data/` and `csv/`, and the shape of the first game
from `src/config/firstGame.ts`. `src/data/rulebook.test.ts` fails if the
committed file is stale, so a tuning change cannot ship without it.

A table has to settle a few things the app settles on its own — above all that
**placement is simultaneous and secret** behind screens, where the app places in
turn order with a running count in view. Those are listed at the end of the
rulebook under *Rulings for the table* and kept in one place in
`scripts/rulebook.ts` (`TABLE_RULINGS`), so none of them is mistaken for engine
behaviour.

## Architecture

| Path | Role |
|------|------|
| `src/engine/` | Pure rules engine (`dispatch`, create/resolve/round). See [`src/engine/README.md`](src/engine/README.md). |
| `src/data/` | Tribe/Crisis/Oppressor/remnant definitions + leader implementation matrix |
| `src/ui/` | React presentation; holds no rules authority |
| `src/ai/` | Simple bot action chooser |
| `src/config/tuning.ts` | Tunable provisional rules |
| `src/config/firstGame.ts` | The first game: seats, tribes, leader cap, length |
| `scripts/` | Balance harness and the two generators — print components and the rulebook |
| `rulebook/` | The generated first-game rulebook |
| `markdown/`, `csv/` | Design package (source of truth for intended rules) |

## Prototype scope

The design package targets **2–11 players plus Epic 12 Mode**. This prototype
covers **2–6 players** and does not implement Epic 12 (12 boards, special seating).

A game is **10 generations** at every player count. A round is a generation, not
a season — see *Game Length* in `markdown/04-setup-scoring-and-scaling.md`.

There is one seat at the table, so table-wide choices fall to you: **The Angel of
the Lord** (Crisis 12) is resolved by the human player on everyone's behalf.
**All 39 leader upgrades are wired**, so every one of the thirteen tribes plays
as designed.

## Rules deviations

**There are none.** `markdown/` and `csv/` describe the game this engine plays.

That is a deliberate policy, not a happy accident. The engine is the authority on
what the game *is*: when the two disagree, the design package gets corrected and
the reasoning goes with it, rather than a deviation being logged and the docs
left wrong. Everything that was once listed here — gifted Influence counting as
Supply, Iron Chariots contributing 0, Levi's Intercede cancelling a drop outright,
the reading of Abdon's "permanently", and a dozen more — now lives in the design
files as the rule, with the argument attached.

The one thing that could put a row back is a *new* rule invented at the keyboard
and not yet written down. Two of the biggest already went the other way: **The
Cycle of the Judges** (`02`) and **Banners & Supply** (`03`) were both born in the
prototype and folded into the design package as full sections, and **The Snare**
(`02`) was written into the design package in the same change that built it.

Where to look for the reasoning behind a rule that reads oddly:

| Question | Answer lives in |
|---|---|
| Why is the threshold player count +1? | `03` §Success threshold |
| What counts as a Banner when nobody paid a resource? | `03` §Tokens nobody paid a resource for |
| Why do Raid and Skirmish wait for the Reveal? | `01`, after the tribe table |
| What applies itself, and what must I spend? | `01`, after the leader progressions |
| Why do the leader trades cost no action? | `01` §Leader trades |
| Why is the Cry priced where it is? | `02` §Crying Out, and `src/config/tuning.ts` |
| Which tribes have a remnant, and how sure is the source? | `02` §The Snare, and `csv/remnants.csv` |
| Why does the Oppressor's toll never take Faith? | `02` §The Snare, *What a Snare costs* |

## Prototype notes

- All six **Judge one-shots** are wired. Powers that read the revealed board
  (Othniel, Gideon, Samson) are spent in the `preResolve` window; the rest on
  your turn. See *The six Judge powers* in `markdown/02-crisis-cards-and-covenant.md`.
- **Discretionary abilities are player-chosen**, not auto-fired: Samson's shift,
  the Level III covenant rescue, and every Judge power. Only genuinely passive
  bonuses with no decision attached still apply themselves — Othniel II, Ehud II,
  Nazirite Strength, and Gad's Enduring Defense.
- **All 39 leader upgrades** are wired. Three were rewritten rather than
  implemented — Judah III, Manasseh I and Levi II each duplicated something the
  game already did or did nothing at all; `src/engine/README.md` records what
  changed and why. `src/data/leaderImpl.ts` is the authority.
- Several abilities are **free of your turn** — the leader trades (Zebulun's Sea
  Trader, Simeon's Raid Leader, Ephraim's Landed Authority), arming a Goods
  doubler (Asher III, Zebulun III), Issachar's study and Manasseh's Resilience
  during placement, and a Judge one-shot that fires on your turn. Take them
  *and* your full action.
- Defaults for Champion rewards, track thresholds, and Low/High zones live in
  `src/config/tuning.ts`; the design package documents the same numbers in
  `markdown/03-standard-actions-and-player-aid.md`.
- `src/data/gameData.test.ts` asserts the shipped tribe stats, income, unique
  actions, Crisis deck, and remnants still match the CSVs — the CSVs stay
  authoritative.
