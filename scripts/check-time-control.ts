// Checks the time-control classes and that the same play is estimated higher in a faster game.
// Usage: npx tsx scripts/check-time-control.ts
import { timeClass } from "../src/lib/timeControl";
import { computeEstimatedElo } from "../src/engine/estimateElo";
import { PositionEval } from "../src/types/eval";

let failed = 0;
const expect = (label: string, ok: boolean, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"} ${label} ${detail}`);
  if (!ok) failed++;
};

const cases: [string | undefined, string | undefined][] = [
  ["60", "bullet"], ["120+1", "bullet"], ["180", "blitz"], ["180+2", "blitz"], ["300", "blitz"],
  ["600", "rapid"], ["900+10", "rapid"], ["1800", "classical"], ["1/86400", "daily"], ["-", undefined], [undefined, undefined],
];
for (const [tc, want] of cases) expect(`${tc} is ${want}`, timeClass(tc) === want, String(timeClass(tc)));

// 40 moves, every move of both sides loses 40 centipawns.
const positions: PositionEval[] = [];
let cp = 0;
for (let i = 0; i <= 80; i++) {
  positions.push({ lines: [{ pv: [], depth: 10, multiPv: 1, cp }] } as unknown as PositionEval);
  cp += i % 2 === 0 ? -40 : 40;
}
const est = (tc?: string) => computeEstimatedElo(positions, undefined, undefined, tc)!.white;
const bullet = est("60");
const blitz = est("180");
const rapid = est("600");
expect("same play counts for more in bullet than blitz, and blitz than rapid", bullet > blitz && blitz > rapid, `${bullet} > ${blitz} > ${rapid}`);
expect("no time control behaves like rapid", est(undefined) === rapid);
process.exit(failed ? 1 : 0);
