# Bộ ảnh Mèo Tám (`cat/*.webp`), dùng ở bản 26–27

> Từ bản 28, app dùng bộ hình dán `st/*.webp` (xem `../st-tools/README.md`) và không còn trỏ tới `cat/`.
> Thư mục này giữ lại mã làm bộ ảnh cũ, phòng khi cần quay về giao diện bản 27. Phần dưới mô tả bản 26–27.

Mèo Tám trong app là con mèo trắng cam cắt ra từ bức tranh mẫu mà chủ app đưa (tranh của tác giả khác, chỉ dùng cho app cá nhân).
Kho mã này công khai, nên **tranh mẫu và các ảnh cắt ra không nằm trong kho**. Ở đây chỉ có mã để làm lại bộ ảnh từ tranh mẫu.

- Bộ ảnh được xuất bản kèm trang, trong thư mục `cat/` của artifact. Trang trỏ tới ảnh bằng đường dẫn tương đối `cat/<tên>.webp`.
- Lúc mở, app thử tải cả 8 ảnh. Thiếu hoặc hỏng một ảnh là app tự chuyển sang mèo vẽ nét (`parts/14-cat.js`) ở mọi màn, kể cả những con mèo đang hiện.
- Vì là ảnh cắt từ tranh của người khác, nên giữ đường dẫn app ở chế độ riêng tư.

## Tám ảnh

| Tệp | Nội dung | Dùng ở đâu |
| --- | --- | --- |
| `stretch.webp` | mèo vươn vai | tranh Hôm nay lúc chưa học, bảng điểm, màn bắt đầu trò chuyện và bảng "đi đâu thế" (kèm bong bóng ba chấm) |
| `nap.webp` | mèo nằm ngủ | tranh Hôm nay ban đêm, màn giờ ngủ (kèm chữ z), bảng phiên bỏ dở (kèm bong bóng "…") |
| `notebook.webp` | mèo ngủ gục trên cuốn vở | tranh Hôm nay khi đang tập trung |
| `treat.webp` | cận cảnh mèo được thưởng bánh | tranh Hôm nay khi điểm từ 60 trở lên |
| `f1.webp` | khung phim được thưởng bánh | bảng điểm khi điểm từ 60 trở lên, bảng báo dừng phiên giữa chừng |
| `f2.webp` | khung phim ngủ gục trên vở | màn đồng hồ tập trung đang chạy |
| `f3.webp` | khung phim đập tay | ôn xong một lượt thẻ, hoàn thành phiên tập trung |
| `face.webp` | khuôn mặt (từ dáng vươn vai) | ảnh đại diện tròn cạnh câu trả lời của Mèo Tám |

Tranh mẫu không có dáng buồn, nên lúc phiên bị bỏ dở app dùng dáng nằm ngủ kèm bong bóng "…".

## Làm lại bộ ảnh từ tranh mẫu

Cần tranh mẫu cỡ 864×1152 (toạ độ trong `tools/prepare.py` và `spec.json` tính theo cỡ này).

```bash
cd artifact/cat-tools
python3 -m venv venv && ./venv/bin/pip install ncnn numpy pillow scipy
# mô hình phóng to Real-ESRGAN (bản ncnn): lấy models/realesrgan-x4plus-anime.{param,bin} trong gói phát hành chính thức
curl -L -o esrgan.zip https://github.com/xinntao/Real-ESRGAN/releases/download/v0.2.5.0/realesrgan-ncnn-vulkan-20220424-ubuntu.zip
mkdir -p models && unzip -j esrgan.zip 'models/realesrgan-x4plus-anime.*' -d models

./venv/bin/python tools/prepare.py /đường/dẫn/tranh-mẫu.png        # cắt 5 vùng, phóng to ×4, xoay thẳng 3 khung phim → out/
./venv/bin/python tools/cut.py spec.json stretch nap notebook treat f1 f2 f3   # tách mèo / khung phim khỏi nền → cut/
./venv/bin/python tools/finish.py pub/cat                          # xoay, cắt gọn, lưu WebP nền trong suốt → pub/cat/
```

- `tools/cut.py` tách theo nét viền: nét nâu đậm chia tranh thành các mảng màu, mảng nào nằm trong đa giác khoanh quanh con mèo (`poly` trong `spec.json`) thì thuộc về mèo.
  Mỗi lần chạy có thêm ảnh `cut/<tên>-debug.png` để soát đường cắt trên bốn nền.
- `tools/finish.py` in ra kích thước từng ảnh. Kích thước này phải khớp bảng `CAT_IMG` trong `parts/14-cat.js` (bộ kiểm thử có soát).
- Thư mục `out/`, `cut/`, `pub/`, `models/`, `venv/` đã nằm trong `.gitignore` của thư mục này.

## Dùng bộ ảnh

- Xuất bản: đưa 8 tệp lên cùng trang với đường dẫn `cat/<tên>.webp`.
- Kiểm thử với mèo ảnh: `CAT_DIR=/đường/dẫn/pub/cat node qa.cjs` (xem `../qa/README.md`). Không đặt `CAT_DIR` thì bộ kiểm thử chạy với mèo vẽ nét dự phòng.
