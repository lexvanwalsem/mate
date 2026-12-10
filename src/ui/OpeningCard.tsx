import { useEffect, useState } from "react";
import { GameAnalysis } from "@/lib/analyze";
import { Side } from "@/lib/stats";
import { openingReport } from "@/lib/openingReport";
import { BookPosition, goodBookMoves, masters } from "@/lib/openingBook";
import { classLabel } from "./classes";
import { t } from "@/lib/i18n";

interface Props {
  a: GameAnalysis;
  side: Side;
  onReview: (position: number) => void;
  onPractise: (openingId: string) => void;
}

/** The opening report: how long the game stayed in theory, who left it, what masters play there, your first slip. */
export default function OpeningCard({ a, side, onReview, onPractise }: Props) {
  const report = openingReport(a, side);
  const [book, setBook] = useState<BookPosition>();
  const fen = report.deviation?.fenBefore;

  useEffect(() => {
    if (!fen) return;
    let live = true;
    masters(fen)
      .then((pos) => live && setBook(pos))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [fen]);

  const usual = book ? goodBookMoves(book).slice(0, 3).map((m) => `${m.san} (${Math.round(m.share * 100)}%)`).join(t("op.or")) : "";
  const focus = report.firstMistake?.pos ?? report.deviation?.pos;

  return (
    <div className="card opening-card">
      <h3>
        {t("op.report")}
        {report.name && <span className="muted opening-name"> {report.name}</span>}
      </h3>
      <p>
        {report.bookPlies > 0 ? t("op.reportUntil", { n: Math.ceil(report.bookPlies / 2) }) : t("op.reportNoBook")}{" "}
        {report.deviation && t(report.deviation.mine ? "op.leftYou" : "op.leftOpp", { san: `${Math.ceil(report.deviation.pos / 2)}${report.deviation.pos % 2 ? "." : "..."} ${report.deviation.san}` })}{" "}
        {usual && t("op.mastersPlay", { moves: usual })}
      </p>
      <p>
        {report.firstMistake
          ? t("op.firstMistake", { n: Math.ceil(report.firstMistake.pos / 2), san: report.firstMistake.san, cls: classLabel(report.firstMistake.cls).toLowerCase() })
          : t("op.cleanOpening")}
      </p>
      <div className="row opening-actions">
        {focus && <button className="btn ghost small" onClick={() => onReview(focus)}>{t("op.showMove")}</button>}
        {report.repertoire && (
          <button className="btn primary small" onClick={() => onPractise(report.repertoire!.id)}>
            {t("op.practiseThis", { name: report.repertoire.name.split(":")[0] })}
          </button>
        )}
      </div>
    </div>
  );
}
