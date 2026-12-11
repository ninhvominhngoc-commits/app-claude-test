# Xuất bộ ảnh mèo dùng trong app từ các hình đã tách (cut/*.png): xoay cho thẳng (dải phim trong tranh bị nghiêng),
# cắt gọn theo hình, lưu WebP có nền trong suốt. Dùng: finish.py <thư mục ra>   (in ra kích thước từng ảnh để đặt vào SVG)
import sys, os, json
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, "..")
PAD = 4

def load(name):
    return Image.open(os.path.join(ROOT, "cut", name + ".png")).convert("RGBA")

def rotate(im, deg):
    # xoay trên màu đã nhân sẵn độ trong suốt để mép không bị viền màu nền cũ
    if not deg: return im
    return im.convert("RGBa").rotate(deg, resample=Image.BICUBIC, expand=True).convert("RGBA")

def trim(im, pad=PAD, box=None):
    a = np.asarray(im)[..., 3] > 8
    ys, xs = np.where(a)
    x0, y0, x1, y1 = xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
    if box: x0, y0, x1, y1 = [b if b is not None else v for b, v in zip(box, (x0, y0, x1, y1))]
    W, H = im.size
    return im.crop((max(0, x0 - pad), max(0, y0 - pad), min(W, x1 + pad), min(H, y1 + pad)))

def straight_cuts(im):
    # hình "ăn bánh": cổ tay (bên trái) và ngực mèo (bên dưới) bị khung phim cắt. Xén cho hai mép cắt thành đường thẳng tắp,
    # rồi đặt ảnh sát mép trái và mép dưới của tranh để chỗ cắt nằm ngoài khung nhìn.
    a = np.asarray(im)[..., 3] > 200
    ys, xs = np.where(a)
    bx0, by1 = xs.min(), ys.max()
    left = np.array([np.argmax(r) for r in a if r.any()])
    near = left[left < bx0 + 14]
    x0 = int(np.percentile(near, 96)) + 2
    cols = a[:, x0:]
    bottom = np.array([len(c) - 1 - np.argmax(c[::-1]) for c in cols.T if c.any()])
    nearb = bottom[bottom > by1 - 14]
    y1 = int(np.percentile(nearb, 4)) - 2
    out = im.crop((x0, 0, im.size[0], y1))
    return trim(out, 0, None), (x0, y1)

def save(im, out, name, q=90):
    p = os.path.join(out, name + ".webp")
    im.save(p, "WEBP", quality=q, method=6, alpha_quality=100)
    return os.path.getsize(p)

def main(out):
    os.makedirs(out, exist_ok=True)
    info = {}
    stretch = load("stretch")
    plain = {"stretch": 0, "nap": 3.5, "notebook": 3.5, "f1": 0, "f2": 0, "f3": 0}
    for name, deg in plain.items():
        im = trim(rotate(load(name), deg))
        info[name] = [im.size[0], im.size[1], save(im, out, name)]
    treat, cutat = straight_cuts(rotate(load("treat"), 3.9))
    info["treat"] = [treat.size[0], treat.size[1], save(treat, out, "treat")]
    # ảnh đại diện: ô vuông quanh cái đầu của dáng vươn vai (hiện trong khung tròn)
    face = stretch.crop((82, 298, 342, 558)).resize((200, 200), Image.LANCZOS)
    info["face"] = [face.size[0], face.size[1], save(face, out, "face")]
    print(json.dumps(info))
    print("treat cut at", cutat, "total bytes", sum(v[2] for v in info.values()))
    # tờ soát: mọi ảnh trên nền kem và nền tím đêm
    names = list(info)
    ims = [Image.open(os.path.join(out, n + ".webp")).convert("RGBA") for n in names]
    W = sum(i.size[0] for i in ims) + 16 * (len(ims) + 1); H = max(i.size[1] for i in ims) + 32
    sheet = Image.new("RGB", (W, H * 2), (255, 244, 214))
    sheet.paste((73, 49, 79), (0, H, W, H * 2))
    x = 16
    for im in ims:
        for row in (0, 1): sheet.paste(im, (x, row * H + H - 16 - im.size[1]), im)
        x += im.size[0] + 16
    sheet.save(os.path.join(ROOT, "out", "sheet-pub.png"))
    print("sheet", sheet.size)

main(sys.argv[1])
