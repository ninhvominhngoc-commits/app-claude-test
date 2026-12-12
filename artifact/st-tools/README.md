# Bộ hình dán nhân vật (`st/*.webp`)

Từ bản 28, nhân vật trong app là bộ hình dán mà chủ app đưa: 15 hình dán cắt rời (nền trong suốt, viền trắng ôm theo dáng, bóng đổ nhẹ) và 1 mặt tròn làm ảnh đại diện.
Hình được dùng nguyên như ảnh gốc, không vẽ lại. Đây là tranh của tác giả khác, chỉ dùng cho app cá nhân.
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

## Dùng bộ hình dán

- Xuất bản: đưa 16 tệp lên cùng trang với đường dẫn `st/<tên>.webp`.
- Kiểm thử với hình dán: `ST_DIR=/đường/dẫn/out/st node qa.cjs` (xem `../qa/README.md`). Không đặt `ST_DIR` thì bộ kiểm thử chạy với mèo vẽ nét dự phòng.
