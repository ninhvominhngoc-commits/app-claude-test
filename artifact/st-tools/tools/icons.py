# Làm bảng icon hình (st/ic.webp) từ ảnh gốc: cắt từng nhân vật (bỏ chữ, bỏ nền, viền trắng mảnh kiểu hình dán), ghép 7 cột × 3 hàng ô 144 px,
# rồi sinh đoạn CSS gắn tên icon nét vẽ (#i-<tên>) với ô hình tương ứng.
# Dùng: python3 tools/icons.py
#   - ảnh chụp đặt trong src/ theo tên ghi ở icons.json; "x4:<tên>" là hình nhỏ đã phóng to 4 lần trong x4/ (do tools/diecut.py làm ra)
#   - ra: out/ic/<khoá>.png (từng hình), out/st/ic.webp (bảng hình để xuất bản), out/ic.css (dán vào khối "Icon hình các bé" ở parts/1g-cozy.html),
#     out/ic-check.png (bảng hình trên nền tối để soát bằng mắt)
import json, os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SPEC = json.load(open(os.path.join(ROOT, "icons.json"), encoding="utf-8"))
OUT = os.path.join(ROOT, "out")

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

def flood(mask, seed):
    """Vùng của mask (True) liền với điểm seed (x, y)."""
    im = Image.fromarray((mask * 255).astype(np.uint8)).copy()
    if not mask[seed[1], seed[0]]: return np.zeros_like(mask)
    ImageDraw.floodfill(im, seed, 128)
    return np.array(im) == 128

def drop_specks(ink, n):
    """Bỏ các mảng nét rời (liền theo 4 hướng) nhỏ hơn n điểm ảnh: chúng thành nền."""
    im = Image.fromarray(ink.astype(np.uint8) * 255).copy(); todo = ink.copy(); out = ink.copy()
    while todo.any():
        ys, xs = np.nonzero(todo)
        ImageDraw.floodfill(im, (int(xs[0]), int(ys[0])), 128)
        a = np.array(im); comp = a == 128
        if comp.sum() < n: out[comp] = False
        a[comp] = 0; im = Image.fromarray(a).copy(); todo &= ~comp
    return out

def gauss(a, s):
    return np.array(Image.fromarray(np.clip(a * 255, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(s))).astype(np.float32) / 255

def cut(rgb, close=.02, margin=.026, seeds=((.5, .5),), erase=(), flat=(), seal=(), tol=24, wipe=None, speck=0):
    """rgb: khung cắt quanh một nhân vật, nền màu phẳng (trắng hay màu). Giữ (các) mảng liền với seeds (tỉ lệ trong khung), bỏ chữ và hình bên cạnh.
    erase: các ô [x0, y0, x1, y1] hoặc đa giác [[x, y], ...] (toạ độ trong khung) tô màu nền trước khi cắt.
    flat: các cạnh mà hình bị cắt phẳng sẵn (vd "bottom"): giữ mép phẳng. wipe="green": xoá bãi cỏ xanh sau lưng về trắng.
    seal: các cạnh mà nét vẽ hở (thân các bé nhạt dần, không có nét khép ở mép ảnh gốc): kẻ một đường khép vô hình dọc mép khung,
      từ nét ngoài cùng bên này sang nét ngoài cùng bên kia, để nền không lọt vào thân (hình bị lủng). Dùng cùng flat cho mép phẳng.
    speck: bỏ các mảng nét rời nhỏ hơn speck điểm ảnh (vạch sáng, chấm rải quanh hình) để chúng không bám vào viền hình dán."""
    h, w = rgb.shape[:2]; L = max(w, h); P = int(L * .14) + 4
    if wipe == "green":
        r = rgb.astype(int); g = (r[..., 1] - r[..., 0] > 10) & (r[..., 1] - r[..., 2] > 30)
        rgb = rgb.copy(); rgb[dilate(g, 2)] = 255
    ring = np.concatenate([rgb[:3].reshape(-1, 3), rgb[-3:].reshape(-1, 3), rgb[:, :3].reshape(-1, 3), rgb[:, -3:].reshape(-1, 3)])
    bgc = np.median(ring, axis=0).astype(np.float32)
    cv = np.empty((h + 2 * P, w + 2 * P, 3), np.float32); cv[:] = bgc; cv[P:P + h, P:P + w] = rgb
    if erase:
        im = Image.fromarray(cv.astype(np.uint8)); d = ImageDraw.Draw(im); col = tuple(int(v) for v in bgc)
        for e in erase:
            if isinstance(e[0], (tuple, list)): d.polygon([(x + P, y + P) for x, y in e], fill=col)
            else: d.rectangle((e[0] + P, e[1] + P, e[2] + P, e[3] + P), fill=col)
        cv = np.array(im).astype(np.float32)
    ink = np.abs(cv - bgc).max(axis=2) > tol
    if speck: ink = drop_specks(ink, speck)
    for side in seal:  # đường khép vô hình: chỉ vào mặt nạ nét, không vẽ lên hình
        band = max(3, round(L * .03))
        if side == "bottom":
            xs = np.nonzero(ink[P + h - band:P + h, P:P + w].any(axis=0))[0]
            if xs.size: ink[P + h - 2:P + h, P + xs.min():P + xs.max() + 1] = True
        if side == "top":
            xs = np.nonzero(ink[P:P + band, P:P + w].any(axis=0))[0]
            if xs.size: ink[P:P + 2, P + xs.min():P + xs.max() + 1] = True
        if side == "left":
            ys = np.nonzero(ink[P:P + h, P:P + band].any(axis=1))[0]
            if ys.size: ink[P + ys.min():P + ys.max() + 1, P:P + 2] = True
        if side == "right":
            ys = np.nonzero(ink[P:P + h, P + w - band:P + w].any(axis=1))[0]
            if ys.size: ink[P + ys.min():P + ys.max() + 1, P + w - 2:P + w] = True
    R, m = max(3, round(L * close)), max(2, round(L * margin))
    closed = ~flood(~dilate(ink, R), (0, 0))
    sel = np.zeros_like(closed)
    for sx, sy in seeds:
        part = flood(closed, (P + int(sx * w), P + int(sy * h)))
        assert part.any(), f"điểm chọn {sx},{sy} không nằm trên hình"
        sel |= part
    sil = erode(sel, R - m) if R >= m else dilate(sel, m - R)
    sil = gauss(sil.astype(np.float32), max(.8, m * .5)) > .5
    for side in flat:
        if side == "bottom": sil[P + h:, :] = False
        if side == "right": sil[:, P + w:] = False
        if side == "top": sil[:P, :] = False
        if side == "left": sil[:, :P] = False
    sil = ~flood(~sil, (0, 0))  # lấp lỗ kín bên trong (vd lòng đám mây vẽ nét hở): hình dán không có lỗ thủng
    out_bg = flood(~ink, (0, 0))  # nền thông ra ngoài → trắng; ảnh nền màu thì khử màu nền ở mép nét
    white = np.array([255, 255, 255], np.float32)
    if np.abs(bgc - 255).max() > 14:
        near = dilate(out_bg, 3) & ink
        dk = np.array([45, 32, 30], np.float32)
        a = np.clip(np.abs(cv - bgc).sum(axis=2) / max(1.0, np.abs(dk - bgc).sum()), 0, 1)[..., None]
        cv = np.where(near[..., None], np.clip(cv + (1 - a) * (white - bgc), 0, 255), cv)
    cv[out_bg] = white
    cv[~sel & ~out_bg & ~sil] = white
    al = gauss(sil.astype(np.float32), 1.1)
    out = np.dstack([np.clip(cv, 0, 255), al * 255]).astype(np.uint8)
    ys, xs = np.where(out[..., 3] > 4)
    return out[ys.min():ys.max() + 1, xs.min():xs.max() + 1]

def fit(rgba, size, pad, anchor=(.5, .5)):
    """Thu vào ô vuông size × size (chừa pad mỗi cạnh), thu nhỏ với alpha nhân sẵn để mép không bị viền tối.
    anchor: điểm (tỉ lệ trong khung hình) đặt vào giữa ô. Mặc định giữa khung hình; hình mà trọng tâm cả khối lệch hẳn khỏi giữa khung
    (khăn giấy bay một bên) thì neo vào trọng tâm đó để hình nằm cân trong ô tròn (không neo theo mặt: đuôi dài sẽ bị đẩy sát vòng);
    hình thu nhỏ vừa đủ cho phần xa tâm nhất không chạm mép ô."""
    im = Image.fromarray(rgba, "RGBA"); w, h = im.size; ax, ay = anchor
    k = (size / 2 - pad) / max(ax * w, (1 - ax) * w, ay * h, (1 - ay) * h)
    pm = np.array(im).astype(np.float32); pm[..., :3] *= pm[..., 3:4] / 255
    pm = Image.fromarray(pm.astype(np.uint8), "RGBA").resize((max(1, round(w * k)), max(1, round(h * k))), Image.LANCZOS)
    q = np.array(pm).astype(np.float32); al = np.maximum(q[..., 3:4], 1); q[..., :3] = np.clip(q[..., :3] * 255 / al, 0, 255)
    im2 = Image.fromarray(q.astype(np.uint8), "RGBA")
    cell = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    cell.paste(im2, (round(size / 2 - ax * im2.width), round(size / 2 - ay * im2.height)))
    return cell

def source(name):
    p = os.path.join(ROOT, "x4", name[3:] + ".png") if name.startswith("x4:") else os.path.join(ROOT, "src", name)
    return np.array(Image.open(p).convert("RGB"))

def css(spec):
    cols, order, MAP = spec["cols"], spec["order"], spec["map"]
    rows = (len(order) + cols - 1) // cols
    cell = {k: (i % cols, i // cols) for i, k in enumerate(order)}
    G = 'html:not([data-ic="svg"])'
    use = lambda names: "> use" + (f'[href="#i-{names[0]}"]' if len(names) == 1 else ":is(" + ", ".join(f'[href="#i-{n}"]' for n in names) + ")")
    by = {}
    for n, k in MAP.items(): by.setdefault(k, []).append(n)
    out = [f'{G} svg.i:has({use(sorted(MAP))}) {{ --pb: url(st/ic.webp); --pv: hidden; --pic: 1; }}']
    for k in order:
        if k in by: c, r = cell[k]; out.append(f'{G} svg.i:has({use(by[k])}) {{ --pc: {c}; --pr: {r}; }}')
    for ctx, n, k in spec["scoped"]:
        c, r = cell[k]; out.append(f'{G} {ctx} > svg.i:has(> use[href="#i-{n}"]) {{ --pb: url(st/ic.webp); --pv: hidden; --pic: 1; --pc: {c}; --pr: {r}; }}')
    # ô, nút và thanh bọc icon đang chứa hình: --cp: 1 để nới cỡ khung cho vừa hình (hình giữ nguyên cả người, khung to ra)
    CONT = ".badge-ic, .ex-ic, .now-ic, .rule-ic, .fs-ic, .empty-ic, .tab, .icon-btn, .streak-chip, .btn, .pill-strict, .mode-banner, .flame, .ins-tip, .mnemo, .drop"
    out.append(f'{G} :is({CONT}):has(> svg.i {use(sorted(MAP))}) {{ --cp: 1; }}')
    out.append(f'{G} .now-ic:has(> svg.i > use:is(' + ", ".join(f'[href="#i-{n}"]' for _, n, _ in spec["scoped"]) + ')) { --cp: 1; }')
    # nút nhỏ có hình: hình to bằng hình ở nút thường nên nút cao bằng nút thường, lấy góc bo và vòng nét của nút thường cho tròn hai đầu
    out.append(f'{G} .btn.sm:has(> svg.i {use(sorted(MAP))}) {{ border-radius: 21px; border-image: var(--hd-pill-m); }}')
    out.append(f'svg.i {{ background: var(--pb, none) calc(var(--pc, 0) * 100% / {cols - 1}) calc(var(--pr, 0) * 100% / {rows - 1}) / {cols * 100}% {rows * 100}% no-repeat; }}')
    out.append('svg.i > use { visibility: var(--pv, visible); }')
    return "\n".join(out) + "\n"

if __name__ == "__main__":
    size, pad, cols, order = SPEC["cell"], SPEC["pad"], SPEC["cols"], SPEC["order"]
    os.makedirs(os.path.join(OUT, "ic"), exist_ok=True); os.makedirs(os.path.join(OUT, "st"), exist_ok=True)
    rows = (len(order) + cols - 1) // cols
    sheet = Image.new("RGBA", (cols * size, rows * size), (0, 0, 0, 0))
    for i, k in enumerate(order):
        s = SPEC["icons"][k]; a = source(s["src"])
        if s.get("box"): x0, y0, x1, y1 = s["box"]; a = a[y0:y1, x0:x1]
        c = fit(cut(a, **s.get("opt", {})), size, pad, tuple(s.get("anchor", (.5, .5))))
        c.save(os.path.join(OUT, "ic", k + ".png"))
        sheet.paste(c, ((i % cols) * size, (i // cols) * size)); print(k, "ok")
    p = os.path.join(OUT, "st", "ic.webp"); sheet.save(p, "WEBP", quality=90, method=6)
    # ảnh soát: bảng hình trên nền tối, để thấy ngay chỗ mặt hay thân bị khoét lủng (nền lọt vào trong hình) hoặc còn sót nét chữ bên cạnh
    chk = Image.new("RGBA", sheet.size, (60, 40, 50, 255)); chk.alpha_composite(sheet); chk.convert("RGB").save(os.path.join(OUT, "ic-check.png"))
    open(os.path.join(OUT, "ic.css"), "w", encoding="utf-8").write(css(SPEC))
    print("ic.webp", sheet.size, os.path.getsize(p), "byte; CSS ở out/ic.css")
