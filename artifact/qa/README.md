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
- câu trả lời của Claude (mục 21, bảy phần A–G):
  - A, B: nội dung không ngắt dòng được (dòng mã dài, bảng nhiều cột, công thức dài đứng riêng hoặc nằm giữa dòng, đường dẫn và tên biến dính liền) ở mọi chỗ hiện chữ có định dạng
    (trò chuyện kể cả cuộc trò chuyện cũ, thẻ nhớ và ô mẹo nhớ, đề luyện và bài mẫu, kế hoạch ôn thi, hướng dẫn, kiểm tra tin): khung chứa không nở, trang không tràn ngang,
    khối rộng tự cuộn ngang bên trong thẻ, chữ tự ngắt dòng;
  - C, E: bong bóng chờ (gọn, có màu, ba chấm, dòng trạng thái đổi dần theo thời gian chờ, số giây) ở trò chuyện, kế hoạch ôn thi, hướng dẫn và kiểm tra tin; giữ nguyên cho tới khi câu trả lời có chữ thật, kể cả khi app trả cả câu trả lời
    một lượt sau vài chục giây; trong lúc chờ, chỗ câu trả lời không được có thẻ trắng hay vạch giả chữ nào; màn cảm ứng thì cất bàn phím khi gửi, máy tính thì giữ ô nhập;
  - D: giữ chỗ đang đọc (câu trả lời dài dừng ở đầu thẻ ngay dưới thanh trên, câu ngắn thì thấy trọn phía trên ô nhập, người dùng tự kéo đi thì không kéo về);
  - F: lưới an toàn (một khối lạ rộng 900px lọt vào trang thì khung nhìn vẫn rộng đúng bằng màn hình, thanh dính vẫn đúng chỗ, trang vẫn cuộn dọc, bảng trượt vẫn khoá trang nền);
  - G: kiểu trả lời. Mặc định là Nhanh: trò chuyện, kế hoạch ôn thi và hướng dẫn gọi Claude với `modelTier: "quick"` để chữ ra gần như ngay (ở mức mặc định Claude nghĩ thầm 5–60 giây
    rồi mới viết, suốt lúc đó chỗ câu trả lời trống trơn). Đổi sang Kỹ ở menu tài liệu hoặc Cài đặt thì gọi như cũ và bong bóng chờ nói rõ là đang nghĩ kỹ; app xem báo không có mẫu nhanh
    thì cũng gọi như cũ; app xem cũ không có `limits()` (hoặc `limits()` báo lỗi) thì câu hỏi vẫn gửi được. Chữ về dồn dập thì thẻ trả lời chỉ được dựng lại chừng 90 ms một lần. Dòng cuối Cài đặt ghi số bản và lần trả lời gần nhất mất bao lâu.
    Trên màn cảm ứng, sau khi bàn phím cất đi trang tự nhích 1px rồi về chỗ cũ (ép trình duyệt xếp lại thanh dính); đang gõ tiếp hoặc trên máy tính thì không nhích.

```bash
cd artifact/qa
npm install marked@12.0.2 dompurify@3.1.6 mathjax@3.2.2 pdfjs-dist@3.11.174 axe-core@4.10.2 playwright
npm install @fontsource/baloo-2@5.3.1 @fontsource/nunito@5.3.1 @fontsource/yeseva-one@5.3.1   # không bắt buộc, xem bên dưới
node qa.cjs
```

- `mock.js` giả lập `window.claude` (db, user, sample, Gmail) nên không tốn lượt Claude thật. Câu trả lời giả chỉnh được qua `cfg` của `open()`:
  `answer` (nội dung), `think` (số ms im lặng trước chữ đầu tiên), `oneShot` (cả câu trả lời tới một lượt, như app chưa phát chữ dần), `parts` + `gap` (tự chia mẩu và khoảng nghỉ giữa các mẩu),
  `wideMd` (chèn thêm nội dung rộng vào đề luyện, bài mẫu và phần tóm tắt kiểm tra tin), `tiers` (danh sách mức mẫu mà app xem báo là dùng được; không đặt thì như app không báo gì), `noLimits` (`"missing"`: app xem không có hàm `limits()`; giá trị khác: `limits()` báo lỗi),
  `applied` (mức mẫu đã trả lời, ghi trong kết quả). Mỗi lượt gọi Claude được ghi vào `window.__calls` kèm `modelTier` đã yêu cầu.
- Đo tràn ngang bằng `window.__wide()` (khai trong `open()`), đừng dùng `scrollWidth - innerWidth`: ở chế độ điện thoại, trang tràn thì khung nhìn nở theo nên phép trừ ấy luôn ra 0;
  và khung của từng trang cắt phần thừa (`overflow-x: clip`) nên phần thừa không còn tính vào bề rộng trang.
- Bộ hình dán nhân vật (`st/*.webp`) không nằm trong kho mã (xem `../st-tools/README.md`), nên có hai cách chạy:
  - `node qa.cjs`: không có ảnh, app thử tải lại một lần rồi tự chuyển sang mèo vẽ nét và icon nét vẽ; bộ thử soát bản vẽ nét dự phòng;
  - `ST_DIR=/đường/dẫn/tới/st node qa.cjs`: phục vụ 16 hình dán và bảng icon `ic.webp` từ thư mục đó; bộ thử soát bản hình dán và icon hình.
  Trước khi xuất bản nên chạy cả hai. `ONLY=19 node qa.cjs` chỉ chạy riêng phần nhân vật và icon, `ONLY=18` chỉ chạy riêng phần lịch, `ONLY=20` chỉ chạy riêng phần biểu mẫu ở màn hẹp,
  `ONLY=21` chỉ chạy riêng phần câu trả lời của Claude (thêm `PART=A,C` để chỉ chạy vài phần trong bảy phần A–G).
  `HTML_FILE=/đường/dẫn/tệp.html node qa.cjs` thử một bản dựng khác thay cho `../sorbonne-copilot.html` (ví dụ bản đã gỡ thử một chỗ sửa, để chắc bài thử bắt được).
  Thêm `BRAND_WORDS="từ1,từ2"` để soát rằng trang không ghi các từ ấy (tên bộ truyện, tên nhân vật gốc của bộ hình dán); danh sách không nằm trong kho mã.
- Cả bộ chạy với đồng hồ giả bắt đầu lúc 14:00 thứ Năm 10/12/2026 (giờ Paris), nên kết quả không phụ thuộc lúc chạy.
  Thử giờ khác: `CLOCK=2026-12-10T22:20:00Z node qa.cjs` (ban đêm) hoặc `CLOCK=real node qa.cjs` (giờ thật).
- Ba gói `@fontsource` chỉ để trang thử dùng đúng phông Baloo 2 (con số), Nunito (chữ thường và lời thoại nghiêng đậm) và Yeseva One
  (chữ tiêu đề kiểu kim loại bóng) khi máy không vào được Google Fonts. Không cài thì trang dùng phông dự phòng và bài thử về phông được bỏ qua.
- Nét viền của giao diện mảnh 1,5px (`--bw`), viền khung vẽ tay đều 1,1–1,35px (cạnh dưới chỉ đậm hơn tối đa 0,2px). Muốn thử ở mật độ điểm ảnh của điện thoại thật (viền, chấm bi và chữ được làm tròn theo điểm ảnh thiết bị):
  `LARGS="--force-device-scale-factor=3" DSF=3 node qa.cjs` (chậm hơn vì ảnh chụp lớn gấp 9).
  Phép đo trên ảnh chụp của hai nút trang Lịch luôn mở một trang riêng ở mật độ 3× và tự dò đúng hàng điểm ảnh của viền, nên chạy được ở cả hai chế độ.

## Thử trên WebKit (cùng họ nhân trình duyệt với Safari trên iPhone)

`qa.cjs` chỉ chạy trên Chromium, còn Safari trên iPhone dùng nhân WebKit. Phần bố cục câu trả lời của Claude (lỗi tràn ngang từng gặp trên iPhone)
vì thế có thêm một bộ thử nhỏ chạy trên WebKitGTK, điều khiển qua WebKitWebDriver, chỉ cần Python chuẩn:

```bash
apt-get install -y --no-install-recommends webkit2gtk-driver libwebkit2gtk-4.1-0 xvfb
cd artifact/qa
ST_DIR=/đường/dẫn/tới/st bash webkit/run.sh        # chạy hết; hoặc vài phần: bash webkit/run.sh A,C
```

- `webkit/build_site.py` dựng một trang tĩnh: app + `mock.js` nạp trước, thư viện và phông chữ lấy từ `node_modules` tại chỗ (WebDriver không chặn được mạng như Playwright),
  app nằm trong một iframe đúng cỡ màn điện thoại (393 × 746, hoặc 320 × 640). Hai hàm đo `geom` và `place` được lấy nguyên văn từ mục 21 của `qa.cjs`,
  nên hai nhân trình duyệt được đo bằng cùng một phép đo; đổi cách viết hai hàm ấy trong `qa.cjs` thì sửa cả chỗ lấy trong tệp này.
- `webkit/wk.py` chạy các phần: A (trò chuyện: từng loại nội dung rộng ở 393px, tất cả ở 320px, cuộc trò chuyện cũ), B (thẻ nhớ hai mặt và ô mẹo nhớ, kế hoạch ôn thi, hướng dẫn, kiểm tra tin),
  C (bong bóng chờ gọn có màu, không có thẻ trắng; câu trả lời dài tới một lượt; thanh trên và ô nhập vẫn dính khi cuộn), D (lưới an toàn với một khối lạ rộng 900px),
  E (các bản dựng khác, để chắc phép đo bắt được lỗi trên chính nhân này):

  ```bash
  WK_BUILD="cu=/đường/dẫn/bản-cũ.html lop1=/đường/dẫn/bản-chỉ-còn-lớp-1.html" WK_PAGES="cu:bad,lop1:ok" bash webkit/run.sh E
  ```

  `bad`: phép đo phải thấy trang tràn ngang; `ok`: trang phải không tràn và ô chữ đủ rộng.
- Ảnh chụp và nhật ký nằm trong `$WK_ROOT/out` (mặc định trong thư mục tạm). Các biến khác (`QA_LIB`, `HTML_FILE`, cổng, màn hình ảo) ghi ở đầu `webkit/run.sh`.
- Luyện đề chưa có trong bộ này (cần chọn tệp đề qua hộp chọn tệp); phần ấy mới chỉ được thử trên Chromium.
- Giới hạn: đây là WebKit trên Linux, không phải Safari trên iOS. Bộ máy bố cục CSS là chung (lưới, hàng co giãn, `contain`, `overflow: clip`, `position: sticky`),
  nhưng không có bàn phím cảm ứng, không có kiểu trình duyệt điện thoại nới khung nhìn khi trang tràn, không có thanh công cụ co giãn.
  Những gì thuộc các phần ấy vẫn chỉ biết chắc khi thử trên máy thật.
