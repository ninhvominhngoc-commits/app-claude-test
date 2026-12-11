# Phóng to một vùng của tranh bằng Real-ESRGAN (ncnn, chạy CPU). Dùng: upscale.py <ảnh nguồn> <x0> <y0> <x1> <y1> <ảnh ra> [model]
import sys, os, numpy as np
from PIL import Image
import ncnn

HERE = os.path.dirname(os.path.abspath(__file__))
MODELS = os.path.join(HERE, "..", "models")
PAD = 16  # lề lấy thêm quanh vùng cắt để mép không bị nhoè, cắt bỏ sau khi phóng

def load(model):
    net = ncnn.Net()
    net.opt.use_vulkan_compute = False
    net.opt.num_threads = 4
    net.load_param(os.path.join(MODELS, model + ".param"))
    net.load_model(os.path.join(MODELS, model + ".bin"))
    return net

def run(net, rgb):
    # rgb: HxWx3 uint8 → HxWx3 uint8 ×4
    x = np.ascontiguousarray(rgb.astype(np.float32).transpose(2, 0, 1) / 255.0)
    ex = net.create_extractor()
    ex.input("data", ncnn.Mat(x))
    ret, out = ex.extract("output")
    if ret != 0:
        raise SystemExit("ncnn extract failed: %s" % ret)
    y = np.array(out)
    return (np.clip(y, 0, 1) * 255.0 + 0.5).astype(np.uint8).transpose(1, 2, 0)

def upscale(src, box, model="realesrgan-x4plus-anime"):
    im = Image.open(src).convert("RGB")
    x0, y0, x1, y1 = box
    px0, py0, px1, py1 = max(0, x0 - PAD), max(0, y0 - PAD), min(im.width, x1 + PAD), min(im.height, y1 + PAD)
    crop = np.asarray(im.crop((px0, py0, px1, py1)))
    big = run(load(model), crop)
    s = big.shape[0] // crop.shape[0]
    return Image.fromarray(big[(y0 - py0) * s:(y1 - py0) * s, (x0 - px0) * s:(x1 - px0) * s]), s

if __name__ == "__main__":
    src, x0, y0, x1, y1, dst = sys.argv[1], *map(int, sys.argv[2:6]), sys.argv[6]
    model = sys.argv[7] if len(sys.argv) > 7 else "realesrgan-x4plus-anime"
    out, s = upscale(src, (x0, y0, x1, y1), model)
    out.save(dst)
    print(dst, out.size, "x%d" % s, model)
