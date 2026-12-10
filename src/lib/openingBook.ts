// Opening knowledge: names from the openings list, and what masters play from the free Lichess masters database.
import { openings } from "@/data/openings";

export interface BookMove {
  uci: string;
  san: string;
  games: number;
  share: number; // part of all games in this position, 0..1
  white: number; // results as parts of this move's games, 0..1
  draws: number;
  black: number;
}

export interface BookPosition {
  total: number;
  moves: BookMove[];
}

/** The name of the opening this exact position belongs to, if it has one. */
export const openingNameAt = (fen: string) => openings.find((o) => o.fen === fen.split(" ")[0])?.name;

const KEY = "mate-book";
const MAX_SAVED = 400;
const memory = new Map<string, BookPosition>();
let saved: Record<string, BookPosition> | undefined;

function load(): Record<string, BookPosition> {
  if (!saved) {
    try {
      saved = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    } catch {
      saved = {};
    }
  }
  return saved!;
}

function remember(key: string, pos: BookPosition) {
  memory.set(key, pos);
  const all = load();
  all[key] = pos;
  const keys = Object.keys(all);
  for (const k of keys.slice(0, Math.max(0, keys.length - MAX_SAVED))) delete all[k];
  try {
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    // storage full or blocked: the memory cache still works this session
  }
}

// One request at a time, so the database is never flooded.
let queue: Promise<unknown> = Promise.resolve();

interface ExplorerMove { uci: string; san: string; white: number; draws: number; black: number }

/** What masters played in this position: moves by popularity, with their share and results. */
export function masters(fen: string): Promise<BookPosition> {
  const key = fen.split(" ").slice(0, 4).join(" ");
  const hit = memory.get(key) ?? load()[key];
  if (hit) return Promise.resolve(hit);
  const run = async (): Promise<BookPosition> => {
    const url = `https://explorer.lichess.ovh/masters?fen=${encodeURIComponent(fen)}&moves=8&topGames=0`;
    let res = await fetch(url);
    if (res.status === 429) {
      await new Promise((r) => setTimeout(r, 1500));
      res = await fetch(url);
    }
    if (!res.ok) throw new Error(`Opening database answered ${res.status}`);
    const j: { white: number; draws: number; black: number; moves: ExplorerMove[] } = await res.json();
    const total = j.white + j.draws + j.black;
    const moves = j.moves.map((m) => {
      const games = m.white + m.draws + m.black;
      return { uci: m.uci, san: m.san, games, share: total ? games / total : 0, white: m.white / (games || 1), draws: m.draws / (games || 1), black: m.black / (games || 1) };
    });
    const pos = { total, moves };
    remember(key, pos);
    return pos;
  };
  const next = queue.then(run, run);
  queue = next.catch(() => undefined);
  return next;
}

/** Book moves worth knowing: played in at least 3% of master games (and at least 20 games). */
export const goodBookMoves = (pos: BookPosition) => pos.moves.filter((m) => m.share >= 0.03 && m.games >= 20);
