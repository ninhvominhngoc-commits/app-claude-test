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
// phông chữ: Google Fonts không tới được trong môi trường thử, nên nếu có gói @fontsource cài sẵn thì phục vụ từ đó (không có thì trang dùng phông dự phòng)
const FONT_PKGS = [["baloo-2", [600, 700, 800]], ["nunito", [500, 600, 700, 800, 900, "900-italic"]]];
let FONT_CSS = null;
function fontCss() {
  if (FONT_CSS !== null) return FONT_CSS;
  FONT_CSS = "";
  for (const [pkg, ws] of FONT_PKGS) for (const w of ws) {
    const f = path.join(LIB, "@fontsource", pkg, `${w}.css`);
    if (fs.existsSync(f)) FONT_CSS += fs.readFileSync(f, "utf8").replace(/url\(\.\/files\//g, `url(https://fonts.gstatic.com/fs/${pkg}/files/`);
  }
  return FONT_CSS;
}
// Giờ chạy: mặc định cả bộ dùng đồng hồ giả bắt đầu lúc 14:00 thứ Năm (giờ Paris) để kết quả không phụ thuộc lúc chạy.
// CLOCK=real: chạy theo giờ thật; CLOCK=<ISO>: bắt đầu từ giờ khác (vd 2026-12-10T22:20:00Z để thử ban đêm).
const CLOCK = process.env.CLOCK === "real" ? null : process.env.CLOCK || "2026-12-10T13:00:00Z";
// (Không sửa Date của Node: Playwright dùng giờ thật của Node để đồng bộ đồng hồ giả trong trang.) Bài thử lấy "giờ của trang" qua NOW() / NOWD().
const SHIFT = CLOCK ? new Date(CLOCK).getTime() - Date.now() : 0;
const NOW = () => Date.now() + SHIFT, NOWD = () => new Date(NOW());
const results = [];
const check = (name, ok, detail = "") => { results.push({ name, ok: !!ok, detail }); console.log(`${ok ? "PASS" : "FAIL"}  ${name}${!ok && detail ? "  → " + detail : ""}`); };
let browser;
const errors = [];

async function open({ scheme = "light", cfg = {}, width = 390, height = 844, seed = false, hash = "", mobile = true, reduce = false, clock = null } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: Number(process.env.DSF || 1), isMobile: mobile, hasTouch: mobile, colorScheme: scheme, reducedMotion: reduce ? "reduce" : "no-preference", userAgent: devices["iPhone 13"].userAgent });
  const t0 = clock ? new Date(clock) : SHIFT ? NOWD() : null; // đồng hồ giả trong trang (giờ vẫn trôi tự nhiên): theo giờ của cả bộ, hoặc giờ riêng của bài thử
  if (t0) await ctx.clock.install({ time: t0 });
  await ctx.addInitScript((c) => { sessionStorage.setItem("__cfg", JSON.stringify(c)); }, cfg);
  await ctx.addInitScript({ path: path.join(__dirname, "mock.js") });
  // ở chế độ tối, trình xem artifact đặt data-theme="dark" và color-scheme: dark ngay trên thẻ gốc: bài thử "dark" làm y như vậy
  if (scheme === "dark") await ctx.addInitScript(() => {
    const apply = () => { const r = document.documentElement; if (!r) return false; r.setAttribute("data-theme", "dark"); r.style.colorScheme = "dark"; return true; };
    if (!apply()) new MutationObserver((_, o) => { if (apply()) o.disconnect(); }).observe(document, { childList: true }); // thẻ gốc chưa có lúc script này chạy
  });
  const p = await ctx.newPage();
  p.on("pageerror", (e) => errors.push(`[${scheme}] pageerror: ${e.message}`));
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource|ERR_|fonts\.g/.test(m.text())) errors.push(`[${scheme}] console: ${m.text()}`); });
  await p.route("https://app.test/**", (r) => r.fulfill({ contentType: "text/html; charset=utf-8", body: DOC }));
  await p.route("https://fonts.googleapis.com/**", (r) => r.fulfill({ contentType: "text/css; charset=utf-8", body: fontCss() }));
  await p.route("https://fonts.gstatic.com/**", (r) => { const m = r.request().url().match(/\/fs\/([\w-]+)\/files\/([\w.-]+)$/), f = m && path.join(LIB, "@fontsource", m[1], "files", m[2]); return f && fs.existsSync(f) ? r.fulfill({ path: f, contentType: f.endsWith("woff2") ? "font/woff2" : "font/woff", headers: { "access-control-allow-origin": "*" } }) : r.abort(); });
  await p.route("https://cdnjs.cloudflare.com/**", (r) => { const f = LIBMAP[r.request().url()]; return f ? r.fulfill({ path: path.join(LIB, f), contentType: "text/javascript" }) : r.abort(); });
  await p.route("https://cdn.jsdelivr.net/npm/mathjax@3.2.2/**", (r) => { const rel = r.request().url().split("mathjax@3.2.2/")[1]; const f = path.join(LIB, "mathjax", rel); return fs.existsSync(f) ? r.fulfill({ path: f, contentType: "text/javascript" }) : r.abort(); });
  await p.goto("https://app.test/" + hash, { waitUntil: "load" });
  if (seed) { await p.evaluate(() => window.__seed && window.__seed()); await p.reload({ waitUntil: "load" }); }
  await p.waitForTimeout(700);
  return p;
}
const vis = (p, sel) => p.isVisible(sel).catch(() => false);
const txt = (p, sel) => p.textContent(sel).catch(() => "");
// đo hình vẽ một con mèo đứng riêng (svg.cat), lúc hoạt hình tạm dừng: toạ độ hỏng, phần tràn khỏi khung, đầu cao bao nhiêu phần cả hình, nét dày bao nhiêu phần bề ngang đầu
const catGeom = (p, sel) => p.evaluate((sel) => {
  const svg = document.querySelector(sel); if (!svg) return null;
  const moving = [...svg.querySelectorAll(".cat-hearts,.cat-zz,.cat-steam,.cat-tail,.cat-eye")]; moving.forEach((e) => (e.style.animation = "none"));
  const r = svg.getBoundingClientRect(); let top = 1e9, bot = -1e9, out = 0, zero = 0;
  svg.querySelectorAll("path,ellipse,circle,text").forEach((el) => {
    if (el.closest("defs")) return;
    if (el.tagName === "path" && !(el.getTotalLength() > 0)) zero++;
    if (/cgr/.test(el.getAttribute("fill") || "")) return; // bóng dưới đất mờ dần, không tính là hình
    const b = el.getBoundingClientRect(); if (!b.width && !b.height) return;
    top = Math.min(top, b.top); bot = Math.max(bot, b.bottom);
    if (b.left < r.left - .6 || b.top < r.top - .6 || b.right > r.right + .6 || b.bottom > r.bottom + .6) out++;
  });
  const head = svg.querySelector(".cat-head > path"), hb = head.getBoundingClientRect(), hw = head.getBBox().width, edge = getComputedStyle(svg.querySelector('.cat-head > path[fill="none"]')), eye = svg.querySelector(".cat-eye ellipse");
  const g = { bad: (svg.outerHTML.match(/NaN|undefined|Infinity/g) || []).length, out, zero, head: +(hb.height / (bot - top)).toFixed(3), line: +(parseFloat(edge.strokeWidth) / hw).toFixed(4), col: edge.stroke,
    eyes: svg.querySelectorAll(".cat-eye").length, eyeW: eye ? +(eye.getBBox().width / hw).toFixed(3) : 0, whisk: (svg.querySelector(".cat-fine").getAttribute("d").match(/M/g) || []).length, w: Math.round(r.width) };
  moving.forEach((e) => (e.style.animation = ""));
  return g;
}, sel).catch((e) => ({ err: String(e).slice(0, 200) }));
const drawn = (g) => !!g && !g.err && g.bad === 0 && g.out === 0 && g.zero === 0 && g.w >= 60;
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

// Chữ không được tràn khỏi khung chứa nó (phần tử gần nhất có viền hoặc nền), cũng không bị cắt cụt mà không có dấu "…".
const spill = (p) => p.evaluate(() => {
  const out = [];
  const name = (el) => (el.id ? "#" + el.id : el.tagName.toLowerCase() + (typeof el.className === "string" && el.className.trim() ? "." + el.className.trim().split(/\s+/).slice(0, 2).join(".") : ""));
  const seen = (c) => c && c !== "transparent" && !/,\s*0\)$/.test(c);
  const boxed = (cs) => (parseFloat(cs.borderLeftWidth) > 0 && cs.borderLeftStyle !== "none" && seen(cs.borderLeftColor)) || seen(cs.backgroundColor) || cs.backgroundImage !== "none";
  for (const el of document.querySelectorAll("#main *, .tabbar *, .topbar *, #sheetRoot *, #sleepGate *, #toast")) {
    if (el.closest("svg, [hidden], mjx-container, .sr-only")) continue;
    const texts = [...el.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim());
    if (!texts.length || !el.getClientRects().length) continue;
    const cs = getComputedStyle(el); if (cs.visibility === "hidden" || +cs.opacity === 0) continue;
    let box = el, hs = false, vs = false, clip = null;
    for (let a = el; a && a !== document.body; a = a.parentElement) {
      const s = getComputedStyle(a); box = a;
      if (/auto|scroll/.test(s.overflowX)) hs = true;
      if (/auto|scroll/.test(s.overflowY)) vs = true;
      if (!clip && /hidden|clip/.test(s.overflowX)) clip = a;
      if (boxed(s)) break;
    }
    const rg = document.createRange(); let L = Infinity, R = -Infinity, T = Infinity, B = -Infinity;
    for (const t of texts) { rg.selectNodeContents(t); for (const q of rg.getClientRects()) { if (!q.width) continue; L = Math.min(L, q.left); R = Math.max(R, q.right); T = Math.min(T, q.top); B = Math.max(B, q.bottom); } }
    if (L === Infinity) continue;
    const b = box.getBoundingClientRect(), said = `“${el.textContent.trim().replace(/\s+/g, " ").slice(0, 28)}”`, em = parseFloat(cs.fontSize) || 14;
    if (clip) {
      const cut = clip.scrollWidth > clip.clientWidth + 1, ell = [el, clip].some((x) => getComputedStyle(x).textOverflow === "ellipsis");
      if (cut && !ell && !hs) out.push(`${name(el)} bị cắt chữ trong ${name(clip)} ${said}`);
    } else if (!hs && (L < b.left - 1 || R > b.right + 1)) out.push(`${name(el)} tràn ngang ${Math.round(Math.max(b.left - L, R - b.right))}px khỏi ${name(box)} ${said}`);
    // chiều dọc: vùng chữ (ascent + descent) của phông tròn cao hơn nét chữ thật, nên chỉ báo khi vượt quá 0,4 cỡ chữ
    if (!vs && (T < b.top - em * 0.4 || B > b.bottom + em * 0.4)) out.push(`${name(el)} tràn dọc ${Math.round(Math.max(b.top - T, B - b.bottom))}px khỏi ${name(box)} ${said}`);
  }
  return [...new Set(out)].slice(0, 12);
});
// Bảng màu mệnh Hỏa: không dùng màu đen, không dùng xanh nước biển (chữ, nền, viền, nét vẽ SVG, dải màu).
const palette = (p) => p.evaluate(() => {
  const bad = new Map();
  const name = (el) => (el.id ? "#" + el.id : el.tagName.toLowerCase() + (typeof el.className === "string" && el.className.trim() ? "." + el.className.trim().split(/\s+/).slice(0, 2).join(".") : el.className?.baseVal ? "." + el.className.baseVal.trim().split(/\s+/).slice(0, 2).join(".") : ""));
  const parse = (s) => { const m = /rgba?\(([^)]+)\)/.exec(s || ""); if (!m) return null; const [r, g, b, a = 1] = m[1].split(/[,\s/]+/).filter(Boolean).map(Number); return { r, g, b, a }; };
  const judge = (c) => {
    if (!c || c.a < 0.35) return "";
    const mx = Math.max(c.r, c.g, c.b), mn = Math.min(c.r, c.g, c.b), l = (mx + mn) / 510, sat = mx === mn ? 0 : (mx - mn) / (l > 0.5 ? 510 - mx - mn : mx + mn);
    if (mx < 56) return "đen";
    let h = 0; if (mx !== mn) { h = mx === c.r ? ((c.g - c.b) / (mx - mn)) % 6 : mx === c.g ? (c.b - c.r) / (mx - mn) + 2 : (c.r - c.g) / (mx - mn) + 4; h = (h * 60 + 360) % 360; }
    return sat > 0.25 && l < 0.82 && h >= 170 && h <= 262 ? "xanh biển" : "";
  };
  for (const el of document.querySelectorAll("body, body *")) {
    if (["SCRIPT", "STYLE", "LINK", "META", "TITLE", "TEMPLATE"].includes(el.tagName) || el.closest("symbol, defs, [hidden], mjx-container")) continue;
    if (!el.getClientRects().length) continue;
    const cs = getComputedStyle(el); if (cs.visibility === "hidden" || +cs.opacity === 0) continue;
    const props = [];
    const hasText = [...el.childNodes].some((x) => x.nodeType === 3 && x.textContent.trim());
    if (hasText || el.tagName === "svg" || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) props.push(["color", cs.color]);
    props.push(["background-color", cs.backgroundColor]);
    for (const side of ["Top", "Right", "Bottom", "Left"]) if (parseFloat(cs[`border${side}Width`]) > 0 && cs[`border${side}Style`] !== "none") props.push([`border-${side.toLowerCase()}-color`, cs[`border${side}Color`]]);
    if (el instanceof SVGGeometryElement || el.tagName === "text") {
      if (cs.fill !== "none" && +cs.fillOpacity > 0 && !(el instanceof SVGLineElement)) props.push(["fill", cs.fill]);
      if (cs.stroke !== "none" && +cs.strokeOpacity > 0 && parseFloat(cs.strokeWidth) > 0) props.push(["stroke", cs.stroke]);
    }
    for (const mm of (cs.backgroundImage || "").matchAll(/rgba?\([^)]+\)/g)) props.push(["background-image", mm[0]]);
    for (const [prop, val] of props) { const why = judge(parse(val)); if (why) { const k = `${why} ${val} (${prop})`; if (!bad.has(k)) bad.set(k, name(el)); } }
  }
  return [...bad].map(([k, v]) => `${k} @ ${v}`).slice(0, 12);
});

// Soát một màn / một bảng đang mở: lỗi truy cập (axe), chữ tràn khung, bảng màu.
// chờ các hiệu ứng mở bảng / chuyển màn chạy xong (bỏ qua hoạt hình lặp vô hạn như đuôi mèo), để không đo màu lúc đang mờ dần
const settle = (p) => p.evaluate(() => Promise.race([
  Promise.all(document.getAnimations().filter((a) => a.effect?.getComputedTiming().iterations !== Infinity).map((a) => a.finished.catch(() => {}))),
  new Promise((r) => setTimeout(r, 1500)),
]));
const lookAt = async (p, label) => {
  await settle(p);
  await axe(p, label);
  const sp = await spill(p); check(`Chữ ${label}: không tràn khỏi khung, không bị cắt`, !sp.length, sp.join(" ; "));
  const pl = await palette(p); check(`Màu ${label}: không đen, không xanh nước biển`, !pl.length, pl.join(" ; "));
};

(async () => {
  browser = await chromium.launch({ args: (process.env.LARGS || "").split(" ").filter(Boolean) }); // vd LARGS="--force-device-scale-factor=3" DSF=3: viền lẻ px làm tròn theo điểm ảnh thiết bị như máy thật

  // ---------- 1. Người dùng mới (chưa có dữ liệu) ----------
  {
    const p = await open();
    check("Mới: lời chào hiển thị", /Chào buổi|Khuya rồi/.test(await txt(p, "#hHello")), await txt(p, "#hHello"));
    check("Mới: ô campus ở trạng thái chưa rõ", (await p.getAttribute("#hStatus", "class")).includes("v-unknown"));
    check("Mới: việc nên làm bây giờ là một phiên tập trung", /Tập trung 25 phút/.test(await txt(p, "#hNow")) && (await vis(p, '#hNow [data-act="focus-open"]')), await txt(p, "#hNow"));
    check("Mới: mèo Tám + hàng ĐIỂM / TẬP TRUNG / MỤC TIÊU, điểm 0", (await vis(p, "#hCat svg.scene")) && /Điểm0/.test(await txt(p, "#hStats")) && /Mục tiêu0\/3/.test(await txt(p, "#hStats")), await txt(p, "#hStats"));
    check("Mới: không còn trò chơi (phiêu lưu, ví ✦, căn phòng)", !(await p.$("#v-adv")) && !(await p.$("#hGems")) && !(await p.$("#hRoom")) && !/✦/.test(await p.innerText("#main")));
    await p.click("#hStreak");
    check("Mới: 3 nhiệm vụ hôm nay", (await p.$$("#sheetRoot .quests li")).length === 3);
    check("Mới: chuỗi ngày = 0", /0 ngày liên tiếp/.test(await txt(p, "#sheetRoot .flame")));
    await p.keyboard.press("Escape");
    check("Mới: mail 'Chưa đọc lần nào'", /Chưa đọc lần nào/.test(await txt(p, "#hMail")));
    for (const v of ["study", "review", "agenda", "inbox"]) { await tab(p, v); check(`Mới: tab ${v} có màn trống thân thiện (hình minh hoạ + lời hướng dẫn)`, (await vis(p, `#v-${v} .empty .empty-ic, #v-${v} .empty svg.cat`)) && (await txt(p, `#v-${v} .empty`)).trim().length > 20); }
    await tab(p, "home");
    await p.click('[data-act="add-event"]').catch(() => {});
    await tab(p, "agenda"); await p.click('#v-agenda [data-act="add-event"]');
    await p.click("#aeGo"); check("Lịch: thiếu tiêu đề thì nhắc", /Nhập tiêu đề/.test(await txt(p, "#toast")));
    await p.fill("#aeTitle", "TP noté"); await p.fill("#aeDate", new Date(NOW() + 2 * 864e5).toISOString().slice(0, 10)); await p.click("#aeGo");
    check("Lịch: thêm thủ công xuất hiện", /TP noté/.test(await txt(p, "#aList")));
    await p.close();
  }

  // ---------- 2. Có dữ liệu: Hôm nay, lịch, tải lại ----------
  {
    const p = await open({ seed: true });
    const dates = await p.$$eval("#hUpcoming .ev", (els) => els.map((e) => e.dataset.date));
    check("Hôm nay: 'Sắp tới' xếp đúng thứ tự ngày", dates.length === 2 && dates[0] < dates[1], dates.join(","));
    check("Hôm nay: không hiện mốc đã qua", !(await txt(p, "#hUpcoming")).includes("Toussaint"));
    await p.click("#hCat"); await p.waitForTimeout(250);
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
    await lookAt(p, "kế hoạch ôn thi");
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
    await lookAt(p, "bảng tạo flashcards");
    await p.click("#fcGo");
    check("Flashcards: 'Ôn ngay' mở phiên ôn", await vis(p, "#v-session"));
    check("Phiên ôn: đếm 1/2", (await txt(p, "#sCount")).trim() === "1/2");
    check("Phiên ôn: nút chấm ẩn trước khi lật", !(await vis(p, "#sGrades")));
    await p.click("#flash"); await p.waitForTimeout(150);
    const labels = await p.$$eval("#sGrades .grade span", (e) => e.map((x) => x.textContent));
    check("Phiên ôn: mỗi nút ghi khoảng ôn lại", labels.join("|") === "ngay|1 ngày|1 ngày|2 ngày", labels.join("|"));
    await lookAt(p, "thẻ ôn đã lật");
    await p.click(".grade.g0"); check("Phiên ôn: 'Quên' đưa thẻ về cuối phiên", (await txt(p, "#sCount")).trim() === "1/2");
    await p.keyboard.press("Space"); await p.keyboard.press("3");
    await p.keyboard.press("Space"); await p.keyboard.press("3");
    await p.waitForTimeout(200);
    check("Phiên ôn: hoàn thành → màn chúc mừng", await vis(p, "#sDone"));
    await lookAt(p, "màn ôn xong");
    const st = await store(p);
    const deck = st["data/users/u1/deck-c1"].cards;
    check("Phiên ôn: thẻ được hẹn ngày ôn tiếp", deck.every((k) => k.reps >= 1 && k.due > new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(NOWD())), JSON.stringify(deck.map((k) => [k.reps, k.due])));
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
    await lookAt(p, "bảng chọn mốc từ mail");
    await p.click("#evAdd"); await p.waitForTimeout(100);
    check("Mail: thêm vào lịch", /Đã thêm 3 mốc/.test(await txt(p, "#toast")));
    check("Mail: ô Hôm nay hiện mail quan trọng", /Manifestation/.test(await txt(p, "#hMail")));
    await lookAt(p, "Hôm nay sau khi đọc mail");
    await tab(p, "inbox");
    const mails = await p.$$eval("#mList .mail", (e) => e.map((x) => ({ t: x.querySelector("strong").innerHTML, link: !!x.querySelector("a") })));
    check("Mail: tiêu đề có thẻ HTML được hiển thị an toàn", mails[0] && mails[0].t.includes("&lt;b&gt;"), JSON.stringify(mails));
    check("Mail: link lạ (javascript:) không được hiện", mails.length === 2 && mails[0].link && !mails[1].link, JSON.stringify(mails));
    await lookAt(p, "hộp thư sau khi đọc mail");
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
    await lookAt(p, "Hôm nay khi nên ở nhà, bảng mốc từ bản tin");
    await p.click("#evAdd");
    await tab(p, "inbox"); await p.click('#iSeg button[data-seg="check"]');
    const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
    await p.setInputFiles("#ckFiles", [{ name: "story.png", mimeType: "image/png", buffer: png }]);
    check("Kiểm tra: xem trước ảnh", (await p.$$("#ckThumbs img")).length === 1);
    await p.click("#ckGo"); await p.waitForSelector("#ckOut .card .tag", { timeout: 5000 });
    const j = (await calls(p)).filter((x) => x.kind === "json").pop();
    check("Kiểm tra: ảnh được gửi cho Claude", j.images === 1);
    check("Kiểm tra: hiện mức tin cậy 'Tin đồn'", /Tin đồn/.test(await txt(p, "#ckOut")));
    await lookAt(p, "kết quả kiểm tra tin");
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
    await lookAt(p, "bảng thêm tài liệu");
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
    const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(NOWD());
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
    await lookAt(p, "phiên tập trung đang chạy");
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
    const now = NOW();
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
    await q.click("#hCat"); await q.click('#sheetRoot [data-act="review-all"]');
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
    // từ 23h đến 5h (giờ Paris) mèo ngủ dù đủ điểm, nên nét mặt mong đợi phụ thuộc giờ của trang
    const late = await q.evaluate(() => { const h = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone: "Europe/Paris" }).format(new Date())); return h >= 23 || h < 5; });
    check(`Mục tiêu: 3/3, điểm 100, đủ 5 trái tim, mèo ${late ? "ngủ vì đã khuya" : "vui"}`, /Mục tiêu3\/3/.test(await txt(q, "#hStats")) && /Điểm100/.test(await txt(q, "#hStats")) && (await q.getAttribute("#hCat", "data-lvl")) === "100" && (await q.$$eval("#hCat .heart-on", (l) => l.length === 5 && l.every((x) => x.style.width === "100%"))) && (await vis(q, late ? "#hCat svg.cat-sleep" : "#hCat svg.cat-happy")), await txt(q, "#hStats"));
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
    const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(NOWD());
    const setStore = (p, kv) => p.evaluate((kv) => { for (const [k, v] of Object.entries(kv)) window.__store.set(k, v); sessionStorage.setItem("__store", JSON.stringify([...window.__store])); }, kv);
    const p = await open({ seed: true });
    check("Hôm nay: có mèo Tám và nút Tập trung nghiêm", (await vis(p, "#hCat svg.scene")) && (await vis(p, "#hStrict")));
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
    const now = NOW();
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
    const now = NOW();
    await setStore(p, { "data/users/u1/focus": { subject: "free", start: now - 10 * 60000, endAt: now + 15 * 60000, dur: 25 } });
    await reopen(p, "#focus"); await p.waitForTimeout(1200);
    check("Tập trung: đồng hồ LCD lớn và lời nhắc ghi việc chợt nhớ", (await vis(p, "#fTime svg.lcd-svg")) && /ghi vào sổ/.test(await txt(p, "#fElem")));
    check("Tập trung: mèo đeo kính nằm đọc vở học cùng khi phiên đang chạy", await vis(p, "#fCat svg.cat-study"));
    { const g = await catGeom(p, "#fCat svg.cat-study"); check("Mèo (dáng nằm đọc vở): hình vẽ trọn trong khung, không có nét hỏng, đeo kính có 2 mắt", drawn(g) && g.eyes === 2, JSON.stringify(g)); }
    check("Tập trung: vòng thời gian đã chạy khoảng 40%", await p.$eval("#fRing .fr-on", (c) => { const [on, all] = c.getAttribute("stroke-dasharray").split(" ").map(Number); return on / all > 0.35 && on / all < 0.45; }));
    await p.click('#v-focus [data-go="home"]'); await p.waitForTimeout(300);
    check("Hôm nay khi đang tập trung: ẩn thẻ việc nên làm, nút lớn hiện giờ còn lại", !(await vis(p, "#hNow")) && /Đang tập trung/.test(await txt(p, "#wFocus")));
    check("Hôm nay khi đang tập trung: nhãn đồng hồ báo đang chạy, ẩn nút nghiêm", /Đang tập trung/.test(await txt(p, "#wFocusLabel")) && !(await vis(p, "#hStrict")));
    await p.close();
  }

  // ---------- 16. Hướng Opal: điểm, phiên nghiêm, khung giờ, giờ ngủ, phân tích tuần ----------
  {
    const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(NOWD());
    const hm = (off) => new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(NOW() + off * 60000));
    const setStore = (p, kv) => p.evaluate((kv) => { for (const [k, v] of Object.entries(kv)) window.__store.set(k, v); sessionStorage.setItem("__store", JSON.stringify([...window.__store])); }, kv);
    const reopen = async (p, hash = "#home") => { await p.goto("https://app.test/" + hash, { waitUntil: "load" }); await p.reload({ waitUntil: "load" }); await p.waitForTimeout(900); };
    const ALL = [0, 1, 2, 3, 4, 5, 6];
    // phiên nghiêm: không có nút dừng sớm; thoát khẩn cấp vẫn ghi phút đã học nhưng trừ 10 điểm
    const p = await open({ seed: true });
    check("Điểm: mèo Tám ở Hôm nay, 0 điểm và 5 tim rỗng khi chưa học", (await vis(p, "#hCat svg.scene")) && (await p.getAttribute("#hCat", "data-lvl")) === "0" && (await p.$$("#hCat .heart")).length === 5 && (await p.$$("#hCat .heart-on")).length === 0);
    await p.click("#hStrict"); await p.waitForTimeout(300);
    let st = await store(p);
    check("Phiên nghiêm: chạm Tập trung nghiêm là chạy ngay, lưu strict", (await vis(p, "#v-focus")) && st["data/users/u1/focus"]?.strict === true, JSON.stringify(st["data/users/u1/focus"]));
    check("Phiên nghiêm: có nhãn NGHIÊM, không có nút Dừng sớm, chỉ có Thoát khẩn cấp", (await vis(p, "#fBadge")) && !(await vis(p, "#fStop")) && (await vis(p, "#fExit")));
    const now = NOW();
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
    await p.click("#hCat"); await p.waitForTimeout(250);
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
    const n2 = NOW();
    await setStore(w, { "data/users/u1/stats": { days: { [t0]: { f: 50, r: 10, m: 0 }, [add(-7)]: { f: 25, r: 0, m: 0 } } },
      "data/users/u1/sessions": { list: [{ s: n2 - 7 * 864e5, m: 25, subj: "free" }, { s: n2 - 5 * 60000, m: 25, subj: "francais", goal: "x", done: true }, { s: n2 - 4 * 60000, m: 25, subj: "francais" }] } });
    await reopen(w);
    check("Hôm nay: thẻ Tuần này báo tăng so với tuần trước", /50 phút · ↑ 100% so với tuần trước/.test(await txt(w, "#hInsight")), await txt(w, "#hInsight"));
    check("Hôm nay: cuộn phim tuần có 7 khung, tim hôm nay tô theo điểm (85%)", (await w.$$("#hInsight .film .wk")).length === 7 && (await w.$eval("#hInsight .wk.today .heart-on", (i) => i.style.width === "85%")));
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
    const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(NOWD());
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
    await lookAt(p, "danh sách đề thi");
    await p.click('#sList [data-act="ex-pick"]');
    check("Luyện đề: chọn bài hoặc ngẫu nhiên", (await p.$$('#sheetRoot [data-act="ex-go"]')).length === 3);
    await p.click('#sheetRoot [data-act="ex-go"][data-n="0"]'); await p.waitForTimeout(500);
    check("Luyện đề: Claude soạn bài tương tự kèm barème", (await vis(p, "#v-drill")) && /Exprimer puis calculer/.test(await txt(p, "#drStatement")) && (await p.$$("#drBody .dr-list li")).length === 4);
    await lookAt(p, "bài luyện đề");
    check("Luyện đề: gửi bài gốc cho Claude", (await calls(p)).some((c) => c.kind === "json" && /Voici un exercice/.test(c.head)));
    await p.click("#drSubmit");
    check("Luyện đề: bài trống thì nhắc viết hoặc chụp ảnh", /Viết bài làm hoặc chụp ảnh/.test(await txt(p, "#toast")));
    await p.fill("#drAns", "U2 = E R2/(R1+R2) = 6"); await p.click("#drSubmit"); await p.waitForTimeout(600);
    check("Luyện đề: chấm 13.5/20 theo từng tiêu chí", /13\.5\/20/.test(await txt(p, ".dr-score")) && (await p.$$(".dr-score tr")).length === 2);
    check("Luyện đề: chỉ ra lỗi trình bày và corrigé type", (await p.$$(".dr-errs li")).length === 2 && /diviseur de tension/.test(await txt(p, "#drModel")));
    await lookAt(p, "kết quả chấm bài luyện");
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
    // 22:59 UTC là 23:59 giờ Paris vào mùa đông, nhưng là 00:59 hôm sau vào mùa hè: tính giờ mong đợi theo đúng mùa của ngày đó
    const due = new Date(`${plus(4)}T22:59:00Z`), pf = (o) => new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Paris", hourCycle: "h23", ...o }).format(due);
    const dueHm = pf({ hour: "2-digit", minute: "2-digit" }), dueDay = `${+pf({ day: "numeric" })} tháng ${+pf({ month: "numeric" })}`;
    check(`Moodle: nhận ra hạn nộp và đổi giờ UTC sang giờ Paris (${dueDay} · ${dueHm})`, /^(23|00):59$/.test(dueHm) && rows.some((r) => /compte rendu/.test(r) && /Hạn nộp/.test(r) && r.includes(dueHm) && r.includes(dueDay)), rows.join(" | "));
    await lookAt(p, "bảng nhập lịch Moodle");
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

  // ---------- 17. Sổ tay mèo: phiên vắt qua nửa đêm, phiên nghiêm khi vắng mặt, Mèo Tám kể drama, nét vẽ ----------
  {
    const DAY = "2026-12-10T13:00:00Z", NIGHT = "2026-12-10T22:30:00Z"; // 14:00 và 23:30 thứ Năm (giờ Paris): các bài ở đây tự đặt giờ, không phụ thuộc giờ của cả bộ
    const ALL = [0, 1, 2, 3, 4, 5, 6];
    const setStore = (p, kv) => p.evaluate((kv) => { for (const [k, v] of Object.entries(kv)) window.__store.set(k, v); sessionStorage.setItem("__store", JSON.stringify([...window.__store])); }, kv);
    const reopen = async (p, hash = "#home") => { await p.goto("https://app.test/" + hash, { waitUntil: "load" }); await p.reload({ waitUntil: "load" }); await p.waitForTimeout(900); };
    // giả lập rời app / quay lại (trang web chỉ biết qua visibilitychange)
    const setVis = (p, v) => p.evaluate((v) => { Object.defineProperty(document, "visibilityState", { configurable: true, get: () => v }); document.dispatchEvent(new Event("visibilitychange")); }, v);
    const dayStats = async (p) => (await store(p))["data/users/u1/stats"]?.days || {};
    const home = async (p) => { await p.keyboard.press("Escape"); await p.waitForTimeout(250); if (await vis(p, "#v-focus")) await p.click('#v-focus [data-go="home"]'); await p.waitForTimeout(150); };
    const look = lookAt;

    // --- phiên 25 phút bắt đầu lúc 23:50: 10 phút thuộc hôm trước, 15 phút thuộc hôm sau; ngày, tuần và điểm phải khớp nhau ---
    const m = await open({ seed: true, clock: "2026-12-10T22:50:00Z" });
    await m.click("#hStart"); await m.waitForTimeout(300);
    await m.clock.fastForward("25:05"); await m.waitForTimeout(500);
    let dz = await dayStats(m), sh = await txt(m, "#sheetRoot");
    check("Qua nửa đêm: 25 phút chia đúng ngày (10 phút hôm trước, 15 phút hôm sau), không tính hai lần", dz["2026-12-10"]?.f === 10 && dz["2026-12-11"]?.f === 15, JSON.stringify(dz));
    check("Qua nửa đêm: bảng kết quả ghi 25 phút, nói rõ 10 phút thuộc ngày 10/12, điểm hôm nay 36", /25 phút/.test(sh) && /Phiên bắt đầu từ 10\/12: 10 phút được ghi vào ngày đó/.test(sh) && /\+36 điểm · điểm hôm nay 36\/100/.test(sh), sh);
    check("Bảng kết quả: mèo vui chúc mừng", await vis(m, "#sheetRoot .sc-cat svg.cat-happy"));
    { const g = await catGeom(m, "#sheetRoot .sc-cat svg.cat-happy"); check("Mèo (dáng vui giơ chân): hình vẽ trọn trong khung, không có nét hỏng, mắt cười cong (không còn mắt tròn)", drawn(g) && g.eyes === 0, JSON.stringify(g)); }
    await look(m, "bảng kết quả phiên");
    await home(m);
    check("Qua nửa đêm: Hôm nay (ngày mới) ghi 15 phút, 36 điểm", /Điểm36Tập trung15phút/.test(await txt(m, "#hStats")), await txt(m, "#hStats"));
    await m.click('.home [data-go="stats"]'); await m.click('#stTabs [data-st="day"]');
    const d1 = await txt(m, "#stMain .big-stat");
    await m.click('#stTabs [data-st="week"]'); const wk = await txt(m, "#stMain .big-stat");
    await m.click('#stTabs [data-st="day"]'); await m.click("#stPrev"); const d0 = await txt(m, "#stMain .big-stat");
    check("Qua nửa đêm: Thống kê hôm nay 15 phút, hôm qua 10 phút, cả tuần 25 phút", /15 phút/.test(d1) && /10 phút/.test(d0) && /25 phút/.test(wk), [d1, d0, wk].join(" | "));
    await m.close();

    // --- phiên đã hết giờ từ tối hôm qua, sáng nay mới mở lại app: phút ghi cho hôm qua, hôm nay vẫn 0 ---
    const y = await open({ seed: true, clock: "2026-12-11T07:00:00Z" });
    const s0 = Date.parse("2026-12-10T21:00:00Z"); // 22:00 thứ Năm
    await setStore(y, { "data/users/u1/focus": { subject: "c1", start: s0, endAt: s0 + 25 * 60000, dur: 25, notes: [] } });
    await reopen(y);
    dz = await dayStats(y); sh = await txt(y, "#sheetRoot");
    check("Mở lại hôm sau: 25 phút ghi cho hôm qua, hôm nay không bị cộng nhầm", dz["2026-12-10"]?.f === 25 && !dz["2026-12-11"]?.f, JSON.stringify(dz));
    check("Mở lại hôm sau: bảng kết quả nói rõ phút thuộc ngày 10/12, điểm hôm nay vẫn 0", /Phiên bắt đầu từ 10\/12: 25 phút được ghi vào ngày đó/.test(sh) && /điểm hôm nay 0\/100/.test(sh), sh);
    await home(y);
    await y.click('.home [data-go="stats"]'); await y.click('#stTabs [data-st="day"]'); await y.click("#stPrev"); await y.waitForTimeout(150);
    const cols = await y.$$eval("#stChart .bar", (bs) => bs.map((b, i) => (b.classList.contains("zero") ? "" : String(i))).filter(Boolean).join());
    check("Thống kê hôm qua: 25 phút nằm đúng cột 22 giờ", /25 phút/.test(await txt(y, "#stMain .big-stat")) && cols === "22", cols + " | " + (await txt(y, "#stMain .big-stat")));
    const bar = await y.$("#stChart .bar:not(.zero)"); await bar.scrollIntoViewIfNeeded();
    const bb = await bar.boundingBox();
    await y.touchscreen.tap(bb.x + bb.width / 2, bb.y + bb.height / 2); await y.waitForTimeout(200);
    check("Thống kê: chạm thẳng vào cột cao nhất vẫn hiện số phút", /25 phút/.test(await txt(y, "#stTip")), await txt(y, "#stTip"));
    await look(y, "thống kê ngày có chú thích cột");
    await y.close();

    // --- phiên nghiêm hết giờ trong lúc bạn không ở trong app: chưa tính vội, quay lại thì hỏi ---
    const s = await open({ seed: true, clock: DAY });
    await s.click("#hStrict"); await s.waitForTimeout(300);
    await setVis(s, "hidden");
    await s.clock.fastForward("26:00"); await s.waitForTimeout(400);
    let fo = (await store(s))["data/users/u1/focus"];
    check("Phiên nghiêm hết giờ khi vắng mặt: chưa tính xong, chưa ghi phút nào", !!fo?.endAt && !Object.values(await dayStats(s)).some((x) => x.f), JSON.stringify(fo));
    await setVis(s, "visible"); await s.waitForTimeout(300);
    sh = await txt(s, "#sheetRoot");
    check("Phiên nghiêm hết giờ khi vắng mặt: quay lại thì hỏi bạn vừa đi đâu, có nói phiên đã hết giờ", /Bạn vừa đi đâu thế/.test(sh) && /Bạn rời app 26 phút, phiên đã hết giờ trong lúc đó/.test(sh), sh);
    check("Bảng hỏi 'đi đâu thế': mèo liếc mắt hóng chuyện bên tách trà", await vis(s, "#sheetRoot .sc-cat svg.cat-gossip"));
    { const g = await catGeom(s, "#sheetRoot .sc-cat svg.cat-gossip"); check("Mèo (dáng hóng chuyện): hình vẽ trọn trong khung, không có nét hỏng, có tách trà bốc khói", drawn(g) && (await s.$("#sheetRoot .sc-cat svg.cat-gossip .cat-steam")) !== null, JSON.stringify(g)); }
    await look(s, "bảng hỏi vừa đi đâu");
    await s.click("#awLock"); await s.waitForTimeout(400);
    dz = await dayStats(s);
    check("Trả lời 'chỉ khoá màn hình': phiên được tính trọn 25 phút, không bị trừ điểm", dz["2026-12-10"]?.f === 25 && !dz["2026-12-10"]?.x && /Hoàn thành phiên tập trung/.test(await txt(s, "#sheetRoot")), JSON.stringify(dz));
    await s.close();

    // --- hết giờ khi vắng mặt rồi nhận là đã mở app khác: chỉ ghi phần trước lúc rời app ---
    const o2 = await open({ seed: true, clock: DAY });
    await o2.click("#hStrict"); await o2.waitForTimeout(300);
    await o2.clock.fastForward("10:00"); await o2.waitForTimeout(200);
    await setVis(o2, "hidden");
    await o2.clock.fastForward("20:00"); await o2.waitForTimeout(300);
    await setVis(o2, "visible"); await o2.waitForTimeout(300);
    await o2.click("#awOther"); await o2.waitForTimeout(400);
    dz = await dayStats(o2); sh = await txt(o2, "#sheetRoot");
    check("Trả lời 'mở app khác' sau khi hết giờ: chỉ ghi 10 phút trước lúc rời app, 1 phiên bỏ dở", dz["2026-12-10"]?.f === 10 && dz["2026-12-10"]?.x === 1 && /Phiên tập trung đã dừng/.test(sh) && /10 phút trước lúc rời app vẫn được ghi lại/.test(sh), JSON.stringify(dz) + " | " + sh);
    check("Bảng phiên đã dừng: mèo buồn", await vis(o2, "#sheetRoot .sc-cat svg.cat-sad"));
    { const g = await catGeom(o2, "#sheetRoot .sc-cat svg.cat-sad"); check("Mèo (dáng buồn): hình vẽ trọn trong khung, không có nét hỏng, đuôi rũ không ve vẩy", drawn(g) && (await o2.$("#sheetRoot .sc-cat svg.cat-sad .cat-tail.wag")) === null, JSON.stringify(g)); }
    await look(o2, "bảng phiên đã dừng");
    await home(o2);
    check("Mở app khác: điểm hôm nay 24 − 10 = 14", /Điểm14/.test(await txt(o2, "#hStats")), await txt(o2, "#hStats"));
    await o2.close();

    // --- tải lại trang trong lúc vắng mặt cũng không lách được câu hỏi ---
    const r2 = await open({ seed: true, clock: DAY });
    await r2.click("#hStrict"); await r2.waitForTimeout(300);
    await r2.clock.fastForward("05:00"); await r2.waitForTimeout(200);
    await setVis(r2, "hidden");
    await r2.clock.fastForward("30:00");
    await r2.reload({ waitUntil: "load" }); await r2.waitForTimeout(900);
    fo = (await store(r2))["data/users/u1/focus"]; sh = await txt(r2, "#sheetRoot");
    check("Tải lại trang khi đang vắng mặt: phiên nghiêm đã hết giờ vẫn hỏi, chưa tự tính xong", !!fo?.endAt && /Bạn vừa đi đâu thế/.test(sh) && !Object.values(await dayStats(r2)).some((x) => x.f), JSON.stringify(fo) + " | " + sh.slice(0, 160));
    await r2.click("#awOther"); await r2.waitForTimeout(400);
    dz = await dayStats(r2);
    check("Tải lại rồi nhận 'mở app khác': chỉ ghi 5 phút, 1 phiên bỏ dở", dz["2026-12-10"]?.f === 5 && dz["2026-12-10"]?.x === 1, JSON.stringify(dz));
    await r2.close();

    // --- giờ ngủ: khoá mọi phần khác của trang ---
    const z = await open({ seed: true, clock: DAY });
    await setStore(z, { "data/users/u1/prefs": { rules: [{ id: "ngu", name: "Giờ ngủ", kind: "sleep", from: "13:00", to: "15:00", days: ALL, on: true }] } });
    await reopen(z);
    const sib = await z.evaluate(() => [...document.querySelector("#sleepGate").parentElement.children].filter((x) => x instanceof HTMLElement && !["SCRIPT", "STYLE", "LINK", "TEMPLATE", "TITLE", "META"].includes(x.tagName)).map((x) => [x.id || x.className || x.tagName, !!x.inert]));
    check("Giờ ngủ: mọi phần khác của trang đều bị khoá, trừ màn giờ ngủ, bảng hỏi lại và thông báo", (await vis(z, "#sleepGate")) && sib.length >= 4 && sib.every(([id, on]) => (["sleepGate", "sheetRoot", "toast"].includes(id) ? !on : on)), JSON.stringify(sib));
    check("Giờ ngủ: mèo ngủ trên màn che", await vis(z, "#sgCat svg.cat-sleep"));
    { const g = await catGeom(z, "#sgCat svg.cat-sleep"); check("Mèo (dáng nằm ngủ): hình vẽ trọn trong khung, không có nét hỏng, mắt nhắm, có chữ z", drawn(g) && g.eyes === 0 && (await z.$$("#sgCat svg.cat-sleep .cat-zz text")).length === 3, JSON.stringify(g)); }
    const sz = await spill(z); check("Chữ màn giờ ngủ: không tràn khỏi khung", !sz.length, sz.join(" ; "));
    const pz = await palette(z); check("Màu màn giờ ngủ: không đen, không xanh nước biển", !pz.length, pz.join(" ; "));
    await z.close();

    // --- hai đêm đổi giờ mỗi năm: khung giờ phải kết thúc đúng giờ ghi trên đồng hồ, không lệch một tiếng ---
    // 29/3/2026 lúc 2h giờ Paris nhảy thành 3h; 25/10/2026 lúc 3h lùi về 2h
    const SLEEP = { "data/users/u1/prefs": { rules: [{ id: "ngu", name: "Giờ ngủ", kind: "sleep", from: "23:00", to: "06:30", days: ALL, on: true }] } };
    const ds = await open({ seed: true, clock: "2026-03-29T00:45:00Z" }); // 01:45 giờ Paris, 15 phút trước lúc nhảy giờ
    await setStore(ds, { "data/users/u1/prefs": { rules: [{ id: "dst1", name: "Học khuya", kind: "study", from: "01:15", to: "03:45", days: ALL, on: true, auto: true, strict: false, subj: "francais" }] } });
    await reopen(ds);
    const fds = (await store(ds))["data/users/u1/focus"];
    check("Đêm đổi giờ mùa hè: khung 01:15 – 03:45 mở lúc 01:45 thì phiên dài 60 phút, không phải 120", fds?.rule === "dst1" && fds.dur >= 58 && fds.dur <= 60, JSON.stringify(fds));
    await ds.close();
    const dz2 = await open({ seed: true, clock: "2026-03-28T22:30:00Z" }); // 23:30 tối trước khi đổi sang giờ mùa hè
    await setStore(dz2, SLEEP); await reopen(dz2);
    check("Đêm đổi giờ mùa hè: giờ ngủ 23:00 – 6:30 mở lúc 23:30 còn 6 giờ (đêm ngắn đi một tiếng)", (await vis(dz2, "#sleepGate")) && /còn (6 giờ|5 giờ 59 phút)$/.test((await txt(dz2, "#sgTime")).trim()), await txt(dz2, "#sgTime"));
    await dz2.close();
    const dw = await open({ seed: true, clock: "2026-10-24T21:30:00Z" }); // 23:30 tối trước khi lùi về giờ mùa đông
    await setStore(dw, SLEEP); await reopen(dw);
    check("Đêm đổi giờ mùa đông: giờ ngủ 23:00 – 6:30 mở lúc 23:30 còn 8 giờ (đêm dài thêm một tiếng)", (await vis(dw, "#sleepGate")) && /còn (8 giờ|7 giờ 59 phút)$/.test((await txt(dw, "#sgTime")).trim()), await txt(dw, "#sgTime"));
    await dw.close();
    const dn = await open({ seed: true, clock: "2026-12-10T22:30:00Z" }); // đêm thường để đối chiếu
    await setStore(dn, SLEEP); await reopen(dn);
    check("Đêm thường: giờ ngủ 23:00 – 6:30 mở lúc 23:30 còn 7 giờ", (await vis(dn, "#sleepGate")) && /còn (7 giờ|6 giờ 59 phút)$/.test((await txt(dn, "#sgTime")).trim()), await txt(dn, "#sgTime"));
    await dn.close();

    // --- phân tích tuần: giờ học tốt nhất nằm cuối ngày thì gợi ý 22:00 → 00:00 (trước đây ra "23–25h") ---
    const w2 = await open({ seed: true, clock: DAY });
    await setStore(w2, { "data/users/u1/sessions": { list: [{ s: Date.parse("2026-12-08T21:10:00Z"), m: 45, subj: "free" }, { s: Date.parse("2026-12-09T21:30:00Z"), m: 50, subj: "free" }] },
      "data/users/u1/stats": { days: { "2026-12-08": { f: 45 }, "2026-12-09": { f: 50 } } } });
    await reopen(w2); await w2.click("#hInsight"); await w2.waitForTimeout(300);
    const tipSel = '#stInsight .ins-tip [data-act="rule-new"]';
    check("Phân tích tuần: giờ học tốt 22–24h tối, gợi ý khung giờ 22:00 → 00:00", /22–24h tối/.test(await txt(w2, "#stInsight .ins-grid")) && (await w2.getAttribute(tipSel, "data-from").catch(() => "")) === "22:00" && (await w2.getAttribute(tipSel, "data-to").catch(() => "")) === "00:00", await txt(w2, "#stInsight"));
    await look(w2, "thống kê tổng có phân tích tuần");
    await w2.click(tipSel); await w2.waitForTimeout(250);
    check("Gợi ý khung giờ: biểu mẫu điền sẵn 22:00 – 00:00", (await w2.inputValue("#rkFrom")) === "22:00" && (await w2.inputValue("#rkTo")) === "00:00");
    await look(w2, "biểu mẫu khung giờ");
    await w2.fill("#rkName", "Học đêm"); await w2.click("#rkSave"); await w2.waitForTimeout(300);
    const nr2 = (await store(w2))["data/users/u1/prefs"]?.rules?.find((r) => r.name === "Học đêm");
    check("Gợi ý khung giờ: lưu khung 22:00 – 00:00 (qua nửa đêm), sau đó không gợi ý lại nữa", !!nr2 && nr2.from === "22:00" && nr2.to === "00:00" && nr2.on === true && !(await w2.$(tipSel)), JSON.stringify(nr2) + " | " + (await txt(w2, "#stInsight .ins-tip")));
    await w2.close();

    // --- hướng dẫn từng việc: nhãn nút theo đúng trạng thái đã xong / chưa xong ---
    const g = await open({ seed: true, clock: DAY });
    await tab(g, "agenda");
    const openGuide = async () => { await g.evaluate(() => document.querySelector('[data-act="ev-menu"][data-id="e2"]')?.click()); await g.waitForTimeout(150); await g.click('#sheetRoot [data-act="ev-guide"]'); };
    await g.evaluate(() => document.querySelector('[data-act="ev-menu"][data-id="e2"]')?.click()); await g.waitForTimeout(250);
    await look(g, "bảng tuỳ chọn của một mốc lịch");
    await g.keyboard.press("Escape"); await g.waitForTimeout(250);
    await g.click('#v-agenda [data-act="add-event"]'); await g.waitForTimeout(250);
    await look(g, "bảng thêm mốc lịch");
    await g.keyboard.press("Escape"); await g.waitForTimeout(250);
    await openGuide(); await g.waitForTimeout(900);
    const lb1 = (await txt(g, '#sheetRoot [data-act="ev-done"]')).trim();
    check("Hướng dẫn: việc chưa xong thì nút ghi 'Đã xong'", lb1 === "Đã xong", lb1);
    await look(g, "bảng hướng dẫn làm việc");
    await g.click('#sheetRoot [data-act="ev-done"]'); await g.waitForTimeout(250);
    check("Hướng dẫn: bấm 'Đã xong' thì việc được đánh dấu xong", (await store(g))["data/users/u1/agenda"].items.find((x) => x.id === "e2")?.done === true);
    await openGuide(); await g.waitForTimeout(300);
    const lb2 = (await txt(g, '#sheetRoot [data-act="ev-done"]')).trim();
    check("Hướng dẫn: việc đã xong thì nút đổi thành 'Đánh dấu chưa xong'", lb2 === "Đánh dấu chưa xong", lb2);
    await g.close();

    // --- Mèo Tám kể bài học như drama hóng hớt (trước đây là gia sư) ---
    const c = await open({ seed: true, clock: DAY });
    await tab(c, "study"); await c.click(".course-card");
    await c.click('[data-act="c-menu"]'); await c.click('[data-act="c-reset"]'); await c.click("#cfYes"); await c.waitForTimeout(150);
    check("Mèo Tám: màn bắt đầu có mèo hóng chuyện bên tách trà và lời mời hóng drama", (await vis(c, "#thread .starter svg.cat-gossip")) && /Hóng drama “Électronique/.test(await txt(c, "#thread .starter h2")), await txt(c, "#thread .starter h2"));
    const st4 = await c.$$eval("#thread .starter-grid button strong", (b) => b.map((x) => x.textContent).join("|"));
    check("Mèo Tám: 4 gợi ý mở đầu kiểu hóng hớt", st4 === "Có biến gì?|Kể tập 1|Dàn nhân vật|Quiz hóng hớt", st4);
    check("Mèo Tám: ô nhập ghi 'Hỏi Mèo Tám…'", (await c.getAttribute("#chatIn", "placeholder")) === "Hỏi Mèo Tám…");
    await look(c, "màn bắt đầu hóng drama");
    await c.click('#thread [data-act="starter"][data-i="1"]');
    await c.waitForSelector("#sendBtn:not([hidden])", { timeout: 6000 }); await c.waitForTimeout(500);
    const g1 = (await calls(c)).filter((x) => x.kind === "sample").pop().input[0].content;
    check("Mèo Tám: chỉ dẫn gửi Claude là kể bài học như chuyện hóng hớt, nhân vật là các khái niệm", /Tu es « Mèo Tám »/.test(g1) && /potins ultra croustillants/.test(g1) && /Les personnages du drama sont les NOTIONS du cours/.test(g1));
    check("Mèo Tám: mỗi tập có 3 phần (Le thé, Les preuves, À retenir) kèm công thức và số trang", /« Le thé »/.test(g1) && /« Les preuves »/.test(g1) && /« À retenir »/.test(g1) && /\(\[p\. N\]\)/.test(g1) && /formules en LaTeX/.test(g1));
    check("Mèo Tám: kiến thức phải đúng theo tài liệu, không bịa, không buôn chuyện về người thật", /Exactitude absolue/.test(g1) && /N'invente ni chiffres, ni formules/.test(g1) && /Aucun ragot sur des personnes réelles/.test(g1));
    check("Mèo Tám: 'Kể tập 1' gửi yêu cầu kể khái niệm đầu tiên kèm bằng chứng, có tài liệu và số trang", /Mon message : Épisode 1 : raconte-moi la première notion/.test(g1) && /=== DOCUMENT DE COURS ===/.test(g1) && /\[p\. 1\]/.test(g1));
    check("Mèo Tám: câu trả lời hiện tên và mặt mèo, không còn chữ 'gia sư'", (await vis(c, ".msg.a .who svg.cat-face")) && /Mèo Tám/.test(await txt(c, ".msg.a .who")) && !/gia sư/i.test(await c.innerText("#v-course")));
    check("Mèo Tám: tập drama dựng đủ tiêu đề giật gân, phần in đậm, công thức, khung 'À retenir'", (await vis(c, ".msg.a .md h2")) && /SCANDALE/.test(await txt(c, ".msg.a .md h2")) && (await c.$$(".msg.a .md strong")).length >= 2 && (await c.$$(".msg.a .md mjx-container")).length > 0 && /À retenir/.test(await txt(c, ".msg.a .md blockquote")));
    const chips = await c.$$eval('#suggest [data-act="suggest"]', (b) => b.map((x) => x.textContent.trim()).join("|"));
    check("Mèo Tám: 6 gợi ý nhanh kiểu hóng hớt", chips === "Tập tiếp|Chưa hiểu|Bằng chứng?|Bẫy đề thi|Bài tập|Chốt drama", chips);
    await look(c, "cuộc trò chuyện với Mèo Tám");
    // kể lại drama theo cách bạn hiểu (Mèo Tám chấm /10)
    await c.click("#feynBtn");
    check("Kể lại drama: dải báo và lời nhắc trong ô nhập", (await vis(c, "#feynBanner")) && /Kể lại drama theo cách bạn hiểu/.test(await txt(c, "#feynBanner")) && (await c.getAttribute("#chatIn", "placeholder")) === "Kể lại drama theo cách bạn hiểu…");
    await c.fill("#chatIn", "La diode est une videuse : le courant passe dans un seul sens.");
    await c.click("#sendBtn"); await c.waitForSelector("#sendBtn:not([hidden])", { timeout: 6000 }); await c.waitForTimeout(400);
    const g2 = (await calls(c)).filter((x) => x.kind === "sample").pop().input;
    check("Kể lại drama: tin gửi đi có nhãn để Mèo Tám chấm độ đúng /10", /^\[EXPLICATION FEYNMAN\] La diode est une videuse/.test(g2[g2.length - 1].content) && /note sa fidélité \/10/.test(g2[0].content));
    check("Kể lại drama: tin của bạn có nhãn 'Kể lại drama'", /Kể lại drama/.test(await c.$$eval(".msg.u .mode", (els) => els.map((e) => e.textContent).join("|"))));
    const ub = await c.$$eval(".msg.u .bubble", (els) => { const b = els[els.length - 1], r = b.getBoundingClientRect(), t = document.querySelector("#thread").getBoundingClientRect(); return { right: Math.round(t.right - r.right), left: Math.round(r.left - t.left), tail: getComputedStyle(b, "::after").content }; });
    check("Bong bóng của bạn: nằm sát lề phải, không còn mẩu đuôi thừa", ub.right <= 24 && ub.left >= 30 && (ub.tail === "none" || ub.tail === "normal"), JSON.stringify(ub));
    // tiếng Việt: giọng bà tám
    await c.click('#cLang button[data-lang="vi"]');
    await c.click('#suggest [data-act="suggest"][data-i="0"]'); await c.waitForSelector("#sendBtn:not([hidden])", { timeout: 6000 });
    const g3 = (await calls(c)).filter((x) => x.kind === "sample").pop().input;
    check("Mèo Tám tiếng Việt: giọng 'bà tám', ba phần Hóng nè / Bằng chứng / Chốt hạ", /« Hóng nè »/.test(g3[0].content) && /« Bằng chứng »/.test(g3[0].content) && /« Chốt hạ »/.test(g3[0].content) && /ton « bà tám »/.test(g3[0].content) && /Épisode suivant/.test(g3[g3.length - 1].content));
    await c.close();

    // --- nét vẽ hiên nhà mèo ---
    const d = await open({ seed: true, clock: DAY });
    if (fontCss()) {
      const loaded = await d.evaluate(async () => { await document.fonts.ready; return [...document.fonts].filter((f) => f.status === "loaded").map((f) => f.family.replace(/["']/g, "") + " " + f.weight + (f.style === "italic" ? "i" : "")); });
      check("Nét vẽ: phông Nunito nghiêng đậm (tiêu đề), Nunito (chữ thường) và Baloo 2 (con số) được tải", loaded.some((f) => /^Nunito 900i/.test(f)) && loaded.some((f) => /^Nunito (700|800)$/.test(f)) && loaded.some((f) => /^Baloo 2 800/.test(f)), [...new Set(loaded)].join(", "));
    }
    const lk = await d.evaluate(() => { const cs = (sel, ps) => getComputedStyle(document.querySelector(sel), ps), tb = document.querySelector(".tabbar .in").getBoundingClientRect();
      const sc = document.querySelector("#hCat svg.scene"), r = sc.getBoundingClientRect(), say = document.querySelector("#hCat .cat-say").getBoundingClientRect(), hero = document.querySelector(".cat-hero").getBoundingClientRect();
      return { bg: cs("body").backgroundColor, ink: cs("body").color, body: cs("body").fontFamily, hello: cs("#hHello").fontFamily, helloStyle: cs("#hHello").fontStyle, helloW: cs("#hHello").fontWeight, title: cs("#hHello").color, halo: cs("#hHello").textShadow, scheme: cs("html").colorScheme,
        day: sc.classList.contains("scene-day"), paths: sc.querySelectorAll("path").length, wob: [...sc.querySelectorAll("path")].filter((p) => /^M[-\d. ]+C[-\d. ]*\.\d/.test(p.getAttribute("d"))).length, ratio: +(r.width / r.height).toFixed(2), sceneW: Math.round(r.width), heroW: Math.round(hero.width),
        ribbon: cs("#hCat .cat-say", "::before").backgroundColor, tails: (cs("#hCat .cat-say", "::after").backgroundImage.match(/url\(/g) || []).length, sayIn: say.left - 15 >= hero.left + 2 && say.right + 15 <= hero.right - 2, sayOver: Math.round(r.bottom - say.top), sayStyle: cs("#hCat .cat-say").fontStyle,
        ears: document.querySelectorAll("#wFocus .lcd-ear").length, tabGap: Math.round(innerHeight - tb.bottom), lace: cs(".tabbar .in", "::before").backgroundImage, film: cs("#hInsight .film").backgroundColor, tail: cs("#hCat .cat-tail").animationName }; });
    check("Nét vẽ: nền kem, chữ nâu ấm (không đen), một giao diện sáng duy nhất", lk.bg === "rgb(255, 246, 222)" && lk.ink === "rgb(91, 59, 46)" && lk.scheme === "light", JSON.stringify(lk));
    check("Nét vẽ: tiêu đề chữ nghiêng đậm màu cam đất viền kem, chữ thường Nunito", /^"?Nunito/.test(lk.hello) && lk.helloStyle === "italic" && lk.helloW === "900" && /^"?Nunito/.test(lk.body) && lk.title === "rgb(196, 97, 28)" && /rgb\(255, 253, 246\)/.test(lk.halo), JSON.stringify(lk));
    check("Nét vẽ: Hôm nay mở đầu bằng bức tranh hiên gỗ ban ngày, phủ hết chiều ngang thẻ, tỉ lệ 9:5", lk.day && lk.paths > 80 && Math.abs(lk.ratio - 1.8) < .05 && lk.heroW - lk.sceneW <= 6, JSON.stringify({ day: lk.day, paths: lk.paths, ratio: lk.ratio, sceneW: lk.sceneW, heroW: lk.heroW }));
    check("Nét vẽ: nét trong tranh là nét run tay (đường thẳng đã được uốn thành đường cong nhỏ)", lk.wob > 60, `${lk.wob}/${lk.paths}`);
    check("Nét vẽ: lời mèo nằm trên dải ruy băng kem có hai đuôi, đè lên mép dưới bức tranh, không chạm viền thẻ", lk.ribbon === "rgb(255, 248, 227)" && lk.tails === 2 && lk.sayIn && lk.sayOver >= 10 && lk.sayOver <= 34 && lk.sayStyle === "italic", JSON.stringify({ ribbon: lk.ribbon, tails: lk.tails, sayIn: lk.sayIn, sayOver: lk.sayOver }));
    check("Nét vẽ: đồng hồ có 2 tai mèo; cuộn phim tuần màu vàng bơ", lk.ears === 2 && lk.film === "rgb(249, 220, 140)", JSON.stringify({ ears: lk.ears, film: lk.film }));
    check("Nét vẽ: thanh điều hướng nằm dưới đáy màn hình, có viền ren", lk.tabGap >= 0 && lk.tabGap <= 40 && /gradient/.test(lk.lace), JSON.stringify({ gap: lk.tabGap, lace: lk.lace.slice(0, 60) }));
    check("Mèo: chưa học thì ngồi chờ, 5 tim rỗng, lời thoại mời học, đuôi ve vẩy", (await d.getAttribute("#hCat", "data-mood")) === "idle" && (await vis(d, "#hCat svg.cat-idle")) && /Hôm nay học gì nè/.test(await txt(d, "#hCat .cat-say")) && lk.tail === "cat-tail", (await txt(d, "#hCat .cat-say")) + " | " + lk.tail);
    await d.click("#hCat"); await d.waitForTimeout(250);
    check("Bảng điểm: mèo, 5 tim và lời giải thích mỗi tim 20 điểm", (await vis(d, "#sheetRoot .sc-cat svg.cat")) && (await d.$$("#sheetRoot .hearts .heart")).length === 5 && /Mỗi trái tim là 20 điểm/.test(await txt(d, "#sheetRoot")));
    const cg = await catGeom(d, "#sheetRoot .sc-cat svg.cat-idle");
    check("Mèo (dáng ngồi chờ): hình vẽ trọn trong khung, không có nét hỏng", drawn(cg), JSON.stringify(cg));
    check("Mèo: dáng tự nhiên như mèo trong tranh mẫu, đầu chỉ cao khoảng một phần ba cả hình (không còn kiểu đầu to)", !!cg && cg.head > .26 && cg.head < .4, JSON.stringify(cg));
    check("Mèo: mặt nhỏ gọn, 2 mắt tí xíu (mỗi mắt chưa tới 1/10 bề ngang đầu), mỗi bên 3 sợi ria", !!cg && cg.eyes === 2 && cg.eyeW > .04 && cg.eyeW < .1 && cg.whisk === 6, JSON.stringify(cg));
    check("Mèo: nét viền nâu mảnh (dày khoảng 2% bề ngang đầu, màu nâu chứ không đen)", !!cg && cg.line > .016 && cg.line < .03 && cg.col === "rgb(125, 81, 57)", JSON.stringify(cg));
    await look(d, "bảng điểm hôm nay");
    await d.keyboard.press("Escape"); await d.waitForTimeout(250);
    await d.click(".home .gear"); await d.waitForTimeout(250);
    await look(d, "bảng cài đặt");
    await d.keyboard.press("Escape"); await d.waitForTimeout(250);
    await setStore(d, { "data/users/u1/stats": { days: { "2026-12-10": { f: 12, x: 1 } } } }); await reopen(d);
    const h19 = await d.$$eval("#hCat .heart-on", (h) => h.map((x) => x.style.width).join());
    check("Mèo: 19 điểm thì tim đầu tô 95%, mèo nhắc thêm chút nữa", h19 === "95%" && (await d.getAttribute("#hCat", "data-mood")) === "idle" && /19 điểm rồi, thêm chút nữa nha/.test(await txt(d, "#hCat .cat-say")), h19 + " | " + (await txt(d, "#hCat .cat-say")));
    await setStore(d, { "data/users/u1/stats": { days: { "2026-12-10": { f: 25 } } } }); await reopen(d);
    const h60 = await d.$$eval("#hCat .heart-on", (h) => h.map((x) => x.style.width).join());
    check("Mèo: 60 điểm thì mèo vui (thả tim), 3 tim đầy", (await vis(d, "#hCat svg.cat-happy")) && h60 === "100%,100%,100%" && /60 điểm rồi, giỏi ghê/.test(await txt(d, "#hCat .cat-say")), h60 + " | " + (await txt(d, "#hCat .cat-say")));
    await d.click("#hStart"); await d.waitForTimeout(300); await d.click('#v-focus [data-go="home"]'); await d.waitForTimeout(1200);
    check("Mèo: đang tập trung thì mèo đeo kính nằm đọc vở", (await vis(d, "#hCat svg.cat-study")) && /Đang tập trung nè/.test(await txt(d, "#hCat .cat-say")), await txt(d, "#hCat .cat-say"));
    await d.close();
    const n = await open({ seed: true, clock: NIGHT });
    check("Mèo: khuya thì mèo ngủ và nhắc đi ngủ", (await vis(n, "#hCat svg.cat-sleep")) && /Khuya rồi, ngủ thôi/.test(await txt(n, "#hCat .cat-say")) && /Khuya rồi/.test(await txt(n, "#hHello")), (await txt(n, "#hHello")) + " | " + (await txt(n, "#hCat .cat-say")));
    check("Nét vẽ: khuya thì bức tranh chuyển sang cảnh đêm (không còn cảnh ngày)", (await vis(n, "#hCat svg.scene-night")) && !(await n.$("#hCat svg.scene-day")));
    await look(n, "Hôm nay lúc khuya");
    await n.close();
    const rm = await open({ seed: true, clock: DAY, reduce: true });
    const still = await rm.evaluate(() => ["cat-tail", "cat-eye"].map((k) => getComputedStyle(document.querySelector("#hCat ." + k)).animationName).join());
    check("Giảm chuyển động: mèo đứng yên (đuôi và mắt không chạy hoạt hình)", still === "none,none", still);
    await rm.close();
  }

  // ---------- 10. Bố cục ở nhiều cỡ màn hình, sáng/tối, truy cập ----------
  const ink = async (p, scheme, width, v) => {
    const sp = await spill(p); check(`Chữ ${scheme} ${width}px ${v}: không tràn khỏi khung, không bị cắt`, !sp.length, sp.join(" ; "));
    if (width === 390) { const pl = await palette(p); check(`Màu ${scheme} ${v}: không đen, không xanh nước biển`, !pl.length, pl.join(" ; ")); }
  };
  // hàng nút đồng hồ (− 25 phút + | Bắt đầu): từ 375px trở lên nằm một hàng, hẹp hơn thì nút Bắt đầu xuống dòng; không được nằm sát ngưỡng nhảy dòng
  for (const [width, one] of [[360, false], [375, true], [390, true]]) {
    const p = await open({ seed: true, width });
    const r = await p.evaluate(() => { const q = (s) => document.querySelector(s).getBoundingClientRect(), c = q(".timer-card .t-ctrl"), st = q("#hStepper"), go = q("#hStart"), basis = parseFloat(getComputedStyle(document.querySelector("#hStart")).flexBasis) || 0;
      return { oneRow: Math.abs(go.top - st.top) < 20, slack: +(c.width - st.width - 10 - basis).toFixed(1), go: Math.round(go.width), ctrl: Math.round(c.width), dur: Math.round(q("#hDur").width) }; });
    check(`Hôm nay ${width}px: hàng nút đồng hồ ${one ? "nằm một hàng" : "tách hai hàng, nút Bắt đầu rộng hết hàng"}, cách ngưỡng nhảy dòng ít nhất 5px`, r.oneRow === one && Math.abs(r.slack) >= 5 && (one ? r.go >= 100 : r.go >= r.ctrl - 1) && r.dur === 96, JSON.stringify(r));
    await p.close();
  }
  for (const scheme of ["light", "dark"]) {
    for (const width of [320, 390, 820]) {
      const p = await open({ seed: true, scheme, width, mobile: width < 700 });
      if (width === 390) { const cs = await p.evaluate(() => getComputedStyle(document.documentElement).colorScheme + "|" + getComputedStyle(document.querySelector("#chatIn")).colorScheme); check(`Giao diện ${scheme}: app giữ một giao diện sáng (thanh cuộn, ô nhập không bị tối theo trình xem)`, cs === "light|light", cs); }
      for (const v of ["home", "study", "review", "agenda", "inbox", "stats", "prog"]) {
        if (v === "stats") { await tab(p, "home"); await p.click('.home [data-go="stats"]'); }
        else if (v === "prog") { await p.click('#v-stats [data-go="prog"]'); }
        else await tab(p, v);
        await p.waitForTimeout(80);
        const o = await overflow(p);
        check(`Bố cục ${scheme} ${width}px ${v}: không tràn ngang`, o <= 0, `tràn ${o}px`);
        await ink(p, scheme, width, v);
        if (width === 390) await axe(p, `${scheme} ${v}`);
        if (width === 320) await p.screenshot({ path: `${SHOTS}/${scheme}-${width}-${v}.png`, fullPage: true });
      }
      await p.click('#v-prog [data-go="stats"]'); await p.click('#v-stats [data-go="home"]'); await p.click("#wFocus"); await p.waitForTimeout(300);
      check(`Bố cục ${scheme} ${width}px focus: không tràn ngang`, (await overflow(p)) <= 0);
      await ink(p, scheme, width, "focus");
      if (width === 390) await axe(p, `${scheme} focus`);
      if (width === 320) await p.screenshot({ path: `${SHOTS}/${scheme}-${width}-focus.png` });
      await p.click('#v-focus [data-go="home"]');
      await tab(p, "study"); await p.click(".course-card"); await p.waitForTimeout(300);
      check(`Bố cục ${scheme} ${width}px course: không tràn ngang`, (await overflow(p)) <= 0);
      await ink(p, scheme, width, "course");
      if (width === 390) await axe(p, `${scheme} course`);
      if (width === 320) await p.screenshot({ path: `${SHOTS}/${scheme}-${width}-course.png` });
      await p.click('#v-course [data-go="study"]'); await tab(p, "review"); await p.click('#rList [data-act="review-all"]'); await p.click("#flash"); await p.waitForTimeout(600);
      check(`Bố cục ${scheme} ${width}px session: không tràn ngang`, (await overflow(p)) <= 0);
      await ink(p, scheme, width, "session");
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
