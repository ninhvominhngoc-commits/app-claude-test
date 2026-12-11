# Bộ kiểm thử app Sorbonne Copilot

Chạy toàn bộ kịch bản trên trang thật (thư viện thật, Claude và Gmail giả lập):

- người dùng mới, Hôm nay (bức tranh phòng mèo ngày và đêm, việc nên làm ngay, điểm và 5 trái tim, mèo đổi dáng theo tình hình học), lịch, tải lại trang;
- Mèo Tám: mèo cắt từ ảnh (đúng ảnh cho từng tình huống, đúng tỉ lệ, nằm trọn trong khung, không đè lên hộp thoại, bong bóng cuốn sách nằm ngay trên đầu mèo) và mèo vẽ nét dự phòng khi ảnh không tải được (rớt mạng, thiếu tệp, hỏng giữa chừng);
- Mèo Tám kể bài học như drama: chỉ dẫn gửi Claude, kể lại drama để được chấm /10, tiếng Việt, dừng giữa chừng, lỗi Claude;
- flashcards và phiên ôn, mail trường, kiểm tra tin, briefing, tải tài liệu (txt, ảnh, PDF có trang scan);
- tiến độ học, luyện đề, nhập lịch Moodle (.ics), hướng dẫn từng việc;
- phiên tập trung: phiên nghiêm (rời app, hết giờ khi vắng mặt, tải lại trang), phiên vắt qua nửa đêm, thống kê ngày / tuần / tháng / năm;
- lịch: dữ liệu kho chỉ đọc sau khi tải lại, thêm / sửa / xoá việc, dùng chung giữa các máy, đồng bộ Moodle (.ics), dải báo kỳ thi sắp tới, chẩn đoán hộp mail đang kết nối;
- khung giờ học tự bắt đầu, giờ ngủ che app, phân tích tuần;
- giao diện "phòng mèo": nền caro hồng rải dấu chân, khung viền trắng, hộp thoại có mũi nhọn, cuộn phim tuần, thanh điều hướng dưới đáy; bố cục 320–820px, chữ không tràn khỏi khung,
  hàng nút đồng hồ không nằm sát ngưỡng nhảy dòng và chữ trên nút không gãy dòng, bảng màu không có đen và xanh nước biển, kiểm tra truy cập axe.

```bash
cd artifact/qa
npm install marked@12.0.2 dompurify@3.1.6 mathjax@3.2.2 pdfjs-dist@3.11.174 axe-core@4.10.2 playwright
npm install @fontsource/baloo-2@5.3.1 @fontsource/nunito@5.3.1   # không bắt buộc, xem bên dưới
node qa.cjs
```

- `mock.js` giả lập `window.claude` (db, user, sample, Gmail) nên không tốn lượt Claude thật.
- Bộ ảnh Mèo Tám (`cat/*.webp`) không nằm trong kho mã (xem `../cat-tools/README.md`), nên có hai cách chạy:
  - `node qa.cjs`: không có ảnh, app tự chuyển sang mèo vẽ nét; bộ thử soát bản vẽ nét dự phòng;
  - `CAT_DIR=/đường/dẫn/tới/cat node qa.cjs`: phục vụ 8 ảnh từ thư mục đó; bộ thử soát mèo cắt từ ảnh.
  Trước khi xuất bản nên chạy cả hai. `ONLY=19 node qa.cjs` chỉ chạy riêng phần mèo, `ONLY=18` chỉ chạy riêng phần lịch.
- Cả bộ chạy với đồng hồ giả bắt đầu lúc 14:00 thứ Năm 10/12/2026 (giờ Paris), nên kết quả không phụ thuộc lúc chạy.
  Thử giờ khác: `CLOCK=2026-12-10T22:20:00Z node qa.cjs` (ban đêm) hoặc `CLOCK=real node qa.cjs` (giờ thật).
- Hai gói `@fontsource` chỉ để trang thử dùng đúng phông Baloo 2 và Nunito khi máy không vào được Google Fonts.
  Không cài thì trang dùng phông dự phòng và bài thử về phông được bỏ qua.
- Nét viền nâu của ô và nút dày đúng 2px nên máy nào cũng ra như nhau. Riêng viền hộp thoại là 2,5px: trình duyệt giả lập làm tròn xuống 2px, còn iPhone ra 2,33px.
  Để thử đúng như máy thật: `LARGS="--force-device-scale-factor=3" DSF=3 node qa.cjs` (chậm hơn vì ảnh chụp lớn gấp 9).
