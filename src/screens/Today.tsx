import { useState } from "react";
import Mascot from "@/ui/Mascot";
import { Key, t } from "@/lib/i18n";
import { recentTotals } from "@/lib/insights";
import { loadMistakes } from "@/lib/mistakes";
import { ALL_LESSONS, lt } from "@/lib/lessons";
import { repertoireById } from "@/lib/repertoire";
import { DAILY_GOAL, Progress } from "@/lib/progress";
import { readJson, writeJson } from "@/lib/store";

/** Where a task sends you. */
export type Go =
  | { to: "analyze" }
  | { to: "mate" }
  | { to: "mistakes" }
  | { to: "puzzles" }
  | { to: "opening"; id: string }
  | { to: "lesson"; id: string };

interface Task {
  id: string;
  title: string;
  why: string;
  go: Go;
  rank: number; // lower comes first
}

const DONE_KEY = "zetje-today";
const LAST_OPENING_KEY = "zetje-opening-last";
const MAX_TASKS = 4;
const today = () => new Date().toISOString().slice(0, 10);
/** "a mate" / "3 mates": the counted word in the current language. */
const count = (word: string, n: number) => t(`w.${word}.${n === 1 ? "one" : "other"}` as Key, { n });

/** A short practice plan for today, from what went wrong in your recent games. */
export function planFor(progress: Progress): { tasks: Task[]; advice: string; totals: ReturnType<typeof recentTotals> } {
  const totals = recentTotals();
  const own = loadMistakes().length;
  const tasks: Task[] = [];
  const g = totals.games;

  const mateWhy = totals.missedMates
    ? t("today.why.missedMates", { mates: count("mate", totals.missedMates), games: count("game", g) })
    : totals.walkedIntoMate
      ? t("today.why.walkedInto", { times: count("times", totals.walkedIntoMate), games: count("game", g) })
      : t("today.why.mate");
  tasks.push({ id: "mate", title: t("today.task.mate"), why: mateWhy, go: { to: "mate" }, rank: totals.missedMates || totals.walkedIntoMate ? 0 : 3 });

  if (own)
    tasks.push({
      id: "mistakes",
      title: t("today.task.mistakes"),
      why: totals.blunders + totals.mistakes
        ? t("today.why.blunders", {
            slips: [totals.blunders && count("blunder", totals.blunders), totals.mistakes && count("mistake", totals.mistakes)].filter(Boolean).join(t("today.and")),
            games: count("game", g),
            waiting: count("waiting", own),
          })
        : t("today.why.ready", { waiting: count("waiting", own) }),
      go: { to: "mistakes" },
      rank: totals.blunders ? 1 : 2,
    });

  const openingId = totals.opening ?? readJson<string | undefined>(LAST_OPENING_KEY, undefined);
  const opening = openingId ? repertoireById(openingId) : undefined;
  if (opening)
    tasks.push({
      id: "opening",
      title: t("today.task.opening", { name: opening.name }),
      why: t(totals.opening ? "today.why.openingPlayed" : "today.why.openingChosen"),
      go: { to: "opening", id: opening.id },
      rank: 2,
    });

  const lesson = ALL_LESSONS.find((l) => !progress.done.includes(l.id));
  if (lesson) tasks.push({ id: "lesson", title: t("today.task.lesson", { title: lt(lesson.title) }), why: t("today.why.lesson"), go: { to: "lesson", id: lesson.id }, rank: 4 });

  tasks.push({ id: "puzzle", title: t("today.task.puzzle"), why: t("today.why.puzzle"), go: { to: "puzzles" }, rank: 5 });

  const picked = tasks.sort((a, b) => a.rank - b.rank).slice(0, MAX_TASKS);
  let advice = t("today.advice.none");
  if (g) {
    if (totals.missedMates) advice = t("today.advice.mates", { mates: count("mate", totals.missedMates) });
    else if (totals.walkedIntoMate) advice = t("today.advice.walkedInto");
    else if (totals.blunders) advice = t("today.advice.blunders", { blunders: count("blunder", totals.blunders) });
    else advice = t("today.advice.good");
  }
  return { tasks: picked, advice, totals };
}

interface Props {
  progress: Progress;
  onGo: (go: Go) => void;
}

/** The start page: what to practise today, and why. */
export default function Today({ progress, onGo }: Props) {
  const { tasks, advice, totals } = planFor(progress);
  const [done, setDone] = useState<string[]>(() => {
    const d = readJson<{ day: string; done: string[] }>(DONE_KEY, { day: "", done: [] });
    return d.day === today() ? d.done : [];
  });
  const start = (task: Task) => {
    const next = done.includes(task.id) ? done : [...done, task.id];
    setDone(next);
    writeJson(DONE_KEY, { day: today(), done: next });
    onGo(task.go);
  };
  const todayXp = progress.today === today() ? progress.todayXp : 0;
  const goal = Math.min(100, (todayXp / DAILY_GOAL) * 100);
  const allDone = tasks.every((x) => done.includes(x.id));

  return (
    <div className="screen today">
      <div className="today-main">
        <div className="today-head">
          <Mascot size={92} mood={allDone ? "cheer" : "happy"} />
          <div>
            <h1>{t("today.title")}</h1>
            <p className="today-advice">{allDone ? t("today.allDone") : advice}</p>
          </div>
        </div>
        <ol className="today-plan">
          {tasks.map((task, i) => (
            <li key={task.id} className={`card today-task ${done.includes(task.id) ? "done" : ""}`}>
              <span className="today-step">
                {done.includes(task.id) ? (
                  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
                ) : (
                  i + 1
                )}
              </span>
              <div className="today-text">
                <b>{task.title}</b>
                <span>{task.why}</span>
              </div>
              <button className={`btn small ${done.includes(task.id) ? "ghost" : "primary"}`} onClick={() => start(task)}>
                {t(done.includes(task.id) ? "today.again" : "today.start")}
              </button>
            </li>
          ))}
        </ol>
      </div>
      <div className="today-side">
        <div className="card today-goal">
          <h3>{t("today.goal")}</h3>
          <div className="today-bar"><span style={{ width: `${goal}%` }} /></div>
          <p className="muted">{t("today.goalText", { n: todayXp, goal: DAILY_GOAL })}</p>
          {progress.streak > 0 && <p className="today-streak">{t("today.streak", { days: count("day", progress.streak) })}</p>}
        </div>
        <div className="card today-games">
          <h3>{t("today.games", { games: count("game", totals.games) })}</h3>
          {totals.games ? (
            <div className="score-row">
              <div><b>{totals.missedMates}</b><span>{t("today.stat.mates")}</span></div>
              <div><b>{totals.blunders}</b><span>{t("today.stat.blunders")}</span></div>
              <div><b>{totals.mistakes}</b><span>{t("today.stat.mistakes")}</span></div>
            </div>
          ) : (
            <p className="muted">{t("today.noGames")}</p>
          )}
          <button className="btn ghost small" onClick={() => onGo({ to: "analyze" })}>{t("today.analyze")}</button>
        </div>
      </div>
    </div>
  );
}
