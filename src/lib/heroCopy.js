/**
 * The words around the Map page's headline number, written for whatever period
 * the brush is set to. Months are "YYYY-MM", so they compare as strings.
 */
import { RULES_MONTH } from '../config/story';
import { fmtMonthFull } from './format';

/**
 * @param {{ change: number, from: string, to: string, policyStart: string, latest: string }} p
 *   `change`: statewide enrollment change from `from` to `to`; `latest`: the newest month of data.
 * @returns {{ phrase: string, body: string }}
 *   `phrase` follows the number ("fewer Texans on SNAP than in May 2023"). It names
 *   the end month unless that is the latest, where "now" is implied.
 *   `body` tells the story since signing only when the period shows all of it,
 *   and otherwise gives just the two dates, which hold for any period.
 */
export function heroCopy({ change, from, to, policyStart, latest }) {
  const direction = change > 0 ? 'more' : 'fewer';
  const when = to === latest ? '' : ` in ${fmtMonthFull(to)}`;
  const signedNote = from === policyStart ? ', when H.R. 1 was signed' : '';
  const phrase = `${direction} Texans on SNAP${when} than in ${fmtMonthFull(from)}${signedNote}`;

  const showsStory = from <= policyStart && to >= RULES_MONTH;
  const body = showsStory
    ? `Losses began three months after signing and broke sharply in ${fmtMonthFull(RULES_MONTH)}.`
    : `H.R. 1 was signed in ${fmtMonthFull(policyStart)}, and Texas's new SNAP rules took effect in ${fmtMonthFull(RULES_MONTH)}.`;

  return { phrase, body };
}
