// The time control of a game, from its PGN TimeControl header ("180+2", "600", "1/86400").

export type TimeClass = "bullet" | "blitz" | "rapid" | "classical" | "daily";

/**
 * Lichess' rule: the expected game length is base + 40 x increment seconds.
 * Under 3 minutes is bullet, under 8 blitz, under 25 rapid, the rest classical. "1/86400" style is daily (correspondence).
 */
export function timeClass(tc: string | undefined): TimeClass | undefined {
  if (!tc || tc === "-") return undefined;
  if (tc.includes("/")) return "daily";
  const m = tc.match(/^(\d+)(?:\+(\d+))?$/);
  if (!m) return undefined;
  const length = Number(m[1]) + 40 * Number(m[2] ?? 0);
  if (length < 180) return "bullet";
  if (length < 480) return "blitz";
  if (length < 1500) return "rapid";
  return "classical";
}

/**
 * How heavily a centipawn lost counts towards the rating estimate. Faster games bring more mistakes at the same strength
 * (on chess.com one accuracy point is worth about 128 rating points in 3-minute blitz and about 93 in 10-minute rapid),
 * so the same loss points to a higher rating in a fast game. These factors are our own rough estimate, not measured data.
 */
export const LOSS_WEIGHT: Record<TimeClass, number> = {
  bullet: 0.7,
  blitz: 0.85,
  rapid: 1,
  classical: 1,
  daily: 1,
};
