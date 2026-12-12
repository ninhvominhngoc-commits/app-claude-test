# Ảnh đại diện tròn cho khung trò chuyện (out/st/face.webp): tách riêng bạn mèo tai xanh từ hình "run" đã phóng to (x4/run.png),
# vì ở hình ấy bạn mèo nhìn thẳng và không bị che. Chạy sau tools/diecut.py. Dùng: python3 tools/face.py
import os, sys
import numpy as np
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from diecut import dilate, gauss

def flood(block, seed):
    """Vùng không bị chặn nối với điểm seed (x, y)."""
    im = Image.fromarray((block * 255).astype(np.uint8)).copy()
    assert not block[seed[1], seed[0]], "điểm gieo nằm trên nét"
    ImageDraw.floodfill(im, seed, 128)
    return np.array(im) == 128

rgb = np.array(Image.open(os.path.join(ROOT, "x4", "run.png")).convert("RGB")).astype(np.int32)
ink = rgb.min(axis=2) < 125
wall = dilate(ink, 2)                                   # khép các khe hở nhỏ của nét vẽ tay
body = flood(wall, (350, 640))                          # thân trắng (toạ độ tính trên ảnh đã phóng to 4 lần)
blue = (rgb[..., 2] > rgb[..., 0] + 22) & ~ink          # tai và đuôi xanh
ears = flood(~blue, (330, 405)) if blue[405, 330] else np.zeros_like(ink)
reg = body | ears
mask = reg | (dilate(reg, 14) & dilate(ink, 1))         # lấy thêm đường viền bao quanh
mask = ~flood(mask, (0, 0))                             # lấp các lỗ bên trong (mắt, miệng, má)
mask = gauss(mask.astype(np.float32), 1.6) > .5
a = gauss(mask.astype(np.float32), 1.1)
im = Image.fromarray(np.dstack([rgb.astype(np.uint8), (a * 255).astype(np.uint8)]), "RGBA")
ys, xs = np.where(mask)
# khung vuông quanh đầu: hình tròn của ảnh đại diện (bán kính 46% cạnh) phải chứa trọn hai chóp tai, nên lấy tâm ở giữa mặt và cạnh rộng hơn bề ngang thân một chút
cx, cy, side = int((xs.min() + xs.max()) // 2), int(ys.min()) + 171, 470
box = (cx - side // 2, cy - side // 2)
cv = Image.new("RGBA", (side, side), (0, 0, 0, 0))
if box[0] >= 0 and box[1] >= 0:
    cv.alpha_composite(im, (-box[0], -box[1]))
else:
    cv.paste(im, (-box[0], -box[1]))
pm = np.array(cv).astype(np.float32); pm[..., :3] *= pm[..., 3:4] / 255
pm = Image.fromarray(pm.astype(np.uint8), "RGBA").resize((240, 240), Image.LANCZOS)
q = np.array(pm).astype(np.float32); al = np.maximum(q[..., 3:4], 1); q[..., :3] = np.clip(q[..., :3] * 255 / al, 0, 255)
f = Image.fromarray(q.astype(np.uint8), "RGBA")
p = os.path.join(ROOT, "out", "st", "face.webp"); f.save(p, "WEBP", quality=90, method=6)
print("face", f.size, os.path.getsize(p), "byte")
