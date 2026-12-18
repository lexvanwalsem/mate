// What went wrong in your recent games, kept small so the Today page can plan your practice from it.
import { GameAnalysis } from "./analyze";
import { Side, openingName } from "./stats";
import { repertoireFor } from "./repertoire";
import { timeClass } from "./timeControl";
import { MoveClassification as MC } from "@/types/enums";
import { readJson, writeJson } from "./store";

export interface GameInsight {
  key: string; // the game, so a second look at the same game replaces it
  day: string; // YYYY-MM-DD it was analyzed
  side: Side;
  missedMates: number; // you had a forced mate and played something else
  walkedIntoMate: number; // after your move the opponent had a forced mate
  blunders: number;
  mistakes: number;
  opening?: string; // id of the repertoire opening this game was, for your side
  timeClass?: string;
}

const KEY = "zetje-insights";
const MAX = 20;

const mateFor = (mate: number | undefined, white: boolean) => (mate !== undefined && mate !== 0 && mate > 0 === white ? Math.abs(mate) : undefined);

/** Counts what went wrong in your moves of one analyzed game. */
export function insightOf(a: GameAnalysis, side: Side): GameInsight {
  const white = side === "white";
  let missedMates = 0;
  let walkedIntoMate = 0;
  let blunders = 0;
  let mistakes = 0;
  for (let p = 1; p < a.positions.length; p++) {
    const mine = (p % 2 === 1) === white; // move p was played by white when p is odd
    if (!mine) continue;
    const before = a.positions[p - 1].lines[0]?.mate;
    const after = a.positions[p].lines[0]?.mate;
    if (mateFor(before, white) && !mateFor(after, white)) missedMates++;
    if (mateFor(after, !white) && !mateFor(before, !white)) walkedIntoMate++;
    const cls = a.positions[p].moveClassification;
    if (cls === MC.Blunder) blunders++;
    else if (cls === MC.Mistake) mistakes++;
  }
  return {
    key: a.pgn.length + ":" + a.sans.slice(0, 30).join(" "),
    day: new Date().toISOString().slice(0, 10),
    side,
    missedMates,
    walkedIntoMate,
    blunders,
    mistakes,
    opening: repertoireFor(openingName(a), side)?.id,
    timeClass: timeClass(a.headers.TimeControl),
  };
}

export const loadInsights = (): GameInsight[] => readJson<{ items: GameInsight[] }>(KEY, { items: [] }).items;

/** Keeps the insight of an analyzed game, newest first. */
export function saveInsight(a: GameAnalysis, side: Side) {
  const item = insightOf(a, side);
  const rest = loadInsights().filter((i) => i.key !== item.key);
  writeJson(KEY, { items: [item, ...rest].slice(0, MAX) });
}

/** Totals over the last few games. */
export function recentTotals(items = loadInsights(), games = 5) {
  const last = items.slice(0, games);
  const sum = (f: (i: GameInsight) => number) => last.reduce((s, i) => s + f(i), 0);
  const openings = last.map((i) => i.opening).filter((o): o is string => !!o);
  return {
    games: last.length,
    missedMates: sum((i) => i.missedMates),
    walkedIntoMate: sum((i) => i.walkedIntoMate),
    blunders: sum((i) => i.blunders),
    mistakes: sum((i) => i.mistakes),
    opening: openings[0], // the opening of your most recent game that is in the repertoire
  };
}
