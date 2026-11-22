// Bộ kiểm thử toàn diện cho artifact Sorbonne Copilot (giả lập Claude/Gmail, thư viện thật).
const { chromium, devices } = require("playwright");
const fs = require("fs"), path = require("path");
const LIB = path.resolve(__dirname, "node_modules");
const SHOTS = path.resolve(__dirname, "shots"); fs.mkdirSync(SHOTS, { recursive: true });
const HTML = fs.readFileSync(path.join(__dirname, "..", "sorbonne-copilot.html"), "utf8");
const DOC = `<!doctype html><html><head><meta charset=utf8><meta name=viewport content="width=device-width,initial-scale=1,viewport-fit=cover"><style>:root{color-scheme:light}body{margin:0;font:14px system-ui}img{max-width:100%}[hidden]{display:none!important}</style></head><body>${HTML}</body></html>`;
const LIBMAP = {
  "https://cdnjs.cloudflare.com/ajax/libs/marked/12.0.2/marked.min.js": "marked/marked.min.js",
  "https://cdnjs.cloudflare.com/ajax/libs/dompurify/3.1.6/purify.min.js": "dompurify/dist/purify.min.js",
  "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js": "pdfjs-dist/build/pdf.min.js",
  "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js": "pdfjs-dist/build/pdf.worker.min.js",
};
const results = [];
const check = (name, ok, detail = "") => { results.push({ name, ok: !!ok, detail }); console.log(`${ok ? "PASS" : "FAIL"}  ${name}${!ok && detail ? "  → " + detail : ""}`); };
let browser;
const errors = [];

async function open({ scheme = "light", cfg = {}, width = 390, height = 844, seed = false, hash = "", mobile = true, reduce = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, isMobile: mobile, hasTouch: mobile, colorScheme: scheme, reducedMotion: reduce ? "reduce" : "no-preference", userAgent: devices["iPhone 13"].userAgent });
  await ctx.addInitScript((c) => { sessionStorage.setItem("__cfg", JSON.stringify(c)); }, cfg);
  await ctx.addInitScript({ path: path.join(__dirname, "mock.js") });
  const p = await ctx.newPage();
  p.on("pageerror", (e) => errors.push(`[${scheme}] pageerror: ${e.message}`));
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource|ERR_|fonts\.g/.test(m.text())) errors.push(`[${scheme}] console: ${m.text()}`); });
  await p.route("https://app.test/**", (r) => r.fulfill({ contentType: "text/html; charset=utf-8", body: DOC }));
  await p.route("https://cdnjs.cloudflare.com/**", (r) => { const f = LIBMAP[r.request().url()]; return f ? r.fulfill({ path: path.join(LIB, f), contentType: "text/javascript" }) : r.abort(); });
  await p.route("https://cdn.jsdelivr.net/npm/mathjax@3.2.2/**", (r) => { const rel = r.request().url().split("mathjax@3.2.2/")[1]; const f = path.join(LIB, "mathjax", rel); return fs.existsSync(f) ? r.fulfill({ path: f, contentType: "text/javascript" }) : r.abort(); });
  await p.goto("https://app.test/" + hash, { waitUntil: "load" });
  if (seed) { await p.evaluate(() => window.__seed && window.__seed()); await p.reload({ waitUntil: "load" }); }
  await p.waitForTimeout(700);
  return p;
}
const vis = (p, sel) => p.isVisible(sel).catch(() => false);
const txt = (p, sel) => p.textContent(sel).catch(() => "");
const store = (p) => p.evaluate(() => Object.fromEntries([...window.__store]));
const calls = (p) => p.evaluate(() => window.__calls);
const tab = (p, v) => p.click(`.tab[data-v="${v}"]`);
const sheetOpen = (p) => p.evaluate(() => !document.querySelector("#sheetRoot").hidden);
async function overflow(p) { return p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth); }
async function axe(p, label) {
  await p.addScriptTag({ path: path.join(LIB, "axe-core/axe.min.js") });
  const r = await p.evaluate(async () => { const res = await window.axe.run(document, { resultTypes: ["violations"], rules: { region: { enabled: false } } }); return res.violations.map((v) => ({ id: v.id, impact: v.impact, n: v.nodes.length, sample: v.nodes.slice(0, 2).map((x) => x.target.join(" ") + " :: " + (x.failureSummary || "").split("\n")[1]) })); });
  const bad = r.filter((v) => ["serious", "critical"].includes(v.impact));
  check(`axe ${label}: không có lỗi truy cập nghiêm trọng`, !bad.length, JSON.stringify(bad));
  return r;
}

(async () => {
  browser = await chromium.launch();

  // ---------- 1. Người dùng mới (chưa có dữ liệu) ----------
  {
    const p = await open();
    check("Mới: lời chào hiển thị", /Chào buổi|Khuya rồi/.test(await txt(p, "#hHello")), await txt(p, "#hHello"));
    check("Mới: ô campus ở trạng thái chưa rõ", (await p.getAttribute("#hStatus", "class")).includes("v-unknown"));
    check("Mới: việc nên làm bây giờ là một phiên tập trung", /Tập trung 25 phút/.test(await txt(p, "#hNow")) && (await vis(p, '#hNow [data-act="focus-open"]')), await txt(p, "#hNow"));
    check("Mới: quả cầu lửa + hàng ĐIỂM / TẬP TRUNG / MỤC TIÊU, điểm 0", (await vis(p, "#hOrb svg.orb")) && /Điểm0/.test(await txt(p, "#hStats")) && /Mục tiêu0\/3/.test(await txt(p, "#hStats")), await txt(p, "#hStats"));
    check("Mới: không còn trò chơi (phiêu lưu, ví ✦, căn phòng)", !(await p.$("#v-adv")) && !(await p.$("#hGems")) && !(await p.$("#hRoom")) && !/✦/.test(await p.innerText("#main")));
    await p.click("#hStreak");
    check("Mới: 3 nhiệm vụ hôm nay", (await p.$$("#sheetRoot .quests li")).length === 3);
    check("Mới: chuỗi ngày = 0", /0 ngày liên tiếp/.test(await txt(p, "#sheetRoot .flame")));
    await p.keyboard.press("Escape");
    check("Mới: mail 'Chưa đọc lần nào'", /Chưa đọc lần nào/.test(await txt(p, "#hMail")));
    for (const v of ["study", "review", "agenda", "inbox"]) { await tab(p, v); check(`Mới: tab ${v} có màn trống thân thiện (biểu tượng, không có mèo)`, (await vis(p, `#v-${v} .empty .empty-ic`)) && !(await p.$(`#v-${v} .kitten`))); }
    await tab(p, "home");
    await p.click('[data-act="add-event"]').catch(() => {});
    await tab(p, "agenda"); await p.click('#v-agenda [data-act="add-event"]');
    await p.click("#aeGo"); check("Lịch: thiếu tiêu đề thì nhắc", /Nhập tiêu đề/.test(await txt(p, "#toast")));
    await p.fill("#aeTitle", "TP noté"); await p.fill("#aeDate", new Date(Date.now() + 2 * 864e5).toISOString().slice(0, 10)); await p.click("#aeGo");
    check("Lịch: thêm thủ công xuất hiện", /TP noté/.test(await txt(p, "#aList")));
    await p.close();
  }

  // ---------- 2. Có dữ liệu: Hôm nay, lịch, tải lại ----------
  {
    const p = await open({ seed: true });
    const dates = await p.$$eval("#hUpcoming .ev", (els) => els.map((e) => e.dataset.date));
    check("Hôm nay: 'Sắp tới' xếp đúng thứ tự ngày", dates.length === 2 && dates[0] < dates[1], dates.join(","));
    check("Hôm nay: không hiện mốc đã qua", !(await txt(p, "#hUpcoming")).includes("Toussaint"));
    await p.click("#hOrb"); await p.waitForTimeout(250);
    check("Hôm nay: bảng điểm có nút 'Ôn' cho mục tiêu ôn thẻ", await vis(p, '#sheetRoot [data-act="review-all"]'));
    await p.keyboard.press("Escape"); await p.waitForTimeout(250);
    check("Hôm nay: hạn nộp ngày mai thành việc nên làm ngay", /Hạn nộp ngày mai: Compte rendu TP 2/.test(await txt(p, "#hNow")), await txt(p, "#hNow"));
    await p.click('#hNow [data-act="focus-task"]'); await p.waitForTimeout(150);
    check("Việc nên làm: Tập trung làm mở đồng hồ với mục tiêu điền sẵn", (await vis(p, "#v-focus")) && (await p.inputValue("#fGoal")) === "Compte rendu TP 2");
    await p.click('#v-focus [data-go="home"]');
    await p.click('#hNow [data-act="ev-guide"]'); await p.waitForTimeout(900);
    check("Việc nên làm: Hướng dẫn chia nhỏ việc", (await sheetOpen(p)) && (await vis(p, "#gdOut")));
    await p.keyboard.press("Escape");
    check("Tab Ôn tập có huy hiệu 1", (await txt(p, "#tabDue")).trim() === "1");
    await p.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight)); await p.waitForTimeout(150);
    const nav = await p.$eval(".tabbar .in", (e) => { const r = e.getBoundingClientRect(); return { b: Math.round(r.bottom), h: window.innerHeight }; });
    check("Thanh điều hướng ở đáy màn hình, vẫn hiện khi cuộn xuống cuối trang", nav.b <= nav.h && nav.b > nav.h - 40 && (await vis(p, '.tab[data-v="agenda"]')), JSON.stringify(nav));
    await p.evaluate(() => window.scrollTo(0, 0));
    await tab(p, "agenda");
    check("Lịch: dải 14 ngày", (await p.$$("#aStrip .day")).length === 14);
    check("Lịch: mục 'Đã qua' gom mốc cũ", /Đã qua \(1\)/.test(await txt(p, "#aList")));
    const d1 = await p.$eval("#aList .ev[data-date]", (e) => e.dataset.date);
    await p.click(`#aStrip .day[data-date="${d1}"]`); await p.waitForTimeout(100);
    check("Lịch: bấm ngày có mốc thì làm nổi mốc đó", await p.$eval(`#aList .ev[data-date="${d1}"]`, (e) => e.classList.contains("flash")));
    const empty = await p.$$eval("#aStrip .day", (els) => els.find((e) => !e.querySelector(".dots i"))?.dataset.date);
    await p.click(`#aStrip .day[data-date="${empty}"]`); check("Lịch: bấm ngày trống thì báo trống", /trống/.test(await txt(p, "#toast")));
    await p.click('#aList .ev[data-id="e2"] [data-act="ev-menu"]'); await p.click('[data-act="ev-done"]');
    check("Lịch: đánh dấu xong", await p.$eval('#aList .ev[data-id="e2"]', (e) => e.classList.contains("done")));
    await p.click('#aList .ev[data-id="e2"] [data-act="ev-menu"]'); await p.click('[data-act="ev-del"]'); await p.click("#cfYes");
    check("Lịch: xoá có xác nhận", !(await p.$('#aList .ev[data-id="e2"]')));
    await p.click('[data-act="plan"]'); await p.waitForTimeout(1200);
    check("Lịch: kế hoạch ôn thi hiện markdown thật", await p.$eval("#planOut", (e) => !!e.querySelector("h2, strong")));
    await p.keyboard.press("Escape"); check("Sheet: phím Esc đóng", !(await sheetOpen(p)));
    await p.reload({ waitUntil: "load" }); await p.waitForTimeout(600);
    const st = await store(p);
    check("Tải lại: thay đổi lịch vẫn còn", !st["data/users/u1/agenda"].items.some((a) => a.id === "e2"));
    await p.close();
  }

  // ---------- 3. Gia sư Feynman ----------
  {
    const p = await open({ seed: true });
    await tab(p, "study");
    check("Học: thẻ môn có thanh tiến độ", await vis(p, ".course-card .bar"));
    await p.click(".course-card");
    check("Học: mở màn toàn màn hình, ẩn tab bar", (await vis(p, "#v-course")) && !(await vis(p, ".tabbar")));
    check("Học: lịch sử cũ hiển thị, phần sửa ngữ pháp kiểu cũ nằm dưới câu của bạn", await vis(p, ".msg.u .fix"));
    check("Học: markdown được dựng (chữ đậm tô dạ quang)", await vis(p, ".msg.a .md strong"));
    // buổi mới -> gợi ý khởi đầu
    await p.click('[data-act="c-menu"]'); await p.click('[data-act="c-reset"]'); await p.click("#cfYes"); await p.waitForTimeout(100);
    check("Buổi mới: hiện 4 gợi ý khởi đầu", (await p.$$("#thread .starter-grid button")).length === 4);
    await p.click('#thread [data-act="starter"][data-i="1"]');
    await p.waitForSelector("#sendBtn:not([hidden])", { timeout: 6000 }); await p.waitForTimeout(400);
    let c = await calls(p);
    const s1 = c.filter((x) => x.kind === "sample").pop();
    check("Gia sư: lượt đầu có chỉ dẫn + tài liệu + trang", s1 && /=== DOCUMENT DE COURS ===/.test(s1.input[0].content) && /\[p\. 1\]/.test(s1.input[0].content) && /Mon message :/.test(s1.input[0].content));
    check("Gia sư: gợi ý có sẵn không bị gắn nhãn Feynman", !/Mon message : \[EXPLICATION FEYNMAN\]/.test(s1.input[0].content));
    check("Gia sư: gợi ý có sẵn không gọi sửa ngữ pháp", !c.some((x) => x.kind === "json" && /correcteur/.test(x.head)));
    check("Gia sư: công thức được dựng bằng MathJax", (await p.$$(".msg.a mjx-container")).length > 0);
    check("Gia sư: gợi ý nhanh hiện sau khi có tin nhắn", await vis(p, "#suggest"));
    // chế độ Feynman + sửa ngữ pháp
    await p.click("#feynBtn"); check("Feynman: dải báo bật", await vis(p, "#feynBanner"));
    await p.fill("#chatIn", "Je comprends pas pourquoi la diode bloque le courant");
    await p.click("#sendBtn"); await p.waitForSelector("#sendBtn:not([hidden])", { timeout: 6000 }); await p.waitForTimeout(500);
    c = await calls(p);
    const s2 = c.filter((x) => x.kind === "sample").pop();
    check("Feynman: tin nhắn gửi đi có nhãn chấm điểm", /\[EXPLICATION FEYNMAN\] Je comprends/.test(s2.input[s2.input.length - 1].content + s2.input[0].content));
    check("Feynman: tự tắt sau khi gửi", !(await vis(p, "#feynBanner")));
    check("Ngữ pháp: ghi chú sửa lỗi mở ra dưới câu vừa viết", await p.$$eval(".msg.u .fix", (els) => els[els.length - 1].open));
    let st = await store(p);
    check("Ngữ pháp: lỗi thành flashcard", st["data/users/u1/deck-francais"].cards.length === 2);
    check("Lưu: tài liệu không còn _pages cồng kềnh", !JSON.stringify(st["data/users/u1/courses"]).includes("_pages"));
    check("Lưu: cuộc trò chuyện có 4 lượt", st["data/users/u1/chat-c1"].turns.length === 4);
    check("Thống kê: ghi nhận tin nhắn hôm nay", Object.values(st["data/users/u1/stats"].days)[0].m === 2);
    // tiếng Việt
    await p.click('#cLang button[data-lang="vi"]');
    await p.click('#suggest [data-act="suggest"][data-i="0"]'); await p.waitForSelector("#sendBtn:not([hidden])", { timeout: 6000 });
    const s3 = (await calls(p)).filter((x) => x.kind === "sample").pop();
    check("VI: yêu cầu trả lời tiếng Việt", /réponds en VIETNAMIEN/.test(s3.input[0].content) && /Réponds en vietnamien/.test(s3.input[s3.input.length - 1].content));
    // chọn trang
    await p.click("#cRange"); await p.fill("#rgFrom", "5"); await p.fill("#rgTo", "8"); await p.click("#rgGo");
    check("Trang: tiêu đề cập nhật 5–8", /Trang 5–8/.test(await txt(p, "#cRange")));
    await p.fill("#chatIn", "Et ensuite ?"); await p.click("#sendBtn"); await p.waitForSelector("#sendBtn:not([hidden])", { timeout: 6000 });
    const s4 = (await calls(p)).filter((x) => x.kind === "sample").pop();
    check("Trang: chỉ gửi trang 5–8", /\[p\. 5\]/.test(s4.input[0].content) && !/\[p\. 4\]/.test(s4.input[0].content) && !/\[p\. 9\]/.test(s4.input[0].content));
    check("Lịch sử: luôn bắt đầu bằng lượt của bạn", s4.input[0].role === "user" && s4.input.length % 2 === 1);
    // ô nhập: Enter trên điện thoại không gửi, nút gửi tắt khi trống
    check("Ô nhập: nút gửi tắt khi trống", await p.$eval("#sendBtn", (b) => b.disabled));
    await p.close();
  }

  // ---------- 4. Dừng giữa chừng, lỗi Claude, lịch sử dài ----------
  {
    const p = await open({ seed: true, cfg: { slow: true } });
    await tab(p, "study"); await p.click(".course-card");
    await p.fill("#chatIn", "Explique la diode"); await p.click("#sendBtn"); await p.waitForTimeout(500);
    check("Dừng: nút dừng hiện khi đang trả lời", await vis(p, "#stopBtn"));
    await p.click("#stopBtn"); await p.waitForTimeout(300);
    check("Dừng: báo 'Đã dừng' và ô nhập dùng lại được", /Đã dừng/.test(await txt(p, "#thread")) && (await vis(p, "#sendBtn")));
    // rời màn khi đang trả lời
    await p.fill("#chatIn", "Encore"); await p.click("#sendBtn"); await p.waitForTimeout(300);
    await p.click('#v-course [data-go="study"]'); await p.waitForTimeout(400);
    await p.click(".course-card"); await p.waitForTimeout(200);
    check("Rời màn khi đang trả lời: quay lại vẫn gửi được", await vis(p, "#sendBtn"));
    await p.close();
    const q = await open({ seed: true, cfg: { sampleFail: "rate_limited" } });
    await tab(q, "study"); await q.click(".course-card");
    await q.fill("#chatIn", "Bonjour, ça va ?"); await q.click("#sendBtn"); await q.waitForTimeout(400);
    check("Lỗi giới hạn: báo dễ hiểu", /giới hạn/.test(await txt(q, "#thread")));
    check("Lỗi giới hạn: ô nhập không bị kẹt", await vis(q, "#sendBtn"));
    // lịch sử dài
    await q.evaluate(() => { const t = []; for (let i = 0; i < 40; i++) t.push({ role: i % 2 ? "assistant" : "user", content: "msg " + i }); window.__store.set("data/users/u1/chat-c1", { turns: t }); sessionStorage.setItem("__store", JSON.stringify([...window.__store])); const c = JSON.parse(sessionStorage.getItem("__cfg")); delete c.sampleFail; sessionStorage.setItem("__cfg", JSON.stringify(c)); });
    await q.reload({ waitUntil: "load" }); await q.waitForTimeout(500);
    await q.evaluate(() => { location.hash = "#study"; }); await q.waitForTimeout(100);
    await q.click(".course-card"); await q.fill("#chatIn", "Résume"); await q.click("#sendBtn"); await q.waitForSelector("#sendBtn:not([hidden])", { timeout: 6000 });
    const s = (await calls(q)).filter((x) => x.kind === "sample").pop();
    check("Lịch sử dài: chỉ gửi ≤ 16 lượt gần nhất", s && s.input.length <= 16 && s.input[0].role === "user", s && s.input.length);
    await q.close();
  }

  // ---------- 5. Flashcards & phiên ôn ----------
  {
    const p = await open({ seed: true });
    await tab(p, "study"); await p.click(".course-card");
    await p.click('[data-act="c-menu"]'); await p.click('[data-act="c-cards"]'); await p.click("#fcGo");
    await p.waitForFunction(() => /Đã tạo/.test(document.querySelector("#fcStatus")?.textContent || ""), null, { timeout: 5000 });
    check("Flashcards: lọc thẻ hỏng, tạo đúng 2 thẻ", /Đã tạo 2 thẻ/.test(await txt(p, "#fcStatus")));
    await p.click("#fcGo");
    check("Flashcards: 'Ôn ngay' mở phiên ôn", await vis(p, "#v-session"));
    check("Phiên ôn: đếm 1/2", (await txt(p, "#sCount")).trim() === "1/2");
    check("Phiên ôn: nút chấm ẩn trước khi lật", !(await vis(p, "#sGrades")));
    await p.click("#flash"); await p.waitForTimeout(150);
    const labels = await p.$$eval("#sGrades .grade span", (e) => e.map((x) => x.textContent));
    check("Phiên ôn: mỗi nút ghi khoảng ôn lại", labels.join("|") === "ngay|1 ngày|1 ngày|2 ngày", labels.join("|"));
    await p.click(".grade.g0"); check("Phiên ôn: 'Quên' đưa thẻ về cuối phiên", (await txt(p, "#sCount")).trim() === "1/2");
    await p.keyboard.press("Space"); await p.keyboard.press("3");
    await p.keyboard.press("Space"); await p.keyboard.press("3");
    await p.waitForTimeout(200);
    check("Phiên ôn: hoàn thành → màn chúc mừng", await vis(p, "#sDone"));
    const st = await store(p);
    const deck = st["data/users/u1/deck-c1"].cards;
    check("Phiên ôn: thẻ được hẹn ngày ôn tiếp", deck.every((k) => k.reps >= 1 && k.due > new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(new Date())), JSON.stringify(deck.map((k) => [k.reps, k.due])));
    check("Thống kê: ghi nhận lượt ôn", Object.values(st["data/users/u1/stats"].days)[0].r === 3);
    await p.click('#sDone [data-go="review"]');
    check("Ôn tập: bộ thẻ môn đã ôn xong", /đã ôn xong/.test(await txt(p, "#rList")));
    await tab(p, "home");
    check("Hôm nay: chip chuỗi ngày hiện 1", (await txt(p, "#hStreak")).trim() === "1" && /Chuỗi 1 ngày/.test(await p.getAttribute("#hStreak", "aria-label")));
    await p.click("#hStreak");
    check("Hôm nay: chuỗi ngày = 1", /1 ngày liên tiếp/.test(await txt(p, "#sheetRoot .flame")));
    // thoát giữa phiên
    await p.click('#sheetRoot [data-act="review-all"]'); await p.click("#sExit");
    check("Phiên ôn: thoát giữa chừng về Ôn tập", await vis(p, "#v-review"));
    // xoá tài liệu
    await tab(p, "study"); await p.click(".course-card"); await p.click('[data-act="c-menu"]'); await p.click('[data-act="c-delete"]'); await p.click("#cfYes"); await p.waitForTimeout(300);
    const st2 = await store(p);
    check("Xoá tài liệu: xoá sạch chữ, trò chuyện, thẻ", !st2["data/users/u1/text-c1-0"] && !st2["data/users/u1/chat-c1"] && !st2["data/users/u1/deck-c1"] && st2["data/users/u1/courses"].list.length === 0);
    check("Xoá tài liệu: về danh sách trống", await vis(p, "#v-study .empty"));
    await p.close();
  }

  // ---------- 6. Mail trường ----------
  {
    const p = await open({ seed: true });
    await p.click('#hMail [data-act="read-mail"]');
    await p.waitForSelector("#evAdd", { timeout: 6000 }).catch(async () => { console.log("DEBUG mail:", await txt(p, "#hMail"), JSON.stringify(await calls(p)).slice(0, 600), errors.join("|")); throw new Error("mail sheet"); });
    const rows = await p.$$eval(".pick-row", (e) => e.map((x) => x.textContent));
    check("Mail: bỏ mốc không có tiêu đề, giữ mốc ngày sai dưới dạng 'chưa rõ ngày'", rows.length === 3 && rows.some((r) => /Ngày sai/.test(r) && /chưa rõ ngày/.test(r)), rows.join(" / "));
    await p.click("#evAdd"); await p.waitForTimeout(100);
    check("Mail: thêm vào lịch", /Đã thêm 3 mốc/.test(await txt(p, "#toast")));
    check("Mail: ô Hôm nay hiện mail quan trọng", /Manifestation/.test(await txt(p, "#hMail")));
    await tab(p, "inbox");
    const mails = await p.$$eval("#mList .mail", (e) => e.map((x) => ({ t: x.querySelector("strong").innerHTML, link: !!x.querySelector("a") })));
    check("Mail: tiêu đề có thẻ HTML được hiển thị an toàn", mails[0] && mails[0].t.includes("&lt;b&gt;"), JSON.stringify(mails));
    check("Mail: link lạ (javascript:) không được hiện", mails.length === 2 && mails[0].link && !mails[1].link, JSON.stringify(mails));
    const c = (await calls(p)).find((x) => x.kind === "mcp" && x.tool === "search_threads");
    check("Mail: tìm cả danh sách chung của trường", /list:sorbonne-universite\.fr/.test(c.input.query) && /newer_than:7d/.test(c.input.query));
    await p.click('#mDays button[data-d="30"]'); await p.click('#iMail [data-act="read-mail"]'); await p.waitForTimeout(800);
    check("Mail: lần sau không đọc lại mail cũ", /Không có mail mới trong 30 ngày/.test(await txt(p, "#iMail [data-mailmsg]")));
    await p.close();
    const q = await open({ cfg: { mcpFail: "needs_reauth" } });
    await q.click('#hMail [data-act="read-mail"]'); await q.waitForTimeout(500);
    check("Mail lỗi: hướng dẫn kết nối lại Gmail", /kết nối lại/.test(await txt(q, "#hMail")));
    check("Mail lỗi: nút bấm lại được", !(await q.$eval('#hMail [data-act="read-mail"]', (b) => b.disabled)));
    await q.close();
  }

  // ---------- 7. Kiểm tra tin & briefing ----------
  {
    const p = await open({ seed: true });
    await p.click('[data-act="copy-brief"]');
    const clip = await p.evaluate(() => window.__clip || "");
    check("Briefing: chép lệnh có lịch và Instagram trường", /Partiel d'Électronique/.test(clip) && /@sorbonne_univ/.test(clip));
    await p.click('[data-act="paste-brief"]'); await p.click("#pbGo");
    check("Briefing: trống thì nhắc", /Dán nội dung/.test(await txt(p, "#toast")));
    await p.fill("#pbText", "🏠 KHÔNG cần lên trường. Blocus toute la journée."); await p.click("#pbGo");
    await p.waitForSelector("#evAdd", { timeout: 5000 });
    check("Briefing: ô campus chuyển màu 'ở nhà'", (await p.getAttribute("#hStatus", "class")).includes("v-stay"));
    await p.click("#evAdd");
    await tab(p, "inbox"); await p.click('#iSeg button[data-seg="check"]');
    const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
    await p.setInputFiles("#ckFiles", [{ name: "story.png", mimeType: "image/png", buffer: png }]);
    check("Kiểm tra: xem trước ảnh", (await p.$$("#ckThumbs img")).length === 1);
    await p.click("#ckGo"); await p.waitForSelector("#ckOut .card .tag", { timeout: 5000 });
    const j = (await calls(p)).filter((x) => x.kind === "json").pop();
    check("Kiểm tra: ảnh được gửi cho Claude", j.images === 1);
    check("Kiểm tra: hiện mức tin cậy 'Tin đồn'", /Tin đồn/.test(await txt(p, "#ckOut")));
    await p.click('[data-act="copy-check"]');
    check("Kiểm tra: chép lệnh kiểm chứng", /Vérifie avec la recherche web/.test(await p.evaluate(() => window.__clip)));
    await p.click('[data-act="add-found"]'); check("Kiểm tra: thêm mốc tìm được", await sheetOpen(p));
    await p.close();
    const q = await open({ cfg: { clipFail: true, noImages: true } });
    await q.click('[data-act="copy-brief"]'); await q.waitForTimeout(200);
    check("Chép lỗi: mở ô chép thủ công", (await sheetOpen(q)) && (await q.$eval("#cpBox", (t) => t.value.length > 100)));
    await q.keyboard.press("Escape");
    await tab(q, "inbox"); await q.click('#iSeg button[data-seg="check"]');
    check("Không gửi ảnh được: ẩn ô chọn ảnh", !(await vis(q, "#ckDrop")));
    await q.close();
  }

  // ---------- 8. Tải tài liệu: txt dài, ảnh, PDF có trang scan ----------
  {
    const gen = await (await browser.newContext()).newPage();
    await gen.setContent(`<style>section{page-break-after:always;font:20px serif}</style><section><h1>Chapitre 1</h1><p>La loi d'Ohm : U = R × I. ${"Le courant circule. ".repeat(20)}</p></section><section><h1>Chapitre 2</h1><p>Le condensateur stocke des charges. ${"Q = C U. ".repeat(20)}</p></section><section><canvas id=c width=600 height=300></canvas></section><script>const x=document.getElementById('c').getContext('2d');x.font='40px serif';x.fillText('Page scannée : U = RI',40,150);document.querySelector('section:last-child').innerHTML='<img src="'+document.getElementById('c').toDataURL()+'">';</script>`);
    const pdf = await gen.pdf({ format: "A4" });
    const p = await open();
    await tab(p, "study"); await p.click('#v-study .empty [data-act="add-course"]');
    await p.click("#acGo"); check("Tải lên: chưa chọn file thì nhắc", /Chọn ít nhất/.test(await txt(p, "#toast")));
    await p.setInputFiles("#acFiles", [{ name: "cours-ohm.pdf", mimeType: "application/pdf", buffer: pdf }]);
    check("Tải lên: tự điền tên từ file", (await p.inputValue("#acTitle")) === "cours-ohm");
    await p.click("#acGo");
    await p.waitForSelector("#v-course:not([hidden])", { timeout: 20000 }).catch(() => {});
    check("PDF: tạo xong và mở màn học", await vis(p, "#v-course"), await txt(p, "#acStatus"));
    let st = await store(p);
    const course = st["data/users/u1/courses"]?.list?.[0];
    const pages = Object.entries(st).filter(([k]) => k.includes("/text-")).flatMap(([, v]) => v.pages);
    check("PDF: đọc đủ 3 trang", course && course.pageCount === 3, course && course.pageCount);
    check("PDF: trang chữ được trích", /loi d'Ohm/.test(pages[0] || ""), (pages[0] || "").slice(0, 60));
    check("PDF: trang ảnh được gửi Claude đọc (OCR)", /Page scannée 1/.test(pages[2] || ""), (pages[2] || "").slice(0, 60));
    await p.click('#v-course [data-go="study"]');
    await p.click('#v-study [data-act="add-course"]');
    await p.setInputFiles("#acFiles", [{ name: "poly.txt", mimeType: "text/plain", buffer: Buffer.from(("Ligne de cours longue. ".repeat(40) + "\n").repeat(400)) }]);
    await p.click("#acGo"); await p.waitForSelector("#v-course:not([hidden])", { timeout: 10000 }).catch(() => {});
    st = await store(p);
    const sizes = Object.entries(st).filter(([k]) => k.includes("/text-")).map(([, v]) => JSON.stringify(v).length);
    check("TXT dài (~370 KB): chia trang và lưu được hết", sizes.length >= 3 && Math.max(...sizes) < 262144, sizes.join(","));
    check("TXT dài: không có cảnh báo lưu lỗi", !(await vis(p, "#notice")));
    await p.close();
  }

  // ---------- 9. Không đăng nhập / lỗi dữ liệu / mở thẳng #course ----------
  {
    const p = await open({ cfg: { noClaude: true } });
    check("Ngoài claude.ai: báo cần đăng nhập", /Đăng nhập claude\.ai/.test(await txt(p, "#notice")));
    check("Ngoài claude.ai: Hôm nay vẫn gợi ý việc nên làm", /Việc nên làm bây giờ/.test(await txt(p, "#hNow")) && !(await sheetOpen(p)));
    await p.click('#hMail [data-act="read-mail"]'); await p.waitForTimeout(200);
    check("Ngoài claude.ai: đọc mail báo rõ ràng", /claude\.ai/.test(await txt(p, "#hMail")));
    await p.click('[data-act="paste-brief"]'); await p.fill("#pbText", "abc"); await p.click("#pbGo");
    check("Ngoài claude.ai: dán bản tin báo rõ ràng", /claude\.ai/.test(await txt(p, "#toast")));
    await p.close();
    const q = await open({ cfg: { dbFail: true } });
    check("Lỗi dữ liệu: báo không đọc được", /Không đọc được dữ liệu/.test(await txt(q, "#notice")));
    check("Lỗi dữ liệu: không bật bảng nào", !(await sheetOpen(q)));
    await q.click("#wFocus"); await q.click("#fStart"); await q.waitForTimeout(200);
    check("Lỗi dữ liệu: không ghi gì lên dữ liệu cũ", !(await store(q))["data/users/u1/focus"]);
    await q.close();
    const r = await open({ seed: true });
    await r.evaluate(() => localStorage.setItem("cur", "c1"));
    await r.goto("https://app.test/#course", { waitUntil: "load" }); await r.reload({ waitUntil: "load" }); await r.waitForTimeout(800);
    check("Mở thẳng #course: vào lại tài liệu đang học", await vis(r, "#v-course"));
    await r.goto("https://app.test/#session", { waitUntil: "load" }); await r.waitForTimeout(500);
    check("Mở thẳng #session: về Ôn tập", await vis(r, "#v-review"));
    await r.goto("https://app.test/#settings", { waitUntil: "load" }); await r.waitForTimeout(500);
    check("Hash lạ: về Hôm nay", await vis(r, "#v-home"));
    await r.close();
  }


  // ---------- 11. Tiến độ học: tập trung có mục tiêu, 3 vòng, tiến độ môn ----------
  {
    const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(new Date());
    const setStore = (p, kv) => p.evaluate((kv) => { for (const [k, v] of Object.entries(kv)) window.__store.set(k, v); sessionStorage.setItem("__store", JSON.stringify([...window.__store])); }, kv);
    const p = await open({ seed: true });
    await p.click("#wFocus");
    check("Tập trung: mở màn toàn màn hình", await vis(p, "#v-focus") && !(await vis(p, ".tabbar")));
    check("Tập trung: chọn được 3 môn (1 tài liệu + Tiếng Pháp + Tự học)", (await p.$$("#fSubj button")).length === 3);
    await p.click('#fSubj button[data-subj="free"]'); await p.click('#fDur button[data-dur="15"]');
    check("Tập trung: nhắc khoá máy vẫn tính giờ, không có ✦", /Khoá máy/.test(await txt(p, "#fHint")) && !/✦/.test(await txt(p, "#fHint")), await txt(p, "#fHint"));
    await p.fill("#fGoal", "Làm xong bài 2 TD");
    await p.click("#fStart"); await p.waitForTimeout(1200);
    check("Tập trung: đồng hồ đếm ngược chạy", /^1[45]:\d\d$/.test((await txt(p, "#fTime")).trim()), await txt(p, "#fTime"));
    check("Tập trung: hiện mục tiêu phiên và vòng thời gian", /Làm xong bài 2 TD/.test(await txt(p, "#fGoalShow")) && (await vis(p, "#fRing svg")));
    await p.click("#fNotesSum"); await p.fill("#fNoteIn", "Nhắn nhóm TP"); await p.press("#fNoteIn", "Enter");
    let st = await store(p);
    check("Tập trung: phiên đang chạy được lưu kèm mục tiêu và việc chợt nhớ", st["data/users/u1/focus"]?.subject === "free" && st["data/users/u1/focus"].dur === 15 && st["data/users/u1/focus"].goal === "Làm xong bài 2 TD" && st["data/users/u1/focus"].notes?.[0] === "Nhắn nhóm TP", JSON.stringify(st["data/users/u1/focus"]));
    await p.click('#v-focus [data-go="home"]'); await p.waitForTimeout(1100);
    check("Nút Tập trung: hiện 'Đang tập trung' và thời gian còn lại", /Đang tập trung/.test(await txt(p, "#wFocus")) && /1[45]:\d\d/.test(await txt(p, "#wFocus [data-left]")));
    await p.reload({ waitUntil: "load" }); await p.waitForTimeout(800);
    check("Tải lại: phiên tập trung vẫn tiếp tục", /Đang tập trung/.test(await txt(p, "#wFocus")));
    await p.click("#wFocus"); await p.click("#fStop");
    check("Dừng sớm (< 5 phút): hỏi lại trước khi dừng", /Cố thêm chút nữa/.test(await txt(p, "#sheetRoot")));
    await p.click("#cfYes"); await p.waitForTimeout(200);
    st = await store(p);
    check("Dừng sớm: xoá phiên đang chạy", !st["data/users/u1/focus"]?.endAt);
    const now = Date.now();
    await setStore(p, { "data/users/u1/focus": { subject: "free", start: now - 26 * 60000, endAt: now - 60000, dur: 25, goal: "Ôn chương 2", notes: ["Mua pin máy tính"] } });
    await p.reload({ waitUntil: "load" }); await p.waitForTimeout(900);
    const sh = await txt(p, "#sheetRoot");
    check("Hoàn thành: mở lại app thì báo đã xong 25 phút (không có ✦)", /Hoàn thành phiên tập trung/.test(sh) && /25 phút/.test(sh) && !/✦/.test(sh), sh.slice(0, 200));
    check("Hoàn thành: hỏi mục tiêu phiên đã xong chưa", /Ôn chương 2/.test(sh) && (await vis(p, '#sheetRoot [data-goal="done"]')));
    await p.click('#sheetRoot [data-goal="done"]');
    st = await store(p);
    const last = st["data/users/u1/sessions"]?.list?.slice(-1)[0];
    check("Hoàn thành: ghi mục tiêu đã xong vào nhật ký phiên", last?.goal === "Ôn chương 2" && last.done === true, JSON.stringify(last));
    await p.click("#notesToAgenda");
    st = await store(p);
    check("Việc chợt nhớ: thêm vào Lịch (chưa rõ ngày)", st["data/users/u1/agenda"]?.items?.some((x) => x.title === "Mua pin máy tính" && !x.date));
    check("Hoàn thành: cộng 25 phút cho môn Tự học khác", st["data/users/u1/atoms"]?.list?.free?.min === 25, JSON.stringify(st["data/users/u1/atoms"]));
    check("Thống kê: 25 phút tập trung hôm nay", st["data/users/u1/stats"].days[today()].f === 25);
    await p.keyboard.press("Escape");
    if (await vis(p, "#v-focus")) await p.click('#v-focus [data-go="home"]');
    check("Vòng 1 (tập trung 25 phút) đã đóng: mục tiêu 1/3, điểm 60", /Mục tiêu1\/3/.test(await txt(p, "#hStats")) && /Điểm60/.test(await txt(p, "#hStats")), await txt(p, "#hStats"));
    await p.click('.home [data-go="stats"]'); await p.click('#v-stats [data-go="prog"]');
    check("Tiến độ: mở từ Thống kê, che thanh tab", (await vis(p, "#v-prog")) && !(await vis(p, ".tabbar")));
    check("Tiến độ: mỗi môn một thẻ có chậu cây", (await p.$$("#pgList .pg-card .plant")).length === 3);
    check("Tiến độ: 3 vòng hôm nay ở đầu bảng", (await vis(p, "#pgTop .rings")) && /1\/3 vòng/.test(await txt(p, "#pgTop")));
    check("Tiến độ: môn Tự học khác có 25 phút tuần này", /Tự học khác[\s\S]*25 phút/.test(await txt(p, "#pgList")));
    check("Tiến độ: gợi ý việc nên làm tiếp (ôn thẻ đến hạn của Tiếng Pháp)", /Ôn 1 thẻ đến hạn/.test(await txt(p, "#pgList")));
    await p.click('#pgList [data-act="deck-start"][data-deck="francais"]');
    check("Tiến độ: nút gợi ý mở phiên ôn đúng bộ thẻ", await vis(p, "#v-session"));
    await p.close();
    // ôn 10 thẻ + tự giảng → đủ 3 vòng
    const q = await open({ seed: true });
    const cards = Array.from({ length: 10 }, (_, i) => ({ id: "x" + i, front: "Q" + i, back: "A" + i, mnemonic: "", ef: 2.5, interval: 0, reps: 0, lapses: 0, due: today() }));
    await setStore(q, { "data/users/u1/deck-francais": { cards }, "data/users/u1/stats": { days: { [today()]: { r: 0, m: 0, f: 25 } } } });
    await q.reload({ waitUntil: "load" }); await q.waitForTimeout(700);
    await q.click("#hOrb"); await q.click('#sheetRoot [data-act="review-all"]');
    for (let i = 0; i < 10; i++) { await q.keyboard.press("Space"); await q.keyboard.press("3"); }
    await q.waitForTimeout(200);
    let s2 = await store(q);
    check("Ôn 10 thẻ: vòng ôn thẻ đóng", s2["data/users/u1/stats"].days[today()].r === 10);
    await q.click('#sDone [data-go="review"]'); await tab(q, "study"); await q.click(".course-card");
    await q.click("#feynBtn"); await q.fill("#chatIn", "La diode laisse passer le courant dans un seul sens"); await q.click("#sendBtn");
    await q.waitForSelector("#sendBtn:not([hidden])", { timeout: 6000 }); await q.waitForTimeout(400);
    s2 = await store(q);
    check("Đủ 3 vòng: được đánh dấu vàng", s2["data/users/u1/stats"].days[today()].gold === 1 && s2["data/users/u1/stats"].days[today()].fe === 1);
    await q.click('#v-course [data-go="study"]'); await tab(q, "home");
    check("Mục tiêu: 3/3, điểm 100, quả cầu sáng nhất", /Mục tiêu3\/3/.test(await txt(q, "#hStats")) && /Điểm100/.test(await txt(q, "#hStats")) && (await q.getAttribute("#hOrb", "data-lvl")) === "100", await txt(q, "#hStats"));
    check("Đủ 3 mục tiêu: hạn nộp ngày mai vẫn được nhắc trước", /Hạn nộp ngày mai/.test(await txt(q, "#hNow")), await txt(q, "#hNow"));
    await q.evaluate(() => { const k = "data/users/u1/agenda", a = window.__store.get(k); a.items.forEach((x) => (x.done = true)); window.__store.set(k, a); sessionStorage.setItem("__store", JSON.stringify([...window.__store])); });
    await q.reload({ waitUntil: "load" }); await q.waitForTimeout(700);
    check("Đủ 3 mục tiêu, hết hạn gần: việc nên làm là nghỉ ngơi", /Xong 3 mục tiêu hôm nay/.test(await txt(q, "#hNow")) && !(await q.$("#hNow .now-acts")), await txt(q, "#hNow"));
    await q.click("#hStreak");
    check("Lịch nhiệt: hôm nay có viền vàng", await q.$eval("#sheetRoot .heat i.today", (e) => e.classList.contains("gold")));
    check("Mục tiêu: cả 3 vòng đã xong", (await q.$$("#sheetRoot .qdot.done")).length === 3);
    await q.close();
    // tổng phút tập trung; chậu cây lớn theo thẻ đã thuộc
    const r = await open({ seed: true });
    const mature = Array.from({ length: 10 }, (_, i) => ({ id: "m" + i, front: "Q" + i, back: "A" + i, ef: 2.5, interval: i < 8 ? 30 : 4, reps: 4, lapses: 0, due: "2099-01-01" }));
    await setStore(r, { "data/users/u1/atoms": { list: { free: { min: 60, n: 2 } } }, "data/users/u1/deck-c1": { cards: mature } });
    await r.reload({ waitUntil: "load" }); await r.waitForTimeout(700);
    await r.click('.home [data-go="stats"]'); await r.click('#v-stats [data-go="prog"]');
    check("Tiến độ: tổng 1 giờ tập trung, không còn cấp độ", /Tổng 1 giờ tập trung/.test(await txt(r, "#pgLevel")) && !/Cấp/.test(await txt(r, "#pgLevel")), await txt(r, "#pgLevel"));
    check("Chậu cây: 8/10 thẻ đã thuộc → Sắp nở", /Sắp nở/.test(await txt(r, "#pgList .pg-card:first-child")) && /8\/10 đã thuộc/.test(await txt(r, "#pgList")), await txt(r, "#pgList .pg-card:first-child"));
    await r.close();
  }


  // ---------- 11b. Hôm nay: đồng hồ LCD, − / +, một chạm là tập trung ----------
  {
    const o = await open({ seed: true });
    check("Hôm nay: đồng hồ LCD hiện 25:00 và hàng ĐIỂM / TẬP TRUNG / MỤC TIÊU", (await vis(o, "#wLcd svg.lcd-svg")) && (await txt(o, "#wFocus [data-left]")) === "25:00" && /^Điểm\d+Tập trung\d+phútMục tiêu\d\/3$/.test(await txt(o, "#hStats")), await txt(o, "#hStats"));
    check("Hôm nay: thẻ Tuần này có 7 chấm T2→CN, đánh dấu hôm nay", (await o.$$("#hInsight .wk")).length === 7 && (await o.$$("#hInsight .wk.today")).length === 1 && /so với tuần trước|Chưa có phiên/.test(await txt(o, "#hInsight")));
    await o.click("#hPlus"); await o.click("#hPlus");
    check("Hôm nay: nút + tăng 5 phút mỗi lần", /35 phút/.test(await txt(o, "#hDur")) && (await txt(o, "#wFocus [data-left]")) === "35:00");
    await o.click("#hMinus");
    check("Hôm nay: nút − giảm 5 phút", /30 phút/.test(await txt(o, "#hDur")));
    await o.click("#hStart"); await o.waitForTimeout(300);
    const fs = (await store(o))["data/users/u1/focus"];
    check("Hôm nay: chạm Bắt đầu là chạy ngay 30 phút và mở đồng hồ lớn", (await vis(o, "#v-focus")) && fs?.dur === 30 && !!fs.endAt && (await vis(o, "#fTime svg.lcd-svg")), JSON.stringify(fs));
    await o.click('#v-focus [data-go="home"]'); await o.waitForTimeout(1100);
    check("Hôm nay khi đang chạy: ẩn − / + và nút nghiêm, nút đổi thành Mở đồng hồ", !(await vis(o, "#hStepper")) && !(await vis(o, "#hStrict")) && /Mở đồng hồ/.test(await txt(o, "#hStart")) && /Đang tập trung/.test(await txt(o, "#wFocusLabel")));
    await o.close();
  }

  // ---------- 12. Cài đặt, thống kê, tập trung nghiêm ----------
  {
    const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(new Date());
    const setStore = (p, kv) => p.evaluate((kv) => { for (const [k, v] of Object.entries(kv)) window.__store.set(k, v); sessionStorage.setItem("__store", JSON.stringify([...window.__store])); }, kv);
    const p = await open({ seed: true });
    check("Hôm nay: không còn mèo, có nút Tập trung nghiêm", !(await p.$(".cat-chair")) && (await vis(p, "#hStrict")));
    check("Hôm nay: đồng hồ giờ Paris", /^\d\d:\d\d · /.test(await txt(p, "#hClock")));
    await p.click(".home .gear");
    check("Cài đặt: không còn ô đặt tên bé mèo", !(await p.$("#stName")));
    await p.click('#stDur button[data-d="45"]'); await p.click("#stSfx"); await p.click("#stStrict"); await p.click("#stSave");
    let st = await store(p);
    check("Cài đặt: lưu thời gian, âm thanh, tập trung nghiêm", st["data/users/u1/prefs"]?.dur === 45 && st["data/users/u1/prefs"].sfx === false && st["data/users/u1/prefs"].strict === true, JSON.stringify(st["data/users/u1/prefs"]));
    check("Cài đặt: nút tập trung theo thời gian mặc định", /45:00/.test(await txt(p, "#wFocus")) && !/✦/.test(await txt(p, "#wFocus")), await txt(p, "#wFocus"));
    await p.click("#wFocus");
    check("Tập trung: chọn sẵn 45 phút", await p.$eval('#fDur button[data-dur="45"]', (b) => b.getAttribute("aria-pressed") === "true"));
    await p.click("#fStart"); await p.waitForTimeout(300);
    const leave = () => p.evaluate(() => {
      const setVis = (v) => { Object.defineProperty(document, "visibilityState", { configurable: true, get: () => v }); document.dispatchEvent(new Event("visibilitychange")); };
      window.__realNow ||= Date.now.bind(Date);
      setVis("hidden");
      window.__shift = (window.__shift || 0) + 16000; Date.now = () => window.__realNow() + window.__shift;
      setVis("visible");
    });
    await leave(); await p.waitForTimeout(200);
    check("Tập trung nghiêm: rời app 16 giây thì hỏi đã khoá màn hình hay mở app khác", /Bạn vừa đi đâu thế/.test(await txt(p, "#sheetRoot")) && (await vis(p, "#awLock")));
    await p.click("#awLock");
    check("Tập trung nghiêm: khoá màn hình thì phiên vẫn chạy", !!(await store(p))["data/users/u1/focus"]?.endAt && !(await sheetOpen(p)));
    await leave(); await p.waitForTimeout(200);
    await p.click("#awOther");
    check("Tập trung nghiêm: mở app khác thì phiên dừng", /Phiên tập trung đã dừng/.test(await txt(p, "#sheetRoot")) && !(await store(p))["data/users/u1/focus"]?.endAt);
    await p.evaluate(() => { if (window.__realNow) { Date.now = window.__realNow; window.__shift = 0; } });
    await p.keyboard.press("Escape");
    // thống kê sau một phiên đã hoàn thành
    const now = Date.now();
    await setStore(p, { "data/users/u1/focus": { subject: "c1", start: now - 26 * 60000, endAt: now - 60000, dur: 25 } });
    await p.goto("https://app.test/#home", { waitUntil: "load" }); await p.reload({ waitUntil: "load" }); await p.waitForTimeout(900);
    await p.keyboard.press("Escape");
    st = await store(p);
    check("Nhật ký phiên: lưu phiên vừa xong", st["data/users/u1/sessions"]?.list?.length === 1 && st["data/users/u1/sessions"].list[0].m === 25);
    await p.click('.home [data-go="stats"]');
    check("Thống kê: tổng quan có biểu đồ và kỷ lục", (await vis(p, "#stChart svg .ln")) && /25 phút/.test(await txt(p, "#stRec")), (await vis(p, "#stChart svg .ln")) + " | " + (await txt(p, "#stRec")) + " | " + (await p.$eval("#stChart", (e) => e.innerHTML.slice(0, 300)).catch(() => "no chart")));
    await p.click('#stTabs [data-st="day"]');
    check("Thống kê ngày: 24 cột theo giờ, tổng 25 phút", (await p.$$("#stChart .bar")).length === 24 && /25 phút/.test(await txt(p, "#stMain .big-stat")));
    const hour = await p.$$eval("#stChart .bar", (bars) => bars.map((b) => !b.classList.contains("zero")).filter(Boolean).length);
    check("Thống kê ngày: phút nằm đúng khung giờ", hour >= 1 && hour <= 2, hour);
    await p.hover("#stChart .hit:nth-of-type(1)").catch(() => {});
    const hit = await p.$$eval("#stChart .hit", (hs) => hs.findIndex((h) => h.nextElementSibling && !h.nextElementSibling.classList.contains("zero")));
    await p.click(`#stChart .hit[data-i="${hit}"]`, { force: true });
    check("Thống kê: chạm cột hiện số phút", /phút/.test(await txt(p, "#stTip")));
    check("Thống kê: có bảng số liệu thay cho biểu đồ", (await p.$$("#stMain .data-table tr")).length >= 1);
    check("Thống kê: theo môn hiện tên tài liệu", /Électronique/.test(await txt(p, "#stSubj")));
    await p.click('#stTabs [data-st="week"]');
    check("Thống kê tuần: 7 cột", (await p.$$("#stChart .bar")).length === 7);
    await p.click("#stPrev");
    check("Thống kê: lùi về tuần trước, nút tới được bật", !(await p.$eval("#stNext", (b) => b.disabled)) && /0 phút/.test(await txt(p, "#stMain .big-stat")));
    await p.click('#stTabs [data-st="month"]');
    check("Thống kê tháng: đủ số ngày", [28, 29, 30, 31].includes((await p.$$("#stChart .bar")).length));
    await p.click('#stTabs [data-st="year"]');
    check("Thống kê năm: 12 cột", (await p.$$("#stChart .bar")).length === 12);
    await p.close();
  }

  // ---------- 14. Không màn chờ, dữ liệu trò chơi cũ, đồng hồ tập trung ----------
  {
    const setStore = (p, kv) => p.evaluate((kv) => { for (const [k, v] of Object.entries(kv)) window.__store.set(k, v); sessionStorage.setItem("__store", JSON.stringify([...window.__store])); }, kv);
    const reopen = async (p, hash) => { await p.goto("https://app.test/" + hash, { waitUntil: "load" }); await p.reload({ waitUntil: "load" }); await p.waitForTimeout(700); };
    // không có màn chờ: vào thẳng Hôm nay khi dữ liệu còn đang tải, tải xong tự cập nhật
    const s0 = await open({ cfg: { slowDb: 1600 } });
    check("Không có màn chờ: vào thẳng Hôm nay khi dữ liệu đang tải", !(await s0.$("#splash")) && (await vis(s0, "#v-home")) && (await vis(s0, "#wLcd svg")));
    await s0.waitForTimeout(1500);
    check("Dữ liệu tải xong: Hôm nay tự cập nhật", /Việc nên làm bây giờ/.test(await txt(s0, "#hNow")) && (await vis(s0, "#hStats b")));
    await s0.close();
    // người dùng cũ có dữ liệu trò chơi: app bỏ qua, link cũ về Hôm nay, dữ liệu không bị xoá
    const w = await open({});
    await setStore(w, { "data/users/u1/adv": { gems: 400, welcome: 1, own: { lumi: 0 } } });
    await reopen(w, "#adv");
    check("Link #adv cũ: về Hôm nay, không có ✦, không bật bảng nào", (await vis(w, "#v-home")) && !/✦/.test(await w.innerText("#main")) && !(await sheetOpen(w)));
    check("Dữ liệu trò chơi cũ: để nguyên, không bị xoá", (await store(w))["data/users/u1/adv"]?.gems === 400);
    await w.close();
    // tập trung: vòng thời gian theo thời gian đã chạy; Hôm nay không lặp lại
    const p = await open({ seed: true, reduce: true });
    const now = Date.now();
    await setStore(p, { "data/users/u1/focus": { subject: "free", start: now - 10 * 60000, endAt: now + 15 * 60000, dur: 25 } });
    await reopen(p, "#focus"); await p.waitForTimeout(1200);
    check("Tập trung: đồng hồ LCD lớn và lời nhắc ghi việc chợt nhớ", (await vis(p, "#fTime svg.lcd-svg")) && /ghi vào sổ/.test(await txt(p, "#fElem")));
    check("Tập trung: quả cầu lửa lớn dần theo phiên (khoảng 40%)", (await vis(p, "#fOrb svg.orb")) && (await p.$eval("#fOrb", (e) => { const v = +getComputedStyle(e).getPropertyValue("--p"); return v > 0.35 && v < 0.45; })));
    check("Tập trung: vòng thời gian đã chạy khoảng 40%", await p.$eval("#fRing .fr-on", (c) => { const [on, all] = c.getAttribute("stroke-dasharray").split(" ").map(Number); return on / all > 0.35 && on / all < 0.45; }));
    await p.click('#v-focus [data-go="home"]'); await p.waitForTimeout(300);
    check("Hôm nay khi đang tập trung: ẩn thẻ việc nên làm, nút lớn hiện giờ còn lại", !(await vis(p, "#hNow")) && /Đang tập trung/.test(await txt(p, "#wFocus")));
    check("Hôm nay khi đang tập trung: nhãn đồng hồ báo đang chạy, ẩn nút nghiêm", /Đang tập trung/.test(await txt(p, "#wFocusLabel")) && !(await vis(p, "#hStrict")));
    await p.close();
  }

  // ---------- 16. Hướng Opal: điểm, phiên nghiêm, khung giờ, giờ ngủ, phân tích tuần ----------
  {
    const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(new Date());
    const hm = (off) => new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(Date.now() + off * 60000));
    const setStore = (p, kv) => p.evaluate((kv) => { for (const [k, v] of Object.entries(kv)) window.__store.set(k, v); sessionStorage.setItem("__store", JSON.stringify([...window.__store])); }, kv);
    const reopen = async (p, hash = "#home") => { await p.goto("https://app.test/" + hash, { waitUntil: "load" }); await p.reload({ waitUntil: "load" }); await p.waitForTimeout(900); };
    const ALL = [0, 1, 2, 3, 4, 5, 6];
    // phiên nghiêm: không có nút dừng sớm; thoát khẩn cấp vẫn ghi phút đã học nhưng trừ 10 điểm
    const p = await open({ seed: true });
    check("Opal: quả cầu lửa ở Hôm nay, điểm 0 khi chưa học", (await vis(p, "#hOrb svg.orb")) && (await p.getAttribute("#hOrb", "data-lvl")) === "0");
    await p.click("#hStrict"); await p.waitForTimeout(300);
    let st = await store(p);
    check("Phiên nghiêm: chạm Tập trung nghiêm là chạy ngay, lưu strict", (await vis(p, "#v-focus")) && st["data/users/u1/focus"]?.strict === true, JSON.stringify(st["data/users/u1/focus"]));
    check("Phiên nghiêm: có nhãn NGHIÊM, không có nút Dừng sớm, chỉ có Thoát khẩn cấp", (await vis(p, "#fBadge")) && !(await vis(p, "#fStop")) && (await vis(p, "#fExit")));
    const now = Date.now();
    await setStore(p, { "data/users/u1/focus": { subject: "free", start: now - 12 * 60000 - 5000, endAt: now + 13 * 60000, dur: 25, strict: true, notes: [] } });
    await reopen(p, "#focus");
    check("Phiên nghiêm: tải lại vẫn là phiên nghiêm", (await vis(p, "#fBadge")) && !(await vis(p, "#fStop")));
    await p.click("#fExit");
    check("Thoát khẩn cấp: hỏi lại, báo trừ 10 điểm và vẫn ghi 12 phút", /trừ 10 điểm/.test(await txt(p, "#sheetRoot")) && /12 phút/.test(await txt(p, "#sheetRoot")), await txt(p, "#sheetRoot"));
    await p.click("#cfYes"); await p.waitForTimeout(300);
    st = await store(p);
    const d = st["data/users/u1/stats"]?.days?.[today()];
    check("Thoát khẩn cấp: ghi 12 phút đã học và 1 phiên bỏ dở", d?.f === 12 && d?.x === 1, JSON.stringify(d));
    check("Thoát khẩn cấp: bảng kết quả ghi đã thoát, không chúc mừng", /Đã thoát phiên nghiêm/.test(await txt(p, "#sheetRoot")) && /điểm hôm nay 19\/100/.test(await txt(p, "#sheetRoot")), await txt(p, "#sheetRoot"));
    await p.keyboard.press("Escape"); await p.waitForTimeout(250);
    if (await vis(p, "#v-focus")) await p.click('#v-focus [data-go="home"]');
    check("Điểm: 12 phút tập trung (+29) trừ 10 vì bỏ dở = 19", /Điểm19/.test(await txt(p, "#hStats")), await txt(p, "#hStats"));
    await p.click("#hOrb"); await p.waitForTimeout(250);
    check("Bảng điểm: số điểm, 3 mục tiêu kèm điểm từng phần, dòng trừ điểm", /19/.test(await txt(p, "#sheetRoot .sc-num")) && (await p.$$("#sheetRoot .quests li")).length === 3 && /\+29\/60 điểm/.test(await txt(p, "#sheetRoot .quests")) && /1 phiên bỏ dở/.test(await txt(p, "#sheetRoot .pen")), await txt(p, "#sheetRoot .qpanel"));
    await p.keyboard.press("Escape"); await p.waitForTimeout(250);
    // khung giờ: 2 khung mẫu đang tắt; bật / tắt; thêm, sửa, xoá
    check("Khung giờ: có 2 khung mẫu đang tắt (Học buổi sáng, Giờ ngủ)", (await p.$$("#hRules .rule")).length === 2 && (await p.$$("#hRules .rule.off")).length === 2 && /Học buổi sáng[\s\S]*Giờ ngủ/.test(await txt(p, "#hRules")));
    await p.click('#hRules [data-rule="sang"]'); await p.waitForTimeout(200);
    st = await store(p);
    check("Khung giờ: bật công tắc thì lưu lại", st["data/users/u1/prefs"]?.rules?.find((r) => r.id === "sang")?.on === true && !(await p.$('#hRules .rule.off [data-rule="sang"]')));
    await p.click('#hRules [data-rule="sang"]'); await p.waitForTimeout(200);
    await p.click('.sec-h [data-act="rule-new"]'); await p.waitForTimeout(250);
    await p.fill("#rkName", "Ôn thi tối"); await p.fill("#rkFrom", "20:00"); await p.fill("#rkTo", "21:30");
    await p.click('#rkDays [data-d="5"]'); await p.click('#rkSubj [data-subj="francais"]'); await p.click("#rkStrict");
    await p.click("#rkSave"); await p.waitForTimeout(250);
    st = await store(p);
    const nr = st["data/users/u1/prefs"]?.rules?.find((r) => r.name === "Ôn thi tối");
    check("Khung giờ mới: lưu tên, giờ, ngày, môn, nghiêm, đang bật", !!nr && nr.from === "20:00" && nr.to === "21:30" && nr.days.join() === "0,1,2,3,4,5" && nr.subj === "francais" && nr.strict === true && nr.on === true, JSON.stringify(nr));
    check("Khung giờ mới: hiện trên Hôm nay", /Ôn thi tối[\s\S]*20:00 – 21:30 · T2, T3, T4, T5, T6, T7 · nghiêm/.test(await txt(p, "#hRules")), await txt(p, "#hRules"));
    await p.click(`[data-act="rule-edit"][data-id="${nr?.id}"]`); await p.waitForTimeout(250);
    await p.fill("#rkTo", "20:00"); await p.click("#rkSave");
    check("Khung giờ: báo lỗi khi giờ bắt đầu trùng giờ kết thúc", /phải khác nhau/.test(await txt(p, "#rkErr")) && (await sheetOpen(p)));
    await p.click("#rkDel"); await p.click("#cfYes"); await p.waitForTimeout(250);
    st = await store(p);
    check("Khung giờ: xoá được", !st["data/users/u1/prefs"].rules.some((r) => r.name === "Ôn thi tối") && (await p.$$("#hRules .rule")).length === 2);
    await p.close();
    // khung giờ học đang diễn ra: mở app là phiên tự chạy tới hết khung, mỗi khung chỉ một lần
    const a = await open({ seed: true });
    await setStore(a, { "data/users/u1/prefs": { rules: [{ id: "now1", name: "Học ngay", kind: "study", from: hm(-30), to: hm(60), days: ALL, on: true, auto: true, strict: true, subj: "francais" }] } });
    await reopen(a);
    const fa = (await store(a))["data/users/u1/focus"];
    check("Khung giờ học: mở app trong giờ thì phiên tự bắt đầu (đúng môn, nghiêm)", (await vis(a, "#v-focus")) && fa?.rule === "now1" && fa.subject === "francais" && fa.strict === true, JSON.stringify(fa));
    check("Khung giờ học: phiên chạy tới hết khung (khoảng 60 phút)", !!fa && fa.dur >= 58 && fa.dur <= 60, fa?.dur);
    await a.click('#v-focus [data-go="home"]'); await a.waitForTimeout(300);
    check("Khung giờ học: thẻ khung giờ báo đang diễn ra", /Đang diễn ra · còn/.test(await txt(a, "#hRules")) && (await a.$$("#hRules .rule.live")).length === 1);
    await a.click("#wFocus"); await a.click("#fExit"); await a.click("#cfYes"); await a.waitForTimeout(300);
    await a.keyboard.press("Escape");
    await reopen(a);
    check("Khung giờ học: đã chạy trong khung này thì mở lại app không tự chạy nữa", (await vis(a, "#v-home")) && !(await store(a))["data/users/u1/focus"]?.endAt);
    await a.close();
    // khung giờ không tự chạy: việc nên làm nhắc bắt đầu
    const b = await open({ seed: true });
    await setStore(b, { "data/users/u1/prefs": { rules: [{ id: "n2", name: "Học chiều", kind: "study", from: hm(-10), to: hm(50), days: ALL, on: true, auto: false, strict: false, subj: "" }] } });
    await reopen(b);
    check("Khung giờ không tự chạy: việc nên làm là bắt đầu khung giờ", (await vis(b, "#v-home")) && /Đến giờ: Học chiều/.test(await txt(b, "#hNow")), await txt(b, "#hNow"));
    await b.click('#hNow [data-act="rule-start"]'); await b.waitForTimeout(300);
    const fb = (await store(b))["data/users/u1/focus"];
    check("Khung giờ: bấm Bắt đầu thì phiên chạy tới hết khung", (await vis(b, "#v-focus")) && fb?.rule === "n2" && fb.strict === false && fb.dur >= 48 && fb.dur <= 50, JSON.stringify(fb));
    await b.close();
    // giờ ngủ: che app, chờ 5 giây mới mở thêm được 5 phút; tắt cho đêm nay
    const z = await open({ seed: true });
    await setStore(z, { "data/users/u1/prefs": { rules: [{ id: "ngu", name: "Giờ ngủ", kind: "sleep", from: hm(-60), to: hm(60), days: ALL, on: true }] } });
    await reopen(z);
    check("Giờ ngủ: mở app trong giờ ngủ thì bị che, có giờ còn lại", (await vis(z, "#sleepGate")) && /Giờ ngủ .+ · còn/.test(await txt(z, "#sgTime")), await txt(z, "#sgTime"));
    check("Giờ ngủ: phần còn lại của app bị khoá (inert)", await z.$eval("#main", (m) => m.inert === true));
    check("Giờ ngủ: nút mở thêm bị khoá 5 giây đầu", (await z.$eval("#sgSnooze", (x) => x.disabled)) && /chờ \d giây/.test(await txt(z, "#sgSnooze")));
    await axe(z, "màn giờ ngủ");
    await z.waitForTimeout(5300);
    check("Giờ ngủ: sau 5 giây mới bấm được 'Vẫn mở app 5 phút'", !(await z.$eval("#sgSnooze", (x) => x.disabled)) && /5 phút/.test(await txt(z, "#sgSnooze")));
    await z.click("#sgSnooze"); await z.waitForTimeout(200);
    check("Giờ ngủ: mở thêm 5 phút thì app dùng lại bình thường", !(await vis(z, "#sleepGate")) && (await z.$eval("#main", (m) => !m.inert)));
    check("Giờ ngủ: việc nên làm là đi ngủ", /Đến giờ ngủ rồi/.test(await txt(z, "#hNow")));
    await reopen(z);
    check("Tải lại trong giờ ngủ: lại bị che", await vis(z, "#sleepGate"));
    await z.click("#sgOff"); await z.waitForTimeout(250); await z.click("#cfYes"); await z.waitForTimeout(250);
    check("Tắt giờ ngủ đêm nay: gỡ màn che", !(await vis(z, "#sleepGate")) && (await z.$eval("#main", (m) => !m.inert)));
    await reopen(z);
    check("Tắt giờ ngủ đêm nay: tải lại vẫn không che", !(await vis(z, "#sleepGate")));
    await z.close();
    // phân tích tuần
    const w = await open({ seed: true });
    const t0 = today(), add = (n) => { const x = new Date(t0 + "T12:00:00Z"); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
    const n2 = Date.now();
    await setStore(w, { "data/users/u1/stats": { days: { [t0]: { f: 50, r: 10, m: 0 }, [add(-7)]: { f: 25, r: 0, m: 0 } } },
      "data/users/u1/sessions": { list: [{ s: n2 - 7 * 864e5, m: 25, subj: "free" }, { s: n2 - 5 * 60000, m: 25, subj: "francais", goal: "x", done: true }, { s: n2 - 4 * 60000, m: 25, subj: "francais" }] } });
    await reopen(w);
    check("Hôm nay: thẻ Tuần này báo tăng so với tuần trước", /50 phút · ↑ 100% so với tuần trước/.test(await txt(w, "#hInsight")), await txt(w, "#hInsight"));
    check("Hôm nay: chấm hôm nay sáng theo điểm (85)", await w.$eval("#hInsight .wk.today i", (i) => i.style.getPropertyValue("--wg") === "0.85"));
    await w.click("#hInsight"); await w.waitForTimeout(300);
    check("Phân tích tuần: mở Thống kê, thẻ phân tích ở đầu tab Tổng", (await vis(w, "#v-stats")) && (await vis(w, "#stInsight")) && /Phân tích tuần này/.test(await txt(w, "#stInsight")));
    check("Phân tích tuần: điểm TB, giờ học tốt, môn nhiều nhất, số phiên", (await w.$$("#stInsight .ins-grid > div")).length === 4 && /Tiếng Pháp/.test(await txt(w, "#stInsight .ins-grid")) && /Đạt mục tiêu phiên 1\/1/.test(await txt(w, "#stInsight")), await txt(w, "#stInsight"));
    check("Phân tích tuần: có gợi ý kèm việc làm được ngay", await vis(w, "#stInsight .ins-tip"));
    await w.click('#stTabs [data-st="day"]');
    check("Phân tích tuần: chỉ hiện ở tab Tổng", !(await vis(w, "#stInsight")));
    await w.close();
  }

  // ---------- 15. Luyện đề, nhập Moodle, hướng dẫn từng việc ----------
  {
    const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(new Date());
    const plus = (n) => { const d = new Date(today() + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
    const p = await open({ seed: true });
    await tab(p, "study");
    await p.click('#sdSeg [data-sseg="exams"]');
    check("Luyện đề: màn trống có nút thêm đề", await vis(p, '#sList [data-act="add-exam"]'));
    check("Luyện đề: nút + đổi thành thêm đề", (await p.getAttribute("#sdAdd", "data-act")) === "add-exam");
    await p.click('#sList [data-act="add-exam"]');
    await p.setInputFiles("#aeF", { name: "partiel-2024.txt", mimeType: "text/plain", buffer: Buffer.from("Exercice 1. Diviseur de tension\nExercice 2. Circuit RC") });
    check("Luyện đề: tên đề lấy từ tên file", (await p.inputValue("#aeT")) === "partiel-2024");
    await p.click("#aeGo"); await p.waitForTimeout(500);
    let st = await store(p);
    const ex = st["data/users/u1/exams"]?.list?.[0];
    check("Luyện đề: lưu đề với 2 bài (bỏ bài trống)", ex?.count === 2 && st[`data/users/u1/exam-${ex.id}`]?.exercises?.length === 2, JSON.stringify(ex));
    check("Luyện đề: danh sách hiện đề vừa thêm", /partiel-2024/.test(await txt(p, "#sList")) && /2 bài/.test(await txt(p, "#sList")));
    await p.click('#sList [data-act="ex-pick"]');
    check("Luyện đề: chọn bài hoặc ngẫu nhiên", (await p.$$('#sheetRoot [data-act="ex-go"]')).length === 3);
    await p.click('#sheetRoot [data-act="ex-go"][data-n="0"]'); await p.waitForTimeout(500);
    check("Luyện đề: Claude soạn bài tương tự kèm barème", (await vis(p, "#v-drill")) && /Exprimer puis calculer/.test(await txt(p, "#drStatement")) && (await p.$$("#drBody .dr-list li")).length === 4);
    check("Luyện đề: gửi bài gốc cho Claude", (await calls(p)).some((c) => c.kind === "json" && /Voici un exercice/.test(c.head)));
    await p.click("#drSubmit");
    check("Luyện đề: bài trống thì nhắc viết hoặc chụp ảnh", /Viết bài làm hoặc chụp ảnh/.test(await txt(p, "#toast")));
    await p.fill("#drAns", "U2 = E R2/(R1+R2) = 6"); await p.click("#drSubmit"); await p.waitForTimeout(600);
    check("Luyện đề: chấm 13.5/20 theo từng tiêu chí", /13\.5\/20/.test(await txt(p, ".dr-score")) && (await p.$$(".dr-score tr")).length === 2);
    check("Luyện đề: chỉ ra lỗi trình bày và corrigé type", (await p.$$(".dr-errs li")).length === 2 && /diviseur de tension/.test(await txt(p, "#drModel")));
    st = await store(p);
    const att = st["data/users/u1/drill"]?.list?.slice(-1)[0];
    check("Luyện đề: lưu lần luyện (điểm, môn)", att?.score === 13.5 && att.total === 20 && att.subj === ex.subj, JSON.stringify(att));
    check("Luyện đề: đóng vòng Luyện", st["data/users/u1/stats"]?.days?.[today()]?.p === 1);
    await p.click("#drCards");
    st = await store(p);
    check("Luyện đề: lỗi trình bày thành flashcards", st["data/users/u1/deck-redac"]?.cards?.length === 2);
    await p.click("#drBack"); await tab(p, "review");
    check("Ôn tập: có bộ thẻ 'Cách trình bày bài thi'", /Cách trình bày bài thi/.test(await txt(p, "#rList")));
    // Moodle
    await tab(p, "agenda");
    await p.click('#v-agenda [data-act="moodle"]');
    const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "BEGIN:VEVENT", "UID:1@moodle", "SUMMARY:TP 3 : compte rendu est à remettre", "DESCRIPTION:Déposer le PDF\\, 4 pages max", "CATEGORIES:LU1EE001", `DTSTART:${plus(4).replace(/-/g, "")}T225900Z`, "END:VEVENT",
      "BEGIN:VEVENT", "UID:2@moodle", "SUMMARY:Quiz chapitre 2 ferme", `DTSTART:${plus(6).replace(/-/g, "")}T210000Z`, "END:VEVENT",
      "BEGIN:VEVENT", "UID:3@moodle", "SUMMARY:Vieux devoir est à remettre", "DTSTART:20200101T100000Z", "END:VEVENT", "END:VCALENDAR", ""].join("\r\n");
    await p.setInputFiles("#mdFile", { name: "icalexport.ics", mimeType: "text/calendar", buffer: Buffer.from(ics) });
    await p.waitForTimeout(300);
    const rows = await p.$$eval(".pick-row", (e) => e.map((x) => x.textContent));
    check("Moodle: đọc file .ics, bỏ việc đã qua", rows.length === 2, rows.join(" | "));
    check("Moodle: nhận ra hạn nộp và đổi giờ UTC sang giờ Paris", rows.some((r) => /compte rendu/.test(r) && /Hạn nộp/.test(r) && /23:59/.test(r)), rows.join(" | "));
    await p.click("#evAdd"); await p.waitForTimeout(200);
    st = await store(p);
    const mItem = st["data/users/u1/agenda"].items.find((x) => /compte rendu/.test(x.title));
    check("Moodle: lưu vào Lịch kèm môn và mô tả", mItem?.course === "LU1EE001" && /PDF, 4 pages/.test(mItem.details) && mItem.source === "moodle", JSON.stringify(mItem));
    await p.evaluate((id) => document.querySelector(`[data-act="ev-menu"][data-id="${id}"]`)?.click(), mItem.id);
    await p.click('#sheetRoot [data-act="ev-guide"]'); await p.waitForTimeout(900);
    st = await store(p);
    check("Hướng dẫn: Claude chia nhỏ việc và lưu lại", (await vis(p, "#gdOut")) && !!st["data/users/u1/agenda"].items.find((x) => x.id === mItem.id)?.guide);
    const n0 = (await calls(p)).length;
    await p.keyboard.press("Escape");
    await p.evaluate((id) => document.querySelector(`[data-act="ev-menu"][data-id="${id}"]`)?.click(), mItem.id);
    await p.click('#sheetRoot [data-act="ev-guide"]'); await p.waitForTimeout(200);
    check("Hướng dẫn: mở lại không hỏi Claude lần nữa", (await calls(p)).length === n0);
    await p.close();
  }

  // ---------- 10. Bố cục ở nhiều cỡ màn hình, sáng/tối, truy cập ----------
  for (const scheme of ["light", "dark"]) {
    for (const width of [320, 390, 820]) {
      const p = await open({ seed: true, scheme, width, mobile: width < 700 });
      for (const v of ["home", "study", "review", "agenda", "inbox", "stats", "prog"]) {
        if (v === "stats") { await tab(p, "home"); await p.click('.home [data-go="stats"]'); }
        else if (v === "prog") { await p.click('#v-stats [data-go="prog"]'); }
        else await tab(p, v);
        await p.waitForTimeout(80);
        const o = await overflow(p);
        check(`Bố cục ${scheme} ${width}px ${v}: không tràn ngang`, o <= 0, `tràn ${o}px`);
        if (width === 390) await axe(p, `${scheme} ${v}`);
        if (width === 320) await p.screenshot({ path: `${SHOTS}/${scheme}-${width}-${v}.png`, fullPage: true });
      }
      await p.click('#v-prog [data-go="stats"]'); await p.click('#v-stats [data-go="home"]'); await p.click("#wFocus"); await p.waitForTimeout(300);
      check(`Bố cục ${scheme} ${width}px focus: không tràn ngang`, (await overflow(p)) <= 0);
      if (width === 390) await axe(p, `${scheme} focus`);
      if (width === 320) await p.screenshot({ path: `${SHOTS}/${scheme}-${width}-focus.png` });
      await p.click('#v-focus [data-go="home"]');
      await tab(p, "study"); await p.click(".course-card"); await p.waitForTimeout(300);
      check(`Bố cục ${scheme} ${width}px course: không tràn ngang`, (await overflow(p)) <= 0);
      if (width === 390) await axe(p, `${scheme} course`);
      if (width === 320) await p.screenshot({ path: `${SHOTS}/${scheme}-${width}-course.png` });
      await p.click('#v-course [data-go="study"]'); await tab(p, "review"); await p.click('#rList [data-act="review-all"]'); await p.click("#flash"); await p.waitForTimeout(600);
      check(`Bố cục ${scheme} ${width}px session: không tràn ngang`, (await overflow(p)) <= 0);
      if (width === 390) await axe(p, `${scheme} session`);
      if (width === 320) await p.screenshot({ path: `${SHOTS}/${scheme}-${width}-session.png` });
      await p.close();
    }
  }

  check("Không có lỗi JavaScript nào trong toàn bộ phiên thử", errors.length === 0, errors.slice(0, 8).join(" | "));
  const fail = results.filter((r) => !r.ok);
  console.log(`\n=== ${results.length - fail.length}/${results.length} PASS ===`);
  fs.writeFileSync(path.join(__dirname, "results.json"), JSON.stringify(results, null, 1));
  await browser.close();
})().catch(async (e) => { console.error("CRASH", e); console.log("ERRORS", errors); console.log(`\n=== ${results.filter((r) => r.ok).length}/${results.length} PASS before crash ===`); await browser?.close(); process.exit(1); });
