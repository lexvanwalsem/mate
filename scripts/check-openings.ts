// Checks every repertoire line: all moves legal, and the opening name found on the way matches.
// Usage: npx tsx scripts/check-openings.ts
import { Chess } from "chess.js";
import { REPERTOIRE, repertoireFor } from "../src/lib/repertoire";
import { openings } from "../src/data/openings";

let failed = 0;
for (const o of REPERTOIRE) {
  const game = new Chess();
  let ok = true;
  let named: string | undefined;
  for (const san of o.moves) {
    try {
      game.move(san);
    } catch {
      ok = false;
      console.log(`FAIL ${o.id}: illegal move ${san} after ${game.history().join(" ")}`);
      break;
    }
    named = openings.find((x) => x.fen === game.fen().split(" ")[0])?.name ?? named;
  }
  const nameOk = !!named && repertoireFor(named, o.side)?.id === o.id;
  if (!ok) failed++;
  else if (!nameOk) {
    failed++;
    console.log(`FAIL ${o.id}: the line is named "${named}", expected ${o.name}`);
  } else console.log(`PASS ${o.id}: ${o.moves.length} moves, named "${named}"`);
}
process.exit(failed ? 1 : 0);
