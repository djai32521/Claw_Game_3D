/* 3D 인형뽑기 — UI, 세션, 리더보드, Gemini(인형 기계 생성 · 플레이 분석)
 * 서버 없이 브라우저에서 Gemini REST API를 직접 호출합니다(BYOK, 키는 localStorage에만). */
import { ClawGame, PALETTE, KINDS, POINTS } from "./game.js";
import { CREDITS, DEFAULT_MACHINE, DEMO_MACHINE, DEMO_THEME, DEMO_RECAP, DEMO_BOARD } from "./data.js";

const $ = (s) => document.querySelector(s);
const API = "https://generativelanguage.googleapis.com/v1beta/models/";
const MODELS = ["gemini-4-neon", "gemini-4-carbon", "gemini-helium"];
const Q = new URLSearchParams(location.search);
const DEMO = Q.has("demo");
const LS = (k, d) => { try { return JSON.parse(localStorage.getItem("cg." + k)) ?? d; } catch { return d; } };
const save = (k, v) => localStorage.setItem("cg." + k, JSON.stringify(v));
const state = {
  lang: Q.get("lang") || localStorage.getItem("cg.lang") || "ko",
  key: localStorage.getItem("cg.key") || "", model: localStorage.getItem("cg.model") || "gemini-4-neon",
  machine: LS("machine", null), ai: LS("ai", false), board: LS("board", []), recap: null, last: null, seed: 1,
};
if (DEMO) { state.machine = DEMO_MACHINE; state.ai = true; if (!state.board.length) state.board = DEMO_BOARD.slice(); }
if (!state.machine) state.machine = DEFAULT_MACHINE;
const t = (k) => I18N[state.lang][k] ?? k;
const L = (o) => (o == null ? "" : typeof o === "string" ? o : o[state.lang] ?? o.ko ?? o.en ?? "");
const esc = (s = "") => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
function toast(msg) { const el = $("#toast"); el.textContent = msg; el.classList.add("on"); clearTimeout(toast.h); toast.h = setTimeout(() => el.classList.remove("on"), 2600); }
const resolved = () => { const m = state.machine; return { name: L(m.name), tagline: L(m.tagline), prizes: m.prizes.map((p) => ({ ...p, name: L(p.name), line: L(p.line) })) }; };

/* ---------- Gemini ---------- */
async function gemini(text, schema, temperature = 1) {
  if (!state.key) throw new Error(t("needKey"));
  const body = { contents: [{ role: "user", parts: [{ text }] }], generationConfig: { temperature } };
  if (schema) Object.assign(body.generationConfig, { responseMimeType: "application/json", responseSchema: schema });
  const r = await fetch(API + encodeURIComponent(state.model) + ":generateContent", {
    method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": state.key }, body: JSON.stringify(body),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error?.message || r.statusText);
  const out = j.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("") || "";
  return schema ? JSON.parse(out) : out;
}
const S = (description) => ({ type: "STRING", description });
const MACHINE_SCHEMA = {
  type: "OBJECT",
  properties: {
    name: S("기계 상단 네온 간판 이름(영문 대문자 16자 이내)"), tagline: S("간판 아래 한 줄(25자 이내)"),
    host: { type: "OBJECT", description: "기계 진행자 캐릭터", properties: { name: S("진행자 이름"), intro: S("시작 인사"), win: S("뽑았을 때"), miss: S("놓쳤을 때"), slip: S("들어 올렸다 떨어뜨렸을 때"), last: S("마지막 코인") }, required: ["name", "intro", "win", "miss", "slip", "last"] },
    prizes: { type: "ARRAY", description: "경품 정확히 10종", items: { type: "OBJECT", properties: {
      name: S("인형 이름(12자 이내, 실존 캐릭터·브랜드 금지)"), kind: { type: "STRING", enum: KINDS }, color: { type: "STRING", enum: Object.keys(PALETTE) },
      rarity: { type: "STRING", enum: ["common", "rare", "legendary"] }, difficulty: { type: "NUMBER", description: "0.2~0.85, 높을수록 잘 미끄러짐" }, line: S("인형 한마디(15자 이내)") },
      required: ["name", "kind", "color", "rarity", "difficulty", "line"] } },
  },
  required: ["name", "tagline", "host", "prizes"],
};
const RECAP_SCHEMA = {
  type: "OBJECT",
  properties: {
    grade: { type: "STRING", enum: ["S", "A", "B", "C"] }, title: S("플레이어에게 붙일 재치 있는 칭호"), comment: S("진행자 말투의 총평 2~3문장"),
    mvp: { type: "OBJECT", properties: { name: S("MVP 인형 이름(뽑은 것 중, 없으면 아깝게 놓친 것)"), reason: S("이유 한 문장") }, required: ["name", "reason"] },
    tips: { type: "ARRAY", items: { type: "STRING" }, description: "다음 판 팁 2개(구체적으로)" },
  },
  required: ["grade", "title", "comment", "mvp", "tips"],
};

async function generateMachine() {
  const theme = $("#themeIn").value.trim(), out = $("#genOut");
  if (!state.key) {
    if (!DEMO) { toast(t("needKey")); openKey(); return; }
    $("#themeIn").value = L(DEMO_THEME); setMachine(DEMO_MACHINE, true); out.textContent = "✨ " + L(DEMO_MACHINE.host.intro); toast(t("demoGen")); return;
  }
  const btn = $("#genBtn"); btn.disabled = true; out.textContent = t("generating");
  try {
    const r = await gemini(`당신은 인형뽑기 기계를 기획하는 게임 디자이너입니다. 간판 이름(name)만 영문 대문자로, 나머지 텍스트는 ${t("lang")}로 쓰세요.
테마: "${theme || "귀여운 동물 친구들"}"
경품 10종: kind는 주어진 10가지 모양 중 테마에 어울리게 고르고(중복 허용), 색도 팔레트에서 고르세요.
희귀도는 common 6~7개, rare 2~3개, legendary 정확히 1개. difficulty는 common 0.2~0.45, rare 0.45~0.65, legendary 0.75~0.85.
진행자 대사는 짧고 테마 분위기가 나게. 실존 캐릭터·브랜드·상표 금지.`, MACHINE_SCHEMA);
    const prizes = (r.prizes || []).slice(0, 10).map((p) => ({ ...p, kind: KINDS.includes(p.kind) ? p.kind : "bear", color: PALETTE[p.color] ? p.color : "pink", rarity: POINTS[p.rarity] ? p.rarity : "common", difficulty: Math.max(0.15, Math.min(0.9, +p.difficulty || 0.4)) }));
    if (prizes.length < 4) throw new Error("prizes < 4");
    setMachine({ ...r, name: String(r.name || "AI CLAW").toUpperCase().slice(0, 16), prizes }, true); out.textContent = "✨ " + r.host.intro; toast(t("genDone"));
  } catch (e) { out.textContent = `${t("fail")}: ${e.message}`; }
  btn.disabled = false;
}
function setMachine(m, ai) { state.machine = m; state.ai = ai; if (!DEMO) { save("machine", m); save("ai", ai); } newGame(); renderPrizes(); }

async function review(sum) {
  state.last = sum; const box = $("#recap"); box.removeAttribute("data-i18n"); $("#recapBtn").hidden = false;
  const best = [...sum.won].sort((a, b) => (POINTS[b.rarity] || 0) - (POINTS[a.rarity] || 0))[0];
  const v = { attempts: sum.attempts, won: sum.won.length, score: sum.score, near: sum.nearMiss, slips: sum.slips, best: best?.name };
  if (!state.key) { showRecap(DEMO_RECAP[state.lang](v), true); return; }
  box.classList.add("muted"); box.textContent = t("analyzing");
  try {
    const r = await gemini(`당신은 인형뽑기 기계 "${resolved().name}"의 진행자 ${L(state.machine.host?.name) || "Clawdia"}입니다. ${t("lang")}로, 진행자 말투로 플레이를 평가하세요.
기계 경품: ${resolved().prizes.map((p) => `${p.name}(${p.rarity}, 난이도 ${p.difficulty})`).join(", ")}
플레이 기록(JSON): ${JSON.stringify(sum)}
nearMiss는 집게가 꽤 정확했는데 놓친 횟수, slips는 들어 올렸다가 떨어뜨린 횟수입니다. 등급 S는 100점 이상, A 60+, B 20+, C 그 미만을 기준으로 하되 운도 고려하세요. 팁은 기록에 근거해 구체적으로.`, RECAP_SCHEMA, 0.9);
    showRecap(r, false);
  } catch (e) { box.textContent = `${t("fail")}: ${e.message}`; }
}
function showRecap(r, demo) {
  state.recap = { r, demo };
  const box = $("#recap"); box.classList.remove("muted");
  box.innerHTML = `<div class="grade g${esc(r.grade)}">${esc(r.grade)}</div><b class="ttl">${demo ? `<span class="tag">${t("demoTag")}</span>` : ""}🏅 ${esc(r.title)}</b><p>${esc(r.comment)}</p>
    <p class="mvp">🧸 <b>MVP · ${esc(r.mvp?.name)}</b> — ${esc(r.mvp?.reason)}</p><ul>${(r.tips || []).map((x) => `<li>💡 ${esc(x)}</li>`).join("")}</ul>`;
  $("#overTitle").innerHTML = `<span class="g g${esc(r.grade)}">${esc(r.grade)}</span> ${esc(r.title)} · ${game.score}${t("pts")}`;
}

/* ---------- 렌더링 ---------- */
const EMO = { bear: "🧸", cat: "🐱", bunny: "🐰", duck: "🐤", slime: "🟢", star: "⭐", ghost: "👻", dino: "🦖", penguin: "🐧", frog: "🐸" };
function renderPrizes() {
  const m = resolved();
  $("#prizeList").innerHTML = `<li class="mh"><b>${esc(m.name)}</b>${state.ai ? `<span class="tag">${t("aiTag")}</span>` : ""}<small>${esc(m.tagline)}</small></li>` + m.prizes.map((p) => `<li class="${p.rarity}"><i style="background:${PALETTE[p.color]}">${EMO[p.kind] || "🧸"}</i><div><b>${esc(p.name)}</b><small>${esc(p.line)}</small></div><span class="rb">${t("rarity")[p.rarity]}<em>${POINTS[p.rarity]}${t("pts")}</em></span></li>`).join("");
}
function renderBoard() {
  const b = [...state.board].sort((a, c) => c.score - a.score).slice(0, 10);
  $("#board").innerHTML = b.length ? b.map((r, i) => `<li class="${r.me ? "me" : ""}"><b>${i + 1}</b><span>${esc(r.name)}</span><small>${esc(r.machine || "")} · ${r.prizes}🧸</small><em>${r.score}</em></li>`).join("") : `<li class="empty muted">${t("boardEmpty")}</li>`;
}
function setHost(line) { const h = $("#host"); $("#hostName").textContent = L(state.machine.host?.name) || "Host"; $("#hostLine").textContent = line; h.classList.add("on"); clearTimeout(setHost.h); setHost.h = setTimeout(() => h.classList.remove("on"), 3600); }
function render() {
  document.documentElement.lang = state.lang;
  document.querySelectorAll("[data-i18n]").forEach((el) => { el.innerHTML = t(el.dataset.i18n); });
  $("#langBtn").textContent = state.lang === "ko" ? "EN" : "한국어";
  $("#themeIn").placeholder = t("themePh"); $("#nameIn").placeholder = t("namePh");
  $("#muteBtn").textContent = game.sfx.muted ? "🔇" : "🔊";
  $("#viewBtn").textContent = game.view ? t("frontView") : t("sideView"); $("#viewTag").textContent = game.view ? t("viewSide") : t("viewFront");
  $("#demoBar").hidden = !DEMO;
  renderPrizes(); renderBoard(); hud();
  if (state.recap && state.last) state.recap.demo ? review(state.last) : showRecap(state.recap.r, false);
}

/* ---------- 게임 ---------- */
let bannerT;
const banner = (text, sub, ms = 1500) => { const b = $("#banner"); b.innerHTML = `${esc(text)}${sub ? `<small>${esc(sub)}</small>` : ""}`; b.classList.add("on"); clearTimeout(bannerT); bannerT = setTimeout(() => b.classList.remove("on"), ms); };
const game = new ClawGame($("#game"), {
  hud: () => hud(),
  event: (ev, def) => {
    const H = state.machine.host || {};
    if (ev === "coin" && game.credits === 0) { setHost(L(H.last)); banner(t("lastCoin"), "", 1200); }
    if (ev === "win") { banner(t("get"), `${L(def.name)} +${POINTS[def.rarity]}${t("pts")}`, 2200); setHost(L(H.win)); }
    if (ev === "miss") { banner(t("miss"), "", 1100); setHost(L(H.miss)); }
    if (ev === "slip") { banner(t("slip"), "", 1100); setHost(L(H.slip)); }
  },
  won: () => {},
  over: (sum) => { $("#overBox").hidden = false; $("#overTitle").textContent = `${sum.score}${t("pts")} · ${sum.won.length}🧸`; $("#overWon").innerHTML = sum.won.map((w) => `<span class="${w.rarity}">${EMO[w.kind] || "🧸"} ${esc(w.name)}</span>`).join("") || "—"; $("#nameIn").value = localStorage.getItem("cg.name") || ""; review(sum); },
});
function hud() {
  const c = game.claw.state;
  $("#hCredits").textContent = game.credits ?? CREDITS; $("#hScore").textContent = game.score ?? 0; $("#hWon").textContent = game.won.length;
  $("#hTime").textContent = Math.ceil(game.claw.t || 0); $("#timerBox").classList.toggle("on", c === "move"); $("#timerBox").classList.toggle("hot", c === "move" && game.claw.t < 5);
  const btn = $("#actBtn"); btn.textContent = c === "move" ? t("dropBtn") : c === "idle" ? (game.credits > 0 ? t("insert") : t("noCoin")) : t("waiting");
  btn.disabled = !(c === "move" || (c === "idle" && game.credits > 0)); btn.classList.toggle("drop", c === "move");
  $("#tAct").textContent = c === "move" ? "⬇" : "🪙";
}
function newGame() { state.seed++; game.load(resolved(), state.seed); game.newSession(CREDITS); $("#overBox").hidden = true; state.recap = null; hud(); setHost(L(state.machine.host?.intro)); }
function act() { const c = game.claw.state; if (c === "idle") game.insertCoin(); else if (c === "move") game.drop(); hud(); }
function toggleView() { game.setView(game.view ? 0 : 1); render(); }

/* ---------- 이벤트 ---------- */
function openKey() {
  $("#keyIn").value = state.key;
  const known = MODELS.includes(state.model); $("#modelSel").value = known ? state.model : "custom"; $("#modelIn").hidden = known; $("#modelIn").value = known ? "" : state.model;
  $("#keyDlg").showModal();
}
$("#modelSel").onchange = (e) => { $("#modelIn").hidden = e.target.value !== "custom"; };
$("#keyBtn").onclick = openKey;
$("#keySave").onclick = () => {
  state.key = $("#keyIn").value.trim(); const sel = $("#modelSel").value; state.model = sel === "custom" ? ($("#modelIn").value.trim() || "gemini-4-neon") : sel;
  localStorage.setItem("cg.key", state.key); localStorage.setItem("cg.model", state.model); toast(t("saved"));
};
$("#langBtn").onclick = () => { state.lang = state.lang === "ko" ? "en" : "ko"; localStorage.setItem("cg.lang", state.lang); game.setSign(resolved().name, resolved().tagline); render(); };
$("#muteBtn").onclick = () => { game.sfx.setMuted(!game.sfx.muted); render(); };
$("#actBtn").onclick = (e) => { e.currentTarget.blur(); act(); };
$("#viewBtn").onclick = (e) => { e.currentTarget.blur(); toggleView(); };
$("#newBtn").onclick = (e) => { e.currentTarget.blur(); newGame(); };
$("#againBtn").onclick = newGame;
$("#genBtn").onclick = generateMachine;
$("#defaultBtn").onclick = () => { setMachine(DEFAULT_MACHINE, false); $("#genOut").textContent = ""; };
$("#recapBtn").onclick = () => state.last && review(state.last);
$("#saveScore").onclick = () => {
  const name = ($("#nameIn").value.trim() || "PLAYER").slice(0, 10); localStorage.setItem("cg.name", name);
  state.board.forEach((r) => delete r.me);
  state.board.push({ name, score: game.score, prizes: game.won.length, machine: resolved().name, date: new Date().toISOString().slice(0, 10), me: true });
  state.board = state.board.sort((a, b) => b.score - a.score).slice(0, 10); if (!DEMO) save("board", state.board);
  renderBoard(); toast(t("savedScore")); $("#saveScore").disabled = true; setTimeout(() => ($("#saveScore").disabled = false), 1500);
};
const MOVE = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "KeyW", "KeyA", "KeyS", "KeyD"];
addEventListener("keydown", (e) => {
  if (e.target.matches("input,textarea,select")) return;
  if (MOVE.includes(e.code)) { e.preventDefault(); game.keys[e.code] = true; }
  if ((e.code === "Space" || e.code === "Enter") && !e.repeat) { e.preventDefault(); act(); }
  if (e.code === "KeyC") toggleView();
});
addEventListener("keyup", (e) => { game.keys[e.code] = false; });
addEventListener("blur", () => { game.keys = {}; });
document.querySelectorAll("#touch [data-k]").forEach((b) => {
  const k = b.dataset.k;
  const on = (e) => { e.preventDefault(); game.keys[k] = true; game.sfx.ensure(); };
  const off = (e) => { e.preventDefault(); game.keys[k] = false; };
  b.addEventListener("pointerdown", on); b.addEventListener("pointerup", off); b.addEventListener("pointerleave", off); b.addEventListener("pointercancel", off);
});
$("#tAct").addEventListener("pointerdown", (e) => { e.preventDefault(); act(); });
$("#tView").addEventListener("pointerdown", (e) => { e.preventDefault(); toggleView(); });

/* ---------- 시작 ---------- */
if (Q.has("seed")) { let a = +Q.get("seed") || 1; game.rnd = () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
if (DEMO) $("#themeIn").value = L(DEMO_THEME);
window.__claw = { game, state, newGame, act, toggleView, generateMachine, render }; // 디버그·녹화용
newGame();
render();
