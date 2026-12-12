# Bộ hình dán nhân vật (`st/*.webp`)

Từ bản 28, nhân vật trong app là bộ hình dán mà chủ app đưa: 15 hình dán cắt rời (nền trong suốt, viền trắng ôm theo dáng, bóng đổ nhẹ) và 1 mặt tròn làm ảnh đại diện.
Hình được dùng nguyên như ảnh gốc, không vẽ lại. Đây là tranh của tác giả khác, chỉ dùng cho app cá nhân.
Từ bản 29, các icon chính cũng là hình các bé, lấy từ một bảng hình riêng (`st/ic.webp`, xem mục "Bảng icon hình" bên dưới).
Kho mã này công khai, nên **ảnh gốc và bộ hình dán không nằm trong kho**. Ở đây chỉ có mã để làm lại bộ hình dán từ ảnh gốc.

- Bộ hình dán được xuất bản kèm trang, trong thư mục `st/` của artifact. Trang trỏ tới ảnh bằng đường dẫn tương đối `st/<tên>.webp`.
- Lúc mở, app thử tải cả 16 ảnh. Ảnh nào hỏng thì thử lại một lần sau chừng 1,2 giây; vẫn hỏng thì app tự chuyển sang mèo vẽ nét (`parts/14-cat.js`) ở mọi màn, kể cả những hình đang hiện.
- Vì là tranh của người khác, nên giữ đường dẫn app ở chế độ riêng tư. Trang không ghi tên bộ truyện hay tên nhân vật (bộ kiểm thử có soát).

## Mười sáu ảnh

| Tệp | Nội dung | Dùng ở đâu |
| --- | --- | --- |
| `suit.webp` | giơ tay quyết tâm | tranh Hôm nay và bảng điểm lúc chưa có điểm |
| `back.webp` | "tớ về rồi đây" | tranh Hôm nay và bảng điểm khi đã có điểm (dưới 60) |
| `heart.webp` | bắn tim | tranh Hôm nay và bảng điểm từ 60 điểm, bảng báo dừng sớm một phiên thường |
| `haha.webp` | cười ha ha (ảnh gốc chỉ có nửa người) | tranh Hôm nay và bảng điểm khi đủ 100 điểm |
| `run.webp` | cả nhóm chạy | tranh Hôm nay và màn đồng hồ khi phiên tập trung đang chạy |
| `hug.webp` | ôm nhau ngủ | tranh Hôm nay ban đêm |
| `baby.webp` | em bé ngủ | màn giờ ngủ |
| `peek.webp` | ngó nghiêng hóng chuyện | màn bắt đầu trò chuyện với Mèo Tám |
| `look.webp` | nhìn chăm chú | màn trống của tab Học (chưa có tài liệu) |
| `clap.webp` | vỗ tay | ôn xong một lượt thẻ, hoàn thành phiên tập trung |
| `fly.webp` | bay đi | màn chọn phiên tập trung (chưa chạy) |
| `squish.webp` | mặt xị | bảng báo thoát phiên nghiêm |
| `welcome.webp` | chào mừng trở lại | bảng "Bạn vừa đi đâu thế?" |
| `startle.webp` | giật mình | bảng "Phiên tập trung đã dừng" |
| `confident.webp` | tự tin | màn trống luyện đề, thẻ chờ Claude soạn bài |
| `face.webp` | mặt bạn mèo tai xanh (tách từ hình `run`) | ảnh đại diện tròn cạnh câu trả lời của Mèo Tám |

Bảng "hình nào cho tình huống nào" nằm ở `CAT_AS` và các chỗ gọi `catSvg(..., { as: "<tên>" })` trong `parts/`.
Hình `haha` bị cắt phẳng ở đáy nên trong tranh Hôm nay được dán sát đáy tranh (`SCENE_SINK`), mép cắt khuất sau viền sóng trắng.

## Làm lại bộ hình dán từ ảnh gốc

Đặt ảnh gốc (nền trắng) vào `src/`, đặt tên như cột `file` trong `spec.json`. Hình `suit` lấy từ một ảnh chụp màn hình lớn nên có thêm vùng cắt `crop` và không cần phóng to.

```bash
cd artifact/st-tools
python3 -m venv venv && ./venv/bin/pip install ncnn numpy pillow
# mô hình phóng to waifu2x (CUNet, bản ncnn) của dự án waifu2x-ncnn-vulkan
mkdir -p models && for f in noise0_scale2.0x_model noise1_scale2.0x_model; do for e in param bin; do
  curl -L -o models/$f.$e https://raw.githubusercontent.com/nihui/waifu2x-ncnn-vulkan/master/models/models-cunet/$f.$e; done; done

./venv/bin/python tools/diecut.py      # phóng to 4 lần các hình nhỏ (lưu ở x4/), tách nền, thêm viền trắng và bóng → out/st/<tên>.webp
./venv/bin/python tools/face.py        # ảnh đại diện tròn từ x4/run.png → out/st/face.webp
```

- `tools/diecut.py` in ra kích thước từng ảnh. Kích thước này phải khớp bảng `CAT_IMG` trong `parts/14-cat.js` (bộ kiểm thử có soát).
- `tools/upscale.py <ảnh vào> <ảnh ra>` phóng to riêng một ảnh.
- Thư mục `src/`, `x4/`, `out/`, `models/`, `venv/` và mọi tệp ảnh đã nằm trong `.gitignore` của thư mục này.

## Bảng icon hình (`st/ic.webp`)

Từ bản 29, các icon chính của app cũng là hình các bé: 5 tab ở thanh dưới, nút thống kê, chuỗi ngày, ô trống của từng màn, thẻ gợi ý, khung giờ, thẻ "việc nên làm ngay", ô tải tài liệu…
21 hình được cắt từ ảnh gốc và ghép thành một bảng 7 cột × 3 hàng, mỗi ô 192 px (1344 × 576, khoảng 220 kB): ô lớn để hình vẫn nét khi app hiện icon to (tới gần 90 px ở ô trống).

- Trang vẫn vẽ icon nét như cũ (`<svg class="i"><use href="#i-<tên>">`). Khối "Icon hình các bé" trong `parts/1g-cozy.html` lấy ô hình tương ứng làm nền của icon và ẩn nét vẽ.
  Bảng "tên icon → hình" nằm ở `map` trong `icons.json`; `scoped` là các icon chỉ đổi sang hình ở một chỗ (nút phát và dấu tích trong thẻ "việc nên làm ngay").
- Dấu điều khiển (đóng, thêm, quay lại, mũi tên, cài đặt, phát, gửi, dừng, sao chép, dán, mở ngoài, tải lại, xoá, dấu tích, âm lượng) vẫn là nét vẽ cho dễ nhận ra.
  Thẻ cài đặt, nút chọn loại khung giờ, huy hiệu phiên nghiêm, dòng mục tiêu và icon cỡ nhỏ (`.xs`) cũng giữ nét vẽ.
- Lúc mở, `probeIc()` trong `parts/14-cat.js` tải thử `st/ic.webp`. Hỏng thì thử lại một lần sau chừng 1,2 giây; vẫn hỏng thì trang được đặt `data-ic="svg"` và mọi icon quay về nét vẽ.
  Trình duyệt cũ không hiểu `:has()` thì luôn thấy nét vẽ.

Làm lại bảng icon (cần `x4/` từ `tools/diecut.py` ở trên):

```bash
cd artifact/st-tools
./venv/bin/python tools/icons.py       # cắt 21 hình theo icons.json → out/ic/<khoá>.png, out/st/ic.webp, out/ic.css, out/ic-check.png
```

- Ảnh chụp dùng riêng cho bảng icon đặt trong `src/`, tên như cột `src` của `icons.json`; `x4:<tên>` là hình đã phóng to trong `x4/`.
- Mỗi hình có `box` (khung cắt trong ảnh gốc) và `opt`: `seeds` (các điểm nằm trên nhân vật cần giữ, tính theo tỉ lệ khung), `erase` (ô `[x0, y0, x1, y1]` hay đa giác tô về màu nền trước khi cắt, để bỏ chữ và hình bên cạnh),
  `close` (độ khép các khe hở giữa nét), `flat` (cạnh mà ảnh gốc đã cắt phẳng sẵn, như hình nửa người),
  `seal` (cạnh mà nét thân nhạt dần, không có nét khép: kẻ một đường khép vô hình chỉ trong mặt nạ nét để nền không lọt vào khoét lủng thân; hình không bị vẽ thêm gì),
  `speck` (bỏ các vạch, chấm rời nhỏ hơn số điểm ảnh này rải quanh hình, để chúng không bám vào viền hình dán).
  Lòng hình kín nét hở (như đám mây vẽ phác) được tự lấp trắng: hình dán không có lỗ thủng.
- `cell` (đầu tệp) là cỡ ô, hiện 192 px; `pad` là lề trong mỗi ô, hiện 4 px. Lề nhỏ thì hình to hơn trong ô tròn.
  CSS đặt vị trí ô theo phần trăm nên đổi cỡ ô không phải sửa CSS; cỡ hình trên màn do CSS quyết định (khung chứa có hình thì to ra, xem `--cp` trong parts/1g-cozy.html).
- `anchor` `[x, y]` (tuỳ chọn, mặc định `[0.5, 0.5]`) là điểm của hình được đặt vào tâm ô, tính theo tỉ lệ chiều ngang và chiều dọc của hình.
  Dùng để đặt trọng tâm cả khối hình (tính cả đuôi, khăn giấy bay…) vào giữa ô khi trọng tâm lệch hẳn khỏi giữa khung cắt, ví dụ `[0.45, 0.5]` cho hình khăn giấy bay sang phải.
  Không neo theo mặt: hình có đuôi dài mà neo cho mặt vào giữa thì cả thân lẫn đuôi bị đẩy lệch, trong ô tròn nhìn rõ khoảng hở hai bên không đều.
  Soát bằng cách đo trọng tâm (theo độ đục) và tâm khung của từng ô: cả hai nên ở quanh 0,5.
  Hình được thu nhỏ vừa đủ để cả phần xa tâm nhất vẫn nằm trong lề.
- Khung cắt phải ôm trọn nét viền của nhân vật. Nếu khung cắt ngang qua mặt hay thân (vốn trắng như nền), nền bên ngoài lọt vào và khoét lủng chỗ đó.
  Muốn bỏ chữ hay hình nằm sát bên thì nới khung cho trọn nhân vật rồi xoá phần thừa bằng `erase`.
  Ngược lại, mảnh hình bên cạnh lọt vào mép khung sẽ dính vào viền và bị cắt thành mép thẳng: xoá nó bằng `erase`.
- Soát bằng mắt `out/ic-check.png` (bảng hình trên nền tối) trước khi xuất bản: mặt và thân phải kín, viền trắng đều, không còn vụn nét.
- Đổi `order` hay `map` thì thay khối quy tắc sinh tự động trong "Icon hình các bé" ở `parts/1g-cozy.html` (từ dòng `html:not([data-ic="svg"]) svg.i:has(` đầu tiên đến `svg.i > use { visibility: … }`) bằng nội dung `out/ic.css`.
  Cỡ hình ở từng chỗ (biến `--pic`, `--cp`) nằm ngay dưới khối đó.

## Dùng bộ hình dán

- Xuất bản: đưa 16 tệp hình dán và `ic.webp` lên cùng trang với đường dẫn `st/<tên>.webp`.
- Kiểm thử với hình dán: `ST_DIR=/đường/dẫn/out/st node qa.cjs` (xem `../qa/README.md`). Không đặt `ST_DIR` thì bộ kiểm thử chạy với mèo vẽ nét dự phòng.
