# Bộ kiểm thử app Sorbonne Copilot

Chạy toàn bộ kịch bản trên trang thật (thư viện thật, Claude và Gmail giả lập):

- người dùng mới, Hôm nay (bức tranh nền chấm bi: hồng ban ngày, xanh bạc hà khi đang tập trung, tím có trăng sao ban đêm; việc nên làm ngay, điểm và 5 trái tim, hình dán đổi theo tình hình học), lịch, tải lại trang;
- nhân vật: bộ hình dán (đúng hình cho từng tình huống, đúng tỉ lệ, nằm trọn trong khung, không đè lên dải ruy băng, hình nửa người không lộ mép cắt ở màn hẹp lẫn màn rộng) và mèo vẽ nét dự phòng khi ảnh không tải được (rớt mạng, thiếu tệp, hỏng giữa chừng; ảnh đứt một lần thì tải lại được);
- icon hình: bảng `st/ic.webp` đủ 7 × 3 ô, 5 tab mỗi tab một hình, dấu điều khiển (cài đặt, dấu +, nút phát) vẫn là nét vẽ, bảng không tải được (rớt mạng hay thiếu tệp) thì mọi icon quay về nét vẽ;
- Mèo Tám kể bài học như drama: chỉ dẫn gửi Claude, kể lại drama để được chấm /10, tiếng Việt, dừng giữa chừng, lỗi Claude;
- flashcards và phiên ôn, mail trường, kiểm tra tin, briefing, tải tài liệu (txt, ảnh, PDF có trang scan);
- tiến độ học, luyện đề, nhập lịch Moodle (.ics), hướng dẫn từng việc;
- phiên tập trung: phiên nghiêm (rời app, hết giờ khi vắng mặt, tải lại trang), phiên vắt qua nửa đêm, thống kê ngày / tuần / tháng / năm;
- lịch: dữ liệu kho chỉ đọc sau khi tải lại, thêm / sửa / xoá việc, dùng chung giữa các máy, đồng bộ Moodle (.ics), dải báo kỳ thi sắp tới, chẩn đoán hộp mail đang kết nối;
- khung giờ học tự bắt đầu, giờ ngủ che app, phân tích tuần;
- giao diện "tiệm kẹo hồng" (nền hồng chấm bi, thẻ trắng, nút và ô nhập viền nét nâu hồng dịu vẽ tay như nét của icon hình, góc bo nút khớp ảnh viền, nút và ruy băng hồng): bố cục 320–820px, chữ không tràn khỏi khung, hàng nút đồng hồ không nằm sát ngưỡng nhảy dòng, bảng màu không có đen và xanh nước biển, kiểm tra truy cập axe;
- biểu mẫu ở màn hẹp (320–390px): ô giờ và ô ngày đủ rộng cho chữ kèm nút chọn (hẹp quá thì xếp dọc), thẻ gập không dư khoảng trống, phần do trình duyệt tự vẽ (vùng chữ bôi chọn, ô đánh dấu, nút chọn giờ / ngày) cũng theo tông hồng và nâu;
- hai nút đầu trang Lịch (Đồng bộ Moodle, Lập kế hoạch) ở 320–390px: viên thuốc trắng trơn, chữ một dòng canh giữa, màn hẹp thì xếp hai hàng;
  mỗi nút có một bé núp sau lưng, ló người lên ở giữa mép trên: soát cấu trúc (hai bé ló cao bằng nhau, nằm giữa nút và trên đoạn thẳng của mép, không bị cắt hay che,
  viên thuốc vẽ đè lên phần hình nằm trong nút, không có lớp viền nào ôm quanh hình),
  rồi đo trên ảnh chụp ở mật độ 3× (393px và 360px): viền trên của nút liền một nét chạy phía trước bé, ngay dưới viền chỉ có nền nút, phía trên nút thấy rõ bé từ đỉnh đầu xuống sát mép.
  Không có bảng hình thì đó là hai nút viên thuốc thường với nét vẽ nhỏ.

```bash
cd artifact/qa
npm install marked@12.0.2 dompurify@3.1.6 mathjax@3.2.2 pdfjs-dist@3.11.174 axe-core@4.10.2 playwright
npm install @fontsource/baloo-2@5.3.1 @fontsource/nunito@5.3.1 @fontsource/yeseva-one@5.3.1   # không bắt buộc, xem bên dưới
node qa.cjs
```

- `mock.js` giả lập `window.claude` (db, user, sample, Gmail) nên không tốn lượt Claude thật.
- Bộ hình dán nhân vật (`st/*.webp`) không nằm trong kho mã (xem `../st-tools/README.md`), nên có hai cách chạy:
  - `node qa.cjs`: không có ảnh, app thử tải lại một lần rồi tự chuyển sang mèo vẽ nét và icon nét vẽ; bộ thử soát bản vẽ nét dự phòng;
  - `ST_DIR=/đường/dẫn/tới/st node qa.cjs`: phục vụ 16 hình dán và bảng icon `ic.webp` từ thư mục đó; bộ thử soát bản hình dán và icon hình.
  Trước khi xuất bản nên chạy cả hai. `ONLY=19 node qa.cjs` chỉ chạy riêng phần nhân vật và icon, `ONLY=18` chỉ chạy riêng phần lịch, `ONLY=20` chỉ chạy riêng phần biểu mẫu ở màn hẹp.
  Thêm `BRAND_WORDS="từ1,từ2"` để soát rằng trang không ghi các từ ấy (tên bộ truyện, tên nhân vật gốc của bộ hình dán); danh sách không nằm trong kho mã.
- Cả bộ chạy với đồng hồ giả bắt đầu lúc 14:00 thứ Năm 10/12/2026 (giờ Paris), nên kết quả không phụ thuộc lúc chạy.
  Thử giờ khác: `CLOCK=2026-12-10T22:20:00Z node qa.cjs` (ban đêm) hoặc `CLOCK=real node qa.cjs` (giờ thật).
- Ba gói `@fontsource` chỉ để trang thử dùng đúng phông Baloo 2 (con số), Nunito (chữ thường và lời thoại nghiêng đậm) và Yeseva One
  (chữ tiêu đề kiểu kim loại bóng) khi máy không vào được Google Fonts. Không cài thì trang dùng phông dự phòng và bài thử về phông được bỏ qua.
- Nét viền của giao diện mảnh 1,5px (`--bw`), viền khung vẽ tay đều 1,1–1,35px (cạnh dưới chỉ đậm hơn tối đa 0,2px). Muốn thử ở mật độ điểm ảnh của điện thoại thật (viền, chấm bi và chữ được làm tròn theo điểm ảnh thiết bị):
  `LARGS="--force-device-scale-factor=3" DSF=3 node qa.cjs` (chậm hơn vì ảnh chụp lớn gấp 9).
  Phép đo trên ảnh chụp của hai nút trang Lịch luôn mở một trang riêng ở mật độ 3× và tự dò đúng hàng điểm ảnh của viền, nên chạy được ở cả hai chế độ.
