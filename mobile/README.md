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

## Plugin dùng trong app

Mã web gọi các plugin qua `Capacitor.Plugins`, chỉ khi đang chạy trong app Android. Trên trình duyệt, mã web chạy như cũ.

| Plugin | Giấy phép | Dùng cho | Mã web |
|---|---|---|---|
| `@capacitor/app` 9.0.2 | MIT | Nút Back: đóng lớp làm đề trước, hỏi trước khi đóng | `js/runtime/embeddedWindowHost.js` |
| `@capacitor/filesystem` 9.0.0 | MIT | Ghi tệp xuất và tệp sao lưu vào bộ nhớ tạm của app | `js/runtime/nativeFileSaver.js` |
| `@capacitor/share` 9.0.2 | MIT | Mở bảng chia sẻ để lưu tệp vào Files, Drive hoặc gửi đi | `js/runtime/nativeFileSaver.js` |
| `@capacitor-community/text-to-speech` 9.0.0 | MIT | Phát âm từ bằng giọng đọc có sẵn của máy | `js/utils/wordPronunciation.js` |

`npx cap sync android` tự thêm cả bốn plugin vào dự án Android. Không cần sửa mã Java hay Kotlin.

## Thử trên máy sau khi cài APK

1. Mở một đề đọc, làm vài câu, nộp bài. Đề phải mở trong app, có nút Đóng ở góc trên, và kết quả phải hiện trong lịch sử luyện tập.
2. Đang làm đề, bấm nút Back của máy. App phải hỏi trước khi đóng đề.
3. Xuất một tệp sao lưu. Bảng chia sẻ của Android phải hiện ra, lưu thử vào Files hoặc Drive.
4. Nhập lại tệp sao lưu vừa lưu.
5. Bấm nút phát âm ở một từ. Nếu không nghe thấy gì, vào cài đặt Android để cài giọng đọc tiếng Anh cho bộ chuyển văn bản thành giọng nói.
6. Tắt mạng rồi mở lại app. App vẫn phải chạy và giữ dữ liệu.

## Những gì được chép vào app

`stage-web.mjs` chép `index.html`, `LICENSE`, `css/`, `js/`, `assets/` và `templates/` (khoảng 41 MB). Không chép `developer/`, `docs/`, `scripts/` và `sw.js`. Trong app, service worker không được đăng ký vì các tệp đã nằm sẵn trên máy.

## Giấy phép

App Android là bản phân phối của mã GPL-3.0 nên phải giữ thông báo giấy phép và ghi công tác giả gốc (sallowayma-git/IELTS-practice). `LICENSE` luôn được chép vào app. Capacitor dùng giấy phép MIT.
