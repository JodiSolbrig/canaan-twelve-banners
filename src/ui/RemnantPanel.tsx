import { currentActor } from '../engine';
import { openingPhase } from '../engine/helpers';
import { remnantOf, snareReckoning, stancesRevealed } from '../engine/snare';
import type { GameState, PlayerAction, RemnantStance } from '../engine/types';
import { HELP } from './helpText';
import { Tip } from './Tip';

type Props = {
  state: GameState;
  onAction: (a: PlayerAction) => void;
};

const STANCE_LABEL: Record<RemnantStance, string> = {
  driveOut: 'Drive Them Out',
  makePeace: 'Make Peace',
};

/**
 * The human player's remnant: who was left in their land, the stance card they
 * play toward it each generation, and the Snares that has cost them so far.
 *
 * Always on screen while the Snare is in play, so the standing cost of earlier
 * choices stays visible; the two stance buttons are live only on the player's
 * own turn in the opening phase, which is when the card goes down.
 */
export function RemnantPanel({ state, onAction }: Props) {
  const tuning = state.tuningSnapshot;
  const human = state.players.find((p) => p.isHuman);
  if (!tuning.snareEnabled || !human) return null;

  const remnant = remnantOf(human);
  if (!remnant) {
    return (
      <div className="remnant-box">
        <div className="remnant-title">No remnant</div>
        <p className="remnant-text">
          Levi received no land, so it has no one to make peace with and never
          takes a Snare. <span className="reference">Joshua 13:14</span>
        </p>
      </div>
    );
  }

  const canDeclare =
    currentActor(state)?.id === human.id && state.phase === openingPhase(state);
  const reckoning = snareReckoning(state, human.id);

  return (
    <div className="remnant-box">
      <div className="remnant-header">
        <Tip text={HELP.snare} wide className="tip-below">
          <div className="remnant-title" style={{ cursor: 'help' }}>
            Your remnant — {remnant.name}
          </div>
        </Tip>
        <span className={`snare-count${human.snares > 0 ? ' held' : ''}`}>
          Snares {human.snares}
        </span>
      </div>
      <p className="remnant-text">
        {remnant.account} <span className="reference">{remnant.reference}</span>
      </p>

      <div className="stance-row" role="group" aria-label="Stance toward your remnant">
        {(['driveOut', 'makePeace'] as const).map((stance) => (
          <Tip
            key={stance}
            wide
            className="tip-below"
            text={
              stance === 'driveOut'
                ? HELP.stanceDriveOut
                : `Take ${tuning.snareTributeGoods} Goods in tribute at the Reveal, and 1 Snare. ${HELP.stanceMakePeace}`
            }
          >
            <button
              type="button"
              className={`btn${human.stance === stance ? ' btn-primary' : ''}`}
              aria-pressed={human.stance === stance}
              disabled={!canDeclare}
              onClick={() => onAction({ type: 'declareStance', stance })}
            >
              {STANCE_LABEL[stance]}
              {stance === 'makePeace' ? ` (+${tuning.snareTributeGoods} Goods)` : ''}
            </button>
          </Tip>
        ))}
        <span className="stance-status">
          {canDeclare
            ? 'Played face down with your Influence.'
            : stancesRevealed(state)
              ? `Revealed: ${STANCE_LABEL[human.stance]}.`
              : `Your card: ${STANCE_LABEL[human.stance]}.`}
        </span>
      </div>

      {human.snares > 0 && (
        <p className="remnant-cost">
          Each Snare costs {tuning.snareOppressionToll} Goods every generation
          under an Oppressor, and {tuning.snareGloryPenalty} Glory at the end of the
          game ({reckoning} as things stand). The Drive Out a Snare action removes
          one for {tuning.snareDriveOutWarriors} Warriors.
        </p>
      )}
    </div>
  );
}
