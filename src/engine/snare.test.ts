/**
 * The Snare: making peace with the remnant, and what it costs.
 */
import { describe, expect, it } from 'vitest';
import { REMNANT_BY_TRIBE } from '../data/remnants';
import { TRIBE_BY_ID } from '../data/gameData';
import { dispatch } from './index';
import { currentActor } from './helpers';
import { advanceToNextRound, endGame, resolveRound, revealTokens } from './resolve';
import {
  canMakePeace,
  collectOppressionToll,
  declareStance,
  driveOutSnare,
  remnantOf,
  snareReckoning,
  stancesRevealed,
} from './snare';
import {
  carryAllTracks,
  idAt,
  patchPlayer,
  playerOf,
  scenario,
  setResources,
  withOppression,
} from './testSupport';
import type { GameState, TribeId } from './types';

const TRIBUTE = 3;

/** Seat 0 carries every track, so the tribes under test neither win nor lose one. */
const TABLE: TribeId[] = ['Reuben', 'Asher', 'Benjamin', 'Levi'];

function table(opts: Partial<Parameters<typeof scenario>[0]> = {}): GameState {
  return scenario({ tribes: TABLE, crisisId: null, ...opts });
}

/** Put the named seats' stance cards down as Make Peace. */
function makingPeace(state: GameState, ...seats: number[]): GameState {
  return seats.reduce(
    (s, seat) => patchPlayer(s, idAt(s, seat), { stance: 'makePeace' }),
    state,
  );
}

/** Resolve a generation in which every track holds. */
function quietRound(state: GameState): GameState {
  return resolveRound(carryAllTracks(state, idAt(state, 0)));
}

describe('who has a remnant', () => {
  it('gives every landed tribe one and Levi none', () => {
    let s = table();
    expect(canMakePeace(s, idAt(s, 1))).toBe(true);
    expect(canMakePeace(s, idAt(s, 3))).toBe(false);
    expect(remnantOf(playerOf(s, idAt(s, 3)))).toBeNull();
    expect(remnantOf(playerOf(s, idAt(s, 1)))).toBe(REMNANT_BY_TRIBE.Asher);
  });

  it('offers no one the choice when the Snare is switched off', () => {
    const s = table({ tuning: { snareEnabled: false } });
    expect(canMakePeace(s, idAt(s, 1))).toBe(false);
  });
});

describe('declaring a stance', () => {
  it('starts every tribe on Drive Them Out', () => {
    const s = table();
    expect(s.players.every((p) => p.stance === 'driveOut')).toBe(true);
  });

  it('records the stance without writing it to the Chronicle', () => {
    const s = table();
    const result = declareStance(s, idAt(s, 1), 'makePeace');

    expect(result.ok).toBe(true);
    expect(playerOf(result.state, idAt(s, 1)).stance).toBe('makePeace');
    // A log line would turn a face-down card over.
    expect(result.state.log).toEqual(s.log);
  });

  it('does not mutate the state it was given', () => {
    const s = table();
    declareStance(s, idAt(s, 1), 'makePeace');
    expect(playerOf(s, idAt(s, 1)).stance).toBe('driveOut');
  });

  it('refuses Levi, who has no one to make peace with', () => {
    const s = table();
    const result = declareStance(s, idAt(s, 3), 'makePeace');
    expect(result.ok).toBe(false);
    expect(playerOf(result.state, idAt(s, 3)).stance).toBe('driveOut');
  });

  it('refuses once the opening phase has passed', () => {
    const s = table({ phase: 'action' });
    const result = declareStance(s, idAt(s, 1), 'makePeace');
    expect(result.ok).toBe(false);
    expect(playerOf(result.state, idAt(s, 1)).stance).toBe('driveOut');
  });

  it('is declared in the action phase under the printed one-action round', () => {
    const s = table({ phase: 'action', tuning: { freePlacementPhase: false } });
    const result = declareStance(s, idAt(s, 1), 'makePeace');
    expect(result.ok).toBe(true);
  });

  it('leaves the turn open and can be taken back before it ends', () => {
    let s = table();
    const actor = currentActor(s)!.id;

    s = dispatch(s, { type: 'declareStance', stance: 'makePeace' });
    expect(currentActor(s)!.id).toBe(actor);
    expect(playerOf(s, actor).stance).toBe('makePeace');

    s = dispatch(s, { type: 'declareStance', stance: 'driveOut' });
    expect(currentActor(s)!.id).toBe(actor);
    expect(playerOf(s, actor).stance).toBe('driveOut');
  });

  it('is forgotten at the start of the next generation', () => {
    let s = quietRound(makingPeace(table(), 1));
    s = advanceToNextRound(s);
    expect(playerOf(s, idAt(s, 1)).stance).toBe('driveOut');
    // The Snare it bought is not.
    expect(playerOf(s, idAt(s, 1)).snares).toBe(1);
  });
});

describe('the reveal', () => {
  it('keeps stances hidden until Influence turns over', () => {
    const s = makingPeace(table(), 1);
    expect(stancesRevealed(s)).toBe(false);
    expect(stancesRevealed(revealTokens(s))).toBe(true);
  });

  it('names the tribes that made peace', () => {
    const s = revealTokens(makingPeace(table(), 1, 2));
    expect(s.log[0]?.text).toContain('Asher, Benjamin made peace');
  });

  it('says nothing when no one did', () => {
    const s = revealTokens(table());
    expect(s.log[0]?.text).toBe('Influence revealed.');
  });
});

describe('settling the stances', () => {
  it('pays tribute in Goods and hands over a Snare', () => {
    const before = makingPeace(table(), 1);
    const asher = idAt(before, 1);
    const s = quietRound(before);

    expect(playerOf(s, asher).snares).toBe(1);
    expect(playerOf(s, asher).resources.goods).toBe(
      playerOf(before, asher).resources.goods + TRIBUTE,
    );
  });

  it('pays tribute through the one Goods path, so Zebulun’s doubler sees it', () => {
    let before = scenario({ tribes: ['Reuben', 'Zebulun', 'Asher'], crisisId: null });
    before = patchPlayer(makingPeace(before, 1, 2), idAt(before, 1), {
      goodsDoublerArmed: true,
    });
    before = patchPlayer(before, idAt(before, 2), { goodsDoublerArmed: true });
    const s = quietRound(before);

    // Profitable Venture names any source; Rich Harvest names only actions and
    // Championships, so Asher's stays armed and its tribute is not doubled.
    expect(playerOf(s, idAt(s, 1)).resources.goods).toBe(
      playerOf(before, idAt(before, 1)).resources.goods + TRIBUTE * 2,
    );
    expect(playerOf(s, idAt(s, 2)).resources.goods).toBe(
      playerOf(before, idAt(before, 2)).resources.goods + TRIBUTE,
    );
    expect(playerOf(s, idAt(s, 2)).goodsDoublerArmed).toBe(true);
  });

  it('gives nothing to a tribe that drove them out', () => {
    const before = makingPeace(table(), 1);
    const benjamin = idAt(before, 2);
    const s = quietRound(before);

    expect(playerOf(s, benjamin).snares).toBe(0);
    expect(playerOf(s, benjamin).resources.goods).toBe(
      playerOf(before, benjamin).resources.goods,
    );
  });

  it('stacks a Snare for every generation of peace', () => {
    let s = quietRound(makingPeace(table(), 1));
    s = advanceToNextRound(s);
    s = quietRound(makingPeace(s, 1));
    expect(playerOf(s, idAt(s, 1)).snares).toBe(2);
  });

  it('leaves the Covenant alone when one tribe compromises', () => {
    // A faithful generation mends the meter by 1; a lone peacemaker costs nothing.
    const s = quietRound(makingPeace(table({ covenant: 7 }), 1));
    expect(s.covenant).toBe(8);
  });

  it('drops the Covenant when enough tribes compromise together — Bochim', () => {
    const s = quietRound(makingPeace(table({ covenant: 7 }), 1, 2));
    expect(s.covenant).toBe(7);
    expect(s.log.some((e) => e.text.includes('Bochim'))).toBe(true);
  });

  it('reads the Bochim threshold from tuning, and 0 disables it', () => {
    const strict = quietRound(
      makingPeace(table({ covenant: 7, tuning: { bochimThreshold: 1 } }), 1),
    );
    expect(strict.covenant).toBe(7);

    const off = quietRound(
      makingPeace(table({ covenant: 7, tuning: { bochimThreshold: 0 } }), 1, 2),
    );
    expect(off.covenant).toBe(8);
  });

  it('lets Levi’s Intercede stand in the way of Bochim', () => {
    let s = makingPeace(table({ covenant: 7 }), 1, 2);
    s = patchPlayer(s, idAt(s, 3), { covenantProtect: true });
    expect(quietRound(s).covenant).toBe(8);
  });

  it('can be the drop that sells Israel into a hand', () => {
    const trigger = table().tuningSnapshot.oppressionTriggerAt;

    const alone = quietRound(makingPeace(table({ covenant: trigger }), 1));
    expect(alone.oppression).toBeNull();

    const together = quietRound(makingPeace(table({ covenant: trigger }), 1, 2));
    expect(together.covenant).toBe(trigger);
    expect(together.oppression).not.toBeNull();
  });

  it('does nothing at all when the Snare is switched off', () => {
    const before = makingPeace(table({ covenant: 7, tuning: { snareEnabled: false } }), 1, 2);
    const s = quietRound(before);

    expect(s.covenant).toBe(8);
    expect(playerOf(s, idAt(s, 1)).snares).toBe(0);
    expect(playerOf(s, idAt(s, 1)).resources.goods).toBe(
      playerOf(before, idAt(before, 1)).resources.goods,
    );
  });
});

describe('the toll under an Oppressor', () => {
  function snared(snares: number, resources: { goods: number; warriors: number; faith: number }) {
    let s = withOppression(table(), 'midian');
    s = patchPlayer(s, idAt(s, 1), { snares });
    return setResources(s, idAt(s, 1), resources);
  }

  it('takes one Goods for each Snare', () => {
    const s = collectOppressionToll(snared(2, { goods: 5, warriors: 2, faith: 2 }));
    expect(playerOf(s, idAt(s, 1)).resources).toMatchObject({ goods: 3, warriors: 2, faith: 2 });
  });

  it('falls on Warriors once the Goods are gone', () => {
    const s = collectOppressionToll(snared(3, { goods: 1, warriors: 4, faith: 2 }));
    expect(playerOf(s, idAt(s, 1)).resources).toMatchObject({ goods: 0, warriors: 2, faith: 2 });
  });

  it('never takes Faith, even from a tribe with nothing else', () => {
    const s = collectOppressionToll(snared(2, { goods: 0, warriors: 1, faith: 5 }));
    expect(playerOf(s, idAt(s, 1)).resources).toMatchObject({ goods: 0, warriors: 0, faith: 5 });
  });

  it('spares a tribe that holds no Snare', () => {
    const before = snared(2, { goods: 5, warriors: 2, faith: 2 });
    const s = collectOppressionToll(before);
    expect(playerOf(s, idAt(s, 2)).resources).toEqual(playerOf(before, idAt(before, 2)).resources);
  });

  it('is not taken when no Oppressor stands', () => {
    let s = patchPlayer(table(), idAt(table(), 1), { snares: 2 });
    expect(collectOppressionToll(s)).toBe(s);
  });

  it('is collected at the start of each generation, after income', () => {
    let s = snared(1, { goods: 0, warriors: 0, faith: 0 });
    s = { ...s, phase: 'resolve' };
    const income = TRIBE_BY_ID.Asher.income.goods ?? 0;

    s = advanceToNextRound(s);

    // Asher had nothing; its income arrived first, so the toll had Goods to take.
    expect(playerOf(s, idAt(s, 1)).resources.goods).toBe(income - 1);
  });
});

describe('Drive Out a Snare', () => {
  function withSnares(snares: number, warriors: number): GameState {
    let s = table({ phase: 'action' });
    s = patchPlayer(s, idAt(s, 1), { snares });
    return setResources(s, idAt(s, 1), { warriors });
  }

  it('spends Warriors to remove one Snare', () => {
    const before = withSnares(2, 3);
    const result = driveOutSnare(before, idAt(before, 1));

    expect(result.ok).toBe(true);
    expect(playerOf(result.state, idAt(before, 1)).snares).toBe(1);
    expect(playerOf(result.state, idAt(before, 1)).resources.warriors).toBe(
      3 - before.tuningSnapshot.snareDriveOutWarriors,
    );
  });

  it('is refused without a Snare to remove', () => {
    const before = withSnares(0, 5);
    const result = driveOutSnare(before, idAt(before, 1));
    expect(result.ok).toBe(false);
    expect(playerOf(result.state, idAt(before, 1)).resources.warriors).toBe(5);
  });

  it('is refused without the Warriors to do it', () => {
    const before = withSnares(1, 1);
    const result = driveOutSnare(before, idAt(before, 1));
    expect(result.ok).toBe(false);
    expect(playerOf(result.state, idAt(before, 1)).snares).toBe(1);
  });

  it('is a standard action that uses the turn', () => {
    let s = withSnares(1, 2);
    s = { ...s, currentActorIndex: 1 };
    const after = dispatch(s, { type: 'standard', action: 'driveOutSnare' });

    expect(playerOf(after, idAt(s, 1)).snares).toBe(0);
    expect(currentActor(after)!.id).not.toBe(idAt(s, 1));
  });

  it('does not use the turn when it is refused', () => {
    let s = withSnares(0, 2);
    s = { ...s, currentActorIndex: 1 };
    const after = dispatch(s, { type: 'standard', action: 'driveOutSnare' });
    expect(currentActor(after)!.id).toBe(idAt(s, 1));
  });
});

describe('the reckoning at game end', () => {
  /** A finished game with the end-of-game Covenant bonus out of the picture. */
  function finished(tuning = {}): GameState {
    return table({ tuning: { endCovenantBonus: false, ...tuning } });
  }

  it('costs one Glory for each Snare still held', () => {
    let s = finished();
    s = patchPlayer(s, idAt(s, 1), { snares: 2 });
    s = setResources(s, idAt(s, 1), { glory: 7 });

    expect(snareReckoning(s, idAt(s, 1))).toBe(2);
    expect(playerOf(endGame(s), idAt(s, 1)).resources.glory).toBe(5);
  });

  it('cannot take Glory below zero', () => {
    let s = finished();
    s = patchPlayer(s, idAt(s, 1), { snares: 3 });
    s = setResources(s, idAt(s, 1), { glory: 1 });
    expect(playerOf(endGame(s), idAt(s, 1)).resources.glory).toBe(0);
  });

  it('can decide the game', () => {
    let s = finished();
    s = setResources(s, idAt(s, 1), { glory: 6 });
    s = setResources(s, idAt(s, 2), { glory: 5 });
    expect(endGame(s).winners).toEqual([idAt(s, 1)]);

    s = patchPlayer(s, idAt(s, 1), { snares: 2 });
    expect(endGame(s).winners).toEqual([idAt(s, 2)]);
  });

  it('costs nothing when the Snare is switched off', () => {
    let s = finished({ snareEnabled: false });
    s = patchPlayer(s, idAt(s, 1), { snares: 2 });
    s = setResources(s, idAt(s, 1), { glory: 7 });

    expect(snareReckoning(s, idAt(s, 1))).toBe(0);
    expect(playerOf(endGame(s), idAt(s, 1)).resources.glory).toBe(7);
  });
});
