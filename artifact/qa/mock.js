// Giả lập window.claude (db, user, sample, mcp). Cấu hình qua sessionStorage "__cfg"; dữ liệu giữ qua reload trong "__store".
(() => {
  window.__QA = true; // trang đánh dấu đáp án đúng để bài thử chọn được
  const cfg = JSON.parse(sessionStorage.getItem("__cfg") || "{}");
  window.__cfg = cfg; // bài thử đổi cấu hình giữa chừng được (vd hộp thư bắt đầu có mail trường)
  if (cfg.noClaude) return;
  const load = () => new Map(JSON.parse(sessionStorage.getItem("__store") || "[]"));
  const store = load();
  const persist = () => sessionStorage.setItem("__store", JSON.stringify([...store]));
  window.__store = store;
  window.__calls = [];
  const clone = (x) => JSON.parse(JSON.stringify(x));
  // Như kho lưu thật: dữ liệu đọc ra (get, onSnapshot) bị khoá sâu (frozen), trang phải tự chép ra mới sửa được; tài liệu không có thì data() là undefined.
  // cfg.softDb = true: trả bản không khoá như bộ giả lập cũ (chỉ để so sánh).
  const freeze = (o) => { if (o && typeof o === "object" && !Object.isFrozen(o)) { Object.freeze(o); Object.values(o).forEach(freeze); } return o; };
  const out = (x) => (cfg.softDb ? clone(x) : freeze(clone(x)));
  const META = Object.freeze({ fromCache: false, hasPendingWrites: false });
  const snapOf = (path) => ({ id: path.split("/").pop(), exists: store.has(path), data: () => (store.has(path) ? out(store.get(path)) : undefined), metadata: META });
  const subs = new Map(); // path → các hàm đang nghe onSnapshot
  const notify = (path) => { for (const fn of subs.get(path) || []) setTimeout(() => fn(snapOf(path)), 0); };
  window.__subs = () => [...subs].map(([k, v]) => [k, v.size]);
  // một máy khác ghi vào kho: bài thử gọi hàm này để xem trang đang mở có cập nhật theo không
  window.__remote = (path, data) => { if (data === null) store.delete(path); else store.set(path, clone(data)); persist(); notify(path); };
  const docRef = (path) => ({ id: path.split("/").pop(), path,
    get: async () => { if (cfg.readFail && path.endsWith("/" + cfg.readFail)) throw { code: "unavailable" }; return snapOf(path); },
    set: async (d) => { window.__writes = (window.__writes || 0) + 1; if (cfg.setFail && path.endsWith("/" + cfg.setFail)) throw { code: "unavailable" }; const s = JSON.stringify(d); if (s.length > 262144) throw { code: "invalid_argument", message: "too big " + path }; if (cfg.writeDelay) await new Promise((r) => setTimeout(r, cfg.writeDelay)); store.set(path, JSON.parse(s)); persist(); notify(path); },
    delete: async () => { store.delete(path); persist(); notify(path); },
    onSnapshot: (next) => { if (!subs.has(path)) subs.set(path, new Set()); subs.get(path).add(next); setTimeout(() => subs.get(path)?.has(next) && next(snapOf(path)), 0); return () => subs.get(path)?.delete(next); } });
  const db = { collection: (p) => ({ doc: (id) => docRef(p + "/" + id),
    get: async () => { if (cfg.slowDb) await new Promise((r) => setTimeout(r, cfg.slowDb)); if (cfg.dbFail) throw { code: "unavailable" }; return { docs: [...store.keys()].filter((k) => k.startsWith(p + "/") && !k.slice(p.length + 1).includes("/")).map((k) => ({ id: k.slice(p.length + 1), exists: true, data: () => out(store.get(k)), metadata: META })) }; } }) };
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(new Date());
  const plus = (n) => { const d = new Date(today + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const answer = cfg.answer || "## SCANDALE : la diode ne laisse passer que dans UN sens\n**Le thé** : Madame Diode joue la **videuse** du circuit [p. 2]. Le courant n'entre que si $V_D > 0{,}6\\,V$.\n\n**Les preuves** :\n\n$$I = I_s\\left(e^{V/V_T}-1\\right)$$\n\n- Sens passant : ça conduit\n- Sens bloqué : presque rien\n\n> **À retenir** : un seul sens, seuil $0{,}6\\,V$.\n\nÀ toi : re-raconte-moi ce potin ?";
  const WIDE = cfg.wideMd || ""; // bài thử nội dung rộng: gắn thêm vào các chỗ Claude trả về chữ có định dạng (đề luyện, bài mẫu, tóm tắt tin)
  const wait = (ms, signal) => new Promise((res, rej) => { const t = setTimeout(res, ms); signal?.addEventListener("abort", () => { clearTimeout(t); rej({ code: "cancelled" }); }); });
  async function sample(input, opts = {}) {
    window.__calls.push({ kind: "sample", input: clone(input), opts: { cache: opts.cache, modelTier: opts.modelTier } });
    if (cfg.sampleFail) throw { code: cfg.sampleFail, message: "mock" };
    let acc = "";
    try {
      if (cfg.think) await wait(cfg.think, opts.signal); // Claude nghĩ một lúc rồi mới viết: trong lúc đó onText chưa được gọi lần nào
      if (cfg.oneShot) { await wait(12, opts.signal); acc = answer; opts.onText?.({ text: acc, delta: acc }); } // app chưa phát chữ dần được: onText chỉ được gọi một lần, với trọn câu trả lời
      else if (cfg.parts) { for (const part of cfg.parts) { await wait(cfg.gap || 300, opts.signal); acc += part; opts.onText?.({ text: acc, delta: part }); } return { text: acc, truncated: false, modelTierApplied: opts.modelTier || "default" }; } // bài thử tự chia mẩu: mẩu đầu chỉ có ký hiệu định dạng, chưa có chữ
      else for (const part of answer.match(/.{1,10}/gs)) { await wait(cfg.slow ? 120 : 12, opts.signal); acc += part; opts.onText?.({ text: acc, delta: part }); }
    } catch (e) { throw { code: "cancelled", text: acc }; }
    return { text: answer, truncated: !!cfg.truncated, modelTierApplied: cfg.applied || opts.modelTier || "default" };
  }
  sample.json = async (input, opts = {}) => {
    const s = typeof input === "string" ? input : input[input.length - 1].content;
    window.__calls.push({ kind: "json", head: s.slice(0, 80), images: opts.images ? (opts.images.length ?? 1) : 0 });
    await wait(cfg.slowJson || 60); // cfg.slowJson: Claude trả lời chậm (để thử màn chờ)
    if (cfg.jsonFail) throw { code: cfg.jsonFail, message: "mock" };
    if (s.includes("correcteur de français")) return /comprends pas/.test(s) ? { is_french: true, errors: [{ original: "je comprends pas", correction: "je ne comprends pas", rule: "La négation a deux parties : ne … pas.", vi: "Phủ định cần cả ne và pas.", astuce: "ne et pas, inséparables comme un sandwich" }], encouragement: "Presque !" } : { is_french: true, errors: [], encouragement: "" };
    if (s.includes("mails universitaires")) return { mails: [{ ref: 0, resume_vi: "AG Jussieu kêu gọi biểu tình chiều nay.", importance: "haute", action_vi: "Tránh khu Panthéon từ 13h" }, { ref: "1", resume_vi: "Phòng TP đổi lịch.", importance: "moyenne", action_vi: "" }],
      events: [{ type: "event", title: "Manifestation 10 améliorable", date: today, time: "13:00" }, { type: "exam", title: "Partiel de Maths", date: plus(9), time: "14:00", exam_content: "Suites" }, { type: "deadline", title: "Ngày sai", date: "2026-13-45" }, { title: "" }] };
    if (s.includes("flashcards")) return [{ front: "Que fait une diode ?", back: "Elle laisse passer le courant dans **un seul sens**.", mnemonic: "Porte de métro" }, { front: "Seuil d'une diode Si ?", back: "$\\approx 0{,}6\\,V$", mnemonic: "" }, { bad: 1 }];
    if (s.includes("sujet d'examen") && s.includes("Découpe-le en exercices")) return { subject: "Électrocinétique", exercises: [
      { n: 1, title: "Diviseur de tension", points: "6 pts", topics: ["diviseur de tension"], statement: "Un générateur \\(E = 12\\,V\\) alimente \\(R_1 = 1\\,k\\Omega\\) et \\(R_2 = 2\\,k\\Omega\\) en série. Calculer \\(U_2\\)." },
      { n: 2, title: "Charge d'un condensateur", points: "8 pts", topics: ["RC"], statement: "On ferme l'interrupteur à t = 0. Établir \\(u_C(t)\\)." }, { title: "vide" } ],
      style: ["Énoncer la loi utilisée", "Expression littérale avant l'application numérique", "Unités et chiffres significatifs"] };
    if (s.includes("Crée UN exercice NOUVEAU")) return { statement: "Un générateur \\(E = 9\\,V\\) alimente \\(R_1 = 3\\,k\\Omega\\) et \\(R_2 = 6\\,k\\Omega\\) en série. Exprimer puis calculer \\(U_2\\)." + WIDE,
      rubric: [{ item: "Loi du diviseur de tension citée", points: 4 }, { item: "Expression littérale de U2", points: 6 }, { item: "Application numérique avec unité", points: 6 }, { item: "Phrase de conclusion", points: 4 }], tips_vi: ["Viết định luật trước khi thay số", "Luôn ghi đơn vị"] };
    if (s.includes("Tu corriges la copie")) return { score: 13.5, total: 20, criteria: [{ item: "Loi du diviseur de tension citée", got: 4, max: 4, comment_vi: "Tốt" }, { item: "Expression littérale de U2", got: 3, max: 6, comment_vi: "Thiếu bước biến đổi" }],
      errors: [{ wrong: "U2 = 6", right: "U2 = 6 V", why_vi: "Thiếu đơn vị" }, { wrong: "Pas de conclusion", right: "Conclusion : U2 = 6 V.", why_vi: "Giám khảo chờ câu kết luận" }],
      model: "D'après la loi du diviseur de tension : \\(U_2 = E\\,\\frac{R_2}{R_1+R_2}\\). AN : \\(U_2 = 6\\,V\\)." + WIDE, advice_vi: "Khá lắm! Nhớ ghi đơn vị nhé." };
    if (s.includes("mini-jeu de révision")) return { questions: [
      ...Array.from({ length: 6 }, (_, i) => ({ q: `QCM du cours n°${i + 1} : que vaut \\(U\\) ?`, options: ["Faux A", "Faux B", `Juste ${i + 1}`, "Faux C"], answer: 2, explain_vi: "Vì U = R·I." })),
      { q: "Sans options" }, { q: "Trop d'options", options: ["a", "b", "c", "d", "e"], answer: 0 } ] };
    if (s.includes("briefing")) return { verdict: cfg.verdict || "stay", headline_vi: "Campus bị chặn cả ngày, cours chuyển online.", points_vi: ["Blocus toàn bộ Jussieu", "Biểu tình 13h"], events: [{ type: "closure", title: "Blocus Jussieu", date: today }] };
    if (s.includes("pages de cours")) { const n = (opts.images?.length) || 1; return Array.from({ length: n }, (_, i) => `Page scannée ${i + 1} : loi d'Ohm $U = RI$`); }
    if (s.includes("Analyse le contenu")) return { resume_vi: "Thông báo hoãn TD thứ Năm." + WIDE, date_publication: "18/11", fiabilite: "rumeur", points_a_verifier: ["TD L1EE001 bị hoãn"], impact_vi: "Có thể không cần lên trường thứ Năm.", events: [{ type: "event", title: "TD reporté", date: plus(2) }] };
    return {};
  };
  // cfg.tiers: app xem báo rõ các mẫu dùng được (vd ["default"]: không có mẫu nhanh); không đặt thì như app không báo gì
  sample.limits = async () => ({ maxPromptBytes: 262144, ...(cfg.noImages ? {} : { images: { maxCount: 5, maxInputBytes: 5e6, mediaTypes: ["image/png", "image/jpeg"] } }), ...(cfg.tiers ? { modelTiers: cfg.tiers } : {}) });
  // cfg.noLimits: app xem cũ. "missing": không có hàm limits(); giá trị khác: limits() báo lỗi
  if (cfg.noLimits === "missing") delete sample.limits; else if (cfg.noLimits) sample.limits = async () => { throw { code: "unavailable", message: "mock" }; };
  const mcp = { callTool: async (server, tool, input) => {
    window.__calls.push({ kind: "mcp", tool, input: clone(input) });
    await wait(40);
    if (cfg.mcpFail) throw { code: cfg.mcpFail };
    if (tool === "search_threads") {
      // như Gmail thật: không có kết quả thì payload rỗng {}; kiểu IDS_ONLY chỉ trả mã luồng
      const q = String(input.query || ""), days = +(q.match(/newer_than:(\d+)d/) || [])[1] || 0;
      if (/^in:sent\b/.test(q)) return { payload: cfg.noSent ? {} : { resultCountEstimate: "1", threads: [{ id: "s1" }] } };
      if (cfg.noMail || (cfg.oldMailOnly && days < 120)) return { payload: {} };
      if (input.view === "THREAD_VIEW_IDS_ONLY") return { payload: { resultCountEstimate: "2", threads: [{ id: "t1" }] } };
      return { payload: { threads: [{ id: "t1", messageCount: 1 }, { id: "t2", messageCount: 2 }] } };
    }
    // một thư trong mục Đã gửi: địa chỉ hộp đang kết nối nằm trong viewUrl (authuser=…) và ở người gửi của thư mang nhãn SENT
    if (input.threadId === "s1") return { payload: { id: "s1", messageCount: 1, viewUrl: cfg.noAuthUser ? "https://mail.google.com/mail/#all/thread-a:r1" : `https://mail.google.com/mail/?authuser=${cfg.authEnc ? "hoc.tro%40gmail.com" : "hoc.tro@gmail.com"}#all/thread-a:r1`,
      messages: [{ id: "m1", threadId: "s1", labelIds: ["SENT"], sender: cfg.badSender ? "Học Trò <b>" : "hoc.tro@gmail.com", toRecipients: ["ban@example.org"], date: new Date().toISOString() }] } };
    return { payload: { viewUrl: input.threadId === "t1" ? "https://mail.google.com/mail/u/0/#t1" : "javascript:alert(1)", messages: [{ subject: input.threadId === "t1" ? "[etudiants] Manifestation <b>10</b> améliorable !" : "Salle TP", sender: "x@sorbonne-universite.fr", date: new Date().toISOString(), plaintextBody: "Bonjour, manif demain 13h", attachments: [{ filename: "plan.pdf" }] }] } };
  } };
  const caps = { db: cfg.noDb ? null : db, user: { id: async () => "u1" }, sample, mcp };
  window.claude = { use: (n) => Promise.resolve(caps[n] || null) };
  try { Object.defineProperty(navigator, "clipboard", { value: { writeText: async (t) => { if (cfg.clipFail) throw new Error("no"); window.__clip = t; } } }); } catch {}
  window.__seed = () => {
    store.set("data/users/u1/agenda", { items: [
      { id: "e1", type: "exam", title: "Partiel d'Électronique", date: plus(3), time: "09:00", course: "L1EE001", location: "Jussieu", to_submit: "", exam_content: "Ch. 1 à 4", details: "", presence: "oui", done: false },
      { id: "e2", type: "deadline", title: "Compte rendu TP 2", date: plus(1), time: "23:59", course: "L1IN001", location: "Moodle", to_submit: "PDF sur Moodle", exam_content: "", details: "", presence: "non", done: false },
      { id: "e0", type: "holiday", title: "Toussaint", date: plus(-5), done: false } ] });
    store.set("data/users/u1/courses", { list: [{ id: "c1", title: "Électronique – semi-conducteurs", examContent: "Diodes", pageCount: 20, chunks: 1, createdAt: new Date().toISOString(), _pages: ["legacy"] }] });
    store.set("data/users/u1/text-c1-0", { pages: Array.from({ length: 20 }, (_, i) => "Page " + (i + 1) + " : la diode laisse passer le courant dans un seul sens.") });
    store.set("data/users/u1/deck-francais", { cards: [{ id: "k1", front: "Sửa câu này: « je comprends pas »", back: "**je ne comprends pas**", mnemonic: "sandwich", ef: 2.5, interval: 0, reps: 0, lapses: 0, due: today }] });
    store.set("data/users/u1/chat-c1", { turns: [{ role: "user", content: "Bonjour" }, { role: "assistant", content: "Salut ! **Prêt** ?", fix: { errors: [{ original: "a", correction: "b", rule: "r", vi: "v", astuce: "" }] } }] });
    persist();
  };
})();
