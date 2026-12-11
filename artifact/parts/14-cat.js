// ================= Mèo Tám và góc hiên gỗ =================
// Mèo Tám là con mèo trắng cam cắt nguyên từ bức tranh mẫu của người dùng (mỗi dáng một ảnh trong thư mục cat/, xuất bản kèm trang, không nằm trong kho mã).
// Góc hiên gỗ phía sau do app tự vẽ bằng nét. Bộ mèo vẽ nét bên dưới chỉ còn là phương án dự phòng khi ảnh không tải được.
const CAT = { line: "#7d5139", fur: "#fffaf0", shade: "#c98a50", gin: "#f6c283", gin2: "#e6a462", ear: "#f7b5aa", ear2: "#ea968e", ink: "#4b3024", nose: "#ee8f8a", blush: "#f5a297",
  gold: "#f9cd5e", gold2: "#fde39a", wood: "#e6bb89", wood2: "#d19f6b", wood3: "#bd8956", leaf: "#a9c98b", leaf2: "#88b06e", leaf3: "#c9dfa6", pot: "#de9569", pot2: "#e9ab82", cream: "#fff8e3", butter: "#fbe2a0", paper: "#fffdf4" };
let catN = 0;
const ln = (w = 1.55, c = CAT.line) => `fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"`;
const HEART = "M12 20.5s-8-4.8-8-10.7A4.6 4.6 0 0 1 12 7a4.6 4.6 0 0 1 8 2.8c0 5.9-8 10.7-8 10.7z";
const SPARK = "M0-7C.9-1.9 1.9-.9 7 0 1.9.9.9 1.9 0 7-.9 1.9-1.9.9-7 0-1.9-.9-.9-1.9 0-7z";
const heartAt = (x, y, s, o = 1) => `<g transform="translate(${x} ${y}) scale(${s}) translate(-12 -13.6)" opacity="${o}"><path d="${HEART}" fill="${CAT.gold}"/><path d="M8.6 9.2a2.6 2.6 0 0 1 2.6 1.2" fill="none" stroke="#fff" stroke-width="1.5" stroke-linecap="round" opacity=".85"/></g>`;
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
// ---------- góc hiên gỗ ở màn Hôm nay: tường kem, cửa sổ, lan can có chậu cây, cột gỗ, khoảng vườn; mèo ngồi giữa sàn ----------
const leafAt = (x, y, l, deg, w, f) => `<path transform="translate(${x} ${y}) rotate(${deg})" d="M0 0C${w} ${-l * .3} ${w} ${-l * .78} 0 ${-l}C${-w} ${-l * .78} ${-w} ${-l * .3} 0 0z" fill="${f}" stroke="${CAT.line}" stroke-width="1.05" stroke-linejoin="round"/>`;
const flowerAt = (x, y, r, f) => `<g transform="translate(${x} ${y})">${[0, 72, 144, 216, 288].map((a) => `<circle cx="${(r * Math.sin(a * Math.PI / 180)).toFixed(1)}" cy="${(-r * Math.cos(a * Math.PI / 180)).toFixed(1)}" r="${(r * .74).toFixed(1)}" fill="${f}"/>`).join("")}<circle r="${(r * .5).toFixed(1)}" fill="${CAT.gold}"/></g>`;
function sceneSvg(mood = "idle", o = {}) {
  const n = ++catN, C = CAT, night = mood === "sleep", L = ln(1.4), F = L.replace('fill="none" ', ""), T = ln(1.05), TF = T.replace('fill="none" ', "");
  const box = (x, y, w, h) => `M${x} ${y}h${w}v${h}h${-w}z`;
  const defs = `<defs><linearGradient id="sky${n}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fdf8e6"/><stop offset="1" stop-color="#fbeec4"/></linearGradient>
<radialGradient id="glw${n}"><stop offset="0" stop-color="#ffd978" stop-opacity=".85"/><stop offset="1" stop-color="#ffd978" stop-opacity="0"/></radialGradient>
<linearGradient id="bem${n}" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>`;
  // khoảng vườn bên phải: trời nắng nhạt, hàng rào, tán cây, bụi cây
  const garden = `<path d="${box(290, -6, 78, 150)}" fill="url(#sky${n})"/>
<path d="M290 106c5-8 15-9 21-3 6-8 18-8 24-1 7-6 18-5 25 3l8 2v31h-78z" fill="${C.leaf3}"/>
<path d="${box(290, 114, 78, 24)}" fill="#f0d9ad"/><path d="M290 114h78M300 114v24M311 114v24M322 114v24M333 114v24M344 114v24M355 114v24" ${T} opacity=".5"/>
<path d="M337 138c0-20-4-38-1-56 2-11 6-21 12-30l6 3c-6 9-9 17-10.5 27-2 16 1 34 2 56z" fill="#cfa174" ${TF}/>
<path d="M296 10c-9 9-10 28-1 36 3 10 15 15 25 10 7 8 21 8 28 0 5 2 12 1 20-1V10z" fill="${C.leaf}"/>
<path d="M303 31c4-6 12-7 17-2M327 41c5-5 12-5 17 0M309 47c3-3 8-3 11 0" ${ln(5, C.leaf3)}/>
<path d="M295 46c3 10 15 15 25 10 7 8 21 8 28 0 5 2 12 1 20-1" ${ln(1.3, C.leaf2)}/>
<path d="M290 138c-1-9 5-16 12-15 4-7 14-7 18 0 6-2 12 3 12 10v5z" fill="${C.leaf2}"/><path d="M291 127c3-3 7-4 11-4 4-7 14-7 18 0 6-2 12 3 12 10" ${T}/>`;
  // tường nhà: ván ngang, xà gỗ sát mái, cửa sổ có rèm ren
  const wall = `<path d="${box(-6, -6, 300, 150)}" fill="#fbecc9"/><path d="M-6 44h280M-6 62h280M-6 80h280M-6 98h280M-6 116h280" ${ln(1.2, "#ecd3a6")}/>
<path d="${box(-6, 25, 296, 7)}" fill="#e8cc9c" opacity=".55"/><path d="${box(-6, 10, 372, 15)}" fill="${C.wood2}"/><path d="M-6 25h372" ${L}/>
<path d="${box(22, 40, 60, 56)}" fill="${C.wood2}" ${F}/><path d="${box(28, 46, 48, 44)}" fill="${night ? "#ffdf86" : "#fdf6d6"}" ${TF}/>
${night ? "" : `<path d="M28 90V72c10-4 16-12 20-26h28v18c-8 11-18 19-28 26z" fill="#e3ecc4" opacity=".75"/><path d="M33 61l9-10M36 66l12-13" ${ln(2, "#fff")} opacity=".8"/>`}
<path d="M52 46v44M28 68h48" ${ln(3.6, C.wood2)}/><path d="M50.2 46v44M53.8 46v44M28 66.2h48M28 69.8h48" ${ln(1)} opacity=".55"/>
<path d="M28 46h48v5c-3 5-9 5-12 0-3 5-9 5-12 0-3 5-9 5-12 0-3 5-9 5-12 0z" fill="${C.cream}" ${TF}/>
<path d="${box(18, 96, 68, 5.5)}" fill="${C.wood}" ${F}/>`;
  const post = `<path d="${box(274, 10, 16, 128)}" fill="${C.wood}"/><path d="${box(274, 25, 5, 113)}" fill="${C.wood2}" opacity=".5"/><path d="M274 25v113M290 25v113" ${L}/><path d="M281 44v20M285 84v26" ${T} opacity=".6"/>`;
  // sàn hiên: ván gỗ chạy ngang, vệt nắng, mép sàn, bãi cỏ
  const deck = `<path d="${box(-6, 138, 372, 46)}" fill="#edc896"/><path d="M366 150H258l-46 34h154z" fill="#f9e2b6" opacity=".8"/><path d="M-6 138h162l-9 8H-6z" fill="#d6a971" opacity=".5"/>
<path d="M-6 148h372M-6 160h372M-6 173h372M66 138v10M196 148v12M118 160v13M262 160v13M312 138v10M38 173v11M214 173v11" ${ln(1.2, "#d2a06a")}/>
<path d="${box(-6, 184, 372, 9)}" fill="${C.wood2}"/><path d="M-6 138h372M-6 184h372" ${L}/><path d="${box(-6, 193, 372, 14)}" fill="#d3df9f"/><path d="M-6 193h372" ${T} opacity=".6"/><ellipse cx="324" cy="182" rx="21" ry="3.6" fill="${C.wood3}" opacity=".35"/>`;
  // lan can và ba chậu cây đặt trên tay vịn
  const rail = `${[10, 34, 58, 82, 106, 130].map((x) => `<path d="${box(x, 116, 6, 22)}" fill="${C.wood2}" ${TF}/>`).join("")}<path d="${box(-3, 110, 152, 6.5)}" fill="${C.wood}" ${F}/><path d="${box(146, 104, 9, 34)}" fill="${C.wood}" ${F}/><path d="M144 104h13" ${L}/>`;
  const potA = `${[[-52, 19], [-24, 25], [3, 28], [27, 24], [54, 18]].map(([a, l], i) => leafAt(30, 93, l, a, 5.5, i % 2 ? C.leaf2 : C.leaf)).join("")}<path d="M20 96.5h20l-2.5 13.5h-15z" fill="${C.pot}" ${F}/><path d="${box(18, 92, 24, 4.8)}" fill="${C.pot2}" ${F}/>`;
  const potB = `<path d="M64 95c-1-8-4-12-7-16M64 95c1-9 3-14 7-19" ${ln(1.4, C.leaf2)}/>${[[56.5, 78.5], [59.5, 86], [71.5, 75.5], [68.5, 83.5], [63, 89.5]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.6" fill="${C.leaf}" stroke="${C.line}" stroke-width="1.2"/>`).join("")}<path d="M57.5 98h13l-1.6 12h-9.8z" fill="#fff5dc" ${F}/><path d="${box(56, 94.5, 16, 4)}" fill="#fff5dc" ${F}/>`;
  const boxC = `<path d="M92 101c-4-6 0-13 7-13 2-7 11-9 16-4 4-6 13-6 17 0 6-2 12 2 12 9 3 3 2 6 0 8z" fill="${C.leaf}" ${TF}/><path d="M101 95c2-3 6-4 9-2M119 92c3-3 7-3 10-1" ${ln(3.2, C.leaf3)}/>
${flowerAt(100, 91, 2.6, "#f8b490")}${flowerAt(113, 86, 2.8, "#f6a39c")}${flowerAt(126, 92, 2.6, "#f8b490")}${flowerAt(136, 89, 2.4, "#f6a39c")}
<path d="${box(93, 100, 48, 10)}" fill="${C.wood3}" ${F}/><path d="M93 105h48" ${T} opacity=".55"/>
<path d="M95 108c-4 6-1 12-4 18-2 4 0 7-2 11" ${ln(1.4, C.leaf2)}/>${[[92.5, 115, -40], [93, 122, 50], [89.5, 128, -35], [90.5, 134, 55]].map(([x, y, a]) => leafAt(x, y, 6.5, a, 2.6, C.leaf)).join("")}`;
  const potR = `${[[-60, 28], [-34, 37], [-10, 43], [13, 40], [37, 32], [62, 24]].map(([a, l], i) => leafAt(323, 157, l, a, 4.6, i % 2 ? C.leaf : C.leaf2)).join("")}<path d="M309 160h28l-3.5 21h-21z" fill="${C.pot}" ${F}/><path d="${box(306, 155, 34, 5.5)}" fill="${C.pot2}" ${F}/>`;
  const bush = `<path d="M-8 170c-6-13 3-26 15-25 4-10 19-13 27-5 10-3 20 4 20 14 6 4 6 12 0 16z" fill="${C.leaf2}" ${F}/><path d="M4 156c3-5 10-7 15-4M29 150c4-3 10-3 14 0" ${ln(4, C.leaf)}/>
${flowerAt(9, 163, 3, "#f8b490")}${flowerAt(24, 148, 3.2, "#fbd784")}${flowerAt(40, 160, 3, "#f8b490")}${flowerAt(50, 151, 2.6, "#f6a39c")}
<path d="${box(-4, 169, 62, 36)}" fill="${C.wood3}" ${F}/><path d="M-4 181h62M-4 193h62" ${T} opacity=".55"/>`;
  // đồ vật cạnh mèo đổi theo tình hình: đêm thì đệm ngủ và đèn lồng (vẽ ở lớp tối bên dưới), đang học thì cây bút chì cạnh cuốn vở mèo đang đọc, còn lại là cuốn vở gấp với cây bút chì
  const pencil = (x, y, deg) => `<g transform="translate(${x} ${y}) rotate(${deg})"><path d="M0-1.9h20l5.5 1.9-5.5 1.9H0z" fill="${C.gold}" stroke="${C.line}" stroke-width="1.2" stroke-linejoin="round"/><path d="M20-1.9v3.8" fill="none" stroke="${C.line}" stroke-width="1"/><path d="M0-1.9h3.6v3.8H0z" fill="${C.ear}" stroke="${C.line}" stroke-width="1.2" stroke-linejoin="round"/></g>`;
  const prop = night || mood === "gossip" ? ""
    : mood === "study" ? pencil(96, 181, -14)
    : `<g transform="translate(-12 -8)"><path d="M126 171l27-4.5 3.5 9-27 4.5z" fill="${C.pot2}" ${F}/><path d="M129.5 180l27-4.5 .8 2.2-27 4.5z" fill="${C.paper}" ${TF}/>${pencil(136, 187, -7)}</g>`;
  const dark = night ? `<path d="${box(-6, -6, 372, 212)}" fill="#49314f" opacity=".5"/><circle cx="318" cy="80" r="26" fill="url(#glw${n})" opacity=".45"/><circle cx="318" cy="80" r="9.5" fill="#fff3c9"/>
${sparkAt(300, 64, .5, "#fff3c9")}${sparkAt(348, 98, .42, "#fff3c9")}${sparkAt(336, 66, .3, "#fff3c9")}
<path d="${box(28, 46, 48, 44)}" fill="#ffe08a" opacity=".9"/><path d="M52 46v44M28 68h48" ${ln(3.6, C.wood3)}/><circle cx="52" cy="68" r="50" fill="url(#glw${n})" opacity=".4"/>
<circle cx="112" cy="161" r="46" fill="url(#glw${n})" opacity=".75"/><path d="M106 147c0-8 12-8 12 0" ${L}/><path d="${box(104, 147, 16, 4)}" fill="${C.wood3}" ${F}/><path d="${box(105.5, 151, 13, 17)}" fill="#fff0b3" ${F}/><path d="${box(103.5, 168, 17, 3.6)}" fill="${C.wood3}" ${F}/><path d="M112 151v17" ${T} opacity=".6"/><path d="M128 171c0-9 34-14 78-14s78 5 78 14-34 12-78 12-78-3-78-12z" fill="${C.butter}" ${F}/><path d="M142 173c16 5 40 6.5 64 6.5s48-1.5 64-6.5" ${ln(1.2)} stroke-dasharray="3 5" opacity=".55"/>`
    : `<path d="M360 25h-58L206 200h82z" fill="url(#bem${n})" opacity=".55"/>`;
  const fx = night ? "" : mood === "sad" ? `<g class="scene-fx">${leafAt(252, 74, 10, 52, 3.6, "#eaa65a")}${leafAt(118, 178, 9, 108, 3.2, "#e9b76a")}</g>` : `<g class="scene-fx">${mood === "happy" ? "" : heartAt(124, 64, .62) + heartAt(256, 78, .46)}${sparkAt(106, 86, .55)}${sparkAt(254, 48, .8)}${sparkAt(170, 40, .4)}</g>`;
  // viền ren trên cùng: dải kem có hàng tim vàng, mép múi tròn lót một lớp vàng bơ
  let sc = "", hs = "";
  for (let x = 10; x < 360; x += 20) { sc += `<circle cx="${x}" cy="10" r="10.6"/>`; if (x > 10 && x < 350) hs += `<path transform="translate(${x} 9.6) scale(.4) translate(-12 -13.6)" d="${HEART}" fill="${C.gold}"/>`; } // hai múi ngoài cùng bị góc bo của thẻ che, nên không đặt tim ở đó
  const lace = `<g fill="${C.butter}"><rect width="360" height="12.5"/>${sc.replace(/cy="10" r="10.6"/g, 'cy="11.6" r="12.2"')}</g><g fill="${C.cream}"><rect width="360" height="10"/>${sc}</g>${hs}`;
  if (catRaster) return `<svg class="scene scene-${night ? "night" : "day"} cat-${mood} cat-pic"${catAttr("scene", mood, o)} viewBox="0 0 360 200" aria-hidden="true">${defs}${catShade(n)}${hand(wall + garden + post + deck + rail + potA + potB + boxC + potR + (mood === "happy" ? "" : bush) + (mood === "idle" ? prop : ""), 1)}${hand(dark, 1)}${scenePic(mood, n, o)}${mood === "happy" ? "" : fx}${lace}</svg>`;
  const cat = `<g transform="translate(${night ? 116 : mood === "study" ? 118 : 108} ${night ? 13 : 10}) scale(.85)">${catArt(mood, n, o)}</g>`;
  return `<svg class="scene scene-${night ? "night" : "day"} cat-${mood}" viewBox="0 0 360 200" aria-hidden="true">${defs}${hand(wall + garden + post + deck + rail + potA + potB + boxC + potR + bush + prop, 1)}${hand(dark, 1)}${cat}${fx}${lace}</svg>`;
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
const catBubble = (x, y, live) => `<g class="cat-bub" transform="translate(${x} ${y})"><path d="M9 0h32a9 9 0 0 1 9 9v11a9 9 0 0 1-9 9h-3l1.5 8.5-9.5-8.5H9a9 9 0 0 1-9-9V9a9 9 0 0 1 9-9z" fill="${CAT.paper}" stroke="${CAT.line}" stroke-width="1.6" stroke-linejoin="round"/>${[13, 25, 37].map((cx, i) => `<circle${live ? ` class="cat-dot" style="animation-delay:${(i * .18).toFixed(2)}s"` : ""} cx="${cx}" cy="14.5" r="2.7" fill="${live ? CAT.pot : CAT.wood3}"/>`).join("")}</g>`;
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
// mèo trong bức tranh hiên nhà (360×200): ngày thì vươn vai trên sàn, đang tập trung thì ngủ gục trên vở, đêm thì ngủ trên đệm, điểm cao thì được cho ăn bánh
function scenePic(mood, n, o = {}) {
  if (mood === "sleep") return `${ground(n, 206, 174, 62, 5)}${catImg("nap", 143, 95, 124, "breathe")}${catZz([[196, 89, 15], [210, 75, 11.5], [221, 64, 9]], o)}`;
  if (mood === "study") return `${ground(n, 196, 170, 82, 6)}${catImg("notebook", 116, 77, 156, "breathe")}`;
  if (mood === "happy") return `${catImg("treat", 0, 54, 217.6)}<g class="cat-hearts">${heartAt(238, 62, 1)}${heartAt(262, 96, .66)}${sparkAt(226, 104, .7)}${sparkAt(256, 40, .5)}</g>`;
  return `${ground(n, 203, 160, 50, 6, -13)}${catImg("stretch", 150, 32, 98)}${mood === "gossip" ? catBubble(104, 89, true) : ""}`;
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
