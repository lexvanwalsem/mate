// Checks what the Today page learns from an analyzed game: missed mates, walking into mate, blunders, the opening.
// Usage: npx tsx scripts/check-insights.ts
import { insightOf, recentTotals } from "../src/lib/insights";
import { GameAnalysis } from "../src/lib/analyze";
import { MoveClassification as MC } from "../src/types/enums";

let failed = 0;
const expect = (label: string, ok: boolean, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"} ${label} ${detail}`);
  if (!ok) failed++;
};

// Five positions, four moves. White has mate in 2 and lets it go (move 1), black replies (move 2),
// white walks into mate in 1 (move 3, a blunder), black does not see it (move 4).
const pos = (mate: number | undefined, cp: number | undefined, cls?: MC) => ({ lines: [{ pv: [], depth: 12, multiPv: 1, mate, cp }], moveClassification: cls });
const a = {
  pgn: "x",
  headers: { TimeControl: "180" },
  sans: ["e4", "e5", "Nf3", "Nc6"],
  positions: [pos(2, undefined), pos(undefined, 50, MC.Mistake), { ...pos(undefined, 40, MC.Good), opening: "Italian Game: Giuoco Piano" }, pos(-1, undefined, MC.Blunder), pos(undefined, -300, MC.Blunder)],
} as unknown as GameAnalysis;

const w = insightOf(a, "white");
expect("white missed one mate", w.missedMates === 1, JSON.stringify(w));
expect("white walked into one mate", w.walkedIntoMate === 1);
expect("one blunder and one mistake for white", w.blunders === 1 && w.mistakes === 1);
expect("the opening is the Italian", w.opening === "italian", String(w.opening));
expect("blitz", w.timeClass === "blitz");
const b = insightOf(a, "black");
expect("black missed its mate in 1, not white's mate in 2", b.missedMates === 1 && b.walkedIntoMate === 0, JSON.stringify(b));
expect("one blunder for black", b.blunders === 1 && b.mistakes === 0);
expect("the Italian is not black's opening", b.opening === undefined);

const totals = recentTotals([w, { ...w, key: "y", missedMates: 2, opening: undefined }], 5);
expect("totals add up", totals.games === 2 && totals.missedMates === 3 && totals.blunders === 2, JSON.stringify(totals));
expect("the most recent repertoire opening", totals.opening === "italian");

console.log(failed ? `${failed} check(s) failed` : "all checks passed");
process.exit(failed ? 1 : 0);
