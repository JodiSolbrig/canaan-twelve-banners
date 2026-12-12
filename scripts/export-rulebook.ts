/**
 * Writes the first-game rulebook to `rulebook/first-game.md`.
 *
 * Run: `npm run export:rulebook`
 *
 * The rendering lives in `rulebook.ts`, which has no side effects so the test
 * suite can call it; this file only does the writing.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { renderRulebook, RULEBOOK_PATH } from './rulebook.ts';

mkdirSync(dirname(RULEBOOK_PATH), { recursive: true });
writeFileSync(RULEBOOK_PATH, renderRulebook());
console.log(`Wrote ${RULEBOOK_PATH}`);
