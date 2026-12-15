# Dựng một trang web tĩnh chạy được app ngay trên máy để thử trên nhân WebKit (xem ../README.md, mục "Thử trên WebKit").
# Playwright chặn được mạng nên bộ thử chính phục vụ thư viện, phông chữ và bộ giả lập window.claude ngay trong lúc chạy;
# WebKitWebDriver thì không, nên ở đây mọi thứ được dựng sẵn thành tệp:
#   <WK_SITE>/final.html   app (../sorbonne-copilot.html, hoặc HTML_FILE) + mock.js nạp trước, thư viện và phông chữ lấy từ libs/ tại chỗ
#   <WK_SITE>/<tên>.html   các bản dựng khác đưa vào qua tham số <tên>=<tệp html> (ví dụ bản đã gỡ thử một chỗ sửa)
#   <WK_SITE>/frame.html   khung bọc: nhúng app trong iframe đúng cỡ màn điện thoại (artifact thật cũng chạy trong iframe)
# python3 build_site.py [<tên>=<tệp html> ...]
import os, re, sys, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
QA = os.path.dirname(HERE)
SITE = os.environ.get("WK_SITE") or os.path.join(tempfile.gettempdir(), "sorbonne-wk", "site")
LIB = os.environ.get("QA_LIB") or os.path.join(QA, "node_modules")
ST = os.environ.get("ST_DIR", "")
os.makedirs(SITE, exist_ok=True)

def link(name, target):
    dst = os.path.join(SITE, name)
    if os.path.islink(dst):
        os.unlink(dst)
    if target:
        os.symlink(os.path.abspath(target), dst)
link("libs", LIB)
link("st", ST if ST and os.path.isdir(ST) else "")  # không có bộ hình dán: ảnh trả về 404, app tự chuyển sang nét vẽ

# phông chữ như bộ thử chính: lấy từ các gói @fontsource nếu đã cài (không có thì trang dùng phông dự phòng)
css = ""
for pkg, ws in (("baloo-2", [600, 700, 800]), ("nunito", [500, 600, 700, 800, 900, "900-italic"]), ("yeseva-one", [400])):
    for w in ws:
        f = os.path.join(LIB, "@fontsource", pkg, f"{w}.css")
        if os.path.exists(f):
            css += open(f, encoding="utf-8").read().replace("url(./files/", f"url(/libs/@fontsource/{pkg}/files/")
open(os.path.join(SITE, "fonts.css"), "w", encoding="utf-8").write(css)

# hai hàm đo lấy nguyên văn từ mục 21 của qa.cjs, để hai nhân trình duyệt được đo bằng cùng một phép đo
qa = open(os.path.join(QA, "qa.cjs"), encoding="utf-8").read().split("\n")
def grab(start, end):
    try:
        i = next(k for k, l in enumerate(qa) if l.startswith(start))
        j = next(k for k in range(i, len(qa)) if qa[k] == end)
    except StopIteration:
        sys.exit(f"không tìm thấy hàm đo trong qa.cjs (dòng bắt đầu {start!r}, dòng kết {end!r}): qa.cjs đã đổi cách viết?")
    body = "\n".join(qa[i:j + 1])
    return body[body.index("p.evaluate(") + len("p.evaluate("):body.rindex(end.strip())] + "}"
geom = grab("  const geom = (p, sel) => p.evaluate(", "  }, sel);")
place = grab("  const place = (p) => p.evaluate(", "  });")
wide = ('() => { const de = document.documentElement; return Math.max(de.scrollWidth - de.clientWidth, ...[...document.querySelectorAll("main.wrap, section.immersive")]'
        ".filter((e) => e.getClientRects().length).map((e) => e.scrollWidth - e.clientWidth)); }")
helpers = (f"window.__wide = {wide};\nwindow.__geom = {geom};\nwindow.__place = {place};\n"
           "window.__errs = []; addEventListener('error', (e) => window.__errs.push(String(e.message).slice(0, 200)));\n"
           "addEventListener('unhandledrejection', (e) => window.__errs.push('rej: ' + String(e.reason && (e.reason.message || e.reason.code) || e.reason).slice(0, 200)));\n")
open(os.path.join(SITE, "helpers.js"), "w", encoding="utf-8").write(helpers)
open(os.path.join(SITE, "mock.js"), "w", encoding="utf-8").write(open(os.path.join(QA, "mock.js"), encoding="utf-8").read())

REWRITE = [
    ("https://cdnjs.cloudflare.com/ajax/libs/marked/12.0.2/marked.min.js", "/libs/marked/marked.min.js"),
    ("https://cdnjs.cloudflare.com/ajax/libs/dompurify/3.1.6/purify.min.js", "/libs/dompurify/dist/purify.min.js"),
    ("https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js", "/libs/pdfjs-dist/build/pdf.min.js"),
    ("https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js", "/libs/pdfjs-dist/build/pdf.worker.min.js"),
    ("https://cdn.jsdelivr.net/npm/mathjax@3.2.2/", "/libs/mathjax/"),
]
# cấu hình của bộ giả lập đi qua địa chỉ (?cfg=<JSON>), ghi vào sessionStorage trước khi mock.js chạy
BOOT = ("<script>(() => { const q = new URLSearchParams(location.search).get('cfg'); if (q !== null) sessionStorage.setItem('__cfg', q); })();</script>"
        '<script src="/helpers.js"></script><script src="/mock.js"></script>')
pages = [("final", os.environ.get("HTML_FILE") or os.path.join(QA, "..", "sorbonne-copilot.html"))]
pages += [tuple(a.split("=", 1)) for a in sys.argv[1:]]
for name, src in pages:
    html = open(src, encoding="utf-8").read()
    for a, b in REWRITE:
        if a not in html:
            sys.exit(f"{src}: không thấy {a} (trang đã đổi phiên bản thư viện? sửa bảng REWRITE cho khớp)")
        html = html.replace(a, b)
    html, n = re.subn(r"https://fonts\.googleapis\.com/css2\?[^\"']+", "/fonts.css", html)
    if n != 1:
        sys.exit(f"{src}: cần đúng một đường dẫn Google Fonts, thấy {n}")
    doc = ('<!doctype html><html><head><meta charset=utf8><meta name=viewport content="width=device-width,initial-scale=1,viewport-fit=cover">'
           "<style>:root{color-scheme:light}body{margin:0;font:14px system-ui}img{max-width:100%}[hidden]{display:none!important}</style>"
           + BOOT + "</head><body>" + html + "</body></html>")
    open(os.path.join(SITE, f"{name}.html"), "w", encoding="utf-8").write(doc)
open(os.path.join(SITE, "frame.html"), "w", encoding="utf-8").write(
    "<!doctype html><meta charset=utf8><title>khung</title><style>html,body{margin:0;background:#888}iframe{display:block;border:0;background:#fff}</style>"
    "<iframe id=f></iframe><script>const q=new URLSearchParams(location.search),f=document.getElementById('f');"
    "f.style.width=(q.get('w')||393)+'px';f.style.height=(q.get('h')||746)+'px';f.src=q.get('src');</script>")
print("đã dựng", ", ".join(n for n, _ in pages), "→", SITE, "(có bộ hình dán)" if os.path.islink(os.path.join(SITE, "st")) else "(không có bộ hình dán)")
