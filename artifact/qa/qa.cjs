// Bộ kiểm thử toàn diện cho artifact Sorbonne Copilot (giả lập Claude/Gmail, thư viện thật).
const { chromium, devices } = require("playwright");
const fs = require("fs"), path = require("path");
const LIB = path.resolve(__dirname, "node_modules");
const SHOTS = path.resolve(__dirname, "shots"); fs.mkdirSync(SHOTS, { recursive: true });
const HTML = fs.readFileSync(process.env.HTML_FILE || path.join(__dirname, "..", "sorbonne-copilot.html"), "utf8"); // HTML_FILE=<tệp>: thử một bản dựng khác
const DOC = `<!doctype html><html><head><meta charset=utf8><meta name=viewport content="width=device-width,initial-scale=1,viewport-fit=cover"><style>:root{color-scheme:light}body{margin:0;font:14px system-ui}img{max-width:100%}[hidden]{display:none!important}</style></head><body>${HTML}</body></html>`;
const ST_DIR = process.env.ST_DIR && fs.existsSync(process.env.ST_DIR) ? path.resolve(process.env.ST_DIR) : "";
const PIC = !!ST_DIR; // có bộ hình dán nhân vật (thư mục st/): thử bản hình dán; không có: thử mèo vẽ nét dự phòng (app tự chuyển khi ảnh không tải được)
const LIBMAP = {
  "https://cdnjs.cloudflare.com/ajax/libs/marked/12.0.2/marked.min.js": "marked/marked.min.js",
  "https://cdnjs.cloudflare.com/ajax/libs/dompurify/3.1.6/purify.min.js": "dompurify/dist/purify.min.js",
  "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js": "pdfjs-dist/build/pdf.min.js",
  "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js": "pdfjs-dist/build/pdf.worker.min.js",
};
// phông chữ: Google Fonts không tới được trong môi trường thử, nên nếu có gói @fontsource cài sẵn thì phục vụ từ đó (không có thì trang dùng phông dự phòng)
const FONT_PKGS = [["baloo-2", [600, 700, 800]], ["nunito", [500, 600, 700, 800, 900, "900-italic"]], ["yeseva-one", [400]]];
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

// nhân vật đã sẵn sàng: cả bộ hình dán tải xong (data-cat="img") hoặc app đã chuyển sang mèo vẽ nét (data-cat="svg", sau một lần thử tải lại chừng 1,2 giây)
const catReady = (p) => p.waitForFunction(() => !!document.documentElement.dataset.cat && !!document.documentElement.dataset.ic, null, { timeout: 6000 }).catch(() => {});
async function open({ scheme = "light", cfg = {}, width = 390, height = 844, seed = false, hash = "", mobile = true, reduce = false, clock = null, cat = "", dsf = 0 } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: dsf || Number(process.env.DSF || 1), isMobile: mobile, hasTouch: mobile, colorScheme: scheme, reducedMotion: reduce ? "reduce" : "no-preference", userAgent: devices["iPhone 13"].userAgent });
  const t0 = clock ? new Date(clock) : SHIFT ? NOWD() : null; // đồng hồ giả trong trang (giờ vẫn trôi tự nhiên): theo giờ của cả bộ, hoặc giờ riêng của bài thử
  if (t0) await ctx.clock.install({ time: t0 });
  await ctx.addInitScript((c) => { sessionStorage.setItem("__cfg", JSON.stringify(c)); }, cfg);
  // Bề ngang bị tràn (px), đo cho đúng trong hai trường hợp mà phép trừ quen thuộc (scrollWidth trừ innerWidth) bỏ sót:
  // 1. ở chế độ điện thoại, trang tràn thì trình duyệt nới luôn khung nhìn, innerWidth lớn theo nên phép trừ ấy luôn ra 0 (phải so với clientWidth của thẻ gốc);
  // 2. khung của từng trang (main.wrap, section.immersive) cắt phần thừa bằng overflow-x: clip nên phần thừa không còn tính vào bề rộng trang (phải hỏi chính khung ấy).
  await ctx.addInitScript(() => { window.__wide = () => { const de = document.documentElement; return Math.max(de.scrollWidth - de.clientWidth, ...[...document.querySelectorAll("main.wrap, section.immersive")].filter((e) => e.getClientRects().length).map((e) => e.scrollWidth - e.clientWidth)); }; });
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
  // bộ hình dán nhân vật (st/*.webp) nằm ngoài kho mã: có ST_DIR thì phục vụ từ đó; không có thì yêu cầu ảnh nhận về trang HTML → ảnh hỏng → app tự quay về mèo vẽ nét
  // cat: "abort" = rớt mạng khi tải ảnh, "404" = không có tệp nào, "no:<tệp>" = thiếu đúng một tệp, "once:<tệp>" = tệp ấy hỏng ở lần tải đầu rồi tải lại được (hai kiểu sau cần ST_DIR)
  const flaky = new Set();
  if (cat === "abort") await p.route("https://app.test/st/**", (r) => r.abort());
  else if (cat === "404") await p.route("https://app.test/st/**", (r) => r.fulfill({ status: 404, body: "" }));
  else if (ST_DIR) await p.route("https://app.test/st/**", (r) => {
    const base = path.basename(new URL(r.request().url()).pathname), f = path.join(ST_DIR, base);
    if (cat === "once:" + base && !flaky.has(base)) { flaky.add(base); return r.abort(); }
    return fs.existsSync(f) && cat !== "no:" + base ? r.fulfill({ path: f, contentType: "image/webp" }) : r.fulfill({ status: 404, body: "" });
  });
  p.catReq = []; p.on("response", (r) => { const m = r.url().match(/\/st\/([\w-]+\.webp)$/); if (m) p.catReq.push([m[1], r.status()]); });
  p.on("requestfailed", (r) => { const m = r.url().match(/\/st\/([\w-]+\.webp)$/); if (m && r.failure()?.errorText !== "net::ERR_ABORTED") p.catReq.push([m[1], 0]); }); // mã 0 = yêu cầu bị đứt giữa chừng (không tính yêu cầu bị huỷ do tải lại trang)
  await p.route("https://fonts.googleapis.com/**", (r) => r.fulfill({ contentType: "text/css; charset=utf-8", body: fontCss() }));
  await p.route("https://fonts.gstatic.com/**", (r) => { const m = r.request().url().match(/\/fs\/([\w-]+)\/files\/([\w.-]+)$/), f = m && path.join(LIB, "@fontsource", m[1], "files", m[2]); return f && fs.existsSync(f) ? r.fulfill({ path: f, contentType: f.endsWith("woff2") ? "font/woff2" : "font/woff", headers: { "access-control-allow-origin": "*" } }) : r.abort(); });
  await p.route("https://cdnjs.cloudflare.com/**", (r) => { const f = LIBMAP[r.request().url()]; return f ? r.fulfill({ path: path.join(LIB, f), contentType: "text/javascript" }) : r.abort(); });
  await p.route("https://cdn.jsdelivr.net/npm/mathjax@3.2.2/**", (r) => { const rel = r.request().url().split("mathjax@3.2.2/")[1]; const f = path.join(LIB, "mathjax", rel); return fs.existsSync(f) ? r.fulfill({ path: f, contentType: "text/javascript" }) : r.abort(); });
  await p.goto("https://app.test/" + hash, { waitUntil: "load" });
  if (seed) { await p.evaluate(() => window.__seed && window.__seed()); flaky.clear(); p.catReq.length = 0; await p.reload({ waitUntil: "load" }); } // sổ ghi yêu cầu ảnh và kiểu "once:" chỉ tính cho lần tải trang cuối
  await p.waitForTimeout(700);
  await catReady(p);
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
// đo một hình dán đứng riêng (svg.cat-pic): dùng ảnh nào, ảnh giải mã được, có cả vùng đục lẫn vùng trong suốt, hiển thị đúng tỉ lệ ảnh gốc, mọi thứ nằm trong khung
const picGeom = (p, sel) => p.evaluate(async (sel) => {
  const svg = document.querySelector(sel); if (!svg) return null;
  const moving = [...svg.querySelectorAll(".cat-hearts,.cat-zz,.cat-dot,.cat-img")]; moving.forEach((e) => (e.style.animation = "none"));
  const r = svg.getBoundingClientRect(); let out = 0;
  svg.querySelectorAll("image,path,ellipse,circle,rect,text").forEach((el) => {
    if (el.closest("defs") || /cgr/.test(el.getAttribute("fill") || "")) return; // bóng dưới đất mờ dần, không tính là hình
    const b = el.getBoundingClientRect(); if (!b.width && !b.height) return;
    if (b.left < r.left - .6 || b.top < r.top - .6 || b.right > r.right + .6 || b.bottom > r.bottom + .6) out++;
  });
  const im = svg.querySelector("image.cat-img");
  const g = { bad: (svg.outerHTML.match(/NaN|undefined|Infinity/g) || []).length, out, w: Math.round(r.width), imgs: svg.querySelectorAll("image.cat-img").length, vector: svg.querySelectorAll(".cat-head").length,
    zz: svg.querySelectorAll(".cat-zz text").length, bub: svg.querySelectorAll(".cat-bub").length, dots: svg.querySelectorAll(".cat-dot").length, hearts: svg.querySelectorAll(".cat-hearts").length };
  if (im) {
    const pic = new Image(); pic.src = im.getAttribute("href"); await pic.decode().catch(() => {});
    const bb = im.getBBox(); g.name = im.getAttribute("href").replace(/^st\/|\.webp$/g, ""); g.nat = [pic.naturalWidth, pic.naturalHeight];
    g.ratio = pic.naturalHeight ? +((bb.width / bb.height) / (pic.naturalWidth / pic.naturalHeight)).toFixed(3) : 0;
    if (pic.naturalWidth) {
      const c = document.createElement("canvas"); c.width = pic.naturalWidth; c.height = pic.naturalHeight; const x = c.getContext("2d"); x.drawImage(pic, 0, 0);
      const d = x.getImageData(0, 0, c.width, c.height).data; let solid = 0, clear = 0;
      for (let i = 3; i < d.length; i += 4) { if (d[i] > 250) solid++; else if (d[i] < 5) clear++; }
      g.solid = +(solid / (c.width * c.height)).toFixed(3); g.clear = +(clear / (c.width * c.height)).toFixed(3);
    }
  }
  moving.forEach((e) => (e.style.animation = ""));
  return g;
}, sel).catch((e) => ({ err: String(e).slice(0, 200) }));
const shown = (g, name) => !!g && !g.err && g.bad === 0 && g.out === 0 && g.w >= 60 && g.imgs === 1 && g.vector === 0 && g.name === name && g.nat[0] > 100 && Math.abs(g.ratio - 1) < .02 && g.solid > .2 && g.clear > .01;
// hình dán trong bức tranh Hôm nay: dùng ảnh nào, có nằm trọn trong tranh, phần có màu của mèo cách mép trên dải ruy băng bao xa (số âm = nằm phía trên dải)
const heroPic = (p) => p.evaluate(async () => {
  const sc = document.querySelector("#hCat svg.scene"); if (!sc) return null;
  const im = sc.querySelector("image.cat-img");
  const g = { imgs: sc.querySelectorAll("image.cat-img").length, vector: sc.querySelectorAll(".cat-head").length, zz: sc.querySelectorAll(".cat-zz text").length, bub: sc.querySelectorAll(".cat-bub").length, dots: sc.querySelectorAll(".cat-dot").length, hearts: sc.querySelectorAll(".cat-hearts").length };
  if (!im) return g;
  const moving = [...sc.querySelectorAll(".cat-hearts,.cat-zz,.cat-dot,.cat-img")]; moving.forEach((e) => (e.style.animation = "none"));
  const r = sc.getBoundingClientRect(), b = im.getBoundingClientRect(), sr = document.querySelector("#hCat .cat-say").getBoundingClientRect();
  const inBox = (q) => q.left >= r.left - .6 && q.top >= r.top - .6 && q.right <= r.right + .6 && q.bottom <= r.bottom + .6;
  g.name = im.getAttribute("href").replace(/^st\/|\.webp$/g, ""); g.inside = inBox(b); g.left = +(b.left - r.left).toFixed(1); g.gap = +(r.bottom - b.bottom).toFixed(1); g.w = Math.round(b.width); g.sceneW = Math.round(r.width);
  g.fxOut = [...sc.querySelectorAll(".cat-hearts > *, .cat-zz text, .cat-bub")].filter((el) => !inBox(el.getBoundingClientRect())).length;
  const pic = new Image(); pic.src = im.getAttribute("href"); await pic.decode().catch(() => {});
  g.over = null;
  if (pic.naturalWidth) {
    const c = document.createElement("canvas"); c.width = pic.naturalWidth; c.height = pic.naturalHeight; const x = c.getContext("2d"); x.drawImage(pic, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height).data, k = b.width / c.width; let low = -1;
    for (let y = c.height - 1; y >= 0 && low < 0; y--) for (let xx = 0; xx < c.width; xx++) if (d[(y * c.width + xx) * 4 + 3] > 128) { const px = b.left + xx * k; if (px >= sr.left && px <= sr.right) { low = y; break; } }
    if (low >= 0) g.over = +((b.top + (low + 1) * k) - sr.top).toFixed(1);
    let all = -1; for (let y = c.height - 1; y >= 0 && all < 0; y--) for (let xx = 0; xx < c.width; xx++) if (d[(y * c.width + xx) * 4 + 3] > 128) { all = y; break; }
    if (all >= 0) g.low = +((r.bottom - (b.top + (all + 1) * k)) * 360 / r.width).toFixed(1); // tranh rộng 360 đơn vị vẽ; viền sóng trắng che từ 3,5 đơn vị tính từ mép dưới
  }
  moving.forEach((e) => (e.style.animation = ""));
  return g;
}).catch((e) => ({ err: String(e).slice(0, 200) }));
// hình dán trong tranh Hôm nay: đúng hình, nằm trọn trong tranh, phía trên dải ruy băng, không lẫn bản vẽ nét, không kèm chi tiết vẽ thêm (chữ z, bong bóng)
const above = (h, name) => !!h && !h.err && h.name === name && h.imgs === 1 && h.vector === 0 && h.inside && h.over !== null && h.over <= -3 && h.fxOut === 0 && h.zz === 0 && h.bub === 0;
// hình dán nửa người (ảnh gốc bị cắt phẳng ở đáy): dán sát đáy tranh, mép cắt khuất sau viền sóng trắng và dải ruy băng, không tràn sang hai bên
const tucked = (h, name) => !!h && !h.err && h.name === name && h.imgs === 1 && h.vector === 0 && h.low !== undefined && h.low <= 3 && h.over !== null && h.over >= 6 && h.left >= 0 && h.left + h.w <= h.sceneW && h.fxOut === 0;
const store = (p) => p.evaluate(() => Object.fromEntries([...window.__store]));
const calls = (p) => p.evaluate(() => window.__calls);
const tab = (p, v) => p.click(`.tab[data-v="${v}"]`);
const sheetOpen = (p) => p.evaluate(() => !document.querySelector("#sheetRoot").hidden);
async function overflow(p) { return p.evaluate(() => window.__wide()); }
async function axe(p, label) {
  await p.addScriptTag({ path: path.join(LIB, "axe-core/axe.min.js") });
  const r = await p.evaluate(async () => { const res = await window.axe.run(document, { resultTypes: ["violations"], rules: { region: { enabled: false } } }); return res.violations.map((v) => ({ id: v.id, impact: v.impact, n: v.nodes.length, sample: v.nodes.slice(0, 2).map((x) => x.target.join(" ") + " :: " + (x.failureSummary || "").split("\n")[1]) })); });
  const bad = r.filter((v) => ["serious", "critical"].includes(v.impact));
  check(`axe ${label}: không có lỗi truy cập nghiêm trọng`, !bad.length, JSON.stringify(bad));
  return r;
}

// Chữ không được tràn khỏi khung chứa nó (phần tử gần nhất có viền hoặc nền), cũng không bị cắt cụt mà không có dấu "…".
const spill = (p, extra = "") => p.evaluate((extra) => {
  const out = [];
  const name = (el) => (el.id ? "#" + el.id : el.tagName.toLowerCase() + (typeof el.className === "string" && el.className.trim() ? "." + el.className.trim().split(/\s+/).slice(0, 2).join(".") : ""));
  const seen = (c) => c && c !== "transparent" && !/,\s*0\)$/.test(c);
  const boxed = (cs) => (parseFloat(cs.borderLeftWidth) > 0 && cs.borderLeftStyle !== "none" && seen(cs.borderLeftColor)) || seen(cs.backgroundColor) || cs.backgroundImage !== "none";
  for (const el of document.querySelectorAll("#main *, .tabbar *, .topbar *, #sheetRoot *, #sleepGate *, #toast" + (extra ? ", " + extra : ""))) {
    if (el.closest("svg, [hidden], mjx-container, .sr-only")) continue;
    if (el.closest("details:not([open])") && !el.closest("summary")) continue; // phần thân của khối gập đang đóng: không hiện ra, trình duyệt vẫn báo vị trí
    const texts = [...el.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim());
    if (!texts.length || !el.getClientRects().length) continue;
    const cs = getComputedStyle(el); if (cs.visibility === "hidden" || +cs.opacity === 0) continue;
    let box = el, hs = false, vs = false, clip = null;
    for (let a = el; a && a !== document.body; a = a.parentElement) {
      const s = getComputedStyle(a); box = a;
      if (/auto|scroll/.test(s.overflowX)) hs = true;
      if (/auto|scroll/.test(s.overflowY)) vs = true;
      if (!clip && /hidden|clip/.test(s.overflowX) && !a.matches("main.wrap, section.immersive")) clip = a; // khung trang chỉ cắt ngang để làm lưới an toàn: chữ thò khỏi nó vẫn tính là tràn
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
}, extra);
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
// chờ mọi chuyển động có hồi kết (bảng trượt lên, thông báo mờ dần…) chạy xong. Bảng chỉ được thêm lớp "open" sau 2 khung hình,
// nên mỗi vòng chờ 3 khung hình cho chuyển động kịp bắt đầu rồi mới xem còn gì đang chạy; tối đa 1,5 giây.
const settle = (p) => p.evaluate(async () => {
  const frame = () => new Promise((r) => requestAnimationFrame(() => r())), t0 = performance.now();
  for (let i = 0; i < 6 && performance.now() - t0 < 1500; i++) {
    await frame(); await frame(); await frame();
    const run = document.getAnimations().filter((a) => a.effect?.getComputedTiming().iterations !== Infinity && a.playState !== "finished");
    if (!run.length) break;
    await Promise.race([Promise.all(run.map((a) => a.finished.catch(() => {}))), new Promise((r) => setTimeout(r, 1500))]);
  }
});
const lookAt = async (p, label) => {
  await settle(p);
  await axe(p, label);
  const sp = await spill(p); check(`Chữ ${label}: không tràn khỏi khung, không bị cắt`, !sp.length, sp.join(" ; "));
  const pl = await palette(p); check(`Màu ${label}: không đen, không xanh nước biển`, !pl.length, pl.join(" ; "));
};

async function finish() {
  check("Không có lỗi JavaScript nào trong toàn bộ phiên thử", errors.length === 0, errors.slice(0, 8).join(" | "));
  const fail = results.filter((r) => !r.ok);
  console.log(`\n=== ${results.length - fail.length}/${results.length} PASS ===`);
  if (!process.env.ONLY) fs.writeFileSync(path.join(__dirname, "results.json"), JSON.stringify(results, null, 1));
  await browser.close();
}
// ---------- 19. Mèo Tám cắt từ ảnh: bộ ảnh tải kèm trang, đúng dáng theo tình huống, tự quay về bản vẽ nét khi ảnh hỏng ----------
async function sec19() {
  const DAY = "2026-12-10T13:00:00Z", NIGHT = "2026-12-10T22:30:00Z";
  const NAMES = ["suit", "back", "heart", "haha", "run", "hug", "baby", "peek", "look", "clap", "fly", "squish", "welcome", "startle", "confident", "face"];
  const setStore = (p, kv) => p.evaluate((kv) => { for (const [k, v] of Object.entries(kv)) window.__store.set(k, v); sessionStorage.setItem("__store", JSON.stringify([...window.__store])); }, kv);
  const reopen = async (p, hash = "#home") => { await p.goto("https://app.test/" + hash, { waitUntil: "load" }); await p.reload({ waitUntil: "load" }); await catReady(p); await p.waitForTimeout(900); };
  const state = (p) => p.evaluate(() => ({ mode: document.documentElement.dataset.cat || "", imgs: document.querySelectorAll("image.cat-img").length, catk: document.querySelectorAll("svg[data-catk]").length, heads: document.querySelectorAll(".cat-head").length, bad: document.querySelectorAll("image.cat-img[data-bad]").length,
    hero: !!document.querySelector("#hCat svg.scene .cat-head"), heroImg: document.querySelector("#hCat svg.scene image.cat-img")?.getAttribute("href") || "", say: document.querySelector("#hCat .cat-say")?.textContent.trim() || "" }));
  const tries = (p, file, code) => p.catReq.filter(([n, c]) => n === file && c === code).length;
  // icon hình các bé (bảng st/ic.webp): icon nào đang hiện hình thì nền của thẻ svg là bảng hình, nét vẽ bên trong ẩn đi
  const icState = (p) => p.evaluate(() => {
    const look = (s) => { if (!s) return null; const cs = getComputedStyle(s), u = s.querySelector("use"); return { bg: /st\/ic\.webp/.test(cs.backgroundImage), pos: cs.backgroundPosition, use: u ? getComputedStyle(u).visibility : "", w: Math.round(s.getBoundingClientRect().width) }; };
    const q = (sel) => look(document.querySelector(sel));
    return { mode: document.documentElement.dataset.ic || "", tabs: [...document.querySelectorAll(".tab svg.i")].map(look), chart: q('.home [data-go="stats"] svg.i'), streak: q("#hStreak svg.i"),
      gear: q('.home [data-act="settings"] svg.i'), plus: q('#v-agenda .page-h .icon-btn.solid svg.i'), play: q("#hStart svg.i") };
  });
  const icPic = (x) => !!x && x.bg && x.use === "hidden", icDrawn = (x) => !!x && !x.bg && x.use === "visible";
  const errs0 = errors.length;

  // --- mã nguồn: bảng ảnh của app, không nhúng ảnh vào trang, không ghi tên thương hiệu của nhân vật ---
  const tm = HTML.match(/const CAT_IMG = (\{[^;]*\});/);
  const table = tm ? new Function("return " + tm[1])() : {};
  check("Hình dán: app khai báo đúng 16 ảnh (15 hình dán cắt rời, 1 mặt tròn làm ảnh đại diện) kèm kích thước", Object.keys(table).sort().join() === [...NAMES].sort().join() && Object.values(table).every((v) => Array.isArray(v) && v.length === 2 && v.every((n) => Number.isInteger(n) && n >= 100)), JSON.stringify(table));
  const refs = [...new Set((HTML.match(/["'`(]\/?(?:https?:[^"'`)]*)?st\/[\w${}.-]+\.webp/g) || []))];
  check("Hình dán: trang chỉ trỏ tới ảnh bằng đường dẫn tương đối st/<tên>.webp, không nhúng dữ liệu ảnh (kho mã không chứa ảnh)", refs.length >= 1 && refs.every((r) => /^["'`(]st\//.test(r)) && !/data:image\/(png|jpe?g|webp|gif|avif)/i.test(HTML) && !/;base64,/.test(HTML), JSON.stringify(refs));
  // BRAND_WORDS="từ1,từ2": các từ không được có trong trang (tên bộ truyện, tên nhân vật gốc của bộ hình dán); không đặt thì bỏ qua bài thử này
  const words = (process.env.BRAND_WORDS || "").split(",").map((x) => x.trim().toLowerCase()).filter(Boolean);
  if (words.length) { const low = HTML.toLowerCase(), hit = words.filter((x) => low.includes(x)); check("Hình dán: trang không ghi tên bộ truyện hay tên nhân vật gốc (chữ, chú thích, thẻ tìm kiếm)", hit.length === 0, `${hit.length}/${words.length} từ bị cấm có trong trang`); }

  // --- ảnh không tải được ngay từ đầu: rớt mạng, không có tệp, nội dung không phải ảnh ---
  for (const [how, label, code] of [["abort", "rớt mạng khi tải ảnh", 0], ["404", "máy chủ không có tệp ảnh", 404], ...(PIC ? [] : [["", "máy chủ trả về trang web thay cho ảnh", 200]])]) {
    const p = await open({ seed: true, clock: DAY, cat: how });
    const st = await state(p);
    check(`Mèo dự phòng (${label}): app tự chuyển sang bản vẽ nét, không còn ô ảnh trống`, st.mode === "svg" && st.imgs === 0 && st.catk === 0 && st.hero && /Hôm nay học gì nè/.test(st.say), JSON.stringify(st));
    const ic = await icState(p);
    check(`Icon dự phòng (${label}): bảng hình icon không tải được thì mọi icon quay về nét vẽ, không icon nào trống`, ic.mode === "svg" && ic.tabs.length === 5 && ic.tabs.every(icDrawn) && [ic.chart, ic.streak, ic.gear, ic.plus, ic.play].every(icDrawn), JSON.stringify(ic));
    // mỗi hình được thử tải một lần lúc mở app; hình nào hỏng thì thử lại một lần sau chừng 1,2 giây; lần thử lại đầu tiên vẫn hỏng thì app chuyển sang bản vẽ nét và thôi không thử các hình còn lại
    // (hình đang hiện ở tranh Hôm nay có thể có thêm một yêu cầu của chính nó)
    const per = NAMES.map((n) => p.catReq.filter(([f, c]) => f === n + ".webp" && c === code).length), sum = per.reduce((x, y) => x + y, 0);
    check(`Mèo dự phòng (${label}): ảnh hỏng chỉ được thử tải lại một lần rồi thôi, không thử mãi`, Math.min(...per) >= 1 && Math.max(...per) <= 3 && per.some((k) => k >= 2) && sum <= 34 && p.catReq.every(([, c]) => c === code), JSON.stringify(per));
    await p.click("#hCat"); await p.waitForTimeout(250);
    const g = await catGeom(p, "#sheetRoot .sc-cat svg.cat-idle");
    check(`Mèo dự phòng (${label}): bảng điểm vẽ mèo nét đầy đủ, trọn trong khung`, drawn(g) && g.eyes === 2, JSON.stringify(g));
    await p.keyboard.press("Escape"); await p.waitForTimeout(200);
    if (how === "abort") {
      await tab(p, "study"); await p.click(".course-card"); await p.click('[data-act="c-menu"]'); await p.click('[data-act="c-reset"]'); await p.click("#cfYes"); await p.waitForTimeout(200);
      const st2 = await state(p);
      check("Mèo dự phòng: các màn mở sau đó (màn bắt đầu trò chuyện) cũng dùng bản vẽ nét", (await vis(p, "#thread .starter svg.cat-gossip .cat-head")) && st2.imgs === 0 && st2.catk === 0, JSON.stringify(st2));
      await p.click('#thread [data-act="starter"][data-i="1"]');
      await p.waitForSelector("#sendBtn:not([hidden])", { timeout: 6000 }); await p.waitForTimeout(300);
      check("Mèo dự phòng: ảnh đại diện Mèo Tám trong câu trả lời là mặt mèo vẽ nét", (await vis(p, ".msg.a .who svg.cat-face")) && !(await p.$(".msg.a .who svg.cat-face image")) && !(await p.$(".msg.a .who svg.cat-pic")));
    }
    await p.close();
  }

  // --- dừng sớm một phiên thường (không nghiêm): bảng kết quả vẫn khen ---
  {
    const e = await open({ seed: true, clock: DAY });
    await e.click("#hStart"); await e.waitForTimeout(400);
    await e.clock.fastForward("12:00"); await e.waitForTimeout(400);
    await e.click("#fStop"); await e.waitForTimeout(300);
    check("Dừng sớm phiên thường: hỏi lại trước khi dừng, có nói đã tập trung 12 phút", /Dừng sớm\?/.test(await txt(e, "#sheetRoot")) && /Bạn đã tập trung 12 phút/.test(await txt(e, "#sheetRoot")), await txt(e, "#sheetRoot"));
    await e.click("#cfYes"); await e.waitForTimeout(600);
    const sh = await txt(e, "#sheetRoot");
    check("Dừng sớm phiên thường sau 12 phút: bảng kết quả ghi đã dừng, 12 phút vẫn được tính", /Đã dừng phiên tập trung/.test(sh) && /12 phút/.test(sh), sh.slice(0, 200));
    if (PIC) { const g = await picGeom(e, "#sheetRoot .sc-cat svg.cat-happy"); check("Hình dán (dừng sớm phiên thường): hình bắn tim hiện trọn trong khung, đúng tỉ lệ ảnh gốc", shown(g, "heart"), JSON.stringify(g)); }
    else { const g = await catGeom(e, "#sheetRoot .sc-cat svg.cat-happy"); check("Mèo (dừng sớm phiên thường): mèo vui vẽ nét trọn trong khung", drawn(g), JSON.stringify(g)); }
    await e.close();
  }

  if (PIC) {
    // --- có bộ hình dán: tải đủ 16 tệp, kích thước khớp bảng của app ---
    const files = NAMES.map((n) => [n, fs.existsSync(path.join(ST_DIR, n + ".webp")) ? fs.statSync(path.join(ST_DIR, n + ".webp")).size : 0]);
    const total = files.reduce((a, [, b]) => a + b, 0);
    check("Hình dán: đủ 16 tệp WebP, mỗi tệp dưới 80 kB, cả bộ dưới 800 kB", files.every(([, b]) => b > 2000 && b < 80000) && total < 800000, JSON.stringify(files) + " = " + total);
    const p = await open({ seed: true, clock: DAY });
    const st = await state(p), got = [...new Set(p.catReq.filter(([, code]) => code === 200).map(([n]) => n))].sort();
    check("Hình dán: lúc mở app tải đủ 16 ảnh và bảng hình icon (ic.webp) từ thư mục st/ của chính trang, rồi bật chế độ hình dán", st.mode === "img" && got.join() === [...NAMES, "ic"].map((n) => n + ".webp").sort().join() && p.catReq.every(([, code]) => code === 200), JSON.stringify(st) + " | " + JSON.stringify(p.catReq));
    check("Hình dán: tranh Hôm nay dùng hình dán (giơ tay quyết tâm), không còn bản vẽ nét nào trên trang", st.heroImg === "st/suit.webp" && st.heads === 0 && !st.hero && st.bad === 0, JSON.stringify(st));
    const nat = await p.evaluate(async (names) => { const o = {}; for (const n of names) { const im = new Image(); im.src = `st/${n}.webp`; await im.decode().catch(() => {}); o[n] = [im.naturalWidth, im.naturalHeight]; } return o; }, NAMES);
    check("Hình dán: kích thước thật của từng ảnh khớp bảng trong app (nên không ảnh nào bị méo)", NAMES.every((n) => table[n] && nat[n][0] === table[n][0] && nat[n][1] === table[n][1]), JSON.stringify(nat));
    const icf = path.join(ST_DIR, "ic.webp"), icb = fs.existsSync(icf) ? fs.statSync(icf).size : 0;
    const icn = await p.evaluate(async () => { const im = new Image(); im.src = "st/ic.webp"; await im.decode().catch(() => {}); return [im.naturalWidth, im.naturalHeight]; });
    check("Icon hình: bảng hình ic.webp có đủ 7 × 3 ô vuông 192 px (ô to cho icon hiện to mà vẫn sắc), dưới 240 kB", icn[0] === 1344 && icn[1] === 576 && icb > 20000 && icb < 240000, JSON.stringify(icn) + " " + icb);
    const ic = await icState(p);
    check("Icon hình: 5 tab ở thanh dưới, chuỗi ngày và nút thống kê hiện hình các bé (mỗi tab một hình khác nhau)", ic.mode === "img" && ic.tabs.length === 5 && ic.tabs.every(icPic) && new Set(ic.tabs.map((t) => t.pos)).size === 5 && icPic(ic.chart) && icPic(ic.streak) && ic.tabs.every((t) => t.w >= 28), JSON.stringify(ic));
    check("Icon hình: dấu điều khiển (cài đặt, dấu +, nút phát) vẫn là nét vẽ để dễ nhận ra", [ic.gear, ic.plus, ic.play].every(icDrawn), JSON.stringify([ic.gear, ic.plus, ic.play]));

    // --- ảnh hỏng giữa chừng (đã vẽ ra rồi mới lỗi): mọi nhân vật đang hiện đổi sang bản vẽ nét, các màn sau cũng vậy ---
    await p.click("#hCat"); await p.waitForTimeout(250);
    const b4 = await state(p);
    await p.evaluate(() => document.querySelector("#sheetRoot image.cat-img").dispatchEvent(new Event("error")));
    await p.waitForTimeout(150);
    const af = await state(p), g = await catGeom(p, "#sheetRoot .sc-cat svg.cat-idle");
    check("Mèo dự phòng (ảnh hỏng giữa chừng): nhân vật ở tranh Hôm nay và ở bảng đang mở cùng đổi sang bản vẽ nét", b4.imgs === 2 && b4.catk === 2 && af.mode === "svg" && af.imgs === 0 && af.catk === 0 && af.heads === 2 && af.hero && drawn(g), JSON.stringify(b4) + " → " + JSON.stringify(af) + " | " + JSON.stringify(g));
    await p.keyboard.press("Escape"); await p.waitForTimeout(200);
    await p.click("#hCat"); await p.waitForTimeout(250);
    const later = await state(p);
    check("Mèo dự phòng (ảnh hỏng giữa chừng): các lần vẽ sau vẫn là bản vẽ nét, không lẫn hai kiểu nhân vật", later.imgs === 0 && later.catk === 0 && later.heads === 2, JSON.stringify(later));
    await p.keyboard.press("Escape"); await p.waitForTimeout(150);
    await reopen(p);
    const again = await state(p);
    check("Hình dán: mở lại app thì thử tải ảnh lại và dùng hình dán như thường", again.mode === "img" && again.heads === 0 && again.heroImg === "st/suit.webp", JSON.stringify(again));
    await p.close();

    // --- thiếu đúng một tệp (hình chưa dùng tới ở màn đang mở): cả app dùng bản vẽ nét cho đồng bộ ---
    const q = await open({ seed: true, clock: DAY, cat: "no:clap.webp" });
    const sq = await state(q);
    check("Mèo dự phòng (thiếu một hình dán): thử tải lại một lần rồi cả app dùng bản vẽ nét, không màn nào bị trống nhân vật", sq.mode === "svg" && sq.imgs === 0 && sq.catk === 0 && sq.hero && tries(q, "clap.webp", 404) === 2, JSON.stringify(sq) + " | " + JSON.stringify(q.catReq.filter(([n]) => n === "clap.webp")));
    await q.close();

    // --- một tệp đứt ở lần tải đầu, tải lại thì được: vẫn dùng hình dán, hình đang hiện được vẽ lại ---
    const o = await open({ seed: true, clock: DAY, cat: "once:suit.webp" });
    const so = await state(o);
    const dec = await o.$eval("#hCat image.cat-img", (im) => (typeof im.decode === "function" ? im.decode().then(() => "ok", () => "hỏng") : "không đo được")).catch((e) => String(e).slice(0, 80));
    check("Hình dán (một ảnh đứt ở lần tải đầu): app thử tải lại, vẫn dùng hình dán, hình ở tranh Hôm nay hiện ra bình thường", so.mode === "img" && so.heads === 0 && so.bad === 0 && so.heroImg === "st/suit.webp" && dec === "ok" && tries(o, "suit.webp", 0) >= 1 && tries(o, "suit.webp", 200) >= 1, JSON.stringify(so) + " | " + dec + " | " + JSON.stringify(o.catReq.filter(([n]) => n === "suit.webp")));
    const hid = await o.evaluate(() => { const im = document.querySelector("#hCat image.cat-img"); im.setAttribute("data-bad", "1"); const v = getComputedStyle(im).visibility; im.removeAttribute("data-bad"); return v + "→" + getComputedStyle(im).visibility; });
    check("Hình dán: ảnh đang chờ tải lại thì ẩn đi, không hiện biểu tượng ảnh hỏng", hid === "hidden→visible", hid);
    await o.close();

    // --- màn hẹp 320 px: các tình huống của tranh Hôm nay ---
    const w = await open({ seed: true, clock: DAY, width: 320, height: 640 });
    const h0 = await heroPic(w);
    await setStore(w, { "data/users/u1/stats": { days: { "2026-12-10": { f: 12, x: 1 } } } }); await reopen(w);
    const h19 = await heroPic(w);
    await setStore(w, { "data/users/u1/stats": { days: { "2026-12-10": { f: 25 } } } }); await reopen(w);
    const h60 = await heroPic(w);
    await setStore(w, { "data/users/u1/stats": { days: { "2026-12-10": { f: 25, r: 10, p: 1 } } } }); await reopen(w);
    const h100 = await heroPic(w);
    await w.click("#hStart"); await w.waitForTimeout(300); await w.click('#v-focus [data-go="home"]'); await w.waitForTimeout(1200);
    const hRun = await heroPic(w);
    check("Hình dán 320 px: hình giơ tay quyết tâm (0 điểm), hình 'tớ về rồi đây' (19 điểm) và hình chạy bộ (đang tập trung) nằm trọn trong tranh, phía trên dải ruy băng", above(h0, "suit") && above(h19, "back") && above(hRun, "run"), JSON.stringify(h0) + " | " + JSON.stringify(h19) + " | " + JSON.stringify(hRun));
    check("Hình dán 320 px: hình bắn tim (60 điểm) nằm trọn trong tranh, hai chùm tim hai bên không tràn khỏi tranh", above(h60, "heart") && h60.hearts === 2, JSON.stringify(h60));
    check("Hình dán 320 px: hình cười ha ha (100 điểm, nửa người) dán sát đáy tranh, mép cắt khuất sau viền sóng và dải ruy băng", tucked(h100, "haha"), JSON.stringify(h100));
    check("Hình dán 320 px: không tràn ngang", (await overflow(w)) <= 0);
    await w.close();
    const wn = await open({ seed: true, clock: NIGHT, width: 320, height: 640 });
    const hN = await heroPic(wn);
    check("Hình dán 320 px ban đêm: hình ôm nhau ngủ nằm trọn trong tranh, phía trên dải ruy băng", above(hN, "hug"), JSON.stringify(hN));
    await wn.close();

    // --- màn rộng (máy tính bảng, cột nội dung 680 px): hình nửa người vẫn không lộ mép cắt ---
    const t = await open({ seed: true, clock: DAY, width: 820, height: 1100, mobile: false });
    await setStore(t, { "data/users/u1/stats": { days: { "2026-12-10": { f: 25, r: 10, p: 1 } } } }); await reopen(t);
    const hT = await heroPic(t);
    check("Hình dán màn rộng 820 px: hình cười ha ha vẫn dán sát đáy tranh, mép cắt khuất sau viền sóng và dải ruy băng", tucked(hT, "haha") && hT.sceneW > 500, JSON.stringify(hT));
    await t.close();
  }
  check("Nhân vật: không có lỗi JavaScript nào trong các bài thử hình dán / mèo dự phòng", errors.length === errs0, errors.slice(errs0, errs0 + 6).join(" | "));
}

// ---------- 18. Lịch: dữ liệu kho bị khoá, nhiều máy, đồng bộ .ics, dải báo kỳ thi, chẩn đoán hộp mail ----------
// ---------- 20. Biểu mẫu ở màn hẹp, phần do trình duyệt tự vẽ ----------
// Bé núp sau hai nút đầu trang Lịch, đo trên ảnh chụp thật: viền trên của viên thuốc phải liền một nét suốt đoạn thẳng của mép nút (kể cả chỗ có bé đứng sau),
// ngay dưới viền là nền nút (không lộ phần thân bị che), còn phía trên viền thì thấy bé từ đỉnh đầu xuống tới sát mép nút (nét mực tối màu: nền trang và nút không có màu nào tối như vậy).
const peekProbe = async (p, dsf) => {
  const clip = await p.evaluate(() => { const bs = [...document.querySelectorAll("#v-agenda .act-row .btn.act-chip")], is = bs.map((b) => b.querySelector("svg.i").getBoundingClientRect()), rs = bs.map((b) => b.getBoundingClientRect()), top = Math.min(...is.map((i) => i.top));
    return { x: 0, y: Math.floor(top - 4), width: document.documentElement.clientWidth, height: Math.ceil(Math.max(...rs.map((r) => r.bottom)) - top + 12) }; });
  const b64 = (await p.screenshot({ clip })).toString("base64");
  return p.evaluate(async ({ b64, clip, dsf }) => {
    const im = new Image(); im.src = "data:image/png;base64," + b64; await im.decode();
    const W = im.naturalWidth, H = im.naturalHeight, cv = document.createElement("canvas"); cv.width = W; cv.height = H; const g = cv.getContext("2d", { willReadFrequently: true }); g.drawImage(im, 0, 0); const px = g.getImageData(0, 0, W, H).data;
    const ok = (x, y) => x >= 0 && y >= 0 && x < W && y < H, at = (x, y) => { const k = (y * W + x) * 4; return [px[k], px[k + 1], px[k + 2]]; }, like = (v, t, tol) => v.every((n, k) => Math.abs(n - t[k]) <= tol), lum = ([a, c, d]) => .299 * a + .587 * c + .114 * d;
    return [...document.querySelectorAll("#v-agenda .act-row .btn.act-chip")].map((b) => {
      const sh = b.querySelector(".act-shape"), sv = b.querySelector("svg.i"), i = sv.getBoundingClientRect(), r = b.getBoundingClientRect(), pl = getComputedStyle(sh, "::after"), bw = parseFloat(pl.borderTopWidth);
      const ink = pl.borderTopColor.match(/[\d.]+/g).map(Number), bg = pl.backgroundColor.match(/[\d.]+/g).map(Number), X = (v) => Math.round((v - clip.x) * dsf), Y = (v) => Math.round((v - clip.y) * dsf);
      // hàng điểm ảnh của viền trên: dò ±3 điểm ảnh quanh chỗ danh nghĩa (trình duyệt làm tròn chỗ đặt nút), tính trên đoạn thẳng của mép nút
      const x0 = X(r.left + r.height / 2 + 2), x1 = X(r.right - r.height / 2 - 2), ny = Math.floor((r.top - clip.y + bw / 2) * dsf); let ly = ny, best = -1;
      for (let y = ny - 3; y <= ny + 3; y++) { let h = 0; for (let x = x0; x < x1; x++) if (ok(x, y) && like(at(x, y), ink, 26)) h++; if (h > best || (h === best && Math.abs(y - ny) < Math.abs(ly - ny))) { best = h; ly = y; } }
      // dải ngay dưới viền (2 tới 6 px CSS dưới mép trên của nút, chữ của nút nằm thấp hơn), trong bề ngang ô hình: phải là nền nút
      const ax0 = X(i.left), ax1 = X(i.right), uy0 = ly + Math.ceil((bw + 1) * dsf), uy1 = uy0 + Math.round(4 * dsf); let un = 0, uh = 0;
      for (let y = uy0; y < uy1; y++) for (let x = ax0; x < ax1; x++) if (ok(x, y)) { un++; if (like(at(x, y), bg, 5)) uh++; }
      // phần ló lên: đếm điểm ảnh nét mực ở cả phần ló, ở một phần năm trên cùng của nó (đỉnh đầu không bị cắt) và ở dải 4 px CSS sát trên viền nút (bé đứng sát mép nút, không lơ lửng)
      const vy0 = Math.max(0, Y(i.top)), vy1 = ly - Math.ceil(bw * dsf / 2) - 1, vh = vy1 - vy0; let dark = 0, top = 0, flush = 0;
      for (let y = vy0; y < vy1; y++) for (let x = ax0; x < ax1; x++) if (ok(x, y) && lum(at(x, y)) < 110) { dark++; if (y < vy0 + vh / 5) top++; if (y >= vy1 - Math.round(4 * dsf)) flush++; }
      return { act: b.dataset.act, row: ly - ny, seg: x1 - x0, edge: +(Math.max(best, 0) / Math.max(1, x1 - x0)).toFixed(3), un, under: +(uh / Math.max(1, un)).toFixed(3), vh, dark, top, flush };
    });
  }, { b64, clip, dsf });
};
async function secNarrow() {
  // ô giờ / ô ngày trong biểu mẫu: màn hẹp thì xếp dọc hoặc bớt lề trong, để "08:00 AM" hay "mm/dd/yyyy" kèm nút chọn không bị cắt.
  // Ô giờ: so với bề rộng tự nhiên của nó (đo trên một bản sao để width: auto). Ô ngày co được nhiều hơn bề rộng tự nhiên, nên so với mốc 148px (đo trên ảnh chụp: 142px là bắt đầu cắt chữ).
  for (const [width, timeStack, dateStack] of [[320, true, true], [340, true, true], [341, false, true], [360, false, true], [361, false, true], [374, false, true], [375, false, false], [390, false, false]]) {
    const p = await open({ seed: true, width });
    const box = () => p.evaluate(() => [...document.querySelectorAll('#sheetRoot input[type="time"], #sheetRoot input[type="date"]')].map((e) => {
      const c = e.cloneNode(true); c.removeAttribute("id"); c.style.cssText = "width:auto;min-width:0;position:absolute;visibility:hidden;left:0;top:0"; e.parentElement.appendChild(c);
      const natural = c.getBoundingClientRect().width; c.remove();
      const r = e.getBoundingClientRect();
      return { id: e.id, top: Math.round(r.top), bottom: Math.round(r.bottom), w: +r.width.toFixed(1), natural: +natural.toFixed(1) };
    }));
    await p.click('[data-act="rule-edit"][data-id="sang"]'); await p.waitForTimeout(350);
    const rk = await box();
    check(`Khung giờ ${width}px: hai ô giờ Từ/Đến ${timeStack ? "xếp dọc" : "đứng cạnh nhau"}, đủ rộng cho giờ kèm nút chọn (không cắt chữ)`, rk.length === 2 && (rk[1].top >= rk[0].bottom) === timeStack && rk.every((x) => x.w >= x.natural - 2), JSON.stringify(rk));
    await p.keyboard.press("Escape"); await p.waitForTimeout(300);
    if (width === 320 || width === 390) {
      await tab(p, "review"); await p.waitForTimeout(250);
      const rv = await p.evaluate(() => { const b = document.querySelector('#rList [data-act="review-all"]'); if (!b) return null; const r = b.getBoundingClientRect(), i = b.querySelector("svg.i").getBoundingClientRect(), bw = parseFloat(getComputedStyle(b).borderTopWidth);
        return { top: +(i.top - r.top - bw).toFixed(1), bottom: +(r.bottom - bw - i.bottom).toFixed(1), h: +r.height.toFixed(1), ic: +i.height.toFixed(1) }; });
      check(`Ôn tập ${width}px: hình trong nút Ôn tất cả có chỗ thở trên dưới đều nhau (≥ 4 px tới viền nút), không sát viền`, !!rv && rv.top >= 4 && rv.bottom >= 4 && Math.abs(rv.top - rv.bottom) <= 1, JSON.stringify(rv));
    }
    await tab(p, "agenda"); await p.waitForTimeout(250);
    // hai nút đầu trang Lịch: viên thuốc trắng, chữ một dòng canh giữa. Có bảng hình: mỗi nút có một bé núp sau lưng, ló người lên ở giữa mép trên (hai bé ló cao bằng nhau);
    // nút thật trong suốt, viên thuốc là .act-shape::after vẽ đè lên phần hình nằm trong nút, nên viền nút chạy liền một nét phía trước bé. Không có bảng hình: nút thường, nét vẽ nhỏ bên trái.
    const at = await p.evaluate(() => { const row = document.querySelector("#v-agenda .act-row"); if (!row) return null; const rr = row.getBoundingClientRect(), strip = document.querySelector("#aStrip").getBoundingClientRect(), pics = document.documentElement.dataset.ic !== "svg", NONE = "rgba(0, 0, 0, 0)";
      return { left: +rr.left.toFixed(1), right: +rr.right.toFixed(1), stripBottom: +strip.bottom.toFixed(1), wide: window.__wide(), pics, items: [...row.querySelectorAll(".btn.act-chip")].map((b) => { const r = b.getBoundingClientRect(), cs = getComputedStyle(b), bw = parseFloat(cs.borderTopWidth), sh = b.querySelector(".act-shape"), sv = b.querySelector("svg.i"), i = sv.getBoundingClientRect(), t = b.querySelector(".act-t"), rg = document.createRange(); rg.selectNodeContents(t); const tr = rg.getBoundingClientRect(), lh = parseFloat(getComputedStyle(t).lineHeight);
        const pl = pics ? getComputedStyle(sh, "::after") : cs, pbw = parseFloat(pl.borderTopWidth), sr = sh.getBoundingClientRect(), isPic = (e) => !!e && (e === sv || sv.contains(e)), mx = (i.left + i.right) / 2, up = r.top - i.top;
        // phần ló lên (trên mép nút): bấm vào là trúng hình. Phần nằm sau nút (ngay dưới mép trên của nút): bấm vào là trúng nút chứ không trúng hình
        const seen = [.12, .5, .88].every((f) => isPic(document.elementFromPoint(mx, i.top + up * f))), below = document.elementFromPoint(mx, r.top + Math.min(8, (i.bottom - r.top) / 2)), covered = !!below && !isPic(below) && b.contains(below);
        return { act: b.dataset.act, x: +r.left.toFixed(1), y: +r.top.toFixed(1), right: +r.right.toFixed(1), bottom: +r.bottom.toFixed(1), h: +r.height.toFixed(1), pill: parseFloat(pl.borderTopLeftRadius) >= r.height / 2 && pl.borderImageSource === "none", bg: pl.backgroundColor, line: pbw >= 1 && pbw <= 1.6 && pl.borderTopColor !== NONE && pl.boxShadow !== "none",
          disp: getComputedStyle(sh).display, bare: cs.backgroundColor === NONE && bw === 0 && cs.boxShadow === "none", same: !pics || Math.max(Math.abs(sr.left - r.left), Math.abs(sr.top - r.top), Math.abs(sr.right - r.right), Math.abs(sr.bottom - r.bottom)) <= .05, ring: pics ? getComputedStyle(sh, "::before").content : "",
          clip: cs.overflow, ic: +i.width.toFixed(1), icSq: Math.abs(i.width - i.height) <= .5, icTop: +i.top.toFixed(1), up: +up.toFixed(1), hid: +(i.bottom - r.top).toFixed(1), foot: +(r.bottom - pbw - i.bottom).toFixed(1), mid: +(mx - (r.left + r.right) / 2).toFixed(1), artL: +(i.left + i.width * .14 - (r.left + r.height / 2)).toFixed(1), artR: +(r.right - r.height / 2 - (i.left + i.width * .86)).toFixed(1), seen, covered,
          icMidY: +((i.top + i.bottom) / 2 - (r.top + r.bottom) / 2).toFixed(1), icToText: +(tr.left - i.right).toFixed(1), lines: Math.round(tr.height / lh), txLeft: +(tr.left - r.left - pbw).toFixed(1), txRight: +(r.right - pbw - tr.right).toFixed(1), fits: t.scrollWidth <= t.clientWidth && tr.left >= r.left + pbw - .5 && tr.right <= r.right - pbw + .5 }; }) }; });
    { const it = at ? at.items : [], oneRow = width >= (at && at.pics ? 320 : 340), ok = (v, lo, hi) => v >= lo && v <= hi, near = (a, b) => Math.abs(a - b) <= .6; // có hình: bé đứng sau nút, chữ không phải nhường chỗ nên hai nút chung hàng ở mọi cỡ màn; nét vẽ dự phòng nằm trong nút nên dưới 340 px thì nút thứ hai xuống hàng
      check(`Lịch ${width}px: Đồng bộ Moodle và Lập kế hoạch là hai nút viên thuốc trắng có viền và bóng đáy, cao bằng nhau, chữ một dòng nằm gọn trong nút, trang không tràn ngang`, it.length === 2 && it[0].act === "moodle" && it[1].act === "plan" && it[0].h === it[1].h && at.wide <= 0 && it.every((x) => x.pill && x.bg === "rgb(255, 252, 253)" && x.line && x.same && x.lines === 1 && x.fits && x.txRight >= 9), JSON.stringify(at));
      if (at && at.pics) {
        check(`Lịch ${width}px: mỗi nút có một bé núp sau lưng, ló người lên ở giữa mép trên: hai bé ló cao bằng nhau (ít nhất 40 px), phần ló ra không bị che hay cắt và nằm trên đoạn thẳng của mép nút, phần còn lại nằm gọn sau nút`, it.length === 2 && Math.abs(it[0].up - it[1].up) <= .5 && it.every((x) => x.icSq && x.ic >= 64 && x.up >= 40 && x.hid >= 14 && x.foot >= 0 && Math.abs(x.mid) <= 1 && x.artL >= 0 && x.artR >= 0 && x.clip === "visible" && x.seen), JSON.stringify(at));
        check(`Lịch ${width}px: nút vẫn là viên thuốc nguyên vẹn: viên thuốc vẽ đè lên phần hình nằm trong nút (bấm vào đó là trúng nút, không trúng hình), không còn lớp viền nào ôm quanh hình, chữ canh giữa nút`, it.length === 2 && it.every((x) => x.disp === "block" && x.bare && x.covered && x.ring === "none" && Math.abs(x.txLeft - x.txRight) <= 1.5), JSON.stringify(at));
      } else check(`Lịch ${width}px: bảng hình không tải được thì mỗi nút là nút viên thuốc thường, nét vẽ nhỏ bên trái nằm gọn giữa chiều cao nút, không đè lên chữ`, it.length === 2 && it.every((x) => x.disp === "contents" && !x.bare && x.icSq && ok(x.ic, 16, 22) && x.up < 0 && Math.abs(x.icMidY) <= 1 && x.icToText >= 5), JSON.stringify(at));
      check(`Lịch ${width}px: hai nút ${oneRow ? "chung một hàng, phủ kín bề ngang, cách nhau 6–8 px" : "xếp hai hàng (màn quá hẹp), mỗi nút trải hết bề ngang"}; hình ló lên không chạm dải ngày phía trên${oneRow ? "" : " và không chạm nút hàng trên"}`, it.length === 2 && near(it[0].x, at.left) && near(it[1].right, at.right) && it[0].icTop >= at.stripBottom + 5 && (oneRow ? near(it[0].y, it[1].y) && ok(it[1].x - it[0].right, 5.9, 8.1) : near(it[1].x, at.left) && near(it[0].right, at.right) && it[1].y >= it[0].bottom + 5.9 && it[1].icTop >= it[0].bottom + 5), JSON.stringify(at)); }
    if (width === 390) {
      const g = await p.evaluate(() => { const d = document.querySelector("#v-agenda details.card:not([open])"); if (!d) return null; const r = d.getBoundingClientRect(), q = d.querySelector("summary").getBoundingClientRect(); return { top: +(q.top - r.top).toFixed(1), bottom: +(r.bottom - q.bottom).toFixed(1) }; });
      check("Lịch: thẻ gập “Đã qua” lúc đang gập có lề trên và lề dưới bằng nhau (không dư khoảng trống)", !!g && Math.abs(g.top - g.bottom) <= 2, JSON.stringify(g));
      const nat = await p.evaluate(() => { let tint = false; for (const sh of document.styleSheets) { let rs; try { rs = sh.cssRules; } catch (e) { continue; } for (const r of rs) if (/calendar-picker-indicator/.test(r.selectorText || "") && /sepia/.test(r.style.filter)) tint = true; }
        return { tint, sel: getComputedStyle(document.body, "::selection").backgroundColor, accent: getComputedStyle(document.documentElement).accentColor }; });
      check("Giao diện: phần do trình duyệt tự vẽ cũng theo tông hồng (vùng chữ bôi chọn màu hồng, ô đánh dấu hồng đậm, nút chọn giờ / ngày nhuộm nâu ca cao thay cho màu đen)", nat.tint && nat.sel === "rgb(255, 208, 220)" && nat.accent === "rgb(173, 42, 90)", JSON.stringify(nat));
    }
    await p.click('#v-agenda [data-act="add-event"]'); await p.waitForTimeout(350);
    const ae = await box();
    check(`Thêm mốc ${width}px: ô ngày và ô giờ ${dateStack ? "xếp dọc" : "đứng cạnh nhau"}, đủ rộng cho ngày / giờ kèm nút chọn (không cắt chữ)`, ae.length === 2 && (ae[1].top >= ae[0].bottom) === dateStack && ae[0].w >= 148 && ae[1].w >= ae[1].natural - 2, JSON.stringify(ae));
    check(`Biểu mẫu ${width}px: không tràn ngang`, (await overflow(p)) <= 0);
    await p.close();
  }
  // bé núp sau nút, đo trên ảnh chụp thật ở mật độ 3× (như màn điện thoại): 393 px và 360 px
  if (PIC) for (const width of [393, 360]) {
    const p = await open({ seed: true, width, dsf: 3 });
    await tab(p, "agenda"); await p.waitForTimeout(350);
    const pp = await peekProbe(p, 3).catch((e) => ({ err: String(e).slice(0, 300) })), ok = Array.isArray(pp) && pp.length === 2;
    check(`Lịch ${width}px (đo trên ảnh chụp, mật độ 3×): viền trên của mỗi nút liền một nét suốt chiều ngang, chạy phía trước bé chứ không bị hình che hay làm đứt`, ok && pp.every((x) => x.seg >= 100 && x.edge >= .97), JSON.stringify(pp));
    check(`Lịch ${width}px (đo trên ảnh chụp): ngay dưới viền, trong nút, chỉ có nền nút: không lộ phần thân của bé nằm sau nút`, ok && pp.every((x) => x.un >= 1500 && x.under >= .985), JSON.stringify(pp));
    check(`Lịch ${width}px (đo trên ảnh chụp): phía trên nút thấy rõ bé, từ đỉnh đầu (không bị cắt) xuống tới sát mép nút (không lơ lửng phía trên nút)`, ok && pp.every((x) => x.vh >= 120 && x.dark >= 1500 && x.top >= 150 && x.flush >= 150), JSON.stringify(pp));
    await p.close();
  }
}

// ---------- 21. Câu trả lời của Claude: nội dung rộng không làm khung nở, khối chờ rõ ràng, giữ chỗ đang đọc ----------
// Lỗi từng gặp trên iPhone: một dòng mã dài trong câu trả lời làm thẻ trắng rộng hơn màn hình, cả trang trượt ngang, thanh trên và ô nhập lệch sang một bên;
// và trong lúc chờ (app điện thoại có khi trả cả câu trả lời một lượt sau vài chục giây) thẻ trả lời trông như trống trơn.
async function sec21() {
  const CODE = "```python\ncarres_pairs = [x ** 2 for x in range(10) if x % 2 == 0]  # compréhension avec filtre\n```";
  const TABLE = "| Thao tác | Cú pháp | Kết quả | Có sửa tại chỗ không | Ghi chú thêm |\n|---|---|---|---|---|\n| Thêm cuối | `l.append(x)` | `None` | Có | `l = l.append(x)` là bẫy |";
  const FORM = "S_n = \\sum_{k=0}^{n} \\left( a_k \\cos(k\\omega t) + b_k \\sin(k\\omega t) \\right) + \\frac{1}{T}\\int_0^T f(t)\\,e^{-j 2\\pi n t / T}\\,dt + \\varepsilon_n(t)";
  const LONGW = "https://moodle.example/mod/resource/view.php?id=123456&redirect=1&une_variable_avec_un_nom_vraiment_tres_long=1 và `une_variable_avec_un_nom_vraiment_tres_tres_long_pour_voir_si_ca_deborde_ou_pas`";
  const HEAD = "## Danh sách bị bóc phốt\n\n**Trà đây**: cô Danh sách dễ tính cực, đổi người ở vị trí nào cũng được.\n\n";
  // [câu trả lời, khối phải tự cuộn ngang bên trong thẻ (null: không có khối nào, chữ phải tự ngắt dòng)]
  const KINDS = {
    "dòng mã dài": [HEAD + CODE + "\n\nHết.", "pre"],
    "bảng nhiều cột": [HEAD + TABLE + "\n\nHết.", "table"],
    "công thức dài đứng riêng": [HEAD + `$$${FORM}$$\n\nHết.`, 'mjx-container[display="true"]'],
    "công thức dài nằm giữa dòng chữ": [HEAD + `Ta có $${FORM}$ nên xong.`, "mjx-container.mjx-wide"],
    "đường dẫn và tên biến dính liền": [HEAD + `Xem ${LONGW}.`, null],
  };
  const WIDE = `\n\n**Bằng chứng**:\n\n${CODE}\n\n${TABLE}\n\n$$${FORM}$$\n\nTa có $${FORM}$ nên xong. Xem ${LONGW}.`;
  const INLINE = ` Ta có $${FORM}$ nên xong. Xem ${LONGW}.`;
  const LONG = "## Danh sách bị bóc phốt: cô nàng dễ tính cho sửa lung tung\n\n**Trà đây**: cô Danh sách là họ hàng của cô Chuỗi (chaîne), cũng xếp hàng theo thứ tự. Nhưng khác với cô Chuỗi lạnh lùng, cô này dễ tính cực: đổi người ở vị trí nào cũng được, muốn thêm người vào cuối hàng (`append`) cũng được.\n\n**Bằng chứng**: một danh sách (liste, kiểu `list`) là một dãy phần tử có thứ tự, truy cập theo chỉ số (indice) từ 0 [p. 2]. Công thức: $u_n = u_0 + n r$ và\n\n$$S_n = \\sum_{k=0}^{n} u_k = \\frac{(n+1)(u_0+u_n)}{2}$$\n\n- Ý một: thêm cuối\n- Ý hai: sửa tại chỗ\n- Ý ba: cắt lát\n\n> **Chốt**: hai cái tên cùng chỉ một danh sách.\n\nTới lượt bạn: kể lại drama này bằng lời của bạn nhé?";
  // đo một ô chữ có định dạng (.md): trang có tràn không, ô có nằm gọn trong khung chứa không, có khung bao nào bị đẩy cuộn ngang không,
  // khối rộng (mã, bảng, công thức) có nằm trong ô không, chữ thường và công thức trong dòng có lòi ra ngoài không
  const geom = (p, sel) => p.evaluate((sel) => {
    const all = [...document.querySelectorAll(sel)], md = all[all.length - 1]; if (!md) return null;
    const de = document.documentElement, r = md.getBoundingClientRect(), par = md.parentElement.getBoundingClientRect();
    const name = (el) => (el.id ? "#" + el.id : el.tagName.toLowerCase() + (typeof el.className === "string" && el.className.trim() ? "." + el.className.trim().split(/\s+/)[0] : ""));
    const anc = []; for (let a = md.parentElement; a && a !== document.body; a = a.parentElement) { const d = a.scrollWidth - a.clientWidth; if (d > 1 && getComputedStyle(a).display !== "inline") anc.push(name(a) + ":" + d); }
    const blocks = [...md.querySelectorAll('pre, table, mjx-container[display="true"], mjx-container.mjx-wide')].map((b) => { const q = b.getBoundingClientRect(); return { t: name(b), in: q.left >= r.left - .6 && q.right <= r.right + .6, scroll: b.scrollWidth - b.clientWidth, ox: getComputedStyle(b).overflowX }; });
    const textOut = [], tw = document.createTreeWalker(md, NodeFilter.SHOW_TEXT), rg = document.createRange();
    for (let n = tw.nextNode(); n; n = tw.nextNode()) { if (!n.textContent.trim() || n.parentElement.closest("pre, table, mjx-container")) continue; rg.selectNodeContents(n); for (const q of rg.getClientRects()) if (q.width && (q.right > r.right + 1 || q.left < r.left - 1)) { textOut.push(n.textContent.trim().slice(0, 24)); break; } }
    const inlOut = [...md.querySelectorAll('mjx-container:not([display="true"]):not(.mjx-wide)')].filter((m) => { if (m.closest("table")) return false; const q = m.getBoundingClientRect(); return q.right > r.right + 1 || q.left < r.left - 1; }).length;
    return { over: window.__wide(), sx: Math.round(scrollX), md: [Math.round(r.left), Math.round(r.right), Math.round(r.width)], inPar: r.left >= par.left - .6 && r.right <= par.right + .6, anc, blocks, textOut: textOut.slice(0, 4), inlOut, mjx: md.querySelectorAll("mjx-container").length };
  }, sel);
  const fine = (g, min = 150) => !!g && g.over <= 0 && g.sx === 0 && g.inPar && !g.anc.length && !g.textOut.length && !g.inlOut && g.blocks.every((b) => b.in) && g.md[2] >= min;
  const put = async (p, path, data) => { await p.evaluate(([path, data]) => window.__remote(path, data), [path, data]); await p.reload({ waitUntil: "load" }); await p.waitForTimeout(700); await catReady(p); };
  const openChat = async (o = {}, turns = null) => {
    const p = await open({ seed: true, ...o });
    if (turns) await put(p, "data/users/u1/chat-c1", { turns });
    await tab(p, "study"); await p.click(".course-card"); await p.waitForTimeout(350);
    return p;
  };
  const ask = async (p, q = "Kể về danh sách đi") => { await p.fill("#chatIn", q); await p.click("#sendBtn"); };
  const idle = (p) => p.waitForSelector("#sendBtn:not([hidden])", { timeout: 20000 });
  const lastA = "#thread .msg.a:last-child .md";
  // vị trí thẻ trả lời cuối so với thanh trên và ô nhập
  const place = (p) => p.evaluate(() => {
    const a = [...document.querySelectorAll("#thread .msg.a")].pop(), r = a.getBoundingClientRect(), t = document.querySelector("#v-course .topbar").getBoundingClientRect(), c = document.querySelector("#v-course .composer").getBoundingClientRect(), h = a.querySelector(".md h2")?.getBoundingClientRect(), de = document.documentElement, sg = document.querySelector("#suggest");
    return { top: Math.round(r.top), bottom: Math.round(r.bottom), tall: r.height > c.top - t.bottom, tb: Math.round(t.bottom), tt: Math.round(t.top), tl: Math.round(t.left), tw: Math.round(t.width), ct: Math.round(c.top), cb: Math.round(c.bottom), cl: Math.round(c.left), cw: Math.round(c.width), iw: innerWidth, ih: innerHeight,
      h2: h ? [Math.round(h.top), Math.round(h.bottom)] : null, y: Math.round(scrollY), end: Math.round(de.scrollHeight - innerHeight), sx: Math.round(scrollX), sg: !sg.hidden && sg.getBoundingClientRect().bottom <= innerHeight + 1, wait: !!a.querySelector(".wait"), text: a.querySelector(".md").innerText.trim().length };
  });
  const SMALL = [{ role: "user", content: "Bonjour" }, { role: "assistant", content: "Salut ! **Prêt** ?" }];
  const MANY = Array.from({ length: 5 }, (_, i) => [{ role: "user", content: `Câu hỏi số ${i + 1} về danh sách` }, { role: "assistant", content: `**Trà đây** số ${i + 1}: cô Danh sách cho sửa tại chỗ, cô Chuỗi thì không. Nhớ nhé, chỉ số bắt đầu từ 0.` }]).flat();

  // PART=A,C… (kèm ONLY=21): chỉ chạy vài phần của mục này cho nhanh; không đặt thì chạy cả bảy phần
  const part = (x) => !process.env.PART || process.env.PART.split(",").includes(x);

  // --- A. Trang trò chuyện: từng loại nội dung không ngắt dòng được ---
  if (part("A")) {
    for (const [label, [answer, wideSel]] of Object.entries(KINDS)) {
      const p = await openChat({ width: 393, cfg: { answer } });
      await ask(p); await idle(p); await p.waitForTimeout(900);
      const g = await geom(p, lastA), b = await place(p);
      check(`Trò chuyện 393px, câu trả lời có ${label}: trang không tràn ngang, thẻ trả lời nằm gọn trong màn, thanh trên và ô nhập vẫn phủ hết bề ngang`, fine(g) && g.md[0] >= 15 && g.md[1] <= 378 && b.iw === 393 && b.tl === 0 && b.tw === b.iw && b.cl === 0 && b.cw === b.iw, JSON.stringify({ g, b }));
      if (wideSel) {
        const sc = await p.$$eval(`${lastA} ${wideSel}`, (els) => els.map((e) => { const room = e.scrollWidth - e.clientWidth; e.scrollLeft = 60; const moved = e.scrollLeft; e.scrollLeft = 0; return { room, ox: getComputedStyle(e).overflowX, moved }; }));
        check(`Trò chuyện 393px, ${label}: phần rộng hơn thẻ tự cuộn ngang ngay bên trong thẻ (kéo ngang xem tiếp được)`, sc.length >= 1 && sc.every((s) => s.room > 20 && s.ox === "auto" && s.moved >= 50), JSON.stringify(sc));
      } else {
        check(`Trò chuyện 393px, ${label}: chữ tự ngắt xuống dòng, không cần cuộn ngang ở đâu cả`, g.blocks.every((x) => x.scroll <= 1) && (await p.$eval(lastA, (e) => e.scrollWidth - e.clientWidth)) <= 1, JSON.stringify(g));
      }
      if (label === "dòng mã dài") { const sp = await spill(p, "#v-course *"); check("Chữ trò chuyện khi câu trả lời có dòng mã dài: không tràn khỏi khung, không bị cắt", !sp.length, sp.join(" ; ")); }
      await p.close();
    }
    {
      const p = await openChat({ width: 320, height: 640, cfg: { answer: HEAD.trim() + WIDE } });
      await ask(p); await idle(p); await p.waitForTimeout(900);
      const g = await geom(p, lastA), b = await place(p);
      check("Trò chuyện 320px, câu trả lời có đủ mã dài, bảng rộng, công thức dài, chữ dính liền: trang không tràn ngang, mọi khối nằm trong thẻ", fine(g, 120) && g.blocks.length >= 4 && b.iw === 320 && b.tl === 0 && b.tw === b.iw && b.cw === b.iw, JSON.stringify({ g, b }));
      await p.close();
    }
    // lịch sử cũ (dựng lại cả cuộc trò chuyện khi mở môn học)
    {
      const p = await openChat({ width: 393 }, [{ role: "user", content: "Bonjour" }, { role: "assistant", content: "## Chuyện cũ" + WIDE }, { role: "user", content: "Encore" }, { role: "assistant", content: "Câu trả lời thứ hai." + INLINE }]);
      await p.waitForTimeout(900);
      const n = await p.$$eval("#thread .msg.a .md", (a) => a.length), gs = [];
      for (let i = 0; i < n; i++) { await p.evaluate((i) => document.querySelectorAll("#thread .msg.a .md").forEach((e, j) => e.toggleAttribute("data-probe", j === i)), i); gs.push(await geom(p, "#thread .md[data-probe]")); }
      check("Trò chuyện: mở lại cuộc trò chuyện cũ có nội dung rộng thì trang cũng không tràn ngang, công thức dài giữa dòng thành khối tự cuộn", n === 2 && gs.every((g) => fine(g)) && gs[1].blocks.some((x) => /mjx-container/.test(x.t) && x.scroll > 20), JSON.stringify(gs));
      await p.close();
    }
  }

  // --- B. Các chỗ khác cũng hiện chữ có định dạng của Claude ---
  if (part("B")) {
    {
      const p = await open({ width: 393, seed: true });
      const today = await p.evaluate(() => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(new Date()));
      await put(p, "data/users/u1/deck-francais", { cards: [{ id: "k1", front: "Giải thích `une_variable_avec_un_nom_vraiment_tres_tres_long_pour_voir_si_ca_deborde` và $" + FORM + "$", back: "**je ne comprends pas**" + WIDE, mnemonic: "sandwich." + INLINE, ef: 2.5, interval: 0, reps: 0, lapses: 0, due: today }] });
      await tab(p, "review"); await p.click('#rList [data-act="review-all"]'); await p.waitForTimeout(900);
      const f = await geom(p, "#sFront");
      check("Thẻ nhớ, mặt trước có tên biến dài và công thức dài: trang không tràn ngang, chữ nằm trong thẻ", fine(f), JSON.stringify(f));
      await p.click("#flash"); await p.waitForTimeout(900);
      const bk = await geom(p, "#sBack"), mn = await geom(p, "#sMnemo .md");
      check("Thẻ nhớ, mặt sau có mã dài, bảng rộng, công thức dài: trang không tràn ngang, mọi khối nằm trong thẻ", fine(bk) && bk.blocks.length >= 4, JSON.stringify(bk));
      check("Thẻ nhớ, ô mẹo nhớ có công thức dài và chữ dính liền: nằm gọn trong ô vàng, chữ vẫn đủ rộng để đọc", fine(mn, 180) && mn.blocks.some((x) => x.scroll > 20), JSON.stringify(mn));
      { const sp = await spill(p, "#v-session *"); check("Chữ thẻ nhớ có nội dung rộng: không tràn khỏi khung, không bị cắt", !sp.length, sp.join(" ; ")); }
      await p.close();
    }
    {
      const p = await open({ width: 393, seed: true, cfg: { wideMd: WIDE } });
      await tab(p, "study"); await p.click('#sdSeg [data-sseg="exams"]'); await p.click('#sList [data-act="add-exam"]');
      await p.setInputFiles("#aeF", { name: "partiel-2024.txt", mimeType: "text/plain", buffer: Buffer.from("Exercice 1. Diviseur de tension\nExercice 2. Circuit RC") });
      await p.click("#aeGo"); await p.waitForTimeout(600);
      await p.click('#sList [data-act="ex-pick"]'); await p.click('#sheetRoot [data-act="ex-go"][data-n="0"]');
      await p.waitForSelector("#drStatement", { timeout: 6000 }); await p.waitForTimeout(900);
      const st = await geom(p, "#drStatement");
      check("Luyện đề, đề bài có nội dung rộng: trang không tràn ngang, mọi khối nằm trong thẻ", fine(st) && st.blocks.length >= 4, JSON.stringify(st));
      await p.fill("#drAns", "U2 = E R2/(R1+R2) = 6"); await p.click("#drSubmit"); await p.waitForSelector("#drModel", { timeout: 6000 }); await p.waitForTimeout(900);
      const mo = await geom(p, "#drModel");
      check("Luyện đề, bài mẫu (khối gập mở) có nội dung rộng: trang không tràn ngang, mọi khối nằm trong thẻ", fine(mo) && mo.blocks.length >= 4, JSON.stringify(mo));
      await p.close();
    }
    for (const [label, sel, go] of [["Kế hoạch ôn thi", "#planOut", async (p) => { await tab(p, "agenda"); await p.click('[data-act="plan"]'); }], ["Hướng dẫn làm việc", "#gdOut", (p) => p.click('#hNow [data-act="ev-guide"]')]]) {
      const p = await open({ width: 393, seed: true, cfg: { answer: "## " + label + WIDE } });
      await go(p); await p.waitForSelector(`${sel} pre`, { timeout: 8000 }); await p.waitForTimeout(2200);
      const g = await geom(p, sel);
      check(`${label} có nội dung rộng: bảng trượt không bị đẩy cuộn ngang, mọi khối nằm trong bảng`, fine(g) && g.blocks.length >= 4, JSON.stringify(g));
      await p.close();
    }
    {
      const p = await open({ width: 393, seed: true, cfg: { wideMd: WIDE } });
      await tab(p, "inbox"); await p.click('#iSeg button[data-seg="check"]');
      await p.fill("#ckText", "TD reporté jeudi"); await p.click("#ckGo"); await p.waitForSelector("#ckOut .card .tag", { timeout: 6000 }); await p.waitForTimeout(900);
      const g = await geom(p, "#ckOut .md");
      check("Kiểm tra tin, phần tóm tắt có nội dung rộng: trang không tràn ngang, mọi khối nằm trong thẻ", fine(g) && g.blocks.length >= 4, JSON.stringify(g));
      await p.close();
    }
  }

  // --- C. Khối chờ câu trả lời ---
  if (part("C")) {
    {
      const p = await openChat({ width: 393, height: 746, cfg: { think: 60000 } });
      // gửi mà không để nút gửi nhận tiêu điểm: trên iPhone, chạm vào nút không lấy tiêu điểm khỏi ô nhập, nên app không tự cất thì bàn phím vẫn nổi
      await p.fill("#chatIn", "Kể về danh sách đi"); await p.focus("#chatIn"); await p.evaluate(() => document.querySelector("#sendBtn").click()); await p.waitForTimeout(250);
      const w = await p.evaluate(() => {
        const a = [...document.querySelectorAll("#thread .msg.a")].pop(), md = a.querySelector(".md"), w = md.querySelector(".wait"), r = a.getBoundingClientRect(), c = document.querySelector("#v-course .composer").getBoundingClientRect(), u = [...document.querySelectorAll("#thread .msg.u")].pop().getBoundingClientRect(), t = document.querySelector("#v-course .topbar").getBoundingClientRect(), lab = w?.querySelector(".wait-t");
        const rgb = (c) => (c.match(/[\d.]+/g) || []).map(Number), wr = w?.getBoundingClientRect(), cs = getComputedStyle(md);
        return { has: !!w, role: w?.querySelector(".typing")?.getAttribute("role"), label: lab?.textContent, fs: lab ? parseFloat(getComputedStyle(lab).fontSize) : 0, fw: lab ? +getComputedStyle(lab).fontWeight : 0, secs: w?.querySelector(".wait-s")?.textContent,
          dots: w ? [...w.querySelectorAll(".typing > i")].map((i) => Math.round(i.getBoundingClientRect().width)) : [], bars: w ? w.querySelectorAll(".wait-sk, .wait-sk i").length : -1,
          bg: w ? rgb(getComputedStyle(w).backgroundColor) : [], box: wr ? [Math.round(wr.width), Math.round(wr.height)] : [], hostBg: rgb(cs.backgroundColor), hostBorder: parseFloat(cs.borderTopWidth) + parseFloat(cs.borderLeftWidth), hostPad: parseFloat(cs.paddingTop) + parseFloat(cs.paddingLeft), hostImg: cs.borderImageSource, tw: Math.round(document.querySelector("#thread").getBoundingClientRect().width),
          h: Math.round(md.getBoundingClientRect().height), inView: r.bottom <= c.top + 1 && u.top >= t.bottom - 1, focus: document.activeElement?.id || "", val: document.querySelector("#chatIn").value, stop: !document.querySelector("#stopBtn").hidden, sx: Math.round(scrollX) };
      });
      // màu có sắc (không phải trắng hay gần trắng): kênh thấp nhất phải dưới 235; nền trong suốt: alpha = 0
      const tinted = (c) => c.length >= 3 && (c[3] === undefined || c[3] > .9) && Math.min(c[0], c[1], c[2]) < 235, clear = (c) => c.length === 4 && c[3] === 0;
      check("Trò chuyện: vừa gửi là hiện bong bóng chờ gọn, có màu (ba chấm, dòng 'đang pha trà…' chữ đậm); chỗ câu trả lời không còn thẻ trắng nào, cũng không còn vạch giả chữ", w.has && w.role === "status" && w.label === "đang pha trà…" && w.dots.length === 3 && w.dots.every((d) => d >= 8) && w.fs >= 14 && w.fw >= 700 && w.bars === 0 && w.secs === ""
        && tinted(w.bg) && clear(w.hostBg) && w.hostBorder === 0 && w.hostPad === 0 && w.hostImg === "none" && w.box[1] >= 36 && w.box[1] <= 52 && w.box[0] >= 120 && w.box[0] <= w.tw * .7 && w.h <= 56, JSON.stringify(w));
      check("Trò chuyện: câu vừa hỏi và khối chờ nằm trọn trong màn hình, không bị thanh trên hay ô nhập che, trang không lệch ngang", w.inView && w.sx === 0, JSON.stringify(w));
      check("Trò chuyện (màn cảm ứng): gửi xong thì ô nhập thôi được chọn để bàn phím hạ xuống, ô nhập trống, hiện nút dừng", w.focus !== "chatIn" && w.val === "" && w.stop, JSON.stringify(w));
      const seen = [];
      for (const ms of [5000, 7000, 9000]) { await p.clock.fastForward(ms); await p.waitForTimeout(200); seen.push(await p.evaluate(() => { const w = document.querySelector("#thread .wait"); return [w?.querySelector(".wait-t")?.textContent || "", w?.querySelector(".wait-s")?.textContent || ""]; })); }
      check("Trò chuyện: chờ lâu thì dòng trạng thái đổi dần (lật trang đang chọn, gom chuyện, sắp kể) và có số giây đã chờ", seen[0][0] === "đang lật trang 1–20…" && /^[5-6] giây$/.test(seen[0][1]) && seen[1][0] === "đang gom chuyện cho thật juicy…" && /^1[2-3] giây$/.test(seen[1][1]) && seen[2][0] === "chuyện hơi dài, sắp kể rồi…" && /^2[1-3] giây$/.test(seen[2][1]), JSON.stringify(seen));
      { const sp = await spill(p, "#v-course *"); check("Chữ khối chờ (dòng trạng thái dài nhất kèm số giây): không tràn khỏi thẻ, không bị cắt", !sp.length, sp.join(" ; ")); }
      await p.click("#stopBtn"); await p.waitForTimeout(350);
      const after = await p.evaluate(() => { const md = [...document.querySelectorAll("#thread .msg.a .md")].pop(); return { wait: !!md.querySelector(".wait"), text: md.innerText.trim(), send: !document.querySelector("#sendBtn").hidden }; });
      check("Trò chuyện: bấm dừng khi đang chờ thì khối chờ biến mất, thẻ ghi 'Đã dừng.', nút gửi trở lại", !after.wait && after.text === "Đã dừng." && after.send, JSON.stringify(after));
      await p.close();
    }
    {
      // máy tính (có chuột, gõ Enter để gửi): không cất bàn phím, vẫn gõ tiếp được
      const p = await openChat({ width: 900, height: 800, mobile: false, cfg: { think: 60000 } });
      await p.fill("#chatIn", "Kể về danh sách đi"); await p.press("#chatIn", "Enter"); await p.waitForTimeout(250);
      const d = await p.evaluate(() => ({ focus: document.activeElement?.id || "", wait: !!document.querySelector("#thread .wait") }));
      check("Trò chuyện (máy tính): gõ Enter gửi xong thì ô nhập vẫn được chọn để gõ tiếp, khối chờ hiện ra", d.focus === "chatIn" && d.wait, JSON.stringify(d));
      await p.close();
    }
    {
      // mẩu đầu của câu trả lời mới chỉ có ký hiệu mở khối mã: dựng ra một khối rỗng, chưa có chữ nào để đọc
      const p = await openChat({ width: 393, height: 746, cfg: { think: 200, gap: 1200, parts: ["```python\n", "x = [1, 2, 3]\n```\n\nXong rồi nhé."] } });
      await ask(p); await p.waitForTimeout(2000);
      const a1 = await p.evaluate(() => { const md = [...document.querySelectorAll("#thread .msg.a .md")].pop(); return { wait: !!md.querySelector(".wait"), pre: !!md.querySelector("pre"), calls: window.__calls.filter((c) => c.kind === "sample").length }; });
      check("Trò chuyện: mẩu đầu của câu trả lời chưa có chữ nào (mới mở khối mã) thì vẫn giữ khối chờ, không thay bằng một thẻ rỗng", a1.wait && !a1.pre && a1.calls === 1, JSON.stringify(a1));
      await idle(p); await p.waitForTimeout(300);
      const a2 = await p.evaluate(() => { const md = [...document.querySelectorAll("#thread .msg.a .md")].pop(); return { wait: !!md.querySelector(".wait"), pre: md.querySelector("pre")?.textContent || "", text: md.innerText }; });
      check("Trò chuyện: có chữ thật thì khối chờ nhường chỗ cho câu trả lời", !a2.wait && /x = \[1, 2, 3\]/.test(a2.pre) && /Xong rồi nhé/.test(a2.text), JSON.stringify(a2));
      await p.close();
    }
  }

  // --- D. Giữ chỗ đang đọc ---
  if (part("D")) {
    {
      // app chưa phát chữ dần: cả câu trả lời dài hiện ra một lượt
      const p = await openChat({ width: 393, height: 746, cfg: { answer: LONG, think: 500, oneShot: true } });
      await ask(p); await idle(p); await p.waitForTimeout(900);
      const s = await place(p);
      check("Trò chuyện: câu trả lời dài hiện ra một lượt thì trang dừng ở đầu câu trả lời, ngay dưới thanh trên (đọc từ đầu), không nhảy xuống cuối bài", s.tall && s.top >= s.tb && s.top <= s.tb + 24 && !!s.h2 && s.h2[0] >= s.tb && s.h2[1] < s.ct && s.y < s.end - 40 && s.sx === 0, JSON.stringify(s));
      check("Trò chuyện: sau khi trang cuộn, thanh trên vẫn dính mép trên và ô nhập vẫn dính mép dưới màn hình", s.tt === 0 && s.cb === s.ih && s.tl === 0 && s.cl === 0, JSON.stringify(s));
      await p.close();
    }
    {
      // chữ chạy ra dần: bám theo cho tới khi đầu thẻ chạm thanh trên rồi đứng yên
      const p = await openChat({ width: 393, height: 746, cfg: { answer: LONG, think: 200 } });
      await ask(p);
      let minTop = 1e9, maxY = 0, n = 0;
      for (const t0 = Date.now(); Date.now() - t0 < 12000;) { const s = await p.evaluate(() => { const a = [...document.querySelectorAll("#thread .msg.a")].pop(), w = a.querySelector(".wait"); return { top: a.getBoundingClientRect().top, y: scrollY, busy: !document.querySelector("#stopBtn").hidden, wait: !!w }; }); if (!s.wait) { minTop = Math.min(minTop, s.top); n++; } maxY = Math.max(maxY, s.y); if (!s.busy) break; await p.waitForTimeout(30); }
      await p.waitForTimeout(900);
      const s = await place(p);
      check("Trò chuyện: chữ chạy ra dần thì trang bám theo cho tới khi đầu câu trả lời chạm thanh trên rồi đứng yên, đầu thẻ không bao giờ bị đẩy khuất lên trên", n >= 3 && maxY > 100 && minTop >= s.tb - 2 && s.top >= s.tb && s.top <= s.tb + 24 && s.y < s.end - 40, JSON.stringify({ n, maxY, minTop: Math.round(minTop), s }));
      await p.close();
    }
    {
      // câu trả lời ngắn trong một cuộc trò chuyện đã dài: xong thì thấy trọn câu trả lời và hàng gợi ý, không bị ô nhập che mấy dòng chót
      const p = await openChat({ width: 393, height: 746, cfg: { answer: "**Trà đây**: ngắn thôi, hai dòng là xong.\n\n$$u_n = u_0 + n r$$\n\nTới lượt bạn nhé?", think: 300 } }, MANY);
      await ask(p); await idle(p); await p.waitForTimeout(900);
      const s = await place(p);
      check("Trò chuyện: câu trả lời ngắn xong thì trang ở cuối, thấy trọn thẻ trả lời phía trên ô nhập và hàng gợi ý", !s.tall && s.bottom <= s.ct + 1 && s.y >= s.end - 2 && s.end > 100 && s.sg && s.text > 20, JSON.stringify(s));
      await p.close();
    }
    {
      // đang trả lời mà người dùng kéo lên đọc lại phần trên: không kéo họ về
      const half = Math.ceil(LONG.length / 4), parts = [0, 1, 2, 3].map((i) => LONG.slice(i * half, (i + 1) * half));
      const p = await openChat({ width: 393, height: 746, cfg: { think: 200, gap: 500, parts } }, MANY);
      await ask(p); await p.waitForTimeout(950);
      const mid = await p.evaluate(() => { const got = [...document.querySelectorAll("#thread .msg.a .md")].pop().innerText.trim().length; window.scrollTo(0, 0); return got; });
      await idle(p); await p.waitForTimeout(900);
      const y = await p.evaluate(() => Math.round(scrollY)), s = await place(p);
      check("Trò chuyện: đang trả lời mà kéo lên đầu đọc lại thì trang để yên chỗ mình đang đọc, không tự kéo về câu trả lời", mid > 20 && y <= 2 && s.text > 400, JSON.stringify({ mid, y, s }));
      await p.close();
    }
  }

  // --- E. Kế hoạch ôn thi, Hướng dẫn và Kiểm tra tin: cùng bong bóng chờ ---
  if (part("E")) {
    for (const [label, sel, first, next, go] of [["Kế hoạch ôn thi", "#planOut", "Đang lập kế hoạch…", "Đang xếp các mốc thi và hạn nộp…", async (p) => { await tab(p, "agenda"); await p.click('[data-act="plan"]'); }], ["Hướng dẫn làm việc", "#gdOut", "Claude đang chia nhỏ công việc…", "Đang xem việc này cần nộp gì…", (p) => p.click('#hNow [data-act="ev-guide"]')],
      ["Kiểm tra tin", "#ckOut", "Claude đang đọc…", "Đang soát từng ý trong tin…", async (p) => { await tab(p, "inbox"); await p.click('#iSeg button[data-seg="check"]'); await p.waitForTimeout(200); await p.fill("#ckText", "TD reporté jeudi"); await p.click("#ckGo"); }]]) {
      const p = await open({ width: 393, seed: true, cfg: { think: 60000, slowJson: 60000 } });
      await go(p); await p.waitForTimeout(450);
      const read = () => p.evaluate((sel) => { const w = document.querySelector(sel + " .wait"); return w ? { t: w.querySelector(".wait-t").textContent, s: w.querySelector(".wait-s").textContent, bars: w.querySelectorAll(".wait-sk, .wait-sk i").length, h: Math.round(w.getBoundingClientRect().height), wd: Math.round(w.getBoundingClientRect().width), room: Math.round(document.querySelector(sel).getBoundingClientRect().width), card: !!w.closest(".card"), bg: (getComputedStyle(w).backgroundColor.match(/[\d.]+/g) || []).map(Number) } : null; }, sel);
      const w0 = await read(); await p.clock.fastForward(7000); await p.waitForTimeout(200); const w1 = await read();
      check(`${label}: trong lúc chờ có bong bóng chờ gọn, có màu (không phải mảng trắng), chờ lâu thì đổi dòng trạng thái và đếm giây`, !!w0 && w0.t === first && w0.bars === 0 && !w0.card && w0.h >= 36 && w0.h <= 60 && w0.wd >= 120 && w0.wd <= w0.room && Math.min(...w0.bg.slice(0, 3)) < 235 && w0.s === "" && !!w1 && w1.t === next && /^[7-8] giây$/.test(w1.s) && w1.h <= 84, JSON.stringify({ w0, w1 }));
      { const sp = await spill(p); check(`Chữ ${label} lúc đang chờ: không tràn khỏi khung, không bị cắt`, !sp.length, sp.join(" ; ")); }
      await p.keyboard.press("Escape"); await p.waitForTimeout(250); await p.clock.fastForward(3000); await p.waitForTimeout(150); // đóng bảng giữa chừng: bộ đếm tự dừng, không báo lỗi
      await p.close();
    }
  }

  // --- F. Lưới an toàn cuối cùng: trang không trượt ngang dù có khối lạ rộng quá khổ ---
  if (part("F")) {
    // Ở chế độ điện thoại, nội dung tràn khỏi trang làm trình duyệt nới cả khung nhìn (innerWidth lớn lên, thanh dính lệch chỗ), nên phải đo chính khung nhìn.
    const frame = (p, bar, foot) => p.evaluate(([bar, foot]) => {
      const de = document.documentElement, vv = visualViewport, q = (s) => { const e = s && document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.bottom)]; }, rogue = document.querySelector("#rogue");
      return { iw: innerWidth, ih: innerHeight, cw: de.clientWidth, sw: de.scrollWidth, x: Math.round(scrollX), y: Math.round(scrollY), end: Math.round(de.scrollHeight - innerHeight), vx: Math.round(vv.offsetLeft), vs: +vv.scale.toFixed(3), bar: q(bar), foot: q(foot), wide: rogue ? Math.round(rogue.getBoundingClientRect().width) : 0, inside: window.__wide() };
    }, [bar, foot]);
    const rogue = (p, host) => p.evaluate((host) => { const d = document.createElement("div"); d.id = "rogue"; d.style.cssText = "width:900px;height:12px"; document.querySelector(host).appendChild(d); }, host);
    {
      const p = await openChat({ width: 393, height: 746 }, MANY);
      const css = await p.evaluate(() => [...document.querySelectorAll("main.wrap, section.immersive")].map((e) => getComputedStyle(e).overflowX + "/" + getComputedStyle(e).overflowY));
      const f0 = await frame(p, "#v-course .topbar", "#v-course .composer");
      await rogue(p, "#thread"); await p.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      await p.mouse.move(200, 400); await p.mouse.wheel(300, 0); await p.waitForTimeout(350);
      const g = await frame(p, "#v-course .topbar", "#v-course .composer");
      check("Lưới an toàn (trang trò chuyện): một khối lạ rộng 900px lọt vào trang thì khung nhìn vẫn rộng đúng bằng màn hình, lăn ngang không làm trang trượt, thanh trên và ô nhập vẫn dính đúng chỗ",
        css.length >= 7 && css.every((c) => c === "clip/visible") && f0.inside <= 0 && g.wide === 900 && g.inside > 400 && g.iw === 393 && g.ih === 746 && g.sw === 393 && g.x === 0 && g.vx === 0 && g.vs === 1 && f0.bar[0] === 0 && f0.bar[1] === 0 && f0.bar[2] === 393 && f0.foot[0] === 0 && f0.foot[2] === 393 && f0.foot[3] === 746 && String(g.bar) === String(f0.bar) && String(g.foot) === String(f0.foot), JSON.stringify({ css, f0, g }));
      await p.mouse.wheel(0, -400); await p.waitForTimeout(300);
      const u = await frame(p, "#v-course .topbar", "#v-course .composer");
      check("Lưới an toàn (trang trò chuyện): trang vẫn cuộn dọc bình thường, thanh trên và ô nhập vẫn dính khi cuộn", g.end > 100 && g.y >= g.end - 2 && u.y <= g.y - 300 && u.bar[1] === 0 && u.foot[3] === 746, JSON.stringify({ g, u }));
      await p.click('[data-act="c-menu"]'); await p.waitForTimeout(300);
      const lock = await p.evaluate(() => ({ cls: document.body.classList.contains("noscroll"), y: getComputedStyle(document.body).overflowY, x: getComputedStyle(document.body).overflowX, hx: getComputedStyle(document.documentElement).overflowX }));
      check("Lưới an toàn: mở bảng trượt thì trang nền vẫn bị khoá cuộn như trước", lock.cls && lock.y === "hidden" && lock.x === "hidden" && lock.hx === "visible", JSON.stringify(lock));
      await p.close();
    }
    {
      // các trang thẻ chính (khung .wrap) cũng có lưới: thử ở trang Hôm nay, thanh tab dưới đáy không được lệch
      const p = await open({ width: 393, height: 746, seed: true });
      const f0 = await frame(p, ".tabbar", null);
      await rogue(p, "#v-home"); await p.mouse.move(200, 300); await p.mouse.wheel(300, 0); await p.waitForTimeout(350);
      const g = await frame(p, ".tabbar", null);
      check("Lưới an toàn (trang Hôm nay): một khối lạ rộng 900px lọt vào trang thì khung nhìn vẫn rộng đúng bằng màn hình, lăn ngang không làm trang trượt, thanh tab vẫn phủ hết đáy màn", g.wide === 900 && g.inside > 400 && g.iw === 393 && g.ih === 746 && g.sw === 393 && g.x === 0 && g.vx === 0 && g.vs === 1 && f0.inside <= 0 && f0.bar[2] >= 300 && f0.bar[3] <= 746 && String(g.bar) === String(f0.bar), JSON.stringify({ f0, g }));
      await p.close();
    }
  }

  // --- G. Chờ lâu trước chữ đầu tiên: mẫu nhanh theo mặc định, kiểu Kỹ khi cần, nhịp vẽ khi chữ về dồn dập, số bản, nhích khung nhìn sau khi cất bàn phím ---
  // Mẫu thường "nghĩ thầm" 5–60 giây rồi mới viết chữ đầu tiên; suốt lúc đó chỗ câu trả lời từng là một thẻ trắng nằm im (người dùng thấy "mảng trắng").
  if (part("G")) {
    const tiers = (p) => p.evaluate(() => window.__calls.filter((c) => c.kind === "sample").map((c) => c.opts.modelTier ?? null));
    const prefsOf = async (p) => (await store(p))["data/users/u1/prefs"] || {};
    const speedRow = (p) => p.$eval('[data-act="c-speed"]', (e) => e.innerText.replace(/\s+/g, " ").trim());
    {
      const p = await openChat({ width: 393, height: 746 });
      await ask(p); await idle(p);
      const t1 = await tiers(p);
      check("Kiểu trả lời mặc định (Nhanh): câu hỏi trong trò chuyện gọi mẫu nhanh, chữ ra không phải chờ Claude nghĩ thầm", t1.length === 1 && t1[0] === "quick", JSON.stringify(t1));
      // bảng Cài đặt mở ngay trên trang trò chuyện (nút bánh răng nằm ở trang Hôm nay): xem dòng số bản
      await p.evaluate(() => document.querySelector('[data-act="settings"]').click()); await p.waitForTimeout(350);
      const ver = (await txt(p, "#stVer")).trim();
      { const sp = await spill(p); check("Cài đặt: cuối bảng ghi số bản và lần trả lời gần nhất mất bao lâu (mấy giây ra chữ, mấy giây xong, mấy nhịp chữ, kiểu nào); chữ không tràn", /^Bản \d+ · Lần trả lời gần nhất: [\d,]+ giây thì ra chữ, [\d,]+ giây thì xong \(\d+ nhịp chữ, kiểu Nhanh\)\.$/.test(ver) && +ver.match(/\((\d+) nhịp/)[1] > 5 && !sp.length, ver + " | " + sp.join(" ; ")); }
      await p.keyboard.press("Escape"); await p.waitForTimeout(300);
      await p.click('[data-act="c-menu"]'); await p.waitForTimeout(300);
      const row = await speedRow(p);
      { const sp = await spill(p); check("Menu tài liệu: có dòng 'Kiểu trả lời: Nhanh' kèm lời mời đổi sang Kỹ; chữ không tràn, không bị cắt", /^Kiểu trả lời: Nhanh/.test(row) && /đổi sang Kỹ/.test(row) && !sp.length, row + " | " + sp.join(" ; ")); }
      await p.click('[data-act="c-speed"]'); await p.waitForTimeout(350);
      const pr = await prefsOf(p), toast = await txt(p, "#toast"), stillOpen = await p.evaluate(() => document.querySelector("#sheetRoot").classList.contains("open"));
      check("Menu tài liệu: chạm 'Kiểu trả lời' thì đổi sang Kỹ, lưu lại, đóng bảng và báo rõ là sẽ chờ lâu hơn", pr.deep === true && /nghĩ kỹ/.test(toast) && /lâu hơn/.test(toast) && !stillOpen, JSON.stringify({ pr, toast, stillOpen }));
      await p.evaluate(() => { window.__cfg.think = 60000; });
      await p.fill("#chatIn", "Giải kỹ giúp tớ bài này"); await p.click("#sendBtn"); await p.waitForTimeout(300);
      const t2 = await tiers(p), lab0 = await txt(p, "#thread .wait-t");
      await p.clock.fastForward(11000); await p.waitForTimeout(200);
      const lab1 = await txt(p, "#thread .wait-t");
      await p.clock.fastForward(10000); await p.waitForTimeout(200);
      const lab2 = await txt(p, "#thread .wait-t");
      check("Kiểu Kỹ: câu hỏi gọi như cũ (không nêu mẫu nhanh), bong bóng chờ nói rõ là đang nghĩ kỹ nên lâu", t2.length === 2 && t2[1] === null && lab0 === "đang nghĩ cho kỹ…" && lab1 === "đang nghĩ kỹ từng bước…" && lab2 === "nghĩ kỹ nên hơi lâu, sắp kể rồi…", JSON.stringify({ t2, lab0, lab1, lab2 }));
      { const sp = await spill(p, "#v-course *"); check("Chữ bong bóng chờ kiểu Kỹ (dòng dài nhất kèm số giây): không tràn, không bị cắt", !sp.length, sp.join(" ; ")); }
      await p.click("#stopBtn"); await p.waitForTimeout(350);
      await p.click('[data-act="c-menu"]'); await p.waitForTimeout(300);
      const row2 = await speedRow(p);
      { const sp = await spill(p); check("Menu tài liệu (đang Kỹ): dòng ghi 'Kiểu trả lời: Kỹ' kèm lời mời đổi sang Nhanh; chữ không tràn", /^Kiểu trả lời: Kỹ/.test(row2) && /đổi sang Nhanh/.test(row2) && !sp.length, row2 + " | " + sp.join(" ; ")); }
      await p.click('[data-act="c-speed"]'); await p.waitForTimeout(350);
      const pr2 = await prefsOf(p), toast2 = await txt(p, "#toast");
      check("Menu tài liệu: chạm lần nữa thì về lại Nhanh", pr2.deep === false && /kể ngay/.test(toast2), JSON.stringify({ pr2, toast2 }));
      await p.close();
    }
    {
      // Cài đặt: chọn kiểu trả lời; Kế hoạch ôn và Hướng dẫn theo cùng kiểu
      const p = await open({ width: 393, height: 746, seed: true });
      await p.click(".home .gear"); await p.waitForTimeout(350);
      const s0 = await p.evaluate(() => ({ fast: document.querySelector('#stSpeed [data-deep="0"]').getAttribute("aria-pressed"), deep: document.querySelector('#stSpeed [data-deep="1"]').getAttribute("aria-pressed"), ver: document.querySelector("#stVer").textContent.trim() }));
      { const sp = await spill(p); check("Cài đặt: có mục chọn kiểu trả lời (đang Nhanh) và số bản ở cuối bảng; chưa hỏi lần nào thì chỉ ghi số bản; chữ không tràn", s0.fast === "true" && s0.deep === "false" && /^Bản \d+$/.test(s0.ver) && !sp.length, JSON.stringify(s0) + " | " + sp.join(" ; ")); }
      await p.click('#stSpeed [data-deep="1"]'); await p.click("#stSave"); await p.waitForTimeout(300);
      const pr = await prefsOf(p);
      check("Cài đặt: chọn Kỹ rồi Lưu thì lưu kiểu trả lời, các cài đặt khác giữ nguyên", pr.deep === true && pr.dur === 25 && pr.sfx === true && pr.strict === false, JSON.stringify(pr));
      const planDone = () => p.waitForFunction(() => document.querySelector("#planOut") && !document.querySelector("#planOut .wait") && document.querySelector("#planOut").innerText.trim().length > 20, null, { timeout: 15000 });
      await tab(p, "agenda"); await p.click('[data-act="plan"]'); await planDone();
      const tA = await tiers(p);
      await p.keyboard.press("Escape"); await p.waitForTimeout(300);
      await tab(p, "home"); await p.click(".home .gear"); await p.waitForTimeout(300);
      const s1 = await p.evaluate(() => document.querySelector('#stSpeed [data-deep="1"]').getAttribute("aria-pressed"));
      await p.click('#stSpeed [data-deep="0"]'); await p.click("#stSave"); await p.waitForTimeout(300);
      await tab(p, "agenda"); await p.click('[data-act="plan"]'); await planDone();
      await p.keyboard.press("Escape"); await p.waitForTimeout(300);
      await tab(p, "home"); await p.click('#hNow [data-act="ev-guide"]');
      await p.waitForFunction(() => document.querySelector("#gdOut") && !document.querySelector("#gdOut .wait") && document.querySelector("#gdOut").innerText.trim().length > 20, null, { timeout: 15000 });
      const tB = await tiers(p);
      check("Kế hoạch ôn và Hướng dẫn theo cùng kiểu trả lời: đang Kỹ thì gọi như cũ, về Nhanh thì gọi mẫu nhanh; mở lại Cài đặt thấy đúng kiểu đã lưu", tA.length === 1 && tA[0] === null && s1 === "true" && tB.length === 3 && tB[1] === "quick" && tB[2] === "quick", JSON.stringify({ tA, s1, tB }));
      await p.close();
    }
    {
      const p = await openChat({ width: 393, height: 746, cfg: { tiers: ["default", "complex"] } });
      await ask(p); await idle(p);
      const t = await tiers(p), text = (await txt(p, lastA)).trim();
      check("App xem báo là không có mẫu nhanh: câu hỏi vẫn gửi và có câu trả lời, gọi như cũ (không nêu mẫu)", t.length === 1 && t[0] === null && text.length > 40, JSON.stringify({ t, n: text.length }));
      await p.close();
    }
    for (const [how, label] of [["missing", "không có hàm limits()"], ["fail", "limits() báo lỗi"]]) {
      const p = await openChat({ width: 393, height: 746, cfg: { noLimits: how } });
      await ask(p); await idle(p);
      const t = await tiers(p), text = (await txt(p, lastA)).trim(), err = await p.evaluate(() => !!document.querySelector("#thread .msg.a:last-child .err"));
      check(`App xem cũ (${label}): câu hỏi vẫn gửi và có câu trả lời, không báo lỗi; không biết có mẫu nào thì vẫn xin mẫu nhanh`, t.length === 1 && t[0] === "quick" && text.length > 40 && !err, JSON.stringify({ t, n: text.length, err }));
      await p.close();
    }
    {
      // chữ về dồn dập (60 mẩu, cách nhau 8 ms): thẻ trả lời không bị dựng lại theo từng mẩu hay từng khung hình
      const parts = Array.from({ length: 60 }, (_, i) => (i ? ` từ${i}` : "Mở đầu câu chuyện"));
      const p = await openChat({ width: 393, height: 746, cfg: { parts, gap: 8 } });
      await p.evaluate(() => {
        window.__paints = [];
        new MutationObserver((ms) => { const md = [...document.querySelectorAll("#thread .msg.a .md")].pop(); if (ms.some((m) => m.target === md)) window.__paints.push(Math.round(performance.now())); }).observe(document.querySelector("#thread"), { childList: true, subtree: true });
      });
      await ask(p); await idle(p); await p.waitForTimeout(250);
      const r = await p.evaluate(() => ({ t: window.__paints, text: [...document.querySelectorAll("#thread .msg.a .md")].pop().innerText.trim(), calls: window.__calls.filter((c) => c.kind === "sample").length }));
      const gaps = r.t.slice(1).map((t, i) => t - r.t[i]), stream = gaps.slice(0, -1); // khoảng cuối là lần dựng chót khi câu trả lời xong: không phải chờ
      check("Chữ về dồn dập (60 mẩu trong nửa giây): thẻ trả lời chỉ được dựng lại vài lần, mỗi lần cách nhau ít nhất chừng 90 ms, và cuối cùng vẫn đủ chữ", r.calls === 1 && r.t.length >= 3 && r.t.length <= 14 && stream.every((g) => g >= 75) && /^Mở đầu câu chuyện/.test(r.text) && / từ59$/.test(r.text), JSON.stringify({ n: r.t.length, gaps, tail: r.text.slice(-12) }));
      await p.close();
    }
    {
      // sau khi ô nhập thôi được chọn (bàn phím cất đi) trên màn cảm ứng: trang tự nhích 1px rồi về đúng chỗ cũ, để trình duyệt tính lại khung nhìn
      const p = await openChat({ width: 393, height: 746 }, MANY);
      await p.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight)); await p.waitForTimeout(250);
      const y0 = await p.evaluate(() => { window.__ys = []; window.addEventListener("scroll", () => window.__ys.push(Math.round(window.scrollY)), { passive: true }); return Math.round(window.scrollY); });
      await p.focus("#chatIn"); await p.waitForTimeout(120); await p.evaluate(() => document.querySelector("#chatIn").blur());
      await p.waitForTimeout(1800);
      const n = await p.evaluate(() => ({ ys: window.__ys, y: Math.round(window.scrollY) }));
      check("Màn cảm ứng: sau khi ô nhập thôi được chọn (bàn phím cất đi), trang tự nhích 1px rồi về đúng chỗ cũ, hai lần, không lệch đi đâu", y0 > 100 && n.y === y0 && n.ys.filter((y) => y === y0 - 1).length === 2 && n.ys.every((y) => Math.abs(y - y0) <= 1), JSON.stringify({ y0, n }));
      await p.evaluate(() => { window.__ys = []; });
      await p.focus("#chatIn"); await p.waitForTimeout(80); await p.evaluate(() => document.querySelector("#chatIn").blur()); await p.waitForTimeout(80); await p.focus("#chatIn"); await p.waitForTimeout(1600);
      const m = await p.evaluate(() => ({ ys: window.__ys, focus: document.activeElement?.id || "" }));
      check("Màn cảm ứng: chọn lại ô nhập ngay (đang gõ tiếp) thì trang không tự nhích", m.focus === "chatIn" && m.ys.length === 0, JSON.stringify(m));
      await p.close();
      const d = await openChat({ width: 900, height: 600, mobile: false }, MANY);
      await d.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight)); await d.waitForTimeout(250);
      const e0 = await d.evaluate(() => { window.__ys = []; window.addEventListener("scroll", () => window.__ys.push(Math.round(window.scrollY)), { passive: true }); return { y: Math.round(window.scrollY), end: Math.round(document.documentElement.scrollHeight - window.innerHeight) }; });
      await d.focus("#chatIn"); await d.waitForTimeout(120); await d.evaluate(() => document.querySelector("#chatIn").blur()); await d.waitForTimeout(1600);
      const e = await d.evaluate(() => window.__ys);
      check("Máy tính (chuột): không có bàn phím ảo nên trang không tự nhích", e0.end > 50 && e.length === 0, JSON.stringify({ e0, e }));
      await d.close();
    }
  }
}
async function sec18() {
  const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(NOWD());
  const plus = (n) => { const d = new Date(today() + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const ymd = (n) => plus(n).replace(/-/g, "");
  const parisHm = (iso) => new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Paris", hourCycle: "h23", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
  const AG = "data/users/u1/agenda";
  const ev = (o) => ({ type: "event", title: "", date: plus(5), time: "", end: "", course: "", location: "", to_submit: "", exam_content: "", details: "", presence: "", uid: "", done: false, ...o });
  const remote = (p, doc) => p.evaluate(([path, d]) => window.__remote(path, d), [AG, doc]);
  const silent = (p, doc) => p.evaluate(([path, d]) => { window.__store.set(path, d); }, [AG, doc]); // máy khác ghi mà trang này chưa hay biết
  const resume = async (p) => { await p.clock.fastForward(16000); await p.evaluate(() => document.dispatchEvent(new Event("visibilitychange"))); await p.waitForTimeout(350); };
  const withAgenda = async (items, o = {}) => {
    const p = await open(o);
    await p.evaluate((items) => sessionStorage.setItem("__store", JSON.stringify([["data/users/u1/agenda", { items }]])), items);
    await p.reload({ waitUntil: "load" }); await catReady(p); await p.waitForTimeout(600);
    return p;
  };
  const bar = (p) => p.$eval("#hExam", (e) => ({ hidden: e.hidden, cls: e.className, t: e.textContent.replace(/\s+/g, " ").trim(), aria: e.getAttribute("aria-label") || "" }));

  // --- A. Kho lưu trả dữ liệu đã khoá: mọi thao tác sau khi tải lại vẫn phải chạy ---
  {
    const p = await open({ seed: true });
    const frozen = await p.evaluate(async () => { const db = await window.claude.use("db"); const d = (await db.collection("data/users/u1").doc("agenda").get()).data(); const all = (await db.collection("data/users/u1").get()).docs.map((x) => x.data()); return Object.isFrozen(d) && Object.isFrozen(d.items) && Object.isFrozen(d.items[0]) && all.every((x) => Object.isFrozen(x)); });
    check("Kho giả lập khoá dữ liệu đọc ra, giống kho thật", frozen);
    await tab(p, "agenda"); await p.click('#v-agenda [data-act="add-event"]');
    await p.fill("#aeTitle", "Oral d'anglais"); await p.fill("#aeDate", plus(6)); await p.click("#aeGo"); await p.waitForTimeout(250);
    let st = await store(p);
    check("Dữ liệu cũ đã khoá: sau khi tải lại vẫn thêm được mốc mới", st[AG].items.length === 4 && st[AG].items.some((a) => a.title === "Oral d'anglais" && a.upd > 0) && /Oral d'anglais/.test(await txt(p, "#aList")), JSON.stringify(st[AG].items.map((a) => a.title)));
    await p.click('#aList .ev[data-id="e1"] [data-act="ev-menu"]'); await p.click('[data-act="ev-done"]'); await p.waitForTimeout(200);
    st = await store(p);
    check("Dữ liệu cũ đã khoá: đánh dấu xong lưu được và ghi giờ sửa", st[AG].items.find((a) => a.id === "e1")?.done === true && st[AG].items.find((a) => a.id === "e1").upd > 0);
    await p.click('#aList .ev[data-id="e1"] [data-act="ev-menu"]'); await p.click('[data-act="ev-done"]'); await p.waitForTimeout(200);
    check("Dữ liệu cũ đã khoá: bỏ đánh dấu xong cũng lưu được", (await store(p))[AG].items.find((a) => a.id === "e1")?.done === false);

    // --- B. Nhiều máy cùng dùng một lịch ---
    check("Nhiều máy: trang nghe thay đổi của lịch đúng một lần", JSON.stringify(await p.evaluate(() => window.__subs())) === JSON.stringify([[AG, 1]]), JSON.stringify(await p.evaluate(() => window.__subs())));
    st = await store(p);
    await remote(p, { items: [...st[AG].items, ev({ id: "r1", type: "exam", title: "Partiel de Physique", date: plus(8), time: "10:00", upd: NOW() })], gone: st[AG].gone || {} });
    await p.waitForTimeout(350);
    check("Nhiều máy: mốc thêm ở máy khác tự hiện ở trang đang mở, không cần tải lại", /Partiel de Physique/.test(await txt(p, "#aList")));
    const writes0 = await p.evaluate(() => window.__writes || 0);
    await p.waitForTimeout(300);
    check("Nhiều máy: nhận thay đổi xong không tự ghi ngược lại kho (tránh vòng lặp ghi)", (await p.evaluate(() => window.__writes || 0)) === writes0);
    // máy khác (đang giữ bản cũ) ghi đè cả tài liệu: thiếu mốc của máy này, thêm mốc riêng của nó
    await silent(p, { items: [ev({ id: "r2", title: "Réunion de rentrée", date: plus(9), upd: NOW() })] });
    await p.click('#aList .ev[data-id="e2"] [data-act="ev-menu"]'); await p.click('[data-act="ev-done"]'); await p.waitForTimeout(300);
    st = await store(p);
    let ids = st[AG].items.map((a) => a.id);
    check("Nhiều máy: ghi lịch không đè mất mốc của máy khác, cũng không mất mốc của máy này", ["r2", "r1", "e1", "e2", "e0"].every((x) => ids.includes(x)) && st[AG].items.some((a) => a.title === "Oral d'anglais") && st[AG].items.find((a) => a.id === "e2")?.done === true, ids.join(","));
    check("Nhiều máy: mốc của máy khác hiện ra ngay sau lần ghi", /Réunion de rentrée/.test(await txt(p, "#aList")));
    // xoá ở máy này; máy kia chưa biết nên ghi lại mốc đó
    await p.click('#aList .ev[data-id="e2"] [data-act="ev-menu"]'); await p.click('[data-act="ev-del"]'); await p.click("#cfYes"); await p.waitForTimeout(300);
    st = await store(p);
    check("Xoá mốc: kho giữ dấu xoá để máy khác biết", !st[AG].items.some((a) => a.id === "e2") && st[AG].gone?.e2 > 0, JSON.stringify(st[AG].gone));
    await remote(p, { items: [...st[AG].items, ev({ id: "e2", type: "deadline", title: "Compte rendu TP 2", date: plus(1) })] });
    await p.waitForTimeout(350);
    check("Nhiều máy: mốc đã xoá không sống lại khi máy khác ghi bản cũ", !(await p.$('#aList .ev[data-id="e2"]')));
    await p.click('#v-agenda [data-act="add-event"]'); await p.fill("#aeTitle", "Sortie labo"); await p.fill("#aeDate", plus(12)); await p.click("#aeGo"); await p.waitForTimeout(300);
    st = await store(p);
    check("Nhiều máy: lần ghi kế tiếp dọn mốc đã xoá khỏi kho, giữ dấu xoá", !st[AG].items.some((a) => a.id === "e2") && st[AG].gone?.e2 > 0 && st[AG].items.some((a) => a.title === "Sortie labo"));
    // máy khác xoá một mốc (có dấu xoá) và sửa lại một mốc đã bị xoá ở đây (sửa sau khi xoá)
    await remote(p, { items: [...st[AG].items.filter((a) => a.id !== "r1"), ev({ id: "e2", type: "deadline", title: "Compte rendu TP 2 (nộp lại)", date: plus(2), upd: NOW() + 60000 })], gone: { ...st[AG].gone, r1: NOW() + 1000 } });
    await p.waitForTimeout(350);
    check("Nhiều máy: mốc xoá ở máy khác biến mất ở trang đang mở", !(await p.$('#aList .ev[data-id="r1"]')));
    check("Nhiều máy: mốc được sửa sau khi xoá thì hiện lại", /nộp lại/.test(await txt(p, '#aList .ev[data-id="e2"]')));
    // máy khác không hề có một mốc (không có dấu xoá): mốc ở máy này vẫn còn
    st = await store(p);
    await remote(p, { items: st[AG].items.filter((a) => a.id !== "e1"), gone: st[AG].gone });
    await p.waitForTimeout(350);
    check("Nhiều máy: tài liệu của máy khác thiếu một mốc (không có dấu xoá) thì mốc ở máy này vẫn còn", !!(await p.$('#aList .ev[data-id="e1"]')));
    // hai máy cùng nhập một mốc từ mail: chỉ giữ một
    await remote(p, { items: [...st[AG].items, ev({ id: "zz1", type: "exam", title: "PARTIEL d'électronique", date: plus(3), time: "09:00", exam_content: "", details: "Amphi 25, mang thẻ sinh viên", upd: NOW() })], gone: st[AG].gone });
    await p.waitForTimeout(350);
    const twins = await p.$$eval("#aList .ev", (els) => els.filter((e) => /partiel d.électronique/i.test(e.textContent)).map((e) => e.dataset.id));
    check("Nhiều máy: cùng một mốc nhập ở hai máy thì gộp làm một", twins.length === 1 && twins[0] === "e1", twins.join(","));
    await p.click('#v-agenda [data-act="add-event"]'); await p.fill("#aeTitle", "Point d'étape"); await p.fill("#aeDate", plus(13)); await p.click("#aeGo"); await p.waitForTimeout(300);
    st = await store(p);
    check("Nhiều máy: mốc gộp giữ thông tin của cả hai bản", /thẻ sinh viên/.test(st[AG].items.find((a) => a.id === "e1")?.details || "") && st[AG].items.find((a) => a.id === "e1")?.exam_content === "Ch. 1 à 4" && !st[AG].items.some((a) => a.id === "zz1"), JSON.stringify(st[AG].items.find((a) => a.id === "e1")));
    // hai buổi cùng tên cùng ngày nhưng khác giờ (thời khoá biểu): không được gộp
    await remote(p, { items: [...st[AG].items, ev({ id: "s1", title: "TD Maths", date: plus(4), time: "08:30", upd: NOW() }), ev({ id: "s2", title: "TD Maths", date: plus(4), time: "13:45", upd: NOW() })], gone: st[AG].gone });
    await p.waitForTimeout(350);
    check("Nhiều máy: hai buổi cùng tên cùng ngày khác giờ thì giữ cả hai", (await p.$$eval("#aList .ev", (els) => els.filter((e) => /TD Maths/.test(e.textContent)).length)) === 2);
    // trang bị ẩn rồi mở lại: đọc lại kho
    st = await store(p);
    await silent(p, { items: [...st[AG].items, ev({ id: "r3", title: "Forum des métiers", date: plus(10), upd: NOW() })], gone: st[AG].gone });
    check("Mở lại app: trước khi mở lại, trang chưa biết thay đổi", !/Forum des métiers/.test(await txt(p, "#aList")));
    await resume(p);
    check("Mở lại app: lịch đổi ở máy khác được nạp lại", /Forum des métiers/.test(await txt(p, "#aList")));
    // ghi lỗi (mất mạng): mốc vẫn ở trên trang, lần mở lại sẽ ghi bù
    await p.evaluate(() => (window.__cfg.setFail = "agenda"));
    await p.click('#v-agenda [data-act="add-event"]'); await p.fill("#aeTitle", "Rattrapage de TP"); await p.fill("#aeDate", plus(11)); await p.click("#aeGo"); await p.waitForTimeout(300);
    st = await store(p);
    check("Ghi lỗi: mốc vẫn hiện trên trang dù kho chưa nhận", /Rattrapage de TP/.test(await txt(p, "#aList")) && !st[AG].items.some((a) => a.title === "Rattrapage de TP"));
    await p.evaluate(() => (window.__cfg.setFail = ""));
    await resume(p);
    st = await store(p);
    check("Ghi lỗi: mở lại app thì ghi bù vào kho", st[AG].items.some((a) => a.title === "Rattrapage de TP") && st[AG].items.some((a) => a.id === "r3"));
    await p.reload({ waitUntil: "load" }); await catReady(p); await p.waitForTimeout(600);
    await tab(p, "agenda");
    const after = await txt(p, "#aList");
    check("Tải lại: lịch đã trộn vẫn đầy đủ", ["Rattrapage de TP", "Forum des métiers", "Réunion de rentrée", "Oral d'anglais", "Sortie labo", "nộp lại"].every((x) => after.includes(x)) && !after.includes("Partiel de Physique"), after.slice(0, 300));
    await p.close();
  }

  // --- C. Đồng bộ lịch .ics: nhập lần đầu, nhập lại (thêm / đổi ngày / gỡ), lỗi file ---
  {
    const cal = (evs) => ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Moodle Pty Ltd//NONSGML Moodle Version 2022112800//EN", "METHOD:PUBLISH", ...evs.flatMap((e) => ["BEGIN:VEVENT", ...e, "END:VEVENT"]), "END:VCALENDAR", ""].join("\r\n");
    const H = "moodle.example.org";
    const v1 = cal([
      [`UID:101@${H}`, "SUMMARY:Examen terminal d'électronique", `DTSTART:${ymd(20)}T080000Z`, `DTEND:${ymd(20)}T100000Z`, "LOCATION:Amphi 25", "CATEGORIES:LU1EE001", "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:Rappel", "TRIGGER:-PT30M", "END:VALARM"],
      [`UID:102@${H}`, "SUMMARY:Devoir maison 3 est à remettre", "DESCRIPTION:Un seul PDF", `DTSTART:${ymd(5)}T225900Z`, "CATEGORIES:LU1MA001"],
      [`UID:103@${H}`, "SUMMARY:Quiz 4 ouvre", `DTSTART:${ymd(2)}T070000Z`],
      [`UID:104@${H}`, "SUMMARY:Ancien devoir est à remettre", "DTSTART:20240105T100000Z"],
    ]);
    const p = await open();
    await tab(p, "agenda");
    check("Lịch: nút mang tên Đồng bộ Moodle", /Đồng bộ Moodle/.test(await txt(p, '#v-agenda [data-act="moodle"]')));
    await p.click('#v-agenda [data-act="moodle"]'); await p.waitForTimeout(250);
    check("Đồng bộ: ô chọn file không giới hạn kiểu file (iPhone hay làm mờ file .ics)", (await p.getAttribute("#mdFile", "accept")) === null);
    await lookAt(p, "bảng đồng bộ Moodle");
    const say = async (text) => { await p.fill("#mdText", text); await p.click("#mdPaste"); await p.waitForTimeout(150); return txt(p, "#mdMsg"); };
    await p.click("#sheetRoot .paste-alt summary");
    check("Đồng bộ: dán rỗng thì báo file trống", /trống/.test(await say("   ")));
    check("Đồng bộ: dán một trang web thì nói rõ là trang đăng nhập", /trang web/.test(await say("<!doctype html><html><body>Connexion</body></html>")));
    check("Đồng bộ: nội dung không phải lịch thì nói rõ", /không phải file lịch/i.test(await say("Bonjour, voici mon emploi du temps")));
    check("Đồng bộ: lịch không có sự kiện nào thì báo 0 sự kiện", /0 sự kiện/.test(await say("BEGIN:VCALENDAR\r\nVERSION:2.0\r\nEND:VCALENDAR\r\n")));
    check("Đồng bộ: mọi sự kiện đều đã qua thì báo rõ", /đều đã qua/.test(await say(cal([[`UID:9@${H}`, "SUMMARY:Vieux partiel", "DTSTART:20240105T100000Z"]]))));
    await lookAt(p, "bảng đồng bộ Moodle khi báo lỗi file");
    await p.fill("#mdText", v1); await p.click("#mdPaste"); await p.waitForTimeout(300);
    let rows = await p.$$eval("#sheetRoot .pick-row", (e) => e.map((x) => ({ k: x.dataset.k, t: x.textContent, on: x.querySelector("input").checked })));
    const hm = parisHm(`${plus(20)}T08:00:00Z`), hm2 = parisHm(`${plus(20)}T10:00:00Z`);
    check("Đồng bộ lần đầu: 3 việc sắp tới (bỏ việc đã qua), nhận đúng loại", rows.length === 3 && rows.every((r) => r.k === "add" && r.on) && rows.some((r) => /^Thi/.test(r.t) && /Examen terminal/.test(r.t)) && rows.some((r) => /^Hạn nộp/.test(r.t) && /Devoir maison 3/.test(r.t)) && rows.some((r) => /^Sự kiện/.test(r.t) && /Quiz 4 ouvre/.test(r.t)), JSON.stringify(rows));
    check(`Đồng bộ lần đầu: kỳ thi có giờ bắt đầu và kết thúc theo giờ Paris (${hm}–${hm2})`, rows.some((r) => /Examen terminal/.test(r.t) && r.t.includes(`${hm}–${hm2}`)), JSON.stringify(rows));
    check("Đồng bộ lần đầu: lời nhắc của báo thức (VALARM) không lẫn vào mô tả", /1 việc đã qua/.test(await txt(p, "#sheetRoot")));
    await lookAt(p, "bảng xem trước khi đồng bộ lịch");
    await p.click("#evAdd"); await p.waitForTimeout(300);
    check("Đồng bộ lần đầu: báo đã thêm 3 mốc", /Đã cập nhật Lịch: thêm 3 mốc/.test(await txt(p, "#toast")), await txt(p, "#toast"));
    let st = await store(p);
    const exam = st[AG].items.find((a) => /Examen terminal/.test(a.title));
    check("Đồng bộ lần đầu: lưu kỳ thi kèm giờ, phòng, môn, mã sự kiện", exam?.type === "exam" && exam.date === plus(20) && exam.time === hm && exam.end === hm2 && exam.location === "Amphi 25" && exam.course === "LU1EE001" && exam.uid === `101@${H}` && exam.details === "" && exam.source === "moodle", JSON.stringify(exam));
    await tab(p, "home");
    let b = await bar(p);
    check("Hôm nay: kỳ thi vừa đồng bộ hiện ngay ở dải báo thi (còn 20 ngày, giờ, phòng)", !b.hidden && /còn20ngày/.test(b.t.replace(/ /g, "")) && /Examen terminal d'électronique/.test(b.t) && b.t.includes(`${hm}–${hm2}`) && /Amphi 25/.test(b.t), JSON.stringify(b));
    check("Hôm nay: mục Sắp tới có cả kỳ thi ở xa hơn 14 ngày", /Examen terminal/.test(await txt(p, "#hUpcoming")));
    // nhập lại file y hệt: không có gì đổi
    await tab(p, "agenda"); await p.click('#v-agenda [data-act="moodle"]'); await p.waitForTimeout(200);
    check("Đồng bộ: bảng ghi lần nhập gần nhất", /Lần nhập gần nhất/.test(await txt(p, "#sheetRoot")));
    await p.setInputFiles("#mdFile", { name: "icalexport.ics", mimeType: "text/calendar", buffer: Buffer.from(v1) }); await p.waitForTimeout(300);
    check("Đồng bộ lại file y hệt: báo lịch đã khớp, không tạo mốc trùng", /Lịch đã khớp với file/.test(await txt(p, "#toast")) && (await store(p))[AG].items.length === 3, await txt(p, "#toast"));
    // file mới: kỳ thi dời ngày, devoir bị huỷ, thêm TP noté; quiz giữ nguyên
    const v2 = cal([
      [`UID:101@${H}`, "SUMMARY:Examen terminal d'électronique", `DTSTART:${ymd(22)}T130000Z`, `DTEND:${ymd(22)}T150000Z`, "LOCATION:Amphi 34", "CATEGORIES:LU1EE001"],
      [`UID:103@${H}`, "SUMMARY:Quiz 4 ouvre", `DTSTART:${ymd(2)}T070000Z`],
      [`UID:105@${H}`, "SUMMARY:TP noté de physique", `DTSTART:${ymd(9)}T123000Z`, `DTEND:${ymd(9)}T143000Z`],
      [`UID:106@${H}`, "SUMMARY:Cours annulé", "STATUS:CANCELLED", `DTSTART:${ymd(3)}T090000Z`],
    ]);
    await p.click('#v-agenda [data-act="moodle"]'); await p.waitForTimeout(200);
    await p.setInputFiles("#mdFile", { name: "icalexport (1).ics", mimeType: "application/octet-stream", buffer: Buffer.from("﻿" + v2) }); await p.waitForTimeout(300);
    rows = await p.$$eval("#sheetRoot .pick-row", (e) => e.map((x) => ({ k: x.dataset.k, t: x.textContent, on: x.querySelector("input").checked })));
    check("Đồng bộ lại: thấy 1 việc mới, 1 việc đổi ngày giờ, 1 việc không còn trong file", rows.length === 3 && rows.filter((r) => r.k === "add").length === 1 && rows.filter((r) => r.k === "chg").length === 1 && rows.filter((r) => r.k === "del").length === 1 && /3 thay đổi/.test(await txt(p, "#sheetRoot .sheet-h h3")), JSON.stringify(rows));
    check("Đồng bộ lại: TP noté được nhận là buổi thi; sự kiện đã huỷ bị bỏ qua", rows.some((r) => r.k === "add" && /^Thi/.test(r.t) && /TP noté/.test(r.t)) && !rows.some((r) => /Cours annulé/.test(r.t)));
    check("Đồng bộ lại: việc mới và việc đổi ngày được chọn sẵn, việc gỡ thì phải tự tick", rows.filter((r) => r.k !== "del").every((r) => r.on) && rows.find((r) => r.k === "del").on === false && /Devoir maison 3/.test(rows.find((r) => r.k === "del").t));
    await lookAt(p, "bảng xem trước khi đồng bộ lại lịch");
    await p.click("#evAdd"); await p.waitForTimeout(300);
    check("Đồng bộ lại (không tick gỡ): thêm 1, đổi 1, việc bị huỷ vẫn giữ", /Đã cập nhật Lịch: thêm 1, đổi 1 mốc/.test(await txt(p, "#toast")) && (await store(p))[AG].items.some((a) => /Devoir maison 3/.test(a.title)), await txt(p, "#toast"));
    st = await store(p);
    const moved = st[AG].items.find((a) => a.uid === `101@${H}`);
    check("Đồng bộ lại: kỳ thi dời sang ngày giờ phòng mới, không tạo mốc thứ hai", moved?.date === plus(22) && moved.time === parisHm(`${plus(22)}T13:00:00Z`) && moved.location === "Amphi 34" && st[AG].items.filter((a) => /Examen terminal/.test(a.title)).length === 1, JSON.stringify(moved));
    // lần nữa: tick gỡ việc không còn trong file
    await p.click('#v-agenda [data-act="moodle"]'); await p.waitForTimeout(200);
    await p.setInputFiles("#mdFile", { name: "icalexport.ics", mimeType: "text/calendar", buffer: Buffer.from(v2) }); await p.waitForTimeout(300);
    rows = await p.$$eval("#sheetRoot .pick-row", (e) => e.map((x) => x.dataset.k));
    check("Đồng bộ lần ba: chỉ còn việc không có trong file", rows.join() === "del", rows.join());
    await p.check('#sheetRoot .pick-row[data-k="del"] input'); await p.click("#evAdd"); await p.waitForTimeout(300);
    st = await store(p);
    check("Đồng bộ: tick gỡ thì việc bị huỷ rời lịch và để lại dấu xoá", /gỡ 1 mốc/.test(await txt(p, "#toast")) && !st[AG].items.some((a) => /Devoir maison 3/.test(a.title)) && Object.keys(st[AG].gone || {}).length === 1, await txt(p, "#toast"));
    // việc đã đánh dấu xong không bị đề nghị gỡ; lịch lặp hằng tuần thành nhiều buổi
    const v3 = cal([
      [`UID:201@ade.example.org`, "SUMMARY:TD Électronique", `DTSTART;TZID=Europe/Paris:${ymd(1)}T083000`, `DTEND;TZID=Europe/Paris:${ymd(1)}T103000`, "RRULE:FREQ=WEEKLY;COUNT=4", "LOCATION:Salle 14-15 203"],
    ]);
    await p.click('#v-agenda [data-act="moodle"]'); await p.waitForTimeout(200);
    await p.setInputFiles("#mdFile", { name: "ADECal.ics", mimeType: "text/calendar", buffer: Buffer.from(v3) }); await p.waitForTimeout(300);
    rows = await p.$$eval("#sheetRoot .pick-row", (e) => e.map((x) => ({ k: x.dataset.k, t: x.textContent })));
    check("Đồng bộ thời khoá biểu: buổi lặp hằng tuần thành 4 buổi, không đòi gỡ việc của Moodle", rows.length === 4 && rows.every((r) => r.k === "add" && /TD Électronique/.test(r.t) && r.t.includes("08:30–10:30")), JSON.stringify(rows));
    await p.click("#evAdd"); await p.waitForTimeout(300);
    st = await store(p);
    check("Đồng bộ thời khoá biểu: 4 buổi vào lịch, mỗi buổi một ngày", new Set(st[AG].items.filter((a) => a.title === "TD Électronique").map((a) => a.date)).size === 4);
    await p.reload({ waitUntil: "load" }); await catReady(p); await p.waitForTimeout(600);
    await tab(p, "home");
    b = await bar(p);
    check("Tải lại sau khi đồng bộ: dải báo thi lấy kỳ thi gần nhất (TP noté, còn 9 ngày) và báo còn 1 kỳ thi nữa", /còn9ngày/.test(b.t.replace(/ /g, "")) && /TP noté de physique/.test(b.t) && /\+1/.test(b.t) && /Còn 1 kỳ thi nữa/.test(b.aria), JSON.stringify(b));
    await lookAt(p, "Hôm nay có dải báo kỳ thi");
    await p.click("#hExam"); await p.waitForTimeout(200);
    check("Dải báo thi: bấm vào thì mở Lịch", await vis(p, "#v-agenda"));
    await p.close();
  }

  // --- D. Dải báo kỳ thi ở đầu trang Hôm nay ---
  {
    let p = await open();
    check("Dải báo thi: người mới chưa có lịch thì ẩn", (await bar(p)).hidden);
    await p.close();
    p = await withAgenda([ev({ id: "x1", type: "exam", title: "Examen de Mathématiques", date: plus(40), time: "09:00", location: "Amphi B" })]);
    let b = await bar(p);
    check("Dải báo thi: kỳ thi còn 40 ngày vẫn báo (không gấp)", !b.hidden && /còn40ngày/.test(b.t.replace(/ /g, "")) && /Examen de Mathématiques/.test(b.t) && /09:00 · Amphi B/.test(b.t) && !/urgent/.test(b.cls) && /is-exam/.test(b.cls), JSON.stringify(b));
    check("Hôm nay: kỳ thi còn xa không chiếm thẻ việc nên làm ngay", !/Thi /.test(await txt(p, "#hNow")) && /Examen de Mathématiques/.test(await txt(p, "#hUpcoming")), await txt(p, "#hNow"));
    await p.close();
    p = await withAgenda([ev({ id: "x1", type: "exam", title: "Partiel d'Optique", date: plus(0), time: "14:00" }), ev({ id: "x2", type: "exam", title: "Partiel de Chimie", date: plus(6) }), ev({ id: "x3", type: "exam", title: "Oral", date: plus(30) })]);
    b = await bar(p);
    check("Dải báo thi: thi hôm nay thì ghi Hôm nay, tô gấp, và đếm 2 kỳ thi còn lại", /Hôm ?nay/.test(b.t) && /Partiel d'Optique/.test(b.t) && /urgent/.test(b.cls) && /\+2/.test(b.t) && /Thi hôm nay: Partiel d'Optique/.test(b.aria), JSON.stringify(b));
    await lookAt(p, "Hôm nay khi có thi hôm nay");
    await p.close();
    p = await withAgenda([ev({ id: "x1", type: "exam", title: "Partiel de Chimie", date: plus(1), time: "08:00" })]);
    b = await bar(p);
    check("Dải báo thi: thi ngày mai thì ghi Ngày mai", /Ngày ?mai/.test(b.t) && /urgent/.test(b.cls), JSON.stringify(b));
    await p.close();
    p = await withAgenda([ev({ id: "x1", type: "exam", title: "Partiel de Chimie", date: plus(6), time: "08:00" })]);
    check("Hôm nay: thi trong 7 ngày thành việc nên làm ngay", /Thi còn 6 ngày: Partiel de Chimie/.test(await txt(p, "#hNow")), await txt(p, "#hNow"));
    await p.close();
    p = await withAgenda([ev({ id: "x1", type: "deadline", title: "Rapport de stage", date: plus(2), time: "23:59" })]);
    b = await bar(p);
    check("Dải báo thi: không có kỳ thi thì báo hạn nộp trong 3 ngày", !b.hidden && /is-due/.test(b.cls) && /Hạn nộp/.test(b.t) && /Rapport de stage/.test(b.t) && /còn2ngày/.test(b.t.replace(/ /g, "")), JSON.stringify(b));
    await p.close();
    p = await withAgenda([ev({ id: "x1", type: "deadline", title: "Rapport de stage", date: plus(5) }), ev({ id: "x2", type: "exam", title: "Examen lointain", date: plus(75) }), ev({ id: "x3", type: "exam", title: "Examen fait", date: plus(4), done: true }), ev({ id: "x4", type: "exam", title: "Examen passé", date: plus(-2) })]);
    check("Dải báo thi: hạn nộp còn xa, thi quá 60 ngày, thi đã xong hay đã qua thì không báo", (await bar(p)).hidden);
    check("Hôm nay: hạn nộp còn 5 ngày chưa thành việc nên làm ngay", !/Hạn nộp/.test(await txt(p, "#hNow")), await txt(p, "#hNow"));
    await p.close();
    const long = "Examen terminal de Mathématiques pour l'ingénieur et méthodes numériques appliquées (session 1)";
    for (const width of [320, 390]) {
      p = await withAgenda([ev({ id: "x1", type: "exam", title: long, date: plus(12), time: "08:30", end: "11:30", location: "Bâtiment Esclangon, amphithéâtre Durand, niveau Saint-Bernard" }), ev({ id: "x2", type: "exam", title: "Oral", date: plus(13) })], { width });
      const g = await p.evaluate(() => { const e = document.querySelector("#hExam"), r = e.getBoundingClientRect(), s = e.querySelector(".xb-1 strong"), w = e.querySelector(".xb-t > small"); return { l: Math.round(r.left), r: Math.round(innerWidth - r.right), h: Math.round(r.height), cutT: s.scrollWidth > s.clientWidth, cutW: w.scrollWidth > w.clientWidth, ell: getComputedStyle(s).textOverflow, over: window.__wide() }; });
      check(`Dải báo thi ${width}px: tên dài bị cắt bằng dấu … trong khung, không đẩy trang tràn ngang`, g.cutT && g.ell === "ellipsis" && g.over <= 0 && g.l >= 16 && g.r >= 16 && g.h <= 80, JSON.stringify(g));
      const sp = await spill(p); check(`Chữ Hôm nay ${width}px có dải báo thi tên dài: không tràn khỏi khung`, !sp.length, sp.join(" ; "));
      if (width === 320) await p.screenshot({ path: `${SHOTS}/v26-exam-bar-320.png` });
      await p.close();
    }
  }

  // --- E. Hộp Gmail đang kết nối không có mail trường ---
  {
    const p = await open({ cfg: { noMail: true } });
    await p.click('#hMail [data-act="read-mail"]'); await p.waitForTimeout(800);
    const msg = await txt(p, "#hMail [data-mailmsg]");
    check("Mail: hộp Gmail không có mail trường thì báo rõ là không thấy trong 120 ngày", /Không thấy mail trường nào trong 120 ngày qua/.test(msg), msg);
    check("Mail: Hôm nay hiện lời nhắc ghi rõ hộp đang kết nối, kèm nút xem cách sửa", (await vis(p, "#hMail .mail-hint")) && /hoc\.tro@gmail\.com/.test(await txt(p, "#hMail .mail-hint")) && (await vis(p, '#hMail [data-act="mail-help"]')) && !/sẽ được tóm tắt ở đây/.test(await txt(p, "#hMail")));
    const cs = (await calls(p)).filter((c) => c.kind === "mcp");
    check("Mail: thư mình gửi đi không bị tính là mail trường (-in:sent)", / -in:sent /.test(cs[0].input.query) && /list:sorbonne-universite\.fr/.test(cs[0].input.query), cs[0].input.query);
    check("Mail: dò rộng 120 ngày chỉ lấy mã luồng, rồi hỏi mục Đã gửi để biết hộp đang kết nối", cs.length === 4 && /newer_than:120d/.test(cs[1].input.query) && cs[1].input.view === "THREAD_VIEW_IDS_ONLY" && cs[1].input.pageSize === 1 && cs[2].input.query === "in:sent" && cs[2].input.pageSize === 1 && cs[3].tool === "get_thread" && cs[3].input.messageFormat === "METADATA_ONLY", JSON.stringify(cs.map((c) => c.input)));
    check("Mail: nút đọc mail bấm lại được sau khi chẩn đoán", !(await p.$eval('#hMail [data-act="read-mail"]', (x) => x.disabled)));
    await lookAt(p, "Hôm nay khi hộp Gmail không có mail trường");
    await p.click('#hMail [data-act="mail-help"]'); await p.waitForTimeout(250);
    check("Mail: bảng cách sửa có 3 bước, ghi hộp đang kết nối, có lối đồng bộ Moodle", (await p.$$("#sheetRoot .loop li")).length === 3 && /hoc\.tro@gmail\.com/.test(await txt(p, "#sheetRoot")) && (await vis(p, '#sheetRoot [data-act="moodle"]')));
    { const ln = await p.$eval('#sheetRoot .loop a[href="https://claude.ai/customize/connectors"]', (x) => { const r = x.getBoundingClientRect(), s = x.closest(".sheet").getBoundingClientRect(); return { target: x.target, rel: x.rel, text: x.textContent, inside: r.left >= s.left - 0.5 && r.right <= s.right + 0.5 && r.width > 20 }; }).catch(() => null);
      check("Mail: bảng cách sửa có liên kết tới trang kết nối Gmail của Claude (mở thẻ mới, chữ nằm gọn trong bảng)", !!ln && ln.target === "_blank" && /noopener/.test(ln.rel) && ln.text === "claude.ai/customize/connectors" && ln.inside, JSON.stringify(ln));
      check("Mail: bảng cách sửa nói rõ hộp được chọn lúc nối Gmail và cách chọn hộp khác", /không tự đổi được/.test(await txt(p, "#sheetRoot .loop")) && /màn chọn tài khoản của Google/.test(await txt(p, "#sheetRoot .loop")) && !/Cài đặt → Connectors/.test(await txt(p, "#sheetRoot"))); }
    await lookAt(p, "bảng cách sửa khi không thấy mail trường");
    await p.click('#sheetRoot [data-act="moodle"]'); await p.waitForTimeout(250);
    check("Mail: từ bảng cách sửa mở được bảng đồng bộ Moodle", !!(await p.$("#sheetRoot #mdFile")));
    await p.keyboard.press("Escape"); await p.waitForTimeout(200);
    await tab(p, "inbox");
    check("Mail: Hộp thư cũng hiện lời nhắc", await vis(p, "#mList .mail-hint"));
    await lookAt(p, "Hộp thư khi Gmail không có mail trường");
    await p.reload({ waitUntil: "load" }); await catReady(p); await p.waitForTimeout(700);
    await tab(p, "home");
    check("Mail: lời nhắc còn nguyên sau khi tải lại", (await vis(p, "#hMail .mail-hint")) && (await store(p))["data/users/u1/mail"]?.diag?.none === true);
    await p.evaluate(() => (window.__cfg.noMail = false));
    await p.click('#hMail [data-act="read-mail"]');
    await p.waitForSelector("#evAdd", { timeout: 6000 });
    await p.keyboard.press("Escape"); await p.waitForTimeout(250);
    check("Mail: khi hộp thư có mail trường thì lời nhắc tự mất", !(await p.$("#hMail .mail-hint")) && !(await store(p))["data/users/u1/mail"].diag);
    await p.close();
    const q = await open({ cfg: { oldMailOnly: true } });
    await q.click('#hMail [data-act="read-mail"]'); await q.waitForTimeout(700);
    const m2 = await txt(q, "#hMail [data-mailmsg]");
    check("Mail: hộp thư từng có mail trường nhưng tuần này không có thì chỉ báo nhẹ, không nhắc sửa", /Không có mail trường nào trong 7 ngày qua\. Thử chọn 30 ngày/.test(m2) && !(await q.$("#hMail .mail-hint")) && (await calls(q)).filter((c) => c.kind === "mcp").length === 2, m2);
    await q.close();
    for (const [cfg, want, label] of [[{ noMail: true, noSent: true }, "", "hộp chưa gửi thư nào"], [{ noMail: true, authEnc: true }, "hoc.tro@gmail.com", "địa chỉ viết dạng %40"], [{ noMail: true, noAuthUser: true }, "hoc.tro@gmail.com", "lấy từ người gửi của thư Đã gửi"], [{ noMail: true, noAuthUser: true, badSender: true }, "", "người gửi không phải địa chỉ"]]) {
      const r = await open({ cfg });
      await r.click('#hMail [data-act="read-mail"]'); await r.waitForTimeout(800);
      const m = await txt(r, "#hMail [data-mailmsg]"), hint = await r.$eval("#hMail .mail-hint", (e) => e.innerHTML).catch(() => "");
      check(`Mail: nhận ra hộp đang kết nối (${label})`, /Không thấy mail trường nào/.test(m) && (want ? hint.includes(`>${want}<`) : hint.length > 40 && !/@|Học Trò/.test(hint)), m + " | " + hint.slice(0, 200));
      await r.close();
    }
  }
}

(async () => {
  browser = await chromium.launch({ args: (process.env.LARGS || "").split(" ").filter(Boolean) }); // vd LARGS="--force-device-scale-factor=3" DSF=3: viền lẻ px làm tròn theo điểm ảnh thiết bị như máy thật
  if (process.env.ONLY === "18") { await sec18(); return finish(); }
  if (process.env.ONLY === "19") { await sec19(); return finish(); }
  if (process.env.ONLY === "20") { await secNarrow(); return finish(); }
  if (process.env.ONLY === "21") { await sec21(); return finish(); }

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
    if (PIC) { const g = await picGeom(p, "#fCat svg.cat-idle"); check("Hình dán (màn chọn phiên tập trung, chưa chạy): hình bay đi hiện trọn trong khung, đúng tỉ lệ ảnh gốc", shown(g, "fly"), JSON.stringify(g)); }
    else check("Tập trung (chưa chạy): mèo vẽ nét ngồi chờ", await vis(p, "#fCat svg.cat-idle .cat-head"));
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
    await p.reload({ waitUntil: "load" }); await catReady(p); await p.waitForTimeout(600);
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
    await q.reload({ waitUntil: "load" }); await catReady(q); await q.waitForTimeout(500);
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
    if (PIC) { const g5 = await picGeom(p, "#sDoneMascot svg.cat-five"); check("Hình dán (ôn xong): hình vỗ tay chúc mừng hiện trọn trong khung, đúng tỉ lệ ảnh gốc", shown(g5, "clap") && g5.hearts === 0 && g5.bub === 0, JSON.stringify(g5)); }
    else check("Mèo (ôn xong): mèo vui vẽ nét chúc mừng", await vis(p, "#sDoneMascot svg.cat-happy .cat-head"));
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
    check("Mail lỗi: hướng dẫn kết nối lại Gmail, ghi đúng trang kết nối", /kết nối lại/.test(await txt(q, "#hMail")) && /claude\.ai\/customize\/connectors/.test(await txt(q, "#hMail")), await txt(q, "#hMail [data-mailmsg]"));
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
    await r.goto("https://app.test/#course", { waitUntil: "load" }); await r.reload({ waitUntil: "load" }); await catReady(r); await r.waitForTimeout(800);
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
    await p.reload({ waitUntil: "load" }); await catReady(p); await p.waitForTimeout(800);
    check("Tải lại: phiên tập trung vẫn tiếp tục", /Đang tập trung/.test(await txt(p, "#wFocus")));
    await p.click("#wFocus"); await p.click("#fStop");
    check("Dừng sớm (< 5 phút): hỏi lại trước khi dừng", /Cố thêm chút nữa/.test(await txt(p, "#sheetRoot")));
    await p.click("#cfYes"); await p.waitForTimeout(200);
    st = await store(p);
    check("Dừng sớm: xoá phiên đang chạy", !st["data/users/u1/focus"]?.endAt);
    const now = NOW();
    await setStore(p, { "data/users/u1/focus": { subject: "free", start: now - 26 * 60000, endAt: now - 60000, dur: 25, goal: "Ôn chương 2", notes: ["Mua pin máy tính"] } });
    await p.reload({ waitUntil: "load" }); await catReady(p); await p.waitForTimeout(900);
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
    await q.reload({ waitUntil: "load" }); await catReady(q); await q.waitForTimeout(700);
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
    await q.reload({ waitUntil: "load" }); await catReady(q); await q.waitForTimeout(700);
    check("Đủ 3 mục tiêu, hết hạn gần: việc nên làm là nghỉ ngơi", /Xong 3 mục tiêu hôm nay/.test(await txt(q, "#hNow")) && !(await q.$("#hNow .now-acts")), await txt(q, "#hNow"));
    await q.click("#hStreak");
    check("Lịch nhiệt: hôm nay có viền vàng", await q.$eval("#sheetRoot .heat i.today", (e) => e.classList.contains("gold")));
    check("Mục tiêu: cả 3 vòng đã xong", (await q.$$("#sheetRoot .qdot.done")).length === 3);
    await q.close();
    // tổng phút tập trung; chậu cây lớn theo thẻ đã thuộc
    const r = await open({ seed: true });
    const mature = Array.from({ length: 10 }, (_, i) => ({ id: "m" + i, front: "Q" + i, back: "A" + i, ef: 2.5, interval: i < 8 ? 30 : 4, reps: 4, lapses: 0, due: "2099-01-01" }));
    await setStore(r, { "data/users/u1/atoms": { list: { free: { min: 60, n: 2 } } }, "data/users/u1/deck-c1": { cards: mature } });
    await r.reload({ waitUntil: "load" }); await catReady(r); await r.waitForTimeout(700);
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
    await p.goto("https://app.test/#home", { waitUntil: "load" }); await p.reload({ waitUntil: "load" }); await catReady(p); await p.waitForTimeout(900);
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
    const reopen = async (p, hash) => { await p.goto("https://app.test/" + hash, { waitUntil: "load" }); await p.reload({ waitUntil: "load" }); await catReady(p); await p.waitForTimeout(700); };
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
    check(PIC ? "Tập trung: hình dán chạy bộ hiện cùng khi phiên đang chạy" : "Tập trung: mèo đeo kính nằm đọc vở học cùng khi phiên đang chạy", await vis(p, "#fCat svg.cat-study"));
    if (PIC) { const g = await picGeom(p, "#fCat svg.cat-study"); check("Hình dán (chạy bộ, lúc phiên đang chạy): ảnh hiện trọn trong khung, đúng tỉ lệ ảnh gốc", shown(g, "run"), JSON.stringify(g)); }
    else { const g = await catGeom(p, "#fCat svg.cat-study"); check("Mèo (dáng nằm đọc vở): hình vẽ trọn trong khung, không có nét hỏng, đeo kính có 2 mắt", drawn(g) && g.eyes === 2, JSON.stringify(g)); }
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
    const reopen = async (p, hash = "#home") => { await p.goto("https://app.test/" + hash, { waitUntil: "load" }); await p.reload({ waitUntil: "load" }); await catReady(p); await p.waitForTimeout(900); };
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
    if (PIC) { const g = await picGeom(p, "#sheetRoot .sc-cat svg.cat-sad"); check("Hình dán (thoát phiên nghiêm): hình mặt xị hiện trọn trong khung, đúng tỉ lệ ảnh gốc", shown(g, "squish"), JSON.stringify(g)); }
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
    { const sf = await w.evaluate(() => { const el = document.querySelector("#stInsight"), r = el.getBoundingClientRect(), c = getComputedStyle(el, "::before"), L = r.left + parseFloat(c.left) + parseFloat(c.marginLeft), T = r.top + parseFloat(c.top), R = L + parseFloat(c.width), B = T + parseFloat(c.height);
        const boxes = []; const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let n; while ((n = tw.nextNode())) { if (!n.textContent.trim()) continue; const rg = document.createRange(); rg.selectNodeContents(n); boxes.push(...rg.getClientRects()); }
        el.querySelectorAll("svg, img").forEach((k) => boxes.push(k.getBoundingClientRect()));
        let pv = el.previousElementSibling; while (pv && !pv.getBoundingClientRect().height) pv = pv.previousElementSibling;
        return { hits: boxes.filter((k) => k.width && k.height && k.left < R && k.right > L && k.top < B && k.bottom > T).length, room: Math.round((T - pv.getBoundingClientRect().bottom) * 10) / 10, inCard: L >= r.left && R <= r.right, ring: /viewBox=.0 0 40 30/.test(decodeURIComponent(c.backgroundImage)) }; });
      check("Phân tích tuần: kẹp tài liệu có khoen kẹp mép trên thẻ (lệch phải, không đè chữ), khoen không chạm thanh chọn Tổng/Ngày/Tuần ở trên", sf.ring && sf.hits === 0 && sf.room >= 3 && sf.inCard, JSON.stringify(sf)); }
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
    if (PIC) { const g = await picGeom(p, "#sList .empty svg.cat-idle"); check("Hình dán (chưa có đề thi): hình tự tin hiện trọn trong khung, đúng tỉ lệ ảnh gốc", shown(g, "confident"), JSON.stringify(g)); }
    else check("Luyện đề: màn trống có mèo vẽ nét ngồi chờ", await vis(p, "#sList .empty svg.cat-idle .cat-head"));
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
    await p.evaluate(() => { window.__cfg.slowJson = 1800; }); // Claude trả lời chậm: kịp nhìn thẻ chờ
    await p.click('#sheetRoot [data-act="ex-go"][data-n="0"]'); await p.waitForTimeout(450);
    check("Luyện đề: trong lúc Claude soạn bài có thẻ chờ kèm nhân vật và dòng 'đang soạn bài tương tự'", (await vis(p, "#drBody .dr-wait svg.cat-idle")) && /Claude đang soạn bài tương tự/.test(await txt(p, "#drBody .dr-wait")), await txt(p, "#drBody"));
    if (PIC) { const g = await picGeom(p, "#drBody .dr-wait svg.cat-idle"); check("Hình dán (thẻ chờ soạn bài): hình tự tin hiện trọn trong khung, đúng tỉ lệ ảnh gốc", shown(g, "confident"), JSON.stringify(g)); }
    await p.evaluate(() => { window.__cfg.slowJson = 0; });
    await p.waitForSelector("#drBody .dr-wait", { state: "detached", timeout: 6000 }).catch(() => {}); await p.waitForTimeout(300);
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
    const reopen = async (p, hash = "#home") => { await p.goto("https://app.test/" + hash, { waitUntil: "load" }); await p.reload({ waitUntil: "load" }); await catReady(p); await p.waitForTimeout(900); };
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
    check(PIC ? "Bảng kết quả: hình dán vỗ tay chúc mừng phiên hoàn thành" : "Bảng kết quả: mèo vui chúc mừng", await vis(m, `#sheetRoot .sc-cat svg.cat-${PIC ? "five" : "happy"}`));
    if (PIC) { const g = await picGeom(m, "#sheetRoot .sc-cat svg.cat-five"); check("Hình dán (vỗ tay, phiên hoàn thành): ảnh hiện trọn trong khung, đúng tỉ lệ ảnh gốc", shown(g, "clap") && g.hearts === 0, JSON.stringify(g)); }
    else { const g = await catGeom(m, "#sheetRoot .sc-cat svg.cat-happy"); check("Mèo (dáng vui giơ chân): hình vẽ trọn trong khung, không có nét hỏng, mắt cười cong (không còn mắt tròn)", drawn(g) && g.eyes === 0, JSON.stringify(g)); }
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
    check(PIC ? "Bảng hỏi 'đi đâu thế': hình dán chào mừng trở lại" : "Bảng hỏi 'đi đâu thế': mèo liếc mắt hóng chuyện bên tách trà", await vis(s, "#sheetRoot .sc-cat svg.cat-gossip"));
    if (PIC) { const g = await picGeom(s, "#sheetRoot .sc-cat svg.cat-gossip"); check("Hình dán (chào mừng trở lại): ảnh hiện trọn trong khung, đúng tỉ lệ, không kèm bong bóng hay chữ z vẽ thêm", shown(g, "welcome") && g.bub === 0 && g.dots === 0 && g.zz === 0, JSON.stringify(g)); }
    else { const g = await catGeom(s, "#sheetRoot .sc-cat svg.cat-gossip"); check("Mèo (dáng hóng chuyện): hình vẽ trọn trong khung, không có nét hỏng, có tách trà bốc khói", drawn(g) && (await s.$("#sheetRoot .sc-cat svg.cat-gossip .cat-steam")) !== null, JSON.stringify(g)); }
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
    check(PIC ? "Bảng phiên đã dừng: hình dán giật mình" : "Bảng phiên đã dừng: mèo buồn", await vis(o2, "#sheetRoot .sc-cat svg.cat-sad"));
    if (PIC) { const g = await picGeom(o2, "#sheetRoot .sc-cat svg.cat-sad"); check("Hình dán (phiên bỏ dở, giật mình): ảnh hiện trọn trong khung, đúng tỉ lệ, không kèm bong bóng hay chữ z vẽ thêm", shown(g, "startle") && g.bub === 0 && g.dots === 0 && g.zz === 0, JSON.stringify(g)); }
    else { const g = await catGeom(o2, "#sheetRoot .sc-cat svg.cat-sad"); check("Mèo (dáng buồn): hình vẽ trọn trong khung, không có nét hỏng, đuôi rũ không ve vẩy", drawn(g) && (await o2.$("#sheetRoot .sc-cat svg.cat-sad .cat-tail.wag")) === null, JSON.stringify(g)); }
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
    await r2.reload({ waitUntil: "load" }); await catReady(r2); await r2.waitForTimeout(900);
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
    check(PIC ? "Giờ ngủ: hình dán em bé ngủ trên màn che" : "Giờ ngủ: mèo ngủ trên màn che", await vis(z, "#sgCat svg.cat-sleep"));
    if (PIC) { const g = await picGeom(z, "#sgCat svg.cat-sleep"); check("Hình dán (em bé ngủ trên màn giờ ngủ): ảnh hiện trọn trong khung, đúng tỉ lệ, không kèm chữ z hay bong bóng vẽ thêm", shown(g, "baby") && g.zz === 0 && g.bub === 0, JSON.stringify(g)); }
    else { const g = await catGeom(z, "#sgCat svg.cat-sleep"); check("Mèo (dáng nằm ngủ): hình vẽ trọn trong khung, không có nét hỏng, mắt nhắm, có chữ z", drawn(g) && g.eyes === 0 && (await z.$$("#sgCat svg.cat-sleep .cat-zz text")).length === 3, JSON.stringify(g)); }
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
    check(PIC ? "Mèo Tám: màn bắt đầu có hình dán ngó nghiêng hóng chuyện và lời mời hóng drama" : "Mèo Tám: màn bắt đầu có mèo hóng chuyện bên tách trà và lời mời hóng drama", (await vis(c, "#thread .starter svg.cat-gossip")) && /Hóng drama “Électronique/.test(await txt(c, "#thread .starter h2")), await txt(c, "#thread .starter h2"));
    if (PIC) { const g = await picGeom(c, "#thread .starter svg.cat-gossip"); check("Hình dán (màn bắt đầu trò chuyện, ngó nghiêng): ảnh hiện trọn trong khung, đúng tỉ lệ, không kèm bong bóng vẽ thêm", shown(g, "peek") && g.bub === 0 && g.dots === 0, JSON.stringify(g)); }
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
    if (PIC) { const g = await picGeom(c, ".msg.a .who svg.cat-face"); const clip = await c.$eval(".msg.a .who svg.cat-face", (v) => !!v.querySelector("clipPath circle") && /^url\(#cfc\d+\)$/.test(v.querySelector("image.cat-img").parentNode.getAttribute("clip-path") || "")); check("Hình dán (ảnh đại diện Mèo Tám): mặt bạn mèo tai xanh nằm trong khung tròn 30 px", !!g && !g.err && g.bad === 0 && g.name === "face" && g.imgs === 1 && g.vector === 0 && g.w === 30 && g.nat[0] === 240 && g.nat[1] === 240 && g.solid > .2 && g.clear > .01 && clip, JSON.stringify(g) + " | clip " + clip); }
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

    // --- giao diện "tiệm kẹo hồng" và bức tranh Hôm nay ---
    const d = await open({ seed: true, clock: DAY });
    if (fontCss()) {
      const loaded = await d.evaluate(async () => { await document.fonts.ready; return [...document.fonts].filter((f) => f.status === "loaded").map((f) => f.family.replace(/["']/g, "") + " " + f.weight + (f.style === "italic" ? "i" : "")); });
      check("Giao diện: phông Yeseva One (chữ tiêu đề có chân), Nunito (chữ thường, lời thoại nghiêng đậm) và Baloo 2 (con số) được tải", loaded.some((f) => /^Yeseva One 400$/.test(f)) && loaded.some((f) => /^Nunito 900i/.test(f)) && loaded.some((f) => /^Nunito (700|800)$/.test(f)) && loaded.some((f) => /^Baloo 2 800/.test(f)), [...new Set(loaded)].join(", "));
    }
    const lk = await d.evaluate(() => { const cs = (sel, ps) => getComputedStyle(document.querySelector(sel), ps), tb = document.querySelector(".tabbar .in").getBoundingClientRect(), at = (el, k) => (el && el.getAttribute(k)) || "";
      const sc = document.querySelector("#hCat svg.scene"), r = sc.getBoundingClientRect(), say = document.querySelector("#hCat .cat-say").getBoundingClientRect(), hero = document.querySelector(".cat-hero").getBoundingClientRect();
      return { bg: cs("body").backgroundColor, dots: (cs("body").backgroundImage.match(/radial-gradient/g) || []).length, ink: cs("body").color, body: cs("body").fontFamily, hello: cs("#hHello").fontFamily, helloStyle: cs("#hHello").fontStyle, helloW: cs("#hHello").fontWeight, title: cs("#hHello").color, halo: cs("#hHello").textShadow, helloClip: cs("#hHello").webkitBackgroundClip || cs("#hHello").backgroundClip, helloBg: cs("#hHello").backgroundImage, helloFill: cs("#hHello").webkitTextFillColor, helloEdge: cs("#hHello").webkitTextStrokeColor, helloFx: cs("#hHello").filter, h1Fx: cs("#v-home .page-h h1, .page-h h1").filter, scheme: cs("html").colorScheme,
        card: cs(".card").backgroundColor, edge: cs(".card").borderTopColor, edgeW: cs(".card").borderTopWidth, hd: [".card", ".tabbar .in", ".cat-hero", ".lcd"].map((q) => /^url\("?data:image\/svg\+xml/.test(cs(q).borderImageSource) && cs(q).borderImageOutset === "2px").join(),
        native: ["#hStart", ".streak-chip", "#hDur", ".home .ht-right .icon-btn", "#hMinus"].map((q) => { const c = cs(q); return c.borderImageSource === "none" && c.borderTopStyle === "solid" && c.borderTopColor === "rgb(122, 85, 96)" && parseFloat(c.borderTopWidth) >= 1 && /^(999px|50%)$/.test(c.borderTopLeftRadius); }).join(),
        mids: [...new Set([...document.querySelectorAll("body *")].map((el) => { const c = getComputedStyle(el); if (c.borderImageSource === "none") return null; const m = /width='(\d+)'/.exec(decodeURIComponent(c.borderImageSource)); return m ? +m[1] - 2 * parseFloat(c.borderImageSlice) : null; }).filter((v) => v !== null))].sort((a, b) => a - b).join(), btn: cs("#hStart").backgroundColor, btnInk: cs("#hStart").color,
        day: sc.classList.contains("scene-day"), base: at(sc.querySelector("rect"), "fill"), pat: sc.querySelectorAll("defs pattern circle").length, patFill: [...sc.querySelectorAll("rect")].filter((x) => /^url\(#pd/.test(at(x, "fill"))).length,
        laceH: [...sc.querySelectorAll("path")].filter((x) => /9\.6\) scale\(\.4\)/.test(at(x, "transform"))).length, waveT: sc.querySelectorAll('circle[cy="10"][r="10.6"]').length, waveB: sc.querySelectorAll('circle[cy="200"][r="10.6"]').length, paths: sc.querySelectorAll("path").length,
        ratio: +(r.width / r.height).toFixed(2), sceneW: Math.round(r.width), heroW: Math.round(hero.width),
        ribbon: cs("#hCat .cat-say", "::before").backgroundColor, tails: (cs("#hCat .cat-say", "::after").backgroundImage.match(/url\(/g) || []).length, sayIn: say.left - 15 >= hero.left + 2 && say.right + 15 <= hero.right - 2, sayOver: Math.round(r.bottom - say.top), sayStyle: cs("#hCat .cat-say").fontStyle,
        ears: document.querySelectorAll("#wFocus .lcd-ear").length, lcd: cs(".lcd").backgroundColor, tabGap: Math.round(innerHeight - tb.bottom), lace: cs(".tabbar .in", "::before").backgroundImage, film: cs("#hInsight .film").backgroundColor, tail: document.querySelector("#hCat .cat-tail") ? cs("#hCat .cat-tail").animationName : "" }; });
    check("Giao diện: nền hồng phấn chấm bi trắng, chữ nâu ca cao (không đen), một giao diện sáng duy nhất", lk.bg === "rgb(255, 217, 227)" && lk.dots === 2 && lk.ink === "rgb(92, 58, 61)" && lk.scheme === "light", JSON.stringify(lk));
    check("Giao diện: chữ tiêu đề có chân Yeseva One kiểu kim loại bóng màu hồng (dải chuyển màu cắt theo nét chữ, nét viền mận đậm, viền trắng như hình dán, không dùng bóng chữ đè lên ruột chữ), chữ thường Nunito", /^"?Yeseva One/.test(lk.hello) && lk.helloStyle === "normal" && /^"?Nunito/.test(lk.body) && lk.title === "rgb(217, 63, 114)" && lk.helloClip === "text" && (lk.helloBg.match(/linear-gradient/g) || []).length === 1 && lk.helloFill === "rgba(0, 0, 0, 0)" && lk.helloEdge === "rgb(110, 29, 64)" && lk.halo === "none" && (lk.helloFx.match(/drop-shadow\(rgb\(255, 255, 255\)/g) || []).length === 4 && lk.h1Fx === lk.helloFx, JSON.stringify({ hello: lk.hello, style: lk.helloStyle, clip: lk.helloClip, fill: lk.helloFill, edge: lk.helloEdge, halo: lk.halo, fx: lk.helloFx.slice(0, 90) }));
    check("Giao diện: thẻ trắng sữa viền nâu hồng dịu (không đen, nhạt hơn nét của hình), nét viền mảnh 1–1,5 px như nét icon, nút chính màu hồng nhạt chữ nâu đỏ đậm", lk.card === "rgb(255, 252, 253)" && lk.edge === "rgb(122, 85, 96)" && parseFloat(lk.edgeW) >= 1 && parseFloat(lk.edgeW) <= 1.5 && lk.btn === "rgb(255, 189, 205)" && lk.btnInk === "rgb(90, 34, 52)", JSON.stringify({ card: lk.card, edge: lk.edge, edgeW: lk.edgeW, btn: lk.btn, btnInk: lk.btnInk }));
    check("Giao diện: thẻ, thanh tab, tranh Hôm nay và đồng hồ có viền nét mực vẽ tay (ảnh SVG, nét vắt lên mép 2 px) như nét của icon hình", lk.hd === "true,true,true,true", lk.hd);
    check("Giao diện: nút viên thuốc (Bắt đầu, chip chuỗi ngày, ô số phút) và nút tròn (đầu trang, nút −) dùng viền liền của trình duyệt cùng màu mực, bo tròn hết cỡ: không ghép từ mảnh ảnh nên không gãy ở chỗ nối, không hiện vạch ngang khi nút cao lên", lk.native === "true,true,true,true,true", lk.native);
    check("Giao diện: ảnh viền vẽ tay chỉ có đoạn giữa ngắn (≤ 4 px) cho trình duyệt kéo giãn, khung thấp hay hẹp cũng không phải ép phần giữa (ép mạnh thì iPhone hiện vạch mờ ở chỗ nối)", lk.mids !== "" && lk.mids.split(",").every((v) => +v >= 0 && +v <= 4), lk.mids);
    { // đo độ dày nét mực của ảnh viền: vẽ ảnh SVG phóng to 10 lần, cộng độ phủ theo cột giữa (cạnh trên và cạnh dưới là đoạn thẳng)
      const rw = await d.evaluate(async () => { const out = {};
        for (const [k, q] of [["card", ".card"], ["tab", ".tabbar .in"], ["hero", ".cat-hero"]]) {
          const m = /^url\("(.*)"\)$/.exec(getComputedStyle(document.querySelector(q)).borderImageSource); if (!m) { out[k] = null; continue; }
          const img = new Image(); img.src = m[1]; await img.decode(); const z = 10, W = img.naturalWidth * z, H = img.naturalHeight * z;
          const c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d"); g.drawImage(img, 0, 0, W, H);
          const a = g.getImageData(Math.round(W / 2), 0, 1, H).data; let t = 0, b = 0;
          for (let y = 0; y < H; y++) (y < H / 2 ? (t += a[y * 4 + 3] / 255) : (b += a[y * 4 + 3] / 255));
          out[k] = [+(t / z).toFixed(2), +(b / z).toFixed(2)]; }
        return out; });
      check("Giao diện: nét viền khung mảnh và đều tay cỡ nét icon hình (cạnh trên 1,1–1,35 px, cạnh dưới chỉ đậm hơn tối đa 0,2 px), không còn nét 2–3 px hay nét run đậm nhạt", Object.values(rw).every((v) => v && v[0] >= 1.1 && v[0] <= 1.35 && v[1] >= v[0] - .05 && v[1] - v[0] <= .2), JSON.stringify(rw));
    }
    check("Giao diện: Hôm nay mở đầu bằng bức tranh nền hồng chấm bi (ban ngày), phủ hết chiều ngang thẻ, tỉ lệ 9:5", lk.day && lk.base === "#ffc4d2" && lk.pat === 2 && lk.patFill === 1 && Math.abs(lk.ratio - 1.8) < .05 && lk.heroW - lk.sceneW <= 6, JSON.stringify({ day: lk.day, base: lk.base, pat: lk.pat, patFill: lk.patFill, ratio: lk.ratio, sceneW: lk.sceneW, heroW: lk.heroW }));
    check("Giao diện: bức tranh có viền sóng trắng ở mép trên (kèm 16 trái tim) và ở mép dưới" + (PIC ? ", không còn cảnh hiên gỗ nhiều nét" : ""), lk.laceH === 16 && lk.waveT === 18 && lk.waveB === 18 && (!PIC || lk.paths < 40), JSON.stringify({ laceH: lk.laceH, waveT: lk.waveT, waveB: lk.waveB, paths: lk.paths }));
    check("Giao diện: lời nhân vật nằm trên dải ruy băng trắng có hai đuôi hồng, đè lên mép dưới bức tranh, không chạm viền thẻ", lk.ribbon === "rgb(255, 252, 253)" && lk.tails === 2 && lk.sayIn && lk.sayOver >= 10 && lk.sayOver <= 34 && lk.sayStyle === "italic", JSON.stringify({ ribbon: lk.ribbon, tails: lk.tails, sayIn: lk.sayIn, sayOver: lk.sayOver }));
    check("Giao diện: đồng hồ màu hồng có 2 tai; cuộn phim tuần màu hồng", lk.ears === 2 && lk.lcd === "rgb(255, 189, 205)" && lk.film === "rgb(255, 185, 203)", JSON.stringify({ ears: lk.ears, lcd: lk.lcd, film: lk.film }));
    check("Giao diện: thanh điều hướng nằm dưới đáy màn hình, có viền ren", lk.tabGap >= 0 && lk.tabGap <= 40 && /gradient/.test(lk.lace), JSON.stringify({ gap: lk.tabGap, lace: lk.lace.slice(0, 60) }));
    { // chi tiết văn phòng phẩm vẽ lại bằng SVG/CSS (không cắt ảnh): sao pixel, kẹp tài liệu có khoen, kẹp giấy, đinh ghim, giấy caro, giấy ô li, ruy băng khuông nhạc
      await tab(d, "study"); await tab(d, "home");
      const dc = await d.evaluate(() => { const cs = (q, ps) => { const e = document.querySelector(q); return e ? getComputedStyle(e, ps) : null; }, img = (q, ps) => (cs(q, ps) || {}).backgroundImage || "", pe = (q, ps) => (cs(q, ps) || {}).pointerEvents || "";
        const svg = (q, ps) => /^url\("data:image\/svg\+xml/.test(img(q, ps));
        const ins = document.querySelector("#hInsight").getBoundingClientRect(), mail = document.querySelector("#hMail").getBoundingClientRect();
        return { star: svg(".page-h h1", "::after") && /crispEdges/.test(img(".page-h h1", "::after")), ring: svg("#hInsight", "::before") && pe("#hInsight", "::before") === "none" && /viewBox=.0 0 40 30/.test(decodeURIComponent(img("#hInsight", "::before"))), ringFit: (() => { // kẹp không đè chữ, mũi tên hay hình nào trong thẻ; khoen nhô lên không chạm khối phía trên
            const el = document.querySelector("#hInsight"), r = el.getBoundingClientRect(), c = getComputedStyle(el, "::before"), L = r.left + parseFloat(c.left) + parseFloat(c.marginLeft), T = r.top + parseFloat(c.top), R = L + parseFloat(c.width), B = T + parseFloat(c.height);
            const boxes = []; const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) { if (!n.textContent.trim()) continue; const rg = document.createRange(); rg.selectNodeContents(n); boxes.push(...rg.getClientRects()); }
            el.querySelectorAll("svg, img").forEach((k) => boxes.push(k.getBoundingClientRect()));
            const hits = boxes.filter((k) => k.width && k.height && k.left < R && k.right > L && k.top < B && k.bottom > T).length, prev = el.previousElementSibling.getBoundingClientRect();
            return { hits, room: Math.round((T - prev.bottom) * 10) / 10, mid: Math.round(((L + R) / 2 - (r.left + r.width / 2)) * 10) / 10 }; })(), clip: svg("#hMail", "::before") && pe("#hMail", "::before") === "none" && svg(".course-card", "::before"),
          gingham: (img(".timer-card").match(/linear-gradient/g) || []).length === 2 && cs(".timer-card").backgroundSize.split(",").every((x) => x.trim() === "16px 16px"), ginghamSize: cs(".timer-card").backgroundSize, grid: (img(".flash .face").match(/linear-gradient/g) || []).length === 2,
          staff: ["#v-home", "#v-study", "#v-review", "#v-agenda", "#v-inbox"].every((q) => svg(q, "::after") && /ellipse/.test(decodeURIComponent(img(q, "::after")))), staffW: parseFloat(cs("#v-home", "::after").width),
          pin: (() => { const t = document.createElement("div"); t.className = "ins-tip"; document.body.append(t); const ok = /^url\("data:image\/svg\+xml/.test(getComputedStyle(t, "::before").backgroundImage) && (getComputedStyle(t).backgroundImage.match(/linear-gradient/g) || []).length === 2 && getComputedStyle(t, "::before").pointerEvents === "none"; t.remove(); return ok; })(),
          wide: window.__wide(), insW: Math.round(ins.width), mailW: Math.round(mail.width) }; });
      check("Giao diện: chi tiết dán sổ vẽ lại bằng SVG/CSS: sao pixel cạnh tiêu đề trang, kẹp tài liệu có khoen tròn ở giữa mép trên thẻ Tuần này (không đè chữ hay mũi tên, khoen không chạm khối phía trên), kẹp giấy trên ô mail và thẻ tài liệu (không nhận chạm), đinh ghim trên tờ ghi chú giấy caro vàng bơ, giấy caro xanh bạc hà ở đồng hồ, giấy ô li ở mặt thẻ ôn, ruy băng khuông nhạc cuối các trang chính, không làm trang tràn ngang", dc.star && dc.ring && dc.ringFit.hits === 0 && dc.ringFit.room >= 1 && Math.abs(dc.ringFit.mid) <= 1 && dc.clip && dc.pin && dc.gingham && dc.grid && dc.staff && dc.staffW === 190 && dc.wide <= 0, JSON.stringify(dc));
    }
    check(PIC ? "Nhân vật: chưa học thì hình dán giơ tay quyết tâm, 5 tim rỗng, lời thoại mời học" : "Mèo: chưa học thì ngồi chờ, 5 tim rỗng, lời thoại mời học, đuôi ve vẩy", (await d.getAttribute("#hCat", "data-mood")) === "idle" && (await vis(d, "#hCat svg.cat-idle")) && /Hôm nay học gì nè/.test(await txt(d, "#hCat .cat-say")) && (PIC || lk.tail === "cat-tail"), (await txt(d, "#hCat .cat-say")) + " | " + lk.tail);
    const aria0 = (await d.getAttribute("#hCat", "aria-label")) || "";
    check("Hôm nay: nhãn đọc màn hình của bức tranh nói điểm và số tim, không gọi tên nhân vật", /^Điểm hôm nay 0 trên 100, 0 trên 5 trái tim/.test(aria0) && !/Mèo Tám/.test(aria0), aria0);
    if (PIC) { const h = await heroPic(d), sway = await d.$eval("#hCat image.cat-img", (e) => getComputedStyle(e).animationName); check("Hình dán trong tranh (giơ tay quyết tâm): nằm trọn trong tranh, phía trên dải ruy băng, không lẫn bản vẽ nét, đung đưa nhè nhẹ", above(h, "suit") && sway === "st-sway", JSON.stringify(h) + " | " + sway); }
    await d.click("#hCat"); await d.waitForTimeout(250);
    check("Bảng điểm: mèo, 5 tim và lời giải thích mỗi tim 20 điểm", (await vis(d, "#sheetRoot .sc-cat svg.cat")) && (await d.$$("#sheetRoot .hearts .heart")).length === 5 && /Mỗi trái tim là 20 điểm/.test(await txt(d, "#sheetRoot")));
    if (PIC) { const g = await picGeom(d, "#sheetRoot .sc-cat svg.cat-idle"); check("Hình dán (bảng điểm, giơ tay quyết tâm): ảnh hiện trọn trong khung, đúng tỉ lệ ảnh gốc, không kèm bong bóng hay chữ z vẽ thêm", shown(g, "suit") && g.bub === 0 && g.zz === 0, JSON.stringify(g)); }
    else {
      const cg = await catGeom(d, "#sheetRoot .sc-cat svg.cat-idle");
      check("Mèo (dáng ngồi chờ): hình vẽ trọn trong khung, không có nét hỏng", drawn(cg), JSON.stringify(cg));
      check("Mèo: dáng tự nhiên như mèo trong tranh mẫu, đầu chỉ cao khoảng một phần ba cả hình (không còn kiểu đầu to)", !!cg && cg.head > .26 && cg.head < .4, JSON.stringify(cg));
      check("Mèo: mặt nhỏ gọn, 2 mắt tí xíu (mỗi mắt chưa tới 1/10 bề ngang đầu), mỗi bên 3 sợi ria", !!cg && cg.eyes === 2 && cg.eyeW > .04 && cg.eyeW < .1 && cg.whisk === 6, JSON.stringify(cg));
      check("Mèo: nét viền nâu mảnh (dày khoảng 2% bề ngang đầu, màu nâu chứ không đen)", !!cg && cg.line > .016 && cg.line < .03 && cg.col === "rgb(125, 81, 57)", JSON.stringify(cg));
    }
    await look(d, "bảng điểm hôm nay");
    await d.keyboard.press("Escape"); await d.waitForTimeout(250);
    await d.click(".home .gear"); await d.waitForTimeout(250);
    await look(d, "bảng cài đặt");
    await d.keyboard.press("Escape"); await d.waitForTimeout(250);
    await setStore(d, { "data/users/u1/stats": { days: { "2026-12-10": { f: 12, x: 1 } } } }); await reopen(d);
    const h19 = await d.$$eval("#hCat .heart-on", (h) => h.map((x) => x.style.width).join());
    check("Mèo: 19 điểm thì tim đầu tô 95%, mèo nhắc thêm chút nữa", h19 === "95%" && (await d.getAttribute("#hCat", "data-mood")) === "idle" && /19 điểm rồi, thêm chút nữa nha/.test(await txt(d, "#hCat .cat-say")), h19 + " | " + (await txt(d, "#hCat .cat-say")));
    if (PIC) { const h = await heroPic(d); check("Hình dán trong tranh (19 điểm, 'tớ về rồi đây'): nằm trọn trong tranh, phía trên dải ruy băng", above(h, "back"), JSON.stringify(h)); }
    await setStore(d, { "data/users/u1/stats": { days: { "2026-12-10": { f: 25 } } } }); await reopen(d);
    const h60 = await d.$$eval("#hCat .heart-on", (h) => h.map((x) => x.style.width).join());
    check(PIC ? "Nhân vật: 60 điểm thì hình dán bắn tim, 3 tim đầy" : "Mèo: 60 điểm thì mèo vui (thả tim), 3 tim đầy", (await vis(d, "#hCat svg.cat-happy")) && h60 === "100%,100%,100%" && /60 điểm rồi, giỏi ghê/.test(await txt(d, "#hCat .cat-say")), h60 + " | " + (await txt(d, "#hCat .cat-say")));
    if (PIC) { const h = await heroPic(d); check("Hình dán trong tranh (bắn tim): nằm trọn trong tranh, phía trên dải ruy băng, hai chùm tim hai bên không tràn khỏi tranh", above(h, "heart") && h.hearts === 2, JSON.stringify(h)); }
    await setStore(d, { "data/users/u1/stats": { days: { "2026-12-10": { f: 25, r: 10, p: 1 } } } }); await reopen(d);
    const h100 = await d.$$eval("#hCat .heart-on", (h) => h.map((x) => x.style.width).join());
    check("Nhân vật: đủ 100 điểm thì 5 tim đầy, lời khen trọn điểm", h100 === "100%,100%,100%,100%,100%" && /Trọn 100 điểm! Đỉnh quá!/.test(await txt(d, "#hCat .cat-say")), h100 + " | " + (await txt(d, "#hCat .cat-say")));
    if (PIC) { const h = await heroPic(d); check("Hình dán trong tranh (100 điểm, cười ha ha, ảnh gốc chỉ có nửa người): dán sát đáy tranh, mép cắt khuất sau viền sóng trắng và dải ruy băng", tucked(h, "haha") && h.hearts === 2, JSON.stringify(h)); }
    await d.click("#hStart"); await d.waitForTimeout(300); await d.click('#v-focus [data-go="home"]'); await d.waitForTimeout(1200);
    check(PIC ? "Nhân vật: đang tập trung thì hình dán chạy bộ, nền tranh đổi sang xanh bạc hà" : "Mèo: đang tập trung thì mèo đeo kính nằm đọc vở, nền tranh đổi sang xanh bạc hà", (await vis(d, "#hCat svg.cat-study")) && (await vis(d, "#hCat svg.scene-study")) && (await d.$eval("#hCat svg.scene rect", (e) => e.getAttribute("fill"))) === "#bfe8d2" && /Đang tập trung nè/.test(await txt(d, "#hCat .cat-say")), await txt(d, "#hCat .cat-say"));
    if (PIC) { const h = await heroPic(d); check("Hình dán trong tranh (chạy bộ): nằm trọn trong tranh, phía trên dải ruy băng", above(h, "run"), JSON.stringify(h)); }
    await d.close();
    const n = await open({ seed: true, clock: NIGHT });
    check(PIC ? "Nhân vật: khuya thì hình dán ôm nhau ngủ và nhắc đi ngủ" : "Mèo: khuya thì mèo ngủ và nhắc đi ngủ", (await vis(n, "#hCat svg.cat-sleep")) && /Khuya rồi, ngủ thôi/.test(await txt(n, "#hCat .cat-say")) && /Khuya rồi/.test(await txt(n, "#hHello")), (await txt(n, "#hHello")) + " | " + (await txt(n, "#hCat .cat-say")));
    check("Giao diện: khuya thì bức tranh chuyển sang nền tím có trăng sao (không còn nền ngày)", (await vis(n, "#hCat svg.scene-night")) && !(await n.$("#hCat svg.scene-day")) && (await n.$eval("#hCat svg.scene rect", (e) => e.getAttribute("fill"))) === "#6e4b7e");
    if (PIC) { const h = await heroPic(n); check("Hình dán trong tranh đêm (ôm nhau ngủ): nằm trọn trong tranh, phía trên dải ruy băng, không kèm chữ z vẽ thêm", above(h, "hug"), JSON.stringify(h)); }
    await look(n, "Hôm nay lúc khuya");
    await n.close();
    const rm = await open({ seed: true, clock: DAY, reduce: true });
    const still = await rm.evaluate((pic) => (pic ? ["cat-img.sway", "scene-fx"] : ["cat-tail", "cat-eye"]).map((k) => { const e = document.querySelector("#hCat ." + k); return e ? getComputedStyle(e).animationName : "thiếu"; }).join(), PIC);
    check(PIC ? "Giảm chuyển động: hình dán đứng yên (không đung đưa), sao lấp lánh trong tranh không nhấp nháy" : "Giảm chuyển động: mèo đứng yên (đuôi và mắt không chạy hoạt hình)", still === "none,none", still);
    await rm.close();
  }

  await sec18();
  await sec19();
  await sec21();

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
  await secNarrow();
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

  await finish();
})().catch(async (e) => { console.error("CRASH", e); console.log("ERRORS", errors); console.log(`\n=== ${results.filter((r) => r.ok).length}/${results.length} PASS before crash ===`); await browser?.close(); process.exit(1); });
