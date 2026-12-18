// Mate puzzles in bulk for the mate drill, from the free Lichess puzzle batch API (puzzle data is CC0).
import { Chess } from "chess.js";
import { Key, t } from "./i18n";
import { uciMoveParams } from "./chess";

export type MateDepth = 1 | 2 | 3;

export interface MatePuzzle {
  id: string;
  rating: number;
  fen: string; // you are to move
  last?: { from: string; to: string }; // the opponent's move that set it up
  solution: string[]; // uci: your move, their reply, your move...
  themes: string[];
}

const DIFFICULTY = ["easiest", "easier", "normal", "harder", "hardest"] as const;
export type Difficulty = (typeof DIFFICULTY)[number];

interface BatchPuzzle {
  game: { pgn: string };
  puzzle: { id: string; rating: number; solution: string[]; themes: string[] };
}

/** Replays the game to the puzzle position. Undefined when the solution does not fit (then the puzzle is skipped). */
function toPuzzle(b: BatchPuzzle): MatePuzzle | undefined {
  try {
    const game = new Chess();
    game.loadPgn(b.game.pgn);
    const last = game.history({ verbose: true }).at(-1);
    const check = new Chess(game.fen());
    for (const uci of b.puzzle.solution) check.move(uciMoveParams(uci));
    if (!check.isCheckmate()) return undefined;
    return { id: b.puzzle.id, rating: b.puzzle.rating, fen: game.fen(), last: last && { from: last.from, to: last.to }, solution: b.puzzle.solution, themes: b.puzzle.themes };
  } catch {
    return undefined;
  }
}

/** A batch of mate puzzles of one depth. */
export async function fetchMates(depth: MateDepth, difficulty: Difficulty, count = 30): Promise<MatePuzzle[]> {
  const res = await fetch(`https://lichess.org/api/puzzle/batch/mateIn${depth}?nb=${count}&difficulty=${difficulty}`);
  if (!res.ok) throw new Error(`Lichess puzzle API error (${res.status})`);
  const j: { puzzles: BatchPuzzle[] } = await res.json();
  return j.puzzles.map(toPuzzle).filter((p): p is MatePuzzle => !!p);
}

/** The difficulty that fits how well the drill is going: one step up per 5 solved in a row, one down per miss. */
export function difficultyFor(level: number): Difficulty {
  return DIFFICULTY[Math.max(0, Math.min(DIFFICULTY.length - 1, level))];
}

/** Is `uci` right as move `ply` of the solution? Any mate counts on your last move, as on Lichess. */
export function isRight(p: MatePuzzle, fen: string, ply: number, uci: string): boolean {
  if (uci === p.solution[ply]) return true;
  if (ply !== p.solution.length - 1) return false;
  try {
    const g = new Chess(fen);
    g.move(uciMoveParams(uci));
    return g.isCheckmate();
  } catch {
    return false;
  }
}

// Mate patterns Lichess tags, most specific first.
const PATTERNS = [
  "smotheredMate", "backRankMate", "anastasiaMate", "arabianMate", "bodenMate", "doubleBishopMate",
  "dovetailMate", "hookMate", "killBoxMate", "vukovicMate", "balestraMate", "blindSwineMate", "cornerMate",
  "morphysMate", "operaMate", "pillsburysMate", "triangleMate", "epauletteMate", "swallowstailMate",
] as const;

/** The name and the idea of the mate pattern, when Lichess tags one we explain. */
export function patternOf(p: MatePuzzle): { name: string; idea: string } | undefined {
  const tag = PATTERNS.find((x) => p.themes.includes(x));
  if (!tag) return undefined;
  const name = t(`mate.p.${tag}` as Key);
  return name ? { name, idea: t(`mate.i.${tag}` as Key) } : undefined;
}
