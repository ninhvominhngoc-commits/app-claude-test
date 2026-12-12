"""Nhãn tiêu đề kiểu áp phích in lụa (bản 32), tự vẽ bằng SVG theo phong cách một ảnh chữ áp phích người dùng gửi làm mẫu
(chỉ lấy phong cách: nền màu đậm có hạt sần, chữ kem cao hẹp xếp nghiêng lệch, sao bốn cánh lõm nhiều màu; không chép chữ hay hình).

Chạy: python3 ui-tools/poster.py        -> in JSON {tên: chuỗi SVG}
      python3 ui-tools/poster.py --css  -> in khối biến CSS (--pt-*) để dán vào parts/1g-cozy.html
Hạt sần là nhiễu feTurbulence vẽ ngay trong ảnh SVG (không có ảnh chụp), nên ảnh chỉ vài trăm byte. Kết quả cố định (không có ngẫu nhiên)."""

import json, math, sys

FIELD_DARK = "#3c0f52"   # màu hạt tối rắc trên nền tím
FIELD_LIGHT = "#f3c6ff"  # hạt sáng
SPECK = "#7d4a2e"        # hạt nâu trên chữ kem
DARK = "#2a0838"         # hạt tối trên sao

def grain(freq, seed, color, k, b, size):
    # ô nhiễu vuông, nối liền khi lát (stitchTiles): độ mờ của hạt = b - k * kênh đỏ của nhiễu, chỉ chỗ nhiễu sáng mới hiện hạt
    r, g, bl = (int(color[i:i + 2], 16) / 255 for i in (1, 3, 5))
    return (f"<svg xmlns='http://www.w3.org/2000/svg' width='{size}' height='{size}'>"
            f"<filter id='n' x='0' y='0' width='100%' height='100%'>"
            f"<feTurbulence type='fractalNoise' baseFrequency='{freq}' numOctaves='2' seed='{seed}' stitchTiles='stitch'/>"
            f"<feColorMatrix values='0 0 0 0 {r:.3f} 0 0 0 0 {g:.3f} 0 0 0 0 {bl:.3f} {-k} 0 0 0 {b}'/></filter>"
            f"<rect width='{size}' height='{size}' filter='url(#n)'/></svg>")

def sparkle_path(cx, cy, R, fat=0.2, tilt=0.0, wob=(1, 1, 1, 1)):
    # sao bốn cánh cạnh lõm (✦): bốn mũi nhọn nối bằng đường cong bậc hai qua điểm gần tâm; wob làm các cánh dài ngắn hơi lệch như vẽ tay
    pts = []
    for i in range(4):
        a = tilt + i * math.pi / 2
        pts.append((cx + R * wob[i] * math.sin(a), cy - R * wob[i] * math.cos(a)))
    d = f"M{pts[0][0]:.2f} {pts[0][1]:.2f}"
    for i in range(4):
        a = tilt + i * math.pi / 2 + math.pi / 4
        q = (cx + R * fat * math.sin(a), cy - R * fat * math.cos(a))
        p = pts[(i + 1) % 4]
        d += f"Q{q[0]:.2f} {q[1]:.2f} {p[0]:.2f} {p[1]:.2f}"
    return d + "Z"

def speckle_filter(fid, seed):
    # hạt tối lốm đốm trong lòng hình (in lụa): nhiễu cắt theo hình rồi phủ lên hình
    r, g, b = (int(DARK[i:i + 2], 16) / 255 for i in (1, 3, 5))
    return (f"<filter id='{fid}' x='-5%' y='-5%' width='110%' height='110%'>"
            f"<feTurbulence type='fractalNoise' baseFrequency='1.3' numOctaves='2' seed='{seed}' result='t'/>"
            f"<feColorMatrix in='t' values='0 0 0 0 {r:.3f} 0 0 0 0 {g:.3f} 0 0 0 0 {b:.3f} -2.6 0 0 0 1.42' result='s'/>"
            f"<feComposite in='s' in2='SourceGraphic' operator='in' result='m'/>"
            f"<feMerge><feMergeNode in='SourceGraphic'/><feMergeNode in='m'/></feMerge></filter>")

def sparkles(items, vb, seed=3):
    # items: (cx, cy, R, màu, fat, tilt, wob) cho sao, (cx, cy, r, màu) cho chấm tròn
    body = ""
    for it in items:
        if len(it) == 4:
            cx, cy, r, col = it
            body += f"<circle cx='{cx}' cy='{cy}' r='{r}' fill='{col}'/>"
        else:
            cx, cy, R, col, fat, tilt, wob = it
            body += f"<path d='{sparkle_path(cx, cy, R, fat, tilt, wob)}' fill='{col}'/>"
    return (f"<svg xmlns='http://www.w3.org/2000/svg' viewBox='{vb}'>{speckle_filter('g', seed)}"
            f"<g filter='url(#g)'>{body}</g></svg>")

CORAL, PINK, LIME, BUTTER, MINT = "#ff5d6c", "#ff86bd", "#cfe85a", "#ffd65e", "#9ee6a8"

def build():
    return {
        # nền tím: hạt tối thưa và hạt sáng mịn, hai ô lệch cỡ nhau để không thấy lặp
        "grain-dark": grain(0.85, 7, FIELD_DARK, 3.2, 1.55, 90),
        "grain-light": grain(1.25, 11, FIELD_LIGHT, 2.9, 1.2, 70),
        # chữ kem lốm đốm nâu như giấy tái chế
        "grain-ink": grain(1.1, 5, SPECK, 3.0, 1.45, 64),
        # chùm sao góc trên trái (ra ngoài nhãn): sao san hô to, sao hồng nhỏ, hai chấm
        "spark-a": sparkles([(15, 15, 12, CORAL, 0.24, 0.08, (1, .92, 1.04, .9)), (31, 6.5, 5, PINK, 0.22, -0.15, (1, 1, .9, 1)),
                             (4.5, 30, 1.9, LIME), (30.5, 19, 1.5, PINK)], "0 0 36 34", 3),
        # chùm sao góc dưới phải: sao chanh, sao hồng nhỏ, chấm bơ
        "spark-b": sparkles([(19, 17, 11, LIME, 0.22, -0.1, (1.04, .94, 1, .9)), (5, 29, 4.4, PINK, 0.24, 0.2, (1, .9, 1, 1)),
                             (32, 5, 1.8, BUTTER), (33.5, 27.5, 1.4, CORAL)], "0 0 36 34", 9),
        # sao nhỏ đậu trên chữ
        "spark-pink": sparkles([(6, 6, 5.6, PINK, 0.24, 0.12, (1, .9, 1, .94))], "0 0 12 12", 4),
        "spark-lime": sparkles([(6, 6, 5.6, LIME, 0.22, -0.18, (1, 1, .9, .95))], "0 0 12 12", 6),
        "spark-butter": sparkles([(6, 6, 5.6, BUTTER, 0.23, 0.05, (.94, 1, 1, .9))], "0 0 12 12", 8),
    }

def enc(s):
    return (s.replace("%", "%25").replace("#", "%23").replace("<", "%3C").replace(">", "%3E")
            .replace('"', "'").replace("{", "%7B").replace("}", "%7D"))

if __name__ == "__main__":
    out = build()
    if "--css" in sys.argv:
        print(":root {")
        for k, v in out.items():
            print(f"  --pt-{k}: url(\"data:image/svg+xml,{enc(v)}\");")
        print("}")
    else:
        print(json.dumps(out))
