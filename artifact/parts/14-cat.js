// ================= Mèo Tám và góc hiên gỗ: tranh minh hoạ của app, nét nâu mảnh, màu ấm kiểu truyện tranh =================
// Tranh tự vẽ cho app này (mèo vàng cam ngực trắng ngồi ở hiên nhà), không dựa trên nhân vật có sẵn nào.
const CAT = { line: "#86593f", fur: "#fffaf0", shade: "#c98a50", gin: "#f6bb70", gin2: "#e49c4f", ear: "#f7bcb1", ink: "#4b3024", nose: "#ee8f8a", blush: "#f5a297",
  gold: "#f9cd5e", gold2: "#fde39a", wood: "#e6bb89", wood2: "#d19f6b", wood3: "#bd8956", leaf: "#a9c98b", leaf2: "#88b06e", leaf3: "#c9dfa6", pot: "#de9569", pot2: "#e9ab82", cream: "#fff8e3", butter: "#fbe2a0", paper: "#fffdf4" };
let catN = 0;
const ln = (w = 2.3, c = CAT.line) => `fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"`;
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

// ---------- đầu mèo: tai tam giác nhỏ, đỉnh đầu vàng cam có ba vằn, mặt trắng, mắt nằm thấp và cách xa nhau ----------
const HEAD_LO = "M56.5 65C52 72 49.5 79 49.5 85l-5.5 2.5 6 2.5-4 4 7 1.5C60 104 80 108.5 100 108.5s40-4.5 47-13l7-1.5-4-4 6-2.5-5.5-2.5c0-6-2.5-13-7-20";
const HEAD = HEAD_LO + "C138 54 122 44 100 44S62 54 56.5 65z";
function catFaceParts(mood) {
  const C = CAT, L = ln(2.8, C.ink);
  const eye = (x, y = 84) => `<g class="cat-eye"><ellipse cx="${x}" cy="${y}" rx="4.7" ry="5.7" fill="${C.ink}"/><circle cx="${x - 1.5}" cy="${y - 2.1}" r="1.7" fill="#fff"/></g>`;
  const nose = `<path d="M96.9 89.8q3.1-1.3 6.2 0-.9 3.1-3.1 3.5-2.2-.4-3.1-3.5z" fill="${C.nose}" stroke="${C.line}" stroke-width="1" stroke-linejoin="round"/>`;
  const mouth = `<path d="M100 93.6c-.4 3.9-5.8 4.9-7.8 1.5M100 93.6c.4 3.9 5.8 4.9 7.8 1.5" ${ln(2)}/>`;
  if (mood === "happy") return `<path d="M72.5 86.5q6.5-8.5 13 0M114.5 86.5q6.5-8.5 13 0" ${L}/>${nose}<path d="M94 94.2q6 8.6 12 0z" fill="${C.nose}" stroke="${C.line}" stroke-width="1.8" stroke-linejoin="round"/>`;
  if (mood === "sleep") return `<path d="M72.5 83q6.5 6.5 13 0M114.5 83q6.5 6.5 13 0" ${L}/>${nose}${mouth}`;
  if (mood === "gossip") return `<path d="M72 81.4h14M114 81.4h14" ${L}/><path d="M76.8 82.6a4.5 5.2 0 0 0 9 0zM118.8 82.6a4.5 5.2 0 0 0 9 0z" fill="${C.ink}"/>${nose}<path d="M100 93.6c-.4 3.6-5 4.6-7.2 2M100 93.6c.8 4.4 7 4.4 9-1" ${ln(2)}/>`;
  if (mood === "sad") return `<path d="M70.5 74l11.5-3.6M129.5 74l-11.5-3.6" ${ln(2.2)}/>${eye(79, 85)}${eye(121, 85)}${nose}<path d="M94.5 99q5.5-4.6 11 0" ${ln(2)}/>`;
  if (mood === "study") return `<g fill="#fff" opacity=".55"><circle cx="79" cy="85" r="11.5"/><circle cx="121" cy="85" r="11.5"/></g>${eye(79, 86)}${eye(121, 86)}${nose}${mouth}<g ${ln(2.2)}><circle cx="79" cy="85" r="11.5"/><circle cx="121" cy="85" r="11.5"/><path d="M90.5 83.5q9.5-4.5 19 0M67.5 83l-12-3M132.5 83l12-3"/></g>`;
  return `${eye(79)}${eye(121)}${nose}${mouth}`;
}
function catHead(mood, n) {
  const C = CAT, sad = mood === "sad";
  const EARS = [["M56.8 68C53.8 56 54.2 42 57.5 31c.9-2.4 3.6-2.8 5.5-1.2C71 36 79 42.5 85.5 49.5z", "M60.6 60.5C59.2 52 59.7 44 61.7 37.3c5.4 4.2 10.8 8.8 15.6 13.7z", "rotate(-17 70 58) translate(-1 4)"],
    ["M143.2 68C146.2 56 145.6 42.5 142.8 30.6c-.9-2.4-3.6-2.8-5.5-1.2C129.3 35.6 121 42.5 114.5 49.5z", "M139.4 60.5C140.8 52 140.2 44 138.4 37c-5.4 4.3-10.8 9-15.6 14z", "rotate(17 130 58) translate(1 4)"]];
  const ear = (i) => `<g${sad ? ` transform="${EARS[i][2]}"` : ""}><path d="${EARS[i][0]}" fill="${C.gin}" ${ln().replace('fill="none" ', "")}/><path d="${EARS[i][1]}" fill="${C.ear}"/></g>`;
  return `${ear(0)}${ear(1)}<path d="${HEAD}" fill="${C.fur}"/>
<g clip-path="url(#cth${n})"><path d="M40 86C56 82 66 71 80 68.5c10-1.8 16-7 20-14 4 7 10 12.2 20 14 14 2.5 24 13.5 40 17.5V30H40z" fill="${C.gin}"/>
<path d="M93 46.4l-.7 6.8M100 45.4v7.8M107 46.4l.7 6.8M51 72.5l7.5 2M50 79.5l7 .8M149 72.5l-7.5 2M150 79.5l-7 .8" fill="none" stroke="${C.gin2}" stroke-width="2.8" stroke-linecap="round"/>
<path d="${HEAD}" fill="url(#csh${n})"/><ellipse cx="65" cy="95.5" rx="10" ry="6.4" fill="url(#cbl${n})"/><ellipse cx="135" cy="95.5" rx="10" ry="6.4" fill="url(#cbl${n})"/></g>
<path d="${HEAD_LO}" ${ln()}/><path d="M${sad ? 76 : 81.5} ${sad ? 49 : 46.8}C93 43.4 107 43.4 ${sad ? 124 : 118.5} ${sad ? 49 : 46.8}" ${ln()}/>
<path class="cat-fine" d="M51 91.5l-11.5-1.8M52 96.5l-10.5 2M149 91.5l11.5-1.8M148 96.5l10.5 2" ${ln(1.4)} opacity=".75"/>
${catFaceParts(mood)}${sad ? `<path d="M152 52c3.2 5 5 7.4 5 10a5 5 0 0 1-10 0c0-2.6 1.8-5 5-10z" fill="#fff" stroke="${C.line}" stroke-width="1.8" stroke-linejoin="round"/>` : ""}`;
}
const catDefs = (n, body) => `<defs><clipPath id="cth${n}"><path d="${HEAD}"/></clipPath><clipPath id="ctb${n}"><path d="${body}"/></clipPath>
<radialGradient id="csh${n}" cx=".3" cy=".2" r=".95"><stop offset=".6" stop-color="${CAT.shade}" stop-opacity="0"/><stop offset="1" stop-color="${CAT.shade}" stop-opacity=".3"/></radialGradient>
<radialGradient id="cbl${n}"><stop offset="0" stop-color="${CAT.blush}" stop-opacity=".85"/><stop offset="1" stop-color="${CAT.blush}" stop-opacity="0"/></radialGradient>
<radialGradient id="cgr${n}"><stop offset="0" stop-color="${CAT.line}" stop-opacity=".26"/><stop offset="1" stop-color="${CAT.line}" stop-opacity="0"/></radialGradient></defs>`;
// cái đuôi: nét dày màu lông có viền, ba vằn và chóp kem
const catTail = (d, w = 13, wag = false) => `<g class="cat-tail${wag ? " wag" : ""}"><path d="${d}" fill="none" stroke="${CAT.line}" stroke-width="${w + 4.6}" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${CAT.gin}" stroke-width="${w}" stroke-linecap="round"/>
<path d="${d}" pathLength="100" fill="none" stroke="${CAT.gin2}" stroke-width="${w}" stroke-dasharray="5 12" stroke-dashoffset="-30"/><path d="${d}" pathLength="100" fill="none" stroke="${CAT.fur}" stroke-width="${w}" stroke-linecap="round" stroke-dasharray="14 100" stroke-dashoffset="-86"/></g>`;
const paw = (x, y, rx = 9, ry = 7) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${CAT.fur}" ${ln().replace('fill="none" ', "")}/>`;

// ---------- dáng ngồi nhìn thẳng: ngực trắng, hai bên sườn vàng cam có vằn ----------
const SIT = "M76 100C62 114 53.5 140 55.5 164c1 13 8.5 23.5 22.5 24.5h44c14-1 21.5-11.5 22.5-24.5 2-24-6.5-50-20.5-64z";
function catSit(mood, n, o) {
  const C = CAT, k = ln(), fill = k.replace('fill="none" ', "");
  const toes = (x) => `<path d="M${x - 2.5} 184.6v3.4M${x + 2.5} 185v3.4" ${ln(1.5)}/>`;
  const legL = `<path d="M86.5 138C85 154 84.5 168 83.5 178c-.8 7.5 4 10.5 8.5 10.5 4.6 0 8-2.5 8-6.5" ${k}/>${toes(92)}`;
  const legR = `<path d="M113.5 138c1.5 16 2 30 3 40 .8 7.5-4 10.5-8.5 10.5-4.6 0-8-2.5-8-6.5" ${k}/>${toes(108)}`;
  let front = `${legL}${legR}<path d="M100 151v31" ${k}/>`, prop = "", extra = "";
  if (mood === "happy") front = `${legL}<path d="M100 151v31" ${k}/><path d="M113 143l19-25" fill="none" stroke="${C.line}" stroke-width="18.6" stroke-linecap="round"/><path d="M113 143l19-25" fill="none" stroke="${C.fur}" stroke-width="14" stroke-linecap="round"/>
<g fill="${C.ear}"><ellipse cx="133.5" cy="119.5" rx="3.6" ry="3"/><circle cx="127.6" cy="113.2" r="1.7"/><circle cx="132.4" cy="110.6" r="1.7"/><circle cx="137.4" cy="112.6" r="1.7"/></g>`;
  if (mood === "gossip") { // hai chân ôm tách trà trước ngực, hơi nóng bay lên
    front = `<path d="M100 172v10" ${k}/><path d="M84 176c-1.6 8 3.4 12.5 8 12.5 4.6 0 8-2.5 8-6.5s3.4 6.5 8 6.5c4.6 0 9.6-4.5 8-12.5" ${k}/>${toes(92)}${toes(108)}`;
    prop = `<g class="cat-steam" ${ln(1.8)} opacity=".65"><path d="M95 135q-3-3 0-6t0-6"/><path d="M105 136q-3.5-4 0-8t0-8"/></g>
<path d="M86.5 140h27v9.5a13.5 12.5 0 0 1-27 0z" fill="${C.butter}" ${fill}/><path d="M90.5 144.5h19" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".8"/>
<path transform="translate(100 153.5) scale(.36) translate(-12 -13.6)" d="${HEART}" fill="${C.nose}"/>${paw(84.5, 152.5, 7.5, 6.5)}${paw(115.5, 152.5, 7.5, 6.5)}`;
  }
  if (mood === "study") { // ngồi sau cuốn vở mở, hai chân đặt lên mép vở
    front = "";
    prop = `<path d="M54 166.5q23-8 46 0 23-8 46 0v25q-23-8-46 0-23-8-46 0z" fill="${C.pot2}" ${fill}/><path d="M58.5 163.5q21-7.5 41.5.5 20.5-8 41.5-.5v23.5q-21-7.5-41.5.5-20.5-8-41.5-.5z" fill="${C.paper}" ${fill}/><path d="M100 164v23.5" ${k}/>
<path d="M66 171.5q12-3.5 26-.5M66 178q12-3.5 26-.5M108 171q14-3 26 .5M108 177.5q14-3 26 .5" ${ln(1.4)} opacity=".45"/>${paw(70, 166.5, 8.5, 6.5)}${paw(130, 166.5, 8.5, 6.5)}`;
  }
  if (mood === "happy") extra = `<g class="cat-hearts">${heartAt(160, 50, 1.15)}${heartAt(38, 44, .8)}${sparkAt(172, 86, .8)}${sparkAt(30, 76, .6)}</g>`;
  const tail = mood === "sad" ? "M132 181C152 190 172 188 180 178" : "M132 180C162 188 182 166 172 140";
  return `${catDefs(n, SIT)}<ellipse cx="100" cy="189" rx="58" ry="7" fill="url(#cgr${n})"/>
${catTail(tail, 13, mood !== "sad")}
<path d="${SIT}" fill="${C.fur}"/><g clip-path="url(#ctb${n})"><path d="M40 96C62 112 75 138 74.5 166c-.3 10-4 18-10.5 24H40zM160 96C138 112 125 138 125.5 166c.3 10 4 18 10.5 24H160z" fill="${C.gin}"/>
<path d="M57 137l9.5 3M55.5 149l10.5 2M56 161l10 1M143 137l-9.5 3M144.5 149l-10.5 2M144 161l-10 1" fill="none" stroke="${C.gin2}" stroke-width="2.8" stroke-linecap="round"/>
<ellipse cx="100" cy="109" rx="34" ry="11" fill="${C.shade}" opacity=".2"/><path d="${SIT}" fill="url(#csh${n})"/></g><path d="${SIT}" ${k}/>
${paw(66, 182.5, 13, 6.8)}${paw(134, 182.5, 13, 6.8)}<path d="M60.5 184.5v3.4M66.5 185v3.4M133.5 185v3.4M139.5 184.5v3.4" ${ln(1.5)}/>
${mood === "study" || mood === "gossip" ? "" : `<path d="M91 117l4.5 6 4.5-4.5 4.5 4.5 4.5-6" ${ln(1.6)} opacity=".7"/>`}${front}
<g class="cat-head"${mood === "gossip" ? ' transform="rotate(4 100 104)"' : mood === "sad" ? ' transform="translate(0 3)"' : ""}>${catHead(mood, n)}</g>${prop}${extra}`;
}

// ---------- dáng nằm cuộn tròn ngủ: lưng vàng cam vằn, đầu gối lên hai chân trước, đuôi vòng ra phía trước ----------
const LIE = "M50 187C30 178 34 142 60 128c28-16 80-18 104 4 18 18 16 46-2 55z";
function catLie(n, o) {
  const C = CAT, k = ln();
  return `${catDefs(n, LIE)}<ellipse cx="104" cy="189" rx="76" ry="7" fill="url(#cgr${n})"/>
<path d="${LIE}" fill="${C.gin}"/><g clip-path="url(#ctb${n})"><path d="M30 200c2-26 22-44 52-40 18 2.5 26 16 26 40z" fill="${C.fur}"/>
<path d="M96 116.5c1.5 5 1 9.5-1 14M112 115c1.5 5 1.5 10 0 15M128 116.5c2 5 2 10 .5 15M144 121c2.5 5 3 9.5 2 14.5" fill="none" stroke="${C.gin2}" stroke-width="3" stroke-linecap="round"/>
<path d="${LIE}" fill="url(#csh${n})"/></g><path d="${LIE}" ${k}/>
<path d="M131 186c-7-17 3-34 22-35" ${ln(2.2)} opacity=".85"/>
${catTail("M164 170C170 190 136 194 106 186", 12)}
${paw(60, 181.5, 10.5, 6.5)}${paw(86, 183, 10.5, 6.5)}
<g class="cat-head" transform="translate(-27 60) rotate(-6 100 80)">${catHead("sleep", n)}</g>
<g class="cat-zz" fill="${o.zz || C.line}" stroke="${o.zzOut || C.cream}" stroke-width="4" stroke-linejoin="round" paint-order="stroke" font-family="'Nunito', system-ui, sans-serif" font-weight="900" font-style="italic"><text x="138" y="98" font-size="20">z</text><text x="156" y="78" font-size="15">z</text><text x="170" y="62" font-size="11">z</text></g>`;
}
// nét mặt: idle (bình thường), happy (vui, giơ chân), study (đeo kính, vở mở), sleep (nằm ngủ), gossip (liếc mắt, ôm tách trà), sad (buồn)
const catArt = (mood, n, o = {}) => hand(mood === "sleep" ? catLie(n, o) : catSit(mood, n, o));
function catSvg(mood = "idle", o = {}) {
  return `<svg class="cat cat-${mood} ${o.cls || ""}" viewBox="0 0 200 200" aria-hidden="true">${catArt(mood, ++catN, o)}</svg>`;
}
// khuôn mặt nhỏ (ảnh đại diện trong khung chat): chỉ đầu và tai, nét dày hơn để nhìn rõ ở cỡ 24–32px
function catFace(mood = "idle") {
  const C = CAT, S = `stroke="${C.line}" stroke-width="5.5" stroke-linejoin="round" stroke-linecap="round"`;
  const eyes = mood === "happy" ? `<path d="M71 87q8-10 16 0M113 87q8-10 16 0" fill="none" stroke="${C.ink}" stroke-width="6" stroke-linecap="round"/>`
    : mood === "gossip" ? `<path d="M70 81h18M112 81h18" fill="none" stroke="${C.ink}" stroke-width="5.5" stroke-linecap="round"/><path d="M75 82.5a6.5 7.5 0 0 0 13 0zM117 82.5a6.5 7.5 0 0 0 13 0z" fill="${C.ink}"/>`
    : `<ellipse cx="79" cy="84" rx="7.5" ry="8.5" fill="${C.ink}"/><ellipse cx="121" cy="84" rx="7.5" ry="8.5" fill="${C.ink}"/>`;
  const ear = (d) => `<path d="${d}" fill="${C.gin}" ${S}/>`;
  return `<svg class="cat-face" viewBox="36 16 128 98" aria-hidden="true">${ear("M56.8 68C53.8 56 54.2 42 57.5 31c.9-2.4 3.6-2.8 5.5-1.2C71 36 79 42.5 85.5 49.5z")}${ear("M143.2 68C146.2 56 145.8 42 142.5 31c-.9-2.4-3.6-2.8-5.5-1.2C129 36 121 42.5 114.5 49.5z")}<path d="${HEAD}" fill="${C.fur}" ${S}/><path d="M56 66c8-13 24-22 44-22s36 9 44 22c-10 1-18 3-24 2.5-10-1.8-16-7-20-14-4 7-10 12.2-20 14-6 .5-14-1.5-24-2.5z" fill="${C.gin}"/><path d="${HEAD}" fill="none" ${S}/>${eyes}<path d="M94.5 90q5.5-2.5 11 0-1.5 5.5-5.5 6.5-4-1-5.5-6.5z" fill="${C.nose}"/><ellipse cx="62" cy="96" rx="8" ry="5" fill="${C.blush}" opacity=".7"/><ellipse cx="138" cy="96" rx="8" ry="5" fill="${C.blush}" opacity=".7"/></svg>`;
}
// ---------- góc hiên gỗ ở màn Hôm nay: tường kem, cửa sổ, lan can có chậu cây, cột gỗ, khoảng vườn; mèo ngồi giữa sàn ----------
const leafAt = (x, y, l, deg, w, f) => `<path transform="translate(${x} ${y}) rotate(${deg})" d="M0 0C${w} ${-l * .3} ${w} ${-l * .78} 0 ${-l}C${-w} ${-l * .78} ${-w} ${-l * .3} 0 0z" fill="${f}" stroke="${CAT.line}" stroke-width="1.2" stroke-linejoin="round"/>`;
const flowerAt = (x, y, r, f) => `<g transform="translate(${x} ${y})">${[0, 72, 144, 216, 288].map((a) => `<circle cx="${(r * Math.sin(a * Math.PI / 180)).toFixed(1)}" cy="${(-r * Math.cos(a * Math.PI / 180)).toFixed(1)}" r="${(r * .74).toFixed(1)}" fill="${f}"/>`).join("")}<circle r="${(r * .5).toFixed(1)}" fill="${CAT.gold}"/></g>`;
function sceneSvg(mood = "idle", o = {}) {
  const n = ++catN, C = CAT, night = mood === "sleep", L = ln(1.7), F = L.replace('fill="none" ', ""), T = ln(1.2), TF = T.replace('fill="none" ', "");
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
  // đồ vật cạnh mèo đổi theo tình hình: đệm ngủ và đèn lồng, ấm trà, hay cuốn vở với cây bút chì
  const pencil = (x, y, deg) => `<g transform="translate(${x} ${y}) rotate(${deg})"><path d="M0-1.9h20l5.5 1.9-5.5 1.9H0z" fill="${C.gold}" stroke="${C.line}" stroke-width="1.2" stroke-linejoin="round"/><path d="M20-1.9v3.8" fill="none" stroke="${C.line}" stroke-width="1"/><path d="M0-1.9h3.6v3.8H0z" fill="${C.ear}" stroke="${C.line}" stroke-width="1.2" stroke-linejoin="round"/></g>`;
  const prop = night ? ""
    : mood === "gossip" ? `<g transform="translate(-14 -6)"><path d="M131 166c-6-1-9-5-9-10" ${ln(4.5, C.line)}/><path d="M131 166c-6-1-9-5-9-10" ${ln(2, C.butter)}/><path d="M154 162c7-1 8 9 0 10" ${L}/><path d="M131 170c0-8 5-13 12-13s12 5 12 13c0 6-5 9-12 9s-12-3-12-9z" fill="${C.butter}" ${F}/><path d="M136 158.5c2-2.5 12-2.5 14 0" ${L}/><circle cx="143" cy="155" r="2.2" fill="${C.pot2}" stroke="${C.line}" stroke-width="1.3"/><path transform="translate(143 169) scale(.34) translate(-12 -13.6)" d="${HEART}" fill="${C.nose}"/></g>`
    : `<g transform="translate(-12 -8)">${mood === "study" ? "" : `<path d="M126 171l27-4.5 3.5 9-27 4.5z" fill="${C.pot2}" ${F}/><path d="M129.5 180l27-4.5 .8 2.2-27 4.5z" fill="${C.paper}" ${TF}/>`}${pencil(mood === "study" ? 132 : 136, mood === "study" ? 181 : 187, -7)}</g>`;
  const dark = night ? `<path d="${box(-6, -6, 372, 212)}" fill="#49314f" opacity=".5"/><circle cx="318" cy="80" r="26" fill="url(#glw${n})" opacity=".45"/><circle cx="318" cy="80" r="9.5" fill="#fff3c9"/><circle cx="322" cy="77" r="8" fill="#6f5674" opacity=".0"/>
${sparkAt(300, 64, .5, "#fff3c9")}${sparkAt(348, 98, .42, "#fff3c9")}${sparkAt(336, 66, .3, "#fff3c9")}
<path d="${box(28, 46, 48, 44)}" fill="#ffe08a" opacity=".9"/><path d="M52 46v44M28 68h48" ${ln(3.6, C.wood3)}/><circle cx="52" cy="68" r="50" fill="url(#glw${n})" opacity=".4"/>
<circle cx="112" cy="161" r="46" fill="url(#glw${n})" opacity=".75"/><path d="M106 147c0-8 12-8 12 0" ${L}/><path d="${box(104, 147, 16, 4)}" fill="${C.wood3}" ${F}/><path d="${box(105.5, 151, 13, 17)}" fill="#fff0b3" ${F}/><path d="${box(103.5, 168, 17, 3.6)}" fill="${C.wood3}" ${F}/><path d="M112 151v17" ${T} opacity=".6"/><path d="M128 171c0-9 34-14 78-14s78 5 78 14-34 12-78 12-78-3-78-12z" fill="${C.butter}" ${F}/><path d="M142 173c16 5 40 6.5 64 6.5s48-1.5 64-6.5" ${ln(1.2)} stroke-dasharray="3 5" opacity=".55"/>`
    : `<path d="M360 25h-58L206 200h82z" fill="url(#bem${n})" opacity=".55"/>`;
  const fx = night ? "" : mood === "sad" ? `<g class="scene-fx">${leafAt(252, 74, 10, 52, 3.6, "#eaa65a")}${leafAt(118, 178, 9, 108, 3.2, "#e9b76a")}</g>` : `<g class="scene-fx">${mood === "happy" ? "" : heartAt(124, 64, .62) + heartAt(256, 78, .46)}${sparkAt(106, 86, .55)}${sparkAt(254, 48, .8)}${sparkAt(170, 40, .4)}</g>`;
  // viền ren trên cùng: dải kem có hàng tim vàng, mép múi tròn lót một lớp vàng bơ
  let sc = "", hs = "";
  for (let x = 10; x < 360; x += 20) { sc += `<circle cx="${x}" cy="10" r="10.6"/>`; if (x > 10 && x < 350) hs += `<path transform="translate(${x} 9.6) scale(.4) translate(-12 -13.6)" d="${HEART}" fill="${C.gold}"/>`; } // hai múi ngoài cùng bị góc bo của thẻ che, nên không đặt tim ở đó
  const lace = `<g fill="${C.butter}"><rect width="360" height="12.5"/>${sc.replace(/cy="10" r="10.6"/g, 'cy="11.6" r="12.2"')}</g><g fill="${C.cream}"><rect width="360" height="10"/>${sc}</g>${hs}`;
  const cat = `<g transform="translate(${night ? 126 : 121} ${night ? 20.6 : 18.6}) scale(.8)">${catArt(mood, n, o)}</g>`;
  return `<svg class="scene scene-${night ? "night" : "day"} cat-${mood}" viewBox="0 0 360 200" aria-hidden="true">${defs}${hand(wall + garden + post + deck + rail + potA + potB + boxC + potR + bush + prop, 1)}${hand(dark, 1)}${cat}${fx}${lace}</svg>`;
}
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
