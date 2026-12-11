// ================= Đồng bộ lịch từ file .ics (Moodle, thời khoá biểu, lịch Google / Apple / Outlook) =================
// App không tự đăng nhập Moodle được, nên lịch đi qua file .ics. Mỗi lần nhập lại, app so với Lịch đang có theo mã sự kiện (UID):
// việc mới thì thêm, việc đổi ngày giờ thì cập nhật, việc không còn trong file thì đề nghị gỡ.

const ENT = { nbsp: " ", amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
const icsText = (s) => String(s || "").replace(/\\n/gi, "\n").replace(/\\([,;\\])/g, "$1").replace(/<[^>]+>/g, " ")
  .replace(/&(#x[0-9a-f]{1,6}|#\d{1,7}|[a-z]{2,6});/gi, (m, e) => {
    if (e[0] !== "#") return ENT[e.toLowerCase()] ?? m;
    const n = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : +e.slice(1);
    return n > 0 && n <= 0x10ffff && !(n >= 0xd800 && n <= 0xdfff) ? String.fromCodePoint(n) : m;
  }).replace(/[ \t ]+/g, " ").replace(/ ?\n ?/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
const pad2 = (n) => String(n).padStart(2, "0");

// giờ ghi kèm múi (TZID) → giờ Paris. Không ghi múi, múi Paris hoặc tên múi lạ (kiểu Outlook) thì coi như giờ Paris.
function zoneOffset(ts, tz) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" })
    .formatToParts(new Date(ts)).map((x) => [x.type, x.value]));
  return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second) - ts;
}
function wallToUtc(y, mo, d, h, mi, tz) { const g = Date.UTC(y, mo - 1, d, h, mi); return g - zoneOffset(g - zoneOffset(g, tz), tz); }
function icsWhen(v, tzid = "") {
  const m = String(v || "").trim().match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?/i);
  if (!m) return { date: "", time: "" };
  const iso = validDate(`${m[1]}-${m[2]}-${m[3]}`);
  if (!iso || !m[4]) return { date: iso, time: "" };
  const tz = String(tzid).replace(/^"|"$/g, "").replace(/^\/[^/]+\/(?=[^/]+\/[^/]+$)/, "");
  let ts = null;
  if (m[7]) ts = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
  else if (tz && !/^europe\/paris$/i.test(tz)) { try { ts = wallToUtc(+m[1], +m[2], +m[3], +m[4], +m[5], tz); } catch { ts = null; } }
  if (ts === null || !isFinite(ts)) return { date: iso, time: `${m[4]}:${m[5]}` };
  const p = parisParts(ts);
  return { date: p.date, time: `${pad2(p.h)}:${pad2(p.mi)}` };
}

// tách file thành các sự kiện thô: gỡ dòng gập, bỏ khối lồng bên trong (VALARM cũng có DESCRIPTION riêng), giữ múi giờ của từng mốc
function icsEvents(text) {
  const lines = String(text || "").replace(/^﻿/, "").replace(/\r\n?/g, "\n").replace(/\n[ \t]/g, "").split("\n");
  const out = []; let cur = null, depth = 0;
  for (const line of lines) {
    const raw = line.trim(); if (!raw) continue;
    const up = raw.toUpperCase();
    if (up === "BEGIN:VEVENT") { cur = { EXDATE: [] }; depth = 0; continue; }
    if (!cur) continue;
    if (up.startsWith("BEGIN:")) { depth++; continue; }
    if (up.startsWith("END:")) { if (depth) depth--; else { out.push(cur); cur = null; } continue; }
    if (depth) continue;
    let i = -1, q = false;
    for (let j = 0; j < raw.length; j++) { const c = raw[j]; if (c === '"') q = !q; else if (c === ":" && !q) { i = j; break; } }
    if (i < 1) continue;
    const head = raw.slice(0, i), k = head.split(";")[0].toUpperCase(), val = raw.slice(i + 1);
    const tz = (head.match(/;TZID=("[^"]*"|[^;]*)/i) || [])[1] || "";
    if (k === "EXDATE") cur.EXDATE.push(...val.split(",").map((x) => icsWhen(x, tz).date).filter(Boolean));
    else if (!(k in cur)) { cur[k] = val; if (tz) cur[k + "@"] = tz; }
  }
  return out;
}

// lặp lại (RRULE): các kiểu thường gặp ở thời khoá biểu — hằng ngày, hằng tuần (có BYDAY), hằng tháng theo ngày, hằng năm
const ICS_WD = { MO: 0, TU: 1, WE: 2, TH: 3, FR: 4, SA: 5, SU: 6 };
function icsRepeat(start, rule, from, to, skip = []) {
  const r = Object.fromEntries(String(rule || "").split(";").map((x) => x.split("=")).filter((x) => x.length === 2).map(([k, v]) => [k.toUpperCase(), v.toUpperCase()]));
  const step = Math.max(1, parseInt(r.INTERVAL, 10) || 1), count = parseInt(r.COUNT, 10) || 0;
  const until = r.UNTIL ? icsWhen(r.UNTIL).date : "", last = until && until < to ? until : to;
  const out = [], off = new Set(skip);
  let n = 0, guard = 0;
  const take = (d) => { if (d < start) return true; n++; if (count && n > count) return false; if (d > last) return false; if (d >= from && !off.has(d)) out.push(d); return out.length < 60; };
  const wd = (iso) => (new Date(iso + "T12:00:00Z").getUTCDay() + 6) % 7;
  if (r.FREQ === "DAILY") {
    let d = start;
    if (!count && d < from) d = addDays(d, Math.floor(Math.max(0, diffDays(from) - diffDays(d)) / step) * step);
    while (guard++ < 2000 && take(d)) d = addDays(d, step);
  } else if (r.FREQ === "WEEKLY") {
    const days = (r.BYDAY ? r.BYDAY.split(",").map((x) => ICS_WD[x.replace(/^[+-]?\d+/, "")]).filter((x) => x !== undefined) : [wd(start)]).sort((a, b) => a - b);
    let week = addDays(start, -wd(start));
    if (!count && week < from) week = addDays(week, Math.floor(Math.max(0, diffDays(from) - diffDays(week) - 7) / (7 * step)) * 7 * step);
    let go = true;
    while (go && guard++ < 600) { for (const k of days.length ? days : [wd(start)]) if (!(go = take(addDays(week, k)))) break; week = addDays(week, 7 * step); }
  } else if ((r.FREQ === "MONTHLY" && !r.BYDAY && !r.BYSETPOS) || r.FREQ === "YEARLY") {
    const [y, mo, d] = start.split("-").map(Number), per = r.FREQ === "YEARLY" ? 12 * step : step;
    for (let i = 0; guard++ < 400; i++) { const t = (mo - 1) + i * per, iso = validDate(`${y + Math.floor(t / 12)}-${pad2((t % 12) + 1)}-${pad2(d)}`); if (iso && !take(iso)) break; if (y + Math.floor(t / 12) > +to.slice(0, 4) + 1) break; }
  } else return [start];
  return out;
}

// Loại việc theo tên (tên đã bỏ dấu, viết thường): nghỉ, đóng cửa; thi; hạn nộp (kể cả quiz Moodle sắp đóng); còn lại là sự kiện.
const ICS_HOLI = /(?:^| )(vacances|conges?|feries?|pont|interruption pedagogique|pause pedagogique)(?: |$)/;
const ICS_SHUT = /(?:^| )(fermeture (administrative|annuelle|exceptionnelle|du campus|de l universite|des batiments)|campus ferme|universite fermee|blocage|blocus)(?: |$)/;
const ICS_EXAM = /(?:^| )(examens?|exams?|partiels?|epreuves?|controles?|cc ?\d*|ds ?\d*|devoirs? surveilles?|devoirs? sur table|(?:tp|td|tme) notes?|soutenances?|rattrapages?|interros?|interrogations?|oral|oraux)(?: |$)/;
const ICS_QUIZ = /(?:^| )(tests?|quiz|quizz|qcm|questionnaires?)(?: |$)/;
const ICS_OPEN = /(?:^| )(ouvre|ouverture|opens?|debut|debute|commence)(?: |$)/;
const ICS_DUE = /(?:^| )(ferme|fermeture|closes?|se termine|cloture|date limite|echeance|a rendre|a remettre|a deposer|est du|est due|is due|due|doit etre (rendu|remis|termine|depose)e?|depot|remise|rendu|devoirs?|dm ?\d*|compte rendu|rapport)(?: |$)/;
function icsType(title) {
  const low = norm(title), open = ICS_OPEN.test(low), due = ICS_DUE.test(low);
  if (ICS_SHUT.test(low)) return "closure";
  if (ICS_HOLI.test(low)) return "holiday";
  if (ICS_EXAM.test(low)) return due && !open && /(?:^| )(ferme|fermeture|closes?|se termine|cloture)(?: |$)/.test(low) ? "deadline" : "exam";
  if (ICS_QUIZ.test(low)) return open ? "event" : due ? "deadline" : "exam";
  return due ? "deadline" : "event";
}

// đọc cả file: trả về mọi sự kiện (đã mở các lần lặp trong khoảng from…to), mỗi sự kiện có mã uid ổn định qua các lần nhập
function parseICS(text, from = addDays(todayISO(), -1), to = addDays(todayISO(), 150)) {
  const raw = icsEvents(text), moved = new Map();
  for (const e of raw) if (e["RECURRENCE-ID"] && e.UID) { const d = icsWhen(e["RECURRENCE-ID"], e["RECURRENCE-ID@"]).date; if (d) moved.set(e.UID, [...(moved.get(e.UID) || []), d]); }
  const out = [];
  for (const e of raw) {
    const title = icsText(e.SUMMARY).replace(/\n/g, " ").slice(0, 160); if (!title) continue;
    if (/^CANCELL?ED$/i.test((e.STATUS || "").trim())) continue;
    const k = e.DTSTART ? "DTSTART" : e.DUE ? "DUE" : "DTEND", s = icsWhen(e[k], e[k + "@"]), en = icsWhen(e.DTEND, e["DTEND@"]);
    const type = icsType(title);
    const base = { type, title, time: s.time, end: s.time && en.date === s.date && en.time > s.time ? en.time : "", course: icsText(e.CATEGORIES).replace(/\n/g, " ").slice(0, 60), location: icsText(e.LOCATION).replace(/\n/g, " ").slice(0, 80),
      to_submit: type === "deadline" ? "Xem hướng dẫn trên Moodle" : "", details: icsText(e.DESCRIPTION).slice(0, 600) };
    const uid = String(e.UID || "").trim().slice(0, 200);
    if (e.RRULE && s.date && !e["RECURRENCE-ID"]) {
      for (const d of icsRepeat(s.date, e.RRULE, from, to, [...e.EXDATE, ...(moved.get(e.UID) || [])])) out.push({ ...base, date: d, uid: uid ? `${d}~${uid}` : "" });
    } else {
      const rid = e["RECURRENCE-ID"] ? icsWhen(e["RECURRENCE-ID"], e["RECURRENCE-ID@"]).date : "";
      out.push({ ...base, date: s.date, uid: uid ? (rid ? `${rid}~${uid}` : uid) : "" });
    }
  }
  return out.sort(byDate);
}

// So file với Lịch đang có. Mốc "không còn trong file" chỉ tính trong khoảng ngày mà file phủ tới và cùng nguồn lịch (đuôi sau @ của UID).
const uidHost = (u) => { const s = String(u || ""), i = s.lastIndexOf("@"); return i < 0 ? "" : s.slice(i + 1).toLowerCase(); };
function planImport(all) {
  const t = todayISO(), upc = all.filter((e) => !e.date || e.date >= addDays(t, -1));
  const byUid = new Map(state.agenda.filter((a) => a.uid).map((a) => [a.uid, a]));
  const add = [], change = [], same = [], seenKey = new Set();
  for (const e of upc) {
    const k = evKey(e); if (seenKey.has(k) && !e.uid) continue; seenKey.add(k);
    const old = (e.uid && byUid.get(e.uid)) || null;
    if (old) { (old.date !== e.date || (old.time || "") !== e.time || (old.end || "") !== e.end || old.title !== e.title || (old.location || "") !== e.location) ? change.push({ old, e }) : same.push({ old, e }); continue; }
    const dup = state.agenda.find((a) => sameEvent(a, e));
    if (dup) same.push({ old: dup, e }); else add.push(e);
  }
  const hosts = new Set(all.map((e) => uidHost(e.uid)).filter(Boolean)), seen = new Set(all.map((e) => e.uid).filter(Boolean));
  const dates = upc.map((e) => e.date).filter(Boolean).sort(), hi = dates[dates.length - 1] || "";
  const gone = hi ? state.agenda.filter((a) => a.uid && !a.done && !seen.has(a.uid) && hosts.has(uidHost(a.uid)) && a.date && a.date >= t && a.date <= hi) : [];
  return { add: add.slice(0, 80), more: Math.max(0, add.length - 80), change, same, gone, total: all.length, past: all.length - upc.length };
}
function applyImport(plan, pick, source) {
  let nAdd = 0, nChg = 0, nDel = 0;
  for (const { old, e } of plan.same) { let f = false; for (const k of ["uid", "end", "course", "location", "details"]) if (!old[k] && e[k]) { old[k] = e[k]; f = true; } if (f) touch(old); }
  for (const { old, e } of plan.change.filter((_, i) => pick.chg.has(i))) { Object.assign(old, { title: e.title, date: e.date, time: e.time, end: e.end, location: e.location || old.location, course: e.course || old.course, details: e.details || old.details, type: e.type }); touch(old); nChg++; }
  for (const a of plan.gone.filter((_, i) => pick.del.has(i))) { dropEvent(a.id); nDel++; }
  nAdd = mergeEvents(plan.add.filter((_, i) => pick.add.has(i)), source); // mergeEvents sắp lại lịch và lưu
  lsSet("calSync", new Date().toISOString());
  return { nAdd, nChg, nDel };
}
const whenTxt = (e) => `${e.date ? longDate(e.date) : "chưa rõ ngày"}${e.time ? ` · ${e.time}${e.end ? "–" + e.end : ""}` : ""}`;
const shortWhen = (e) => `${e.date ? `${wdOf(e.date)} ${+e.date.slice(8)}/${+e.date.slice(5, 7)}` : "chưa rõ ngày"}${e.time ? ` · ${e.time}${e.end ? "–" + e.end : ""}` : ""}`;
function openImportSheet(plan, source) {
  // thêm và đổi ngày thì chọn sẵn; gỡ thì để bạn tự tick (file xuất thiếu một phần không được làm mất mốc thật)
  const row = (kind, i, tag, cls, title, sub) => `<label class="pick-row" data-k="${kind}"><input type="checkbox" data-k="${kind}" data-i="${i}"${kind === "del" ? "" : " checked"}><span class="tag ${cls}">${tag}</span><span class="pick-t"><strong>${esc(title)}</strong><span class="faint small">${sub}</span></span></label>`;
  const adds = plan.add.map((e, i) => row("add", i, typeOf(e.type).label, typeOf(e.type).cls, e.title, esc(whenTxt(e))));
  const chgs = plan.change.map(({ old, e }, i) => row("chg", i, "Đổi lịch", "c-deadline", e.title, `<s>${esc(shortWhen(old))}</s> → ${esc(shortWhen(e))}`));
  const dels = plan.gone.map((a, i) => row("del", i, "Gỡ", "c-closure", a.title, `${esc(whenTxt(a))} · không còn trong file`));
  const n = adds.length + chgs.length + dels.length;
  const note = [plan.same.length ? `${plan.same.length} việc đã có sẵn, giữ nguyên` : "", plan.past ? `${plan.past} việc đã qua, bỏ qua` : "", plan.more ? `còn ${plan.more} việc xa hơn, lần sau nhập tiếp` : ""].filter(Boolean).join(" · ");
  openSheet({ title: `Lịch trong file: ${n} thay đổi`, html: `
    <p class="muted small">Bỏ chọn những dòng bạn không muốn áp dụng.${dels.length ? " Việc không còn trong file chỉ bị gỡ khi bạn tick." : ""}${note ? " " + esc(note) + "." : ""}</p>
    <div class="pick">${adds.length ? `<p class="label group-h">Việc mới (${adds.length})</p>${adds.join("")}` : ""}${chgs.length ? `<p class="label group-h">Đổi ngày giờ (${chgs.length})</p>${chgs.join("")}` : ""}${dels.length ? `<p class="label group-h">Không còn trong file (${dels.length}) · tick để gỡ</p>${dels.join("")}` : ""}</div>
    <button class="btn primary block" id="evAdd">${icon("calendar")} Cập nhật Lịch</button>`,
    onMount: (el) => $("#evAdd", el).addEventListener("click", () => {
      const pick = { add: new Set(), chg: new Set(), del: new Set() };
      $$("input[data-k]", el).forEach((c) => { if (c.checked) pick[c.dataset.k].add(+c.dataset.i); });
      const r = applyImport(plan, pick, source);
      closeSheet(); render();
      const parts = [r.nAdd ? `thêm ${r.nAdd}` : "", r.nChg ? `đổi ${r.nChg}` : "", r.nDel ? `gỡ ${r.nDel}` : ""].filter(Boolean);
      toast(parts.length ? `Đã cập nhật Lịch: ${parts.join(", ")} mốc` : "Lịch không có gì đổi");
    }) });
}
// đọc nội dung lịch (từ file hoặc chữ dán vào) và nói rõ kết quả; trả về chuỗi lỗi để hiện ngay trong bảng
function readCalendar(text, source = "moodle") {
  const s = String(text || "");
  if (!s.trim()) return "File trống. Xuất lại lịch từ Moodle rồi chọn file mới nhé.";
  if (!/BEGIN:VCALENDAR|BEGIN:VEVENT/i.test(s)) return /<html|<!doctype/i.test(s.slice(0, 2000))
    ? "File này là một trang web chứ không phải lịch: có thể Moodle đòi đăng nhập lại lúc tải. Đăng nhập Moodle rồi bấm Exporter lần nữa."
    : "Đây không phải file lịch .ics (không thấy BEGIN:VCALENDAR). File xuất từ Moodle thường tên là icalexport.ics.";
  const all = parseICS(s);
  if (!all.length) return "Lịch trong file đang trống (0 sự kiện). Trên Moodle, chọn “Tous les événements” và khoảng thời gian dài nhất rồi xuất lại.";
  const plan = planImport(all);
  if (plan.total === plan.past) { const lastDay = all.map((e) => e.date).filter(Boolean).sort().pop(); return `File có ${plan.total} sự kiện nhưng đều đã qua${lastDay ? ` (gần nhất: ${longDate(lastDay)})` : ""}. Khi xuất, chọn khoảng thời gian có các ngày sắp tới.`; }
  if (!plan.add.length && !plan.change.length && !plan.gone.length) {
    applyImport(plan, { add: new Set(), chg: new Set(), del: new Set() }, source);
    closeSheet(); render(); toast(`Lịch đã khớp với file: ${plan.same.length} việc sắp tới đều có sẵn`, 4200);
    return "";
  }
  openImportSheet(plan, source);
  return "";
}
function openMoodle() {
  const last = lsGet("calSync");
  openSheet({ title: "Đồng bộ lịch từ Moodle", html: `
    <p class="small muted">Moodle chỉ cho chính bạn đăng nhập, nên lịch đi qua một file .ics. Mỗi lần nhập lại, app thêm việc mới, cập nhật việc đổi ngày và gỡ việc đã bị huỷ.${last ? ` Lần nhập gần nhất: ${esc(timeAgo(last))}.` : ""}</p>
    <ol class="loop"><li><span>Mở Moodle bằng trình duyệt (Safari, không phải app Moodle) → <b>Calendrier</b> → <b>Importer ou exporter des calendriers</b> → <b>Exporter le calendrier</b>.</span></li><li><span>Chọn <b>Tous les événements</b> và khoảng thời gian dài nhất, bấm <b>Exporter</b>. Trên iPhone, bấm <b>Tải về</b>: file <b>icalexport.ics</b> nằm trong Tệp → Bản tải về.</span></li><li><span>Chọn file đó ở đây. File .ics của thời khoá biểu hay lịch Google cũng đọc được.</span></li></ol>
    <label class="drop">${icon("upload")}<span id="mdDrop">Chọn file .ics</span><input type="file" id="mdFile" class="vh"></label>
    <div class="small" id="mdMsg" role="status"></div>
    <details class="paste-alt"><summary>Không chọn được file? Dán nội dung</summary><textarea id="mdText" rows="4" placeholder="BEGIN:VCALENDAR…" autocapitalize="off" autocomplete="off" spellcheck="false"></textarea><button class="btn sm" id="mdPaste">Đọc nội dung đã dán</button></details>`,
    onMount: (el) => {
      const say = (msg) => { if (!msg || !el.isConnected) return; const box = $("#mdMsg", el); box.innerHTML = `<span class="err">${esc(msg)}</span>`; box.scrollIntoView({ block: "nearest" }); };
      $("#mdFile", el).addEventListener("change", async (ev) => {
        const f = ev.target.files[0]; if (!f) return;
        if (f.size > 5e6) return say("File quá lớn (trên 5 MB) nên không phải file lịch. Chọn lại file .ics nhé.");
        let text = "";
        try { text = await f.text(); } catch { return say("Không đọc được file này. Thử tải lại file từ Moodle."); }
        ev.target.value = "";
        say(readCalendar(text));
      });
      $("#mdPaste", el).addEventListener("click", () => say(readCalendar($("#mdText", el).value)));
    } });
}
