# Chuẩn bị ảnh nguồn cho cut.py từ bức tranh mẫu (864×1152): cắt các vùng có con mèo trắng cam, phóng to ×4 bằng Real-ESRGAN,
# rồi xoay thẳng ba khung phim (dải phim trong tranh nằm nghiêng). Dùng: prepare.py <tranh mẫu> [tên vùng…]
import sys, os
from PIL import Image
from upscale import upscale

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "out")
SIZE = (864, 1152)  # toạ độ dưới đây tính theo đúng cỡ này
# vùng cắt (x0, y0, x1, y1): A = khung phim được thưởng bánh, B = mèo ngủ trên vở (cắt sát), B2 = cả khung phim mèo ngủ trên vở,
# C = khung phim đập tay, D = mèo vươn vai ở góc dưới phải
CROPS = {"A": (0, 88, 196, 256), "B": (190, 100, 390, 268), "B2": (182, 96, 392, 272), "C": (376, 108, 568, 282), "D": (660, 625, 785, 790)}
ROT = {"A": 3.9, "B2": 3.5, "C": 3.3}  # độ, ngược chiều kim đồng hồ
FILL = (255, 224, 166)  # màu dải phim: góc ảnh sau khi xoay không bị đen

def main(src, names):
    if Image.open(src).size != SIZE:
        raise SystemExit("tranh mẫu phải có cỡ %dx%d (toạ độ vùng cắt tính theo cỡ đó)" % SIZE)
    os.makedirs(OUT, exist_ok=True)
    for name in names or CROPS:
        im, s = upscale(src, CROPS[name])
        im.save(os.path.join(OUT, "up-%s.png" % name))
        print("up-%s.png" % name, im.size, "x%d" % s)
        if name in ROT:
            im.convert("RGB").rotate(ROT[name], resample=Image.BICUBIC, expand=False, fillcolor=FILL).save(os.path.join(OUT, "up-%s-rot.png" % name))
            print("up-%s-rot.png" % name, "+%.1f°" % ROT[name])

if __name__ == "__main__":
    if len(sys.argv) < 2:
        raise SystemExit(__doc__ or "Dùng: prepare.py <tranh mẫu> [tên vùng…]")
    main(sys.argv[1], sys.argv[2:])
