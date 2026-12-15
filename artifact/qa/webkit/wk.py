# Thử bố cục câu trả lời của Claude trên nhân WebKit (WebKitGTK + WebKitWebDriver), cùng họ với Safari trên iPhone.
# App chạy trong một iframe đúng cỡ màn điện thoại (xem build_site.py); điều khiển bằng giao thức WebDriver qua HTTP, không cần gói nào ngoài Python chuẩn.
# Chạy qua run.sh (bật máy chủ tệp, màn hình ảo và WebKitWebDriver):  bash run.sh [các phần, cách nhau dấu phẩy]
#   A  trang trò chuyện: từng loại nội dung không ngắt dòng được, 393px và 320px, cuộc trò chuyện cũ
#   B  thẻ nhớ (hai mặt, ô mẹo nhớ), kế hoạch ôn thi, hướng dẫn, kiểm tra tin
#   C  khối chờ, câu trả lời dài tới một lượt, thanh dính khi cuộn
#   D  lưới an toàn (khối lạ rộng 900px)
#   E  các bản dựng khác kê trong WK_PAGES="tên:ok,tên:bad,…" (ok: phải không tràn; bad: phép đo phải bắt được tràn), chỉ chạy khi có WK_PAGES
import base64, json, os, sys, tempfile, time, urllib.error, urllib.parse, urllib.request

DRV = "http://127.0.0.1:" + os.environ.get("DRV_PORT", "4444")
WEB = "http://127.0.0.1:" + os.environ.get("WEB_PORT", "8765")
OUT = os.environ.get("WK_OUT") or os.path.join(tempfile.gettempdir(), "sorbonne-wk", "out")
BROWSER = os.environ.get("WK_BROWSER", "/usr/lib/x86_64-linux-gnu/webkit2gtk-4.1/MiniBrowser")
os.makedirs(OUT, exist_ok=True)
ONLY = set(sys.argv[1].split(",")) if len(sys.argv) > 1 and sys.argv[1] else None
opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))  # địa chỉ trên chính máy này: không đi qua proxy của môi trường
results = []

def req(method, path, body=None, timeout=90):
    data = None if body is None else json.dumps(body).encode()
    r = urllib.request.Request(DRV + path, data=data, method=method, headers={"Content-Type": "application/json"})
    try:
        with opener.open(r, timeout=timeout) as f:
            return json.loads(f.read().decode())["value"]
    except urllib.error.HTTPError as e:
        raise RuntimeError(f"{method} {path}: {e.read().decode()[:500]}")

def check(name, ok, detail=""):
    results.append((name, bool(ok)))
    tail = "" if ok or not detail else "  → " + (detail if isinstance(detail, str) else json.dumps(detail, ensure_ascii=False))[:1400]
    print(("PASS  " if ok else "FAIL  ") + name + tail, flush=True)

class App:
    def __init__(self, sid):
        self.sid = sid
    def top(self, script, *args):
        return req("POST", f"/session/{self.sid}/execute/sync", {"script": script, "args": list(args)})
    def ev(self, code):  # chạy một biểu thức JS bên trong iframe của app
        return self.top("return document.getElementById('f').contentWindow.eval(arguments[0]);", code)
    def wait(self, code, timeout=20, step=.15, what=""):
        t0 = time.time()
        while time.time() - t0 < timeout:
            try:
                if self.ev(code):
                    return True
            except RuntimeError:
                pass
            time.sleep(step)
        raise TimeoutError(what or code[:120])
    def ready(self):
        self.wait("document.readyState === 'complete' && !!document.querySelector('.tab') && typeof window.__seed === 'function'", 25, what="app chưa khởi động")
        try:
            self.wait("!!document.documentElement.dataset.cat && !!document.documentElement.dataset.ic", 6)  # nhân vật: hình dán đã tải, hoặc app đã chuyển sang nét vẽ
        except TimeoutError:
            pass
        time.sleep(.7)
    def open(self, page="final", w=393, h=746, cfg=None, seed=True):
        src = f"/{page}.html?cfg=" + urllib.parse.quote(json.dumps(cfg or {}, ensure_ascii=False))
        req("POST", f"/session/{self.sid}/url", {"url": f"{WEB}/frame.html?w={w}&h={h}&src=" + urllib.parse.quote(src, safe="")})
        self.ready()
        if seed:
            self.ev("(window.__seed(), 1)")
            self.reload()
        return self
    def reload(self):
        self.ev("(location.reload(), 1)")
        time.sleep(.6)
        self.ready()
    def put(self, path, data):  # ghi một tài liệu vào kho giả rồi tải lại, như một máy khác vừa đồng bộ
        self.ev(f"(window.__remote({json.dumps(path)}, {json.dumps(data, ensure_ascii=False)}), 1)")
        self.reload()
    def click(self, sel):
        r = self.ev(f"(() => {{ const e = document.querySelector({json.dumps(sel)}); if (!e) return 'không thấy'; e.scrollIntoView({{ block: 'center' }}); e.click(); return ''; }})()")
        if r:
            raise RuntimeError(f"click {sel}: {r}")
    def fill(self, sel, text):
        self.ev(f"(() => {{ const e = document.querySelector({json.dumps(sel)}); e.focus(); e.value = {json.dumps(text, ensure_ascii=False)}; e.dispatchEvent(new Event('input', {{ bubbles: true }})); return 1; }})()")
    def tab(self, v):
        self.click(f'.tab[data-v="{v}"]')
        time.sleep(.35)
    def geom(self, sel):
        return self.ev(f"window.__geom({json.dumps(sel)})")
    def place(self):
        return self.ev("window.__place()")
    def shot(self, name):  # ảnh cả cửa sổ; app nằm ở góc trên trái, đúng cỡ iframe
        f = os.path.join(OUT, f"{name}.png")
        open(f, "wb").write(base64.b64decode(req("GET", f"/session/{self.sid}/screenshot")))
        return f

def fine(g, mn=150):
    return bool(g) and g["over"] <= 0 and g["sx"] == 0 and g["inPar"] and not g["anc"] and not g["textOut"] and not g["inlOut"] and all(b["in"] for b in g["blocks"]) and g["md"][2] >= mn

# cùng bộ nội dung rộng với mục 21 của qa.cjs
CODE = "```python\ncarres_pairs = [x ** 2 for x in range(10) if x % 2 == 0]  # compréhension avec filtre\n```"
TABLE = "| Thao tác | Cú pháp | Kết quả | Có sửa tại chỗ không | Ghi chú thêm |\n|---|---|---|---|---|\n| Thêm cuối | `l.append(x)` | `None` | Có | `l = l.append(x)` là bẫy |"
FORM = "S_n = \\sum_{k=0}^{n} \\left( a_k \\cos(k\\omega t) + b_k \\sin(k\\omega t) \\right) + \\frac{1}{T}\\int_0^T f(t)\\,e^{-j 2\\pi n t / T}\\,dt + \\varepsilon_n(t)"
LONGW = "https://moodle.example/mod/resource/view.php?id=123456&redirect=1&une_variable_avec_un_nom_vraiment_tres_long=1 và `une_variable_avec_un_nom_vraiment_tres_tres_long_pour_voir_si_ca_deborde_ou_pas`"
HEAD = "## Danh sách bị bóc phốt\n\n**Trà đây**: cô Danh sách dễ tính cực, đổi người ở vị trí nào cũng được.\n\n"
KINDS = {
    "dòng mã dài": (HEAD + CODE + "\n\nHết.", "pre"),
    "bảng nhiều cột": (HEAD + TABLE + "\n\nHết.", "table"),
    "công thức dài đứng riêng": (HEAD + f"$${FORM}$$\n\nHết.", 'mjx-container[display="true"]'),
    "công thức dài nằm giữa dòng chữ": (HEAD + f"Ta có ${FORM}$ nên xong.", "mjx-container.mjx-wide"),
    "đường dẫn và tên biến dính liền": (HEAD + f"Xem {LONGW}.", None),
}
WIDE = f"\n\n**Bằng chứng**:\n\n{CODE}\n\n{TABLE}\n\n$${FORM}$$\n\nTa có ${FORM}$ nên xong. Xem {LONGW}."
INLINE = f" Ta có ${FORM}$ nên xong. Xem {LONGW}."
LONG = ("## Danh sách bị bóc phốt: cô nàng dễ tính cho sửa lung tung\n\n"
        + "\n\n".join(f"**Trà đây** số {i}: cô Danh sách là họ hàng của cô Chuỗi (chaîne), cũng xếp hàng theo thứ tự. Nhưng khác với cô Chuỗi lạnh lùng, cô này dễ tính cực: đổi người ở vị trí nào cũng được, muốn thêm người vào cuối hàng (`append`) cũng được." for i in range(1, 9))
        + "\n\nTới lượt bạn: kể lại drama này bằng lời của bạn nhé?")
LAST = "#thread .msg.a:last-child .md"

def open_chat(a, page="final", w=393, h=746, cfg=None, turns=None):
    a.open(page, w, h, cfg)
    if turns:
        a.put("data/users/u1/chat-c1", {"turns": turns})
    a.tab("study")
    a.click(".course-card")
    time.sleep(.5)

def ask(a, q="Kể về danh sách đi"):
    a.fill("#chatIn", q)
    a.click("#sendBtn")

def idle(a, timeout=30):
    time.sleep(.3)
    a.wait("!document.querySelector('#sendBtn').hidden && !document.querySelector('#thread .msg.a:last-child .wait')", timeout, what="câu trả lời chưa xong")
    time.sleep(1.4)  # chờ dựng công thức

def bars_ok(b, cw):  # thanh trên và ô nhập phủ hết bề ngang của màn, không lệch
    return b["tl"] == 0 and b["tw"] == cw and b["cl"] == 0 and b["cw"] == cw

def part(x):
    return ONLY is None or x in ONLY

def run(a):
    print("UA:", a.top("return navigator.userAgent"), flush=True)
    CW = "document.documentElement.clientWidth"

    if part("A"):
        for label, (answer, wide_sel) in KINDS.items():
            open_chat(a, cfg={"answer": answer})
            ask(a); idle(a)
            g, b, cw = a.geom(LAST), a.place(), a.ev(CW)
            check(f"[WebKit] Trò chuyện 393px, câu trả lời có {label}: trang không tràn ngang, thẻ trả lời nằm gọn trong màn, thanh trên và ô nhập phủ hết bề ngang",
                  fine(g) and g["md"][0] >= 15 and g["md"][1] <= cw - 15 and cw >= 378 and bars_ok(b, cw), {"cw": cw, "g": g, "b": b})
            if wide_sel:
                sc = a.ev(f"[...document.querySelectorAll({json.dumps(LAST + ' ' + wide_sel)})].map((e) => {{ const room = e.scrollWidth - e.clientWidth; e.scrollLeft = 60; const moved = e.scrollLeft; e.scrollLeft = 0; return {{ room, ox: getComputedStyle(e).overflowX, moved }}; }})")
                check(f"[WebKit] Trò chuyện 393px, {label}: phần rộng hơn thẻ tự cuộn ngang ngay bên trong thẻ", len(sc) >= 1 and all(s["room"] > 20 and s["ox"] == "auto" and s["moved"] >= 50 for s in sc), sc)
            else:
                inner = a.ev(f"(() => {{ const e = document.querySelector({json.dumps(LAST)}); return e.scrollWidth - e.clientWidth; }})()")
                check(f"[WebKit] Trò chuyện 393px, {label}: chữ tự ngắt xuống dòng, không cần cuộn ngang", all(x["scroll"] <= 1 for x in g["blocks"]) and inner <= 1, g)
            if label == "dòng mã dài":
                a.shot("chat-code-393")
            if label == "công thức dài nằm giữa dòng chữ":
                a.shot("chat-inline-math-393")
        open_chat(a, w=320, h=640, cfg={"answer": HEAD.strip() + WIDE})
        ask(a); idle(a)
        g, b, cw = a.geom(LAST), a.place(), a.ev(CW)
        check("[WebKit] Trò chuyện 320px, câu trả lời có đủ mã dài, bảng rộng, công thức dài, chữ dính liền: trang không tràn ngang, mọi khối nằm trong thẻ", fine(g, 120) and len(g["blocks"]) >= 4 and bars_ok(b, cw), {"cw": cw, "g": g, "b": b})
        a.shot("chat-all-320")
        open_chat(a, turns=[{"role": "user", "content": "Bonjour"}, {"role": "assistant", "content": "## Chuyện cũ" + WIDE}, {"role": "user", "content": "Encore"}, {"role": "assistant", "content": "Câu trả lời thứ hai." + INLINE}])
        time.sleep(1.6)
        n, gs = a.ev("document.querySelectorAll('#thread .msg.a .md').length"), []
        for i in range(n):
            a.ev(f"(document.querySelectorAll('#thread .msg.a .md').forEach((e, j) => e.toggleAttribute('data-probe', j === {i})), 1)")
            gs.append(a.geom("#thread .md[data-probe]"))
        check("[WebKit] Trò chuyện: mở lại cuộc trò chuyện cũ có nội dung rộng thì trang không tràn ngang, công thức dài giữa dòng thành khối tự cuộn",
              n == 2 and all(fine(g) for g in gs) and any("mjx-container" in x["t"] and x["scroll"] > 20 for x in gs[1]["blocks"]), gs)

    if part("B"):
        a.open("final", 393, 746)
        today = a.ev("new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date())")
        a.put("data/users/u1/deck-francais", {"cards": [{"id": "k1", "front": "Giải thích `une_variable_avec_un_nom_vraiment_tres_tres_long_pour_voir_si_ca_deborde` và $" + FORM + "$", "back": "**je ne comprends pas**" + WIDE, "mnemonic": "sandwich." + INLINE, "ef": 2.5, "interval": 0, "reps": 0, "lapses": 0, "due": today}]})
        a.tab("review"); a.click('#rList [data-act="review-all"]'); time.sleep(1.6)
        f = a.geom("#sFront")
        check("[WebKit] Thẻ nhớ, mặt trước có tên biến dài và công thức dài: trang không tràn ngang, chữ nằm trong thẻ", fine(f), f)
        a.shot("flash-front-393")
        a.click("#flash"); time.sleep(1.6)
        bk, mn = a.geom("#sBack"), a.geom("#sMnemo .md")
        check("[WebKit] Thẻ nhớ, mặt sau có mã dài, bảng rộng, công thức dài: trang không tràn ngang, mọi khối nằm trong thẻ", fine(bk) and len(bk["blocks"]) >= 4, bk)
        check("[WebKit] Thẻ nhớ, ô mẹo nhớ có công thức dài và chữ dính liền: nằm gọn trong ô vàng, chữ vẫn đủ rộng để đọc", fine(mn, 180) and any(x["scroll"] > 20 for x in mn["blocks"]), mn)
        a.shot("flash-back-393")
        for label, sel, go in (("Kế hoạch ôn thi", "#planOut", lambda: (a.tab("agenda"), a.click('[data-act="plan"]'))), ("Hướng dẫn làm việc", "#gdOut", lambda: a.click('#hNow [data-act="ev-guide"]'))):
            a.open("final", 393, 746, cfg={"answer": "## " + label + WIDE})
            go(); a.wait(f"!!document.querySelector({json.dumps(sel + ' pre')})", 15, what=sel); time.sleep(2.4)
            g = a.geom(sel)
            check(f"[WebKit] {label} có nội dung rộng: bảng trượt không bị đẩy cuộn ngang, mọi khối nằm trong bảng", fine(g) and len(g["blocks"]) >= 4, g)
            a.shot("sheet-" + sel[1:])
        a.open("final", 393, 746, cfg={"wideMd": WIDE})
        a.tab("inbox"); a.click('#iSeg button[data-seg="check"]'); time.sleep(.3)
        a.fill("#ckText", "TD reporté jeudi"); a.click("#ckGo"); a.wait("!!document.querySelector('#ckOut .card .tag')", 15, what="kiểm tra tin"); time.sleep(1.6)
        g = a.geom("#ckOut .md")
        check("[WebKit] Kiểm tra tin, phần tóm tắt có nội dung rộng: trang không tràn ngang, mọi khối nằm trong thẻ", fine(g) and len(g["blocks"]) >= 4, g)

    if part("C"):
        open_chat(a, cfg={"answer": LONG, "think": 7000, "oneShot": True})
        ask(a); time.sleep(1.2)
        w = a.ev("(() => { const m = [...document.querySelectorAll('#thread .msg.a')].pop(), w = m.querySelector('.wait'); if (!w) return null; const rgb = (c) => (c.match(/[\\d.]+/g) || []).map(Number), r = w.getBoundingClientRect(), host = w.parentElement, hs = getComputedStyle(host); return { w: Math.round(r.width), h: Math.round(r.height), label: w.querySelector('.wait-t').textContent, dots: w.querySelectorAll('.typing > i').length, bars: w.querySelectorAll('.wait-sk, .wait-sk i').length, bg: rgb(getComputedStyle(w).backgroundColor), hostBg: rgb(hs.backgroundColor), hostBorder: parseFloat(hs.borderTopWidth) + parseFloat(hs.borderLeftWidth), hostPad: parseFloat(hs.paddingTop) + parseFloat(hs.paddingLeft), hostImg: hs.borderImageSource, hostH: Math.round(host.getBoundingClientRect().height), tw: Math.round(document.querySelector('#thread').getBoundingClientRect().width), vis: r.top >= 0 && r.bottom <= innerHeight }; })()")
        tinted = bool(w) and len(w["bg"]) >= 3 and (len(w["bg"]) < 4 or w["bg"][3] > .9) and min(w["bg"][:3]) < 235   # nền có màu, không trắng, không trong suốt
        clear = bool(w) and len(w["hostBg"]) == 4 and w["hostBg"][3] == 0                                              # khung chứa không còn nền thẻ trắng
        check("[WebKit] Vừa gửi là hiện bong bóng chờ gọn, có màu (ba chấm và dòng trạng thái), nằm trong màn; chỗ câu trả lời không còn thẻ trắng, không còn vạch giả chữ",
              bool(w) and w["label"].startswith("đang") and w["dots"] == 3 and w["bars"] == 0 and tinted and clear and w["hostBorder"] == 0 and w["hostPad"] == 0 and w["hostImg"] == "none"
              and 36 <= w["h"] <= 52 and 120 <= w["w"] <= w["tw"] * .7 and w["hostH"] <= 56 and w["vis"], w)
        a.shot("wait-1s")
        time.sleep(4.5)
        w2 = a.ev("(() => { const w = document.querySelector('#thread .msg.a:last-child .wait'); return w ? { label: w.querySelector('.wait-t').textContent, secs: w.querySelector('.wait-s').textContent } : null; })()")
        check("[WebKit] Khối chờ đổi dòng trạng thái và đếm giây khi chờ lâu", bool(w2) and "lật trang" in w2["label"] and "giây" in w2["secs"], w2)
        idle(a, 30)
        b, cw = a.place(), a.ev(CW)
        check("[WebKit] Câu trả lời dài tới một lượt: trang dừng ở đầu thẻ ngay dưới thanh trên, không nhảy xuống cuối", b["tall"] and abs(b["top"] - (b["tb"] + 10)) <= 3 and bars_ok(b, cw) and b["text"] > 500, b)
        a.shot("long-answer-anchored")
        pos = []
        for y in (0, 200, 99999):
            a.ev(f"(window.scrollTo(0, {y}), 1)"); time.sleep(.35)
            p = a.place()
            pos.append({k: p[k] for k in ("y", "tt", "tb", "cb", "ih", "tl", "cl", "tw", "cw")})
        check("[WebKit] Cuộn dọc cuộc trò chuyện: thanh trên luôn dính mép trên, ô nhập luôn dính mép dưới (overflow-x: clip ở khung trang không làm hỏng sticky)",
              pos[1]["y"] == 200 and pos[2]["y"] > 400 and all(q["tt"] == 0 and abs(q["cb"] - q["ih"]) <= 1 and q["tl"] == 0 and q["cl"] == 0 and q["tw"] == cw and q["cw"] == cw for q in pos), pos)

    if part("D"):
        open_chat(a)
        r = a.ev("(() => { const d = document.createElement('div'); d.style.cssText = 'width:900px;height:20px;background:red'; document.querySelector('#thread').appendChild(d); const de = document.documentElement; window.scrollTo(300, 0); const sx = scrollX; window.scrollTo(0, 0); const t = document.querySelector('#v-course .topbar').getBoundingClientRect(), c = document.querySelector('#v-course .composer').getBoundingClientRect(); return { sw: de.scrollWidth, cw: de.clientWidth, sx, rogue: Math.round(d.getBoundingClientRect().width), ox: getComputedStyle(document.querySelector('#v-course')).overflowX, t: [Math.round(t.left), Math.round(t.width)], c: [Math.round(c.left), Math.round(c.width)] }; })()")
        check("[WebKit] Lưới an toàn: khối lạ rộng 900px trong trang trò chuyện không làm trang rộng ra, không trượt ngang được, thanh trên và ô nhập giữ nguyên",
              r["rogue"] == 900 and r["ox"] == "clip" and r["sw"] == r["cw"] and r["sx"] == 0 and r["t"] == [0, r["cw"]] and r["c"] == [0, r["cw"]], r)

    if part("E") and os.environ.get("WK_PAGES"):
        for item in os.environ["WK_PAGES"].split(","):
            page, want = item.split(":")
            open_chat(a, page=page, cfg={"answer": HEAD.strip() + WIDE})
            ask(a)
            time.sleep(.3); a.wait("!document.querySelector('#sendBtn').hidden", 30); time.sleep(1.6)
            g = a.ev(f"(() => {{ const de = document.documentElement, md = document.querySelector({json.dumps(LAST)}), r = md.getBoundingClientRect(), card = md.closest('.msg.a').getBoundingClientRect(); const frames = [...document.querySelectorAll('main.wrap, section.immersive')].filter((e) => e.getClientRects().length).map((e) => e.scrollWidth - e.clientWidth); return {{ over: Math.max(de.scrollWidth - de.clientWidth, ...frames), md: Math.round(r.width), card: Math.round(card.width), cw: de.clientWidth }}; }})()")
            ok = g["over"] <= 0 and 150 <= g["md"] <= g["cw"] and g["card"] <= g["cw"]
            check(f"[WebKit] bản dựng “{page}”: " + ("trang không tràn ngang, ô chữ đủ rộng" if want == "ok" else "phép đo bắt được trang tràn ngang (thẻ rộng hơn màn)"), ok == (want == "ok"), g)
            a.shot("page-" + page)

    try:
        errs = a.ev("window.__errs")
    except Exception:
        errs = ["(không đọc được)"]
    check("[WebKit] Trang cuối không có lỗi JS", errs == [], errs)

def main():
    t0 = time.time()
    while True:  # chờ WebKitWebDriver sẵn sàng
        try:
            req("GET", "/status", timeout=5)
            break
        except Exception as e:
            if time.time() - t0 > 20:
                sys.exit(f"không nối được WebKitWebDriver ở {DRV}: {e}")
            time.sleep(.3)
    v = req("POST", "/session", {"capabilities": {"alwaysMatch": {"browserName": "MiniBrowser", "webkitgtk:browserOptions": {"binary": BROWSER, "args": ["--automation"]}}}})
    sid = v["sessionId"]
    print("WebKitGTK", v.get("capabilities", {}).get("browserVersion", "?"), flush=True)
    try:
        req("POST", f"/session/{sid}/timeouts", {"script": 30000, "pageLoad": 60000})
        try:
            req("POST", f"/session/{sid}/window/rect", {"x": 0, "y": 0, "width": 900, "height": 900})
        except RuntimeError as e:
            print("không đổi được cỡ cửa sổ:", str(e)[:200])
        run(App(sid))
    finally:
        try:
            req("DELETE", f"/session/{sid}")
        except Exception:
            pass
    ok = sum(1 for _, o in results if o)
    print(f"=== {ok}/{len(results)} PASS ===", flush=True)
    sys.exit(0 if ok == len(results) else 1)

if __name__ == "__main__":
    main()
