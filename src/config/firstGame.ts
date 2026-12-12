import type { TribeId } from '../engine/types';

/**
 * The first game: the cut-down setup a new table plays before the full one.
 *
 * It keeps every system that makes the game what it is — Banners and Supply,
 * the Covenant, the Cycle of the Judges, the Snare — and removes what a table
 * has to *learn* before it can start: seven of the thirteen tribes and the two
 * upper leader levels. Length is untouched; the cycle needs all ten generations
 * to turn more than once.
 *
 * This is the single definition. The rulebook (`scripts/rulebook.ts`) is written
 * from it, so the two cannot describe different games.
 */
export const FIRST_GAME = {
  /** Seats. Four is the smallest table that takes no small-group threshold bonus. */
  players: 4,

  /**
   * The six tribes players choose from. Picked to be runnable by hand: no tribe
   * here reads hidden Influence, reorders the Crisis deck, or carries a
   * once-per-game unique action, and every unique action still matters when
   * placement is secret and simultaneous.
   *
   * Two specialists for Provision (Asher, Ephraim), one each for Military
   * (Benjamin) and Moral (Levi), and two all-rounders (Judah, Manasseh). The
   * five landed tribes all have remnants named in Judges 1; Levi shows the
   * no-remnant case.
   */
  tribes: ['Judah', 'Benjamin', 'Levi', 'Asher', 'Manasseh', 'Ephraim'] as TribeId[],

  /** Leaders stop at level I. Levels II and III are left in the box. */
  maxLeaderLevel: 1,

  /** The full length. Must agree with `tuning.generations`. */
  generations: 10,
} as const;
