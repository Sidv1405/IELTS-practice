# Báo cáo test Phase 2 (i18n)

- **Ngày:** 14/12/2026
- **Nhánh:** `vi/phase-2-i18n`
- **Môi trường:** Node.js trên Linux, không có Chromium. Playwright 1.62.1 đã cài, nhưng môi trường chặn tải trình duyệt.

## Lệnh chạy

```
node --test --test-concurrency=1 --test-timeout=60000 developer/tests/js/*.test.js
```

Đã chạy 145 file. Hai file `folderSyncPersistence.test.js` và `folderSyncRelease.test.js` được bỏ ra, vì khi không có trình duyệt chúng treo thay vì báo lỗi.

## Kết quả

| Mục | Số lượng |
| --- | --- |
| Tổng số test | 866 |
| Đạt | 770 |
| Lỗi do không mở được trình duyệt (`browserType.launch: Executable doesn't exist`) | 91 |
| Lỗi cấp file của 5 file test dùng trình duyệt | 5 |
| Huỷ do quá thời gian (test dùng trình duyệt) | 2 |

5 file test dùng trình duyệt có lỗi cấp file là:

- `dataKernelV2`
- `diagnosticStore`
- `readingInteractionRegression`
- `readingViewCachePersistence`
- `unifiedReadingReviewRegression`

Chạy 5 file này trên commit gốc của upstream (`b4037f2`) trong cùng môi trường cho ra đúng 5 lỗi đó và 2 lần huỷ đó. Như vậy Phase 2 không gây lỗi mới.

Mọi test không cần trình duyệt đều đạt.

## Test mới trong Phase 2

- `i18nCore.test.js`:
  - runtime dịch và ngôn ngữ mặc định `vi-VN`;
  - lưu và khôi phục lựa chọn ngôn ngữ;
  - ba từ điển có cùng bộ khoá;
  - `vi-VN`/`en-US` không còn chữ Hán;
  - mọi khoá trong `index.html` và trong các hàm dịch của mã nguồn đều tồn tại.
- `i18nCompleteness.test.js`:
  - tham số `{…}` khớp giữa ba ngôn ngữ;
  - không có bản dịch rỗng;
  - `index.html`, trang đọc, trang nghe và `templates/template_base.html` không còn chữ Hán chưa gắn khoá;
  - bundle trang đọc có nạp runtime dịch;
  - cơ chế ghim ngôn ngữ khi test.

## Kiểm tra build

`node scripts/build-bundles.mjs --check` cho kết quả "Bundle check passed: 19 outputs are current." Mọi bundle đều được build lại bằng script chính thức, không sửa tay.

## Chưa kiểm được

- **Test end-to-end** (`developer/tests/e2e/`) và các test đơn vị dùng Playwright cần chạy trên máy có Chromium, hoặc trên GitHub Actions.
- **Ngôn ngữ khi chạy tự động:** khi trình duyệt chạy tự động, app dùng `zh-CN`, nên các test này vẫn so sánh được chữ tiếng Trung như trước.
- **Lệnh chạy trên máy có Chromium:**

  ```
  cd developer
  npx playwright install chromium
  npm test
  ```
