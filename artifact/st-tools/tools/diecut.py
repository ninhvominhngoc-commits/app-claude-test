# Biến ảnh nhân vật nền trắng thành hình dán cắt rời: nền trong suốt, viền trắng ôm theo dáng, bóng đổ nhẹ. Xuất WebP vào out/st/.
# Dùng: python3 tools/diecut.py [khoá ...]   (không ghi khoá: làm tất cả hình trong spec.json)
# Ảnh gốc đặt trong src/ theo tên ghi ở spec.json. Hình nhỏ được phóng to 4 lần trước (lưu lại trong x4/ để lần sau khỏi làm lại).
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SPEC = json.load(open(os.path.join(ROOT, "spec.json"), encoding="utf-8"))
OUT = os.path.join(ROOT, "out", "st")

def dilate(m, r):
    """Nở vùng True ra r điểm ảnh; xen kẽ lân cận 4 và 8 để ra hình bát giác (gần tròn)."""
    m = m.copy()
    for i in range(r):
        p = np.pad(m, 1)
        c = p[1:-1, 1:-1] | p[:-2, 1:-1] | p[2:, 1:-1] | p[1:-1, :-2] | p[1:-1, 2:]
        if i % 2: c |= p[:-2, :-2] | p[:-2, 2:] | p[2:, :-2] | p[2:, 2:]
        m = c
    return m

def erode(m, r):
    return ~dilate(~m, r)

def outside(block):
    """Vùng nền nối với mép ảnh (loang từ góc trên trái), không lọt qua các điểm bị chặn."""
    im = Image.fromarray((block * 255).astype(np.uint8)).copy()  # .copy(): ảnh tạo từ mảng numpy là chỉ-đọc, loang màu sẽ không ghi được
    ImageDraw.floodfill(im, (0, 0), 128); o = np.array(im) == 128
    assert o.any(), "loang nền thất bại"
    return o

def gauss(a, s):
    return np.array(Image.fromarray(np.clip(a * 255, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(s))).astype(np.float32) / 255

def diecut(rgb, close=.05, margin=.014):
    """rgb: ảnh nền trắng (HxWx3 uint8) → hình dán RGBA đã cắt sát."""
    h, w = rgb.shape[:2]; L = max(w, h); P = int(L * .12)
    cv = np.full((h + 2 * P, w + 2 * P, 3), 255, np.uint8); cv[P:P + h, P:P + w] = rgb
    ink = cv.min(axis=2) < 236
    R, m = max(4, round(L * close)), max(3, round(L * margin))
    sil = erode(~outside(dilate(ink, R)), R - m)          # khép các khe hẹp, lấp lỗ, chừa viền m quanh mọi nét
    sil = gauss(sil.astype(np.float32), m * .55) > .5       # bo mềm đường cắt
    a = gauss(sil.astype(np.float32), 1.2)                   # mép khử răng cưa
    sh = gauss(np.roll(sil.astype(np.float32), round(L * .009), axis=0), L * .012) * .2   # bóng đổ nhẹ phía dưới
    oa = a + (1 - a) * sh
    col = np.array([120, 80, 58], np.float32)
    orgb = (cv.astype(np.float32) * a[..., None] + col * (sh * (1 - a))[..., None]) / np.maximum(oa[..., None], 1e-4)
    out = np.dstack([np.clip(orgb, 0, 255), oa * 255]).astype(np.uint8)
    ys, xs = np.where(out[..., 3] > 3)
    return out[ys.min():ys.max() + 1, xs.min():xs.max() + 1]

def shrink(rgba, long):
    """Thu về cạnh dài `long`, tính với alpha nhân sẵn để mép không bị viền tối hay sáng."""
    im = Image.fromarray(rgba, "RGBA"); w, h = im.size; k = long / max(w, h)
    pm = np.array(im).astype(np.float32); pm[..., :3] *= pm[..., 3:4] / 255
    pm = Image.fromarray(pm.astype(np.uint8), "RGBA").resize((round(w * k), round(h * k)), Image.LANCZOS)
    q = np.array(pm).astype(np.float32); al = np.maximum(q[..., 3:4], 1); q[..., :3] = np.clip(q[..., :3] * 255 / al, 0, 255)
    return Image.fromarray(q.astype(np.uint8), "RGBA")

def source(key):
    """Ảnh nền trắng của một hình: cắt vùng `crop` [trái, trên, phải, dưới] nếu có, rồi phóng to 4 lần (trừ khi "upscale": false)."""
    s = SPEC["stickers"][key]
    if s.get("upscale", True):
        x4 = os.path.join(ROOT, "x4", key + ".png")
        if os.path.exists(x4):
            return np.array(Image.open(x4).convert("RGB"))
    a = np.array(Image.open(os.path.join(ROOT, "src", s["file"])).convert("RGB"))
    if "crop" in s:
        l, t, r, b = s["crop"]; a = a[t:b, l:r]
    if s.get("upscale", True):
        import upscale
        a = upscale.up(a)
        os.makedirs(os.path.join(ROOT, "x4"), exist_ok=True); Image.fromarray(a).save(os.path.join(ROOT, "x4", key + ".png"))
    return a

if __name__ == "__main__":
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    os.makedirs(OUT, exist_ok=True)
    sizes = {}
    for k in sys.argv[1:] or list(SPEC["stickers"]):
        im = shrink(diecut(source(k)), SPEC["long"])
        p = os.path.join(OUT, k + ".webp"); im.save(p, "WEBP", quality=88, method=6)
        sizes[k] = list(im.size); print(k, im.size, os.path.getsize(p), "byte")
    print("CAT_IMG:", ", ".join(f"{k}: [{w}, {h}]" for k, (w, h) in sizes.items()))
