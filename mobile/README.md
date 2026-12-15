# Vỏ Android (Capacitor)

Thư mục này đóng gói chính web app IELTS Atlas (bản tiếng Việt) thành app Android bằng Capacitor. Nó không chứa logic học nào riêng: app Android chạy đúng các tệp HTML, CSS và JS của bản web.

Đánh giá đầy đủ, gồm những chỗ phải sửa trước khi phát hành, ở `docs/ANDROID_FEASIBILITY.md`.

## Cần có

- Node.js 24 trở lên (Capacitor 9 yêu cầu).
- Android Studio, kèm Android SDK. Khi cài SDK, Android Studio yêu cầu đồng ý giấy phép Android SDK.

## Tạo APK

```
cd mobile
npm install
npm run stage                 # chép web app vào mobile/www
npx cap add android           # chỉ lần đầu, tạo thư mục mobile/android
npx cap sync android          # chép www vào dự án Android
npx cap open android          # mở bằng Android Studio
```

Trong Android Studio chọn **Build > Build App Bundle(s) / APK(s) > Build APK(s)**. Mỗi lần đổi mã web, chạy lại `npm run sync` (gồm `stage` và `cap sync android`).

## Những gì được chép vào app

`stage-web.mjs` chép `index.html`, `LICENSE`, `css/`, `js/`, `assets/` và `templates/` (khoảng 41 MB). Không chép `developer/`, `docs/`, `scripts/` và `sw.js`. Trong app, service worker không được đăng ký vì các tệp đã nằm sẵn trên máy.

## Giấy phép

App Android là bản phân phối của mã GPL-3.0 nên phải giữ thông báo giấy phép và ghi công tác giả gốc (sallowayma-git/IELTS-practice). `LICENSE` luôn được chép vào app. Capacitor dùng giấy phép MIT.
