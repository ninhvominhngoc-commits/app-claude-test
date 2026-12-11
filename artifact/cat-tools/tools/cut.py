# Tách một con mèo vẽ nét khỏi nền tranh. Dùng: cut.py <spec.json> <tên> [tên…]
# Cách làm (tranh nét viền): nét viền nâu đậm chia tranh thành các mảng màu. Mảng nào nằm (phần lớn) trong đa giác khoanh tay quanh con mèo
# thì thuộc về mèo; cộng thêm phần nét viền sát các mảng đó, lấp lỗ, gọt gờ thừa (chỗ nét nền chạm vào viền mèo), rồi làm mềm mép.
# Râu thò ra ngoài viền được lấy lại riêng bằng các ô "whisk" (chỉ lấy nét, độ trong suốt tính theo độ đậm của nét).
import sys, json, os
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, "..")

def lum(rgb):
    return (rgb[..., 0] * 299 + rgb[..., 1] * 587 + rgb[..., 2] * 114) / 1000.0

def disk(r):
    y, x = np.ogrid[-r:r + 1, -r:r + 1]
    return x * x + y * y <= r * r + 0.5

def poly_mask(shape, pts):
    im = Image.new("L", (shape[1], shape[0]), 0)
    ImageDraw.Draw(im).polygon([tuple(p) for p in pts], fill=255)
    return np.asarray(im) > 0

def cut_frame(spec):
    # Cả một khung phim (kèm viền nâu vẽ tay của nó): loang vùng nền dải phim bên ngoài từ các điểm "outside", viền khung chặn lại;
    # phần còn lại trong đa giác là khung. Mép cắt đi theo đúng mép ngoài của viền khung.
    rgb = np.asarray(Image.open(os.path.join(ROOT, spec["src"])).convert("RGB")).astype(np.float32)
    H, W = rgb.shape[:2]
    L = lum(rgb)
    poly = poly_mask((H, W), spec["poly"])
    free = L >= spec.get("thr", 175)
    inner = np.zeros((H, W), bool)
    if "inner" in spec:
        # lõi khung (chữ nhật bo góc nằm hẳn trong viền): nền dải phim không được loang vào đây, kể cả khi viền vẽ tay bị đứt
        x0, y0, x1, y1, r = spec["inner"]
        im = Image.new("L", (W, H), 0)
        ImageDraw.Draw(im).rounded_rectangle([x0, y0, x1, y1], radius=r, fill=255)
        inner = np.asarray(im) > 0
        free &= ~inner
    lab, n = ndi.label(free)
    out = np.zeros((H, W), bool)
    for x, y in spec["outside"]:
        if not lab[y, x]: raise SystemExit("điểm ngoài %d,%d nằm trên nét" % (x, y))
        out |= lab == lab[y, x]
    m = ndi.binary_fill_holes((poly & ~out) | inner)
    k = spec.get("close", 0)
    if k:
        # lấp vết khuyết ở chỗ viền đứt (đệm thêm lề để phép đóng không ăn mòn từ mép ảnh)
        pad = k + 2
        mp = np.pad(m, pad)
        m = ndi.binary_closing(mp, structure=disk(k))[pad:-pad, pad:-pad]
    m = ndi.binary_opening(m, structure=disk(spec.get("open", 4)))
    cl, cn = ndi.label(m)
    if cn > 1:
        sizes = np.bincount(cl.ravel()); sizes[0] = 0
        m = cl == sizes.argmax()
    m = ndi.gaussian_filter(m.astype(np.float32), spec.get("smooth", 1.5)) > 0.5
    out_rgb = rgb.copy()
    band = m & ~ndi.binary_erosion(m, structure=disk(2))
    out_rgb[band] = np.array(spec.get("edge_rgb", [186, 110, 74]), np.float32)
    alpha = ndi.gaussian_filter(m.astype(np.float32), spec.get("feather", 0.7))
    alpha = np.clip((alpha - 0.5) * 1.6 + 0.5, 0, 1)
    rgba = np.dstack([np.clip(out_rgb, 0, 255), alpha * 255]).astype(np.uint8)
    return rgba, m, lab, np.zeros(n + 1, bool), poly

def cut(spec):
    if spec.get("mode") == "frame": return cut_frame(spec)
    rgb = np.asarray(Image.open(os.path.join(ROOT, spec["src"])).convert("RGB")).astype(np.float32)
    H, W = rgb.shape[:2]
    L = lum(rgb)
    thr = spec.get("thr", 110)
    line = L < thr
    # nét vẽ thêm bằng tay để bịt chỗ viền hở (danh sách đoạn thẳng [[x0,y0],[x1,y1]])
    bar = Image.new("L", (W, H), 0)
    for a, b in spec.get("bars", []):
        ImageDraw.Draw(bar).line([tuple(a), tuple(b)], fill=255, width=3)
    bar = np.asarray(bar) > 0
    seal = spec.get("seal", 1)
    barrier = ndi.binary_dilation(line, iterations=seal) | bar if seal else (line | bar)
    lab, n = ndi.label(~barrier)
    poly = poly_mask((H, W), spec["poly"])
    area = np.bincount(lab.ravel(), minlength=n + 1).astype(np.float64)
    inside = np.bincount(lab.ravel(), weights=poly.ravel().astype(np.float64), minlength=n + 1)
    frac = np.where(area > 0, inside / np.maximum(area, 1), 0)
    pick = (frac >= spec.get("frac", 0.6)) & (area >= spec.get("amin", 12))  # mảng vài điểm ảnh là chỗ hai nét giao nhau, không phải mảng màu
    pick[0] = False
    for x, y in spec.get("include", []):
        if lab[y, x]: pick[lab[y, x]] = True
    for x, y in spec.get("exclude", []):
        if lab[y, x]: pick[lab[y, x]] = False
    keep = pick[lab]
    # nét viền của mèo dày cỡ 4–6px (đo từ mép mảng màu); lấy nét trong phạm vi đó, nét nền chạm vào viền chỉ còn thò ra 1–2px rồi bị làm trơn
    grow = spec.get("grow", 7)
    near = ndi.distance_transform_edt(~keep) <= grow
    m = keep | (near & (line | barrier) & ndi.binary_dilation(poly, structure=disk(6)))
    m = ndi.binary_fill_holes(m)
    fills = []
    for ext in spec.get("extend", []):   # chỗ mèo bị viền khung cắt phẳng: nới mép ra theo đa giác, tô bằng màu lông gần nhất
        P = poly_mask((H, W), ext["poly"])
        srcm = m & ~ndi.binary_dilation(P, structure=disk(2)) & (L >= ext.get("fur_lum", 155))
        idx = ndi.distance_transform_edt(~srcm, return_distances=False, return_indices=True)
        fills.append((P, idx, ext.get("line", 6)))
        m = m | P
    for pts in spec.get("add", []):      # đa giác ép lấy (vd phần bị vật khác che mép)
        m |= poly_mask((H, W), pts)
    for pts in spec.get("drop", []):     # đa giác ép bỏ
        m &= ~poly_mask((H, W), pts)
    # gọt gờ theo bề dày nét quanh đó: chỗ nào mép ngoài xa mảng màu hơn hẳn bề dày nét trung bình của đoạn viền lân cận thì là nét nền dính vào
    cm = spec.get("clip", 1.5)
    if cm is not None:
        D = ndi.distance_transform_edt(~keep)
        B = m & ~ndi.binary_erosion(m)
        num = ndi.gaussian_filter(np.where(B, D, 0).astype(np.float32), 14)
        den = ndi.gaussian_filter(B.astype(np.float32), 14)
        T = num / np.maximum(den, 1e-6)
        m = ndi.binary_fill_holes(m & ~((line | barrier) & ~keep & (den > 1e-4) & (D > T + cm)))
    op = spec.get("open", 2)
    if op:  # gọt các mẩu mảnh (gốc râu, gờ nét nền)
        m = ndi.binary_fill_holes(ndi.binary_opening(m, structure=disk(op)))
    sm = spec.get("smooth", 1.2)
    if sm:  # làm trơn đường bao
        m = ndi.gaussian_filter(m.astype(np.float32), sm) > 0.5
    # chỉ giữ khối lớn nhất (bỏ mảnh vụn rời)
    cl, cn = ndi.label(m)
    if cn > 1:
        sizes = np.bincount(cl.ravel()); sizes[0] = 0
        m = cl == sizes.argmax()
    line_rgb = np.median(rgb[line & m], axis=0) if (line & m).any() else np.array([70, 40, 30], np.float32)
    out_rgb = rgb.copy()
    for P, idx, w in fills:
        out_rgb[P] = rgb[idx[0][P], idx[1][P]]
        out_rgb = np.where(P[..., None], ndi.gaussian_filter(out_rgb, (1.2, 1.2, 0)), out_rgb)   # xoá vệt sọc của phép tô
        din = ndi.distance_transform_edt(m)                                    # khoảng cách tới mép ngoài
        la = (np.clip(w - din + 0.5, 0, 1) * ndi.binary_dilation(P, structure=disk(2)))[..., None]
        out_rgb = out_rgb * (1 - la) + line_rgb * la                            # nét viền mới, mép trong mềm
    # mép ngoài luôn là nét viền: tô lại dải mép bằng màu nét để không dính viền sáng của nền
    band = m & ~ndi.binary_erosion(m, structure=disk(2)) & (lum(out_rgb) < spec.get("edge_lum", 165))
    out_rgb[band] = np.array(spec["edge_rgb"], np.float32) if "edge_rgb" in spec else line_rgb
    alpha = ndi.gaussian_filter(m.astype(np.float32), spec.get("feather", 0.7))
    alpha = np.clip((alpha - 0.5) * spec.get("edge_gain", 1.6) + 0.5, 0, 1)
    # râu: trong mỗi ô, lấy các nét đậm dính liền với mèo
    for pts in spec.get("whisk", []):
        box = poly_mask((H, W), pts)
        wl, wn = ndi.label((L < spec.get("whisk_thr", 150)) & box)
        touch = np.unique(wl[ndi.binary_dilation(m, structure=disk(3)) & (wl > 0)])
        w = np.isin(wl, touch) & ~m
        if not w.any(): continue
        ring = ndi.binary_dilation(w, structure=disk(6)) & ~ndi.binary_dilation(w, structure=disk(2)) & ~m & (L > thr + 30)
        bgl = float(np.median(L[ring])) if ring.any() else 190.0
        ll = float(lum(line_rgb[None, None, :])[0, 0])
        soft = ndi.binary_dilation(w, structure=disk(1)) & box & ~m
        a = np.clip((bgl - L) / max(bgl - ll, 1), 0, 1) * soft
        out_rgb[soft & (a > alpha)] = line_rgb
        alpha = np.maximum(alpha, a.astype(np.float32))
    rgba = np.dstack([np.clip(out_rgb, 0, 255), alpha * 255]).astype(np.uint8)
    return rgba, m, lab, pick, poly

def debug(rgba, m, poly, src_rgb, path):
    H, W = m.shape
    edge = m ^ ndi.binary_erosion(m)
    a = src_rgb.copy()
    a[edge] = (255, 0, 255)
    pe = poly ^ ndi.binary_erosion(poly)
    a[pe & ~edge] = (0, 160, 255)
    def over(bg):
        al = rgba[..., 3:4].astype(np.float32) / 255
        return (rgba[..., :3] * al + np.array(bg, np.float32) * (1 - al)).astype(np.uint8)
    sheet = np.concatenate([a.astype(np.uint8), over((255, 248, 227)), over((120, 170, 210)), over((60, 44, 40))], axis=1)
    Image.fromarray(sheet).save(path)

if __name__ == "__main__":
    specs = json.load(open(sys.argv[1]))
    os.makedirs(os.path.join(ROOT, "cut"), exist_ok=True)
    for name in sys.argv[2:]:
        spec = specs[name]
        rgba, m, lab, pick, poly = cut(spec)
        Image.fromarray(rgba).save(os.path.join(ROOT, "cut", name + ".png"))
        src = np.asarray(Image.open(os.path.join(ROOT, spec["src"])).convert("RGB")).copy()
        debug(rgba, m, poly, src, os.path.join(ROOT, "cut", name + "-debug.png"))
        ys, xs = np.nonzero(m)
        print(name, "mask px", int(m.sum()), "bbox", int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max()), "regions picked", int(pick.sum()))
