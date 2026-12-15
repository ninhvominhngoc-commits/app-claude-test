
// ================= điều hướng =================
const TABS = ["home", "study", "review", "agenda", "inbox"];
const MAIN = TABS;
const IMMERSIVE = ["course", "session", "focus", "stats", "prog", "drill"];
const START = location.hash.slice(1);
function show(v) {
  if (v === "course" && !curCourse()) { const id = lsGet("cur"); if (state.courses.some((c) => c.id === id)) state.cur = id; else v = "study"; }
  if (v === "session" && !sess.queue) v = "review";
  if (v === "drill" && !dr.examId) v = "study";
  if (![...MAIN, ...IMMERSIVE].includes(v)) v = "home";
  if (state.view === "course" && v !== "course" && chatAbort) chatAbort.abort();
  state.view = v;
  const imm = IMMERSIVE.includes(v);
  MAIN.forEach((x) => ($("#v-" + x).hidden = x !== v));
  IMMERSIVE.forEach((x) => ($("#v-" + x).hidden = x !== v));
  $("#main").hidden = imm; $(".tabbar").hidden = imm;
  document.body.classList.toggle("immersive", imm);
  document.body.classList.toggle("at-home", v === "home");
  $$(".tab").forEach((b) => (b.dataset.v === v ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current")));
  if (location.hash.slice(1) !== v) history.replaceState(null, "", "#" + v);
  if (v !== "session") render(v);
  if (v === "course") requestAnimationFrame(() => scrollToEnd(false)); else window.scrollTo(0, 0);
}
function render(v = state.view) {
  renderBadges();
  if (v === "home") renderHome();
  else if (v === "study") renderStudy();
  else if (v === "review") renderReview();
  else if (v === "agenda") renderAgenda();
  else if (v === "inbox") renderInbox();
  else if (v === "prog") renderProgress();
  else if (v === "drill") renderDrill();
  else if (v === "stats") renderStats();
  else if (v === "focus") renderFocus();
  else if (v === "course" && !chatAbort) renderCourse();
}
window.addEventListener("hashchange", () => { const v = location.hash.slice(1); if (v && v !== state.view) show(v); });

// ================= hành động (một bộ lắng nghe cho cả trang) =================
const ACTIONS = {
  "copy-brief": () => copyText(briefingPrompt(), "lệnh briefing"),
  "paste-brief": openPasteBrief,
  "read-mail": () => runMail(+lsGet("mailDays", "7") || 7),
  "review-all": () => { closeSheet(); startSession(deckList().map((d) => d.id)); },
  "deck-start": (el) => startSession([el.dataset.deck]),
  "add-course": openAddCourse,
  "open-course": (el) => { state.cur = el.dataset.id; lsSet("cur", state.cur); show("course"); },
  "add-event": openAddEvent,
  "plan": openPlan,
  "ev-menu": (el) => openEvMenu(el.dataset.id),
  "ev-done": (el) => { const a = state.agenda.find((x) => x.id === el.dataset.id); if (a) { a.done = !a.done; touch(a); saveAgenda(); } closeSheet(); render(); },
  "ev-del": (el) => {
    const a = state.agenda.find((x) => x.id === el.dataset.id); if (!a) return;
    openConfirm({ title: "Xoá mốc này?", text: `“${a.title}” sẽ bị xoá khỏi lịch.`, yes: "Xoá", danger: true,
      onYes: () => { dropEvent(a.id); saveAgenda(); render(); toast("Đã xoá khỏi lịch"); } });
  },
  "jump-day": (el) => jumpDay(el.dataset.date),
  "starter": (el) => send(STARTERS[+el.dataset.i].q, { canned: true }),
  "suggest": (el) => send(SUGGEST[+el.dataset.i][1], { canned: true }),
  "c-menu": openCourseMenu,
  "c-cards": openCardsSheet,
  "c-range": openRangeSheet,
  "c-exam": openExamSheet,
  "c-speed": () => {
    state.prefs = { ...(state.prefs || {}), deep: !deepMode() }; save("prefs", state.prefs);
    closeSheet(); toast(deepMode() ? `${TUTOR_NAME} sẽ nghĩ kỹ rồi mới kể (chờ lâu hơn)` : `${TUTOR_NAME} sẽ kể ngay, chữ ra gần như tức thì`, 3200);
  },
  "c-reset": () => openConfirm({ title: "Bắt đầu buổi học mới?", text: "Cuộc trò chuyện hiện tại sẽ bị xoá. Flashcards vẫn giữ nguyên.", yes: "Buổi mới",
    onYes: () => { const c = curCourse(); if (!c) return; chatAbort?.abort(); state.chats[c.id] = { turns: [] }; saveChat(c.id); setTimeout(renderCourse, 0); } }),
  "c-delete": () => {
    const c = curCourse(); if (!c) return;
    const n = (state.decks[c.id] || []).length;
    openConfirm({ title: "Xoá tài liệu này?", text: `“${c.title}”, cuộc trò chuyện${n ? ` và ${n} flashcards` : ""} của nó sẽ bị xoá vĩnh viễn.`, yes: "Xoá", danger: true,
      onYes: () => { chatAbort?.abort(); deleteCourse(c); show("study"); toast("Đã xoá tài liệu"); } });
  },
  "copy-check": () => copyText(lastCheck.prompt, "lệnh kiểm chứng"),
  "focus-open": openFocus,
  "settings": openSettings,
  "focus-subj": (el) => { focusPick.subject = el.dataset.id; lsSet("focusSubj", el.dataset.id); openFocus(); },
  "go-drill": () => { closeSheet(); studySeg = "exams"; show("study"); },
  "add-exam": openAddExam,
  "ex-pick": (el) => openExamPick(el.dataset.id),
  "ex-go": (el) => startDrill(el.dataset.id, +el.dataset.n),
  "ex-del": (el) => deleteExam(el.dataset.id),
  "moodle": openMoodle,
  "mail-help": openMailHelp,
  "ev-guide": (el) => openGuide(el.dataset.id),
  "go-study": () => { closeSheet(); show("study"); },
  "add-found": () => lastCheck.events.length && openEventsSheet(lastCheck.events, "kiểm tra"),
  "quests": openQuests,
  // khung giờ học / giờ ngủ
  "rule-new": (el) => openRule(null, { from: el.dataset.from, to: el.dataset.to }),
  "rule-edit": (el) => openRule(el.dataset.id),
  "rule-start": (el) => { const r = ruleList().find((x) => x.id === el.dataset.id); if (r && ruleActive(r)) startRule(r, false); else render(); },
  // từ một hạn nộp: mở Tập trung với mục tiêu phiên điền sẵn
  "focus-task": (el) => { const a = state.agenda.find((x) => x.id === el.dataset.id); if (a) focusPick.goal = a.title.slice(0, 120); openFocus(); },
};
document.addEventListener("click", (e) => {
  const go = e.target.closest("[data-go]");
  if (go && !e.target.closest("[data-act]")) { closeSheet(); show(go.dataset.go); return; }
  const a = e.target.closest("[data-act]");
  if (a && !a.disabled && ACTIONS[a.dataset.act]) ACTIONS[a.dataset.act](a, e);
});
$$(".tab").forEach((b) => b.addEventListener("click", () => show(b.dataset.v)));

// học
$("#suggest").innerHTML = SUGGEST.map(([l], i) => `<button class="chip" data-act="suggest" data-i="${i}">${esc(l)}</button>`).join("");
$("#chatIn").addEventListener("input", () => { autoGrow(); updateComposer(); });
$("#chatIn").addEventListener("keydown", (e) => { if (finePointer && e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); send($("#chatIn").value); } });
$("#sendBtn").addEventListener("click", () => send($("#chatIn").value));
$("#stopBtn").addEventListener("click", () => chatAbort?.abort());
$("#feynBtn").addEventListener("click", () => { setFeyn(!feynOn); $("#chatIn").focus(); });
$("#feynOff").addEventListener("click", () => setFeyn(false));
$$("#cLang button").forEach((b) => b.addEventListener("click", () => {
  const c = curCourse(); if (!c) return;
  lsSet("lang:" + c.id, b.dataset.lang); lsSet("lang", b.dataset.lang);
  $$("#cLang button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
  toast(b.dataset.lang === "vi" ? "Mèo Tám sẽ kể bằng tiếng Việt" : "Mèo Tám kể bằng tiếng Pháp");
}));
// ôn
$("#flash").addEventListener("click", flipCard);
$("#flash").addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); flipCard(); } });
$("#sFlip").addEventListener("click", flipCard);
$$("#sGrades .grade").forEach((b) => b.addEventListener("click", () => gradeCur(+b.dataset.g)));
document.addEventListener("keydown", (e) => {
  if (state.view !== "session" || !sheetRoot.hidden || e.target.closest("input, textarea")) return;
  const map = { 1: 0, 2: 3, 3: 4, 4: 5 };
  if (!sess.flipped && (e.key === " " || e.key === "Enter")) { e.preventDefault(); flipCard(); }
  else if (sess.flipped && map[e.key] !== undefined) gradeCur(map[e.key]);
});
$("#sExit").addEventListener("click", () => { sess.queue = null; sess.cur = null; show("review"); });
// thống kê
$("#stTabs").addEventListener("click", (e) => { const b = e.target.closest("[data-st]"); if (!b) return; stv.tab = b.dataset.st; stv.off = 0; renderStats(); sfx("tick"); });
$("#stPrev").addEventListener("click", () => { stv.off++; renderStats(); });
$("#stNext").addEventListener("click", () => { if (stv.off > 0) { stv.off--; renderStats(); } });
$("#stMain").addEventListener("pointerover", (e) => { const h = e.target.closest(".hit"); if (h) showTip(h); });
$("#stMain").addEventListener("click", (e) => { const h = e.target.closest(".hit"); if (h) showTip(h); });
let resizeT = 0;
window.addEventListener("resize", () => { clearTimeout(resizeT); resizeT = setTimeout(() => { if (state.view === "stats") renderStats(); }, 200); });
// tập trung
$("#fSubj").addEventListener("click", (e) => { const b = e.target.closest("[data-subj]"); if (!b) return; focusPick.subject = b.dataset.subj; renderFocus(); });
$("#fDur").addEventListener("click", (e) => { const b = e.target.closest("[data-dur]"); if (!b) return; focusPick.dur = +b.dataset.dur; renderFocus(); });
$("#fStart").addEventListener("click", () => startFocus());
$("#fStrict").addEventListener("change", (e) => { focusPick.strict = e.target.checked; sfx("tick"); });
$("#hMinus").addEventListener("click", () => stepDur(-5));
$("#hPlus").addEventListener("click", () => stepDur(5));
$("#hStart").addEventListener("click", () => startNow(false));
$("#hStrict").addEventListener("click", () => startNow(true));
$("#hRules").addEventListener("change", (e) => { const sw = e.target.closest("[data-rule]"); if (sw) toggleRule(sw.dataset.rule, sw.checked); });
$("#fGoal").addEventListener("input", (e) => { focusPick.goal = e.target.value; });
$("#fNoteAdd").addEventListener("click", addNote);
$("#fNoteIn").addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); addNote(); } });
$("#fStop").addEventListener("click", () => {
  const f = state.focus; if (!f?.endAt) return;
  const m = Math.min(f.dur, Math.floor((Date.now() - f.start) / 60000));
  openConfirm({ title: "Dừng sớm?", text: m >= 5 ? `Bạn đã tập trung ${m} phút. Dừng phiên ở đây nhé?` : `Mới ${m} phút thôi. Cố thêm chút nữa nhé?`, yes: "Dừng", danger: m < 5, onYes: () => finishFocus(false) });
});
$("#fExit").addEventListener("click", () => {
  const f = state.focus; if (!f?.endAt) return;
  const m = Math.min(f.dur, Math.floor((Date.now() - f.start) / 60000));
  openConfirm({ title: "Thoát khẩn cấp?", text: `Đây là phiên nghiêm. Thoát bây giờ tính là bỏ dở và bị trừ 10 điểm${m ? `; ${m} phút đã học vẫn được ghi lại` : ""}.`, yes: "Thoát", danger: true, onYes: () => finishFocus(false, true) });
});
// giờ ngủ
$("#sgSnooze").addEventListener("click", () => { sleepSnooze = Date.now() + 5 * 60000; closeSleepGate(); toast("Mở thêm 5 phút rồi đi ngủ nhé", 3000); });
$("#sgOff").addEventListener("click", () => {
  const r = liveRule("sleep");
  openConfirm({ title: "Tắt giờ ngủ đêm nay?", text: "App sẽ không nhắc nữa cho tới hết khung giờ ngủ lần này.", yes: "Tắt đêm nay", onYes: () => { if (r) lsSet("sleepOff", String(ruleEnd(r))); closeSleepGate(); toast("Đã tắt giờ ngủ đêm nay"); } });
});
// hộp thư
$$("#iSeg button").forEach((b) => b.addEventListener("click", () => { state.seg = b.dataset.seg; renderInbox(); }));
$$("#mDays button").forEach((b) => b.addEventListener("click", () => { lsSet("mailDays", b.dataset.d); renderInbox(); }));
$("#ckFiles").addEventListener("change", (e) => { ckFiles = [...e.target.files]; renderThumbs(); });
$("#ckGo").addEventListener("click", (e) => runCheck(e.currentTarget));
getLimits().then((l) => { if (!l?.images) { $("#ckDrop").hidden = true; } else $("#ckFiles").accept = l.images.mediaTypes.join(","); });

document.documentElement.lang = "vi";
show(START || "home");
loadData();
})();
