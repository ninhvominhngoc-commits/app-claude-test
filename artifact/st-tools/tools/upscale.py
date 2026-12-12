# Phóng to tranh nét vẽ bằng waifu2x (mô hình CUNet chạy trên ncnn, chỉ dùng CPU).
# Dùng: python3 tools/upscale.py <ảnh vào> <ảnh ra> [mức khử nhiễu lượt đầu = 1] [số lượt ×2 = 2]
import os, sys
import numpy as np, ncnn
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
_nets = {}

def net(noise):
    if noise not in _nets:
        n = ncnn.Net(); n.opt.use_vulkan_compute = False; n.opt.num_threads = 4
        base = os.path.join(ROOT, "models", f"noise{noise}_scale2.0x_model")
        assert n.load_param(base + ".param") == 0 and n.load_model(base + ".bin") == 0, "thiếu mô hình trong models/ (xem README)"
        _nets[noise] = n
    return _nets[noise]

def up2(img, noise=1, tile=200):
    """img: HxWx3 uint8 → 2Hx2Wx3 uint8. Chia ô để không tốn bộ nhớ; mỗi ô đệm 18 điểm ảnh (mạng ăn mất 18 điểm ảnh mỗi cạnh)."""
    pad = 18; h0, w0 = img.shape[:2]
    h, w = (h0 + 3) // 4 * 4, (w0 + 3) // 4 * 4  # CUNet cần cạnh chia hết cho 4: đệm thêm ở mép phải và dưới rồi cắt lại
    src = np.pad(img, ((pad, pad + h - h0), (pad, pad + w - w0), (0, 0)), mode="edge").astype(np.float32) / 255.0
    out = np.zeros((h * 2, w * 2, 3), np.float32)
    for y in range(0, h, tile):
        for x in range(0, w, tile):
            th, tw = min(tile, h - y), min(tile, w - x)
            t = np.ascontiguousarray(src[y:y + th + 2 * pad, x:x + tw + 2 * pad].transpose(2, 0, 1))
            ex = net(noise).create_extractor(); ex.input("Input1", ncnn.Mat(t))
            ret, o = ex.extract("Eltwise4"); assert ret == 0
            o = np.array(o)
            assert o.shape == (3, th * 2, tw * 2), (o.shape, th, tw)
            out[y * 2:(y + th) * 2, x * 2:(x + tw) * 2] = o.transpose(1, 2, 0)
    return np.clip(out[:h0 * 2, :w0 * 2] * 255.0 + 0.5, 0, 255).astype(np.uint8)

def up(img, noise=1, passes=2):
    """Phóng to 2^passes lần: lượt đầu có khử nhiễu, các lượt sau thì không."""
    for i in range(passes):
        img = up2(img, noise if i == 0 else 0)
    return img

if __name__ == "__main__":
    src, dst = sys.argv[1], sys.argv[2]
    noise = int(sys.argv[3]) if len(sys.argv) > 3 else 1
    passes = int(sys.argv[4]) if len(sys.argv) > 4 else 2
    a = up(np.array(Image.open(src).convert("RGB")), noise, passes)
    Image.fromarray(a).save(dst); print("ok", dst, a.shape[1], a.shape[0])
