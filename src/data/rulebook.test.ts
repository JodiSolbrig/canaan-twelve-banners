/**
 * The first-game rulebook is generated, and stays in step with the game.
 *
 * `rulebook/first-game.md` is committed so it can be read on GitHub and printed
 * without running anything. These tests are what make that safe: change a tuning
 * number, a card or a tribe and the suite fails until `npm run export:rulebook`
 * has been run again.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  JUDGE_POWERS,
  renderRulebook,
  RULEBOOK_PATH,
  TABLE_RULINGS,
} from '../../scripts/rulebook.ts';
import { FIRST_GAME } from '../config/firstGame';
import { DEFAULT_TUNING } from '../config/tuning';
import { JUDGE_POWER_WINDOW } from '../engine/judges';
import { TRIBE_BY_ID } from './gameData';
import { OPPRESSORS } from './oppressors';
import { REMNANT_BY_TRIBE } from './remnants';

describe('the first game', () => {
  it('names six distinct tribes that exist', () => {
    expect(new Set(FIRST_GAME.tribes).size).toBe(6);
    for (const tribe of FIRST_GAME.tribes) expect(TRIBE_BY_ID[tribe]).toBeDefined();
  });

  it('runs the full length the engine plays', () => {
    expect(FIRST_GAME.generations).toBe(DEFAULT_TUNING.generations);
  });

  it('seats a table that takes no small-group threshold bonus', () => {
    expect(FIRST_GAME.players).toBeGreaterThan(3);
    expect(FIRST_GAME.players).toBeLessThanOrEqual(FIRST_GAME.tribes.length);
  });

  it('rests every remnant on Judges 1, and includes the one tribe with none', () => {
    const landless = FIRST_GAME.tribes.filter((t) => !REMNANT_BY_TRIBE[t]);
    expect(landless).toEqual(['Levi']);
    for (const tribe of FIRST_GAME.tribes) {
      const remnant = REMNANT_BY_TRIBE[tribe];
      if (remnant) expect(remnant.basis, tribe).toBe('judges1');
    }
  });
});

describe('the rulebook', () => {
  const rendered = renderRulebook();

  it('is committed up to date — run `npm run export:rulebook` if this fails', () => {
    expect(readFileSync(RULEBOOK_PATH, 'utf8')).toBe(rendered);
  });

  it('has no hole where a value failed to render', () => {
    expect(rendered).not.toMatch(/undefined|NaN|\[object Object\]/);
  });

  it('gives a section to each first-game tribe and to no other', () => {
    const sections = [...rendered.matchAll(/^### (\w+)$/gm)].map((m) => m[1]);
    for (const tribe of FIRST_GAME.tribes) expect(sections).toContain(tribe);
    const others = Object.keys(TRIBE_BY_ID).filter(
      (t) => !FIRST_GAME.tribes.includes(t as (typeof FIRST_GAME.tribes)[number]),
    );
    for (const tribe of others) expect(sections).not.toContain(tribe);
  });

  it('says when each Judge power is used exactly as the engine allows it', () => {
    for (const oppressor of OPPRESSORS) {
      expect(JUDGE_POWERS[oppressor.id].window, oppressor.deliverer).toBe(
        JUDGE_POWER_WINDOW[oppressor.id],
      );
    }
  });

  it('lists every Oppressor and its Judge', () => {
    for (const oppressor of OPPRESSORS) {
      expect(rendered).toContain(oppressor.title);
      expect(rendered).toContain(oppressor.deliverer);
    }
  });

  it('keeps table rulings apart from the rules, each with both sides stated', () => {
    expect(TABLE_RULINGS.length).toBeGreaterThan(0);
    for (const ruling of TABLE_RULINGS) {
      expect(ruling.table).not.toBe('');
      expect(ruling.app).not.toBe('');
      expect(rendered).toContain(ruling.topic);
    }
  });
});
