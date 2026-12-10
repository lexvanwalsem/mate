import { GameAnalysis } from "./analyze";
import { Side, openingName, sideOfPosition } from "./stats";
import { RepertoireOpening, repertoireFor } from "./repertoire";
import { MoveClassification as MC } from "@/types/enums";

export interface OpeningReport {
  name?: string;
  /** Number of half-moves both sides stayed in known opening theory. */
  bookPlies: number;
  /** The first move out of theory, and whose it was. */
  deviation?: { pos: number; mine: boolean; san: string; fenBefore: string };
  /** Your first inaccuracy, mistake, miss or blunder in the opening (the first 12 moves). */
  firstMistake?: { pos: number; san: string; cls: MC };
  /** The opening on the Openings tab that this game belongs to, for the side you played. */
  repertoire?: RepertoireOpening;
}

const SLIPS = [MC.Inaccuracy, MC.Mistake, MC.Miss, MC.Blunder];
const OPENING_PLIES = 24;

export function openingReport(a: GameAnalysis, side: Side): OpeningReport {
  let bookPlies = 0;
  while (bookPlies + 1 < a.positions.length && a.positions[bookPlies + 1].moveClassification === MC.Opening) bookPlies++;
  const devPos = bookPlies + 1;
  const deviation =
    devPos < a.positions.length && devPos <= OPENING_PLIES
      ? { pos: devPos, mine: sideOfPosition(devPos) === side, san: a.sans[devPos - 1], fenBefore: a.fens[devPos - 1] }
      : undefined;
  let firstMistake: OpeningReport["firstMistake"];
  for (let p = 1; p < Math.min(a.positions.length, OPENING_PLIES + 1); p++) {
    const cls = a.positions[p].moveClassification;
    if (cls && sideOfPosition(p) === side && SLIPS.includes(cls)) {
      firstMistake = { pos: p, san: a.sans[p - 1], cls };
      break;
    }
  }
  const name = openingName(a);
  return { name, bookPlies, deviation, firstMistake, repertoire: repertoireFor(name, side) };
}
