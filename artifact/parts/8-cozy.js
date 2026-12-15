
// ================= cài đặt, âm thanh, tập trung nghiêm, thống kê =================
const PREF_DEFAULT = { name: "Elec", sfx: true, wake: true, strict: false, dur: 25, deep: false };
const prefs = () => ({ ...PREF_DEFAULT, ...(state.prefs || {}) });

// --- âm thanh nhỏ (không có nhạc nền) ---
let actx = null;
function audioCtx() {
  try { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null; actx ||= new AC(); if (actx.state === "suspended") actx.resume(); return actx; } catch { return null; }
}
document.addEventListener("pointerdown", () => { if (prefs().sfx) audioCtx(); }, { capture: true });
const TUNES = {
  pop: [[880, 0, 0.12]], flip: [[520, 0, 0.08], [780, 0.06, 0.1]], tick: [[1200, 0, 0.05]],
  chime: [[660, 0, 0.5], [880, 0.18, 0.5], [1320, 0.36, 0.6]],
  unlock: [[523, 0, 0.25], [659, 0.1, 0.25], [784, 0.2, 0.25], [1047, 0.3, 0.5]],
  fail: [[392, 0, 0.3], [311, 0.18, 0.45]],
};
function sfx(kind) {
  if (!prefs().sfx || !actx) return;
  try {
    const now = actx.currentTime;
    for (const [fq, d, len] of TUNES[kind] || []) {
      const o = actx.createOscillator(), g = actx.createGain();
      o.type = kind === "fail" ? "triangle" : "sine"; o.frequency.value = fq;
      g.gain.setValueAtTime(0.0001, now + d); g.gain.exponentialRampToValueAtTime(0.18, now + d + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, now + d + len);
      o.connect(g).connect(actx.destination); o.start(now + d); o.stop(now + d + len + 0.05);
    }
  } catch {}
}

// --- cài đặt ---
function openSettings() {
  const p = prefs();
  openSheet({ title: "Cài đặt", html: `
    <div class="set-grid">
      <label class="set-card">${icon("volume")}Âm thanh<input type="checkbox" class="switch" role="switch" id="stSfx" ${p.sfx ? "checked" : ""}></label>
      <label class="set-card peach">${icon("sun")}Giữ màn hình sáng<input type="checkbox" class="switch" role="switch" id="stWake" ${p.wake ? "checked" : ""}></label>
      <label class="set-card sky">${icon("lock")}Luôn tập trung nghiêm<input type="checkbox" class="switch" role="switch" id="stStrict" ${p.strict ? "checked" : ""}></label>
    </div>
    <p class="small muted">Âm thanh chỉ là tiếng “ting” nhỏ khi lật thẻ và xong phiên. Phiên nghiêm không có nút dừng sớm (chỉ có thoát khẩn cấp, trừ 10 điểm). Khoá màn hình thì không sao; rời app quá 15 giây, khi quay lại app sẽ hỏi bạn vừa khoá màn hình hay mở app khác (mở app khác thì phiên dừng). Bật “Luôn tập trung nghiêm” để nút Bắt đầu cũng chạy phiên nghiêm.</p>
    <div class="field"><span>Thời gian tập trung mặc định</span><div class="pills" id="stDur">${DURS.map((d) => `<button type="button" data-d="${d}" aria-pressed="${d === p.dur}">${d} phút</button>`).join("")}</div></div>
    <div class="field"><span>${TUTOR_NAME} trả lời</span><div class="pills" id="stSpeed"><button type="button" data-deep="0" aria-pressed="${!p.deep}">Nhanh</button><button type="button" data-deep="1" aria-pressed="${!!p.deep}">Kỹ</button></div></div>
    <p class="small muted" id="stSpeedHint">Nhanh: chữ ra gần như ngay. Kỹ: Claude nghĩ thầm rồi mới viết, có khi chờ tới một phút; hợp với bài khó.</p>
    <button class="btn primary block" id="stSave">Lưu</button>
    <p class="faint small center" id="stVer">Bản ${BUILD}${lastAnswerText() ? ` · ${esc(lastAnswerText())}` : ""}</p>`,
    onMount: (el) => {
      let dur = p.dur, deep = !!p.deep;
      $$("#stSpeed button", el).forEach((b) => b.addEventListener("click", () => { deep = b.dataset.deep === "1"; $$("#stSpeed button", el).forEach((x) => x.setAttribute("aria-pressed", String(x === b))); }));
      $$("#stDur button", el).forEach((b) => b.addEventListener("click", () => { dur = +b.dataset.d; $$("#stDur button", el).forEach((x) => x.setAttribute("aria-pressed", String(x === b))); }));
      $("#stSave", el).addEventListener("click", () => {
        state.prefs = { ...(state.prefs || {}), sfx: $("#stSfx", el).checked, wake: $("#stWake", el).checked, strict: $("#stStrict", el).checked, dur, deep };
        save("prefs", state.prefs);
        focusPick.dur = dur; focusPick.strict = !!state.prefs.strict;
        if (state.prefs.sfx) { audioCtx(); sfx("pop"); }
        closeSheet(); render(); toast("Đã lưu cài đặt");
      });
    } });
}

// --- tập trung nghiêm: rời app quá 15 giây thì khi quay lại, app hỏi bạn vừa khoá màn hình hay mở app khác ---
// Thời điểm rời app được ghi vào localStorage (ghi đồng bộ, kịp trước khi trình duyệt đóng băng trang), nên để phiên hết giờ
// trong lúc vắng mặt hay tải lại trang cũng không lách được câu hỏi này.
const AWAY_MS = 15000;
const strictOn = () => !!state.focus?.endAt && !!(state.focus.strict ?? prefs().strict);
const awayAt = () => +lsGet("awayAt", "0") || 0;
let awayAsking = false, heldRang = 0;
document.addEventListener("visibilitychange", () => {
  if (!strictOn()) { lsSet("awayAt", ""); return; }
  if (document.visibilityState === "hidden") { if (!awayAt()) lsSet("awayAt", String(Date.now())); return; }
  checkAway();
});
// true = còn câu hỏi "bạn vừa đi đâu" chưa trả lời (phiên chưa được tính xong)
function checkAway() {
  if (!strictOn() || document.visibilityState !== "visible") return false;
  const at = awayAt(); if (!at) return false;
  if (at < state.focus.start || Date.now() - at <= AWAY_MS) { lsSet("awayAt", ""); return false; }
  if (!awayAsking) askAway(at, Date.now());
  return true;
}
// phiên nghiêm hết giờ khi bạn không ở trong app: chưa tính vội, hỏi đã
function strictHold() {
  if (!strictOn()) return false;
  if (document.visibilityState === "hidden") {
    if (!awayAt()) lsSet("awayAt", String(Date.now()));
    if (heldRang !== state.focus.endAt) { heldRang = state.focus.endAt; sfx("chime"); }
    return true;
  }
  return checkAway();
}
const awayTxt = (ms) => (ms < 60000 ? `${Math.round(ms / 1000)} giây` : fmtMin(ms / 60000));
// Trên iPhone, trang web không phân biệt được "khoá màn hình" với "mở app khác", nên hỏi thẳng bạn
function askAway(at, back) {
  const ended = back >= state.focus.endAt;
  let answered = false;
  awayAsking = true; sfx("tick");
  const lock = () => {
    lsSet("awayAt", "");
    if (!state.focus?.endAt) return;
    if (Date.now() >= state.focus.endAt) finishFocus(true); else toast("Phiên tập trung vẫn đang chạy");
  };
  openSheet({ title: "Bạn vừa đi đâu thế?", html: `<div class="reward"><div class="sc-cat">${catSvg("gossip", { as: "welcome" })}</div>
    <p>Bạn rời app <b>${esc(awayTxt(back - at))}</b>${ended ? ", phiên đã hết giờ trong lúc đó" : ""}. Khoá màn hình để làm bài trên giấy thì vẫn tính là đang tập trung.</p>
    <p class="muted small">Nếu lỡ mở app khác (mạng xã hội, game…), hãy thành thật nhé: phiên này sẽ dừng ở lúc bạn rời app.</p>
    <div class="two" style="width:100%"><button class="btn" id="awOther">Mình mở app khác</button><button class="btn primary" id="awLock">Mình chỉ khoá màn hình</button></div></div>`,
    onMount: (el) => {
      $("#awLock", el).addEventListener("click", () => { answered = true; closeSheet(); lock(); });
      $("#awOther", el).addEventListener("click", () => { answered = true; closeSheet(); failFocus(back - at, at); });
    },
    onClose: () => { awayAsking = false; if (!answered) lock(); } }); // đóng mà không trả lời: tin bạn, coi như khoá màn hình
}
function failFocus(awayMs, at) {
  const f = state.focus; if (!f?.endAt) return;
  const minutes = clamp(Math.floor((Math.min(at, f.endAt) - f.start) / 60000), 0, f.dur);
  recordFocus(f, minutes, true);
  sfx("fail");
  if (state.view === "focus") renderFocus(); else render();
  openSheet({ title: "Phiên tập trung đã dừng", html: `<div class="reward"><div class="sc-cat">${catSvg("sad", { as: "startle" })}</div>
    <p>Bạn rời app ${esc(awayTxt(awayMs))} để mở app khác nên phiên nghiêm dừng lại (−10 điểm hôm nay).</p>
    ${minutes ? `<p class="small"><b>${minutes} phút</b> trước lúc rời app vẫn được ghi lại.</p>` : ""}
    <p class="muted small">Không sao cả, thử lại một phiên ngắn 15 phút nhé?</p>
    <div class="two" style="width:100%"><button class="btn" data-close>Để sau</button><button class="btn primary" data-act="focus-open">Thử lại</button></div></div>` });
  checkGold();
}

// --- thống kê ---
const stv = { tab: "sum", off: 0 };
const TABS_ST = [["sum", "Tổng"], ["day", "Ngày"], ["week", "Tuần"], ["month", "Tháng"], ["year", "Năm"]];
function fmtMin(m) { m = Math.round(m); if (m < 60) return `${m} phút`; const h = Math.floor(m / 60), r = m % 60; return r ? `${h} giờ ${r} phút` : `${h} giờ`; }
const shortMin = (m) => (m < 60 ? `${Math.round(m)}p` : `${Math.floor(m / 60)}g${Math.round(m % 60) ? String(Math.round(m % 60)).padStart(2, "0") : ""}`);
const PARIS_FMT = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "numeric", minute: "numeric", hourCycle: "h23" });
const parisParts = (ts) => { const p = Object.fromEntries(PARIS_FMT.formatToParts(new Date(ts)).map((x) => [x.type, x.value])); return { date: `${p.year}-${p.month}-${p.day}`, h: +p.hour % 24, mi: +p.minute }; };
// một phiên có thể vắt qua nửa đêm (giờ Paris): chia phút theo đúng ngày và giờ đã học, để ngày, tuần, điểm luôn khớp nhau
const spanCache = new WeakMap();
function spanParts(s) {
  let out = spanCache.get(s); if (out && out.m === s.m) return out.list;
  const list = []; let ts = s.s, left = s.m, guard = 0;
  while (left > 0 && guard++ < 600) { const p = parisParts(ts), take = Math.min(left, 60 - p.mi); list.push({ date: p.date, h: p.h, m: take }); left -= take; ts += take * 60000; }
  spanCache.set(s, { m: s.m, list });
  return list;
}
function spanDays(s) { const d = {}; for (const x of spanParts(s)) d[x.date] = (d[x.date] || 0) + x.m; return d; }
const minIn = (s, from, to) => spanParts(s).reduce((n, x) => n + (x.date >= from && x.date <= to ? x.m : 0), 0);
function dayMinutes() { // phút tập trung theo ngày: từ nhật ký phiên; ngày cũ chưa có nhật ký thì lấy số đã ghi trong thống kê ngày
  const map = {};
  for (const s of state.sessions) for (const x of spanParts(s)) map[x.date] = (map[x.date] || 0) + x.m;
  for (const [d, x] of Object.entries(state.stats.days)) if (!(d in map) && (x.f || 0) > 0) map[d] = x.f;
  return map;
}
function periodOf(tab, off) {
  const t = todayISO(), WDL = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];
  if (tab === "day") {
    const d = addDays(t, -off);
    return { from: d, to: d, label: off === 0 ? "Hôm nay" : off === 1 ? "Hôm qua" : longDate(d), buckets: Array.from({ length: 24 }, (_, h) => ({ key: h, label: `${h}h`, axis: h % 6 === 0 || h === 23 ? String(h) : "" })) };
  }
  if (tab === "week") {
    const mon = addDays(t, -((new Date(t + "T12:00:00Z").getUTCDay() + 6) % 7) - 7 * off);
    const days = Array.from({ length: 7 }, (_, i) => addDays(mon, i));
    return { from: days[0], to: days[6], label: `${+days[0].slice(8)}/${+days[0].slice(5, 7)} – ${+days[6].slice(8)}/${+days[6].slice(5, 7)}`, buckets: days.map((d, i) => ({ key: d, label: `${WDL[i]} ${+d.slice(8)}/${+d.slice(5, 7)}`, axis: WDL[i] })) };
  }
  if (tab === "month") {
    const base = new Date(Date.UTC(+t.slice(0, 4), +t.slice(5, 7) - 1 - off, 1));
    const y = base.getUTCFullYear(), m = base.getUTCMonth(), n = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    const days = Array.from({ length: n }, (_, i) => `${y}-${String(m + 1).padStart(2, "0")}-${String(i + 1).padStart(2, "0")}`);
    return { from: days[0], to: days[n - 1], label: `Tháng ${m + 1}/${y}`, buckets: days.map((d, i) => ({ key: d, label: `${i + 1}/${m + 1}`, axis: [1, 8, 15, 22, 29].includes(i + 1) ? String(i + 1) : "" })) };
  }
  const y = +t.slice(0, 4) - off;
  return { from: `${y}-01-01`, to: `${y}-12-31`, label: `Năm ${y}`, buckets: Array.from({ length: 12 }, (_, i) => ({ key: `${y}-${String(i + 1).padStart(2, "0")}`, label: `Tháng ${i + 1}`, axis: String(i + 1) })) };
}
function bucketValues(tab, per) {
  if (tab === "day") {
    const v = Array(24).fill(0);
    for (const s of state.sessions) for (const x of spanParts(s)) if (x.date === per.from) v[x.h] += x.m;
    return v;
  }
  const dm = dayMinutes();
  if (tab === "year") return per.buckets.map((b) => Object.entries(dm).filter(([d]) => d.startsWith(b.key)).reduce((n, [, m]) => n + m, 0));
  return per.buckets.map((b) => dm[b.key] || 0);
}
// trục y: bước tròn (5, 10, 15, 30 phút, 1 giờ…) và tối đa 4 vạch
function axisOf(v) {
  const step = [5, 10, 15, 30, 60, 90, 120, 180, 240, 300, 600, 900, 1200, 1800, 3600, 6000].find((st) => Math.ceil(v / st) <= 4) || Math.ceil(v / 4 / 600) * 600;
  const n = Math.max(1, Math.ceil(v / step));
  return { max: n * step, n };
}
function barChart(values, buckets) {
  const W = Math.max(260, ($("#stMain").clientWidth || 340) - 36), H = 190, L = 34, B = 22, T = 8;
  const ax = axisOf(Math.max(1, ...values)), max = ax.max, band = (W - L) / values.length, bw = Math.max(3, Math.min(26, band * 0.64));
  const y = (v) => T + (H - T - B) * (1 - v / max);
  let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Biểu đồ phút tập trung">`;
  for (let k = 0; k <= ax.n; k++) { const v = (max / ax.n) * k, yy = y(v); svg += `<line class="gl" x1="${L}" x2="${W}" y1="${yy}" y2="${yy}"/><text class="ax" x="${L - 6}" y="${yy + 3.5}" text-anchor="end">${v ? shortMin(v) : "0"}</text>`; }
  values.forEach((v, i) => {
    const x = L + band * i + (band - bw) / 2, yy = y(v), h = H - B - yy, r = Math.min(4, bw / 2, h);
    const d = v > 0 ? `M${x},${H - B} V${yy + r} Q${x},${yy} ${x + r},${yy} H${x + bw - r} Q${x + bw},${yy} ${x + bw},${yy + r} V${H - B} Z` : `M${x},${H - B - 3} h${bw} v3 h${-bw} Z`;
    svg += `<rect class="hit" data-i="${i}" x="${L + band * i}" y="${T}" width="${band}" height="${H - T}"/><path class="bar ${v > 0 ? "" : "zero"}" d="${d}"/>`;
    if (buckets[i].axis) svg += `<text class="ax" x="${L + band * i + band / 2}" y="${H - 6}" text-anchor="middle">${esc(buckets[i].axis)}</text>`;
  });
  return svg + "</svg>";
}
function areaChart(points) { // phút tích luỹ theo ngày
  const W = Math.max(260, ($("#stMain").clientWidth || 340) - 36), H = 170, L = 40, B = 22, T = 8;
  const ax = axisOf(Math.max(1, ...points.map((p) => p.v))), max = ax.max, n = points.length;
  const x = (i) => L + (W - L) * (n === 1 ? 0.5 : i / (n - 1)), y = (v) => T + (H - T - B) * (1 - v / max);
  let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Tổng thời gian tập trung tích luỹ">`;
  for (let k = 0; k <= ax.n; k++) { const v = (max / ax.n) * k; svg += `<line class="gl" x1="${L}" x2="${W}" y1="${y(v)}" y2="${y(v)}"/><text class="ax" x="${L - 6}" y="${y(v) + 3.5}" text-anchor="end">${v ? shortMin(v) : "0"}</text>`; }
  const line = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.v).toFixed(1)}`).join(" ");
  svg += `<path class="area" d="${line} L${x(n - 1).toFixed(1)},${H - B} L${x(0).toFixed(1)},${H - B} Z"/><path class="ln" d="${line}"/>`;
  points.forEach((p, i) => { svg += `<rect class="hit" data-i="${i}" x="${x(i) - (W - L) / Math.max(1, n - 1) / 2}" y="${T}" width="${(W - L) / Math.max(1, n - 1)}" height="${H - T}"/>`; });
  svg += `<text class="ax" x="${L}" y="${H - 6}">${esc(points[0].label)}</text><text class="ax" x="${W}" y="${H - 6}" text-anchor="end">${esc(points[n - 1].label)}</text>`;
  return svg + "</svg>";
}
function bestStreak() {
  const days = Object.keys(state.stats.days).filter(activeOn).sort();
  let best = 0, run = 0, prev = "";
  for (const d of days) { run = prev && addDays(prev, 1) === d ? run + 1 : 1; best = Math.max(best, run); prev = d; }
  return best;
}
function renderStats() {
  $("#stTabs").innerHTML = TABS_ST.map(([k, l]) => `<button role="tab" data-st="${k}" aria-selected="${k === stv.tab}">${l}</button>`).join("");
  const main = $("#stMain");
  $("#stPeriod").hidden = stv.tab === "sum";
  let values, buckets, total, sessions;
  if (stv.tab === "sum") {
    const dm = dayMinutes(), days = Object.keys(dm).filter((d) => dm[d] > 0).sort();
    total = Object.values(dm).reduce((a, b) => a + b, 0); sessions = state.sessions.length;
    const start = !days[0] || days[0] > addDays(todayISO(), -6) ? addDays(todayISO(), -6) : days[0] < addDays(todayISO(), -59) ? addDays(todayISO(), -59) : days[0];
    let acc = Object.entries(dm).filter(([d]) => d < start).reduce((n, [, m]) => n + m, 0);
    const pts = []; for (let d = start; d <= todayISO(); d = addDays(d, 1)) { acc += dm[d] || 0; pts.push({ v: acc, label: `${+d.slice(8)}/${+d.slice(5, 7)}`, key: d }); }
    main.innerHTML = `<span class="label">Tổng quan</span><div class="big-stat"><b>${esc(fmtMin(total))}</b><span class="muted">tập trung · ${sessions} phiên</span></div><div class="chart" id="stChart">${areaChart(pts)}</div>`;
    main._points = pts.map((p) => ({ label: p.label, text: `tổng ${fmtMin(p.v)}` }));
    const allR = Object.values(state.stats.days).reduce((n, x) => n + (x.r || 0), 0);
    const bestDay = Math.max(0, ...Object.values(dm)), longest = Math.max(0, ...state.sessions.map((s) => s.m));
    const showed = Object.keys(state.stats.days).filter(activeOn).length;
    $("#stRec").hidden = false;
    $("#stRec").innerHTML = `<div class="rec"><b>${esc(fmtMin(bestDay))}</b><span>Ngày tốt nhất</span></div><div class="rec mint"><b>${esc(fmtMin(longest))}</b><span>Phiên dài nhất</span></div>
      <div class="rec sky"><b>${showed}</b><span>Ngày có học</span></div><div class="rec peach"><b>${bestStreak()}</b><span>Chuỗi ngày dài nhất</span></div>
      <div class="rec" style="grid-column:1/-1"><b>${allR}</b><span>Thẻ đã ôn</span></div>`;
    renderSubj(null); renderStatsInsight(true);
    return;
  }
  $("#stRec").hidden = true; renderStatsInsight(false);
  const per = periodOf(stv.tab, stv.off);
  $("#stLabel").textContent = per.label;
  $("#stNext").disabled = stv.off === 0;
  values = bucketValues(stv.tab, per); buckets = per.buckets;
  total = values.reduce((a, b) => a + b, 0);
  sessions = state.sessions.filter((s) => minIn(s, per.from, per.to) > 0).length;
  main.innerHTML = `<span class="label">${esc(TABS_ST.find((x) => x[0] === stv.tab)[1])}</span><div class="big-stat"><b>${esc(fmtMin(total))}</b><span class="muted">tập trung · ${sessions} phiên</span></div>
    <div class="chart" id="stChart">${barChart(values, buckets)}</div>
    <details><summary class="small muted">Xem dạng bảng</summary><table class="data-table"><tbody>${values.map((v, i) => (v ? `<tr><td>${esc(buckets[i].label)}</td><td>${esc(fmtMin(v))}</td></tr>` : "")).join("") || `<tr><td>Chưa có phiên nào</td><td></td></tr>`}</tbody></table></details>`;
  main._points = values.map((v, i) => ({ label: buckets[i].label, text: fmtMin(v) }));
  renderSubj(per);
}
function renderSubj(per) {
  const by = {};
  for (const s of state.sessions) { const m = per ? minIn(s, per.from, per.to) : s.m; if (m > 0) by[s.subj] = (by[s.subj] || 0) + m; }
  const rows = Object.entries(by).sort((a, b) => b[1] - a[1]), max = rows[0]?.[1] || 1;
  $("#stSubj").innerHTML = `<span class="label">Theo môn</span>` + (rows.length ? `<ul class="subj-bars">${rows.map(([id, m]) => `<li><span>${esc(subjOf(id).name)}</span><span>${esc(fmtMin(m))}</span><span class="trk"><i style="width:${Math.max(4, Math.round((m / max) * 100))}%"></i></span></li>`).join("")}</ul>`
    : `<p class="muted small">Chưa có phiên tập trung nào trong khoảng này. Bấm “Tập trung” ở màn Hôm nay để bắt đầu.</p>`);
}
function showTip(target) {
  const main = $("#stMain"), chart = $("#stChart"); if (!chart || !main._points) return;
  const i = +target.dataset.i, p = main._points[i]; if (!p) return;
  $$("#stChart .hit.on").forEach((h) => h.classList.remove("on")); target.classList.add("on");
  const r = target.getBoundingClientRect(), c = chart.getBoundingClientRect();
  let tip = $("#stTip"); if (!tip) { tip = document.createElement("div"); tip.id = "stTip"; tip.className = "tip"; chart.appendChild(tip); }
  tip.textContent = `${p.label}: ${p.text}`;
  tip.style.left = clamp(r.left - c.left + r.width / 2, 50, c.width - 50) + "px"; tip.style.top = "0px";
}
