// Prints the opening explanation of every main-line move, and checks a few sentences that must come out right.
// Usage: npx tsx scripts/check-opening-why.ts [--print]
import { Chess } from "chess.js";
import { REPERTOIRE } from "../src/lib/repertoire";
import { whyOpeningMove } from "../src/lib/openingExplain";

const print = process.argv.includes("--print");
let failed = 0;
for (const o of REPERTOIRE) {
  const g = new Chess();
  const done: string[] = [];
  for (const san of o.moves) {
    const why = whyOpeningMove(g.fen(), san, done);
    if (print) console.log(`${o.id.padEnd(16)} ${why.doubtful ? "?" : " "} ${why.text}`);
    g.move(san);
    done.push(san);
  }
}

const check = (label: string, moves: string, san: string, expect: RegExp, doubtful: boolean) => {
  const g = new Chess();
  const done = moves ? moves.split(" ") : [];
  for (const m of done) g.move(m);
  const why = whyOpeningMove(g.fen(), san, done);
  const ok = expect.test(why.text) && why.doubtful === doubtful;
  console.log(`${ok ? "PASS" : "FAIL"} ${label}: ${why.text}`);
  if (!ok) failed++;
};
check("a knight move develops and hits e5", "e4 e5", "Nf3", /develops the knight and hits the pawn on e5/, false);
check("the Italian bishop aims at f7", "e4 e5 Nf3 Nc6", "Bc4", /develops the bishop and aims at f7/, false);
check("a flank pawn is doubtful", "", "a3", /pawn move on the side/, true);
check("an early queen is doubtful", "e4 e5", "Qh5", /queen out early/, true);
check("castling", "e4 e5 Nf3 Nc6 Bc4 Bc5", "O-O", /castles/, false);
check("the Ruy Lopez bishop hits the knight", "e4 e5 Nf3 Nc6", "Bb5", /pressure on the knight on c6/, false);
check("Bg5 pins the knight", "d4 d5 c4 e6 Nc3 Nf6", "Bg5", /pins the knight on f6/, false);
check("the same piece twice", "e4 e5 Nf3 Nc6", "Ng5", /second time/, true);
process.exit(failed ? 1 : 0);
