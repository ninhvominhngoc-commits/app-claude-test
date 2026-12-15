// ================= Hôm nay: một việc nên làm ngay, 3 mục tiêu ngày, nút Tập trung =================
// Không có trò chơi: app chỉ chọn giúp bạn việc quan trọng nhất lúc này và cho thấy hôm nay đã làm được gì.

// việc quan trọng nhất lúc này: phiên đang chạy → thi trong 7 ngày / hạn nộp trong 3 ngày → thẻ đến hạn → tập trung → luyện
function nowAction() {
  if (state.focus?.endAt) return null; // đang tập trung: nút lớn đã hiện giờ còn lại
  if (liveRule("sleep")) return { k: "rest", ic: "moon", t: "Đến giờ ngủ rồi", s: "Ngủ đủ giấc giúp nhớ bài lâu hơn. Mai học tiếp nhé.", acts: [] };
  const live = liveRule("study");
  if (live && lsGet("ruleRun") !== blockKey(live)) return { k: "rule", ic: "sun", t: `Đến giờ: ${live.name}`, s: `Tập trung tới ${hmTxt(live.to)}, còn ${leftTxt(ruleEnd(live) - Date.now())}.${live.strict ? " Phiên nghiêm." : ""}`, acts: [["rule-start", "Bắt đầu", "primary", live.id]] };
  const soon = upcoming(7).find((a) => a.type === "exam" || (a.type === "deadline" && diffDays(a.date) <= 3));
  if (soon) return { k: "soon", ic: soon.type === "exam" ? "pencil" : "calendar", t: `${soon.type === "exam" ? "Thi" : "Hạn nộp"} ${countdown(soon.date)}: ${soon.title}`,
    s: soon.guide ? "Đã có hướng dẫn từng bước, làm tiếp thôi" : "Chia nhỏ việc này rồi bắt đầu phần đầu tiên", acts: [["ev-guide", "Hướng dẫn", "", soon.id], ["focus-task", "Tập trung làm", "primary", soon.id]] };
  const due = totalDue();
  if (due) return { k: "review", ic: "cards", t: `Ôn ${due} thẻ đến hạn`, s: `Khoảng ${Math.max(2, Math.round(due * 0.4))} phút. Ôn đúng hạn thì nhớ lâu hơn hẳn đọc lại bài.`, acts: [["review-all", "Ôn ngay", "primary"]] };
  const q = quests(), p = prefs();
  if (q[0].p < 1) { const s = lsGet("focusSubj") ? lastSubject() : null; return { k: "focus", ic: "play", t: `Tập trung ${p.dur} phút`, s: s ? `Môn gần nhất: ${s.name}. Ghi trước mục tiêu phiên để làm nhanh hơn.` : "Ghi trước mục tiêu phiên để làm nhanh hơn.", acts: [["focus-open", "Bắt đầu", "primary"]] }; }
  if (q[2].p < 1) return { k: "practice", ic: "pencil", t: "Luyện 1 bài", s: "Làm một bài đề tương tự, hoặc kể lại một drama bài học cho Mèo Tám chấm.", acts: [["go-drill", "Luyện đề", "primary"]] };
  return { k: "rest", ic: "check", t: "Xong 3 mục tiêu hôm nay", s: "Nghỉ ngơi cho tốt, mai học tiếp nhé.", acts: [] };
}
// dải báo kỳ thi ngay đầu trang (không cần cuộn): kỳ thi gần nhất trong 60 ngày tới; không có thì hạn nộp trong 3 ngày tới
function renderExamBar() {
  const el = $("#hExam"); if (!el) return;
  const exams = upcoming(60).filter((a) => a.type === "exam"), dues = upcoming(3).filter((a) => a.type === "deadline");
  const a = exams[0] || dues[0];
  el.hidden = !a; if (!a) return;
  const isExam = a.type === "exam", list = isExam ? exams : dues, kind = isExam ? "Thi" : "Hạn nộp", d = diffDays(a.date);
  const when = [`${wdOf(a.date)} ${+a.date.slice(8)}/${+a.date.slice(5, 7)}`, a.time && a.end ? `${a.time}–${a.end}` : a.time, a.location].filter(Boolean).join(" · ");
  const left = d <= 0 ? "hôm nay" : d === 1 ? "ngày mai" : `còn ${d} ngày`;
  el.className = `exam-bar ${isExam ? "is-exam" : "is-due"}${d <= 3 ? " urgent" : ""}`;
  el.innerHTML = `<span class="xb-n">${d <= 0 ? `<b class="w">Hôm<br>nay</b>` : d === 1 ? `<b class="w">Ngày<br>mai</b>` : `<small>còn</small><b>${d}</b><small>ngày</small>`}</span>`
    + `<span class="xb-t"><span class="xb-1"><span class="tag ${isExam ? "c-exam" : "c-deadline"}">${kind}</span><strong>${esc(a.title)}</strong></span><small>${esc(when)}</small></span>`
    + (list.length > 1 ? `<span class="xb-more">+${list.length - 1}</span>` : icon("chevron", "faint"));
  el.setAttribute("aria-label", `${kind} ${left}: ${a.title}, ${when}${list.length > 1 ? `. Còn ${list.length - 1} ${isExam ? "kỳ thi" : "hạn nộp"} nữa` : ""}. Mở Lịch`);
}
function updateClock() {
  const el = $("#hClock"); if (!el) return;
  const t = todayISO();
  el.textContent = `${hhmm(Date.now())} · ${wdOf(t)} ${+t.slice(8)}/${+t.slice(5, 7)}`;
}
setInterval(updateClock, 20000);
function renderHero() {
  const g = greeting(), p = prefs();
  $("#hHello").textContent = g.mood === "sleep" ? "Khuya rồi, ngủ sớm nha" : `${g.pre} ${g.word}!`;
  updateClock();
  const n = nowAction(), box = $("#hNow");
  box.hidden = !n;
  if (n) box.className = "now-card k-" + n.k;
  if (n) box.innerHTML = `<span class="now-ic">${icon(n.ic)}</span><div class="now-txt"><span class="label">Việc nên làm bây giờ</span><strong>${esc(n.t)}</strong><span class="small">${esc(n.s)}</span></div>`
    + (n.acts.length ? `<div class="now-acts">${n.acts.map(([a, l, c, id]) => `<button class="btn sm ${c}" data-act="${a}"${id ? ` data-id="${esc(id)}"` : ""}>${esc(l)}</button>`).join("")}</div>` : "");
  // bức tranh nền chấm bi: hình dán đổi theo tình hình và theo điểm (nền hồng ban ngày, xanh bạc hà khi đang tập trung, tím có trăng sao ban đêm) + 5 trái tim theo điểm hôm nay + hàng số liệu (điểm, phút tập trung, mục tiêu)
  const sc = dayScore(), done = quests().filter((x) => x.p >= 1).length, cat = $("#hCat"), mood = catMood(sc.score), key = `${mood}:${sc.score}`;
  if (cat.dataset.k !== key) {
    cat.innerHTML = `<span class="cat-scene">${sceneSvg(mood, catPose(sc.score, mood))}</span><span class="cat-say">${esc(catSays(sc.score, mood))}</span>${heartsHtml(sc.score)}`;
    cat.dataset.k = key; cat.dataset.mood = mood; cat.dataset.lvl = String(sc.score);
  }
  cat.setAttribute("aria-label", `Điểm hôm nay ${sc.score} trên 100, ${Math.floor(sc.score / 20)} trên 5 trái tim. Xem cách tính điểm`);
  $("#hStats").innerHTML = `<span><small>Điểm</small><b>${sc.score}</b></span><span><small>Tập trung</small><b>${sc.f < 60 ? `${sc.f}<em>phút</em>` : esc(shortMin(sc.f))}</b></span><span><small>Mục tiêu</small><b>${done}<em>/3</em></b></span>`;
  $("#hStats").setAttribute("aria-label", `Điểm hôm nay ${sc.score}, tập trung ${fmtMin(sc.f)}, mục tiêu ${done} trên 3. Xem chi tiết`);
  // đồng hồ LCD: chưa chạy thì hiện số phút đã chọn, đang chạy thì đếm ngược
  const f = state.focus?.endAt ? state.focus : null, dur = focusPick.dur || p.dur;
  if (!focusPick.subject || !subjects().some((s) => s.id === focusPick.subject)) focusPick.subject = lastSubject().id;
  const shown = f ? fmtLeft(f.endAt - Date.now()) : `${dur}:00`;
  $("#wFocus").classList.toggle("on", !!f);
  $("#wFocusLabel").innerHTML = f ? `<span class="t-name">${f.strict ? "Đang tập trung nghiêm" : "Đang tập trung"}</span>` : `<span class="t-name">${esc(subjOf(focusPick.subject).name)}</span>${icon("down", "xs")}`;
  $("#wFocusLabel").setAttribute("aria-label", f ? "Mở đồng hồ tập trung" : `Môn: ${subjOf(focusPick.subject).name}. Đổi môn và ghi mục tiêu phiên`);
  $("#wFocusState").textContent = f ? "Đang tập trung" : "Tập trung";
  $("#wFocus [data-left]").textContent = shown;
  $("#wLcd").innerHTML = lcdSvg(shown);
  $("#hStepper").hidden = !!f;
  $("#hStrict").hidden = !!f;
  $("#hDur").textContent = `${dur} phút`;
  $("#hStartTxt").textContent = f ? "Mở đồng hồ" : "Bắt đầu";
  const sk = streak();
  $("#hStreak").innerHTML = `${icon("flame")} ${sk}`;
  $("#hStreak").setAttribute("aria-label", `Chuỗi ${sk} ngày học liên tiếp. Xem điểm và lịch học`);
  renderRules(); renderHomeInsight();
}

// một chạm là tập trung ngay: môn gần nhất, số phút đang chọn, mục tiêu đã điền (nếu có); nghiêm = không có nút dừng sớm
function startNow(strict) {
  if (state.focus?.endAt) return openFocus();
  if (!focusPick.subject || !subjects().some((s) => s.id === focusPick.subject)) focusPick.subject = lastSubject().id;
  if (!focusPick.dur) focusPick.dur = prefs().dur;
  $("#fGoal").value = focusPick.goal || "";
  startFocus({ strict: strict === true || !!prefs().strict }); show("focus");
}
function stepDur(d) { focusPick.dur = clamp((focusPick.dur || prefs().dur) + d, 5, 180); sfx("tick"); renderHero(); }

// --- điểm hôm nay: cách tính, 3 mục tiêu, lịch nhiệt tháng ---
function openQuests() {
  const q = quests(), n = streak(), best = bestStreak(), t = todayISO(), sc = dayScore(), MAX = [60, 25, 15];
  const first = t.slice(0, 8) + "01", pad = (new Date(first + "T12:00:00Z").getUTCDay() + 6) % 7;
  const days = new Date(Date.UTC(+t.slice(0, 4), +t.slice(5, 7), 0)).getUTCDate();
  let heat = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"].map((x) => `<span>${x}</span>`).join("") + '<i class="pad"></i>'.repeat(pad);
  for (let k = 1; k <= days; k++) {
    const iso = t.slice(0, 8) + String(k).padStart(2, "0"), x = state.stats.days[iso] || {}, v = iso > t ? 0 : dayScore(iso).score;
    heat += `<i class="${v >= 80 ? "l3" : v >= 40 ? "l2" : v > 0 ? "l1" : ""} ${x.gold ? "gold" : ""} ${iso === t ? "today" : ""}" title="${iso}: ${v} điểm"></i>`;
  }
  const rows = q.map((x, i) => `<li><span class="qdot ${x.p >= 1 ? "done" : ""}" style="--p:${x.p.toFixed(2)};--chart:${x.col}">${x.p >= 1 ? icon("check") : ""}</span><span>${esc(x.t)}<small>${esc(x.v)} · <b>+${sc.parts[i]}</b>/${MAX[i]} điểm</small></span>${x.p < 1 && x.act ? `<button class="btn sm" data-act="${x.act[0]}">${esc(x.act[1])}</button>` : ""}</li>`).join("");
  openSheet({ title: "Điểm hôm nay", html: `<div class="qpanel">
    <div class="sc-top"><div class="sc-cat">${catToday(sc.score)}</div><div><b class="sc-num">${sc.score}</b><small>/100</small><div>${heartsHtml(sc.score)}</div><p class="small muted">Mỗi trái tim là 20 điểm: tập trung 60, ôn thẻ 25, luyện 15. Phiên nghiêm bỏ dở bị trừ 10.</p></div></div>
    <ul class="quests">${rows}</ul>
    ${sc.br ? `<p class="small pen">${icon("x")} ${sc.br} phiên bỏ dở hôm nay: −${sc.pen} điểm</p>` : ""}
    <button class="btn soft block" data-go="prog">${icon("target")} Xem tiến độ từng môn</button>
    <div class="heat-head"><p class="w-title">Tháng ${+t.slice(5, 7)}</p><span class="flame">${icon("flame")} ${n} ngày liên tiếp</span></div>
    <div class="heat">${heat}</div>
    <p class="small muted">Ô đậm: ngày nhiều điểm; viền vàng: ngày đủ 3 mục tiêu. Kỷ lục chuỗi ngày: ${best} ngày. Tổng ${esc(fmtMin(totalMin()))} tập trung.</p></div>` });
}

// thanh tab dưới đáy: nếu vùng nhìn thấy thật ngắn hơn khung trang một chút (thanh của app che mép dưới), đẩy thanh lên cho thấy;
// chênh lệch lớn là bàn phím đang mở thì để yên như app bình thường
(() => {
  const vv = window.visualViewport; if (!vv) return;
  let raf = 0;
  const sync = () => {
    raf = 0;
    const gap = Math.round(window.innerHeight - (vv.height + vv.offsetTop));
    document.documentElement.style.setProperty("--vv-shift", gap > 0 && gap <= 140 ? `${-gap}px` : "0px");
  };
  const later = () => { if (!raf) raf = requestAnimationFrame(sync); };
  vv.addEventListener("resize", later); vv.addEventListener("scroll", later); window.addEventListener("scroll", later, { passive: true });
  sync();
})();

// iPhone: sau khi bàn phím cất đi (vừa gửi câu hỏi chẳng hạn), khung nhìn của trang có khi chưa được trình duyệt tính lại ngay: thanh dính lệch chỗ,
// vùng bàn phím vừa che chưa được vẽ lại, mãi tới lần cuộn kế tiếp mới đúng. Lúc đang chờ câu trả lời thì chẳng có lần cuộn nào, nên tự nhích trang 1px
// rồi trả về chỗ cũ ở khung hình sau: đủ để trình duyệt tính lại, mắt không thấy gì. Không đụng vào khi tay đang chạm, đang gõ ô khác hay trang đang cuộn.
if (!finePointer) (() => {
  let touching = false, timers = [];
  const isField = (el) => !!el && (el.tagName === "TEXTAREA" || el.isContentEditable || (el.tagName === "INPUT" && !/^(checkbox|radio|button|submit|reset|range|file|color|image)$/.test(el.type)));
  for (const [ev, on] of [["touchstart", true], ["touchend", false], ["touchcancel", false]]) document.addEventListener(ev, () => { touching = on; }, { passive: true, capture: true });
  const nudge = () => {
    if (touching || isField(document.activeElement)) return;
    const y = window.scrollY;
    requestAnimationFrame(() => {
      if (touching || window.scrollY !== y) return; // trang đang cuộn (mượt hoặc theo đà): trình duyệt đang tự cập nhật khung nhìn rồi
      if (document.documentElement.scrollHeight - window.innerHeight < 1) return;
      const y1 = y >= 1 ? y - 1 : y + 1;
      window.scrollTo({ top: y1, left: window.scrollX, behavior: "auto" });
      requestAnimationFrame(() => { if (!touching && Math.abs(window.scrollY - y1) < 1) window.scrollTo({ top: y, left: window.scrollX, behavior: "auto" }); });
    });
  };
  document.addEventListener("focusout", (e) => {
    if (!isField(e.target)) return;
    timers.forEach(clearTimeout);
    timers = [450, 1100].map((ms) => setTimeout(nudge, ms));
  });
})();
