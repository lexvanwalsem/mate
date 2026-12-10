import { ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { Chess } from "chess.js";
import PlayBoard from "@/ui/PlayBoard";
import TaskCard, { TaskStage } from "@/ui/TaskCard";
import Confetti from "@/ui/Confetti";
import { Arrow } from "@/ui/Board";
import { t } from "@/lib/i18n";
import { lt } from "@/lib/lessons";
import { REPERTOIRE, RepertoireOpening, repertoireById } from "@/lib/repertoire";
import { BookMove, BookPosition, goodBookMoves, masters, openingNameAt } from "@/lib/openingBook";
import { uciMoveParams } from "@/lib/chess";
import { play } from "@/lib/sound";
import { Progress, addXp } from "@/lib/progress";
import { readJson, writeJson } from "@/lib/store";
import { MoveClassification as MC } from "@/types/enums";

const XP_PER_DRILL = 10;
const DRILL_PLIES = 14; // a drill ends after this many half-moves, or when the book runs out
const OPPONENT_MS = 700;
const GREEN = "#22c58b";
const DONE_KEY = "zetje-openings";

type Mode = "learn" | "practise";
type Status = "play" | "wrong" | "right" | "done" | "offline";

/** Plays SAN moves from the start position. */
function replay(sans: string[]) {
  const game = new Chess();
  for (const san of sans) game.move(san);
  return game;
}

const pct = (n: number) => `${Math.round(n * 100)}%`;

/** Masters' moves for a position, loaded on demand. */
function useBook(fen: string, enabled = true) {
  const [state, setState] = useState<{ fen: string; pos?: BookPosition; error?: boolean }>({ fen });
  useEffect(() => {
    if (!enabled) return;
    let live = true;
    setState({ fen });
    masters(fen)
      .then((pos) => live && setState({ fen, pos }))
      .catch(() => live && setState({ fen, error: true }));
    return () => {
      live = false;
    };
  }, [fen, enabled]);
  return state.fen === fen ? state : { fen };
}

/** One row per master move: how often it is played and how it scores for the side to move. */
function BookTable({ pos, error, toMoveWhite, mainSan, onPick, title }: { pos?: BookPosition; error?: boolean; toMoveWhite: boolean; mainSan?: string; onPick?: (m: BookMove) => void; title: string }) {
  return (
    <div className="card book-card">
      <h3>{title}</h3>
      {error && <p className="muted">{t("op.offline")}</p>}
      {!error && !pos && <p className="muted">{t("op.loading")}</p>}
      {pos && pos.moves.length === 0 && <p className="muted">{t("op.noBook")}</p>}
      {pos && pos.moves.length > 0 && (
        <ul className="book-moves">
          {pos.moves.slice(0, 6).map((m) => {
            const win = toMoveWhite ? m.white : m.black;
            const loss = toMoveWhite ? m.black : m.white;
            return (
              <li key={m.uci}>
                <button className={`book-move ${m.san === mainSan ? "main" : ""}`} onClick={() => onPick?.(m)} disabled={!onPick}>
                  <b>{m.san}</b>
                  <span className="book-share">{pct(m.share)}</span>
                  <span className="book-bar" title={t("op.results", { win: pct(win), draw: pct(m.draws), loss: pct(loss) })}>
                    <i className="w" style={{ width: pct(win) }} />
                    <i className="d" style={{ width: pct(m.draws) }} />
                    <i className="l" style={{ width: pct(loss) }} />
                  </span>
                  {m.san === mainSan && <span className="book-tag">{t("op.mainLine")}</span>}
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {pos && pos.total > 0 && <p className="book-foot muted">{t("op.games", { n: pos.total.toLocaleString() })}</p>}
    </div>
  );
}

interface Props {
  pieceSet: string;
  onProgress: (p: Progress) => void;
  /** Open this opening right away (from the opening report of an analysed game). */
  focus?: string;
}

export default function Openings({ pieceSet, onProgress, focus }: Props) {
  const [openingId, setOpeningId] = useState(focus && repertoireById(focus) ? focus : REPERTOIRE[0].id);
  const [mode, setMode] = useState<Mode>(focus ? "practise" : "learn");
  const opening = repertoireById(openingId)!;
  const [done, setDone] = useState<Record<string, number>>(() => readJson(DONE_KEY, {}));

  useEffect(() => {
    if (focus && repertoireById(focus)) {
      setOpeningId(focus);
      setMode("practise");
    }
  }, [focus]);

  const markDone = () => {
    const next = { ...done, [opening.id]: (done[opening.id] ?? 0) + 1 };
    setDone(next);
    writeJson(DONE_KEY, next);
    onProgress(addXp(XP_PER_DRILL));
  };

  const pick = (o: RepertoireOpening) => setOpeningId(o.id);

  return (
    <div className="screen">
      <div className="player openings">
        {mode === "learn" ? (
          <Learn key={opening.id} opening={opening} pieceSet={pieceSet} mode={mode} setMode={setMode} onPick={pick} done={done} />
        ) : (
          <Practise key={opening.id} opening={opening} pieceSet={pieceSet} mode={mode} setMode={setMode} onPick={pick} done={done} onDone={markDone} />
        )}
      </div>
    </div>
  );
}

/** The list of openings and the Learn / Practise switch, shared by both modes. */
function Picker({ opening, mode, setMode, onPick, done }: { opening: RepertoireOpening; mode: Mode; setMode: (m: Mode) => void; onPick: (o: RepertoireOpening) => void; done: Record<string, number> }) {
  return (
    <>
      <div className="op-modes">
        <button className={`chip ${mode === "learn" ? "on" : ""}`} onClick={() => setMode("learn")}>{t("op.learn")}</button>
        <button className={`chip ${mode === "practise" ? "on" : ""}`} onClick={() => setMode("practise")}>{t("op.practise")}</button>
      </div>
      {(["white", "black"] as const).map((side) => (
        <div key={side} className="op-group">
          <span className="picker-label">{t(side === "white" ? "op.asWhite" : "op.asBlack")}</span>
          <div className="chips">
            {REPERTOIRE.filter((o) => o.side === side).map((o) => (
              <button key={o.id} className={`chip ${o.id === opening.id ? "on" : ""}`} onClick={() => onPick(o)}>
                {o.name.split(":")[0].replace(" Defense", "")}
                {done[o.id] ? <span className="op-done">{done[o.id]}</span> : null}
              </button>
            ))}
          </div>
        </div>
      ))}
    </>
  );
}

type ModeProps = { opening: RepertoireOpening; pieceSet: string; mode: Mode; setMode: (m: Mode) => void; onPick: (o: RepertoireOpening) => void; done: Record<string, number> };

/** Learn: walk the main line, see the idea, and what masters play in every position. Any move can be tried. */
function Learn({ opening, pieceSet, mode, setMode, onPick, done }: ModeProps) {
  const [line, setLine] = useState<string[]>([]);
  const game = useMemo(() => replay(line), [line]);
  const fen = game.fen();
  const onMain = line.every((san, i) => opening.moves[i] === san);
  const nextMain = onMain ? opening.moves[line.length] : undefined;
  const book = useBook(fen);
  const name = openingNameAt(fen) ?? (line.length ? undefined : t("op.start"));
  const toMoveWhite = game.turn() === "w";
  const yourTurn = (opening.side === "white") === toMoveWhite;
  const last = game.history({ verbose: true }).at(-1);

  const arrows: Arrow[] = [];
  if (nextMain) {
    const m = new Chess(fen).move(nextMain);
    arrows.push({ from: m.from, to: m.to, color: GREEN });
  }

  const add = (san: string) => setLine([...line, san]);
  const onMove = (uci: string) => {
    const m = new Chess(fen).move(uciMoveParams(uci));
    play(m.captured ? "capture" : "move");
    add(m.san);
  };

  return (
    <>
      <div className="board-col">
        <div className="topbar">
          <span className="topbar-title">{name ?? opening.name}</span>
          <span className="grow" />
          <span className="muted">{t("op.step", { n: Math.min(line.length, opening.moves.length), total: opening.moves.length })}</span>
        </div>
        <PlayBoard fen={fen} orientation={opening.side} pieceSet={pieceSet} onMove={onMove} arrows={arrows} lastMove={last ? { from: last.from, to: last.to } : undefined} />
        <div className="controls op-controls">
          <button onClick={() => setLine([])} aria-label="Start">|&lt;</button>
          <button onClick={() => setLine(line.slice(0, -1))} aria-label="Back">&lt;</button>
          <button onClick={() => nextMain && add(nextMain)} disabled={!nextMain} aria-label="Next">&gt;</button>
          <button onClick={() => setLine(onMain ? opening.moves : opening.moves.slice(0, line.findIndex((s, i) => opening.moves[i] !== s)))} aria-label="End">&gt;|</button>
          {!onMain && <button className="op-back" onClick={() => setLine(opening.moves.slice(0, Math.max(0, line.findIndex((s, i) => opening.moves[i] !== s))))}>{t("op.backToMain")}</button>}
        </div>
      </div>
      <div className="side-col">
        <Picker opening={opening} mode={mode} setMode={setMode} onPick={onPick} done={done} />
        <div className="card op-info">
          <h3>{opening.name} <span className="muted op-eco">{opening.eco}</span></h3>
          <p>{lt(opening.idea)}</p>
          <ul className="op-plans">
            {opening.plans.map((p, i) => <li key={i}>{lt(p)}</li>)}
          </ul>
          <p className="op-watch"><b>{t("op.watch")}</b> {lt(opening.watch)}</p>
        </div>
        <BookTable pos={book.pos} error={book.error} toMoveWhite={toMoveWhite} mainSan={nextMain} onPick={(m) => add(m.san)} title={t(yourTurn ? "op.yourOptions" : "op.theyPlay")} />
      </div>
    </>
  );
}

/**
 * Practise: you play your side. The opponent mostly follows the main line and sometimes picks another popular master
 * move, so you meet what opponents really play. A wrong move stays on the board until you try again.
 */
function Practise({ opening, pieceSet, mode, setMode, onPick, done, onDone }: ModeProps & { onDone: () => void }) {
  const [line, setLine] = useState<string[]>([]);
  const [status, setStatus] = useState<Status>("play");
  const [tried, setTried] = useState<{ san: string; from: string; to: string; fen: string; note: ReactNode }>();
  const [oppNote, setOppNote] = useState<string>();
  const timer = useRef<number>(undefined);
  const game = useMemo(() => replay(line), [line]);
  const fen = game.fen();
  const youWhite = opening.side === "white";
  const yourTurn = (game.turn() === "w") === youWhite;
  const onMain = line.every((san, i) => opening.moves[i] === san);
  const book = useBook(fen);
  const last = game.history({ verbose: true }).at(-1);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  // The opponent's move: the main line two times out of three while you stay on it, otherwise a popular master move.
  useEffect(() => {
    if (yourTurn || (status !== "play" && status !== "right")) return;
    if (!book.pos && !book.error) return;
    if (book.error) {
      setStatus("offline");
      return;
    }
    const options = goodBookMoves(book.pos!);
    if (!options.length || line.length >= DRILL_PLIES) {
      setStatus("done");
      onDone();
      play("success");
      return;
    }
    const main = onMain ? opening.moves[line.length] : undefined;
    let choice = main && options.find((m) => m.san === main) && Math.random() < 0.67 ? options.find((m) => m.san === main)! : undefined;
    if (!choice) {
      const sum = options.reduce((s, m) => s + m.share, 0);
      let r = Math.random() * sum;
      choice = options.find((m) => (r -= m.share) <= 0) ?? options[0];
    }
    const picked = choice;
    timer.current = window.setTimeout(() => {
      const m = new Chess(fen).move(picked.san);
      play(m.captured ? "capture" : "move");
      setOppNote(t(picked.san === main ? "op.oppMain" : "op.oppOther", { san: picked.san, share: pct(picked.share) }));
      setLine([...line, picked.san]);
      setStatus("play");
    }, status === "right" ? OPPONENT_MS + 500 : OPPONENT_MS);
  }, [yourTurn, book.pos, book.error, status, fen]);

  // Your turn ends the drill too when the book has run out.
  useEffect(() => {
    if (!yourTurn || status !== "play" || !book.pos) return;
    if (!goodBookMoves(book.pos).length || line.length >= DRILL_PLIES) {
      setStatus("done");
      onDone();
      play("success");
    }
  }, [yourTurn, status, book.pos]);

  const onMove = (uci: string) => {
    if (!book.pos) return;
    const g = new Chess(fen);
    const m = g.move(uciMoveParams(uci));
    const known = goodBookMoves(book.pos).find((b) => b.san === m.san);
    const main = onMain ? opening.moves[line.length] : undefined;
    const usual = goodBookMoves(book.pos).slice(0, 2).map((b) => `${b.san} (${pct(b.share)})`).join(t("op.or"));
    if (known && (!main || m.san === main)) {
      play(m.captured ? "capture" : "move");
      setTried(undefined);
      setOppNote(undefined);
      setStatus("right");
      setLine([...line, m.san]);
      return;
    }
    play("error");
    const note = known
      ? t("op.otherBook", { san: m.san, share: pct(known.share), name: opening.name.split(":")[0], main: main! })
      : t("op.unknown", { san: m.san, usual });
    setTried({ san: m.san, from: m.from, to: m.to, fen: g.fen(), note });
    setStatus("wrong");
  };

  const restart = () => {
    window.clearTimeout(timer.current);
    setLine([]);
    setTried(undefined);
    setOppNote(undefined);
    setStatus("play");
  };

  const stage: TaskStage = status === "wrong" ? "wrong" : status === "right" || status === "done" ? "right" : "task";
  const nextMain = onMain ? opening.moves[line.length] : undefined;
  const hint = status === "wrong" && book.pos ? goodBookMoves(book.pos).filter((b) => !nextMain || b.san === nextMain).slice(0, 1) : [];
  const arrows: Arrow[] = [];
  if (tried) arrows.push({ from: tried.from, to: tried.to, color: "#e5384f" });
  for (const h of hint) {
    const mv = new Chess(fen).move(h.san);
    arrows.push({ from: mv.from, to: mv.to, color: GREEN });
  }

  let message: ReactNode;
  if (status === "wrong") message = tried?.note;
  else if (status === "right") message = <b>{t("op.good")}</b>;
  else if (status === "done") message = <><b>{t("op.done", { name: opening.name.split(":")[0] })}</b> +{XP_PER_DRILL} XP<span className="task-line">{line.join(" ")}</span></>;
  else if (status === "offline") message = t("op.offline");
  else if (!yourTurn) message = t("op.thinking");
  else if (oppNote) message = oppNote;

  const name = openingNameAt(fen);

  return (
    <>
      {status === "done" && <Confetti />}
      <div className="board-col">
        <div className="topbar">
          <span className="topbar-title">{name ?? opening.name}</span>
          <span className="grow" />
          <span className="muted">{t("op.step", { n: Math.min(line.length, DRILL_PLIES), total: DRILL_PLIES })}</span>
        </div>
        <PlayBoard
          fen={tried?.fen ?? fen}
          orientation={opening.side}
          pieceSet={pieceSet}
          onMove={onMove}
          disabled={status !== "play" || !yourTurn || !book.pos}
          arrows={arrows}
          lastMove={tried ? { from: tried.from, to: tried.to } : last ? { from: last.from, to: last.to } : undefined}
          badge={tried ? { square: tried.to, cls: MC.Miss } : status === "right" && last ? { square: last.to, cls: MC.Best } : undefined}
          effect={tried ? "bad" : status === "right" ? "good" : undefined}
        />
      </div>
      <div className="side-col">
        <Picker opening={opening} mode={mode} setMode={setMode} onPick={onPick} done={done} />
        <TaskCard
          stage={stage}
          mood={status === "done" ? "cheer" : status === "wrong" ? "worried" : !yourTurn ? "thinking" : "happy"}
          title={opening.name.split(":")[0]}
          side={youWhite ? "white" : "black"}
          goal={status === "done" ? t("op.goalDone") : t(yourTurn ? "op.goalYou" : "op.goalWait", { name: opening.name.split(":")[0] })}
          message={message}
        >
          {status === "wrong" && <button className="btn primary small" onClick={() => { setTried(undefined); setStatus("play"); }}>{t("task.tryAgain")}</button>}
          {(status === "done" || status === "offline") && <button className="btn primary small" onClick={restart}>{t("op.again")}</button>}
          {status !== "done" && status !== "wrong" && line.length > 0 && <button className="btn ghost small" onClick={restart}>{t("op.restart")}</button>}
        </TaskCard>
        {(status === "wrong" || status === "done") && book.pos && (
          <BookTable pos={book.pos} toMoveWhite={game.turn() === "w"} mainSan={nextMain} title={t("op.yourOptions")} />
        )}
      </div>
    </>
  );
}

