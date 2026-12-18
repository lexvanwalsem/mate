import { ReactNode, useEffect, useRef, useState } from "react";
import { Chess } from "chess.js";
import PlayBoard from "@/ui/PlayBoard";
import TaskCard, { TaskStage } from "@/ui/TaskCard";
import Confetti from "@/ui/Confetti";
import { Arrow } from "@/ui/Board";
import { t } from "@/lib/i18n";
import { MateDepth, MatePuzzle, difficultyFor, fetchMates, isRight, patternOf } from "@/lib/mateDrill";
import { uciMoveParams } from "@/lib/chess";
import { play } from "@/lib/sound";
import { Progress, addXp } from "@/lib/progress";
import { readJson, writeJson } from "@/lib/store";
import { MoveClassification as MC } from "@/types/enums";

type Mode = "flash" | "speed";
// show: the position is visible (in flash mode, counting down). play: your move. reply: the opponent answers.
// missed: the solution is shown. solved: this one is done. over: the speed round ended.
type Status = "loading" | "show" | "play" | "reply" | "missed" | "solved" | "over" | "error";

const RECORD_KEY = "zetje-mate-drill";
const SPEED_SECONDS = 180;
const FLASH_START = 5000;
const FLASH_MIN = 1500;
const FLASH_MAX = 9000;
const REPLY_MS = 450;
const XP_PER_MATE = 3;
const GREEN = "#22c58b";
const ORANGE = "#ff8a1f";

type Records = Record<string, number>; // "speed-2" -> best score, "flash-1" -> best streak

/** A fast drill on mates: flash shows the position for a moment, speed gives you three minutes. */
export default function MateDrill({ pieceSet, onProgress, chips }: { pieceSet: string; onProgress: (p: Progress) => void; chips: ReactNode }) {
  const [mode, setMode] = useState<Mode>("flash");
  const [depth, setDepth] = useState<MateDepth>(1);
  const [status, setStatus] = useState<Status>("loading");
  const [puzzle, setPuzzle] = useState<MatePuzzle>();
  const [fen, setFen] = useState("");
  const [ply, setPly] = useState(0);
  const [last, setLast] = useState<{ from: string; to: string }>();
  const [hidden, setHidden] = useState(false);
  const [flashMs, setFlashMsState] = useState(FLASH_START);
  const flashRef = useRef(FLASH_START); // timers read the latest value
  const setFlashMs = (ms: number) => {
    flashRef.current = ms;
    setFlashMsState(ms);
  };
  const [countdown, setCountdown] = useState(0);
  const [score, setScore] = useState({ solved: 0, missed: 0, streak: 0 });
  const [timeLeft, setTimeLeft] = useState(SPEED_SECONDS);
  const [records, setRecords] = useState<Records>(() => readJson(RECORD_KEY, {}));
  const [wrongTry, setWrongTry] = useState<{ from: string; to: string }>();
  const queue = useRef<MatePuzzle[]>([]);
  const level = useRef(1); // difficulty step, see difficultyFor
  const timers = useRef<number[]>([]);
  const clock = useRef<number>(undefined);

  const later = (fn: () => void, ms: number) => timers.current.push(window.setTimeout(fn, ms));
  const clearTimers = () => {
    timers.current.forEach((id) => window.clearTimeout(id));
    timers.current = [];
  };
  useEffect(() => () => {
    clearTimers();
    window.clearInterval(clock.current);
  }, []);

  const recordKey = `${mode}-${depth}`;
  const best = records[recordKey] ?? 0;
  const saveRecord = (value: number) => {
    if (value <= best) return;
    const next = { ...records, [recordKey]: value };
    setRecords(next);
    writeJson(RECORD_KEY, next);
  };

  const nextPuzzle = async () => {
    clearTimers();
    setWrongTry(undefined);
    setHidden(false);
    if (queue.current.length < 5) {
      const fill = fetchMates(depth, difficultyFor(level.current)).then((ps) => {
        const seen = new Set(queue.current.map((p) => p.id));
        queue.current.push(...ps.filter((p) => !seen.has(p.id)));
      });
      if (!queue.current.length) {
        setStatus("loading");
        try {
          await fill;
        } catch {
          setStatus("error");
          return;
        }
      } else fill.catch(() => undefined);
    }
    const p = queue.current.shift();
    if (!p) {
      setStatus("error");
      return;
    }
    setPuzzle(p);
    setFen(p.fen);
    setPly(0);
    setLast(p.last);
    if (mode === "flash") {
      const shown = flashRef.current;
      setStatus("show");
      setCountdown(shown);
      const start = Date.now();
      const tick = () => {
        const left = shown - (Date.now() - start);
        if (left <= 0) {
          setHidden(true);
          setCountdown(0);
          setStatus("play");
          return;
        }
        setCountdown(left);
        later(tick, 100);
      };
      later(tick, 100);
    } else setStatus("play");
  };

  // A new setting starts a fresh run.
  const start = () => {
    clearTimers();
    window.clearInterval(clock.current);
    queue.current = [];
    level.current = 1;
    setScore({ solved: 0, missed: 0, streak: 0 });
    setFlashMs(FLASH_START);
    if (mode === "speed") {
      setTimeLeft(SPEED_SECONDS);
      const end = Date.now() + SPEED_SECONDS * 1000;
      clock.current = window.setInterval(() => {
        const left = Math.max(0, Math.round((end - Date.now()) / 1000));
        setTimeLeft(left);
        if (left === 0) {
          window.clearInterval(clock.current);
          clearTimers();
          setHidden(false);
          setStatus("over");
          play("success");
        }
      }, 250);
    }
    nextPuzzle();
  };
  useEffect(start, [mode, depth]);

  // The end of a speed round: keep the record and the XP.
  useEffect(() => {
    if (status !== "over") return;
    saveRecord(score.solved);
    if (score.solved) onProgress(addXp(score.solved * XP_PER_MATE));
  }, [status]);

  const solvedOne = () => {
    play("success");
    setStatus("solved");
    setHidden(false);
    const s = { ...score, solved: score.solved + 1, streak: score.streak + 1 };
    setScore(s);
    if (s.streak % 5 === 0) level.current++;
    if (mode === "flash") {
      saveRecord(s.streak);
      onProgress(addXp(XP_PER_MATE));
      setFlashMs(Math.max(FLASH_MIN, flashMs - 500));
    }
    later(nextPuzzle, mode === "speed" ? 500 : 1300);
  };

  const missedOne = (tried?: { from: string; to: string }) => {
    play("error");
    setWrongTry(tried);
    setHidden(false);
    setStatus("missed");
    setScore({ ...score, missed: score.missed + 1, streak: 0 });
    level.current = Math.max(0, level.current - 1);
    if (mode === "flash") setFlashMs(Math.min(FLASH_MAX, flashMs + 1000));
    else later(nextPuzzle, 1600); // speed keeps going: a short look at the answer, then the next one
  };

  const onMove = (uci: string) => {
    if (!puzzle || status !== "play") return;
    const g = new Chess(fen);
    let m;
    try {
      m = g.move(uciMoveParams(uci));
    } catch {
      return;
    }
    if (!isRight(puzzle, fen, ply, uci)) {
      missedOne({ from: m.from, to: m.to });
      return;
    }
    play(m.captured ? "capture" : "move");
    setFen(g.fen());
    setLast({ from: m.from, to: m.to });
    if (g.isCheckmate() || ply + 1 >= puzzle.solution.length) {
      solvedOne();
      return;
    }
    // The opponent answers, then it is your move again.
    setStatus("reply");
    const reply = puzzle.solution[ply + 1];
    later(() => {
      const r = g.move(uciMoveParams(reply));
      play(r.captured ? "capture" : "move");
      setFen(g.fen());
      setLast({ from: r.from, to: r.to });
      setPly(ply + 2);
      setStatus("play");
    }, REPLY_MS);
  };

  // The whole mating line, from the puzzle's start, as arrows and text.
  const solutionArrows: Arrow[] = [];
  let solutionText = "";
  if (puzzle && (status === "missed" || (status === "over" && wrongTry))) {
    const g = new Chess(puzzle.fen);
    const sans: string[] = [];
    puzzle.solution.forEach((uci, i) => {
      const m = g.move(uciMoveParams(uci));
      sans.push(m.san);
      solutionArrows.push({ from: m.from, to: m.to, color: i % 2 === 0 ? GREEN : ORANGE });
    });
    solutionText = sans.join(" ");
  }
  const pattern = puzzle ? patternOf(puzzle) : undefined;
  const toMove = puzzle ? (new Chess(puzzle.fen).turn() === "w" ? "white" : "black") : "white";

  const stage: TaskStage = status === "missed" ? "wrong" : status === "solved" || status === "over" ? "right" : "task";
  let message: ReactNode = undefined;
  if (status === "show") message = t("mate.memorise", { s: (countdown / 1000).toFixed(1) });
  else if (status === "play" && hidden) message = t("mate.fromMemory");
  else if (status === "reply") message = t("mate.reply");
  else if (status === "solved") message = <b>{t("mate.solved")}</b>;
  else if (status === "missed")
    message = (
      <>
        <b>{t("mate.missed", { line: solutionText })}</b>
        {pattern && <span className="task-line">{t("mate.pattern", { name: pattern.name, idea: pattern.idea })}</span>}
        {!pattern && <span className="task-line">{t("mate.tip")}</span>}
      </>
    );
  else if (status === "over") message = <b>{t("mate.over", { n: score.solved, best: Math.max(best, score.solved) })}</b>;
  else if (status === "error") message = t("puzzle.error");

  const goal =
    status === "over"
      ? t("mate.goalOver")
      : t(depth === 1 ? "mate.goal1" : "mate.goalN", { n: depth, side: t(toMove === "white" ? "puzzle.white" : "puzzle.black") });

  return (
    <>
      {status === "over" && score.solved > 0 && <Confetti />}
      <div className="board-col">
        <div className="topbar">
          <span className="topbar-title">{t("mate.title")}</span>
          <span className="grow" />
          {mode === "speed" ? (
            <span className={`mate-clock ${timeLeft <= 20 ? "low" : ""}`}>{Math.floor(timeLeft / 60)}:{String(timeLeft % 60).padStart(2, "0")}</span>
          ) : (
            <span className="muted">{t("mate.flashFor", { s: (flashMs / 1000).toFixed(1) })}</span>
          )}
        </div>
        <div className={`mate-board ${hidden ? "pieces-hidden" : ""} ${status === "show" ? "flashing" : ""}`} data-fen={fen} data-status={status}>
          {fen && <PlayBoard
            fen={fen}
            orientation={toMove}
            pieceSet={pieceSet}
            onMove={onMove}
            disabled={status !== "play"}
            arrows={solutionArrows}
            lastMove={wrongTry ?? last}
            badge={wrongTry ? { square: wrongTry.to, cls: MC.Miss } : status === "solved" && last ? { square: last.to, cls: MC.Best } : undefined}
            effect={wrongTry ? "bad" : status === "solved" ? "great" : undefined}
          />}
          {status === "show" && <div className="flash-bar" style={{ width: `${(countdown / flashMs) * 100}%` }} />}
        </div>
      </div>
      <div className="side-col mate-side">
        {chips}
        <div className="card mate-settings">
          <div className="op-modes">
            <button className={`chip ${mode === "flash" ? "on" : ""}`} onClick={() => setMode("flash")}>{t("mate.flash")}</button>
            <button className={`chip ${mode === "speed" ? "on" : ""}`} onClick={() => setMode("speed")}>{t("mate.speed")}</button>
          </div>
          <div className="op-modes">
            {([1, 2, 3] as const).map((d) => (
              <button key={d} className={`chip ${depth === d ? "on" : ""}`} onClick={() => setDepth(d)}>{t("mate.in", { n: d })}</button>
            ))}
          </div>
          {score.solved + score.missed === 0 && <p className="muted mate-explain">{t(mode === "flash" ? "mate.flashExplain" : "mate.speedExplain")}</p>}
        </div>
        <TaskCard stage={stage} mood={status === "missed" ? "oops" : status === "solved" || status === "over" ? "cheer" : status === "show" ? "thinking" : "happy"} title={t("mate.title")} side={puzzle ? toMove : undefined} goal={goal} message={message}>
          {status === "missed" && mode === "flash" && <button className="btn primary small" onClick={nextPuzzle}>{t("puzzle.next")}</button>}
          {(status === "over" || status === "error") && <button className="btn primary small" onClick={start}>{t("mate.again")}</button>}
          {status === "play" && hidden && <button className="btn ghost small" onClick={() => setHidden(false)}>{t("mate.peek")}</button>}
        </TaskCard>
        <div className="card score-card">
          <div className="score-row">
          <div><b>{score.solved}</b><span>{t("puzzle.solvedCount")}</span></div>
          <div><b>{mode === "flash" ? score.streak : score.missed}</b><span>{t(mode === "flash" ? "puzzle.streak" : "mate.missedCount")}</span></div>
          <div><b>{best}</b><span>{t(mode === "flash" ? "mate.bestStreak" : "mate.bestRound")}</span></div>
          </div>
        </div>
      </div>
    </>
  );
}

