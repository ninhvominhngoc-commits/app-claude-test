// ================= bé mèo Tám: linh vật vẽ nét nâu mềm, đổi nét mặt theo tình hình học =================
// Nhân vật tự vẽ cho app này (mèo kem đốm cam đào), không dựa trên nhân vật có sẵn nào.
const CAT = { line: "#8a5a44", fur: "#fffaf0", patch: "#ffc9a0", ear: "#ffb8c8", ink: "#4f3428", nose: "#f58ea3", blush: "#ffb3c4", cup: "#ffe08a", book: "#ffb3c6" };
let catN = 0;
// nét mặt: idle (bình thường), happy (vui), study (đeo kính, ôm sách), sleep (ngủ), gossip (liếc mắt, cầm tách trà), sad (buồn)
function catFaceParts(mood) {
  const C = CAT, L = `fill="none" stroke="${C.ink}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"`;
  const dot = (x) => `<ellipse class="cat-eye" cx="${x}" cy="101" rx="5" ry="5.8" fill="${C.ink}"/><circle cx="${x - 1.7}" cy="98.8" r="1.7" fill="#fff"/>`;
  const nose = `<path d="M96.6 108.4q3.4-1.8 6.8 0-1 3.8-3.4 4.2-2.4-.4-3.4-4.2z" fill="${C.nose}" stroke="${C.line}" stroke-width="1.2" stroke-linejoin="round"/>`;
  const smile = `<path d="M100 112.6c-.6 5-7.6 6.2-10 1.6M100 112.6c.6 5 7.6 6.2 10 1.6" fill="none" stroke="${C.line}" stroke-width="2.4" stroke-linecap="round"/>`;
  const blush = `<ellipse cx="63" cy="114" rx="8.5" ry="5.2" fill="${C.blush}" opacity=".75"/><ellipse cx="137" cy="114" rx="8.5" ry="5.2" fill="${C.blush}" opacity=".75"/>`;
  if (mood === "happy") return `<path d="M71 103q7-9 14 0M115 103q7-9 14 0" ${L}/>${nose}<path d="M91.5 113.5q8.5 11 17 0z" fill="${C.nose}" stroke="${C.line}" stroke-width="2.2" stroke-linejoin="round"/>${blush}`;
  if (mood === "sleep") return `<path d="M71 100q7 7 14 0M115 100q7 7 14 0" ${L}/>${nose}${smile}${blush}`;
  if (mood === "gossip") return `<path d="M71.5 99h13.5M115.5 99h13.5" ${L}/><path d="M75 100.5a4.6 5.4 0 0 0 9.2 0zM119 100.5a4.6 5.4 0 0 0 9.2 0z" fill="${C.ink}"/>${nose}<path d="M100 112.6c-.6 4.6-6.6 5.6-9 2.4M100 112.6c1 5.2 8.6 5.4 11-1" fill="none" stroke="${C.line}" stroke-width="2.4" stroke-linecap="round"/>${blush}`;
  if (mood === "sad") return `<path d="M70 93l13-4M130 93l-13-4" fill="none" stroke="${C.line}" stroke-width="2.6" stroke-linecap="round"/>${dot(78)}${dot(122)}${nose}<path d="M93 118q7-6 14 0" fill="none" stroke="${C.line}" stroke-width="2.4" stroke-linecap="round"/>${blush}<path d="M147 58c4 6 6 9 6 12a6 6 0 0 1-12 0c0-3 2-6 6-12z" fill="#cfeaf5" stroke="${C.line}" stroke-width="2" stroke-linejoin="round"/>`;
  if (mood === "study") return `<g fill="#fff" opacity=".7"><circle cx="78" cy="101" r="12.5"/><circle cx="122" cy="101" r="12.5"/></g>${dot(78)}${dot(122)}${nose}${smile}${blush}<g fill="none" stroke="${C.line}" stroke-width="2.6" stroke-linecap="round"><circle cx="78" cy="101" r="12.5"/><circle cx="122" cy="101" r="12.5"/><path d="M90.5 100q9.5-5 19 0"/></g>`;
  return `${dot(78)}${dot(122)}${nose}${smile}${blush}`;
}
function catSvg(mood = "idle", o = {}) {
  const n = ++catN, C = CAT, S = `stroke="${C.line}" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round"`;
  const HEAD = "M42 96C42 64 68 46 100 46s58 18 58 50c0 27-26 41-58 41S42 123 42 96z", BODY = "M70 128C54 160 62 188 100 188s46-28 30-60z";
  let prop = "";
  if (mood === "gossip") prop = `<g class="cat-steam" fill="none" stroke="${C.line}" stroke-width="2.2" stroke-linecap="round" opacity=".7"><path d="M140 144q-3-2.5 0-5t0-5"/><path d="M151 144q-4-4.5 0-9t0-9"/></g>
<ellipse cx="140" cy="181" rx="23" ry="5" fill="#fff" ${S}/><path d="M122 147h36v9a18 16 0 0 1-36 0z" fill="${C.cup}" ${S}/><path d="M158 151h3.5a6.5 6.5 0 0 1 0 13H156" fill="none" ${S}/><path d="M127 153h26" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".8"/>
<ellipse cx="121" cy="165" rx="9.5" ry="7.5" fill="${C.fur}" ${S}/>`;
  if (mood === "study") prop = `<path d="M56 166q22-9 44 0 22-9 44 0v26q-22-9-44 0-22-9-44 0z" fill="${C.book}" ${S}/><path d="M61 163q20-8 39 1 19-9 39-1v24q-20-8-39 1-19-9-39-1z" fill="#fff" ${S}/><path d="M100 164v24" fill="none" ${S}/>
<path d="M69 172q10-3 21 0M69 179q10-3 21 0M110 172q10-3 21 0M110 179q10-3 21 0" fill="none" stroke="${C.line}" stroke-width="1.6" stroke-linecap="round" opacity=".45"/>
<ellipse cx="66" cy="168" rx="9" ry="7" fill="${C.fur}" ${S}/><ellipse cx="134" cy="168" rx="9" ry="7" fill="${C.fur}" ${S}/>`;
  const extra = mood === "sleep" ? `<g class="cat-zz" fill="${o.zz || C.line}" stroke="${o.zzOut || "#fff"}" stroke-width="4" stroke-linejoin="round" paint-order="stroke" font-family="'Baloo 2', 'Nunito', system-ui, sans-serif" font-weight="800"><text x="164" y="46" font-size="22">z</text><text x="180" y="27" font-size="16">z</text></g>`
    : mood === "happy" ? `<g class="cat-hearts"><path d="M160 46c-4.5-7-15-3-12.5 5 1.5 5 8 8.5 12.5 12 4.5-3.5 11-7 12.5-12 2.5-8-8-12-12.5-5z" fill="#ff8fa8" stroke="${C.line}" stroke-width="2.4" stroke-linejoin="round"/><path d="M34 40c-2.6-4-8.6-1.7-7.2 2.9.9 2.9 4.6 4.9 7.2 6.9 2.6-2 6.3-4 7.2-6.9 1.4-4.6-4.6-6.9-7.2-2.9z" fill="#ffc4d3" stroke="${C.line}" stroke-width="2" stroke-linejoin="round"/></g>` : "";
  const paws = mood === "study" || mood === "gossip" ? (mood === "gossip" ? `<ellipse cx="84" cy="181" rx="11" ry="8" fill="${C.fur}" ${S}/>` : "") : `<ellipse cx="84" cy="181" rx="11" ry="8" fill="${C.fur}" ${S}/><ellipse cx="116" cy="181" rx="11" ry="8" fill="${C.fur}" ${S}/>`;
  return `<svg class="cat cat-${mood} ${o.cls || ""}" viewBox="0 0 200 200" aria-hidden="true"><defs><clipPath id="cth${n}"><path d="${HEAD}"/></clipPath><clipPath id="ctb${n}"><path d="${BODY}"/></clipPath></defs>
<ellipse cx="100" cy="190" rx="50" ry="6.5" fill="${C.line}" opacity=".13"/>
<g class="cat-tail"><path d="M130 174C166 182 184 152 168 128" fill="none" stroke="${C.line}" stroke-width="16.5" stroke-linecap="round"/><path d="M130 174C166 182 184 152 168 128" fill="none" stroke="${C.fur}" stroke-width="10" stroke-linecap="round"/><path d="M130 174C166 182 184 152 168 128" pathLength="100" fill="none" stroke="${C.patch}" stroke-width="10" stroke-linecap="round" stroke-dasharray="30 100" stroke-dashoffset="-70"/></g>
<path d="${BODY}" fill="${C.fur}" ${S}/><path d="M54 152C60 141 73 136 85 138C85 151 77 163 61 170z" fill="${C.patch}" clip-path="url(#ctb${n})"/><path d="${BODY}" fill="none" ${S}/>
${paws}
<g class="cat-head"><path d="M50 80C45 58 49 38 57 28c2-3 6-3 9-1 12 8 23 17 32 27z" fill="${C.fur}" ${S}/><path d="M150 80C155 58 151 38 143 28c-2-3-6-3-9-1-12 8-23 17-32 27z" fill="${C.patch}" ${S}/>
<path d="M59 66C56 53 58 43 62 36c8 5 15 11 21 17z" fill="${C.ear}"/><path d="M141 66C144 53 142 43 138 36c-8 5-15 11-21 17z" fill="${C.ear}"/>
<path d="${HEAD}" fill="${C.fur}" ${S}/><path d="M112 40C140 38 164 62 164 96C152 86 141 88 133 79C124 69 122 54 112 40z" fill="${C.patch}" clip-path="url(#cth${n})"/><path d="${HEAD}" fill="none" ${S}/>
<path class="cat-fine" d="M45 105l-14-3M45 112l-13 3M155 105l14-3M155 112l13 3" fill="none" stroke="${C.line}" stroke-width="2.2" stroke-linecap="round" opacity=".7"/>
${catFaceParts(mood)}</g>
${prop}${extra}</svg>`;
}
// khuôn mặt nhỏ (ảnh đại diện trong khung chat, nhãn): chỉ đầu và tai, nét dày hơn để nhìn rõ ở cỡ 24–32px
function catFace(mood = "idle") {
  const C = CAT, S = `stroke="${C.line}" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"`;
  const eyes = mood === "happy" ? `<path d="M68 104q9-11 18 0M114 104q9-11 18 0" fill="none" stroke="${C.ink}" stroke-width="7" stroke-linecap="round"/>`
    : mood === "gossip" ? `<path d="M68 99h18M114 99h18" fill="none" stroke="${C.ink}" stroke-width="6.5" stroke-linecap="round"/><path d="M73 101a7 8 0 0 0 14 0zM119 101a7 8 0 0 0 14 0z" fill="${C.ink}"/>`
    : `<ellipse cx="77" cy="101" rx="8" ry="9" fill="${C.ink}"/><ellipse cx="123" cy="101" rx="8" ry="9" fill="${C.ink}"/>`;
  return `<svg class="cat-face" viewBox="30 16 140 130" aria-hidden="true"><path d="M50 80C45 58 49 38 57 28c2-3 6-3 9-1 12 8 23 17 32 27z" fill="${C.fur}" ${S}/><path d="M150 80C155 58 151 38 143 28c-2-3-6-3-9-1-12 8-23 17-32 27z" fill="${C.patch}" ${S}/>
<path d="M42 96C42 64 68 46 100 46s58 18 58 50c0 27-26 41-58 41S42 123 42 96z" fill="${C.fur}" ${S}/>${eyes}<path d="M93 110q7-3 14 0-2 7-7 8-5-1-7-8z" fill="${C.nose}"/><ellipse cx="59" cy="117" rx="9" ry="6" fill="${C.blush}" opacity=".8"/><ellipse cx="141" cy="117" rx="9" ry="6" fill="${C.blush}" opacity=".8"/></svg>`;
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
const HEART = "M12 20.5s-8-4.8-8-10.7A4.6 4.6 0 0 1 12 7a4.6 4.6 0 0 1 8 2.8c0 5.9-8 10.7-8 10.7z";
const heartsHtml = (score) => `<span class="hearts" aria-hidden="true">${[0, 1, 2, 3, 4].map((i) => heartOne((score - i * 20) / 20)).join("")}</span>`;
// một trái tim tô đầy theo tỉ lệ 0–1 (dùng cho 5 tim điểm hôm nay và khung phim tuần)
function heartOne(p) {
  const w = Math.round(clamp(p, 0, 1) * 100), g = `<svg viewBox="0 0 24 24"><path d="${HEART}"/></svg>`;
  return `<span class="heart">${g}${w > 0 ? `<span class="heart-on" style="width:${w}%">${g}</span>` : ""}</span>`;
}
// tấm lót ren tròn sau lưng mèo: viền 18 múi tròn, lỗ ren, đường khâu chấm
function doilySvg() {
  const N = 18, R = 82, f = (v) => v.toFixed(1), at = (k, r) => { const a = (k / N) * Math.PI * 2 - Math.PI / 2; return [100 + r * Math.cos(a), 100 + r * Math.sin(a)]; };
  const r = (R * Math.sin(Math.PI / N) + 0.05).toFixed(2), p0 = at(0, R);
  let d = `M${f(p0[0])} ${f(p0[1])}`, holes = "";
  for (let i = 0; i < N; i++) { const q = at(i + 1, R), h = at(i + 0.5, R + 3); d += `A${r} ${r} 0 0 1 ${f(q[0])} ${f(q[1])}`; holes += `<circle cx="${f(h[0])}" cy="${f(h[1])}" r="2.6"/>`; }
  return `<svg class="doily" viewBox="0 0 200 200" aria-hidden="true"><path d="${d}z" fill="#ffdde6" stroke="${CAT.line}" stroke-width="2.4" stroke-linejoin="round"/><g fill="#fffdf7" stroke="${CAT.line}" stroke-width="1.2">${holes}</g><circle cx="100" cy="100" r="70" fill="#fff7e3" stroke="${CAT.line}" stroke-width="2" stroke-dasharray="1 7" stroke-linecap="round"/></svg>`;
}
