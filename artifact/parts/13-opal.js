// ================= hướng Opal: điểm trong ngày, quả cầu lửa, khung giờ học / giờ ngủ, phân tích tuần =================
// Trang web không chặn được app khác trên điện thoại. Thay vào đó: khung giờ học tự bắt đầu phiên khi bạn mở app trong giờ,
// giờ ngủ che app lại và nhắc đi ngủ, còn phiên nghiêm thì không có nút dừng sớm.

// --- điểm hôm nay (0–100): tập trung 60 + ôn thẻ 25 + luyện 15, mỗi phiên bỏ dở trừ 10 ---
function dayScore(d = todayISO()) {
  const x = state.stats.days[d] || {}, f = x.f || 0, r = x.r || 0, pr = x.fe || x.p ? 1 : 0, br = x.x || 0;
  const pR = r >= 10 || (d === todayISO() && r > 0 && totalDue() === 0) ? 1 : Math.min(1, r / 10);
  const parts = [Math.round(60 * Math.min(1, f / 25)), Math.round(25 * pR), 15 * pr], pen = Math.min(30, 10 * br);
  return { score: clamp(parts[0] + parts[1] + parts[2] - pen, 0, 100), parts, pen, br, f, r, pr };
}

// --- quả cầu lửa: càng nhiều điểm càng sáng, lửa bên trong càng cao ---
const mixHex = (a, b, t) => "#" + [0, 2, 4].map((i) => Math.round(parseInt(a.slice(1 + i, 3 + i), 16) * (1 - t) + parseInt(b.slice(1 + i, 3 + i), 16) * t).toString(16).padStart(2, "0")).join("");
const ORB_LO = ["#fff4ee", "#ffd9ca", "#f2b2a3", "#d99aa3"], ORB_HI = ["#fffbe8", "#ffb347", "#ff6a4d", "#e0386f"];
const ORB_NIGHT = ["#fbf5ff", "#dcc8ff", "#a77bf0", "#6f43c0"];
let orbN = 0;
function orbSvg(level = 0.5, o = {}) {
  const t = clamp(level, 0, 1), n = ++orbN, night = !!o.night;
  const [c0, c1, c2, c3] = night ? ORB_NIGHT : ORB_LO.map((c, i) => mixHex(c, ORB_HI[i], t));
  const glow = night ? 0.7 : 0.3 + 0.7 * t, grow = night ? 1 : 0.6 + 0.4 * t;
  const core = night
    ? `<path d="M112 70a34 34 0 1 0 26 54 28 28 0 1 1-26-54z" fill="#fff8ee" opacity=".9"/>`
    : `<g class="orb-grow" transform="translate(100 142) scale(${grow.toFixed(3)}) translate(-100 -142)"><g class="orb-flame">
<path d="M100 142c-24 0-35-18-29-36 4-12 14-18 16-32 8 8 10 16 9 24 7-10 11-22 9-36 16 12 28 32 24 52-3 18-14 28-29 28z" fill="url(#ofl${n})" opacity="${(0.45 + 0.4 * t).toFixed(2)}"/>
<path d="M100 138c-12 0-18-10-14-22 3-8 9-12 10-20 6 8 8 14 7 20 5-4 9-10 9-16 8 10 8 24 2 32-4 4-8 6-14 6z" fill="#fffdf2" opacity="${(0.55 + 0.35 * t).toFixed(2)}"/></g></g>`;
  return `<svg class="orb ${o.cls || ""}" viewBox="0 0 200 200" aria-hidden="true"><defs>
<radialGradient id="oh${n}"><stop offset=".42" stop-color="${c2}" stop-opacity=".55"/><stop offset=".68" stop-color="${c1}" stop-opacity=".22"/><stop offset="1" stop-color="${c1}" stop-opacity="0"/></radialGradient>
<radialGradient id="os${n}" cx=".42" cy=".36" r=".72" fx=".4" fy=".32"><stop offset="0" stop-color="${c0}"/><stop offset=".42" stop-color="${c1}"/><stop offset=".8" stop-color="${c2}"/><stop offset="1" stop-color="${c3}"/></radialGradient>
<linearGradient id="ofl${n}" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#fff3c4"/><stop offset=".7" stop-color="#ffe08a"/><stop offset="1" stop-color="#ffd27a" stop-opacity=".2"/></linearGradient>
<clipPath id="oc${n}"><circle cx="100" cy="100" r="60"/></clipPath></defs>
<circle class="orb-halo" cx="100" cy="100" r="98" fill="url(#oh${n})" opacity="${glow.toFixed(2)}"/>
<circle cx="100" cy="100" r="60" fill="url(#os${n})"/>
<g clip-path="url(#oc${n})">${core}</g>
<ellipse cx="78" cy="72" rx="17" ry="10" transform="rotate(-32 78 72)" fill="#fff" opacity=".55"/>
<circle cx="100" cy="100" r="59.2" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="1.4"/></svg>`;
}

// --- khung giờ (giống lịch phiên tự động): học = tự bắt đầu phiên khi mở app; ngủ = che app, nhắc đi ngủ ---
const WD2 = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];
const RULE_SEED = [
  { id: "sang", name: "Học buổi sáng", kind: "study", from: "08:00", to: "10:00", days: [0, 1, 2, 3, 4], on: false, auto: true, strict: false, subj: "" },
  { id: "ngu", name: "Giờ ngủ", kind: "sleep", from: "23:00", to: "06:30", days: [0, 1, 2, 3, 4, 5, 6], on: false },
];
function ruleList() {
  if (!Array.isArray(state.prefs?.rules)) state.prefs = { ...(state.prefs || {}), rules: RULE_SEED.map((r) => ({ ...r, days: [...r.days] })) };
  return state.prefs.rules;
}
const saveRules = () => save("prefs", state.prefs);
const hmOf = (s) => { const [h, m] = String(s || "0:0").split(":").map(Number); return (h || 0) * 60 + (m || 0); };
const hmTxt = (s) => { const v = hmOf(s); return `${Math.floor(v / 60)}:${String(v % 60).padStart(2, "0")}`; };
const nowParis = (ts = Date.now()) => { const p = parisParts(ts); return { min: p.h * 60 + p.mi, wd: (new Date(p.date + "T12:00:00Z").getUTCDay() + 6) % 7 }; };
function ruleActive(r, ts = Date.now()) {
  if (!r?.on || !r.days?.length) return false;
  const { min, wd } = nowParis(ts), a = hmOf(r.from), b = hmOf(r.to);
  if (a === b) return false;
  if (a < b) return r.days.includes(wd) && min >= a && min < b;
  return (r.days.includes(wd) && min >= a) || (r.days.includes((wd + 6) % 7) && min < b); // qua nửa đêm
}
function ruleEnd(r, ts = Date.now()) { // thời điểm kết thúc khung đang diễn ra
  let left = hmOf(r.to) - nowParis(ts).min; if (left <= 0) left += 1440;
  return Math.floor(ts / 60000) * 60000 + left * 60000;
}
const blockKey = (r) => `${r.id}@${parisParts(ruleEnd(r)).date}`;
const liveRule = (kind) => ruleList().find((r) => r.kind === kind && ruleActive(r));
function daysTxt(days) {
  const s = [...days].sort((a, b) => a - b).join("");
  return s === "0123456" ? "Hằng ngày" : s === "01234" ? "T2–T6" : s === "56" ? "Cuối tuần" : [...days].sort((a, b) => a - b).map((d) => WD2[d]).join(", ");
}
const leftTxt = (ms) => fmtMin(Math.max(1, Math.round(ms / 60000)));
function renderRules() {
  const box = $("#hRules"); if (!box) return;
  box.innerHTML = ruleList().map((r) => {
    const live = ruleActive(r), sleep = r.kind === "sleep";
    return `<div class="rule ${live ? "live" : ""} ${r.on ? "" : "off"}">
      <button class="rule-main" data-act="rule-edit" data-id="${esc(r.id)}" aria-label="Sửa khung giờ ${esc(r.name)}">
        <span class="rule-ic ${sleep ? "sleep" : ""}">${icon(sleep ? "moon" : "sun")}</span>
        <span class="rule-txt"><strong>${esc(r.name)}</strong><small>${hmTxt(r.from)} – ${hmTxt(r.to)} · ${esc(daysTxt(r.days))}${!sleep && r.strict ? " · nghiêm" : ""}</small>${live ? `<em>Đang diễn ra · còn ${esc(leftTxt(ruleEnd(r) - Date.now()))}</em>` : ""}</span>
      </button>
      <input type="checkbox" class="switch" role="switch" data-rule="${esc(r.id)}" aria-label="Bật khung giờ ${esc(r.name)}" ${r.on ? "checked" : ""}></div>`;
  }).join("");
}
function toggleRule(id, on) {
  const r = ruleList().find((x) => x.id === id); if (!r) return;
  r.on = on; saveRules(); sfx("tick");
  toast(on ? `Đã bật ${r.name} (${hmTxt(r.from)} – ${hmTxt(r.to)}). ${r.kind === "sleep" ? "Trong giờ này app sẽ nhắc bạn đi ngủ." : r.auto === false ? "App sẽ nhắc bạn bắt đầu phiên." : "Mở app trong giờ này là phiên tập trung tự chạy."}` : `Đã tắt ${r.name}`, 4000);
  render(); checkRules("toggle");
}
function openRule(id, pre = {}) {
  const old = id ? ruleList().find((x) => x.id === id) : null;
  const r = old ? { ...old, days: [...old.days] } : { id: "", name: "", kind: pre.kind || "study", from: pre.from || "08:00", to: pre.to || "10:00", days: [0, 1, 2, 3, 4], on: true, auto: true, strict: false, subj: "" };
  const subjChips = () => [["", "Môn gần nhất"], ...subjects().map((s) => [s.id, s.name])].map(([v, l]) => `<button type="button" data-subj="${esc(v)}" aria-pressed="${(r.subj || "") === v}">${esc(l)}</button>`).join("");
  openSheet({ title: old ? "Sửa khung giờ" : "Khung giờ mới", html: `<div class="rule-form">
    <div class="pills" id="rkKind" role="group" aria-label="Loại khung giờ"><button type="button" data-k="study" aria-pressed="${r.kind === "study"}">${icon("sun")} Giờ học</button><button type="button" data-k="sleep" aria-pressed="${r.kind === "sleep"}">${icon("moon")} Giờ ngủ</button></div>
    <label class="field"><span>Tên</span><input type="text" id="rkName" maxlength="40" autocomplete="off" value="${esc(r.name)}" placeholder="${r.kind === "sleep" ? "Giờ ngủ" : "vd: Học buổi sáng"}"></label>
    <div class="two"><label class="field"><span>Từ</span><input type="time" id="rkFrom" value="${esc(r.from)}" required></label><label class="field"><span>Đến</span><input type="time" id="rkTo" value="${esc(r.to)}" required></label></div>
    <div class="field"><span>Ngày</span><div class="rk-days" id="rkDays" role="group" aria-label="Các ngày áp dụng">${WD2.map((w, i) => `<button type="button" data-d="${i}" aria-pressed="${r.days.includes(i)}">${w}</button>`).join("")}</div>
      <div class="row rk-quick"><button type="button" class="link" data-q="0123456">Hằng ngày</button><button type="button" class="link" data-q="01234">T2–T6</button><button type="button" class="link" data-q="56">Cuối tuần</button></div></div>
    <div id="rkStudy" class="stack" style="gap:10px" ${r.kind === "sleep" ? "hidden" : ""}>
      <div class="field"><span>Môn</span><div class="pills rk-subj" id="rkSubj">${subjChips()}</div></div>
      <label class="set-row">${icon("play")}<span>Tự bắt đầu khi mở app trong giờ này</span><input type="checkbox" class="switch" role="switch" id="rkAuto" ${r.auto !== false ? "checked" : ""}></label>
      <label class="set-row">${icon("lock")}<span>Tập trung nghiêm (không có nút dừng sớm)</span><input type="checkbox" class="switch" role="switch" id="rkStrict" ${r.strict ? "checked" : ""}></label>
    </div>
    <p class="small muted" id="rkNote"></p>
    <p class="small rk-err" id="rkErr" role="alert"></p>
    <div class="two">${old ? `<button class="btn" id="rkDel">${icon("trash")} Xoá</button>` : `<button class="btn" data-close>Huỷ</button>`}<button class="btn primary" id="rkSave">Lưu</button></div></div>`,
    onMount: (el) => {
      const note = () => { $("#rkNote", el).textContent = r.kind === "sleep" ? "Trong giờ ngủ, mở app sẽ thấy màn hình nhắc đi ngủ. Muốn dùng tiếp thì chờ 5 giây rồi mở thêm 5 phút." : "Trang web không chặn được app khác trên điện thoại. Trong khung giờ này, mở app là phiên tập trung tự chạy tới hết giờ."; };
      note();
      $("#rkKind", el).addEventListener("click", (e) => {
        const b = e.target.closest("[data-k]"); if (!b) return;
        r.kind = b.dataset.k; $$("#rkKind button", el).forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
        $("#rkStudy", el).hidden = r.kind === "sleep"; $("#rkName", el).placeholder = r.kind === "sleep" ? "Giờ ngủ" : "vd: Học buổi sáng"; note();
        if (r.kind === "sleep" && !old && $("#rkFrom", el).value === "08:00") { $("#rkFrom", el).value = "23:00"; $("#rkTo", el).value = "06:30"; }
      });
      const paintDays = () => $$("#rkDays button", el).forEach((b) => b.setAttribute("aria-pressed", String(r.days.includes(+b.dataset.d))));
      $("#rkDays", el).addEventListener("click", (e) => { const b = e.target.closest("[data-d]"); if (!b) return; const d = +b.dataset.d; r.days = r.days.includes(d) ? r.days.filter((x) => x !== d) : [...r.days, d]; paintDays(); });
      $(".rk-quick", el).addEventListener("click", (e) => { const b = e.target.closest("[data-q]"); if (!b) return; r.days = b.dataset.q.split("").map(Number); paintDays(); });
      $("#rkSubj", el).addEventListener("click", (e) => { const b = e.target.closest("[data-subj]"); if (!b) return; r.subj = b.dataset.subj; $$("#rkSubj button", el).forEach((x) => x.setAttribute("aria-pressed", String(x === b))); });
      $("#rkDel", el)?.addEventListener("click", () => openConfirm({ title: "Xoá khung giờ này?", text: `“${old.name}” sẽ bị xoá.`, yes: "Xoá", danger: true,
        onYes: () => { state.prefs.rules = ruleList().filter((x) => x.id !== old.id); saveRules(); render(); checkSleep(); toast("Đã xoá khung giờ"); } }));
      $("#rkSave", el).addEventListener("click", () => {
        const from = $("#rkFrom", el).value, to = $("#rkTo", el).value, err = $("#rkErr", el);
        if (!/^\d\d:\d\d$/.test(from) || !/^\d\d:\d\d$/.test(to)) { err.textContent = "Chọn giờ bắt đầu và kết thúc."; return; }
        if (from === to) { err.textContent = "Giờ bắt đầu và kết thúc phải khác nhau."; return; }
        if (!r.days.length) { err.textContent = "Chọn ít nhất một ngày."; return; }
        const out = { ...r, id: old?.id || "r" + Date.now().toString(36), name: $("#rkName", el).value.trim().slice(0, 40) || (r.kind === "sleep" ? "Giờ ngủ" : "Giờ học"), from, to,
          on: old ? old.on : true, ...(r.kind === "study" ? { auto: $("#rkAuto", el).checked, strict: $("#rkStrict", el).checked, subj: r.subj || "" } : {}) };
        const list = ruleList(), i = list.findIndex((x) => x.id === out.id);
        if (i >= 0) list[i] = out; else list.push(out);
        saveRules(); closeSheet(); render(); sfx("pop");
        toast(old ? "Đã lưu khung giờ" : `Đã thêm ${out.name}`); checkRules("toggle");
      });
    } });
}
// bắt đầu phiên cho khung giờ học: chạy tới hết khung (tối đa 3 giờ)
function startRule(r, auto) {
  lsSet("ruleRun", blockKey(r));
  if (r.subj && subjects().some((s) => s.id === r.subj)) focusPick.subject = r.subj;
  else if (!focusPick.subject || !subjects().some((s) => s.id === focusPick.subject)) focusPick.subject = lastSubject().id;
  $("#fGoal").value = focusPick.goal || "";
  closeSheet();
  startFocus({ dur: clamp(Math.floor((ruleEnd(r) - Date.now()) / 60000), 5, 180), strict: !!r.strict, rule: r.id });
  show("focus");
  if (auto) toast(`Đến ${r.name}: phiên tập trung chạy tới ${hmTxt(r.to)}`, 4500);
}
// gọi khi mở app, quay lại app, bật/sửa khung giờ, và mỗi 30 giây
function checkRules(why = "tick") {
  if (!dataReady || document.visibilityState === "hidden") return;
  checkSleep();
  if (state.view === "home" && why === "tick") { renderRules(); if (!state.focus?.endAt) renderHero(); }
  if (state.focus?.endAt || !$("#sleepGate").hidden) return;
  const r = liveRule("study");
  if (!r || r.auto === false || lsGet("ruleRun") === blockKey(r)) return;
  const calm = sheetRoot.hidden && (why === "tick" ? state.view === "home" : MAIN.includes(state.view) || ["stats", "prog"].includes(state.view));
  if (!calm || ruleEnd(r) - Date.now() < 10 * 60000) return;
  startRule(r, true);
}
setInterval(() => checkRules("tick"), 30000);
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") setTimeout(() => checkRules("open"), 300); });

// --- giờ ngủ: che app, chờ 5 giây mới cho mở thêm 5 phút ---
let sleepSnooze = 0, sgTimer = 0;
function checkSleep() {
  const r = liveRule("sleep"), gate = $("#sleepGate");
  const want = !!r && !state.focus?.endAt && Date.now() >= Math.max(sleepSnooze, +lsGet("sleepOff", "0") || 0);
  if (want) { $("#sgTime").textContent = `${r.name} ${hmTxt(r.from)} – ${hmTxt(r.to)} · còn ${leftTxt(ruleEnd(r) - Date.now())}`; if (gate.hidden) openSleepGate(r); }
  else if (!gate.hidden) closeSleepGate();
}
function openSleepGate(r) {
  const gate = $("#sleepGate");
  $("#sgOrb").innerHTML = orbSvg(1, { night: true });
  gate.dataset.rule = r.id; gate.hidden = false;
  document.body.classList.add("sleeping");
  $$("body > *").forEach((x) => { if (!["sleepGate", "sheetRoot", "toast"].includes(x.id) && x.tagName !== "SCRIPT") x.inert = true; });
  let n = 5; const b = $("#sgSnooze");
  b.disabled = true; b.textContent = `Vẫn mở app (chờ ${n} giây)`;
  clearInterval(sgTimer);
  sgTimer = setInterval(() => { n--; if (n > 0) { b.textContent = `Vẫn mở app (chờ ${n} giây)`; return; } clearInterval(sgTimer); b.disabled = false; b.textContent = "Vẫn mở app 5 phút"; }, 1000);
  setTimeout(() => b.focus?.({ preventScroll: true }), 60);
}
function closeSleepGate() {
  clearInterval(sgTimer);
  $("#sleepGate").hidden = true;
  document.body.classList.remove("sleeping");
  $$("body > *").forEach((x) => { x.inert = false; });
}

// --- phân tích tuần ---
function weekInsight() {
  const t = todayISO(), ws = weekStart(), pws = addDays(ws, -7), dm = dayMinutes(), idx = Math.round((Date.parse(t) - Date.parse(ws)) / 864e5);
  const days = WD2.map((w, i) => addDays(ws, i)), sum = (list) => list.reduce((n, d) => n + (dm[d] || 0), 0);
  const total = sum(days), prev = sum(days.slice(0, idx + 1).map((d, i) => addDays(pws, i)));
  const scores = days.map((d) => (d <= t ? dayScore(d).score : null)), past = scores.filter((s) => s !== null);
  const avg = Math.round(past.reduce((a, b) => a + b, 0) / Math.max(1, past.length));
  const hours = Array(24).fill(0), since = Date.now() - 28 * 864e5, bySubj = {};
  let n = 0, len = 0, goals = 0, goalsDone = 0;
  for (const s of state.sessions) {
    const d = parisParts(s.s).date;
    if (s.s >= since) { let ts = s.s, left = s.m; while (left > 0) { const p = parisParts(ts), take = Math.min(left, 60 - p.mi); hours[p.h] += take; left -= take; ts += take * 60000; } }
    if (d >= ws && d <= t) { n++; len += s.m; bySubj[s.subj] = (bySubj[s.subj] || 0) + s.m; if (s.goal) { goals++; if (s.done) goalsDone++; } }
  }
  let best = -1, bestV = 0;
  for (let h = 5; h < 24; h++) { const v = hours[h] + (hours[h + 1] || 0); if (v > bestV) { bestV = v; best = h; } }
  const top = Object.entries(bySubj).sort((a, b) => b[1] - a[1])[0];
  const broken = days.reduce((k, d) => k + (state.stats.days[d]?.x || 0), 0);
  const bestDay = days.reduce((b, d, i) => ((dm[d] || 0) > (b ? dm[b.d] || 0 : 0) ? { d, i } : b), null);
  return { days, scores, total, prev, avg, best: bestV >= 30 ? best : -1, top, n, avgLen: n ? Math.round(len / n) : 0, goals, goalsDone, broken, bestDay, idx };
}
const trendTxt = (w) => (w.prev ? `${w.total >= w.prev ? "↑" : "↓"} ${Math.abs(Math.round(((w.total - w.prev) / w.prev) * 100))}% so với tuần trước` : w.total ? "Tuần trước chưa có phiên nào" : "Chưa có phiên nào tuần này");
const winTxt = (h) => `${h}–${h + 2}h ${h < 11 ? "sáng" : h < 13 ? "trưa" : h < 18 ? "chiều" : "tối"}`;
function weekDots(w) {
  return w.days.map((d, i) => {
    const s = w.scores[i], g = s === null ? 0 : s / 100;
    const st = s ? ` style="--wc:${mixHex(ORB_LO[2], ORB_HI[2], g)};--wd:${mixHex(ORB_LO[3], ORB_HI[3], g)};--wg:${g.toFixed(2)}"` : "";
    return `<span class="wk ${i === w.idx ? "today" : ""} ${s === null ? "fut" : ""}"><small>${WD2[i]}</small><i${st}></i></span>`;
  }).join("");
}
function renderHomeInsight() {
  const el = $("#hInsight"); if (!el) return;
  const w = weekInsight();
  el.setAttribute("aria-label", `Tuần này: ${fmtMin(w.total)} tập trung, ${trendTxt(w)}, điểm trung bình ${w.avg}. Xem phân tích`);
  el.innerHTML = `<span class="ins-h"><span class="label">Tuần này</span>${icon("chevron", "xs")}</span>
    <span class="wk-dots" aria-hidden="true">${weekDots(w)}</span>
    <span class="ins-line"><b>${esc(fmtMin(w.total))}</b> · ${esc(trendTxt(w))}</span>`;
}
function suggestion(w) {
  const covered = w.best >= 0 && ruleList().some((r) => r.on && r.kind === "study" && hmOf(r.from) <= w.best * 60 + 60 && hmOf(r.to) >= w.best * 60 + 60);
  if (w.best >= 0 && !covered) return { t: `Bạn tập trung nhiều nhất vào khoảng ${winTxt(w.best)}. Đặt khung giờ học lúc này để thành thói quen?`, b: `<button class="btn sm primary" data-act="rule-new" data-from="${String(w.best).padStart(2, "0")}:00" data-to="${String(w.best + 2).padStart(2, "0")}:00">${icon("plus")} Tạo khung giờ</button>` };
  if (w.broken) return { t: `Tuần này có ${w.broken} phiên bỏ dở. Thử phiên ngắn 15 phút ở chế độ nghiêm: ngắn mà trọn vẹn vẫn tốt hơn.`, b: "" };
  if (w.prev && w.total < w.prev) return { t: "Tuần này đang ít hơn tuần trước. Một phiên 25 phút hôm nay là đủ để giữ nhịp.", b: `<button class="btn sm primary" data-act="focus-open">${icon("play")} Tập trung</button>` };
  if (w.total) return { t: `Giữ nhịp này nhé!${w.bestDay ? ` Ngày tốt nhất tuần: ${WD2[w.bestDay.i]} (${fmtMin(dayMinutes()[w.bestDay.d] || 0)}).` : ""}`, b: "" };
  return { t: "Chưa có dữ liệu tuần này. Bắt đầu một phiên 25 phút, app sẽ phân tích giờ học tốt nhất của bạn.", b: `<button class="btn sm primary" data-act="focus-open">${icon("play")} Tập trung</button>` };
}
function renderStatsInsight(on) {
  const el = $("#stInsight"); if (!el) return;
  el.hidden = !on; if (!on) return;
  const w = weekInsight(), s = suggestion(w);
  el.innerHTML = `<span class="label">Phân tích tuần này</span>
    <div class="ins-top"><b>${esc(fmtMin(w.total))}</b><span class="muted small">${esc(trendTxt(w))}</span></div>
    <div class="wk-dots">${weekDots(w)}</div>
    <div class="ins-grid">
      <div><small>Điểm TB</small><b>${w.avg}</b></div>
      <div><small>Giờ học tốt</small><b>${w.best >= 0 ? esc(winTxt(w.best)) : "—"}</b></div>
      <div><small>Môn nhiều nhất</small><b>${w.top ? esc(subjOf(w.top[0]).name) : "—"}</b></div>
      <div><small>Phiên</small><b>${w.n}${w.broken ? ` <em>· ${w.broken} bỏ dở</em>` : ""}</b></div>
    </div>
    ${w.goals ? `<p class="small muted">Đạt mục tiêu phiên ${w.goalsDone}/${w.goals} lần · phiên trung bình ${esc(fmtMin(w.avgLen))}.</p>` : ""}
    <div class="ins-tip">${icon("bulb")}<p>${esc(s.t)}</p>${s.b}</div>`;
}
