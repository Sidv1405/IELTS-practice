# Đánh giá đóng gói Android bằng Capacitor (Phase 5)

- **Ngày:** 15/12/2026
- **Nhánh:** `vi/phase-5-capacitor`
- **Phiên bản kiểm tra:** Capacitor 9.2.0 (`@capacitor/core`, `@capacitor/cli`, `@capacitor/android`, đều MIT)

## Kết luận

Làm được APK bằng Capacitor mà vẫn dùng đúng mã web hiện có, không cần viết lại phần học cho Android. Vỏ Capacitor đã được tạo trong `mobile/`, và lệnh `npx cap add android` đã sinh được dự án Android với 43 MB tệp web bên trong.

Tuy vậy, app chạy trong WebView của Android, và WebView khác trình duyệt ở ba chỗ mà app đang dựa vào. Nếu đóng gói nguyên trạng thì:

1. **Kết quả làm đề không được lưu.** Đây là lỗi nặng nhất.
2. **Nút xuất tệp (sao lưu, từ vựng, lịch sử) không làm gì.**
3. **Nút phát âm không phát ra tiếng.**

Ba chỗ này cần sửa trong mã web, theo kiểu "nếu đang chạy trong Capacitor thì dùng cách khác". Bản web vẫn giữ nguyên hành vi cũ.

## 1. Ba chỗ phải sửa trước khi phát hành

### 1.1 Mở đề trong cửa sổ mới

Hiện nay trang chính mở đề bằng `window.open` (`js/app/examSessionMixin.js`). Trang đề gửi kết quả về trang chính bằng `postMessage`, và trang chính mới là nơi ghi kết quả vào IndexedDB.

Capacitor không hỗ trợ nhiều cửa sổ: mã Android của Capacitor 9.2.0 không có `onCreateWindow` hay `setSupportMultipleWindows`. Một địa chỉ cùng app sẽ mở đè lên trang chính trong cùng WebView. Khi đó trang đề không còn trang chính để gửi kết quả về, nên bài làm không được lưu.

**Cách sửa:** khi chạy trong Capacitor, mở đề trong một khung `iframe` phủ toàn màn hình ngay trong trang chính, và coi `iframe.contentWindow` là "cửa sổ đề".

- Trang đề đã tìm trang chính qua `window.opener || window.parent` (`js/runtime/unifiedReadingPage.js`, `js/practice-page-enhancer.js`), nên đường gửi kết quả giữ nguyên.
- Cần thêm nút đóng khung, vì `window.close()` trong `iframe` không có tác dụng.
- Cần rà các chỗ trang chính kiểm tra `examWindow.closed` và `examWindow.location` để chúng hiểu khung đã đóng.
- Bản web vẫn mở cửa sổ mới như cũ.

### 1.2 Tải tệp về máy

Các nút xuất tệp tạo `Blob` rồi bấm một thẻ `<a download>`, ở 6 chỗ: `boot-fallbacks.js`, `vocabSessionView.js`, `practiceHistoryEnhancer.js`, `readingVocabReader.js`, `practiceRecordModal.js` và `bookshelfView.js`. WebView chỉ tải tệp khi app gắn `DownloadListener`, mà Capacitor không gắn, nên bấm nút sẽ không có gì xảy ra.

**Cách sửa:** gom 6 chỗ này về một hàm lưu tệp chung.

- Trên web, hàm này vẫn dùng `<a download>`.
- Trong Capacitor, nó ghi tệp bằng `@capacitor/filesystem` rồi mở bảng chia sẻ của Android bằng `@capacitor/share`, để người dùng lưu vào Drive, gửi qua Zalo hoặc lưu vào máy.
- Cả hai plugin đều là gói chính thức của Capacitor, giấy phép MIT.

Đây cũng là cách duy nhất để sao lưu ra ngoài app trên Android, vì mục 2 cho thấy thư mục sao lưu ngoài không dùng được.

### 1.3 Phát âm

`js/utils/wordPronunciation.js` dùng `speechSynthesis` của trình duyệt. WebView Android không có Web Speech API. Đây là một yêu cầu tính năng của Chromium từ năm 2015 mà chưa được làm, theo một bài trên diễn đàn Obsidian; trang gốc của Chromium chưa được đọc trực tiếp.

**Cách sửa:** khi chạy trong Capacitor, dùng plugin `@capacitor-community/text-to-speech` (bản 9.0.0, MIT). Plugin này gọi bộ đọc văn bản của Android, nên vẫn đọc được khi không có mạng nếu máy đã có giọng tiếng Anh.

### 1.4 Trạng thái (cập nhật 15/12/2026)

Ba chỗ ở mục 1.1 đến 1.3 đã được sửa ở nhánh `vi/android-fixes`, mỗi chỗ một commit có test:

- **Mở đề:** `js/runtime/embeddedWindowHost.js` thay `window.open` khi chạy trong app. Mỗi trang cùng app mở thành một lớp `iframe` toàn màn hình có nút Đóng. Trang đề nhận `opener` trỏ về trang chính và `close()` đóng lớp, giống một cửa sổ thật, nên mã gửi kết quả không đổi. Nút Back của máy (qua `@capacitor/app`) hỏi trước khi đóng lớp trên cùng.
- **Tải tệp:** `js/runtime/nativeFileSaver.js` bắt mọi lần bấm thẻ `<a download>` trỏ tới `blob:` hoặc `data:`, nên không phải sửa riêng 11 chỗ xuất tệp (6 chỗ nêu ở mục 1.2 và 5 chỗ khác trong `examActions.js`, `diagnosticExport.js`, `markdownExporter.js`, `bootstrapCollector.js`).
- **Phát âm:** `js/utils/wordPronunciation.js` dùng plugin đọc văn bản của máy khi chạy trong app.

`npx cap sync android` đã nhận đủ bốn plugin. Chưa biên dịch được APK trên máy chủ vì mạng máy chủ chặn trang tải Android SDK của Google; cần biên dịch trên máy có Android Studio theo `mobile/README.md`.

## 2. Chạy được nhưng có giới hạn

| Tính năng | Trong app Android |
|---|---|
| Lưu dữ liệu học (IndexedDB) | Chạy bình thường. Dữ liệu nằm trong thư mục riêng của app, chỉ mất khi gỡ app hoặc bấm "Xoá dữ liệu" trong cài đặt Android. |
| Dùng offline | Chạy hoàn toàn offline vì tệp nằm sẵn trong app. |
| Đồng bộ thư mục, sao lưu ra thư mục | Không dùng được vì Android không có `showDirectoryPicker`. App đã có sẵn thông báo "không hỗ trợ" và gợi ý xuất tệp, nhưng nút xuất tệp chỉ chạy sau khi sửa mục 1.2. |
| Dịch câu trên thiết bị | Không có. App sẽ hiện liên kết Google Dịch như đã thiết kế ở Phase 3; liên kết mở trong trình duyệt ngoài. |
| Liên kết ra ngoài | Capacitor mở các địa chỉ không thuộc app bằng trình duyệt của máy. |
| Đề dạng PDF | WebView không tự hiển thị PDF. Cần mở bằng app đọc PDF của máy hoặc bỏ qua trên Android. |
| Bài nghe | Repo không chứa đề nghe (thư mục này bị loại khỏi Git), nên APK cũng không có bài nghe, trừ khi người dùng tự nhập. |
| Hiệu ứng nền 3D (three.js) | Tốn pin trên máy yếu. Nên tắt mặc định khi chạy trong app. |

## 3. Thông số

- **Android tối thiểu:** 8.0 (minSdk 26). Biên dịch với SDK 37. WebView tối thiểu bản 60.
- **Dung lượng tệp web trong app:** khoảng 41 đến 43 MB. Phần lớn là từ điển và đề đọc.
- **Máy tính bảng Android:** dùng cùng APK. Giao diện web co giãn theo màn hình, nhưng chưa được thử trên máy thật.
- **iPad:** Capacitor cũng làm được bản iOS, nhưng cần máy Mac có Xcode và tài khoản Apple Developer để cài lên máy thật.

## 4. Đã kiểm tra trong phiên này

- Tạo `mobile/` gồm `package.json`, `capacitor.config.json` và `stage-web.mjs`.
- `node mobile/stage-web.mjs` chép 709 tệp, 41,4 MB.
- Cài Capacitor 9.2.0 ở một thư mục tạm ngoài repo, chạy `cap add android` thành công. Dự án Android sinh ra có minSdk 26 và compileSdk 37.
- Đọc mã Android của Capacitor để xác nhận ba vấn đề ở mục 1: không có `onCreateWindow`, không có `DownloadListener`, địa chỉ ngoài app mở bằng trình duyệt của máy.

## 5. Chưa làm được ở đây

- **Biên dịch ra tệp APK:** máy chủ có Java và Gradle nhưng chưa có Android SDK. Cài SDK đòi đồng ý giấy phép Android SDK, việc này cần chủ dự án quyết định. Cách khác là biên dịch trên máy Mac bằng Android Studio theo `mobile/README.md`.
- **Chạy thử trên điện thoại hay máy ảo Android.**

## 6. Việc cần làm để có bản Android dùng được

1. Mở đề trong khung khi chạy trong Capacitor (mục 1.1), kèm test.
2. Hàm lưu tệp chung, dùng Filesystem và Share trong Capacitor (mục 1.2), kèm test.
3. Phát âm qua plugin text-to-speech (mục 1.3), kèm test.
4. Tắt nền 3D mặc định và ẩn mục đề PDF khi chạy trong Capacitor.
5. Biên dịch APK bản debug và thử trên máy thật: làm một đề, kiểm tra kết quả được lưu, xuất sao lưu, phát âm.
6. Chuẩn bị biểu tượng, màn hình chờ và khoá ký app trước khi phát hành.
