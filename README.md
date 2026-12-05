# YunzyCalc

Ứng dụng máy tính cá nhân **100% ngoại tuyến (offline)** có lưu lịch sử tính toán cục bộ ngay trên thiết bị, thiết kế theo ngôn ngữ **Liquid Glass** (kính mờ trung tính chuẩn Apple, không sử dụng gradient màu AI), cùng thanh taskbar nổi bo góc bên dưới gồm 2 nút: **Máy tính** và **Lịch sử**.

## Tính năng chính

- **Hoạt động & lưu trữ hoàn toàn ngoại tuyến**:
  - Toàn bộ lịch sử phép tính được lưu nội bộ trên thiết bị (`localStorage` + sao lưu tự động vào `IndexedDB`), không gửi dữ liệu ra ngoài và không gọi tài nguyên mạng.
  - Tính toán chính xác số thập phân (tránh lỗi làm tròn dấu phẩy động kiểu `0.1 + 0.2 = 0.30000000000000004`), hỗ trợ thứ tự ưu tiên phép tính (`×`, `÷` trước `+`, `−`), `%` tự nhiên, đổi dấu `±`, `⌫`, `C/AC`, và tính nhẩm trực tiếp khi đang nhập.
- **Giao diện Liquid Glass**:
  - Tông kính mờ trung tính (**Sáng / Tối / Theo hệ thống**) với viền phản chiếu sáng và hiệu ứng làm mờ nền (`backdrop-filter`).
  - Thanh taskbar nổi bo tròn dạng viên nang bên dưới với hiệu ứng blur và thanh trượt mượt giữa 2 tab **Máy tính** và **Lịch sử**.
- **Quản lý lịch sử tiện lợi**:
  - Nhóm theo ngày (`Hôm nay`, `Hôm qua`, `dd/MM/yyyy`), tìm kiếm nhanh biểu thức hoặc kết quả, chạm vào thẻ lịch sử để nạp lại kết quả vào máy tính, sao chép nhanh hoặc xóa từng mục / xóa tất cả.

---

## Cài đặt trên Android (APK)

Tệp cài đặt đã được build sẵn tại:

- `YunzyCalc.apk`

Cách cài đặt:
1. Chuyển tệp `YunzyCalc.apk` sang điện thoại Android.
2. Mở tệp và cho phép cài đặt ứng dụng từ nguồn không xác định (nếu máy hỏi) rồi nhấn **Cài đặt**.

Nếu muốn tự build lại APK từ mã nguồn:
```bash
npm install
npm run icons
npx cap sync android
cd android && ./gradlew assembleDebug
```

---

## Cài đặt trên iPhone / iPad (iOS PWA)

Thư mục `pwa/` chứa toàn bộ mã nguồn PWA tĩnh đã sẵn sàng để triển khai lên bất kỳ máy chủ HTTPS nào (GitHub Pages, Cloudflare Pages, Netlify, Vercel hoặc máy chủ HTTPS nội bộ).

Cách cài đặt trên iPhone / iPad:
1. Mở đường dẫn HTTPS của thư mục `pwa/` bằng trình duyệt **Safari**.
2. Nhấn nút **Chia sẻ** (biểu tượng hình vuông có mũi tên hướng lên).
3. Chọn **Thêm vào MH chính (Add to Home Screen)** → **Thêm**.
4. Sau khi thêm vào màn hình chính, YunzyCalc sẽ chạy toàn màn hình như app riêng và hoạt động hoàn toàn offline nhờ Service Worker (`sw.js`).
