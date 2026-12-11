import type { RemnantDef, TribeId } from '../engine/types';

/**
 * The peoples each tribe left in its land — the temptation behind the Snare.
 *
 * "They shall become thorns in your sides, and their gods shall be a snare to
 * you" (Judges 2:3). Each generation a tribe may make peace with its remnant for
 * tribute; see `src/engine/snare.ts` for what that costs.
 *
 * Two grades of evidence, recorded in `basis` so the difference is never lost:
 *
 * - `judges1` — Judges 1 says in so many words that the tribe did not drive
 *   these people out. Eight tribes.
 * - `allotment` — Judges 1 is silent about the tribe, so the remnant is a place
 *   Joshua allots to it that other texts show in foreign hands. Four tribes.
 *   Reuben and Gad are the thinnest: no text records them sparing a city, so
 *   theirs are the neighbours whose claim on the allotment is best attested.
 *
 * Levi has no entry. It received no territory (Joshua 13:14, 33), so it has no
 * remnant to make peace with and never faces the choice.
 *
 * `account` is a paraphrase, not a quotation, so no translation is being cited.
 * Mirrors `csv/remnants.csv`; `gameData.test.ts` fails if the two drift apart.
 */
export const REMNANTS: RemnantDef[] = [
  {
    tribe: 'Judah',
    name: 'the Canaanites of the plain',
    places: ['The plain'],
    account:
      'Judah took the hill country but could not drive out the people of the plain, because they had chariots of iron.',
    reference: 'Judges 1:19',
    basis: 'judges1',
  },
  {
    tribe: 'Benjamin',
    name: 'the Jebusites of Jerusalem',
    places: ['Jerusalem'],
    account:
      'Benjamin did not drive out the Jebusites, who went on living among them in Jerusalem.',
    reference: 'Judges 1:21',
    basis: 'judges1',
  },
  {
    tribe: 'Manasseh',
    name: 'Megiddo and its sister cities',
    places: ['Beth-shean', 'Taanach', 'Dor', 'Ibleam', 'Megiddo'],
    account:
      'Manasseh did not drive out the people of five cities and their villages; when Israel grew strong it set them to forced labor instead.',
    reference: 'Judges 1:27–28',
    basis: 'judges1',
  },
  {
    tribe: 'Ephraim',
    name: 'the Canaanites of Gezer',
    places: ['Gezer'],
    account:
      'Ephraim did not drive out the Canaanites of Gezer, who went on living among them.',
    reference: 'Judges 1:29',
    basis: 'judges1',
  },
  {
    tribe: 'Zebulun',
    name: 'Kitron and Nahalol',
    places: ['Kitron', 'Nahalol'],
    account:
      'Zebulun did not drive out the people of Kitron or Nahalol; they stayed and were put to forced labor.',
    reference: 'Judges 1:30',
    basis: 'judges1',
  },
  {
    tribe: 'Asher',
    name: 'Acco, Sidon and the coast',
    places: ['Acco', 'Sidon', 'Ahlab', 'Achzib', 'Helbah', 'Aphik', 'Rehob'],
    account:
      'Asher did not drive out the people of seven coastal cities, and so lived among the Canaanites.',
    reference: 'Judges 1:31–32',
    basis: 'judges1',
  },
  {
    tribe: 'Naphtali',
    name: 'Beth-shemesh and Beth-anath',
    places: ['Beth-shemesh', 'Beth-anath'],
    account:
      'Naphtali lived among the Canaanites of Beth-shemesh and Beth-anath and put them to forced labor.',
    reference: 'Judges 1:33',
    basis: 'judges1',
  },
  {
    tribe: 'Dan',
    name: 'the Amorites of Aijalon',
    places: ['Mount Heres', 'Aijalon', 'Shaalbim'],
    account:
      'The Amorites pressed Dan back into the hill country and would not let them come down to the plain.',
    reference: 'Judges 1:34–35',
    basis: 'judges1',
  },
  {
    tribe: 'Issachar',
    name: 'En-dor and the Valley of Jezreel',
    places: ['En-dor', 'Valley of Jezreel'],
    account:
      'En-dor lay within Issachar but was assigned to Manasseh, who could not take it; the Canaanites of the Jezreel plain had chariots of iron.',
    reference: 'Joshua 17:11–12, 16',
    basis: 'allotment',
  },
  {
    tribe: 'Simeon',
    name: 'the Philistines at Ziklag',
    places: ['Ziklag'],
    account:
      'Ziklag was allotted to Simeon, yet in David’s day it was a Philistine town that Achish of Gath could give away.',
    reference: 'Joshua 19:5; 1 Samuel 27:6',
    basis: 'allotment',
  },
  {
    tribe: 'Reuben',
    name: 'Moab on the tableland',
    places: ['Medeba', 'Baal-meon', 'Kiriathaim'],
    account:
      'Medeba, Baal-meon and Kiriathaim were allotted to Reuben, but Moab never gave up its claim to the tableland and King Mesha later held all three.',
    reference: 'Joshua 13:15–19; Mesha Stele',
    basis: 'allotment',
  },
  {
    tribe: 'Gad',
    name: 'the Ammonites of Rabbah',
    places: ['Rabbah'],
    account:
      'Gad’s allotment ran to Aroer, facing Rabbah, but Rabbah remained the Ammonite capital until David’s army took it.',
    reference: 'Joshua 13:25; 2 Samuel 12:26–29',
    basis: 'allotment',
  },
];

/** Lookup by tribe. Levi is absent by design — see the note above. */
export const REMNANT_BY_TRIBE: Partial<Record<TribeId, RemnantDef>> =
  Object.fromEntries(REMNANTS.map((r) => [r.tribe, r]));
