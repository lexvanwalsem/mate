// End-to-end check of Find the mate (needs internet for the Lichess puzzle API): flash mode shows the position, fades the
// pieces, takes the mate from memory and explains a miss; speed mode runs a clock.
// Usage: node scripts/test-mate-drill.mjs <path-to-chrome-or-edge> <absolute-path-to-dist> [screenshot-folder]
import { spawn } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { Chess } from "chess.js";

const [browser, dist, shots] = process.argv.slice(2);
const port = 9441;
const proc = spawn(browser, ["--headless=new", `--remote-debugging-port=${port}`, `--user-data-dir=${mkdtempSync(path.join(tmpdir(), "zetje-mate-"))}`, "--enable-unsafe-extension-debugging", "--no-first-run", "about:blank"], { stdio: "ignore" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const getJson = async (p) => (await fetch(`http://127.0.0.1:${port}${p}`)).json();
let failed = 0;
const expect = (label, ok, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"} ${label} ${detail}`);
  if (!ok) failed++;
};

try {
  for (let i = 0; i < 40; i++) { try { await getJson("/json/version"); break; } catch { await sleep(300); } }
  const bws = new WebSocket((await getJson("/json/version")).webSocketDebuggerUrl);
  await new Promise((r) => (bws.onopen = r));
  const id = await new Promise((res) => { bws.onmessage = (m) => res(JSON.parse(m.data).result.id); bws.send(JSON.stringify({ id: 1, method: "Extensions.loadUnpacked", params: { path: dist } })); });
  const page = await (await fetch(`http://127.0.0.1:${port}/json/new?${encodeURIComponent(`chrome-extension://${id}/index.html`)}`, { method: "PUT" })).json();
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  let n = 0;
  const send = (method, params = {}) => new Promise((res) => {
    const myId = ++n;
    const on = (m) => { const d = JSON.parse(m.data); if (d.id === myId) { ws.removeEventListener("message", on); res(d); } };
    ws.addEventListener("message", on);
    ws.send(JSON.stringify({ id: myId, method, params }));
  });
  const ev = async (expression) => (await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true })).result?.result?.value;
  const shot = async (name) => { if (shots) writeFileSync(path.join(shots, `${name}.png`), Buffer.from((await send("Page.captureScreenshot")).result.data, "base64")); };
  const ua = (await getJson("/json/version"))["User-Agent"].replace("HeadlessChrome", "Chrome");
  await send("Runtime.enable");
  ws.addEventListener("message", (m) => { const d = JSON.parse(m.data); if (d.method === "Runtime.exceptionThrown" || (d.method === "Runtime.consoleAPICalled" && d.params.type === "error")) console.log("PAGE ERROR", JSON.stringify(d.params).slice(0, 500)); });
  await send("Network.setUserAgentOverride", { userAgent: ua });
  await send("Emulation.setDeviceMetricsOverride", { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
  await sleep(1500);
  const text = (sel) => ev(`document.querySelector(${JSON.stringify(sel)})?.innerText ?? ""`);
  const button = (label, scope = "") => ev(`(() => { const b = [...document.querySelectorAll(${JSON.stringify(`${scope} button`)})].find((x) => x.innerText.trim().startsWith(${JSON.stringify(label)})); if (b) b.click(); return !!b; })()`);
  const board = () => ev(`(() => { const b = document.querySelector(".mate-board"); return b && { fen: b.dataset.fen, status: b.dataset.status, hidden: b.classList.contains("pieces-hidden"), flip: !!document.querySelector(".board.flipped, .board[data-orientation='black']") }; })()`);
  const click = async (sq, black) => {
    const r = JSON.parse(await ev(`JSON.stringify(document.querySelector(".mate-board .board").getBoundingClientRect())`));
    let f = sq.charCodeAt(0) - 97, rank = Number(sq[1]);
    if (black) { f = 7 - f; rank = 9 - rank; }
    const x = r.left + ((f + 0.5) / 8) * r.width;
    const y = r.top + ((8 - rank + 0.5) / 8) * r.height;
    await send("Input.dispatchMouseEvent", { type: "mousePressed", x, y, button: "left", buttons: 1, clickCount: 1 });
    await send("Input.dispatchMouseEvent", { type: "mouseReleased", x, y, button: "left", buttons: 0, clickCount: 1 });
    await sleep(150);
  };
  const play = async (m, black) => { await click(m.from, black); await click(m.to, black); };
  const waitStatus = async (want, max = 30000) => {
    const t0 = Date.now();
    while (Date.now() - t0 < max) { const b = await board(); if (b && want.includes(b.status)) return b; await sleep(150); }
    return board();
  };

  await ev(`[...document.querySelectorAll(".nav button")].find((b) => b.innerText.startsWith("Practise")).click()`);
  await sleep(500);
  expect("Practise has a Find the mate switch", await button("Find the mate", ".nav"));
  await sleep(3000);
  if (process.env.DEBUG) console.log("BODY", (await ev(`document.body.innerText`)).replace(/\s+/g, " ").slice(0, 600));
  let b = await waitStatus(["show"]);
  expect("flash mode first shows the position", b?.status === "show" && !b.hidden, JSON.stringify(b));
  expect("with a countdown", /Look well: \d/.test(await text(".task-msg")), JSON.stringify(await text(".task-msg")));
  await shot("mate-1-flash");
  b = await waitStatus(["play"], 8000);
  expect("then the pieces fade and it is your move", b?.status === "play" && b.hidden);
  expect("from memory", /from memory/.test(await text(".task-msg")));
  await sleep(800);
  const op = await ev(`getComputedStyle(document.querySelector(".mate-board .piece")).opacity`);
  expect("the pieces are nearly invisible", Number(op) < 0.2, op);
  await shot("mate-2-hidden");

  // Solve it: find the mate in one with chess.js.
  const g = new Chess(b.fen);
  const black = g.turn() === "b";
  const mate = g.moves({ verbose: true }).find((m) => { const h = new Chess(b.fen); h.move(m); return h.isCheckmate(); });
  expect("the position really has a mate in one", !!mate, b.fen);
  if (mate) await play(mate, black);
  b = await waitStatus(["solved", "show"], 4000);
  expect("the mate is accepted", /Mate!/.test(await text(".task-msg")) || b?.status === "show", JSON.stringify(await text(".task-msg")));

  // Miss the next one on purpose.
  b = await waitStatus(["play"], 12000);
  const g2 = new Chess(b.fen);
  const wrong = g2.moves({ verbose: true }).find((m) => { const h = new Chess(b.fen); h.move(m); return !h.isCheckmate(); });
  await play(wrong, g2.turn() === "b");
  b = await waitStatus(["missed"], 4000);
  const miss = await text(".task-msg");
  expect("a miss shows the mate and a pattern or a tip", b?.status === "missed" && /The mate was .+\./.test(miss) && /(This is a|Tip:)/.test(miss), JSON.stringify(miss));
  expect("and the mating move as an arrow on the board", (await ev(`document.querySelectorAll(".mate-board .arrows .arrow").length`)) > 0);
  await shot("mate-3-missed");
  const fitMiss = await ev(`document.documentElement.scrollHeight - innerHeight`);
  expect("the miss fits the screen", fitMiss <= 0, String(fitMiss));

  // Speed mode: a clock that runs.
  await button("Speed", ".mate-settings");
  await sleep(2500);
  const c1 = await text(".mate-clock");
  await sleep(2200);
  const c2 = await text(".mate-clock");
  expect("speed mode has a running clock", /^\d:\d\d$/.test(c1) && c1 !== c2, `${c1} -> ${c2}`);
  b = await board();
  expect("and the pieces stay visible", b && !b.hidden);
  await shot("mate-4-speed");
  const fit = await ev(`document.documentElement.scrollHeight - innerHeight`);
  expect("the page fits the screen", fit <= 0, String(fit));
} finally {
  proc.kill();
}
console.log(failed ? `${failed} check(s) failed` : "all checks passed");
process.exit(failed ? 1 : 0);
