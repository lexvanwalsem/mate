// End-to-end check of the openings (needs internet for the Lichess masters database): learn a line with master
// statistics, practise it against a book opponent, and the opening report on the summary that links to practice.
// Usage: node scripts/test-openings.mjs <path-to-chrome-or-edge> <absolute-path-to-dist> [screenshot-folder]
import { spawn } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const [browser, dist, shots] = process.argv.slice(2);
const profile = mkdtempSync(path.join(tmpdir(), "zetje-openings-"));
const port = 9418;
const proc = spawn(browser, ["--headless=new", `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, "--enable-unsafe-extension-debugging", "--no-first-run", "about:blank"], { stdio: "ignore" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const getJson = async (p) => (await fetch(`http://127.0.0.1:${port}${p}`)).json();
const ITALIAN = '[White "Lex"]\n[Black "Oscar"]\n[Result "*"]\n\n1. e4 e5 2. Nf3 Nc6 3. Bc4 Nf6 4. d3 Bc5 5. h3 d6 6. a3 a6 7. Nc3 h6 *';

let failed = 0;
const expect = (label, ok, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"} ${label} ${detail}`);
  if (!ok) failed++;
};

try {
  for (let i = 0; i < 40; i++) { try { await getJson("/json/version"); break; } catch { await sleep(300); } }
  const ver = await getJson("/json/version");
  const bws = new WebSocket(ver.webSocketDebuggerUrl);
  await new Promise((r) => (bws.onopen = r));
  const loaded = await new Promise((res) => { bws.onmessage = (m) => res(JSON.parse(m.data)); bws.send(JSON.stringify({ id: 1, method: "Extensions.loadUnpacked", params: { path: dist } })); });
  const id = loaded.result.id;
  const page = await (await fetch(`http://127.0.0.1:${port}/json/new?${encodeURIComponent(`chrome-extension://${id}/index.html#pgn=${encodeURIComponent(ITALIAN)}&side=white`)}`, { method: "PUT" })).json();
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
  await send("Runtime.enable");
  const ua = (await getJson("/json/version"))["User-Agent"].replace("HeadlessChrome", "Chrome");
  await send("Network.setUserAgentOverride", { userAgent: ua });
  await send("Emulation.setDeviceMetricsOverride", { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
  const text = (sel) => ev(`document.querySelector(${JSON.stringify(sel)})?.innerText ?? ""`);
  const button = (label, scope = "") => ev(`(() => { const b = [...document.querySelectorAll(${JSON.stringify(`${scope} button`)})].find((x) => x.innerText.trim().startsWith(${JSON.stringify(label)})); if (b) b.click(); return !!b; })()`);
  const click = async (sq) => {
    const r = JSON.parse(await ev(`JSON.stringify(document.querySelector(".board").getBoundingClientRect())`));
    const x = r.left + ((sq.charCodeAt(0) - 97 + 0.5) / 8) * r.width;
    const y = r.top + ((8 - Number(sq[1]) + 0.5) / 8) * r.height;
    await send("Input.dispatchMouseEvent", { type: "mousePressed", x, y, button: "left", buttons: 1, clickCount: 1 });
    await send("Input.dispatchMouseEvent", { type: "mouseReleased", x, y, button: "left", buttons: 0, clickCount: 1 });
    await sleep(200);
  };
  const move = async (from, to) => { await click(from); await click(to); };

  // The opening report on the summary of an Italian game.
  for (let i = 0; i < 120; i++) { if (await ev(`!!document.querySelector(".opening-card")`)) break; await sleep(1000); }
  await sleep(2500);
  const report = await text(".opening-card");
  expect("the summary has an opening report with the opening's name", /Your opening/.test(report) && /Italian Game/.test(report), JSON.stringify(report.slice(0, 120)));
  expect("it says where the game left theory and what masters play there", /left the known lines/.test(report) && /Masters play/.test(report), JSON.stringify(report.slice(0, 260)));
  await shot("openings-1-report");
  expect("it offers to practise the Italian Game", await button("Practise the Italian Game", ".opening-card"));
  await sleep(1500);
  expect("which opens the Openings tab in practice mode", /Play the Italian Game/.test(await text(".card.task")), JSON.stringify(await text(".card.task")));

  // Practise: the right move, a wrong move that stays, try again.
  await move("e2", "e4");
  await sleep(400);
  expect("a book move is accepted", /book move/.test(await text(".task-msg")), JSON.stringify(await text(".task-msg")));
  for (let i = 0; i < 30; i++) { if (/Your opponent (played|tried)/.test(await text(".task-msg"))) break; await sleep(300); }
  const opp = await text(".task-msg");
  expect("the opponent answers with a master move and says how common it is", /Your opponent (played|tried) .+ of master games/.test(opp), JSON.stringify(opp));
  await sleep(1500); // the board waits until the master moves of this position are in
  await move("a2", "a3");
  await sleep(400);
  const wrong = await text(".task-msg");
  expect("a move outside the opening stays on the board, with why and what is usual", /a3 /.test(wrong) && /masters play Nf3/i.test(wrong) && /Nf3 develops the knight/.test(wrong), JSON.stringify(wrong));
  expect("the master moves are shown as a table", (await ev(`document.querySelectorAll(".book-move").length`)) > 0);
  await shot("openings-2-practise-wrong");
  expect("try again is offered", await button("Try again", ".card.task"));

  // Learn: idea, plans, master statistics and the main line step by step.
  await button("Learn", ".op-modes");
  await sleep(300);
  expect("the opening list is out of the way once an opening is chosen", !(await ev(`!!document.querySelector(".op-chooser")`)) && /Italian Game/.test(await text(".op-current")));
  await ev(`document.querySelector(".op-current")?.click()`);
  await sleep(300);
  expect("Change opens the list of openings with their idea", (await ev(`document.querySelectorAll(".op-choice").length`)) === 11, String(await ev(`document.querySelectorAll(".op-choice").length`)));
  await button("Italian Game", ".op-chooser");
  await sleep(300);
  expect("picking one closes the list again", !(await ev(`!!document.querySelector(".op-chooser")`)));
  for (let i = 0; i < 30; i++) { if ((await ev(`document.querySelectorAll(".book-move").length`)) > 0) break; await sleep(300); }
  expect("learn shows the idea, plans and the trap", /Watch out:/.test(await text(".op-info")) && (await ev(`document.querySelectorAll(".op-plans li").length`)) === 3);
  expect("and what masters play from the start position", /e4/.test(await text(".book-card")) && /master games/.test(await text(".book-card")));
  for (let k = 0; k < 5; k++) { await ev(`document.querySelector('.op-controls button[aria-label="Next"]').click()`); await sleep(150); }
  for (let i = 0; i < 30; i++) { if (/Italian/.test(await text(".topbar-title"))) break; await sleep(300); }
  expect("stepping through the main line names the opening on the board", /Italian Game/.test(await text(".topbar-title")), JSON.stringify(await text(".topbar-title")));
  await sleep(1200);
  const why = await text(".op-why");
  expect("learn explains the last move and the next one", /Bc4 develops the bishop/.test(why) || /Next:/.test(why), JSON.stringify(why));
  await shot("openings-3-learn");
  // Off the main line the arrows keep working: play a5 instead of the main move Bc5.
  await move("a7", "a5");
  for (let i = 0; i < 30; i++) { if ((await ev(`document.querySelectorAll(".arrows .arrow").length`)) > 0) break; await sleep(300); }
  expect("off the main line there is still an arrow", (await ev(`document.querySelectorAll(".arrows .arrow").length`)) > 0);
  const off = await text(".op-why");
  expect("and the move is explained as doubtful, with what masters play", /pawn move on the side/.test(off) && /(Masters played .+ most here|engine)/.test(off), JSON.stringify(off));
  await shot("openings-4-off-main");
  const fit = await ev(`document.documentElement.scrollHeight - innerHeight`);
  expect("the page still fits the screen", fit <= 0, String(fit));
} finally {
  proc.kill();
}
console.log(failed ? `${failed} check(s) failed` : "all checks passed");
process.exit(failed ? 1 : 0);
