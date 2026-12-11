/**
 * Bot placement, and specifically the Banner/Supply split.
 *
 * The bot is the only opponent the balance harness has, so anything it never
 * plays is a rule the harness cannot measure. Supply spent a release in that
 * position — the numbers said the rule was inert when in fact nobody was
 * playing it — hence the coverage here.
 */
import { describe, expect, it } from 'vitest';
import { TRACK_AFFINITY_RESOURCE } from '../engine/helpers';
import {
  idAt,
  patchPlayer,
  playerOf,
  scenario,
  setResources,
  withOppression,
} from '../engine/testSupport';
import type {
  GameState,
  PlacementPlan,
  SpendableResource,
  TrackId,
  TribeId,
} from '../engine/types';
import { currentActor } from '../engine';
import { stepBot } from './botStep';
import { chooseBotAction } from './bots';

const TRACKS: TrackId[] = ['military', 'moral', 'provision'];

/** The plan the seated bot would confirm right now. */
function planFor(state: GameState): PlacementPlan {
  const action = chooseBotAction(state);
  expect(action?.type).toBe('confirmPlacement');
  return action?.type === 'confirmPlacement' ? action.plan : {};
}

/** Tokens in a plan that are Supply — paid with something off-affinity. */
function supplyOn(plan: PlacementPlan, track: TrackId): number {
  const spend = plan[track] ?? {};
  const affinity = TRACK_AFFINITY_RESOURCE[track];
  let n = 0;
  for (const [res, count] of Object.entries(spend)) {
    if (res !== affinity) n += count ?? 0;
  }
  return n;
}

function bannerOn(plan: PlacementPlan, track: TrackId): number {
  return plan[track]?.[TRACK_AFFINITY_RESOURCE[track]] ?? 0;
}

/**
 * A rich Judah bot in seat 1, ready to place. Judah is Military, so Warriors are
 * its Banner resource and Faith and Goods are the only things it can Supply with.
 */
function richBot(resources: Partial<Record<SpendableResource, number>> = {}) {
  const base = scenario({ tribes: ['Levi', 'Judah'], round: 3 });
  const bot = idAt(base, 1);
  return {
    state: setResources(base, bot, {
      warriors: 6,
      faith: 6,
      goods: 6,
      ...resources,
    }),
    bot,
  };
}

describe('bot placement — Banners', () => {
  it('commits its affinity resource to its own track', () => {
    const { state } = richBot();
    const plan = planFor({ ...state, currentActorIndex: 1 });
    expect(bannerOn(plan, 'military')).toBeGreaterThan(0);
  });

  it('places nothing at all when it has nothing to spend', () => {
    const { state } = richBot({ warriors: 0, faith: 0, goods: 0 });
    const plan = planFor({ ...state, currentActorIndex: 1 });
    for (const track of TRACKS) {
      expect(bannerOn(plan, track) + supplyOn(plan, track)).toBe(0);
    }
  });
});

describe('bot placement — Supply', () => {
  it('sends Supply to tracks it did not Banner', () => {
    const { state } = richBot();
    const plan = planFor({ ...state, currentActorIndex: 1 });
    const unbannered = TRACKS.filter((t) => bannerOn(plan, t) === 0);
    expect(unbannered.length).toBeGreaterThan(0);
    for (const track of unbannered) {
      expect(supplyOn(plan, track)).toBe(1);
    }
  });

  it('never sends more than one Supply to a track, because the spoil is flat', () => {
    const { state } = richBot({ warriors: 12, faith: 12, goods: 12 });
    const plan = planFor({ ...state, currentActorIndex: 1 });
    for (const track of TRACKS) {
      expect(supplyOn(plan, track)).toBeLessThanOrEqual(1);
    }
  });

  it('leaves a track it declined to contest without a Banner on it', () => {
    // The Supply pass must not quietly re-open the Championship decision the
    // Banner pass already declined: an unbannered track stays unbannered.
    const { state } = richBot();
    const plan = planFor({ ...state, currentActorIndex: 1 });
    const supplied = TRACKS.filter((t) => supplyOn(plan, t) > 0);
    expect(supplied.length).toBeGreaterThan(0);
    for (const track of supplied) {
      expect(bannerOn(plan, track)).toBe(0);
    }
  });

  it('holds its Faith back for the Cry while Israel is oppressed', () => {
    const { state } = richBot();
    const oppressed = withOppression(
      { ...state, currentActorIndex: 1 },
      'aram',
    );
    const plan = planFor(oppressed);
    // Faith may still fly as a Banner on Moral, which is what it is for. What
    // it may not do is go out as Supply on a track it cannot even win.
    expect(plan.military?.faith ?? 0).toBe(0);
    expect(plan.provision?.faith ?? 0).toBe(0);
  });

  it('keeps a reserve rather than lending its last spare resource', () => {
    // One Faith and one Goods is the reserve exactly, so neither is lendable.
    const { state } = richBot({ warriors: 4, faith: 1, goods: 1 });
    const plan = planFor({ ...state, currentActorIndex: 1 });
    for (const track of TRACKS) {
      expect(supplyOn(plan, track)).toBe(0);
    }
  });

  it('keeps a deeper reserve of its own Banner resource', () => {
    // Judah's Warriors are its Banners. With Faith and Goods gone, the only
    // thing it could Supply with is Warriors, and it holds two back for the
    // next generation rather than lending them to a track it is not contesting.
    const { state } = richBot({ warriors: 2, faith: 0, goods: 0 });
    const plan = planFor({ ...state, currentActorIndex: 1 });
    expect(supplyOn(plan, 'moral')).toBe(0);
    expect(supplyOn(plan, 'provision')).toBe(0);
  });
});

describe('stepBot — free actions must not cost the turn', () => {
  it('lets Issachar study AND still place its Influence', () => {
    // The regression this guards: the stall guard read "same seat still acting"
    // as a stuck bot, discarded the study, and spent the placement on an empty
    // plan. Issachar placed nothing for the rest of the game and won 0 of 107.
    let s = scenario({ tribes: ['Levi', 'Issachar'], round: 3 });
    const bot = idAt(s, 1);
    s = patchPlayer(s, bot, { leaderLevel: 1 });
    s = setResources(s, bot, { faith: 6, warriors: 6, goods: 6 });
    s = { ...s, currentActorIndex: 1 };

    const studied = stepBot(s);
    expect(playerOf(studied, bot).peekedTrack).not.toBeNull();
    // Still Issachar's placement to make.
    expect(studied.phase).toBe('placement');
    expect(currentActor(studied)?.id).toBe(bot);

    const placed = stepBot(studied);
    expect(placed.tokens.filter((t) => t.playerId === bot).length).toBeGreaterThan(0);
  });

  it('lets Zebulun trade AND still take an action', () => {
    let s = scenario({ tribes: ['Levi', 'Zebulun'], phase: 'action', crisisId: null, round: 3 });
    const bot = idAt(s, 1);
    s = patchPlayer(s, bot, { leaderLevel: 1 });
    s = setResources(s, bot, { faith: 4, warriors: 4, goods: 4 });
    s = { ...s, currentActorIndex: 1 };

    const traded = stepBot(s);
    expect(traded.phase).toBe('action');
    expect(currentActor(traded)?.id).toBe(bot);
    // The trade happened rather than being rolled back into a pass.
    expect(playerOf(traded, bot).oncePerRoundUsed['seaTrader']).toBe(true);
  });

  it('still forces a stuck bot along when nothing progresses', () => {
    // A bot with no resources cannot place; the guard must not spin.
    let s = scenario({ tribes: ['Levi', 'Judah'], round: 3 });
    const bot = idAt(s, 1);
    s = setResources(s, bot, { faith: 0, warriors: 0, goods: 0 });
    s = { ...s, currentActorIndex: 1 };

    const after = stepBot(s);
    expect(
      after.phase !== 'placement' || currentActor(after)?.id !== bot,
    ).toBe(true);
  });
});

describe('a refused free action must not spin', () => {
  it('never proposes a Faith leader trade while Micah’s Idol bars it', () => {
    // Zebulun's Sea Trader wants faith -> goods. Under Crisis 7 the engine
    // refuses it, and a refusal never sets the once-per-round flag — so the bot
    // offering it again was an unbounded loop, 300+ dispatches a game.
    let s = scenario({
      tribes: ['Levi', 'Zebulun'],
      phase: 'action',
      crisisId: 7,
      round: 3,
    });
    const bot = idAt(s, 1);
    s = patchPlayer(s, bot, { leaderLevel: 1 });
    s = setResources(s, bot, { faith: 6, goods: 6, warriors: 3 });
    s = { ...s, currentActorIndex: 1 };

    const action = chooseBotAction(s);
    expect(action?.type === 'leaderTrade' && action.from === 'faith').toBe(false);
  });

  it('stepBot forces the turn on when a free action is refused', () => {
    // Belt and braces: even if some future free action is offered and refused,
    // the seat has to move rather than be asked the same question forever.
    let s = scenario({
      tribes: ['Levi', 'Zebulun'],
      phase: 'action',
      crisisId: 7,
      round: 3,
    });
    const bot = idAt(s, 1);
    s = patchPlayer(s, bot, { leaderLevel: 1 });
    s = setResources(s, bot, { faith: 6, goods: 6, warriors: 3 });
    s = { ...s, currentActorIndex: 1 };

    let cur = s;
    for (let i = 0; i < 12; i++) {
      const next = stepBot(cur);
      if (next.phase !== 'action' || currentActor(next)?.id !== bot) {
        cur = next;
        break;
      }
      expect(next).not.toBe(cur);
      cur = next;
    }
    expect(cur.phase !== 'action' || currentActor(cur)?.id !== bot).toBe(true);
  });
});

describe('a bot and its remnant', () => {
  const TABLE: TribeId[] = ['Judah', 'Asher', 'Benjamin', 'Levi'];

  /** A table where every seat is a bot, so whoever is up will act. */
  function botTable(opts: Partial<Parameters<typeof scenario>[0]> = {}): GameState {
    const s = scenario({ tribes: TABLE, crisisId: null, ...opts });
    return { ...s, players: s.players.map((p) => ({ ...p, isHuman: false })) };
  }

  /** Every seat's opening choice, across the generations a game runs for. */
  function openingChoices(build: (round: number) => GameState) {
    const choices: Array<{ state: GameState; tribe: TribeId; type: string }> = [];
    for (let round = 1; round <= 10; round++) {
      const base = build(round);
      base.players.forEach((p, seat) => {
        const state = { ...base, currentActorIndex: seat };
        const action = chooseBotAction(state);
        if (action) choices.push({ state, tribe: p.tribe, type: action.type });
      });
    }
    return choices;
  }

  it('is sometimes tempted to make peace', () => {
    const choices = openingChoices((round) => botTable({ round }));
    expect(choices.some((c) => c.type === 'declareStance')).toBe(true);
  });

  it('puts its stance down AND still places its Influence', () => {
    const tempted = openingChoices((round) => botTable({ round })).find(
      (c) => c.type === 'declareStance',
    )!;
    const actor = currentActor(tempted.state)!.id;

    const declared = stepBot(tempted.state);
    expect(playerOf(declared, actor).stance).toBe('makePeace');
    expect(currentActor(declared)!.id).toBe(actor);

    // The card is down, so the next step is the placement itself.
    expect(chooseBotAction(declared)?.type).toBe('confirmPlacement');
    expect(currentActor(stepBot(declared))?.id).not.toBe(actor);
  });

  it('never is when it has no remnant', () => {
    const choices = openingChoices((round) => botTable({ round }));
    expect(
      choices.filter((c) => c.tribe === 'Levi' && c.type === 'declareStance'),
    ).toEqual([]);
  });

  it('never is under an Oppressor, when the toll would start at once', () => {
    const choices = openingChoices((round) =>
      withOppression(botTable({ round }), 'midian'),
    );
    expect(choices.filter((c) => c.type === 'declareStance')).toEqual([]);
  });

  it('never is when the Snare is switched off', () => {
    const choices = openingChoices((round) =>
      botTable({ round, tuning: { snareEnabled: false } }),
    );
    expect(choices.filter((c) => c.type === 'declareStance')).toEqual([]);
  });

  it('gives the same answer every time it is asked', () => {
    const s = botTable({ round: 3 });
    const first = JSON.stringify(chooseBotAction(s));
    for (let i = 0; i < 20; i++) {
      expect(JSON.stringify(chooseBotAction(s))).toBe(first);
    }
  });

  it('drives a Snare out once an Oppressor is taking its toll', () => {
    let s = withOppression(botTable({ phase: 'action' }), 'midian');
    const bot = idAt(s, 1);
    s = { ...s, currentActorIndex: 1 };
    s = patchPlayer(s, bot, { snares: 1 });
    // No Faith, so crying out is not an option and the Snare is the next concern.
    s = setResources(s, bot, { faith: 0, warriors: 4 });

    expect(chooseBotAction(s)).toEqual({ type: 'standard', action: 'driveOutSnare' });
  });
});
