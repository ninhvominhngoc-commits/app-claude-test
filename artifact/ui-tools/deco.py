"""Chi tiết trang trí kiểu văn phòng phẩm dán sổ (bản 30), tự vẽ bằng SVG theo gợi ý của bộ ảnh mẫu (không cắt ảnh):
sao bốn cánh vẽ kiểu pixel cạnh tiêu đề trang, kẹp tài liệu tím phấn có khoen tròn, kẹp giấy hồng, đinh ghim hồng, ruy băng khuông nhạc có nơ ở cuối trang.

Chạy: python3 ui-tools/deco.py        -> in JSON {tên: chuỗi SVG}
      python3 ui-tools/deco.py --css  -> in các giá trị url("data:image/svg+xml,...") để dán vào parts/1g-cozy.html
Nét vẽ cùng màu nâu hồng #7a5560 với viền khung (khung.py). Kết quả cố định (không có ngẫu nhiên)."""

import json, math, sys
INK = "#7a5560"

def pixel_star(r=6.5, p=0.6, fill="#ffe28a", hi="#ffffff", ink=INK):
    # ngôi sao bốn cánh lõm (✦) vẽ kiểu pixel: ô (x, y) nằm trong sao nếu (|x|/r)^p + (|y|/r)^p <= 1 (p < 1 cho cánh lõm nhọn)
    n = int(r)
    pts = {(x, y) for y in range(-n, n + 1) for x in range(-n, n + 1) if (abs(x) / r) ** p + (abs(y) / r) ** p <= 1 + 1e-9}
    out = set()
    for (x, y) in pts:
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            q = (x + dx, y + dy)
            if q not in pts:
                out.add(q)
    off = n + 1
    W = 2 * off + 1
    def run(cells, color):
        rows = {}
        for (x, y) in cells:
            rows.setdefault(y, []).append(x)
        s = []
        for y in sorted(rows):
            xs = sorted(rows[y]); i = 0
            while i < len(xs):
                j = i
                while j + 1 < len(xs) and xs[j + 1] == xs[j] + 1:
                    j += 1
                s.append(f"M{xs[i]+off} {y+off}h{xs[j]-xs[i]+1}v1h-{xs[j]-xs[i]+1}z")
                i = j + 1
        return f"<path fill='{color}' d='{''.join(s)}'/>"
    shine = {(-1, -1), (-1, -2), (-2, -1)} & pts
    svg = (f"<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 {W} {W}' shape-rendering='crispEdges'>"
           + run(out, ink) + run(pts - shine, fill) + run(shine, hi) + "</svg>")
    return svg, W

def twinkle(color="#ff9db6"):
    # sao nhỏ 3x3 hình dấu cộng
    return f"<path fill='{color}' d='M1 0h1v1h1v1h-1v1h-1v-1h-1v-1h1z'/>"

def title_star():
    s, W = pixel_star()
    inner = s[s.index('>') + 1:-6]
    plus = "M1 0h1v1h1v1h-1v1h-1v-1h-1v-1h1z"
    tw1 = f"<g transform='translate({W} 0)'><path fill='#ff8fb1' d='{plus}'/></g>"
    tw2 = f"<g transform='translate({W+1} {W-6})'><path fill='{INK}' d='M0 0h1v1h-1z'/></g>"
    VW = W + 3
    return (f"<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 {VW} {W}' shape-rendering='crispEdges'>" + inner + tw1 + tw2 + "</svg>"), VW, W

def ringclip(body="#d9c4f6", hinge="#c3a8ee", hi="#f6f0ff"):
    # kẹp tài liệu có khoen tròn (kiểu kẹp trên các tờ ghi chú trong ảnh mẫu), nhìn thẳng, kẹp giữa mép trên tờ giấy:
    # khoen tròn có lỗ nhô lên trên mép giấy, bản lề cuộn ngang, má kẹp rộng nằm áp lên giấy với mép dưới gợn vỏ sò
    cx, cy, R, r = 20, 7.2, 6.1, 2.25
    nx = 3.8
    jy = cy + math.sqrt(R * R - nx * nx)
    tab = (f"M{cx-nx:.2f} {jy:.2f}A{R} {R} 0 1 1 {cx+nx:.2f} {jy:.2f}L{cx+4.6:.2f} 13.6H{cx-4.6:.2f}Z"
           f"M{cx+r:.2f} {cy}A{r} {r} 0 1 0 {cx-r:.2f} {cy}A{r} {r} 0 1 0 {cx+r:.2f} {cy}Z")
    x0, x1, top, bot = 2.4, 37.6, 12.6, 22
    n = 8
    w = (x1 - x0) / n
    scal = "".join(f"Q{x1 - w * (i + .5):.2f} {bot + 2.3:.2f} {x1 - w * (i + 1):.2f} {bot}" for i in range(n))
    jaw = f"M{x0+2.2:.1f} {top}H{x1-2.2:.1f}Q{x1} {top} {x1} {top+2.2:.1f}V{bot}{scal}V{top+2.2:.1f}Q{x0} {top} {x0+2.2:.1f} {top}Z"
    a1, a2, rm = math.radians(200), math.radians(250), (R + r) / 2
    shine = f"M{cx + rm * math.cos(a1):.2f} {cy + rm * math.sin(a1):.2f}A{rm:.2f} {rm:.2f} 0 0 1 {cx + rm * math.cos(a2):.2f} {cy + rm * math.sin(a2):.2f}"
    return ("<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 40 30'>"
            f"<path d='{jaw}' transform='translate(.8 1.5)' fill='{INK}' opacity='.16'/>"
            f"<path d='{tab}' fill='{body}' fill-rule='evenodd' stroke='{INK}' stroke-width='1.25' stroke-linejoin='round'/>"
            f"<path d='{jaw}' fill='{body}' stroke='{INK}' stroke-width='1.25' stroke-linejoin='round'/>"
            f"<path d='M5.6 15.6H34.4' stroke='{hi}' stroke-width='1.5' stroke-linecap='round'/>"
            f"<rect x='{cx-5.9:.1f}' y='11.3' width='11.8' height='3.4' rx='1.7' fill='{hinge}' stroke='{INK}' stroke-width='1.05'/>"
            f"<path d='{shine}' fill='none' stroke='#fff' stroke-width='1.1' stroke-linecap='round'/>"
            "</svg>")

def paperclip(col="#ff9db6"):
    p = "M9.5 13V31.5A2.75 2.75 0 0 0 15 31.5V8.5A4.75 4.75 0 0 0 5.5 8.5V34A6.25 6.25 0 0 0 18 34V17"
    return ("<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 23 44'>"
            f"<path d='{p}' fill='none' stroke='{INK}' stroke-width='3.4' stroke-linecap='round' stroke-linejoin='round'/>"
            f"<path d='{p}' fill='none' stroke='{col}' stroke-width='1.7' stroke-linecap='round' stroke-linejoin='round'/>"
            f"<path d='M6.6 9.5A3.7 3.7 0 0 1 9 5' fill='none' stroke='#fff' stroke-width='.8' stroke-linecap='round' opacity='.9'/>"
            "</svg>")

def pushpin(head="#ff8fb1", rim="#e0668c", top="#ffc2d4"):
    return ("<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 26 26'>"
            "<ellipse cx='14.6' cy='16.2' rx='8.2' ry='6.4' fill='#7a5560' opacity='.18'/>"
            f"<circle cx='12' cy='12' r='8.6' fill='{rim}' stroke='{INK}' stroke-width='1.3'/>"
            f"<circle cx='12' cy='11.2' r='6' fill='{head}'/>"
            f"<circle cx='12' cy='10.6' r='3.6' fill='{top}'/>"
            "<ellipse cx='9.6' cy='8.2' rx='1.9' ry='1.3' transform='rotate(-35 9.6 8.2)' fill='#fff'/>"
            "</svg>")

def staff():
    # ruy băng khuông nhạc: 5 dòng kẻ lượn sóng hồng, nốt nhạc nâu hồng, nơ hồng ở giữa, 2 lấp lánh vàng bơ
    W, H = 200, 40
    lines = []
    def wave(y):
        return f"M8 {y:.1f}C34 {y-7:.1f} 58 {y+7:.1f} 84 {y:.1f}M116 {y:.1f}C142 {y-7:.1f} 166 {y+7:.1f} 192 {y:.1f}"
    for k in range(5):
        lines.append(wave(15 + k * 2.6))
    st = f"<path d='{''.join(lines)}' fill='none' stroke='#f2a7bd' stroke-width='.9' stroke-linecap='round'/>"
    def ybase(x):
        # điểm giữa của khuông tại x (theo đường cong Bezier xấp xỉ)
        if x < 84:
            t = (x - 8) / 76
        else:
            t = (x - 116) / 76
        y0 = 15
        return y0 + (-7) * 3 * (1 - t) ** 2 * t + 7 * 3 * (1 - t) * t ** 2
    def head(x, y):
        return f"<ellipse cx='{x:.1f}' cy='{y:.1f}' rx='2.5' ry='1.85' transform='rotate(-22 {x:.1f} {y:.1f})' fill='{INK}'/>"
    notes = []
    # nốt đơn có cờ
    for (x, step) in ((30, 3), (162, 1)):
        y = ybase(x) + step * 1.3
        notes.append(head(x, y))
        notes.append(f"<path d='M{x+2.2:.1f} {y-.4:.1f}V{y-11:.1f}q4 2.6 3.2 6.6' fill='none' stroke='{INK}' stroke-width='.95' stroke-linecap='round'/>")
    # cặp nốt móc đôi có gạch nối
    for (x1, s1, x2, s2) in ((52, 4, 62, 2), (136, 3, 146, 5)):
        y1 = ybase(x1) + s1 * 1.3; y2 = ybase(x2) + s2 * 1.3
        notes.append(head(x1, y1)); notes.append(head(x2, y2))
        top = min(y1, y2) - 10
        notes.append(f"<path d='M{x1+2.2:.1f} {y1-.4:.1f}V{top+ (y1-y2)*0:.1f}M{x2+2.2:.1f} {y2-.4:.1f}V{top-1.2:.1f}' fill='none' stroke='{INK}' stroke-width='.95' stroke-linecap='round'/>")
        notes.append(f"<path d='M{x1+2.2:.1f} {top:.1f}L{x2+2.2:.1f} {top-1.2:.1f}' stroke='{INK}' stroke-width='2.1' stroke-linecap='round'/>")
    # nơ ở giữa
    bow = ("<g transform='translate(100 20)' stroke='#7a5560' stroke-width='1.1' stroke-linejoin='round'>"
           "<path d='M-2.5 2 -7 13.5-3.4 12.2-1.6 15.6 0 3.5Z' fill='#ff9db6'/>"
           "<path d='M2.5 2 7 13.5 3.4 12.2 1.6 15.6 0 3.5Z' fill='#ff9db6'/>"
           "<path d='M-2.6-1.6C-7-7.4-14.6-7.8-14.6-1.2-14.6 4.8-7.4 4.8-2.6 1.6Z' fill='#ffbdcd'/>"
           "<path d='M2.6-1.6C7-7.4 14.6-7.8 14.6-1.2 14.6 4.8 7.4 4.8 2.6 1.6Z' fill='#ffbdcd'/>"
           "<path d='M-6.6-3.6Q-10.2-4.2-10.8-1.4M6.6-3.6Q10.2-4.2 10.8-1.4' fill='none' stroke='#ff8fb1' stroke-width='1' stroke-linecap='round'/>"
           "<rect x='-3.1' y='-3.2' width='6.2' height='6.4' rx='2.2' fill='#ff8fb1'/>"
           "</g>")
    spark = lambda x, y, s: (f"<path transform='translate({x} {y}) scale({s})' d='M0-6C.5-2.2 2.2-.5 6 0 2.2.5.5 2.2 0 6-.5 2.2-2.2.5-6 0-2.2-.5-.5-2.2 0-6z' fill='#ffe28a' stroke='{INK}' stroke-width='{.9/s:.2f}' stroke-linejoin='round'/>")
    sp = spark(76, 7.5, .62) + spark(124, 33, .55)
    return f"<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 {W} {H}'>" + st + "".join(notes) + bow + sp + "</svg>"

def enc(s):
    # cùng kiểu mã hoá với các ảnh SVG khác trong parts/1g-cozy.html: giữ nháy đơn, mã hoá < > # %
    return s.replace("%", "%25").replace("<", "%3C").replace(">", "%3E").replace("#", "%23").replace('"', "'")


if __name__ == "__main__":
    ts, tw, th = title_star()
    out = {"star": ts, "star_wh": [tw, th], "ring": ringclip(), "clip": paperclip(), "pin": pushpin(), "staff": staff()}
    if "--css" in sys.argv:
        names = {"star": "sao pixel cạnh tiêu đề (.page-h h1::after)", "ring": "--clip-ring", "clip": "--clip-paper", "pin": "--pin", "staff": "ruy băng cuối trang (:is(#v-home…)::after)"}
        for k, label in names.items():
            print(f"/* {label} */ url(\"data:image/svg+xml,{enc(out[k])}\")")
    else:
        print(json.dumps(out))
