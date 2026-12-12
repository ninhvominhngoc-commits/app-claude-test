# Viền "nét mực vẽ tay" (`khung.py`)

Từ bản 30, viền của thẻ, hàng, nút, ô nhập và bong bóng chat trong app được vẽ như nét của icon hình: màu nâu hồng dịu `#7a5560`
(nhạt hơn nét của các bé, không phải đen), nét đều tay, chỉ đậm hơn rất ít ở cạnh dưới, gợn rất nhẹ để nhìn ổn định,
bám đúng góc bo của từng loại khung.

Nét mảnh cỡ nét viền của icon hình khi hiện trên máy: khoảng 1,2 px ở cạnh trên và cạnh trái, 1,3 px ở cạnh dưới. Bản 30 đầu tiên dùng
nét 2–3,3 px màu nâu than, trông nặng hơn hẳn nét icon nên icon như bị quá nhiều chi tiết. Bản thử kế tiếp dùng nét 1,1–1,45 px
đậm nhạt không đều, nhìn chưa ổn định. Dải bóng hồng dưới nút và thẻ mỏng 1–3 px, màu hồng nhạt.

Muốn thử màu khác: `KHUNG_INK="#664650" python3 ui-tools/khung.py` (màu nét) và `KHUNG_ACCENT=…` (màu nét khi ô nhập đang được chọn).
Đổi màu nét thì đổi luôn `--outline` trong `parts/1g-cozy.html` cho khớp.

- `khung.py` sinh mỗi loại viền thành một ảnh SVG nhỏ (một vòng nét tô kín, không có chữ hay hình của ai) và in ra các biến CSS `--hd-<tên>`
  dùng cho `border-image` (lát cắt 9 ô: bốn góc giữ nguyên, bốn cạnh kéo giãn theo cỡ khung).
- Từ bản 31, phần giữa của mỗi ảnh chỉ là một đoạn nét thẳng 4 px (`MID` trong `khung.py`): trình duyệt chỉ việc kéo giãn đoạn đó.
  Trước đó phần giữa dài 64 px, khung nào chỉ dư ra vài px (nút cao 43 px, ô ngày, ô chữ "Fr", thanh tab ở màn hẹp…) thì máy phải ép
  64 px vào vài px; iPhone để lọt nét cung góc vào chỗ nối, thành vạch mờ chạy ngang nút hoặc chỗ gãy nhỏ trên nét viền.
- Nút viên thuốc và nút tròn (`.btn`, chip, ô chọn, thanh chọn Tổng/Ngày/Tuần, nút Bắt đầu, nút tròn đầu trang, ô tròn chứa hình…)
  không dùng ảnh viền: hình đơn giản nên dùng viền liền của trình duyệt (`border: var(--bw) solid var(--outline)`, `border-radius: 999px`),
  nét trơn đều ở mọi chiều cao. Ghép 9 mảnh cho viên thuốc thì gãy nhẹ ở chỗ nối mảnh góc với mảnh cạnh (thấy rõ trên iPhone).
- Đường giữa nét nằm đúng mép ngoài của khung (`border-image-outset: 2px`), nửa nét trong nửa nét ngoài, nên nền không lòi ra ngoài nét
  và chữ bên trong không bị nét đè. Khung vẫn có viền thường `--bw` (1,5 px) cùng màu để giữ bố cục, ảnh viền chỉ vẽ đè lên.
- Ảnh viền không hiện được (trình duyệt cũ, lỗi ảnh) thì trình duyệt tự vẽ lại viền thường 1,5 px cùng màu.
- Khung viền đứt (ô gợi ý, ô trống, mẹo nhớ) giữ viền đứt như cũ. Thẻ nhãn nhỏ (`.tag`), công tắc, thanh tiến độ và chấm tiến độ giữ viền thường.
- Luật CSS viết tắt `border: …` xoá luôn `border-image`. Luật như thế mà đứng sau khối "Nét mực vẽ tay" (cuối `parts/1g-cozy.html`)
  hoặc mạnh hơn bộ chọn trong khối đó thì phải ghi lại `border-image`.

| Biến | Góc bo | Dùng cho |
| --- | --- | --- |
| `--hd-card`, `--hd-card2` | `24px 20px 26px 22px / 22px 26px 20px 24px` | `.tile`, `.card`, `.now-card`, `.timer-card`… (`card2` cho thẻ thứ chẵn, để hai thẻ cạnh nhau không giống hệt) |
| `--hd-row` | `18px 20px 17px 21px / 20px 17px 21px 18px` | `.ev`, `.deck-row`, `.mail`, `.rule`, ô gợi ý ở màn Hỏi bài |
| `--hd-big` | `26px` | `.tabbar .in`, `.sheet`, `.lcd` |
| `--hd-hero` | `26px 24px 28px 24px / 24px 28px 24px 26px` | `.cat-hero` (tranh Hôm nay) |
| `--hd-bar` | `22px 20px 24px 20px / 20px 24px 20px 22px` | `.exam-bar` (dải đếm ngày thi) |
| `--hd-face` | `28px 24px 30px 26px / 26px 30px 24px 28px` | mặt thẻ ôn |
| `--hd-md`, `--hd-bubble` | `22px 22px 22px 8px`, `22px 22px 8px 22px` | lời gia sư, câu hỏi của mình |
| `--hd-soft` | `16px` | `.ins-grid div`, `.f-notes`, `.notice` |
| `--hd-r18`, `--hd-r15`, `--hd-r12` | `18px`, `15px`, `12px` | nút chấm thẻ, hai ô nút ở đầu trang Lịch, ô kỷ lục, bìa môn, ô số ngày thi, ô icon vuông… |
| `--hd-day`, `--hd-date` | `16px`, `14px` | ô ngày ở Lịch; ô ngày của từng việc và ô nhập |
| `--hd-field` | `24px` | ô gõ câu hỏi |
| `--hd-field-on`, `--hd-input-on` | như `field`, `date` | cùng hình nhưng nét hồng đậm, khi ô nhập đang được chọn |
| `--hd-blob-l` | `50% 46% 52% 48% / 48% 52% 46% 50%` | icon tròn méo của ô trống (96 px khi có hình các bé) |

Đổi góc bo hay cỡ của một loại khung trong CSS thì sửa bảng `FRAMES` trong `khung.py` cho khớp
(lát cắt S phải lớn hơn góc bo lớn nhất + 2), rồi:

```bash
cd artifact
python3 ui-tools/khung.py > /tmp/khung.css   # dán khối :root { --hd-… } vào mục "Nét mực vẽ tay" ở cuối parts/1g-cozy.html
bash build.sh
```

# Chi tiết văn phòng phẩm (`deco.py`)

Bản 30 lấy gợi ý từ bộ ảnh mẫu về chi tiết và phông chữ, nhưng **vẽ lại từ đầu bằng SVG/CSS chứ không cắt ảnh**. Ảnh mẫu là ảnh
chụp màn hình độ phân giải thấp, có chữ ký và dòng "không đăng lại". Hình vẽ vector thì nét sắc ở mọi cỡ màn hình.

- `deco.py` vẽ các chi tiết nhỏ và in ra SVG (`python3 ui-tools/deco.py`) hoặc giá trị `url("data:image/svg+xml,…")` để dán vào CSS
  (`python3 ui-tools/deco.py --css`). Nét cùng màu nâu hồng `#7a5560` với viền khung. Kết quả cố định.
  - sao bốn cánh vẽ kiểu pixel (vàng bơ, viền nâu, đốm sáng trắng): bản 30–31 đặt cạnh tiêu đề trang, từ bản 32 không dùng nữa (nhãn tiêu đề áp phích có sao riêng);
  - kẹp tài liệu tím phấn có khoen tròn và mép dưới gợn vỏ sò, kẹp giữa mép trên thẻ "Tuần này" ở Hôm nay (góc phải thẻ có mũi tên nên kẹp không đặt ở đó) và lệch phải trên thẻ "Phân tích tuần này" ở Thống kê (`--clip-ring`). Bản đầu là kẹp bướm nhưng thu nhỏ thì nhìn giống cái cốc nên đã vẽ lại theo kiểu kẹp của các tờ ghi chú trong ảnh mẫu;
  - kẹp giấy hồng trên ô mail ở Hôm nay và trên thẻ tài liệu ở Học (`--clip-paper`);
  - đinh ghim hồng trên tờ ghi chú gợi ý và mẹo nhớ (`--pin`);
  - ruy băng khuông nhạc có nơ, nốt nhạc và hai lấp lánh ở cuối các trang chính.
- Phần làm bằng CSS trong `parts/1g-cozy.html`: giấy caro gingham (vàng bơ cho ghi chú, xanh bạc hà cho đồng hồ tập trung),
  giấy ô li cho mặt thẻ ôn tập.
- Chi tiết trang trí không nhận chạm (`pointer-events: none`) và nằm ngoài luồng chữ, nên không đổi chỗ bấm hay cách đọc màn hình.

# Nhãn tiêu đề kiểu áp phích (`poster.py`, từ bản 32)

Lời chào ở Hôm nay, tên các trang, tiêu đề hai bảng nổi (Thống kê, Tiến độ môn học) và tiêu đề màn mở đầu Hỏi bài là một nhãn kiểu áp phích
in lụa, theo phong cách một ảnh chữ áp phích người dùng gửi làm mẫu. Chỉ lấy phong cách, không chép chữ hay hình, ảnh mẫu không nằm trong kho mã.
Ảnh mẫu nền xanh coban, app đổi sang tím cho hợp bảng màu hồng của app (Bản 31 trở về trước: chữ có chân Yeseva One kiểu kim loại bóng màu hồng).

- Nền nhãn: quầng chuyển màu tím `--pt-field` phủ hai lớp hạt sần (`--pt-grain-dark`, `--pt-grain-light`), viền trắng 2,5 px như hình dán,
  bóng nâu hồng nhạt, góc bo hơi lệch như cắt tay, nhãn nghiêng −1,5 độ.
- Chữ: phông **League Gothic** (Google Fonts, có dấu tiếng Việt), viết hoa, màu kem `--pt-cream`. Ruột chữ có hạt mực nâu (`--pt-grain-ink`,
  cắt theo nét chữ bằng `background-clip: text`); trình duyệt không hỗ trợ thì chữ hiện màu kem trơn.
- `posterText(el, text)` trong `parts/3-core.js` tách chữ thành từng cụm ký tự bằng `Intl.Segmenter` (dấu tiếng Việt luôn đi cùng chữ, kể cả
  chữ gõ ở dạng tách dấu), mỗi chữ một độ nghiêng 1,5–6 độ (lần lượt trái, phải), độ nảy và độ cao riêng. Dáng chữ tính từ nội dung, nên cùng chữ
  thì cùng dáng ở mọi lần mở. Thẻ giữ nguyên chữ (`textContent`) và có `aria-label` cho trình đọc màn hình, phần chữ tách ra có `aria-hidden`.
  Lớp chữ tên là `ttl`, `ttl-w`, `ttl-c` (tên `pt` đã là bảng tuần hoàn trong `parts/1c-game.html`).
- Sao bốn cánh cạnh lõm nhiều màu (đỏ san hô, hồng, chanh, vàng bơ, có hạt tối như in lụa): một chùm ở góc trên bên trái nhãn (`--pt-spark-a`),
  một chùm ở cạnh phải (`--pt-spark-b`), một sao hồng đậu trên chữ thứ hai và một sao chanh ở chữ áp chót (chữ từ 5 ký tự). Sao không nhận chạm.
- Nhãn chừa lề cho sao ở góc: không ra ngoài màn hình 320 px, không đè đồng hồ, nút bên cạnh hay dòng phụ đề (có bài kiểm thử đo ở 320, 360 và 390 px).
- `poster.py` vẽ hạt sần và sao bằng SVG (nhiễu `feTurbulence`, không có ảnh chụp, mỗi ảnh vài trăm byte) rồi in khối biến CSS
  (`python3 ui-tools/poster.py --css`) để dán vào khối tiêu đề ở đầu `parts/1g-cozy.html`. Kết quả cố định.
