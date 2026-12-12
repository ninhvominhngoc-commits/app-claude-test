# Viền khung "nét mực vẽ tay" cho thẻ, hàng, nút và ô của app: một vòng nét mực mảnh, đều tay (chỉ đậm hơn một chút ở cạnh dưới,
# gợn rất nhẹ), bám đúng góc bo của từng loại khung. Nét mảnh cỡ nét viền của icon hình khi hiện trên máy (khoảng 1,2–1,3 px) và màu nâu hồng
# dịu: nét khung đậm hay dày hơn nét icon thì icon trông rối như quá nhiều chi tiết, nét run nhiều thì nhìn không ổn định.
# Xuất ra các biến CSS --hd-<tên> (ảnh SVG dạng data URI) để dùng với border-image.
# Dùng: python3 ui-tools/khung.py > /tmp/khung.css   rồi dán khối :root { --hd-… } vào mục "Nét mực vẽ tay" trong parts/1g-cozy.html
#   (KHUNG_INK=#rrggbb để thử màu nét khác mà không sửa tệp)
import math, os, random, sys

INK = os.environ.get("KHUNG_INK", "#7a5560")        # màu nét: nâu hồng dịu (--outline), nhạt hơn nét đen của hình các bé
ACCENT = os.environ.get("KHUNG_ACCENT", "#c04a78")  # màu nét khi ô nhập đang được chọn
HALF = .61      # nửa độ dày nét (px): nét 1,22 px
PRESS = .04     # cạnh dưới, cạnh phải đậm hơn tối đa 2 × PRESS (px)
VARY = .02      # đậm nhạt dọc theo nét (px, nửa độ dày)
WOBBLE = .06    # gợn: đường giữa nét lệch tối đa ~WOBBLE px
OUT = 2             # border-image-outset (px): nét nằm vắt lên mép ngoài của khung, nửa trong nửa ngoài

def same(r): return ((r, r),) * 4

# tên → (góc bo CSS theo thứ tự TL, TR, BR, BL; mỗi góc (rx, ry)), cỡ lát cắt S (px), hạt ngẫu nhiên, phần giữa của ảnh (px), màu nét)
# - Lát cắt S phải lớn hơn góc bo lớn nhất + OUT, để mỗi góc bo nằm gọn trong một ô góc của border-image.
# - "pill-*" là nút viên thuốc: góc bo = S - 2 và CSS đặt đúng góc bo đó (thay cho 999px). Nút thấp hơn 2S - 4 thì trình duyệt thu đều cả CSS
#   lẫn ảnh viền nên vẫn tròn hai đầu; nút cao hơn (chữ xuống hai dòng) thành chữ nhật bo góc, nét vẫn bám đúng mép.
# - "dot*" là vòng tròn cho nút tròn và ô icon tròn, theo cỡ nút: dot-s 36–38 px, dot-m 40–42 px, dot-ml 44–46 px, dot 46–48 px, dot-l 50 px
#   (ô tròn nhỏ hơn cỡ của vòng thì trình duyệt thu đều cả vòng, vẫn tròn, nét mảnh đi chút).
# - "*-on" là cùng hình nhưng nét màu hồng đậm, cho ô nhập đang được chọn.
FRAMES = {
    "card":   (((24, 22), (20, 26), (26, 20), (22, 24)), 32, 7, 64, INK),    # .tile, .card, .now-card, … : 24px 20px 26px 22px / 22px 26px 20px 24px
    "card2":  (((24, 22), (20, 26), (26, 20), (22, 24)), 32, 21, 64, INK),   # thẻ thứ chẵn: cùng góc bo, nét khác đi một chút cho khỏi giống hệt nhau
    "row":    (((18, 20), (20, 17), (17, 21), (21, 18)), 26, 11, 64, INK),   # .ev, .deck-row, .mail, .rule, ô gợi ý ở màn Hỏi bài : 18px 20px 17px 21px / …
    "big":    (same(26), 32, 3, 64, INK),                                     # .tabbar .in, .sheet, .lcd : 26px
    "hero":   (((26, 24), (24, 28), (28, 24), (24, 26)), 34, 5, 64, INK),    # .cat-hero : 26px 24px 28px 24px / 24px 28px 24px 26px
    "soft":   (same(16), 22, 13, 64, INK),                                    # .ins-grid div, .f-notes, .notice : 16px
    "day":    (same(16), 20, 17, 64, INK),                                    # .day (ô ngày ở Lịch) : 16px
    "date":   (same(14), 18, 19, 64, INK),                                    # .ev-date, ô nhập chữ/ngày/giờ : 14px
    "bar":    (((22, 20), (20, 24), (24, 20), (20, 22)), 28, 47, 64, INK),   # .exam-bar : 22px 20px 24px 20px / 20px 24px 20px 22px
    "face":   (((28, 26), (24, 30), (30, 24), (26, 28)), 36, 53, 64, INK),   # .flash .face (thẻ ôn) : 28px 24px 30px 26px / 26px 30px 24px 28px
    "md":     (((22, 22), (22, 22), (22, 22), (8, 8)), 26, 59, 64, INK),     # .msg.a .md (lời gia sư) : 22px 22px 22px 8px
    "bubble": (((22, 22), (22, 22), (8, 8), (22, 22)), 26, 61, 64, INK),     # .msg.u .bubble (câu hỏi của mình) : 22px 22px 8px 22px
    "r18":    (same(18), 24, 67, 64, INK),                                    # .grade, .rec, .cover, .f-strict, .period, .lcd-screen : 18px
    "r15":    (same(15), 19, 71, 64, INK),                                    # .fr-glyph, .deck-row .cover, .xb-n : 15px
    "r12":    (same(12), 16, 73, 64, INK),                                    # .badge-ic : 12px
    "field":  (same(24), 28, 79, 64, INK),                                    # .input-row (ô gõ câu hỏi) : 24px
    "field-on": (same(24), 28, 79, 64, ACCENT),
    "input-on": (same(14), 18, 19, 64, ACCENT),
    "pill-xs": (same(14), 16, 89, 64, INK),                                   # .t-cap, .strict-badge (cao ~28 px)
    "pill-s": (same(18), 20, 29, 64, INK),                                    # .btn.sm, .chip, .pills button, .seg, .flame… (cao 32–36 px)
    "pill-m": (same(21), 23, 31, 64, INK),                                    # .btn, .streak-chip, .pill-strict, ô số phút (cao 38–42 px)
    "pill-l": (same(25), 27, 37, 64, INK),                                    # .btn.lg, .segmented, .stats-tabs, .pill-start (cao 45–50 px)
    "dot-s":  (same(19), 21, 41, 2, INK),
    "dot-m":  (same(21), 23, 43, 2, INK),
    "dot-ml": (same(23), 25, 97, 2, INK),                                    # nút tròn đầu trang ở màn hẹp, ô giờ ở Khung giờ màn hẹp, ô Tập trung nghiêm (có hình)
    "dot":    (same(24), 26, 23, 2, INK),
    "dot-l":  (same(25), 27, 101, 2, INK),                                    # nút tròn đầu trang, ô việc nên làm, ô Khung giờ (có hình các bé)
    "blob-l": (((48, 46.1), (44.2, 49.9), (49.9, 44.2), (46.1, 48)), 50, 103, 0, INK),  # .empty-ic 96×96 : 50% 46% 52% 48% / 48% 52% 46% 50%
}

def ring(radii, S, seed, mid=64, ink=INK):
    rnd = random.Random(seed)
    W = H = 2 * S + mid
    o = OUT
    (tlx, tly), (trx, try_), (brx, bry), (blx, bly) = radii
    # đường giữa nét = mép ngoài của khung (góc bo CSS), đi theo chiều kim đồng hồ từ cạnh trên
    segs = [
        ("line", (o + tlx, o), (W - o - trx, o)),
        ("arc", (W - o - trx, o + try_), (trx, try_), -90, 0),
        ("line", (W - o, o + try_), (W - o, H - o - bry)),
        ("arc", (W - o - brx, H - o - bry), (brx, bry), 0, 90),
        ("line", (W - o - brx, H - o), (o + blx, H - o)),
        ("arc", (o + blx, H - o - bly), (blx, bly), 90, 180),
        ("line", (o, H - o - bly), (o, o + tly)),
        ("arc", (o + tlx, o + tly), (tlx, tly), 180, 270),
    ]
    pts = []  # (x, y, nx, ny) với (nx, ny) là pháp tuyến hướng ra ngoài
    for sg in segs:
        if sg[0] == "line":
            (x0, y0), (x1, y1) = sg[1], sg[2]
            L = math.hypot(x1 - x0, y1 - y0)
            if L < .5: continue
            n = max(2, int(L / 3))
            dx, dy = (x1 - x0) / L, (y1 - y0) / L
            for i in range(n):
                t = i / n; pts.append((x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, dy, -dx))
        else:
            (cx, cy), (rx, ry), a0, a1 = sg[1], sg[2], sg[3], sg[4]
            n = max(4, int(math.radians(a1 - a0) * max(rx, ry) / 2.4))
            for i in range(n):
                a = math.radians(a0 + (a1 - a0) * i / n)
                x, y = cx + rx * math.cos(a), cy + ry * math.sin(a)
                nx, ny = math.cos(a) / rx, math.sin(a) / ry; k = math.hypot(nx, ny)
                pts.append((x, y, nx / k, ny / k))
    # độ gợn và độ dày thay đổi êm theo vị trí dọc vòng nét (tổng vài sóng sin lệch pha)
    N = len(pts)
    ph = [rnd.uniform(0, 2 * math.pi) for _ in range(6)]
    def wave(i, fs, amp, off):
        s = 2 * math.pi * i / N
        return amp * sum(math.sin(f * s + ph[off + j]) / (j + 1) for j, f in enumerate(fs)) / sum(1 / (j + 1) for j in range(len(fs)))
    outer, inner = [], []
    for i, (x, y, nx, ny) in enumerate(pts):
        w = wave(i, (3, 7), WOBBLE, 0)                                # gợn rất nhẹ: nét nhìn đều, ổn định
        press = max(0.0, nx * .42 + ny * .91)                          # cạnh dưới và cạnh phải ấn bút mạnh hơn
        hw = HALF + PRESS * press + wave(i, (5, 11), VARY, 2)         # nửa độ dày: 1,22 px ở cạnh trên đến ~1,3 px ở cạnh dưới
        cx_, cy_ = x + nx * w, y + ny * w
        outer.append((cx_ + nx * hw, cy_ + ny * hw)); inner.append((cx_ - nx * hw, cy_ - ny * hw))
    d = poly(outer) + poly(list(reversed(inner)))
    svg = f"<svg xmlns='http://www.w3.org/2000/svg' width='{W}' height='{H}' viewBox='0 0 {W} {H}'><path fill='{ink}' fill-rule='evenodd' d='{d}'/></svg>"
    return svg, W

def num(t):
    # số đo theo phần mười px (số nguyên) → chuỗi ngắn nhất: 8 → ".8", -31 → "-3.1", 30 → "3"
    s = "-" if t < 0 else ""; a = abs(t)
    if a % 10 == 0: return s + str(a // 10)
    return s + (str(a // 10) if a >= 10 else "") + "." + str(a % 10)

def poly(points):
    # một đường khép kín: điểm đầu tuyệt đối, các điểm sau là bước đi tương đối ("l"); làm tròn từng điểm trước rồi mới lấy hiệu nên không bị trôi
    q = [(round(x * 10), round(y * 10)) for x, y in points]
    out = ["M" + num(q[0][0]) + " " + num(q[0][1]) + "l"]
    prev, first = q[0], True
    for p in q[1:]:
        dx, dy = p[0] - prev[0], p[1] - prev[1]
        if dx == 0 and dy == 0: continue
        for v in (dx, dy):
            s = num(v)
            out.append(s if (first or s.startswith("-")) else " " + s)
            first = False
        prev = p
    return "".join(out) + "z"

def uri(svg):
    return 'url("data:image/svg+xml,' + svg.replace("%", "%25").replace("#", "%23").replace("<", "%3C").replace(">", "%3E").replace('"', "'") + '")'

if __name__ == "__main__":
    out = []
    total = 0
    for name, (radii, S, seed, mid, ink) in FRAMES.items():
        svg, W = ring(radii, S, seed, mid, ink)
        out.append(f"--hd-{name}: {uri(svg)} {S} / {S}px / {OUT}px stretch;")
        total += len(out[-1])
        print(f"{name}: {len(svg)} ký tự", file=sys.stderr)
    print(f"tổng: {total} ký tự", file=sys.stderr)
    print(":root {\n  " + "\n  ".join(out) + "\n}")
