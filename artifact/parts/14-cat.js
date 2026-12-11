// ================= Mèo Tám và phòng mèo =================
// Mèo Tám là con mèo trắng cam cắt nguyên từ bức tranh mẫu của người dùng (mỗi dáng một ảnh trong thư mục cat/, xuất bản kèm trang, không nằm trong kho mã).
// Căn phòng phía sau (tường gạch hồng đào, cửa vòm, hàng rào, bãi cỏ) do app tự vẽ bằng nét theo kiểu ảnh mẫu. Bộ mèo vẽ nét bên dưới chỉ còn là phương án dự phòng khi ảnh không tải được.
const CAT = { line: "#7d5139", fur: "#fffaf0", shade: "#c98a50", gin: "#f6c283", gin2: "#e6a462", ear: "#f7b5aa", ear2: "#ea968e", ink: "#4b3024", nose: "#ee8f8a", blush: "#f5a297",
  gold: "#fdd179", gold2: "#fde39a", heart: "#f58d82", wood: "#e6bb89", wood2: "#d19f6b", wood3: "#bd8956", leaf: "#a9c98b", leaf2: "#88b06e", leaf3: "#c9dfa6", pot: "#de9569", pot2: "#e9ab82", cream: "#fff8e3", butter: "#fbe2a0", paper: "#fffdf4" };
let catN = 0;
const ln = (w = 1.55, c = CAT.line) => `fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"`;
const HEART = "M12 20.5s-8-4.8-8-10.7A4.6 4.6 0 0 1 12 7a4.6 4.6 0 0 1 8 2.8c0 5.9-8 10.7-8 10.7z";
const SPARK = "M0-7C.9-1.9 1.9-.9 7 0 1.9.9.9 1.9 0 7-.9 1.9-1.9.9-7 0-1.9-.9-.9-1.9 0-7z";
const heartAt = (x, y, s, o = 1) => `<g transform="translate(${x} ${y}) scale(${s}) translate(-12 -13.6)" opacity="${o}"><path d="${HEART}" fill="${CAT.heart}"/><path d="M8.6 9.2a2.6 2.6 0 0 1 2.6 1.2" fill="none" stroke="#fff" stroke-width="1.5" stroke-linecap="round" opacity=".85"/></g>`;
const sparkAt = (x, y, s, c = CAT.gold) => `<path transform="translate(${x} ${y}) scale(${s})" d="${SPARK}" fill="${c}"/>`;
// nét vẽ tay: mọi đường cong được chia nhỏ rồi bẻ nhẹ theo một trường lệch trơn, để nét hơi run chứ không thẳng băng như máy vẽ.
// Cùng một toạ độ luôn lệch như nhau, nên mảng màu, khung cắt và đường viền của một hình vẫn khớp nhau.
const WOB = new Map();
function wob(d, a = 1) {
  const key = a + d, hit = WOB.get(key); if (hit) return hit;
  const tk = d.match(/[a-zA-Z]|[-+]?(?:\d*\.\d+|\d+)(?:e[-+]?\d+)?/g) || [], out = [], R = (v) => Math.round(v * 10) / 10;
  const w = (x, y) => [R(x + a * (Math.sin(y * .071 + 1.3) * .9 + Math.sin((x + y) * .13 + 4.1) * .5 + Math.sin(x * .31 - y * .27 + 2) * .25)), R(y + a * (Math.sin(x * .067 + 2.9) * .9 + Math.sin((x - y) * .12 + .7) * .5 + Math.sin(x * .29 + y * .33 + 5) * .25))];
  let i = 0, cmd = "", x = 0, y = 0, sx = 0, sy = 0, px = 0, py = 0, pk = "";
  const num = () => parseFloat(tk[i++]);
  const cubic = (x1, y1, x2, y2, x3, y3, depth = 0) => {
    if (depth < 4 && Math.hypot(x1 - x, y1 - y) + Math.hypot(x2 - x1, y2 - y1) + Math.hypot(x3 - x2, y3 - y2) > 18) { // đoạn dài: chia đôi (de Casteljau) để nét có chỗ mà uốn
      const ax = (x + x1) / 2, ay = (y + y1) / 2, bx = (x1 + x2) / 2, by = (y1 + y2) / 2, cx = (x2 + x3) / 2, cy = (y2 + y3) / 2, dx = (ax + bx) / 2, dy = (ay + by) / 2, ex = (bx + cx) / 2, ey = (by + cy) / 2;
      cubic(ax, ay, dx, dy, (dx + ex) / 2, (dy + ey) / 2, depth + 1); cubic(ex, ey, cx, cy, x3, y3, depth + 1); return;
    }
    out.push("C" + [...w(x1, y1), ...w(x2, y2), ...w(x3, y3)].join(" ")); x = x3; y = y3;
  };
  const line = (x3, y3) => cubic(x + (x3 - x) / 3, y + (y3 - y) / 3, x + (x3 - x) * 2 / 3, y + (y3 - y) * 2 / 3, x3, y3);
  const quad = (qx, qy, x3, y3) => { cubic(x + (qx - x) * 2 / 3, y + (qy - y) * 2 / 3, x3 + (qx - x3) * 2 / 3, y3 + (qy - y3) * 2 / 3, x3, y3); px = qx; py = qy; pk = "Q"; };
  while (i < tk.length) {
    if (/[a-zA-Z]/.test(tk[i])) cmd = tk[i++];
    const rel = cmd === cmd.toLowerCase(), ox = rel ? x : 0, oy = rel ? y : 0, c = cmd.toUpperCase();
    if (c === "Z") { if (Math.hypot(sx - x, sy - y) > .5) line(sx, sy); out.push("Z"); x = sx; y = sy; pk = ""; }
    else if (c === "M") { x = sx = ox + num(); y = sy = oy + num(); out.push("M" + w(x, y).join(" ")); cmd = rel ? "l" : "L"; pk = ""; }
    else if (c === "L") { line(ox + num(), oy + num()); pk = ""; }
    else if (c === "H") { line(ox + num(), y); pk = ""; }
    else if (c === "V") { line(x, oy + num()); pk = ""; }
    else if (c === "C" || c === "S") {
      const x1 = c === "C" ? ox + num() : pk === "C" ? 2 * x - px : x, y1 = c === "C" ? oy + num() : pk === "C" ? 2 * y - py : y, x2 = ox + num(), y2 = oy + num(), x3 = ox + num(), y3 = oy + num();
      cubic(x1, y1, x2, y2, x3, y3); px = x2; py = y2; pk = "C";
    }
    else if (c === "Q") { const qx = ox + num(), qy = oy + num(); quad(qx, qy, ox + num(), oy + num()); }
    else if (c === "T") { const qx = pk === "Q" ? 2 * x - px : x, qy = pk === "Q" ? 2 * y - py : y; quad(qx, qy, ox + num(), oy + num()); }
    else if (c === "A") { const r = [num(), num(), num(), num(), num()], x3 = ox + num(), y3 = oy + num(); out.push("A" + r.join(" ") + " " + w(x3, y3).join(" ")); x = x3; y = y3; pk = ""; }
    else break;
  }
  const res = out.join("");
  WOB.set(key, res);
  return res;
}
// áp nét vẽ tay cho mọi <path d="…"> (hình nào có thuộc tính khác đứng trước d thì giữ nguyên, vd trái tim, chiếc lá đã xoay)
const hand = (svg, a = 1.25) => svg.replace(/<path d="([^"]+)"/g, (m, d) => `<path d="${wob(d, a)}"`);

// ---------- Mèo Tám: đầu bè ngang, má xù, tai tam giác lót hồng, mảng vàng cam phủ qua mắt, mõm trắng; mắt mũi miệng tí xíu nằm thấp ----------
// Toạ độ của đầu lấy tâm đầu làm gốc (0,0), nên mỗi dáng chỉ cần dời và nghiêng cả cái đầu.
const HEAD_LO = "M-29.6-6C-32.5-1-34 5-33 10l-4 1.6 4.6 2.6-2.4 2.4 4.8 1C-22 23.4-11 25 0 25C11 25 22 23.4 30 17.6l4.8-1-2.4-2.4 4.6-2.6-4-1.6C34 5 32.5-1 29.6-6";
const HEAD_TOP = "M12.5-23.6C4.5-25.4-4.5-25.4-12.5-23.6";
const HEAD = HEAD_LO + "C27.5-15 21-21.6 12.5-23.6C4.5-25.4-4.5-25.4-12.5-23.6C-21-21.6-27.5-15-29.6-6z";
const CAP = "M-42 1C-34 5-24 9.6-16 8C-9.5 6-6.5-3-4-10.5C-2.9-14-1.5-16.6 0-17.6C1.5-16.6 2.9-14 4-10.5C6.5-3 9.5 6 16 8C24 9.6 34 5 42 1V-42H-42z";
const EARS = [
  ["M-30.6-8C-32.6-17-32.4-27-30.4-35.2c.6-2 2.9-2.4 4.3-1C-20-31-14.8-27.4-10.6-23.2z", "M-28.6-13C-29.6-19.5-29.4-26-28.2-31.6C-23.6-28.6-19.4-25.4-15.6-21.6z", "M-26.6-16C-27.4-20.6-27.2-25-26.4-28.6", "rotate(-28 -21 -16) translate(-1 3.5)"],
  ["M30.6-8C32.6-17 32.4-27 30.4-35.2c-.6-2-2.9-2.4-4.3-1C20-31 14.8-27.4 10.6-23.2z", "M28.6-13C29.6-19.5 29.4-26 28.2-31.6C23.6-28.6 19.4-25.4 15.6-21.6z", "M26.6-16C27.4-20.6 27.2-25 26.4-28.6", "rotate(28 21 -16) translate(1 3.5)"]];
// một vệt vằn: hình lá thon hai đầu, như một nét cọ ngắn
const mark = (x1, y1, x2, y2, w, f = CAT.gin2) => {
  const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, l = Math.hypot(x2 - x1, y2 - y1) || 1, nx = -(y2 - y1) / l * w, ny = (x2 - x1) / l * w, r = (v) => Math.round(v * 10) / 10;
  return `<path d="M${r(x1)} ${r(y1)}Q${r(mx + nx)} ${r(my + ny)} ${r(x2)} ${r(y2)}Q${r(mx - nx)} ${r(my - ny)} ${r(x1)} ${r(y1)}z" fill="${f}"/>`;
};
const HEAD_MARKS = mark(0, -26, 0, -19.4, 2.5) + mark(-6.8, -25, -5.9, -18.6, 2.4) + mark(6.8, -25, 5.9, -18.6, 2.4)
  + mark(-35, -2.6, -26.4, -1, 2.3) + mark(-34, -9.2, -27, -7.2, 2.1) + mark(35, -2.6, 26.4, -1, 2.3) + mark(34, -9.2, 27, -7.2, 2.1);
// nét mặt (vẽ nét chuẩn, không bẻ run, để mắt và miệng luôn cân)
function catFaceParts(mood) {
  const C = CAT, E = ln(1.9, C.ink);
  const eye = (x, y = 2.6) => `<g class="cat-eye"><ellipse cx="${x}" cy="${y}" rx="2.8" ry="3.6" fill="${C.ink}"/><circle cx="${x - .9}" cy="${y - 1.3}" r="1" fill="#fff"/></g>`;
  const nose = `<path fill="${C.nose}" stroke="${C.line}" stroke-width=".8" stroke-linejoin="round" d="M-1.9 8.8q1.9-.9 3.8 0-.6 2.1-1.9 2.5-1.3-.4-1.9-2.5z"/>`;
  const mouth = `<path ${ln(1.4)} d="M0 11.3c-.3 2.5-3.8 3.1-4.9.9M0 11.3c.3 2.5 3.8 3.1 4.9.9"/>`;
  if (mood === "happy") return `<path ${E} d="M-18.2 4.6q4.2-6.4 8.4 0M9.8 4.6q4.2-6.4 8.4 0"/>${nose}<path fill="${C.nose}" stroke="${C.line}" stroke-width="1.1" stroke-linejoin="round" d="M-2.7 13q2.7 5 5.4 0z"/>${mouth}`;
  if (mood === "sleep") return `<path ${E} d="M-18.2 1.8q4.2 5 8.4 0M9.8 1.8q4.2 5 8.4 0"/>${nose}${mouth}`;
  if (mood === "gossip") return `<path ${ln(1.7, C.ink)} d="M-18.8 .5h9.6M9.2 .5h9.6"/><path fill="${C.ink}" d="M-16.4 1.2a3.6 4.3 0 0 0 7.2 0zM11.6 1.2a3.6 4.3 0 0 0 7.2 0z"/>${nose}<path ${ln(1.4)} d="M0 11.3c-.3 2.4-3.5 3-4.7 1M0 11.3c.5 2.9 4.5 2.9 5.9-.7"/>`;
  if (mood === "sad") return `<path ${ln(1.4)} d="M-19.6-4.4l8-3M19.6-4.4l-8-3"/>${eye(-14, 3)}${eye(14, 3)}${nose}<path ${ln(1.4)} d="M-3.4 14.6q3.4-3 6.8 0"/><path fill="#fff" stroke="${C.line}" stroke-width="1" stroke-linejoin="round" d="M-22 8.4c1.7 2.6 2.6 3.9 2.6 5.2a2.6 2.6 0 0 1-5.2 0c0-1.3.9-2.6 2.6-5.2z"/>`;
  if (mood === "study") return `<g fill="#fff" opacity=".5"><circle cx="-14" cy="2.8" r="8.6"/><circle cx="14" cy="2.8" r="8.6"/></g>${eye(-14, 4)}${eye(14, 4)}${nose}${mouth}<g ${ln(1.25)}><circle cx="-14" cy="2.8" r="8.6"/><circle cx="14" cy="2.8" r="8.6"/><path fill="none" d="M-5.6 1.6q5.6-2.8 11.2 0M-22.4 1.4l-9.6-2.6M22.4 1.4l9.6-2.6"/></g>`;
  return `${eye(-14)}${eye(14)}${nose}${mouth}`;
}
function catHead(mood, n) {
  const C = CAT, sad = mood === "sad", k = ln(), kf = k.replace('fill="none" ', "");
  const ear = (i) => `<g${sad ? ` transform="${EARS[i][3]}"` : ""}><path d="${EARS[i][0]}" fill="${C.gin}" ${kf}/><path d="${EARS[i][1]}" fill="${C.ear}"/><path d="${EARS[i][2]}" ${ln(1.2, C.ear2)}/></g>`;
  return `${ear(0)}${ear(1)}<path d="${HEAD}" fill="${C.fur}"/>
<g clip-path="url(#cth${n})"><path d="${CAP}" fill="${C.gin}"/>${HEAD_MARKS}<path d="${HEAD}" fill="url(#csh${n})"/>
<ellipse cx="-22.5" cy="12" rx="6" ry="3.6" fill="url(#cbl${n})"/><ellipse cx="22.5" cy="12" rx="6" ry="3.6" fill="url(#cbl${n})"/></g>
<path d="${HEAD_LO}" ${k}/><path d="${HEAD_TOP}" ${k}/>
<path class="cat-fine" d="M-27.6 7.4l-11.4-2.8M-28.6 10.8l-12.4.4M-27.6 14l-11 3.4M27.6 7.4l11.4-2.8M28.6 10.8l12.4.4M27.6 14l11 3.4" ${ln(.9)} opacity=".55"/>
${catFaceParts(mood)}`;
}
const catDefs = (n, body) => `<defs><clipPath id="cth${n}"><path d="${HEAD}"/></clipPath><clipPath id="ctb${n}"><path d="${body}"/></clipPath>
<radialGradient id="csh${n}" cx=".32" cy=".2" r=".95"><stop offset=".62" stop-color="${CAT.shade}" stop-opacity="0"/><stop offset="1" stop-color="${CAT.shade}" stop-opacity=".26"/></radialGradient>
<radialGradient id="cbl${n}"><stop offset="0" stop-color="${CAT.blush}" stop-opacity=".8"/><stop offset="1" stop-color="${CAT.blush}" stop-opacity="0"/></radialGradient>
<radialGradient id="cgr${n}"><stop offset="0" stop-color="${CAT.line}" stop-opacity=".26"/><stop offset="1" stop-color="${CAT.line}" stop-opacity="0"/></radialGradient></defs>`;
// cái đuôi: một nét dày màu lông có viền, thêm các khoanh vằn (khoanh đầu tiên bắt đầu ở `band` phần trăm chiều dài, có `count` khoanh)
const tailBands = (d, w, band, count) => `<path d="${d}" pathLength="100" fill="none" stroke="${CAT.gin2}" stroke-width="${w}" stroke-dasharray="0 ${band} ${"5.5 11 ".repeat(count - 1)}5.5 200"/>`;
const catTail = (d, w = 11.5, wag = false, band = 22, count = 5) => `<g class="cat-tail${wag ? " wag" : ""}"><path d="${d}" fill="none" stroke="${CAT.line}" stroke-width="${w + 3.1}" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${CAT.gin}" stroke-width="${w}" stroke-linecap="round"/>${tailBands(d, w, band, count)}</g>`;
// phần đuôi vòng ra phía trước thân (từ `from` phần trăm chiều dài trở đi): vẽ đè lên thân, còn gốc đuôi ở lớp dưới thì khuất sau mông.
// Lớp màu lông bắt đầu sớm hơn lớp viền một chút để chỗ nối không lộ vệt nâu.
const catTailFront = (d, w = 11.5, from = 26, band = 30, count = 4) => `<g class="cat-tail">${[[CAT.line, w + 3.1, from], [CAT.gin, w, from - 1.5]].map(([c, sw, f]) => `<path d="${d}" pathLength="100" fill="none" stroke="${c}" stroke-width="${sw}" stroke-dasharray="${100 - f} 100" stroke-dashoffset="${-f}"/><path d="${d}" pathLength="100" fill="none" stroke="${c}" stroke-width="${sw}" stroke-linecap="round" stroke-dasharray="20 100" stroke-dashoffset="-80"/>`).join("")}${tailBands(d, w, band, count)}</g>`;
// cái chân giơ lên: gốc cắt phẳng, không viền, để liền với ngực; đầu bàn chân bo tròn
const catArm = (d, w = 12.5) => [[CAT.line, w + 3.1, ' pathLength="100" stroke-dasharray="97 100" stroke-dashoffset="-3"'], [CAT.fur, w, ""]].map(([c, sw, cut]) => `<path d="${d}"${cut} fill="none" stroke="${c}" stroke-width="${sw}"/><path d="${d}" pathLength="100" fill="none" stroke="${c}" stroke-width="${sw}" stroke-linecap="round" stroke-dasharray="45 100" stroke-dashoffset="-55"/>`).join("");
const paw = (x, y, rx = 9.6, ry = 5.5) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${CAT.fur}" ${ln().replace('fill="none" ', "")}/>`;
const toes = (x, y = 184.6) => `<path d="M${x - 3.6} ${y}v2.8M${x + .6} ${y + .3}v2.8" ${ln(1.1)}/>`;

// ---------- dáng ngồi nghiêng ba phần tư: ngực và chân trước trắng, lưng và đùi vàng cam có vằn, đuôi cong lên ----------
const SIT = "M66 94C59.5 101 56.5 109 56.4 116l-3 1.7 3.5 2-2.5 2.5 3.6 1.7C57.6 132 59 139 60.5 146C62.5 158 63.5 170 63 181l5 6H140C147 187 153 176 152 160C151 138 136 110 112 94z";
const SIT_UP = "M66 94C58 103 56 120 60.5 132C64 142 77 148 79 160V187H140C147 187 153 176 152 160C151 138 136 110 112 94z";
function catSit(mood, n, o) {
  const C = CAT, k = ln(), kf = k.replace('fill="none" ', ""), up = mood === "happy" || mood === "gossip", B = up ? SIT_UP : SIT;
  const far = `<path d="M95 141C94 155 93.5 169 94 181" ${k}/>${paw(86.5, 183.4, 9, 5.4)}${toes(85.5)}`;
  const near = up ? "" : `<path d="M79 150C78.5 162 78.5 172 79 181" ${k}/>${paw(70.5, 183.6)}${toes(69.5)}`;
  const hind = `<path d="M108.5 183C100.5 165 110 147 127 142.5C138 140 147 146 151 155" ${ln(1.4)}/>${paw(116, 183.8, 10, 5.3)}${toes(114.5)}`;
  const tail = mood === "sad" ? "M146 182C160 190 176 190 187 184" : "M146 181C164 190 186 184 186 164C186 150 172 145 165 153";
  const head = { idle: "translate(86 76) rotate(-3)", happy: "translate(87 75) rotate(-6)", gossip: "translate(87 77) rotate(4)", sad: "translate(85 83) rotate(5)" }[mood] || "translate(86 76)";
  let arm = "", prop = "", extra = "";
  if (mood === "happy") { // giơ một chân lên vẫy, khoe đệm thịt hồng
    arm = `${catArm("M78 137C67 135 54 127 48 113C45 105 42.5 96 41 88")}<g transform="translate(41 88) rotate(-10)" fill="${C.ear}"><ellipse cx="0" cy="1.8" rx="3.3" ry="2.6"/><circle cx="-3.7" cy="-2.5" r="1.45"/><circle cx="0" cy="-4.1" r="1.45"/><circle cx="3.7" cy="-2.5" r="1.45"/></g>`;
    extra = `<g class="cat-hearts">${heartAt(160, 52, 1.1)}${heartAt(22, 52, .78)}${sparkAt(172, 92, .8)}${sparkAt(136, 40, .55)}</g>`;
  }
  if (mood === "gossip") { // đưa chân lên che miệng cười, mắt liếc ngang; tách trà nóng để bên cạnh
    arm = `${catArm("M74 137C63 130 60 112 77 99")}<path d="M82.2 97.6l-2.2 1.7M79.7 94.3l-2.2 1.7" ${ln(1.1)}/>`;
    prop = `<g class="cat-steam" ${ln(1.3)} opacity=".65"><path d="M27 163q-3-3 0-6t0-6"/><path d="M36 164q-3.4-4 0-8t0-8"/></g>
<ellipse cx="31.5" cy="186.4" rx="16" ry="3.3" fill="${C.cream}" ${kf}/><path d="M43 173c6.5-1 7 8.5-.6 9" ${k}/><path d="M20 169h23v7.5a11.5 10 0 0 1-23 0z" fill="${C.butter}" ${kf}/>
<path transform="translate(31.5 176.5) scale(.32) translate(-12 -13.6)" d="${HEART}" fill="${C.nose}"/>`;
  }
  return `${catDefs(n, B)}<ellipse cx="108" cy="189" rx="62" ry="6.5" fill="url(#cgr${n})"/>
${catTail(tail, 11.5, mood !== "sad")}
<path d="${B}" fill="${C.fur}"/><g clip-path="url(#ctb${n})"><path d="M101 86C107 97 110 108 107.5 119C105.5 128 103.5 137 103.5 146C103 160 104.5 176 108 192H170V84z" fill="${C.gin}"/>
${mark(153, 142, 140, 146.5, 3.6)}${mark(146, 123.5, 133.5, 129, 3.6)}${mark(133, 107, 122.5, 114, 3.4)}${mark(140, 153, 131, 160, 3)}${mark(129, 147, 121.5, 155, 2.8)}
<ellipse cx="87" cy="101" rx="26" ry="7.5" fill="${C.shade}" opacity=".13"/><path d="${B}" fill="url(#csh${n})"/></g><path d="${B}" ${k}/>
${hind}${far}${near}
<g class="cat-head" transform="${head}">${catHead(mood, n)}</g>${arm}${prop}${extra}`;
}

// ---------- dáng nằm: thân là một ụ tròn, lưng vàng cam vằn, bụng trắng, đuôi vòng ra phía trước; ngủ thì gối đầu lên chân, học thì ngẩng đầu đọc vở ----------
const LIE = "M38 187C26 178 30 152 54 138C80 123 132 120 157 137C176 150 178 176 162 187z";
const TAIL_LIE = "M162 152C176 152 187 162 186 174C185 186 172 193 156 193C138 193 122 190 108 188.5";
function catLie(mood, n, o) {
  const C = CAT, k = ln(), kf = k.replace('fill="none" ', ""), study = mood === "study";
  const book = study ? `<path d="M4 183.5q22-7 44-1 22-6 44 1v13q-22-7-44-1-22-6-44 1z" fill="${C.pot2}" ${kf}/><path d="M7 180.5q20.5-6.5 41-.5 20.5-6 41 .5v12.5q-20.5-6.5-41-.5-20.5-6-41 .5z" fill="${C.paper}" ${kf}/><path d="M48 180v12.5" ${k}/>
<path d="M14 185q13-3.4 27-.6M14 189.6q13-3.4 27-.6M55 184.4q14-3 27 .6M55 189q14-3 27 .6" ${ln(1)} opacity=".45"/>` : "";
  const paws = study ? `${paw(36, 180.5, 9, 5.2)}${toes(35, 181.4)}${paw(62, 181, 9, 5.2)}${toes(61, 182)}` : `${paw(46, 184.2)}${toes(44, 185)}${paw(69, 185.2)}${toes(67.4, 186)}`;
  return `${catDefs(n, LIE)}<ellipse cx="102" cy="190" rx="76" ry="6.5" fill="url(#cgr${n})"/>
${catTail(TAIL_LIE, 11.5, false, 30, 4)}<path d="${LIE}" fill="${C.fur}"/><g clip-path="url(#ctb${n})"><path d="M20 152C40 154 58 146 80 149C96 151 104 158 118 157C128 156.4 134 150 146 151C160 152 172 160 186 172V100H20z" fill="${C.gin}"/>
${mark(101, 124, 100, 137, 3.8)}${mark(117, 123.5, 117, 137, 3.8)}${mark(133, 126, 134, 139, 3.8)}${mark(149, 131, 151, 143, 3.6)}${mark(167, 143, 159, 151, 3.2)}
<path d="${LIE}" fill="url(#csh${n})"/></g><path d="${LIE}" ${k}/>
<path d="M134 187C127 170 137 153 156 151" ${ln(1.4)}/>
${book}${catTailFront(TAIL_LIE)}${paws}
<g class="cat-head" transform="${study ? "translate(58 137) rotate(-4)" : "translate(60 157) rotate(-7)"}">${catHead(mood, n)}</g>
${study ? "" : `<g class="cat-zz" fill="${o.zz || C.line}" stroke="${o.zzOut || C.cream}" stroke-width="4" stroke-linejoin="round" paint-order="stroke" font-family="'Nunito', system-ui, sans-serif" font-weight="900" font-style="italic"><text x="100" y="112" font-size="20">z</text><text x="119" y="92" font-size="15">z</text><text x="134" y="76" font-size="11">z</text></g>`}`;
}
// nét mặt: idle (ngồi nhìn), happy (vui, giơ chân), study (đeo kính, nằm đọc vở), sleep (nằm ngủ), gossip (đưa chân che miệng cười, liếc mắt, tách trà), sad (buồn)
const catArt = (mood, n, o = {}) => hand(mood === "sleep" || mood === "study" ? catLie(mood, n, o) : catSit(mood, n, o), 1);
// khung nhìn của từng dáng, dời sao cho hình nằm giữa ô vuông (dáng nằm thấp hơn dáng ngồi, dáng giơ chân lệch trái hơn)
const CAT_BOX = { idle: "20 14", happy: "12 14", gossip: "4 14", sad: "20 14", study: "0 46", sleep: "10 28" };
function catSvg(mood = "idle", o = {}) {
  if (catRaster) return `<svg class="cat cat-${mood} cat-pic ${o.cls || ""}"${catAttr("cat", mood, o)} viewBox="0 0 200 200" aria-hidden="true">${catPic(mood, ++catN, o)}</svg>`;
  if (mood === "five") mood = "happy"; // bản vẽ nét không có dáng đập tay
  return `<svg class="cat cat-${mood} ${o.cls || ""}" viewBox="${CAT_BOX[mood] || "20 14"} 200 200" aria-hidden="true">${catArt(mood, ++catN, o)}</svg>`;
}
// khuôn mặt nhỏ (ảnh đại diện trong khung chat): chỉ đầu và tai, nét dày hơn để nhìn rõ ở cỡ 24–32px
function catFace(mood = "idle") {
  if (catRaster) { // ảnh đại diện tròn: khuôn mặt mèo trong tranh
    const k = ++catN;
    return `<svg class="cat-face cat-pic"${catAttr("face", mood)} viewBox="0 0 64 64" aria-hidden="true"><defs><clipPath id="cfc${k}"><circle cx="32" cy="32" r="29.4"/></clipPath></defs><circle cx="32" cy="32" r="30" fill="${CAT.butter}"/><g clip-path="url(#cfc${k})">${catImg("face", -1, 0, 66)}</g><circle cx="32" cy="32" r="30" fill="none" stroke="${CAT.line}" stroke-width="2.6"/></svg>`;
  }
  const C = CAT, n = ++catN, S = `stroke="${C.line}" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round"`, E = `fill="none" stroke="${C.ink}" stroke-width="3.2" stroke-linecap="round"`;
  const M = `fill="none" stroke="${C.line}" stroke-width="2.3" stroke-linecap="round"`;
  const eyes = mood === "happy" ? `<path ${E} d="M-19 5q5-7.4 10 0M9 5q5-7.4 10 0"/>`
    : mood === "gossip" ? `<path ${E} d="M-19.5 .4h10.6M8.9 .4h10.6"/><path fill="${C.ink}" d="M-17 1.6a4.2 5 0 0 0 8.4 0zM11.4 1.6a4.2 5 0 0 0 8.4 0z"/>`
    : `<ellipse cx="-14" cy="2.8" rx="3.8" ry="4.7" fill="${C.ink}"/><ellipse cx="14" cy="2.8" rx="3.8" ry="4.7" fill="${C.ink}"/>`;
  const mouth = mood === "gossip" ? `<path ${M} d="M0 12.6c-.4 3-4.4 3.8-5.8 1.2M0 12.6c.7 3.6 5.6 3.6 7.2-1"/>` : `<path ${M} d="M0 12.6c-.4 3-4.6 3.8-6 1M0 12.6c.4 3 4.6 3.8 6 1"/>`;
  return `<svg class="cat-face" viewBox="-43 -41 86 69" aria-hidden="true"><defs><clipPath id="cth${n}"><path d="${HEAD}"/></clipPath></defs>
<path d="${EARS[0][0]}" fill="${C.gin}" ${S}/><path d="${EARS[1][0]}" fill="${C.gin}" ${S}/><path d="${EARS[0][1]}" fill="${C.ear}"/><path d="${EARS[1][1]}" fill="${C.ear}"/>
<path d="${HEAD}" fill="${C.fur}" ${S}/><g clip-path="url(#cth${n})"><path d="${CAP}" fill="${C.gin}"/><ellipse cx="-22.5" cy="12.5" rx="5.4" ry="3.4" fill="${C.blush}" opacity=".6"/><ellipse cx="22.5" cy="12.5" rx="5.4" ry="3.4" fill="${C.blush}" opacity=".6"/></g>
<path d="${HEAD}" fill="none" ${S}/>${eyes}${mouth}<path d="M-2.8 8.6q2.8-1.4 5.6 0-.9 3.2-2.8 3.8-1.9-.6-2.8-3.8z" fill="${C.nose}"/></svg>`;
}
// ---------- phòng mèo ở màn Hôm nay (theo ảnh mẫu): tường gạch hồng đào, dải tường kem có cửa vòm, hàng rào gỗ, bãi cỏ; trụ cào móng, chậu cây, bát ăn, biển gỗ, dải ruy băng vàng ghi tên mèo ----------
const ROOM = { wall: "#f8d8bf", brick: "#fdebde", corn: "#fbe7d6", base: "#eec3a8", low: "#fbf6ea", door: "#f8d9bd", tuft: "#f3dc8e", rail: "#d9b9a7", fence: "#ead2c5", plank: "#d8b8a7", lawn: "#dde08e", lawnHi: "#e9ecab", blade: "#bcc566",
  tree: "#fce4b9", tree2: "#f3d29f", hole: "#d7b085", bowl: "#e78981", bowl2: "#f4aaa1", potp: "#f7b7ac", potp2: "#fbd0c8", leaf: "#8fc083", leaf2: "#a9cf96", rib: "#fbdf73", rib2: "#fdeea8", ribk: "#d6a531", ribt: "#6b4a12",
  sign: "#fffaf2", signk: "#8a6450", ln: "#9a7059", coral: "#f0766b", plum: "#4b2f52", wire: "#7a5560", note: "#f4a79c" };
const leafAt = (x, y, l, deg, w, f, k = CAT.line) => `<path transform="translate(${x} ${y}) rotate(${deg})" d="M0 0C${w} ${-l * .3} ${w} ${-l * .78} 0 ${-l}C${-w} ${-l * .78} ${-w} ${-l * .3} 0 0z" fill="${f}" stroke="${k}" stroke-width="1.05" stroke-linejoin="round"/>`;
const flowerAt = (x, y, r, f) => `<g transform="translate(${x} ${y})">${[0, 72, 144, 216, 288].map((a) => `<circle cx="${(r * Math.sin(a * Math.PI / 180)).toFixed(1)}" cy="${(-r * Math.cos(a * Math.PI / 180)).toFixed(1)}" r="${(r * .74).toFixed(1)}" fill="${f}"/>`).join("")}<circle r="${(r * .5).toFixed(1)}" fill="${CAT.gold}"/></g>`;
// bong bóng bầu dục có hình bên trong, như các bong bóng trong ảnh mẫu, mấu nhọn ở đáy chỉ xuống đầu mèo; nhóm ngoài giữ vị trí, nhóm trong mới nhún nhảy (hoạt hình CSS dùng transform sẽ đè lên thuộc tính transform của chính phần tử đó)
const sceneBubble = (x, y, inner) => `<g transform="translate(${x} ${y})"><g class="scene-bub"><path d="M22 0a22 15.5 0 0 1 5.6 30.5L24.4 38l-3.6-7A22 15.5 0 0 1 22 0z" fill="#fffdfb" stroke="${CAT.line}" stroke-width="1.5" stroke-linejoin="round"/><g transform="translate(2 .9)">${inner}</g></g></g>`;
const BUB_BOOK = `<path d="M9 8.4c3.8-1.5 7.6-1.2 11 .8 3.4-2 7.2-2.3 11-.8v11.4c-3.8-1.5-7.6-1.2-11 .8-3.4-2-7.2-2.3-11-.8z" fill="${ROOM.rib}" stroke="${CAT.line}" stroke-width="1.2" stroke-linejoin="round"/><path d="M20 9.2v11.4" fill="none" stroke="${CAT.line}" stroke-width="1.1" stroke-linecap="round"/><path d="M12 12.4c1.8-.5 3.6-.4 5.2.2M12 15.6c1.8-.5 3.6-.4 5.2.2M22.8 12.6c1.6-.6 3.4-.7 5.2-.2M22.8 15.8c1.6-.6 3.4-.7 5.2-.2" fill="none" stroke="${CAT.line}" stroke-width=".9" stroke-linecap="round" opacity=".5"/>`;
function sceneSvg(mood = "idle", o = {}) {
  const n = ++catN, C = CAT, R = ROOM, night = mood === "sleep", happy = mood === "happy";
  const L = ln(1.3, R.ln), F = L.replace('fill="none" ', ""), T = ln(1, R.ln), TF = T.replace('fill="none" ', "");
  const box = (x, y, w, h) => `M${x} ${y}h${w}v${h}h${-w}z`;
  const DOOR = "M258 148V131a18 18 0 0 1 36 0v17z";
  const defs = `<defs><radialGradient id="glw${n}"><stop offset="0" stop-color="#ffe08a" stop-opacity=".9"/><stop offset="1" stop-color="#ffe08a" stop-opacity="0"/></radialGradient></defs>`;
  // tường gạch hồng đào: gạch to xếp so le, mạch vữa sáng hơn tường; gờ kem sát trần, len chân tường
  let joints = "";
  [[10, 33.5, 40], [33.5, 57, 4], [57, 80.5, 40], [80.5, 104, 4]].forEach(([y1, y2, x0]) => { for (let x = x0; x < 366; x += 72) joints += `M${x} ${y1}V${y2}`; });
  const wall = `<path d="${box(-6, -6, 372, 112)}" fill="${R.wall}"/><path d="M-6 33.5h372M-6 57h372M-6 80.5h372${joints}" ${ln(1.5, R.brick)}/>
<path d="${box(-6, -6, 372, 16)}" fill="${R.corn}"/><path d="M-6 10h372" ${T} opacity=".5"/><path d="${box(-6, 104, 372, 6)}" fill="${R.base}"/><path d="M-6 104h372M-6 110h372" ${T} opacity=".4"/>`;
  // dải tường kem phía dưới: cửa vòm ốp gạch, vài khóm cỏ vàng mọc sát chân tường
  const low = `<path d="${box(-6, 110, 372, 39)}" fill="${R.low}"/><path d="${DOOR}" fill="${R.door}" ${F}/><path d="M259 138h34M260.5 128h31M276 113.5v14.5M267 128v10M285 128v10M276 138v10" ${ln(1.3, R.brick)}/>
<path d="M36 148.5c.6-3.6 1.6-6 3-8.5 1 2.8 1.4 5.4 1.6 8.5zM42 148.5c1-3 2.6-5 4.6-6.4-.6 2.4-.8 4.4-.6 6.4zM196 148.5c.6-3.2 1.6-5.4 3-7.6 1 2.6 1.4 4.8 1.6 7.6zM226 148.5c.8-2.6 2-4.4 3.6-5.8-.4 2.2-.4 4-.2 5.8z" fill="${R.tuft}"/>`;
  // bãi cỏ và hàng rào gỗ chạy ngang
  let planks = "";
  for (let x = 12; x < 366; x += 19) planks += `M${x} 154v11`;
  const yard = `<path d="${box(-6, 165.5, 372, 42)}" fill="${R.lawn}"/><path d="${box(-6, 165.5, 372, 3.5)}" fill="${R.lawnHi}"/>
<path d="${box(-6, 148, 372, 5.5)}" fill="${R.rail}"/><path d="${box(-6, 153.5, 372, 12)}" fill="${R.fence}"/><path d="${planks}" ${ln(1.1, R.plank)}/><path d="M-6 148h372M-6 153.5h372M-6 165.5h372" ${T} opacity=".45"/>
<path d="${box(44, 165.5, 7, 4.5)}" fill="${R.rail}" ${TF}/><path d="${box(300, 165.5, 7, 4.5)}" fill="${R.rail}" ${TF}/>
<path d="M22 182l1.8-4.5 1.7 4.5M112 193l1.8-4.5 1.7 4.5M296 182l1.8-4.5 1.7 4.5M346 194l1.8-4.5 1.7 4.5M252 191l1.8-4.5 1.7 4.5M52 196l1.8-4.5 1.7 4.5" ${ln(1.2, R.blade)}/>
${flowerAt(34, 190, 2.2, "#fffaf2")}${flowerAt(284, 192, 2.2, "#fffaf2")}${flowerAt(342, 181, 1.9, "#fbc9bf")}`;
  // trụ cào móng có ổ nằm (bên trái), chậu cây trên kệ (góc phải), biển gỗ hình ngôi nhà, bát ăn đỏ
  const tree = `<path d="${box(33, 37, 10, 45)}" fill="${R.tree2}" ${F}/><path d="M33.5 43h9M33.5 48h9M33.5 53h9M33.5 67h9M33.5 72h9M33.5 77h9" ${ln(1, R.hole)}/>
<path d="M15 27h46c0 6.5-5 11-11 11H26c-6 0-11-4.5-11-11z" fill="${R.tree}" ${F}/><path d="M21.5 29c2 3.5 5 5 8.5 5h16c3.5 0 6.5-1.5 8.5-5" ${ln(1.1, R.hole)}/>
<path d="M20 56h36a3 3 0 0 1 0 6H20a3 3 0 0 1 0-6z" fill="${R.tree}" ${F}/>
<path d="M17 80h42a3 3 0 0 1 3 3v21H14V83a3 3 0 0 1 3-3z" fill="${R.tree}" ${F}/><ellipse cx="38" cy="92.5" rx="9.5" ry="7" fill="${R.hole}"/>`;
  const plant = `${[[-58, 15], [-30, 20], [-4, 23], [22, 20], [50, 15]].map(([a, l], i) => leafAt(334, 27, l, a, 4.6, i % 2 ? R.leaf2 : R.leaf, R.ln)).join("")}
<path d="M324 30h20l-2.6 13h-14.8z" fill="${R.potp}" ${F}/><path d="${box(322, 26, 24, 5)}" fill="${R.potp2}" ${F}/><path d="${box(315, 43, 38, 4)}" fill="${R.base}" ${F}/>`;
  const sign = `<path d="${box(323, 162, 6, 31)}" fill="${R.rail}" ${F}/><path d="M309 140h34a3 3 0 0 1 3 3v17a3 3 0 0 1-3 3h-34a3 3 0 0 1-3-3v-17a3 3 0 0 1 3-3z" fill="${R.sign}" stroke="${R.signk}" stroke-width="1.8" stroke-linejoin="round"/>
<path d="M318.5 152l7.5-6.2 7.5 6.2M321 151v6.5h10V151" fill="none" stroke="${R.coral}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>`;
  const bowl = `<path d="M61 163.5c.5 5.5 4 8.5 8.5 8.5h12c4.5 0 8-3 8.5-8.5z" fill="${R.bowl}" ${F}/><ellipse cx="75.5" cy="163.5" rx="14.5" ry="3.3" fill="${R.bowl2}" stroke="${R.ln}" stroke-width="1.2"/>`;
  // dải ruy băng vàng thò ra từ mép phải, đuôi cắt chữ V: tên mèo
  const ribbon = `<path d="M366 57H272l7.5 9.5-7.5 9.5h94z" fill="${R.rib}" stroke="${R.ribk}" stroke-width="1.3" stroke-linejoin="round"/><path d="M366 60.5h-84.5" ${ln(1.8, R.rib2)}/>
<path transform="translate(291 66.8) scale(.44) translate(-12 -13.6)" d="${HEART}" fill="${R.coral}"/>
<text x="299" y="70.6" font-family="'Nunito', system-ui, sans-serif" font-weight="900" font-size="10.5" fill="${R.ribt}">Mèo Tám</text>`;
  // đồ vật cạnh mèo đổi theo tình hình: chưa học thì cuốn vở gấp với cây bút chì, đang học thì cây bút chì cạnh cuốn vở mèo đang gục lên
  const pencil = (x, y, deg) => `<g transform="translate(${x} ${y}) rotate(${deg})"><path d="M0-1.9h20l5.5 1.9-5.5 1.9H0z" fill="${C.gold}" stroke="${C.line}" stroke-width="1.2" stroke-linejoin="round"/><path d="M20-1.9v3.8" fill="none" stroke="${C.line}" stroke-width="1"/><path d="M0-1.9h3.6v3.8H0z" fill="${C.ear}" stroke="${C.line}" stroke-width="1.2" stroke-linejoin="round"/></g>`;
  const prop = mood === "study" ? pencil(92, 170, -14)
    : mood === "idle" ? `<path d="M112 163l27-4.5 3.5 9-27 4.5z" fill="${R.note}" ${F}/><path d="M115.5 172l27-4.5.8 2.2-27 4.5z" fill="${C.paper}" ${TF}/>${pencil(122, 180, -7)}` : "";
  // đêm: cả phòng phủ màu tím mận, dây đèn nháy trên tường, cửa vòm sáng đèn, đèn lồng và tấm đệm cho mèo ngủ
  const dark = night ? `<path d="${box(-6, -6, 372, 214)}" fill="${R.plum}" opacity=".46"/>
<path d="${DOOR}" fill="#ffe08a" opacity=".95"/><path d="M276 114v34M258.5 131h35" ${ln(2, "#e9b866")}/><circle cx="276" cy="133" r="36" fill="url(#glw${n})" opacity=".5"/>
<path d="M-6 13c34 13 70 13 104 0c34 13 70 13 104 0c34 13 70 13 104 0" ${ln(1.1, R.wire)}/>
${[19.8, 46, 72.2, 123.8, 150, 176.2, 227.8, 254, 280.2].map((x, i) => { const y = i % 3 === 1 ? 24.8 : 22.4; return `<circle cx="${x}" cy="${y}" r="8" fill="url(#glw${n})" opacity=".7"/><circle cx="${x}" cy="${y}" r="2.9" fill="${i % 2 ? "#ffd0c6" : "#fff0b3"}" stroke="${R.wire}" stroke-width=".8"/>`; }).join("")}
${sparkAt(306, 84, .5, "#fff3c9")}${sparkAt(120, 52, .42, "#fff3c9")}${sparkAt(206, 46, .3, "#fff3c9")}
<circle cx="112" cy="161" r="44" fill="url(#glw${n})" opacity=".7"/><path d="M106 147c0-8 12-8 12 0" ${ln(1.4)}/><path d="${box(104, 147, 16, 4)}" fill="${C.wood3}" ${F}/><path d="${box(105.5, 151, 13, 17)}" fill="#fff0b3" ${F}/><path d="${box(103.5, 168, 17, 3.6)}" fill="${C.wood3}" ${F}/><path d="M112 151v17" ${T} opacity=".6"/>
<path d="M128 171c0-9 34-14 78-14s78 5 78 14-34 12-78 12-78-3-78-12z" fill="#fbc9bf" ${F}/><path d="M142 173c16 5 40 6.5 64 6.5s48-1.5 64-6.5" ${ln(1.2)} stroke-dasharray="3 5" opacity=".5"/>` : "";
  const fx = night ? "" : mood === "sad" ? `<g class="scene-fx">${leafAt(252, 74, 10, 52, 3.6, "#eaa65a")}${leafAt(118, 178, 9, 108, 3.2, "#e9b76a")}</g>`
    : `<g class="scene-fx">${sparkAt(96, 46, .62)}${sparkAt(250, 34, .8)}${sparkAt(84, 118, .4)}${mood === "idle" ? heartAt(258, 98, .5) : ""}</g>`;
  const back = wall + low + yard + (happy ? "" : tree) + plant + sign + (happy || night ? "" : bowl) + prop;
  if (catRaster) return `<svg class="scene scene-${night ? "night" : "day"} cat-${mood} cat-pic"${catAttr("scene", mood, o)} viewBox="0 0 360 200" aria-hidden="true">${defs}${catShade(n)}${hand(back, .7)}${ribbon}${hand(dark, .7)}${scenePic(mood, n, o)}${mood === "idle" ? sceneBubble(150, 66, BUB_BOOK) : ""}${happy ? "" : fx}</svg>`;
  const cat = `<g transform="translate(${night ? 116 : mood === "study" ? 118 : 108} ${night ? 13 : 10}) scale(.85)">${catArt(mood, n, o)}</g>`;
  return `<svg class="scene scene-${night ? "night" : "day"} cat-${mood}" viewBox="0 0 360 200" aria-hidden="true">${defs}${hand(back, .7)}${ribbon}${hand(dark, .7)}${cat}${fx}</svg>`;
}
// ---------- Mèo Tám bản ảnh: các dáng có sẵn trong tranh (vươn vai, ngủ, ngủ gục trên vở, được cho ăn bánh, đập tay) ----------
// [rộng, cao] của từng ảnh, để đặt vào hình mà không méo. Ba ảnh f1–f3 là ba khung phim của tranh, giữ nguyên cả viền khung vẽ tay.
const CAT_IMG = { stretch: [385, 552], nap: [592, 394], notebook: [754, 468], treat: [705, 473], f1: [736, 583], f2: [747, 578], f3: [660, 579], face: [200, 200] };
let catRaster = true; // tắt khi có ảnh không tải được: mọi chỗ quay về mèo vẽ nét
const catImg = (name, x, y, w, cls) => { const [iw, ih] = CAT_IMG[name]; return `<image class="cat-img${cls ? " " + cls : ""}" href="cat/${name}.webp" x="${x}" y="${y}" width="${w}" height="${Math.round(w * ih / iw * 10) / 10}"/>`; };
const catAttr = (kind, mood, o) => ` data-catk="${kind}" data-mood="${mood}"${o && Object.keys(o).length ? ` data-o="${esc(JSON.stringify(o))}"` : ""}`;
const catShade = (n) => `<defs><radialGradient id="cgr${n}"><stop offset="0" stop-color="${CAT.ink}" stop-opacity=".28"/><stop offset="1" stop-color="${CAT.ink}" stop-opacity="0"/></radialGradient></defs>`;
const ground = (n, cx, cy, rx, ry = 6, deg = 0) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="url(#cgr${n})"${deg ? ` transform="rotate(${deg} ${cx} ${cy})"` : ""}/>`;
// bong bóng lời thoại nhỏ: ba chấm nhún nhảy (đang tám chuyện) hoặc ba chấm lặng (chờ lâu quá)
const catBubble = (x, y, live) => `<g class="cat-bub" transform="translate(${x} ${y})"><path d="M9 0h32a9 9 0 0 1 9 9v11a9 9 0 0 1-9 9h-3l1.5 8.5-9.5-8.5H9a9 9 0 0 1-9-9V9a9 9 0 0 1 9-9z" fill="${CAT.paper}" stroke="${CAT.line}" stroke-width="1.6" stroke-linejoin="round"/>${[13, 25, 37].map((cx, i) => `<circle${live ? ` class="cat-dot" style="animation-delay:${(i * .18).toFixed(2)}s"` : ""} cx="${cx}" cy="14.5" r="2.7" fill="${live ? ROOM.coral : "#c9a592"}"/>`).join("")}</g>`;
const catZz = (pts, o = {}) => `<g class="cat-zz" fill="${o.zz || CAT.line}" stroke="${o.zzOut || CAT.cream}" stroke-width="4" stroke-linejoin="round" paint-order="stroke" font-family="'Nunito', system-ui, sans-serif" font-weight="900" font-style="italic">${pts.map(([x, y, fs]) => `<text x="${x}" y="${y}" font-size="${fs}">z</text>`).join("")}</g>`;
// một khung phim của tranh, đặt hơi nghiêng như tấm ảnh dán vào sổ, có bóng đổ nhẹ
const catPhoto = (name, w, deg) => { const [iw, ih] = CAT_IMG[name], h = Math.round(w * ih / iw * 10) / 10, x = (200 - w) / 2, y = Math.round((200 - h) / 2 * 10) / 10; return `<g transform="rotate(${deg} 100 100)"><rect x="${x + 2.5}" y="${y + 4}" width="${w}" height="${h}" rx="11" fill="${CAT.line}" opacity=".17"/>${catImg(name, x, y, w)}</g>`; };
// hình mèo đứng riêng trong ô vuông 200×200 (bảng điểm, màn trống, bảng kết quả, màn giờ ngủ…)
function catPic(mood, n, o = {}) {
  if (mood === "happy") return `${catPhoto("f1", 184, -3)}<g class="cat-hearts">${heartAt(172, 30, 1.05)}${heartAt(24, 40, .72)}${sparkAt(184, 170, .8)}${sparkAt(18, 164, .55)}</g>`;
  if (mood === "five") return `${catPhoto("f3", 174, 3)}<g class="cat-hearts">${sparkAt(22, 30, .95)}${sparkAt(184, 172, .7)}${heartAt(178, 30, .8)}</g>`;
  if (mood === "study") return catPhoto("f2", 182, 2);
  if (mood === "sleep" || mood === "sad") return `${catShade(n)}${ground(n, 104, 174, 80, 7)}${catImg("nap", 12, 64, 178, "breathe")}${mood === "sleep" ? catZz([[84, 54, 20], [104, 35, 15], [120, 20, 11]], o) : catBubble(14, 14, false)}`;
  return `${catShade(n)}${ground(n, 100, 181, 58)}${catImg("stretch", 39, 12, 122)}${mood === "gossip" ? catBubble(22, 62, true) : ""}`;
}
// mèo trong bức tranh phòng mèo (360×200): ngày thì vươn vai trên bãi cỏ, đang tập trung thì ngủ gục trên vở, đêm thì ngủ trên đệm, điểm cao thì được cho ăn bánh
function scenePic(mood, n, o = {}) {
  if (mood === "sleep") return `${ground(n, 206, 174, 62, 5)}${catImg("nap", 143, 95, 124, "breathe")}${catZz([[196, 89, 15], [210, 75, 11.5], [221, 64, 9]], o)}`;
  if (mood === "study") return `${ground(n, 196, 174, 82, 6)}${catImg("notebook", 116, 81, 156, "breathe")}`;
  if (mood === "happy") return `${catImg("treat", 0, 54, 217.6)}<g class="cat-hearts">${heartAt(238, 62, 1)}${heartAt(262, 96, .66)}${sparkAt(226, 104, .7)}${sparkAt(256, 40, .5)}</g>`;
  return `${ground(n, 203, 166, 50, 6, -13)}${catImg("stretch", 150, 38, 98)}${mood === "gossip" ? catBubble(104, 95, true) : ""}`;
}
// đổi mọi hình mèo đang hiện sang bản vẽ nét (gọi một lần, khi phát hiện ảnh không tải được)
function catFallback() {
  if (!catRaster) return;
  catRaster = false;
  document.documentElement.dataset.cat = "svg";
  document.querySelectorAll("svg[data-catk]").forEach((el) => {
    const mood = el.dataset.mood; let o = {};
    try { o = JSON.parse(el.dataset.o || "{}"); } catch (e) { o = {}; }
    el.outerHTML = el.dataset.catk === "scene" ? sceneSvg(mood, o) : el.dataset.catk === "face" ? catFace(mood) : catSvg(mood, o);
  });
}
// thử tải cả bộ ảnh ngay lúc mở app (cũng là để lúc đổi dáng ảnh hiện ra tức thì); thiếu một ảnh là chuyển hẳn sang mèo vẽ nét, không để ô trống
(function probeCat() {
  let left = Object.keys(CAT_IMG).length;
  for (const k of Object.keys(CAT_IMG)) {
    const im = new Image();
    im.onload = () => { if (im.naturalWidth < 2) return catFallback(); if (!--left && catRaster) document.documentElement.dataset.cat = "img"; };
    im.onerror = catFallback;
    im.src = `cat/${k}.webp`;
  }
  document.addEventListener("error", (e) => { if (e.target instanceof SVGElement && e.target.classList.contains("cat-img")) catFallback(); }, true);
})();
// nét mặt của mèo ở màn Hôm nay theo tình hình: đang tập trung → học, giờ ngủ → ngủ, điểm cao → vui
function catMood(score) {
  if (state.focus?.endAt) return "study";
  if (liveRule("sleep") || greeting().mood === "sleep") return "sleep";
  return score >= 60 ? "happy" : "idle";
}
function catSays(score, mood) {
  if (mood === "study") return "Đang tập trung nè, cố lên!";
  if (mood === "sleep") return "Khuya rồi, ngủ thôi…";
  if (score >= 100) return "Trọn 100 điểm! Đỉnh quá!";
  if (score >= 60) return `${score} điểm rồi, giỏi ghê!`;
  if (score > 0) return `${score} điểm rồi, thêm chút nữa nha`;
  return "Hôm nay học gì nè?";
}
// 5 trái tim: mỗi tim là 20 điểm, tô đầy dần từ trái sang
const heartsHtml = (score) => `<span class="hearts" aria-hidden="true">${[0, 1, 2, 3, 4].map((i) => heartOne((score - i * 20) / 20)).join("")}</span>`;
// một trái tim tô đầy theo tỉ lệ 0–1 (dùng cho 5 tim điểm hôm nay và khung phim tuần)
function heartOne(p) {
  const w = Math.round(clamp(p, 0, 1) * 100), g = `<svg viewBox="0 0 24 24"><path d="${HEART}"/></svg>`;
  return `<span class="heart">${g}${w > 0 ? `<span class="heart-on" style="width:${w}%">${g}</span>` : ""}</span>`;
}
