/**
 * The Snare — making peace with the peoples left in the land.
 *
 * "…and their gods shall be a snare to you." — Judges 2:3
 *
 * Judges opens with a list of what each tribe failed to finish (1:19–36) and the
 * rebuke that followed at Bochim (2:1–5). This module is that passage as a
 * decision. Every generation, alongside its Influence, each tribe answers its
 * remnant face down:
 *
 * - **Drive Them Out** — the default. Nothing happens.
 * - **Make Peace** — take tribute now, and a **Snare**.
 *
 * The stances turn over with the Influence. What a Snare then costs:
 *
 * 1. **Bochim.** If enough tribes made peace in the same generation, the
 *    Covenant drops for everyone.
 * 2. **The toll.** While an Oppressor stands, every Snare costs its holder
 *    Goods (or Warriors) at the start of each generation.
 * 3. **The reckoning.** Each Snare still held at the end costs Glory.
 *
 * A Snare is not permanent: the Drive Out a Snare action spends Warriors to
 * remove one. Every number is a tuning dial (`snare*`, `bochimThreshold`).
 *
 * Levi has no remnant and so never chooses — see `src/data/remnants.ts`.
 *
 * The choice is hidden only until the Reveal. After that Snares are open
 * information, like every other resource: the compromise in Judges 1 was public,
 * and so was the rebuke.
 */
import { REMNANT_BY_TRIBE } from '../data/remnants';
import { OPPRESSOR_BY_ID } from '../data/oppressors';
import {
  addLog,
  applyCovenantDrop,
  getPlayer,
  grantGoods,
  mutateResources,
  openingPhase,
  updatePlayer,
} from './helpers';
import type {
  GameState,
  PlayerState,
  RemnantDef,
  RemnantStance,
  SpendableResource,
} from './types';

type Outcome = { state: GameState; ok: boolean };

/** The remnant a player's tribe answers for, or null for landless Levi. */
export function remnantOf(player: PlayerState): RemnantDef | null {
  return REMNANT_BY_TRIBE[player.tribe] ?? null;
}

/** Whether this player has a remnant to make peace with at all. */
export function canMakePeace(state: GameState, playerId: string): boolean {
  return (
    state.tuningSnapshot.snareEnabled &&
    remnantOf(getPlayer(state, playerId)) !== null
  );
}

/**
 * Whether stances are face up. They turn over with the Influence, so until then
 * the UI must not show anyone's but the viewer's own.
 */
export function stancesRevealed(state: GameState): boolean {
  return (
    state.phase === 'preResolve' ||
    state.phase === 'resolve' ||
    state.phase === 'gameEnd'
  );
}

/** Players whose stance this generation is Make Peace. */
function peacemakers(state: GameState): PlayerState[] {
  return state.players.filter((p) => p.stance === 'makePeace');
}

/**
 * Set a player's stance for the generation.
 *
 * Legal only in the opening phase — the stance is played with Influence, and
 * the opening phase is where Influence is first committed under either round
 * structure. It is deliberately silent on success: the card is face down, and a
 * Chronicle line would turn it over.
 */
export function declareStance(
  state: GameState,
  playerId: string,
  stance: RemnantStance,
): Outcome {
  if (state.phase !== openingPhase(state)) {
    return {
      state: addLog(state, 'A stance is declared when Influence is placed.', 'bad'),
      ok: false,
    };
  }
  if (stance === 'makePeace' && !canMakePeace(state, playerId)) {
    const p = getPlayer(state, playerId);
    return {
      state: addLog(state, `${p.tribe} has no one to make peace with.`, 'bad'),
      ok: false,
    };
  }
  return {
    state: updatePlayer(state, playerId, (p) => ({ ...p, stance })),
    ok: true,
  };
}

/** Announce the stances as they turn face up. Called from the Reveal. */
export function revealStances(state: GameState): GameState {
  const names = peacemakers(state).map((p) => p.tribe);
  if (names.length === 0) return state;
  return addLog(
    state,
    `${names.join(', ')} made peace with the inhabitants of the land.`,
    'crisis',
  );
}

/**
 * Settle the generation's stances: pay tribute, hand out Snares, and apply the
 * rebuke at Bochim if enough tribes compromised together.
 *
 * Runs during resolution, after the tracks have moved the Covenant, so Bochim
 * lands as its own visible drop rather than being folded into the track result.
 */
export function settleStances(state: GameState): GameState {
  const tuning = state.tuningSnapshot;
  const made = peacemakers(state);
  if (!tuning.snareEnabled || made.length === 0) return state;

  let s = state;
  for (const p of made) {
    const remnant = remnantOf(p);
    if (!remnant) continue;
    s = updatePlayer(s, p.id, (pl) => ({ ...pl, snares: pl.snares + 1 }));
    // Through `grantGoods` like every other gain, so Zebulun's "any source"
    // doubler sees tribute too.
    s = grantGoods(s, p.id, tuning.snareTributeGoods, 'tribute');
    s = addLog(
      s,
      `${p.tribe} takes tribute from ${remnant.name} (+${tuning.snareTributeGoods} Goods) ` +
        `and a Snare — ${p.snares + 1} held. ${remnant.reference}.`,
      'bad',
    );
  }

  if (tuning.bochimThreshold > 0 && made.length >= tuning.bochimThreshold) {
    s = applyCovenantDrop(
      s,
      1,
      `Bochim — ${made.length} tribes made peace with the inhabitants`,
    );
  }
  return s;
}

/**
 * What an Oppressor's toll is paid in, in order: Goods, and Warriors once the
 * Goods are gone. Never Faith — an oppressor plunders harvests and disarms men
 * (Judges 6:3–6; 1 Samuel 13:19–22), and leaving Faith alone keeps a snared
 * tribe able to cry out, which is the only way the toll ever ends.
 */
const TOLL_ORDER: SpendableResource[] = ['goods', 'warriors'];

const RESOURCE_NAME: Record<SpendableResource, string> = {
  faith: 'Faith',
  warriors: 'Warriors',
  goods: 'Goods',
};

/**
 * The toll an Oppressor takes from every tribe holding Snares, at the start of
 * each generation it stands.
 *
 * A tribe that cannot pay in full pays what it has — the Oppressor cannot take
 * what is not there.
 */
export function collectOppressionToll(state: GameState): GameState {
  const tuning = state.tuningSnapshot;
  if (!tuning.snareEnabled || !state.oppression) return state;
  const oppressor = OPPRESSOR_BY_ID[state.oppression.oppressorId];

  let s = state;
  for (const { id } of state.players) {
    const player = getPlayer(s, id);
    let owed = player.snares * tuning.snareOppressionToll;
    const paid: string[] = [];
    const delta: Partial<Record<SpendableResource, number>> = {};

    for (const resource of TOLL_ORDER) {
      const take = Math.min(owed, player.resources[resource]);
      if (take <= 0) continue;
      delta[resource] = -take;
      paid.push(`${take} ${RESOURCE_NAME[resource]}`);
      owed -= take;
    }

    if (paid.length === 0) continue;
    s = updatePlayer(s, id, (p) => ({
      ...p,
      resources: mutateResources(p.resources, delta),
    }));
    s = addLog(
      s,
      `${player.tribe}'s Snares are thorns in its side — ` +
        `${paid.join(' and ')} lost to ${oppressor.name}.`,
      'bad',
    );
  }
  return s;
}

/**
 * The Drive Out a Snare action: spend Warriors, remove one Snare.
 *
 * Distinct from the Drive Them Out *stance*, which only declines this
 * generation's tribute. This is the conquest finished late, and it costs what
 * the stance would not have.
 *
 * "You shall drive out the Canaanites, though they have chariots of iron."
 * — Joshua 17:18
 */
export function driveOutSnare(state: GameState, playerId: string): Outcome {
  const p = getPlayer(state, playerId);
  const cost = state.tuningSnapshot.snareDriveOutWarriors;

  if (p.snares < 1) {
    return {
      state: addLog(state, `${p.tribe} holds no Snare to drive out.`, 'bad'),
      ok: false,
    };
  }
  if (p.resources.warriors < cost) {
    return {
      state: addLog(state, `Driving out a Snare takes ${cost} Warriors.`, 'bad'),
      ok: false,
    };
  }

  const left = p.snares - 1;
  let s = updatePlayer(state, playerId, (pl) => ({
    ...pl,
    snares: left,
    resources: mutateResources(pl.resources, { warriors: -cost }),
  }));
  s = addLog(
    s,
    `${p.tribe} drives out ${remnantOf(p)?.name ?? 'the inhabitants'} ` +
      `(${cost} Warriors) — ${left} Snare${left === 1 ? '' : 's'} left.`,
    'good',
  );
  return { state: s, ok: true };
}

/** Glory a player's remaining Snares will cost at the end of the game. */
export function snareReckoning(state: GameState, playerId: string): number {
  const tuning = state.tuningSnapshot;
  if (!tuning.snareEnabled) return 0;
  return getPlayer(state, playerId).snares * tuning.snareGloryPenalty;
}

/** End of game: every Snare still held is paid for in Glory. */
export function reckonSnares(state: GameState): GameState {
  let s = state;
  for (const { id } of state.players) {
    const cost = snareReckoning(s, id);
    if (cost <= 0) continue;
    const p = getPlayer(s, id);
    // Glory cannot go below zero; report what was actually lost.
    const lost = Math.min(cost, p.resources.glory);
    s = updatePlayer(s, id, (pl) => ({
      ...pl,
      resources: mutateResources(pl.resources, { glory: -cost }),
    }));
    const held = `${p.snares} Snare${p.snares === 1 ? '' : 's'}`;
    s = addLog(
      s,
      lost > 0
        ? `${p.tribe} ends with ${held} — −${lost} Glory.`
        : `${p.tribe} ends with ${held}, and no Glory left to lose.`,
      'bad',
    );
  }
  return s;
}
