# Trang giới thiệu T&A Lab

Trang của Câu lạc bộ Công nghệ và Ứng dụng (T&A Lab), Khoa Công nghệ Thông tin, Trường Đại học Lạc Hồng.

Xem trang: https://kietdes.github.io/Landingpage_CLB_CNUD/

## Sửa nội dung

Không cần sửa mã. Mở Google Sheet "Quản lý trang CLB - T&A Lab" và sửa trực tiếp:

- **Thêm sự kiện**: tab Sự kiện, điền ngày, tên và dán link bài viết Facebook. Ảnh được lấy tự động từ bài viết.
- **Thêm video**: dán link video hoặc reel vào cột Link video, hoặc vào tab Hình ảnh.
- **Ẩn một dòng**: đổi cột Hiển thị thành Ẩn. Dòng ẩn không hiện trên trang nhưng vẫn nằm trong dữ liệu công khai, nên đừng ghi thông tin riêng.

Chữ đổi sau khoảng 5 phút. Ảnh từ link mới được xử lý mỗi 30 phút, muốn nhanh thì vào Actions, chọn "Đồng bộ và xuất bản", bấm Run workflow.

## Phản hồi của người xem

Góp ý gửi từ bong bóng chat trở thành Issue có nhãn `phản hồi` trong kho này.

## Cấu trúc

| Đường dẫn | Nội dung |
|---|---|
| `index.html`, `styles.css`, `app.js` | Trang web |
| `data/nguon.json` | Địa chỉ Google Sheet và Google Form |
| `data/site.json` | Bản lưu nội dung sheet, dùng khi sheet không tải được |
| `data/media.json`, `assets/auto/` | Ảnh lấy tự động từ link |
| `tools/dong_bo.py` | Chương trình đồng bộ, chạy bằng GitHub Actions |

Chạy thử trên máy: `python -m http.server 8000` rồi mở http://localhost:8000.

## Ghi nguồn

- Nhạc nền: Inspired, Newer Wave, Cloud Dancer của Kevin MacLeod (incompetech.com), giấy phép Creative Commons BY 4.0.
- Bản đồ: OpenFreeMap, dữ liệu OpenStreetMap, hiển thị bằng MapLibre.
- Chữ: MuseoModerno, Be Vietnam Pro (SIL Open Font License).
- Ảnh và logo thuộc T&A Lab và các đơn vị tương ứng.
