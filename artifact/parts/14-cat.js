// ================= Nhân vật của app và bức tranh nền =================
// Nhân vật là bộ hình dán người dùng tự chọn: mỗi dáng một ảnh trong thư mục st/, xuất bản kèm trang, không nằm trong kho mã.
// Nền phía sau do app tự vẽ: mảng màu pastel phẳng có chấm bi, viền sóng, tim và hoa, cho hợp nét của bộ hình dán.
// Bộ mèo vẽ nét bên dưới chỉ còn là phương án dự phòng khi ảnh không tải được.
const CAT = { line: "#7d5139", fur: "#fffaf0", shade: "#c98a50", gin: "#f6c283", gin2: "#e6a462", ear: "#f7b5aa", ear2: "#ea968e", ink: "#4b3024", nose: "#ee8f8a", blush: "#f5a297",
  gold: "#f9cd5e", pot2: "#e9ab82", cream: "#fff8e3", butter: "#fbe2a0", paper: "#fffdf4" };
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
  if (catRaster) return `<svg class="cat cat-${mood} cat-pic ${o.cls || ""}"${catAttr("cat", mood, o)} viewBox="0 0 200 200" aria-hidden="true">${catPic(mood, o)}</svg>`;
  if (mood === "five") mood = "happy"; // bản vẽ nét không có dáng đập tay
  return `<svg class="cat cat-${mood} ${o.cls || ""}" viewBox="${CAT_BOX[mood] || "20 14"} 200 200" aria-hidden="true">${catArt(mood, ++catN, o)}</svg>`;
}
// khuôn mặt nhỏ (ảnh đại diện trong khung chat): chỉ đầu và tai, nét dày hơn để nhìn rõ ở cỡ 24–32px
function catFace(mood = "idle") {
  if (catRaster) { // ảnh đại diện tròn: bạn mèo tai xanh trong bộ hình dán, trên nền hồng nhạt
    const k = ++catN;
    return `<svg class="cat-face cat-pic"${catAttr("face", mood)} viewBox="0 0 64 64" aria-hidden="true"><defs><clipPath id="cfc${k}"><circle cx="32" cy="32" r="29.4"/></clipPath></defs><circle cx="32" cy="32" r="30" fill="${SC.day[0]}"/><g clip-path="url(#cfc${k})">${catImg("face", -1, -1, 66)}</g><circle cx="32" cy="32" r="30" fill="none" stroke="${SC.line}" stroke-width="3"/></svg>`;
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
// ---------- bức tranh ở màn Hôm nay: nền pastel phẳng chấm bi như giấy gói kẹo, viền sóng trắng ở mép trên và mép dưới; nhân vật dán ở giữa ----------
// Chi tiết trang trí lấy theo bộ ảnh của chủ app: mây suy nghĩ có trái tim, ngôi sao có cánh, lấp lánh bốn cánh, nốt nhạc, cỏ bốn lá, dải cỏ điểm hoa cúc trắng,
// chồng sách kẹp giấy nhớ. Màu nền đổi theo tình hình: ban ngày hồng, đang tập trung xanh bạc hà, giờ ngủ tím mận có trăng sao. Mỗi nền là [màu nền, màu chấm bi].
const SC = { line: "#3e2b2e", white: "#fffcfd", rose: "#ff9db6", heart: "#ff6f96", butter: "#ffe28a", moon: "#ffe9a8", leaf: "#a9dcae", grass: "#d6edb9", tuft: "#8cc27c", lav: "#e6d9f8", haze: "#8d6c9d",
  day: ["#ffc4d2", "#ffdbe4"], study: ["#bfe8d2", "#dbf5e7"], night: ["#6e4b7e", "#7e5c8f"] };
const STAR = "M0-10l2.9 6.1 6.6.9-4.8 4.6 1.2 6.6L0 5l-5.9 3.2 1.2-6.6-4.8-4.6 6.6-.9z";
const MOON = "M.3-14A14 14 0 1 0 13 5.1A11.5 11.5 0 1 1 .3-14z";
const CLOUD = "M-15 9c-6.4 0-8.4-7-3.2-10.2C-19.4-8.4-10-11.6-6-7.2-3-13.4 7.6-13 9.6-6.6c6-2.8 12 2.4 9 8.2C23.4 3.8 21.4 9 15.4 9z";
const WING = "M0 0C-3.4-4.6-9.6-5-12.4-1.6c1.8.4 3 1.2 3.6 2.4-1.4.2-2.4 1-2.8 2.2 2 .6 3.6.4 4.8-.4-.2 1 0 2 .8 2.8C-2.6 4.6-.4 2.6 0 0z";
// đặt một hình tại (x, y), xoay rồi phóng; nét viền nâu ca cao giữ nguyên độ dày dù hình to hay nhỏ, như nét bút của hình dán
const at = (x, y, s, deg, inner) => `<g transform="translate(${x} ${y})${deg ? ` rotate(${deg})` : ""}${s !== 1 ? ` scale(${s})` : ""}">${inner}</g>`;
const ol = (w, s = 1, c = SC.line) => `stroke="${c}" stroke-width="${r1(w / s)}" stroke-linecap="round" stroke-linejoin="round"`;
const miniHeart = (x, y, s, f = SC.heart) => `<path transform="translate(${x} ${y}) scale(${s}) translate(-12 -13.6)" d="${HEART}" fill="${f}"/>`;
const olHeart = (x, y, s, deg = 0, f = SC.heart) => `<g transform="translate(${x} ${y}) rotate(${deg}) scale(${s}) translate(-12 -13.6)"><path d="${HEART}" fill="${f}" stroke="${SC.line}" stroke-width="${r1(1.8 / s)}" stroke-linejoin="round"/><path d="M8.3 9.5a2.8 2.8 0 0 1 2.8 1.1" fill="none" stroke="#fff" stroke-width="${r1(1.6 / s)}" stroke-linecap="round"/></g>`;
const olStar = (x, y, s, deg = 0, f = SC.butter) => `<path transform="translate(${x} ${y}) rotate(${deg}) scale(${s})" d="${STAR}" fill="${f}" stroke="${SC.line}" stroke-width="${r1(1.8 / s)}" stroke-linejoin="round"/>`;
// bông hoa 5 cánh tròn: vẽ viền cả 5 cánh trước rồi tô lại phần ruột, để chỉ còn một đường viền bao ngoài
const olFlower = (x, y, r, deg = 0, f = "#ffffff", mid = SC.butter) => {
  const pr = r1(r * .72), pts = [0, 72, 144, 216, 288].map((a) => [r1(r * Math.sin((a + deg) * Math.PI / 180)), r1(-r * Math.cos((a + deg) * Math.PI / 180))]);
  return `<g transform="translate(${x} ${y})">${pts.map(([cx, cy]) => `<circle cx="${cx}" cy="${cy}" r="${pr}" fill="${f}" stroke="${SC.line}" stroke-width="3.6"/>`).join("")}${pts.map(([cx, cy]) => `<circle cx="${cx}" cy="${cy}" r="${pr}" fill="${f}"/>`).join("")}<circle r="${r1(r * .5)}" fill="${mid}" stroke="${SC.line}" stroke-width="1.6"/></g>`;
};
// mây suy nghĩ: đám mây trắng kèm hai bong bóng nhỏ dần về phía nhân vật, bên trong là một hình nhỏ (mặc định: trái tim)
const dThink = (x, y, s = 1, deg = 0, flip = false, inner = miniHeart(0, -.6, .46)) => at(x, y, s, deg, `<g${flip ? ' transform="scale(-1 1)"' : ""}><path d="${CLOUD}" fill="${SC.white}" ${ol(1.8, s)}/><circle cx="-16.5" cy="15.4" r="3" fill="${SC.white}" ${ol(1.6, s)}/><circle cx="-22.6" cy="21" r="1.8" fill="${SC.white}" ${ol(1.4, s)}/></g>${inner}`);
const dCloud = (x, y, s = 1, c = SC.rose, f = SC.white) => at(x, y, s, 0, `<path d="${CLOUD}" fill="${f}" ${ol(1.7, s, c)}/>`);
// ngôi sao vàng bơ có đôi cánh trắng
const dWStar = (x, y, s = 1, deg = 0, f = SC.butter) => at(x, y, s, deg, `<path d="${WING}" transform="translate(-6.6 .4)" fill="${SC.white}" ${ol(1.5, s)}/><path d="${WING}" transform="translate(6.6 .4) scale(-1 1)" fill="${SC.white}" ${ol(1.5, s)}/><path d="${STAR}" fill="${f}" ${ol(1.8, s)}/>`);
// lấp lánh bốn cánh có viền
const dSpark = (x, y, s = 1, f = SC.butter, deg = 0) => at(x, y, s, deg, `<path d="${SPARK}" fill="${f}" ${ol(1.5, s)}/>`);
// nốt nhạc: nốt móc đơn, hoặc hai nốt nối nhau (two)
const dNote = (x, y, s = 1, deg = 0, two = false) => at(x, y, s, deg, two
  ? `<path d="M-4.6 5.6V-5.2L5.4-7.6V3.4" fill="none" ${ol(1.9, s)}/><path d="M-4.6-5.2 5.4-7.6" fill="none" ${ol(3.4, s)}/><ellipse cx="-7.2" cy="5.8" rx="3.1" ry="2.4" transform="rotate(-18 -7.2 5.8)" fill="${SC.line}"/><ellipse cx="2.8" cy="3.6" rx="3.1" ry="2.4" transform="rotate(-18 2.8 3.6)" fill="${SC.line}"/>`
  : `<path d="M1.8 5V-7.6c2.7.8 4.7 2.3 5.3 4.9" fill="none" ${ol(1.9, s)}/><ellipse cx="-.9" cy="5.4" rx="3.1" ry="2.4" transform="rotate(-18 -.9 5.4)" fill="${SC.line}"/>`);
// cỏ bốn lá
const dClover = (x, y, s = 1, deg = 0) => { const c = [[-2.6, -2.6], [2.6, -2.6], [-2.6, 2.6], [2.6, 2.6]];
  return at(x, y, s, deg, c.map(([cx, cy]) => `<circle cx="${cx}" cy="${cy}" r="3.2" fill="${SC.leaf}" ${ol(3.2, s)}/>`).join("") + c.map(([cx, cy]) => `<circle cx="${cx}" cy="${cy}" r="3.2" fill="${SC.leaf}"/>`).join("") + `<path d="M-2.2-2.2 2.2 2.2M2.2-2.2-2.2 2.2" fill="none" ${ol(.9, s)} opacity=".5"/>`); };
// chồng hai cuốn sách kẹp giấy nhớ; cây bút chì
const dBooks = (x, y, s = 1, deg = 0) => at(x, y, s, deg, `<rect x="-15" y="-5" width="30" height="9" rx="2.2" fill="${SC.rose}" ${ol(1.8, s)}/><path d="M-10-5v9" fill="none" ${ol(1.4, s)}/><rect x="-12.5" y="-13.4" width="26" height="8.4" rx="2.1" fill="${SC.lav}" ${ol(1.8, s)}/><path d="M-7.8-13.4v8.4" fill="none" ${ol(1.4, s)}/><path d="M13.5-11.6h3.6v2.6h-3.6z" fill="${SC.butter}" ${ol(1.2, s)}/><path d="M15-2.6h3.6V0H15z" fill="${SC.leaf}" ${ol(1.2, s)}/>`);
const dPencil = (x, y, s = 1, deg = 0) => at(x, y, s, deg, `<path d="M-14-3.2H8.6L15 0 8.6 3.2H-14z" fill="${SC.butter}" ${ol(1.8, s)}/><path d="M-14-3.2h4.4v6.4H-14z" fill="${SC.rose}" ${ol(1.8, s)}/><path d="M8.6-3.2v6.4" fill="none" ${ol(1.3, s)}/><path d="M12.4-1.3 15 0l-2.6 1.3z" fill="${SC.line}"/>`);
const ZZ = `<path d="M-7.4-4h5.6l-5.6 6.4h5.6M2.2-1.6h4.2L2.2 3.2h4.2" fill="none" stroke="${SC.line}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>`;
// dải nền dưới chân nhân vật, vẽ đè lên mép dưới của hình dán (như hình dán cắm trong cỏ, nên mép cắt phẳng của hình nào cũng khuất):
// ban ngày là gò cỏ xanh non có hoa cúc trắng và cỏ bốn lá; lúc tập trung là trang vở kẻ dòng với chồng sách và bút chì; giờ ngủ là dải mây tím
const sceneBand = (kind) => kind === "night" ? `<g fill="${SC.haze}">${[[16, 201, 24], [60, 205, 30], [116, 202, 25], [176, 207, 32], [240, 202, 25], [296, 205, 30], [346, 201, 24]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join("")}</g>`
  : kind === "study" ? `<path d="M-4 206V177H364V206z" fill="${SC.white}" ${ol(1.8)}/><path d="M0 185H360" fill="none" stroke="${SC.rose}" stroke-width="1.2" opacity=".75"/>${dBooks(42, 172.6, .92)}${dPencil(316, 172, .9, -8)}`
  : `<path d="M-4 206V179C28 170 62 173 98 172C152 170 212 174 262 171C300 169 334 172 364 177V206z" fill="${SC.grass}" ${ol(1.8)}/><path d="M112 181l1.6-4.4 1.6 4.4M150 184l1.6-4.4 1.6 4.4M196 182l1.6-4.4 1.6 4.4M236 184l1.6-4.4 1.6 4.4M88 185l1.6-4.4 1.6 4.4M270 181l1.6-4.4 1.6 4.4" fill="none" ${ol(1.5, 1, SC.tuft)}/>${olFlower(26, 181, 4.3, 10)}${dClover(56, 184.5, .8, 12)}${olFlower(304, 180, 4.3, -12)}${dClover(334, 183.5, .8, -10)}`;
function sceneSvg(mood = "idle", o = {}) {
  const n = ++catN, night = mood === "sleep", kind = night ? "night" : mood === "study" ? "study" : "day", [base, dot] = SC[kind], W = "#ffffff";
  const defs = `<defs><pattern id="pd${n}" width="44" height="44" patternUnits="userSpaceOnUse" patternTransform="translate(2 -7)"><circle cx="11" cy="11" r="6.6" fill="${dot}"/><circle cx="33" cy="33" r="6.6" fill="${dot}"/></pattern>
<radialGradient id="glw${n}"><stop offset="0" stop-color="${SC.moon}" stop-opacity=".5"/><stop offset="1" stop-color="${SC.moon}" stop-opacity="0"/></radialGradient></defs>`;
  const wall = `<rect width="360" height="200" fill="${base}"/><rect width="360" height="200" fill="url(#pd${n})"/>`;
  // đồ trang trí chỉ nằm ở hai bên (x < 82 và x > 278), chừa khoảng giữa cho nhân vật; mây suy nghĩ luôn chĩa đuôi bong bóng về phía nhân vật
  const decor = night ? `<circle cx="54" cy="72" r="34" fill="url(#glw${n})"/><path transform="translate(54 72) rotate(-18)" d="${MOON}" fill="${SC.moon}"/>${dThink(312, 60, .92, 0, false, ZZ)}<g class="scene-fx">${sparkAt(84, 118, .7, SC.moon)}${sparkAt(34, 136, .55, SC.moon)}${sparkAt(296, 116, .8, SC.moon)}${sparkAt(332, 142, .6, SC.moon)}${sparkAt(88, 44, .5, SC.moon)}</g>`
    : kind === "study" ? `${dWStar(48, 68, 1.05, -10)}${dSpark(40, 124, .8)}${dSpark(318, 58, 1)}${dNote(310, 116, 1.05, 8)}<g class="scene-fx">${sparkAt(74, 108, .8, W)}${sparkAt(290, 86, .7, W)}${sparkAt(334, 146, .6, W)}</g>`
    : mood === "happy" ? `<g class="cat-hearts">${olHeart(44, 62, 1.25, -14)}${olHeart(70, 108, .78, 12, SC.rose)}${olHeart(36, 140, .95, -8)}</g>${dWStar(318, 56, 1, 10)}<g class="cat-hearts">${olHeart(294, 100, .78, -10, SC.rose)}${olHeart(326, 136, 1.2, 14)}</g>${dNote(296, 148, .9, -6, true)}<g class="scene-fx">${sparkAt(74, 74, .6, W)}${sparkAt(338, 92, .6, W)}</g>`
    : `${dThink(46, 56, .95, -4, true)}${olHeart(40, 124, .95, -10)}${dWStar(316, 58, 1, 10)}${dNote(306, 110, 1.05, -6, true)}${olHeart(330, 146, .8, 12, SC.rose)}<g class="scene-fx">${sparkAt(76, 100, .8, W)}${sparkAt(288, 84, .7, W)}</g>`;
  // viền sóng: mép trên là dải trắng rủ xuống có hàng tim hồng, mép dưới là hàng múi trắng nối liền vào thân thẻ; mỗi dải lót một lớp hồng đậm hơn
  let top = "", bot = "", hs = "";
  for (let x = 10; x < 360; x += 20) { top += `<circle cx="${x}" cy="10" r="10.6"/>`; bot += `<circle cx="${x}" cy="200" r="10.6"/>`; if (x > 10 && x < 350) hs += `<path transform="translate(${x} 9.6) scale(.4) translate(-12 -13.6)" d="${HEART}" fill="${SC.heart}"/>`; } // hai múi ngoài cùng bị góc bo của thẻ che, nên không đặt tim ở đó
  const lace = `<g fill="${SC.rose}"><rect width="360" height="12.5"/>${top.replace(/cy="10" r="10.6"/g, 'cy="11.6" r="12.2"')}</g><g fill="${SC.white}"><rect width="360" height="10"/>${top}</g>${hs}`;
  const wave = `<g fill="${SC.rose}">${bot.replace(/r="10.6"/g, 'r="12.4"')}</g><g fill="${SC.white}">${bot}</g>`;
  const cls = `scene scene-${kind} cat-${mood}`, band = sceneBand(kind);
  if (catRaster) return `<svg class="${cls} cat-pic"${catAttr("scene", mood, o)} viewBox="0 0 360 200" aria-hidden="true">${defs}${wall}${decor}${scenePic(mood, o)}${band}${wave}${lace}</svg>`;
  const cat = `<g transform="translate(${night ? 110 : mood === "study" ? 112 : 102} ${night ? 13 : 10}) scale(.85)">${catArt(mood, n, o)}</g>`;
  return `<svg class="${cls}" viewBox="0 0 360 200" aria-hidden="true">${defs}${wall}${decor}${cat}${band}${wave}${lace}</svg>`;
}
// ---------- Nhân vật bản hình dán: mỗi dáng là một hình dán cắt rời (nền trong suốt, viền trắng, có sẵn bóng đổ nhẹ) ----------
// [rộng, cao] của từng ảnh, để đặt vào hình mà không méo. "face" là bạn mèo tai xanh cho ảnh đại diện tròn trong khung trò chuyện.
const CAT_IMG = { suit: [600, 566], back: [600, 567], heart: [600, 432], haha: [600, 500], run: [600, 525], hug: [600, 522], baby: [600, 527], peek: [600, 583], look: [582, 600], clap: [600, 503], fly: [600, 535], squish: [600, 518], welcome: [600, 547], startle: [600, 599], confident: [600, 510], face: [240, 240] };
// hình dán mặc định của từng nét mặt; chỗ nào cần hình khác thì truyền o.as, vd catSvg("gossip", { as: "look" })
const CAT_AS = { idle: "suit", happy: "heart", five: "clap", study: "run", sleep: "hug", gossip: "peek", sad: "squish" };
const stickerOf = (mood, o) => (o && o.as !== "face" && CAT_IMG[o.as] ? o.as : CAT_AS[mood] || "suit");
let catRaster = true; // tắt khi có ảnh không tải được: mọi chỗ quay về mèo vẽ nét
const r1 = (v) => Math.round(v * 10) / 10;
const catImg = (name, x, y, w, cls) => { const [iw, ih] = CAT_IMG[name]; return `<image class="cat-img${cls ? " " + cls : ""}" href="st/${name}.webp" x="${x}" y="${y}" width="${w}" height="${r1(w * ih / iw)}"/>`; };
const catAttr = (kind, mood, o) => ` data-catk="${kind}" data-mood="${mood}"${o && Object.keys(o).length ? ` data-o="${esc(JSON.stringify(o))}"` : ""}`;
// hình dán đứng riêng trong ô vuông 200×200 (bảng điểm, màn trống, bảng kết quả, màn giờ ngủ…): nằm giữa ô, đúng tỉ lệ ảnh gốc
function catPic(mood, o = {}) {
  const name = stickerOf(mood, o), [iw, ih] = CAT_IMG[name], k = 196 / Math.max(iw, ih), w = r1(iw * k);
  return catImg(name, r1((200 - w) / 2), r1((200 - ih * k) / 2), w);
}
// hình dán trong bức tranh nền (360×200): dán chính giữa, nằm gọn giữa viền sóng phía trên và dải ruy băng phía dưới, đung đưa nhè nhẹ
const SCENE_BOX = { cx: 180, top: 27, bottom: 178, w: 196 };
// hình nào bị cắt phẳng ở đáy (ảnh gốc chỉ có nửa người) thì dán thấp hẳn xuống, đáy ảnh nằm dưới mép tranh: mép cắt luôn khuất sau viền sóng trắng
// (viền sóng vẽ đè lên hình dán), ở mọi bề rộng màn hình; phần khung cao thêm thì hình được phóng to cho vừa
const SCENE_SINK = { haha: 27 };
function scenePic(mood, o = {}) {
  const name = stickerOf(mood, o), [iw, ih] = CAT_IMG[name], B = SCENE_BOX, sink = SCENE_SINK[name] || 0, k = Math.min(B.w / iw, (B.bottom + sink - B.top) / ih), w = r1(iw * k);
  return catImg(name, r1(B.cx - w / 2), r1(B.bottom + sink - ih * k), w, "sway");
}
// đổi mọi hình nhân vật đang hiện sang bản vẽ nét (gọi một lần, khi phát hiện ảnh không tải được)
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
// thử tải cả bộ hình dán ngay lúc mở app (cũng là để lúc đổi dáng hình hiện ra tức thì). Ảnh nào hỏng thì thử lại một lần sau giây lát;
// vẫn hỏng thì chuyển hẳn sang mèo vẽ nét, không để ô trống.
const catOk = {};
(function probeCat() {
  const names = Object.keys(CAT_IMG), src = (k) => `st/${k}.webp`; let left = names.length;
  const fail = (k, again) => { if (again) catFallback(); else setTimeout(() => { if (catRaster) load(k, true); }, 1200); };
  function load(k, again) {
    const im = new Image();
    im.onload = () => {
      if (im.naturalWidth < 2) return fail(k, again);
      catOk[k] = true;
      // hình đang hiện mà lúc nãy tải hỏng: vẽ lại, giờ ảnh đã có sẵn
      document.querySelectorAll(`image.cat-img[data-bad][href="${src(k)}"]`).forEach((el) => { const c = el.cloneNode(true); c.removeAttribute("data-bad"); el.replaceWith(c); });
      if (!--left && catRaster) document.documentElement.dataset.cat = "img";
    };
    im.onerror = () => fail(k, again);
    im.src = src(k);
  }
  names.forEach((k) => load(k, false));
  // ảnh đang hiện bị hỏng: nếu ảnh ấy đã từng tải được (vd mất bộ nhớ đệm lúc rớt mạng) thì chuyển sang mèo vẽ nét; còn đang thử tải thì đánh dấu, để phần thử ở trên quyết định
  document.addEventListener("error", (e) => {
    const t = e.target; if (!(t instanceof SVGElement) || !t.classList.contains("cat-img")) return;
    if (catOk[(t.getAttribute("href") || "").replace(/^st\/|\.webp$/g, "")]) catFallback(); else t.setAttribute("data-bad", "1");
  }, true);
})();
// bảng icon hình các bé (st/ic.webp): CSS mặc định đã dùng hình. Tệp tải không được (thử lại một lần) thì đặt data-ic="svg" → mọi icon quay về nét vẽ
(function probeIc() {
  const root = document.documentElement;
  const load = (again) => {
    const im = new Image();
    im.onload = () => { if (im.naturalWidth > 2) root.dataset.ic = "img"; else im.onerror(); };
    im.onerror = () => { if (again) root.dataset.ic = "svg"; else setTimeout(() => load(true), 1200); };
    im.src = "st/ic.webp";
  };
  load(false);
})();
// nét mặt của nhân vật ở màn Hôm nay theo tình hình: đang tập trung → học, giờ ngủ → ngủ, điểm cao → vui
function catMood(score) {
  if (state.focus?.endAt) return "study";
  if (liveRule("sleep") || greeting().mood === "sleep") return "sleep";
  return score >= 60 ? "happy" : "idle";
}
// hình dán ở màn Hôm nay và bảng điểm còn đổi theo điểm: chưa có điểm → giơ tay quyết tâm, có điểm → "tớ về rồi đây", từ 60 → bắn tim, đủ 100 → cười ha ha
const catPose = (score, mood) => (mood === "idle" && score > 0 ? { as: "back" } : mood === "happy" && score >= 100 ? { as: "haha" } : {});
const catToday = (score) => { const mood = catMood(score); return catSvg(mood, catPose(score, mood)); };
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
