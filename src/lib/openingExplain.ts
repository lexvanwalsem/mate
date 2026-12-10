// Why an opening move works, or why it does not: opening principles read from the position, no engine needed.
import { Chess, Square } from "chess.js";
import { Key, t } from "./i18n";

const CENTRE = ["d4", "e4", "d5", "e5"];
const VALUE: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
const piece = (type: string) => t(`piece.${type}` as Key);

export interface MoveWhy {
  text: string;
  /** True when the move breaks an opening principle (flank pawn, early queen, same piece twice, king walk). */
  doubtful: boolean;
}

const SQUARES = Array.from({ length: 64 }, (_, i) => "abcdefgh"[i % 8] + (8 - Math.floor(i / 8)));

/** The squares the piece on `sq` attacks. */
function attacks(g: Chess, sq: string): string[] {
  const p = g.get(sq as Square);
  if (!p) return [];
  return SQUARES.filter((target) => target !== sq && g.attackers(target as Square, p.color).includes(sq as Square));
}

/** Explains `san` played in `fen`, from the opening's point of view. Earlier moves help spot "the same piece twice". */
export function whyOpeningMove(fen: string, san: string, history: string[] = []): MoveWhy {
  const before = new Chess(fen);
  const board = new Chess(fen);
  const m = board.move(san);
  const enemy = m.color === "w" ? "b" : "w";
  const home = m.color === "w" ? "1" : "8";
  const reasons: string[] = [];
  let doubtful = false;
  const hits = attacks(board, m.to);
  const enemyKing = board.findPiece({ type: "k", color: enemy })[0];
  const threatened = (g: Chess, sq: string) => {
    const p = g.get(sq as Square);
    const by = g.attackers(sq as Square, p?.color === "w" ? "b" : "w");
    return !!p && by.length > 0 && (!g.attackers(sq as Square, p.color).length || by.some((a) => VALUE[g.get(a)!.type] < VALUE[p.type]));
  };
  const enemyIn = (sq: string) => board.get(sq as Square)?.color === enemy && board.get(sq as Square)?.type !== "k";
  const chased = hits.find((sq) => enemyIn(sq) && m.piece === "p" && board.get(sq as Square)!.type !== "p");

  if (m.san.startsWith("O-O")) reasons.push(t("op.w.castle"));
  else if (m.captured) {
    const prev = history.at(-1);
    reasons.push(t(prev && prev.includes("x") && prev.endsWith(m.to) ? "op.w.recapture" : "op.w.capture", { piece: piece(m.captured), sq: m.to }));
  } else if ((m.piece === "n" || m.piece === "b") && m.from[1] === home) reasons.push(t("op.w.develop", { piece: piece(m.piece) }));
  else if (m.piece === "p" && "cdef".includes(m.from[0])) {
    const bishopsBefore = before.findPiece({ type: "b", color: m.color }).reduce((n, sq) => n + attacks(before, sq).length, 0);
    const bishopsAfter = board.findPiece({ type: "b", color: m.color }).reduce((n, sq) => n + attacks(board, sq).length, 0);
    if ("de".includes(m.from[0]) && Math.abs(Number(m.to[1]) - Number(m.from[1])) === 2) reasons.push(t("op.w.space"));
    else if (bishopsAfter > bishopsBefore) reasons.push(t("op.w.opensBishop"));
    else reasons.push(t("op.w.support"));
  } else if (m.piece === "p" && chased) {
    reasons.push(t("op.w.chase", { piece: piece(board.get(chased as Square)!.type), sq: chased }));
  } else if (m.piece === "p") {
    const dir = m.color === "w" ? 1 : -1;
    const push = m.to[0] + (Number(m.to[1]) + dir);
    const pushHits = [-1, 1].map((d) => String.fromCharCode(m.to.charCodeAt(0) + d) + (Number(m.to[1]) + 2 * dir)).filter((sq) => /^[a-h][1-8]$/.test(sq) && enemyIn(sq) && board.get(sq as Square)!.type !== "p");
    const bishopHome: Record<string, string> = m.color === "w" ? { g3: "g2", b3: "b2" } : { g6: "g7", b6: "b7" };
    const denied = hits.find((sq) => !board.get(sq as Square) && board.attackers(sq as Square, enemy).some((a) => board.get(a)!.type === "n"));
    if (pushHits.length && !board.get(push as Square)) reasons.push(t("op.w.threat", { push, piece: piece(board.get(pushHits[0] as Square)!.type), sq: pushHits[0] }));
    else if (m.to in bishopHome) reasons.push(t("op.w.fianchetto", { sq: bishopHome[m.to] }));
    else if (denied) reasons.push(t("op.w.deny", { sq: denied }));
    else {
      doubtful = true;
      reasons.push(t("op.w.flank"));
    }
  } else if (m.piece === "q" && m.from[1] === home && history.length < 10) {
    doubtful = true;
    reasons.push(t("op.w.queenEarly"));
  } else if (m.piece === "k") {
    doubtful = true;
    reasons.push(t("op.w.kingMove"));
  } else if (threatened(before, m.from)) {
    reasons.push(t("op.w.safe", { piece: piece(m.piece) }));
  } else if (hits.some((sq) => enemyIn(sq) && board.get(sq as Square)!.type === m.piece)) {
    reasons.push(t("op.w.offerTrade", { piece: piece(m.piece) }));
  } else if (history.some((s, i) => (i % 2) === (history.length % 2) && s.replace(/[+#x]/g, "").slice(-2) === m.from)) {
    doubtful = true;
    reasons.push(t("op.w.twice", { piece: piece(m.piece) }));
  } else reasons.push(t("op.w.moves", { piece: piece(m.piece) }));

  // What it does on the board now.
  if (board.inCheck()) reasons.push(t("op.w.check"));
  const kingAim = enemyKing && hits.find((sq) => enemyIn(sq) && Math.abs(sq.charCodeAt(0) - enemyKing.charCodeAt(0)) <= 1 && Math.abs(Number(sq[1]) - Number(enemyKing[1])) <= 1);
  const targets = hits.filter((sq) => {
    const p = board.get(sq as Square);
    return p && p.color === enemy && p.type !== "k" && (VALUE[p.type] > VALUE[m.piece] || !board.attackers(sq as Square, enemy).length);
  });
  // A pin: the attacked piece shields something bigger on the same line.
  const pinned = hits.filter(enemyIn).find((sq) => {
    if (!"bqr".includes(m.piece) || board.get(sq as Square)!.type === "p") return false;
    const df = Math.sign(sq.charCodeAt(0) - m.to.charCodeAt(0));
    const dr = Math.sign(Number(sq[1]) - Number(m.to[1]));
    let f = sq.charCodeAt(0) + df;
    let r = Number(sq[1]) + dr;
    while (f >= 97 && f <= 104 && r >= 1 && r <= 8) {
      const p = board.get((String.fromCharCode(f) + r) as Square);
      if (p) return p.color === enemy && "kqr".includes(p.type) && VALUE[p.type] > VALUE[board.get(sq as Square)!.type];
      f += df;
      r += dr;
    }
    return false;
  });
  if (pinned) reasons.push(t("op.w.pin", { piece: piece(board.get(pinned as Square)!.type), sq: pinned }));
  else if (chased) {
    // already said
  } else if (targets.length && !board.inCheck()) reasons.push(t("op.w.attack", { piece: piece(board.get(targets[0] as Square)!.type), sq: targets[0] }));
  else if (kingAim && m.piece !== "p") reasons.push(t("op.w.king", { sq: kingAim }));
  else if (hits.some(enemyIn) && m.piece !== "p" && !board.inCheck()) {
    const sq = hits.find(enemyIn)!;
    reasons.push(t("op.w.pressure", { piece: piece(board.get(sq as Square)!.type), sq }));
  } else if (!m.san.startsWith("O-O")) {
    const centre = CENTRE.filter((sq) => hits.includes(sq));
    const king = enemyKing && hits.find((sq) => {
      const p = board.get(sq as Square);
      return p && p.color === enemy && Math.abs(sq.charCodeAt(0) - enemyKing.charCodeAt(0)) <= 1 && Math.abs(Number(sq[1]) - Number(enemyKing[1])) <= 1;
    });
    if (king && m.piece !== "p") reasons.push(t("op.w.king", { sq: king }));
    else if (centre.length && !reasons.includes(t("op.w.space"))) reasons.push(t("op.w.centre", { sq: centre.join(t("op.and")) }));
  }
  const said = reasons[0].includes(":") ? reasons.slice(0, 1) : reasons.slice(0, 2);
  return { text: `${m.san} ${said.join(t("op.and"))}.`, doubtful };
}
