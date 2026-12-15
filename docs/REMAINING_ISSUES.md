# Việc còn lại và lộ trình (sau Phase 6)

Tài liệu này liệt kê những việc chưa xong sau sáu phase, nhóm theo việc cần ai quyết định và theo thứ tự nên làm. Lộ trình ở mục 3 sắp theo thứ tự phụ thuộc, không gắn ngày cụ thể.

## 1. Cần chủ dự án quyết định

| # | Việc | Vì sao cần quyết định | Tham khảo |
|---|---|---|---|
| Q1 | Giữ hay gỡ đề đọc, lời giải và 5 hình minh hoạ khỏi bản fork công khai | Chưa xác nhận được quyền phát hành lại. Hiện các nội dung này vẫn nằm nguyên như ở repo gốc. Một APK phát hành công khai cũng sẽ phát hành lại chúng. | `LICENSE_AND_CONTENT_AUDIT.md` mục 1 |
| Q2 | Các word list `ielts_core.json`, `cet4.json`, `vocabulary.json` | Không ghi nguồn, nên đang coi là chưa được phép phát hành | `LICENSE_AND_CONTENT_AUDIT.md` mục 1 |
| Q3 | Tên và logo app | Bản đánh giá giấy phép khuyên không dùng "IELTS" làm tên sản phẩm chính và nên có logo riêng. Tên tạm trong `mobile/capacitor.config.json` là "IELTS Atlas VI". | `LICENSE_AND_CONTENT_AUDIT.md`, `ANDROID_FEASIBILITY.md` |
| Q4 | Có dịch tiêu đề cột CSV khi xuất hay không | Công cụ khác có thể đang đọc định dạng tiếng Trung hiện có | `I18N.md` |
| Q5 | Chạy test cần trình duyệt ở đâu: máy có Chromium hay GitHub Actions | Máy chủ làm việc không có Chromium. Khoảng 94 test và các test end-to-end chưa chạy được. | `TEST_REPORT_PHASE6.md` |
| Q6 | Biên dịch APK ở đâu | Cài Android SDK đòi đồng ý giấy phép Android SDK. Có thể biên dịch trên máy Mac bằng Android Studio. | `mobile/README.md` |
| Q7 | Gộp các nhánh `vi/phase-*` vào nhánh chính | Nhánh chính của fork chưa bị đụng tới. Các nhánh nối tiếp nhau: `vi/phase-6-qa` chứa toàn bộ thay đổi. | mục 4 |
| Q8 | Nguồn bài nghe | Repo không có đề nghe. Chỉ nên dùng nguồn có giấy phép rõ ràng hoặc tệp người học tự mua và nhập trên máy. | `LICENSE_AND_CONTENT_AUDIT.md` |

## 2. Việc kỹ thuật còn lại

### Android (bắt buộc trước khi phát hành APK)

- A1. Đã làm ở nhánh `vi/android-fixes`: trong app, đề mở trong lớp `iframe` toàn màn hình (`js/runtime/embeddedWindowHost.js`), nút Back hỏi trước khi đóng.
- A2. Đã làm ở nhánh `vi/android-fixes`: trong app, tệp xuất và sao lưu đi qua `@capacitor/filesystem` và bảng chia sẻ `@capacitor/share` (`js/runtime/nativeFileSaver.js`). Bắt tất cả 11 chỗ dùng `<a download>`, không phải sửa từng chỗ.
- A3. Đã làm ở nhánh `vi/android-fixes`: phát âm qua `@capacitor-community/text-to-speech` (`js/utils/wordPronunciation.js`).
- A4. Tắt nền 3D mặc định và xử lý đề dạng PDF trong app.
- A5. Biểu tượng, màn hình chờ, khoá ký app, rồi thử trên máy thật và máy tính bảng.

### Kiểm thử

- T1. Chạy toàn bộ test trên máy có Chromium, gồm Playwright và end-to-end.
- T2. Mở `sw.js` trên trình duyệt thật: tải vài trang, tắt mạng, tải lại.
- T3. Thử chuyển kết quả ngữ pháp từ một hồ sơ trình duyệt đã dùng bản Phase 3.
- T4. Thử lời xin giữ dữ liệu trên Firefox.

### Nội dung và trải nghiệm

- C1. Người bản ngữ đọc lại bản dịch giao diện tiếng Việt (2117 khoá), nhất là thuật ngữ IELTS.
- C2. Hiện trạng thái "dữ liệu được giữ lâu dài" và dung lượng đã dùng trong cài đặt.
- C3. Nhắc xuất tệp sao lưu khi lâu chưa xuất.
- C4. Mở rộng bài ngữ pháp và mẹo theo dạng câu hỏi (hiện có 10 bài ngữ pháp và 14 dạng câu hỏi).
- C5. Bản iPad, nếu cần: Capacitor iOS, cần Xcode và tài khoản Apple Developer.

## 3. Lộ trình đề xuất

1. **Quyết định nội dung (Q1, Q2, Q3):** ảnh hưởng tới việc có được phát hành công khai bản web và APK hay không, nên làm trước.
2. **Chạy test trên trình duyệt thật (Q5, T1 đến T4):** xác nhận Phase 2 đến Phase 4 chạy đúng ngoài môi trường giả lập.
3. **Gộp nhánh (Q7):** mở pull request từ `vi/phase-6-qa` vào nhánh chính sau khi test ở bước 2 đạt.
4. **Android (A4):** A1 đến A3 đã xong ở nhánh `vi/android-fixes`. Còn tắt nền 3D trong app; repo hiện không có đề PDF nào.
5. **APK thử nghiệm (Q6, A5):** biên dịch bản debug, cài lên điện thoại và máy tính bảng.
6. **Nội dung (C1 đến C4, Q4, Q8):** làm song song từ bước 3 trở đi.
7. **Phát hành:** bản web công khai và APK, sau khi bước 1 cho phép.

## 4. Các nhánh trên fork

| Nhánh | Nội dung |
|---|---|
| `vi/phase-1-audit` | Rà soát repo, bản đồ tính năng, đánh giá giấy phép |
| `vi/phase-2-i18n` | Giao diện tiếng Việt mặc định, chuyển EN/VI |
| `vi/phase-3-dictionary` | Từ điển Anh–Việt, ngữ pháp, kế hoạch hằng ngày, bảng tiến độ, dịch câu, mẹo khi làm sai |
| `vi/phase-4-local-first` | Kết quả ngữ pháp trong sao lưu, xin giữ dữ liệu, offline trên web, tài liệu lưu trữ |
| `vi/phase-5-capacitor` | Vỏ Android `mobile/`, đánh giá khả năng đóng gói |
| `vi/phase-6-qa` | Test bổ sung, báo cáo kiểm thử tổng, danh sách này |

Mỗi nhánh được tạo từ nhánh trước, nên nhánh sau chứa toàn bộ thay đổi của các nhánh trước.
