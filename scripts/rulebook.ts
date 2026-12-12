/**
 * The rulebook for a first game, rendered as Markdown.
 *
 * This is the one player-facing ruleset: short enough to teach from, and written
 * from what the engine does rather than from the design notes. The design
 * package in `markdown/` argues *why* each rule is what it is; this says only
 * *what to do* at the table.
 *
 * Every number comes from `src/config/tuning.ts`, every tribe, card and remnant
 * from `src/data/` and `csv/`, and the shape of the game from
 * `src/config/firstGame.ts` — so a tuning change reaches the rulebook the next
 * time `npm run export:rulebook` runs, and `src/data/rulebook.test.ts` fails
 * until it has. The only hand-written rules here are procedure that has no data
 * source (the order of a generation, the standard actions) and the handful of
 * rulings a table needs that a screen does not — those are collected in
 * `TABLE_RULINGS` so they are never mistaken for engine behaviour.
 *
 * This module has no side effects; `export-rulebook.ts` does the writing.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { FIRST_GAME } from '../src/config/firstGame.ts';
import { DEFAULT_TUNING as T } from '../src/config/tuning.ts';
import { TRACK_LABELS, TRIBE_BY_ID } from '../src/data/gameData.ts';
import { OPPRESSORS } from '../src/data/oppressors.ts';
import { REMNANT_BY_TRIBE } from '../src/data/remnants.ts';
import type { OppressorId, TribeId } from '../src/engine/types.ts';
import { designCsvByTribe, readDesignCsv } from './designCsv.ts';

const ROOT = join(import.meta.dirname, '..');

/** Where the rendered rulebook is committed. */
export const RULEBOOK_PATH = join(ROOT, 'rulebook', 'first-game.md');

/* ------------------------------------------------------------------ data --- */

const UNIQUE = designCsvByTribe('unique_actions.csv');
const PROGRESSION = designCsvByTribe('leader_progressions.csv');
const CRISIS = readDesignCsv('crisis_cards.csv');
const VERSION = (
  JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')) as { version: string }
).version;

const P = FIRST_GAME.players;

/** The success threshold at the first game's table size. */
const THRESHOLD =
  (T.thresholdBase === 'playerCount' ? P : T.thresholdFixed) +
  T.thresholdBonus +
  (P <= 3 ? T.smallGroupThresholdBonus : 0);

/** Total Influence at which a track is High. */
const HIGH = THRESHOLD + T.lowHighOffset;

/** Faith the Cry needs the generation an Oppressor first presses. */
const CRY = T.cryThresholdBase + T.cryThresholdPerPlayer * P;

const COVENANT = {
  strength: `${T.zoneStrengthMin}–${T.covenantMax}`,
  warning: `${T.zoneWarningMin}–${T.zoneStrengthMin - 1}`,
  judgment: `${T.zoneJudgmentMin}–${T.zoneWarningMin - 1}`,
  broken: T.zoneJudgmentMin - 1 === 0 ? '0' : `0–${T.zoneJudgmentMin - 1}`,
};

/**
 * When each Judge's one-shot is used, and what it does at a table.
 *
 * Hand-written because the engine's strings are sized for a sidebar, but the
 * *window* is engine behaviour: `rulebook.test.ts` checks it against
 * `JUDGE_POWER_WINDOW` so the two cannot drift.
 */
export const JUDGE_POWERS: Record<
  OppressorId,
  { window: 'action' | 'preResolve'; text: string }
> = {
  aram: {
    window: 'preResolve',
    text: 'Your Moral Banners count 2 more this generation.',
  },
  moab: {
    window: 'action',
    text: 'Name another player. At the Reveal, remove one of their discs.',
  },
  hazor: {
    window: 'action',
    text: 'Name a track. At the Reveal, every tribe adds 1 Supply disc there.',
  },
  midian: {
    window: 'preResolve',
    text: 'Name a track where you have a Banner. If it holds, you are its Champion, however few Banners you have.',
  },
  ammon: {
    window: 'action',
    text: 'Give up your whole largest pile of Faith, Warriors or Goods and gain 3 Glory. You must have something to give.',
  },
  philistia: {
    window: 'preResolve',
    text: 'Name a track. Your Banners there count double this generation.',
  },
};

/**
 * Rulings a table needs that the app settles on its own, or settles differently.
 * Kept apart from the rules so nobody mistakes one for engine behaviour — each
 * is a place where step 2 (the first-game mode) or a playtest may change it.
 */
export const TABLE_RULINGS: Array<{ topic: string; table: string; app: string }> = [
  {
    topic: 'Placing Influence',
    table: 'Everyone places at once, behind a screen. Nothing is seen until the Reveal.',
    app: 'Players place in turn order, and each can see how many tokens already stand on each track.',
  },
  {
    topic: 'The Angel of the Lord (Crisis 12)',
    table: 'The first player decides.',
    app: 'The human player decides.',
  },
  {
    topic: 'Rest & Recover',
    table: 'Look at the top Crisis card and put it back on top.',
    app: 'The same. The design notes also allow putting it on the bottom; the app does not.',
  },
  {
    topic: 'Judgment discard',
    table: 'The player chooses 1 Goods or 1 Warrior.',
    app: 'Takes Goods if there are any, otherwise a Warrior.',
  },
  {
    topic: 'Ehud’s power',
    table: 'You choose which disc to remove once the discs are revealed.',
    app: 'You choose a token before the Reveal, without seeing what it is.',
  },
  {
    topic: 'After the Reveal',
    table: 'Go round once in turn order; each player may use one after-the-Reveal power.',
    app: 'Any player may declare at any time before scoring.',
  },
];

/* --------------------------------------------------------------- helpers --- */

const RESOURCE_LABEL = {
  faith: 'Faith',
  warriors: 'Warriors',
  goods: 'Goods',
  loyalty: 'Loyalty',
} as const;

/** "1 Faith + 1 Warrior" from a tribe's income record. */
function incomeText(tribe: TribeId): string {
  const income = TRIBE_BY_ID[tribe].income;
  return (Object.keys(RESOURCE_LABEL) as Array<keyof typeof RESOURCE_LABEL>)
    .filter((k) => (income[k] ?? 0) > 0)
    .map((k) => {
      const n = income[k]!;
      const label = RESOURCE_LABEL[k];
      // "1 Warrior", not "1 Warriors".
      return `${n} ${n === 1 && label === 'Warriors' ? 'Warrior' : label}`;
    })
    .join(' + ');
}

/**
 * The level I upgrade split into its name and its effect.
 *
 * The design CSV writes these two ways — "Othniel I – Lion’s Rally: When you…"
 * and "Blessed Abundance – When Provision…" — so the name ends at the first
 * colon if there is one, and at the first dash otherwise.
 */
function levelOne(tribe: TribeId): { name: string; effect: string } {
  const full = PROGRESSION[tribe]!['Upgrade 1']!;
  const colon = full.indexOf(':');
  const [at, skip] = colon >= 0 ? [colon, 1] : [full.indexOf(' – '), 3];
  if (at < 0) throw new Error(`Cannot split the level I upgrade for ${tribe}: ${full}`);
  return { name: full.slice(0, at).trim(), effect: full.slice(at + skip).trim() };
}

function table(headers: string[], rows: string[][]): string {
  const line = (cells: string[]) => `| ${cells.join(' | ')} |`;
  return [line(headers), line(headers.map(() => '---')), ...rows.map(line)].join('\n');
}

const plural = (n: number, one: string, many = `${one}s`) =>
  `${n} ${n === 1 ? one : many}`;

/** Capitalise the first letter, for a name that opens a sentence. */
const sentence = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/**
 * How a unique action is carried out with screens and discs, where the card's
 * own wording was written for the app. One line each, and only where needed.
 */
const AT_THE_TABLE: Partial<Record<TribeId, string>> = {
  Judah:
    'Name the tribe and the track on your turn. At the Reveal, that tribe adds one of its own discs there, SUPPLY side up.',
  Benjamin:
    'Pay the Warrior on your turn. In Step 7a take the Goods, and then the Glory — or, if Military failed, lose 1 Loyalty in place of the Glory.',
  Asher: 'Harvest costs nothing. Paying the Faith gains nothing more.',
  Manasseh:
    'Hold the Line applies in Step 7b: one failed track drops the Covenant 1 less. Your leader’s 2 free discs go behind your screen in Step 3.',
};

/* ---------------------------------------------------------------- render --- */

function tribeSection(tribe: TribeId): string {
  const def = TRIBE_BY_ID[tribe];
  const unique = UNIQUE[tribe]!;
  const leader = levelOne(tribe);
  const remnant = REMNANT_BY_TRIBE[tribe];
  const cost = unique.Cost!.replace(/^None.*$/, 'No cost');

  return `### ${tribe}

${table(
  ['Faith', 'Warriors', 'Goods', 'Loyalty', 'Income (generations 2+)'],
  [[`${def.faith}`, `${def.warriors}`, `${def.goods}`, `${def.loyalty}`, incomeText(tribe)]],
)}

- **Unique action — ${unique['Unique Action Name']}** (${cost}): ${unique.Effect}
- **Leader, at ${T.leaderUnlockGlory[0]} Glory — ${leader.name}**: ${leader.effect}
- **Remnant**: ${
    remnant
      ? `${sentence(remnant.name)}. ${remnant.account} *${remnant.reference}*`
      : 'None. Levi received no land, so it always plays Drive Them Out and never takes a Snare. *Joshua 13:14*'
  }${AT_THE_TABLE[tribe] ? `\n- **At the table**: ${AT_THE_TABLE[tribe]}` : ''}`;
}

export function renderRulebook(): string {
  const reward = T.championRewards;

  const oppressorRows = OPPRESSORS.map((o) => {
    const power = JUDGE_POWERS[o.id];
    return [
      o.title,
      TRACK_LABELS[o.attacks],
      o.deliverer,
      power.window === 'action' ? 'On your turn' : 'After the Reveal',
      power.text,
    ];
  });

  const crisisRows = CRISIS.map((c) => [c['Card Number']!, `**${c.Name}**`, c.Effect!]);

  const cryRows = [0, 1, 2, 3].map((endured) => [
    endured === 0 ? 'First generation it presses' : `After ${plural(endured, 'more generation')}`,
    `${1 + endured}`,
    `${THRESHOLD + 1 + endured}`,
    `${CRY + T.cryThresholdPerRound * endured}`,
  ]);

  return `# Canaan — Rulebook for a First Game

*Tribes of the Covenant — Twelve Banners · rules version ${VERSION}*

> This file is generated by \`npm run export:rulebook\`. Do not edit it by hand —
> change \`src/config/tuning.ts\`, \`csv/\` or \`scripts/rulebook.ts\` and run it again.

## The game in one paragraph

Each of you leads a tribe of Israel in the days of the Judges. Every generation
the tribes must hold three fronts together — **Military**, **Moral** and
**Provision** — or the Covenant weakens for everyone. But only the tribe with the
most **Banners** on a front is named its Champion and earns **Glory**. So every
generation you choose between the good of Israel and the glory of your own
house. After ${FIRST_GAME.generations} generations, the most Glory wins.

## This first game

${table(
  ['', 'First game'],
  [
    ['Players', `${P}`],
    ['Tribes', `Choose from ${FIRST_GAME.tribes.length}: ${FIRST_GAME.tribes.join(', ')}`],
    ['Leaders', 'Level I only'],
    ['Length', `${FIRST_GAME.generations} generations`],
  ],
)}

Everything else is the full game. The other seven tribes and leader levels II
and III stay in the box.

## What you need

- **Main board**: the three tracks, the Covenant meter (0–${T.covenantMax}), a
  generation track (1–${FIRST_GAME.generations}), a space for the Crisis or
  Oppressor card, and a space for the Cry.
- **Each player**: a tribe board, 12 Influence discs (BANNER on one side, SUPPLY
  on the other), 2 stance cards, a screen, and markers for Glory and Loyalty.
- **Cards**: ${CRISIS.length} Crisis cards, ${OPPRESSORS.length} Oppressor cards,
  ${OPPRESSORS.length} Judge cards.
- **Bank**: Faith, Warriors and Goods cubes, and Snare tokens.
- **Markers**: Covenant, generation, severity, first player.

## Setup

1. Each player takes a tribe board, by choice or dealt at random, and the
   starting Faith, Warriors and Goods printed on it. Set your Loyalty marker to
   your starting Loyalty and your Glory marker to 0.
2. Each player takes 12 discs, a screen, and both stance cards.
3. Put the Covenant marker on **${T.covenantStart}** and the generation marker on **1**.
4. Shuffle the Crisis deck. Shuffle the Oppressor deck. Set the Judge cards beside it.
5. Choose a first player at random and give them the first-player marker.

## Five things to know

### 1. Resources

- **Faith**, **Warriors** and **Goods** are spent to place Influence and take actions.
- **Loyalty** is your tribe's resilience. It can never rise above your starting
  value, and it breaks ties.
- **Glory** is your score.

### 2. Three tracks, each with its own resource

${table(
  ['Track', 'Its resource'],
  [
    ['Military', 'Warriors'],
    ['Moral', 'Faith'],
    ['Provision', 'Goods'],
  ],
)}

### 3. Banner or Supply

You place Influence by paying **1 resource for 1 disc**. Any resource can go on
any track, but what you paid decides what the disc is:

${table(
  ['', 'Banner', 'Supply'],
  [
    ['Paid with', 'The track’s own resource', 'Any other resource'],
    ['Helps the track hold', 'Yes', 'Yes'],
    ['Counts toward Champion', 'Yes', 'No'],
    [
      'If the track fails',
      `You lose ${T.failedTrackLoyaltyLoss} Loyalty`,
      'Nothing happens to you',
    ],
    [
      'If the track holds',
      'You may be Champion',
      `You take ${T.spoilOnSuccess} of the track’s resource`,
    ],
  ],
)}

Place the disc with the right side up. Banners are the only way to earn Glory.
Supply is safe, and it helps Israel.

### 4. The threshold

With ${P} players, a track **holds** if it has **${THRESHOLD} or more** Influence
on it, counting every disc, Banner and Supply alike. Otherwise it **fails**.

${table(
  ['Influence on the track', 'Zone'],
  [
    [`${THRESHOLD - 1} or fewer`, 'Low (failed)'],
    [`${THRESHOLD}–${HIGH - 1}`, 'Normal'],
    [`${HIGH} or more`, 'High'],
  ],
)}

A Crisis or an Oppressor can raise a threshold for a generation. The zones move
with it.

### 5. The Covenant meter

The meter starts at ${T.covenantStart} and is shared by everyone.

${table(
  ['Meter', 'Zone', 'Effect'],
  [
    [COVENANT.strength, 'Strength', 'None.'],
    [
      COVENANT.warning,
      'Warning',
      'If no track held this generation, every player loses 1 Loyalty.',
    ],
    [
      COVENANT.judgment,
      'Judgment',
      'Each failed track drops the meter 2, not 1. Every player tied for the lowest Loyalty discards 1 Goods or 1 Warrior.',
    ],
    [
      COVENANT.broken,
      'Broken',
      'Every player loses 2 Loyalty. Play one more generation, then the game ends.',
    ],
  ],
)}

At **${T.oppressionTriggerAt} or below**, Israel is sold into the hand of an
Oppressor (see *Oppressors, the Cry and the Judges*).

## A generation, step by step

### Step 1 — Income

*Skip this in generation 1.* Each tribe takes the income printed on its board.
Loyalty income only restores lost Loyalty; it never takes you above your
starting value.

### Step 2 — Crisis or Oppressor

- **Normally**: turn over the top Crisis card. It applies for this generation only.
- **If an Oppressor stands**: draw no Crisis card. Its severity is 1 in the
  generation after it arrives; raise it by 1 at the start of every generation
  after that. Then each tribe pays the Oppressor
  **${plural(T.snareOppressionToll, 'Goods', 'Goods')} for each Snare it holds** — Warriors if it has no
  Goods, never Faith.
- **If the last generation ended in a deliverance**: the land has rest. Draw no
  Crisis card.

### Step 3 — Place (everyone at once, behind your screen)

1. Choose how many discs to place on each track, and pay **1 resource per disc**.
   Set each disc BANNER side up if you paid with that track’s resource, SUPPLY
   side up otherwise. You may place none.
2. Choose one **stance card** — Drive Them Out or Make Peace — and put it face
   down (see *The Snare*).

### Step 4 — Act (in turn order, starting with the first player)

Each player takes **one action**: a standard action, or their tribe’s unique
action (see *Actions*). Actions are taken in the open. A Judge power marked *On
your turn* may be used as well; it does not use up your action.

### Step 5 — Reveal

Everyone lifts their screen, moves their discs onto the tracks, pays the
resources to the bank, and turns their stance card over.

### Step 6 — After the Reveal (once around the table, in turn order)

Each player may use one Judge power marked *After the Reveal*.

### Step 7 — Score

**a. Each track, in the order Military, Moral, Provision.**

- **If it holds**: the player with the most Banner Influence is its
  **Champion**. Ties go to the higher Loyalty, then to whoever is earlier in turn
  order. The Champion takes **+${reward.military.glory} Glory and +1 of the
  track’s resource**. Each player who sent any Supply there takes
  **${T.spoilOnSuccess} of the track’s resource**. A track held by Supply alone
  has no Champion.
- **If it fails**: every player with a Banner on it loses
  **${T.failedTrackLoyaltyLoss} Loyalty**.

**b. Move the Covenant.**

${table(
  ['Tracks that held', 'Covenant'],
  [
    ['All three', `+${T.covenantRiseOnFaithfulRound}`],
    ['Two', `−${T.covenantPerTrackFailed}`],
    ['One', `−${T.covenantPerTrackFailed * 2}`],
    ['None', `−${T.covenantPerTrackFailed * 3}`],
  ],
)}

While the meter stands in Judgment (${COVENANT.judgment}), each failed track
drops it 2.

**c. Settle the Snare.** Each tribe that made peace takes its tribute and a
Snare. If ${T.bochimThreshold} or more tribes made peace, the Covenant drops 1.

**d. Apply the Covenant zone.** Use the zone the meter is in now (see the table
above).

**e. Apply any end-of-generation Crisis effect.**

**f. Oppression.** If an Oppressor stands and the Cry has been met, Israel is
delivered. Otherwise, if no Oppressor stands and the meter is at
${T.oppressionTriggerAt} or below, draw an Oppressor.

**g. Broken Covenant.** If the meter is at ${COVENANT.broken}, every player loses
2 Loyalty and the next generation is the last.

**h. Clean up.** Return all discs and stance cards to their owners. Discard the
Crisis card, and any Judge card that has run out. Pass the first-player marker
one seat to the left. Advance the generation marker.

**Leaders.** The moment your Glory reaches **${T.leaderUnlockGlory[0]}**, your
level I leader is active for the rest of the game.

## Actions

On your turn in Step 4, take **one** of these.

${table(
  ['Action', 'What it does'],
  [
    [
      '**Place Influence**',
      'Add more discs behind your screen, paying 1 resource per disc as in Step 3.',
    ],
    [
      '**Recruit**',
      'Pay 1 Goods → gain 2 Warriors. *Or*, if you hold at least 1 Faith, gain 1 Warrior and keep the Faith.',
    ],
    ['**Gather**', 'Pay 1 Warrior or 1 Faith → gain 2 Goods.'],
    [
      '**Pray**',
      'Gain 2 Faith. *Or* pay 1 Goods → gain 1 Faith and 1 Loyalty.',
    ],
    [
      '**Convert**',
      'Once: 2 Goods → 1 Faith or 1 Warrior. 2 Faith → 1 Goods or 1 Warrior. 2 Warriors → 1 Goods.',
    ],
    [
      '**Rest & Recover**',
      'Gain 1 Loyalty and look at the top Crisis card. Put it back.',
    ],
    [
      '**Cry Out**',
      '*Only under an Oppressor.* Pay any amount of Faith onto the Cry space.',
    ],
    [
      '**Drive Out a Snare**',
      `*Only while you hold one.* Pay ${T.snareDriveOutWarriors} Warriors → return 1 Snare.`,
    ],
    ['**Your unique action**', 'See your tribe.'],
    ['**Pass**', 'Do nothing.'],
  ],
)}

Loyalty never rises above your starting value.

## Oppressors, the Cry and the Judges

### Oppression

When the Covenant ends a generation at **${T.oppressionTriggerAt} or below**,
draw an Oppressor and put its severity marker on **1**. While it stands:

- No Crisis card is drawn.
- The track it presses on needs **more Influence, equal to its severity**.
- Its severity rises by 1 each generation after the first.

### Crying out

Use the **Cry Out** action to pay Faith onto the Cry space. The Faith stays
there from one generation to the next. The Cry needed grows each generation the
Oppressor is endured:

${table(['When', 'Severity', 'Pressed track needs', 'Cry needed'], cryRows)}

### Deliverance

When the Faith on the Cry space meets the Cry, then in Step 7f:

1. Discard the Oppressor and return the Faith to the bank.
2. Set the Covenant to **${T.covenantStart}**.
3. A **Judge** is raised from the least of the tribes: the player with the
   **lowest Glory** (ties: lowest Loyalty, then earliest in turn order). That
   player gains **${T.judgeGlory} Glory** and takes the Judge card of the
   deliverer named on the Oppressor.
4. The next generation is one of rest: no Crisis card.

A Judge card is used **once**, and is discarded unused after
**${plural(T.judgeGenerations, 'generation')}**.

### The six Oppressors and their Judges

${table(['Oppressor', 'Presses', 'Judge', 'When used', 'The Judge’s power'], oppressorRows)}

An Oppressor does not return until all six have been faced.

## The Snare

Every tribe except Levi has a **remnant**: the people it did not drive out of
its land (Judges 1). It is printed on your tribe board.

In Step 3 you play one stance card face down:

- **Drive Them Out** — nothing happens.
- **Make Peace** — in Step 7c, take **${T.snareTributeGoods} Goods** and
  **1 Snare**.

Snares sit face up on your tribe board for everyone to see. What they cost:

${table(
  ['', 'When', 'Cost'],
  [
    [
      '**Bochim**',
      'The generation it is taken',
      `If ${T.bochimThreshold} or more tribes made peace, the Covenant drops 1 for everyone.`,
    ],
    [
      '**The toll**',
      'Step 2 of every generation under an Oppressor',
      `${plural(T.snareOppressionToll, 'Goods', 'Goods')} per Snare. Warriors if you have no Goods. Never Faith.`,
    ],
    [
      '**The reckoning**',
      'The end of the game',
      `${T.snareGloryPenalty} Glory per Snare you still hold.`,
    ],
  ],
)}

The **Drive Out a Snare** action removes one for ${T.snareDriveOutWarriors}
Warriors. This is not the Drive Them Out card, which removes nothing.

Levi has no remnant. A Levi player always plays Drive Them Out.

## The end of the game

The game ends after generation ${FIRST_GAME.generations}, or one generation
after the Covenant is Broken.

1. **Covenant.** If the meter is at ${COVENANT.strength}, every player gains 1
   Glory. At ${COVENANT.judgment}, every player loses 1 Glory. Otherwise nothing.
2. **Snares.** Each Snare you still hold costs ${T.snareGloryPenalty} Glory.
   Glory cannot go below 0.
3. **Most Glory wins.** Ties: highest Loyalty, then most Faith, Warriors and
   Goods combined, then most Championships.

## The six tribes

${FIRST_GAME.tribes.map(tribeSection).join('\n\n')}


## The Crisis cards

${table(['#', 'Card', 'Effect'], crisisRows)}

## Rulings for the table

A table has to settle a few things the app settles on its own. These are the
places where this rulebook and the app differ.

${table(
  ['', 'At the table', 'In the app'],
  TABLE_RULINGS.map((r) => [`**${r.topic}**`, r.table, r.app]),
)}
`;
}
