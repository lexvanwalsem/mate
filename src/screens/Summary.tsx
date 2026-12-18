import Mascot from "@/ui/Mascot";
import ClassBadge from "@/ui/ClassBadge";
import PlayerBar from "@/ui/PlayerBar";
import CountUp from "@/ui/CountUp";
import OpeningCard from "@/ui/OpeningCard";
import { exportAnnotatedPgn, saveSummaryImage } from "@/lib/export";
import { CLASS_META, Mood, classLabel } from "@/ui/classes";
import { GameAnalysis } from "@/lib/analyze";
import { CLASS_ORDER, Side, countClasses, formatSeconds, keyMoments, phaseAccuracy, resultFor, timeSummary } from "@/lib/stats";
import { t, Key } from "@/lib/i18n";
import { verdictFor } from "@/lib/commentary";
import { timeClass } from "@/lib/timeControl";

interface Props {
  a: GameAnalysis;
  side: Side;
  sideKnown: boolean;
  onSideChange: (s: Side) => void;
  onReview: (position?: number) => void;
  onBack: () => void;
  onPractiseOpening: (openingId: string) => void;
}

const playerName = (name: string | undefined, fallback: string) => (name && name !== "?" ? name : fallback);

const moodFor = (acc: number): Mood => (acc >= 90 ? "proud" : acc >= 75 ? "happy" : acc >= 55 ? "thinking" : "worried");

export default function Summary({ a, side, sideKnown, onSideChange, onReview, onBack, onPractiseOpening }: Props) {
  const mine = a.accuracy[side];
  const opp = a.accuracy[side === "white" ? "black" : "white"];
  const counts = countClasses(a, side);
  const moments = keyMoments(a, side);
  const elo = a.estimatedElo?.[side];
  const tc = timeClass(a.headers.TimeControl);
  const result = resultFor(a.headers, side);
  const resultText = result === "unknown" ? "" : t(`summary.${result}` as Key);
  const phases = phaseAccuracy(a, side);
  const myTime = timeSummary(a, side);
  const oppTime = timeSummary(a, side === "white" ? "black" : "white");

  return (
    <div className="screen summary">
      <div className="sum-left">
      <div className="card hero">
        <Mascot mood={moodFor(mine)} size={150} />
        <div>
          <div className="hero-sub">
            {t("summary.vs", { white: playerName(a.headers.White, "White"), black: playerName(a.headers.Black, "Black") })} {resultText && <span className={`pill ${result}`}>{resultText}</span>}
          </div>
          <h2>{verdictFor(mine)}</h2>
          <p className="muted hint" style={{ visibility: sideKnown ? "hidden" : "visible" }}>{t("summary.pickSide")}</p>
        </div>
        <div className="players">
          <PlayerBar headers={a.headers} color="white" isYou={sideKnown && side === "white"} onClick={() => onSideChange("white")} />
          <PlayerBar headers={a.headers} color="black" isYou={sideKnown && side === "black"} onClick={() => onSideChange("black")} />
        </div>
      </div>

      <div className="stats">
        <div className="card stat accent">
          <div className="stat-num"><CountUp value={mine} decimals={1} suffix="%" /></div>
          <div className="stat-label">{t("summary.accuracy")}</div>
        </div>
        <div className="card stat">
          <div className="stat-num"><CountUp value={opp} decimals={1} suffix="%" /></div>
          <div className="stat-label">{t("summary.opponent")}</div>
        </div>
        {elo && (
          <div className="card stat">
            <div className="stat-num"><CountUp value={Math.round(elo)} prefix="~" /></div>
            <div className="stat-label">{tc ? t("summary.eloIn", { tc: t(`tc.${tc}` as Key) }) : t("summary.elo")}</div>
          </div>
        )}
      </div>

      <div className="card">
        <h3>{t("summary.moves")}</h3>
        <div className="class-grid">
          {CLASS_ORDER.filter((c) => counts[c] > 0).map((c) => (
            <div key={c} className="class-tile" style={{ background: CLASS_META[c].color }}>
              <span className="class-count">{counts[c]}</span>
              <span className="class-name">{classLabel(c)}</span>
            </div>
          ))}
        </div>
      </div>

      </div>
      <div className="sum-right">
      <div className="card">
        <h3>{t("summary.phases")}</h3>
        <div className="phases">
          {(["opening", "middlegame", "endgame"] as const).map((p) =>
            phases[p] === undefined ? null : (
              <div key={p} className="phase">
                <span>{t(`phase.${p}` as Key)}</span>
                <div className="phase-bar"><div style={{ width: `${phases[p]}%` }} /></div>
                <b>{phases[p]!.toFixed(0)}%</b>
              </div>
            )
          )}
        </div>
      </div>

      <OpeningCard a={a} side={side} onReview={onReview} onPractise={onPractiseOpening} />

      {myTime && (
        <div className="card time-card">
          <h3>{t("summary.time")}</h3>
          <div className="time-grid">
            <div><b>{formatSeconds(myTime.avg)}</b><span>{t("summary.timeYou")}</span></div>
            {oppTime && <div><b>{formatSeconds(oppTime.avg)}</b><span>{t("summary.timeOpp")}</span></div>}
            <button onClick={() => onReview(myTime.slowest.position)}>
              <b>{formatSeconds(myTime.slowest.seconds)}</b><span>{t("summary.slowest", { n: Math.ceil(myTime.slowest.position / 2) })}</span>
            </button>
          </div>
        </div>
      )}

      {moments.length > 0 && (
        <div className="card moments-card">
          <h3>{t("summary.moments")}</h3>
          <ul className="moments">
            {moments.map((m) => (
              <li key={m.position}>
                <button onClick={() => onReview(m.position)}>
                  <ClassBadge cls={m.cls} size={26} />
                  <span>
                    {t("summary.moveN", { n: Math.ceil(m.position / 2), san: a.sans[m.position - 1] })}
                  </span>
                  <span className="muted">{classLabel(m.cls)}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="sum-actions">
        <button className="btn primary big" onClick={() => onReview()}>{t("summary.review")}</button>
        <button className="btn ghost icon" title={t("summary.exportPgn")} aria-label={t("summary.exportPgn")} onClick={() => exportAnnotatedPgn(a, side)}>
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M12 4v11M7 11l5 5 5-5M5 20h14" /></svg>
        </button>
        <button className="btn ghost icon" title={t("summary.shareImage")} aria-label={t("summary.shareImage")} onClick={() => saveSummaryImage(a, side)}>
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><rect x="4" y="5" width="16" height="14" rx="3" /><circle cx="9" cy="10" r="1.6" /><path d="M20 16l-5-4-7 7" /></svg>
        </button>
        <button className="btn ghost" onClick={onBack}>{t("summary.another")}</button>
      </div>
      </div>
    </div>
  );
}
