
// ================= tài liệu: PDF → chữ, ảnh scan → Claude đọc =================
function loadScript(src) { return new Promise((res, rej) => { const s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = () => rej(new Error("load " + src)); document.head.appendChild(s); }); }
let pdfReady = null;
function getPdf() {
  return (pdfReady ||= (async () => {
    await loadScript("https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js");
    await loadScript("https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js"); // chạy trên luồng chính
    return window.pdfjsLib;
  })());
}
const MAX_OCR_PAGES = 40;
async function ocrImages(blobs, onProg) {
  const sample = await getSample();
  const max = Math.min((await getLimits())?.images?.maxCount || 0, 5);
  if (!sample || !max) throw new Error("no-images");
  const out = [];
  for (let i = 0; i < blobs.length; i += max) {
    const batch = blobs.slice(i, i + max);
    const r = await sample.json(`Ces ${batch.length} images sont des pages de cours (slides ou polycopié de L1 EEA). Transcris fidèlement le contenu de chaque page en Markdown, formules en LaTeX ($...$), et décris brièvement les schémas entre [Schéma : ...]. Réponds UNIQUEMENT avec un tableau JSON de ${batch.length} chaînes, une par image, dans l'ordre.`, { images: batch, modelTier: "default" });
    batch.forEach((_, j) => out.push(String(Array.isArray(r) ? r[j] ?? "" : "")));
    onProg?.(Math.min(i + max, blobs.length), blobs.length, "Claude đọc trang ảnh");
  }
  return out;
}
async function pdfToPages(file, onProg) {
  const pdfjs = await getPdf();
  const doc = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
  const pages = [], scanned = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const tc = await page.getTextContent();
    let s = "", lastY = null;
    for (const it of tc.items) { const y = it.transform?.[5]; if (lastY !== null && Math.abs(y - lastY) > 4) s += "\n"; else if (s && !s.endsWith(" ")) s += " "; s += it.str; lastY = y; }
    s = s.replace(/[ \t]+/g, " ").trim();
    pages.push(s);
    if (s.length < 40) scanned.push(p);
    onProg?.(p, doc.numPages, "Đọc PDF");
  }
  let skipped = 0;
  if (scanned.length) {
    const todo = scanned.slice(0, MAX_OCR_PAGES);
    skipped = scanned.length - todo.length;
    const blobs = [];
    for (const p of todo) {
      const page = await doc.getPage(p);
      const vp = page.getViewport({ scale: 1.6 });
      const cv = document.createElement("canvas"); cv.width = vp.width; cv.height = vp.height;
      await page.render({ canvasContext: cv.getContext("2d"), viewport: vp }).promise;
      blobs.push(await new Promise((r) => cv.toBlob(r, "image/jpeg", 0.82)));
    }
    try { const texts = await ocrImages(blobs, onProg); todo.forEach((p, i) => (pages[p - 1] = texts[i] || pages[p - 1])); }
    catch { skipped = scanned.length; }
  }
  return { pages, skipped };
}
// văn bản dài (file .txt) được chia thành các "trang" khoảng 6000 ký tự, cắt ở chỗ xuống dòng
function splitText(text, max = 6000) {
  const out = [];
  let rest = String(text || "").replace(/\r\n?/g, "\n");
  while (rest.length > max) {
    let cut = rest.lastIndexOf("\n", max);
    if (cut < max * 0.5) cut = max;
    out.push(rest.slice(0, cut)); rest = rest.slice(cut).replace(/^\n+/, "");
  }
  if (rest.trim()) out.push(rest);
  return out;
}
async function createCourse({ files, title, exam }, onProg) {
  const pages = [], notes = [], images = [];
  for (const f of files) {
    if (f.type === "application/pdf") { const r = await pdfToPages(f, onProg); pages.push(...r.pages); if (r.skipped) notes.push(`${r.skipped} trang ảnh chưa đọc được`); }
    else if (f.type.startsWith("image/")) images.push(f);
    else pages.push(...splitText(await f.text()));
  }
  if (images.length) { try { pages.push(...(await ocrImages(images, onProg))); } catch { notes.push("không đọc được ảnh trên thiết bị này"); } }
  if (!pages.some((p) => p.trim())) throw new Error("Không lấy được chữ nào từ tài liệu này.");
  const c = { id: uid8(), title, examContent: exam, pageCount: pages.length, chunks: 0, createdAt: new Date().toISOString() };
  let chunk = [], size = 0;
  const flush = async () => { if (!chunk.length) return; await save(`text-${c.id}-${c.chunks}`, { pages: chunk }); c.chunks++; chunk = []; size = 0; };
  for (let p of pages) {
    if (p.length > 60000) p = p.slice(0, 60000) + "\n[… trang quá dài, đã cắt bớt …]";
    const b = new Blob([p]).size + 8; if (size + b > 200000) await flush(); chunk.push(p); size += b;
  }
  await flush();
  c._pages = pages;
  state.courses.push(c);
  await saveCourses();
  return { c, notes };
}
function openAddCourse() {
  openSheet({ title: "Thêm tài liệu", html: `
    <label class="field"><span>Tên môn / chương</span><input type="text" id="acTitle" placeholder="vd: Électrocinétique – ch.2"></label>
    <label class="field"><span>Nội dung thi (nếu biết)</span><textarea id="acExam" rows="2" placeholder="vd: Lois de Kirchhoff, diviseur de tension"></textarea></label>
    <label class="drop">${icon("upload")}<span id="acDropText">Chọn PDF, ảnh chụp slide hoặc file .txt</span><input type="file" id="acFiles" class="vh" multiple accept="application/pdf,image/*,.txt,.md"></label>
    <div class="progress" id="acProg" hidden><i></i></div>
    <p class="small muted" id="acStatus">PowerPoint hay Word thì “Xuất ra PDF” trước. Slide dạng ảnh scan sẽ được Claude đọc giúp.</p>
    <button class="btn primary block" id="acGo">Tải lên</button>`,
    onMount: (el) => {
      const files = $("#acFiles", el);
      files.addEventListener("change", () => {
        const list = [...files.files];
        $("#acDropText", el).textContent = list.length ? list.map((f) => f.name).join(", ") : "Chọn PDF, ảnh chụp slide hoặc file .txt";
        if (!$("#acTitle", el).value && list[0]) $("#acTitle", el).value = list[0].name.replace(/\.[^.]+$/, "");
      });
      $("#acGo", el).addEventListener("click", async (ev) => {
        const list = [...files.files];
        if (!list.length) return toast("Chọn ít nhất một file nhé");
        const btn = ev.currentTarget, prog = $("#acProg", el), bar = prog.querySelector("i"), status = $("#acStatus", el);
        btn.disabled = true; prog.hidden = false;
        const onProg = (d, t, label) => { if (!el.isConnected) return; bar.style.width = Math.round((d / t) * 100) + "%"; status.textContent = `${label}: ${d}/${t}`; };
        try {
          const title = $("#acTitle", el).value.trim() || list[0].name.replace(/\.[^.]+$/, "");
          const { c, notes } = await createCourse({ files: list, title, exam: $("#acExam", el).value.trim() }, onProg);
          closeSheet();
          state.cur = c.id; lsSet("cur", c.id);
          show("course");
          toast(`Đã thêm “${title}” (${c.pageCount} trang)` + (notes.length ? " · " + notes.join(", ") : ""), 5000);
        } catch (err) {
          if (el.isConnected) { status.innerHTML = `<span class="err">${esc(err?.code ? sampleErr(err) : err.message || "Lỗi khi đọc tài liệu.")}</span>`; btn.disabled = false; prog.hidden = true; }
        }
      });
    } });
}
async function deleteCourse(c) {
  for (let i = 0; i < (c.chunks || 0); i++) removeDoc(`text-${c.id}-${i}`);
  removeDoc("chat-" + c.id); removeDoc("deck-" + c.id);
  delete state.chats[c.id]; delete state.decks[c.id];
  state.courses = state.courses.filter((x) => x.id !== c.id);
  saveCourses();
  if (state.cur === c.id) { state.cur = null; lsSet("cur", ""); }
}

// ================= Mèo Tám kể drama (trước đây là gia sư Feynman) =================
const curCourse = () => state.courses.find((c) => c.id === state.cur);
const chatOf = (id) => (state.chats[id] ||= { turns: [] });
const langOf = (c) => lsGet("lang:" + c.id, lsGet("lang", "fr"));
function rangeOf(c, n = c.pageCount) {
  const r = c.range || [1, Math.min(n, 30)];
  const from = clamp(+r[0] || 1, 1, Math.max(1, n));
  return [from, clamp(+r[1] || n, from, Math.max(1, n))];
}
// Mèo Tám kể nội dung bài học như drama hóng hớt. Chuyện kể chỉ là lớp vỏ cho dễ nhớ: kiến thức phải đúng theo tài liệu,
// nhân vật là các khái niệm (không bịa chuyện về người thật), và mỗi tập luôn có phần "bằng chứng" là công thức, số liệu, số trang.
const GOSSIP = (c, pagesText, range, vi) => {
  const L = vi ? ["Hóng nè", "Bằng chứng", "Chốt hạ"] : ["Le thé", "Les preuves", "À retenir"];
  return `Tu es « Mèo Tám », ma meilleure amie commère (un chat qui sirote son thé). Tu transformes mes cours de L1 EEA (Sorbonne Université) en potins ultra croustillants, pour que je les retienne sans effort. J'étudie à distance avec des slides et polycopiés très denses. Je suis vietnamien·ne.
Cours : « ${c.title} » (pages ${range}).${c.examContent ? `\nProgramme de l'examen : ${c.examContent}` : ""}
Ta méthode (le potin sert la mémoire, jamais l'inverse) :
- Les personnages du drama sont les NOTIONS du cours (grandeurs, composants, lois, théorèmes). Donne-leur un caractère, des alliances, des rivalités, des secrets qui traduisent exactement leur comportement réel, et garde le même caractère d'un épisode à l'autre.
- Un épisode = une seule notion, dans cet ordre : 1) un titre choc façon gros titre people ; 2) « ${L[0]} » : le potin en 4 à 7 phrases, avec suspense et rebondissement ; 3) « ${L[1]} » : la version rigoureuse — définition, formules en LaTeX entre $...$ ou $$...$$, un mini-exemple chiffré et la page du document ([p. N]) ; 4) « ${L[2]} » : la phrase à retenir pour l'examen. Termine par un cliffhanger vers l'épisode suivant, ou demande-moi de te re-raconter le potin avec MES mots.
- Exactitude absolue : chaque fait scientifique vient du document ou de connaissances académiques solides. N'invente ni chiffres, ni formules, ni anecdotes historiques ; si tu n'es pas sûre, dis-le. Aucun ragot sur des personnes réelles (profs, étudiants, scientifiques) : seuls les concepts ont une vie privée.
- Si mon message commence par "[EXPLICATION FEYNMAN]", c'est MA version du potin (je te le re-raconte) : note sa fidélité /10, dis ce qui est juste, ce que j'ai déformé et ce qui manque, redonne la bonne version en deux phrases, puis pose une question de suivi. Sinon, ne parle jamais de cette balise.
- Questions de fond (pourquoi, sens physique), quiz et exercices : garde le ton commère, mais la rigueur passe avant la blague ; un exercice type examen s'écrit comme à l'examen.
- De temps en temps, fais revenir un personnage d'un épisode précédent pour consolider.
- Réponses courtes et vivantes, pas de murs de texte, deux émojis au maximum. Ne corrige pas mon français (un autre module s'en charge).
- Langue : ${vi ? "réponds en VIETNAMIEN, ton « bà tám » Gen Z (hóng drama, có biến, căng đét, bóc phốt…), dis « tớ » et appelle-moi « cậu », garde les termes techniques français entre parenthèses" : "français simple et familier, ton potins entre amies"}.

=== DOCUMENT DE COURS ===
${pagesText}
=== FIN DU DOCUMENT ===`;
};
const tint = (n) => `--tint: var(--t-${n}); --tk: var(--k-${n})`;
const STARTERS = [
  { t: "Có biến gì?", d: "Trailer: các biến chính", ic: "map", tn: "sky", q: "Fais-moi la bande-annonce du drama de ces pages : les grands rebondissements dans l'ordre, une phrase croustillante chacun, avec la vraie notion entre parenthèses et sa page. Puis demande-moi par quel épisode commencer." },
  { t: "Kể tập 1", d: "Drama đầu tiên, kèm bằng chứng", ic: "cup", tn: "butter", q: "Épisode 1 : raconte-moi la première notion importante de ces pages comme le potin le plus croustillant, puis donne les preuves (définition, formule, mini-exemple chiffré, page)." },
  { t: "Dàn nhân vật", d: "Ai là ai, tính nết ra sao", ic: "users", tn: "rose", q: "Présente-moi le casting du drama : chaque notion ou grandeur importante de ces pages comme un personnage (son caractère en une phrase, avec qui il s'entend, qui il ne supporte pas), avec sa définition exacte, son symbole, son unité et la page." },
  { t: "Quiz hóng hớt", d: "5 câu, hỏi từng câu một", ic: "question", tn: "mint", q: "Fais-moi un quiz « qui a fait quoi ? » de 5 questions sur ces pages, une question à la fois, dans le ton du potin : attends ma réponse avant la suivante, puis dis si j'ai bon, preuve à l'appui (formule ou page)." },
];
const SUGGEST = [
  ["Tập tiếp", "Épisode suivant : raconte-moi la notion suivante."],
  ["Chưa hiểu", "Je n'ai pas compris. Re-raconte ce potin plus simplement, avec une autre histoire de la vie quotidienne."],
  ["Bằng chứng?", "Les preuves ! Pourquoi c'est comme ça, physiquement ? Montre le raisonnement ou la démonstration, étape par étape."],
  ["Bẫy đề thi", "Balance les dossiers : quels sont les pièges classiques à l'examen sur cette notion (signe, unité, formule mal appliquée), et comment les éviter ?"],
  ["Bài tập", "Donne-moi un exercice type examen sur ce qu'on vient de voir, sans la correction."],
  ["Chốt drama", "Récap du drama en 5 points à retenir pour l'examen, avec les formules."],
];
function fixHtml(fix, open = false) {
  const n = fix?.errors?.length || 0;
  if (!n) return "";
  return `<details class="fix"${open ? " open" : ""}><summary>${icon("pencil")} Petit point français · ${n} lỗi</summary><ul>${fix.errors.map((x) => `<li><span><s>${esc(x.original)}</s> → <b>${esc(x.correction)}</b></span><span>${esc(x.rule)}</span><span class="vi">${esc(x.vi)}</span>${x.astuce ? `<span class="tip">${esc(x.astuce)}</span>` : ""}</li>`).join("")}</ul><p class="faint small">Đã lưu vào bộ thẻ Ngữ pháp để ôn lại.</p></details>`;
}
function userHtml(content, fix) {
  const feyn = content.startsWith(FEYN);
  return `<div class="msg u">${feyn ? `<span class="mode">${icon("speak")} Kể lại drama</span>` : ""}<div class="bubble">${esc(feyn ? content.slice(FEYN.length) : content)}</div>${fix ? fixHtml(fix) : ""}</div>`;
}
const TUTOR_NAME = "Mèo Tám";
const tutorHtml = (inner) => `<div class="msg a"><div class="who">${catFace("gossip")} ${TUTOR_NAME}</div><div class="md">${inner}</div></div>`;
function renderThread() {
  const c = curCourse(), box = $("#thread");
  const turns = chatOf(c.id).turns;
  if (!turns.length) {
    const [f, t] = rangeOf(c);
    box.innerHTML = `<div class="starter">${catSvg("gossip")}<h2>Hóng drama “${esc(c.title)}”</h2><p class="muted small">Đang chọn trang ${f}–${t}. ${TUTOR_NAME} kể bài học như chuyện hóng hớt cho dễ nhớ, luôn kèm bằng chứng (công thức, số trang). Viết bằng tiếng Pháp thì được sửa ngữ pháp luôn.</p>
      <div class="starter-grid">${STARTERS.map((s, i) => `<button data-act="starter" data-i="${i}"><span class="badge-ic" style="${tint(s.tn)}">${icon(s.ic)}</span><strong>${s.t}</strong><span>${s.d}</span></button>`).join("")}</div></div>`;
  } else {
    // bản cũ lưu phần sửa ngữ pháp ở lượt trả lời: vẫn hiện dưới tin nhắn của bạn
    box.innerHTML = turns.map((t, i) => t.role === "user" ? userHtml(t.content, t.fix || turns[i + 1]?.fix) : tutorHtml(md(t.content))).join("");
    typeset(box);
  }
}
function renderCourse() {
  const c = curCourse(); if (!c) return;
  $("#cTitle").textContent = c.title;
  const [f, t] = rangeOf(c);
  $("#cRange").innerHTML = `Trang ${f}–${t} / ${c.pageCount} ${icon("down")}`;
  const lang = langOf(c);
  $$("#cLang button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.lang === lang)));
  if (!chatAbort) renderThread();
  updateComposer();
}
let chatAbort = null, feynOn = false;
const nearBottom = () => window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 160;
// cuộn xuống cuối cuộc trò chuyện (và luôn về sát mép trái). Chỉ cuộn mượt khi quãng đường ngắn: lướt mượt qua nhiều màn nội dung trên điện thoại
// làm trình duyệt vẽ không kịp, để lộ các mảng trắng chưa vẽ trước khi nội dung hiện ra.
const scrollToEnd = (smooth) => {
  const top = document.documentElement.scrollHeight, far = top - window.innerHeight - window.scrollY > window.innerHeight * 1.5;
  window.scrollTo({ top, left: 0, behavior: smooth && !far && !reduceMotion ? "smooth" : "auto" });
};
function autoGrow() { const ta = $("#chatIn"); ta.style.height = "auto"; ta.style.height = Math.min(ta.scrollHeight, 160) + "px"; }
function updateComposer() {
  const busy = !!chatAbort, c = curCourse();
  $("#sendBtn").hidden = busy; $("#stopBtn").hidden = !busy;
  $("#sendBtn").disabled = !$("#chatIn").value.trim();
  $("#suggest").hidden = busy || !(c && chatOf(c.id).turns.length);
}
function setFeyn(on) {
  feynOn = on;
  $("#feynBanner").hidden = !on;
  $("#inputRow").classList.toggle("feyn-on", on);
  $("#feynBtn").setAttribute("aria-pressed", String(on));
  $("#chatIn").placeholder = on ? "Kể lại drama theo cách bạn hiểu…" : `Hỏi ${TUTOR_NAME}…`;
}
async function grammarCheck(sample, message) {
  if (message.length < 12 || !/[a-zàâçéèêëîïôûùüÿœ]{3,}/i.test(message)) return null;
  try {
    const g = await sample.json(`Tu es un correcteur de français bienveillant et drôle pour un·e étudiant·e vietnamien·ne (niveau B1-B2). Analyse UNIQUEMENT ce message. Relève les vraies fautes (grammaire, accords, conjugaison, prépositions, genre, tournures non idiomatiques). Ignore les fautes de frappe évidentes, les accents manquants isolés et le style oral acceptable.
Réponds UNIQUEMENT avec un JSON : {"is_french": true|false, "errors": [{"original": "...", "correction": "...", "rule": "règle en français simple", "vi": "giải thích ngắn bằng tiếng Việt", "astuce": "moyen mnémotechnique drôle"}], "encouragement": "une phrase courte"}
Si le message n'est pas en français : {"is_french": false, "errors": [], "encouragement": ""}.

Message : """${message}"""`, { modelTier: "quick" });
    if (!g?.is_french || !Array.isArray(g.errors) || !g.errors.length) return null;
    const errors = g.errors.filter((x) => x?.original && x?.correction).map((x) => ({ original: String(x.original), correction: String(x.correction), rule: String(x.rule || ""), vi: String(x.vi || ""), astuce: String(x.astuce || "") }));
    if (!errors.length) return null;
    addCards(FR, errors.map((x) => ({ front: `Sửa câu này: « ${x.original} »`, back: `**${x.correction}**\n\n${x.rule}\n\n${x.vi}`, mnemonic: x.astuce })));
    return { errors, encouragement: String(g.encouragement || "") };
  } catch { return null; }
}
async function send(text, { canned = false } = {}) {
  text = String(text || "").trim();
  const c = curCourse();
  if (!text || !c || chatAbort) return;
  const sample = await getSample(); if (!sample) return toast(NEED_CLAUDE);
  const feyn = !canned && feynOn, vi = langOf(c) === "vi";
  const content = (feyn ? FEYN : "") + text;
  const chat = chatOf(c.id), box = $("#thread");
  if (!chat.turns.length) box.innerHTML = "";
  box.insertAdjacentHTML("beforeend", userHtml(content));
  const uEl = box.lastElementChild;
  const deep = deepMode();
  box.insertAdjacentHTML("beforeend", tutorHtml(waitHtml(deep ? "đang nghĩ cho kỹ…" : "đang pha trà…")));
  const aMsg = box.lastElementChild, aMd = aMsg.querySelector(".md");
  // giữ câu trả lời trong tầm mắt mà không làm mất chỗ đang đọc. Còn vừa một màn: bám theo dòng cuối. Dài hơn một màn: dừng ở chỗ đầu thẻ nằm ngay dưới thanh trên
  // (đọc từ đầu rồi tự kéo xuống), kể cả khi cả câu trả lời hiện ra một lượt: không nhảy xuống cuối một bài chưa đọc chữ nào.
  const anchorY = () => window.scrollY + aMsg.getBoundingClientRect().top - $("#v-course .topbar").getBoundingClientRect().bottom - 10;
  const follow = () => window.scrollTo({ top: Math.max(0, Math.min(document.documentElement.scrollHeight - window.innerHeight, anchorY())), left: 0, behavior: "auto" });
  // đang "bám theo" khi trang ở cuối, hoặc đứng đúng chỗ đầu thẻ mà follow() vừa đặt. Người dùng tự kéo đi chỗ khác thì thôi, không kéo họ về.
  const sticking = () => nearBottom() || Math.abs(window.scrollY - anchorY()) <= 2;
  const [wf, wt] = rangeOf(c);
  const stopWait = runWait(aMd, [[4, `đang lật ${wf === wt ? `trang ${wf}` : `trang ${wf}–${wt}`}…`], [10, deep ? "đang nghĩ kỹ từng bước…" : "đang gom chuyện cho thật juicy…"], [20, deep ? "nghĩ kỹ nên hơi lâu, sắp kể rồi…" : "chuyện hơi dài, sắp kể rồi…"]]);
  // trên điện thoại: cất bàn phím ngay khi gửi, để câu hỏi và khối chờ không bị bàn phím che mất (lúc đang trả lời cũng chưa gửi tiếp được)
  if (!finePointer) $("#chatIn").blur();
  scrollToEnd(true);
  $("#chatIn").value = ""; autoGrow(); setFeyn(false);
  chatAbort = new AbortController(); updateComposer();

  const fixP = canned ? Promise.resolve(null) : grammarCheck(sample, text);
  let answer = "", stick = false, done = null, tInk = 0, beats = 0;
  const t0 = performance.now();
  // giữ khối chờ cho tới khi câu trả lời có chữ thật để đọc: không thay nó bằng một thẻ rỗng
  const painter = streamPainter(() => { const html = md(answer); if (!hasInk(html)) return; tInk ||= performance.now(); const stick = sticking(); aMd.innerHTML = html; if (stick) follow(); });
  try {
  // đầu vào: chỉ dẫn + tài liệu nằm trong lượt đầu tiên còn giữ, rồi lịch sử gần nhất
  const pages = await loadCourseText(c);
  const [from, to] = rangeOf(c, pages.length || c.pageCount);
  c.maxPage = Math.max(c.maxPage || 0, to);
  const lim = ((await getLimits())?.maxPromptBytes || 262144) - 40000;
  const history = [...chat.turns.map((t) => ({ role: t.role, content: t.content })), { role: "user", content }].slice(-16);
  while (history.length && history[0].role !== "user") history.shift();
  const histBytes = new Blob([history.map((t) => t.content).join("")]).size;
  let docText = "", used = 0;
  for (let p = from; p <= to; p++) {
    const s = `\n[p. ${p}]\n${pages[p - 1] || ""}`, b = new Blob([s]).size;
    if (used + b > lim - histBytes) { docText += `\n[… pages ${p}-${to} non incluses : trop long, choisis une plage plus petite]`; break; }
    docText += s; used += b;
  }
  const input = history.map((t, i) => (i === 0 ? { role: "user", content: GOSSIP(c, docText, `${from}-${to}`, vi) + "\n\nMon message : " + t.content } : t));
  if (vi) input[input.length - 1] = { role: "user", content: input[input.length - 1].content + "\n\n(Réponds en vietnamien, termes techniques en français entre parenthèses.)" };

    const r = await sample(input, { ...(await answerOpts()), onText: ({ text: t }) => { answer = t; beats++; painter.poke(); }, signal: chatAbort.signal, cache: false });
    painter.stop();
    answer = r.text;
    noteAnswer(t0, tInk, beats, r.modelTierApplied || (deep ? "default" : "quick"));
    stick = sticking();
    done = setMd(aMd, answer + (r.truncated ? "\n\n_(Câu trả lời bị cắt ngắn. Thử chọn ít trang hơn.)_" : ""));
  } catch (err) {
    painter.stop();
    if (err?.text) answer = err.text;
    stick = sticking();
    aMd.innerHTML = (answer ? md(answer) : "") + (err?.code === "cancelled" ? `<p class="faint small">Đã dừng.</p>` : `<p class="err">${esc(sampleErr(err))}</p>`);
    done = typeset(aMd);
  } finally { stopWait(); chatAbort = null; updateComposer(); }
  // đang bám theo thì chỉnh lại lần chót: dựng công thức xong thẻ đổi chiều cao, hàng gợi ý hiện lại làm ô nhập cao thêm, mấy dòng chót dễ bị che mất
  const settle = () => { if (stick && aMd.isConnected && state.view === "course") follow(); };
  settle(); done?.then(() => { stick = stick && sticking(); settle(); });
  const fix = await fixP;
  if (answer && state.courses.includes(c) && state.chats[c.id] === chat) {
    chat.turns.push({ role: "user", content, ...(fix ? { fix } : {}) }, { role: "assistant", content: answer });
    saveChat(c.id);
    c.lastStudied = new Date().toISOString(); saveCourses();
    bump("m");
    if (feyn) { bump("fe"); checkGold(); }
  }
  if (fix && uEl.isConnected) uEl.insertAdjacentHTML("beforeend", fixHtml(fix, true));
  updateComposer();
  renderBadges();
}
function openCourseMenu() {
  const c = curCourse(); if (!c) return;
  const [f, t] = rangeOf(c);
  openSheet({ title: c.title, html: `<div class="menu">
    <button class="menu-i" data-act="c-cards"><span class="badge-ic" style="${tint("lav")}">${icon("cards")}</span><span><strong>Tạo flashcards</strong><span class="faint small">Từ trang ${f}–${t} đang học</span></span></button>
    <button class="menu-i" data-act="c-range"><span class="badge-ic" style="${tint("sky")}">${icon("pages")}</span><span><strong>Chọn trang học</strong><span class="faint small">Đang chọn trang ${f}–${t} / ${c.pageCount}</span></span></button>
    <button class="menu-i" data-act="c-exam"><span class="badge-ic" style="${tint("rose")}">${icon("target")}</span><span><strong>Nội dung thi</strong><span class="faint small">${esc(c.examContent || "Chưa nhập")}</span></span></button>
    <button class="menu-i" data-act="c-speed"><span class="badge-ic" style="${tint("butter")}">${icon("bulb")}</span><span><strong>Kiểu trả lời: ${deepMode() ? "Kỹ" : "Nhanh"}</strong><span class="faint small">${deepMode() ? "Nghĩ kỹ rồi mới kể, chờ lâu hơn. Chạm để đổi sang Nhanh" : "Chữ ra gần như ngay. Chạm để đổi sang Kỹ (nghĩ lâu hơn)"}</span></span></button>
    <button class="menu-i" data-act="c-reset"><span class="badge-ic" style="${tint("mint")}">${icon("refresh")}</span><span><strong>Buổi học mới</strong><span class="faint small">Xoá cuộc trò chuyện, giữ flashcards</span></span></button>
    <button class="menu-i danger" data-act="c-delete"><span class="badge-ic">${icon("trash")}</span><span><strong>Xoá tài liệu</strong><span class="faint small">Xoá tài liệu, trò chuyện và thẻ của nó</span></span></button>
  </div>` });
}
function openRangeSheet() {
  const c = curCourse(); if (!c) return;
  const [f, t] = rangeOf(c), n = c.pageCount, span = Math.max(10, t - f + 1);
  const presets = [];
  if (t < n) presets.push([t + 1, Math.min(n, t + span), `Phần tiếp: ${t + 1}–${Math.min(n, t + span)}`]);
  presets.push([1, Math.min(n, 10), `1–${Math.min(n, 10)}`]);
  if (n <= 60) presets.push([1, n, `Toàn bộ (${n} trang)`]);
  openSheet({ title: "Chọn trang học", html: `
    <p class="muted small">Tài liệu có ${n} trang. Mỗi lần khoảng 10–30 trang là vừa: Mèo Tám kể kỹ hơn và tốn ít lượt hơn.</p>
    <div class="two"><label class="field"><span>Từ trang</span><input type="number" id="rgFrom" min="1" max="${n}" value="${f}" inputmode="numeric"></label><label class="field"><span>Đến trang</span><input type="number" id="rgTo" min="1" max="${n}" value="${t}" inputmode="numeric"></label></div>
    <div class="pills">${presets.map(([a, b, l]) => `<button type="button" data-a="${a}" data-b="${b}" aria-pressed="false">${esc(l)}</button>`).join("")}</div>
    <button class="btn primary block" id="rgGo">Lưu</button>`,
    onMount: (el) => {
      $$(".pills button", el).forEach((b) => b.addEventListener("click", () => { $("#rgFrom", el).value = b.dataset.a; $("#rgTo", el).value = b.dataset.b; }));
      $("#rgGo", el).addEventListener("click", () => {
        const a = clamp(+$("#rgFrom", el).value || 1, 1, n), b = clamp(+$("#rgTo", el).value || n, a, n);
        c.range = [a, b]; saveCourses(); closeSheet(); renderCourse(); toast(`${TUTOR_NAME} sẽ kể trang ${a}–${b}`);
      });
    } });
}
function openExamSheet() {
  const c = curCourse(); if (!c) return;
  openSheet({ title: "Nội dung thi", html: `
    <p class="muted small">Mèo Tám sẽ ưu tiên các phần này khi kể và khi tạo flashcards.</p>
    <textarea id="exText" rows="4" placeholder="vd: Chapitres 1 à 3, lois de Kirchhoff, exercices type TD 2"></textarea>
    <button class="btn primary block" id="exGo">Lưu</button>`,
    onMount: (el) => {
      $("#exText", el).value = c.examContent || "";
      $("#exGo", el).addEventListener("click", () => { c.examContent = $("#exText", el).value.trim(); saveCourses(); closeSheet(); toast("Đã lưu nội dung thi"); });
    } });
}
function openCardsSheet() {
  const c = curCourse(); if (!c) return;
  const [f, t] = rangeOf(c);
  openSheet({ title: "Tạo flashcards", html: `
    <p class="muted small">Từ trang ${f}–${t} của “${esc(c.title)}”.</p>
    <label class="field"><span>Tập trung vào (không bắt buộc)</span><input type="text" id="fcFocus" placeholder="vd: loi d'Ohm, condensateur"></label>
    <div class="pills" id="fcCount">${[8, 12, 20].map((n) => `<button type="button" data-n="${n}" aria-pressed="${n === 12}">${n} thẻ</button>`).join("")}</div>
    <div class="small" id="fcStatus"></div>
    <button class="btn primary block" id="fcGo">${icon("sparkle")} Tạo thẻ</button>`,
    onMount: (el) => {
      let count = 12;
      $$("#fcCount button", el).forEach((b) => b.addEventListener("click", () => { count = +b.dataset.n; $$("#fcCount button", el).forEach((x) => x.setAttribute("aria-pressed", String(x === b))); }));
      $("#fcGo", el).addEventListener("click", async (ev) => {
        const btn = ev.currentTarget;
        if (btn.dataset.done) { closeSheet(); startSession([c.id]); return; }
        const sample = await getSample(); if (!sample) return toast(NEED_CLAUDE);
        btn.disabled = true; $("#fcStatus", el).innerHTML = thinking("Claude đang soạn thẻ…");
        try {
          const pages = await loadCourseText(c);
          let text = ""; for (let p = f; p <= t && text.length < 150000; p++) text += `\n[p. ${p}]\n${pages[p - 1] || ""}`;
          const existing = (state.decks[c.id] || []).map((k) => "- " + k.front).join("\n").slice(0, 20000);
          const focus = $("#fcFocus", el).value.trim();
          const cards = await sample.json(`Crée ${count} flashcards de répétition espacée en français à partir de ce cours de L1 EEA (pages ${f}-${t}). Chaque carte teste UNE idée et oblige à comprendre (pas juste réciter). Verso court et exact (formules en LaTeX $...$). "mnemonic" = un mini-potin drôle pour retenir (une phrase façon ragot où la notion est un personnage, sans rien inventer de faux).${focus ? " Centre-toi sur : " + focus + "." : ""}${c.examContent ? " Priorité au programme d'examen : " + c.examContent : ""}
Évite ces cartes existantes :\n${existing || "(aucune)"}
Réponds UNIQUEMENT avec un tableau JSON : [{"front": "...", "back": "...", "mnemonic": "..."}]

=== COURS ===${text}`, { cache: false });
          const ok = (Array.isArray(cards) ? cards : []).filter((k) => k?.front && k?.back);
          addCards(c.id, ok);
          if (!el.isConnected) return toast(`Đã tạo ${ok.length} thẻ`);
          $("#fcStatus", el).innerHTML = `<span class="faint">Đã tạo ${ok.length} thẻ mới cho bộ “${esc(c.title)}”.</span>`;
          btn.disabled = false; btn.dataset.done = "1"; btn.innerHTML = `${icon("cards")} Ôn ngay`;
        } catch (err) { if (el.isConnected) { $("#fcStatus", el).innerHTML = `<span class="err">${esc(sampleErr(err))}</span>`; btn.disabled = false; } }
      });
    } });
}
