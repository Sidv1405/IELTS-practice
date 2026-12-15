# Báo cáo test Phase 4 (lưu trên máy, offline, sao lưu)

- **Ngày:** 15/12/2026
- **Nhánh:** `vi/phase-4-local-first`, commit `dd0bbe03`
- **Môi trường:** Node.js trên Linux, không có Chromium, như Phase 2 và Phase 3.

## Lệnh chạy

```
node --test --test-concurrency=4 developer/tests/js/*.test.js
```

Bỏ ra hai file `folderSyncPersistence.test.js` và `folderSyncRelease.test.js`, vì khi không có trình duyệt chúng treo thay vì báo lỗi. Lần chạy này hai file `diagnosticStore.test.js` và `readingViewCachePersistence.test.js` cũng treo ở bước mở trình duyệt, nên được dừng tay sau vài phút. Cả hai đều đã lỗi vì thiếu trình duyệt ở Phase 2 và Phase 3.

## Kết quả

| Mục | Phase 3 | Phase 4 |
| --- | --- | --- |
| Tổng số test | 908 | 921 |
| Đạt | 812 | 827 |
| Lỗi | 94 | 94 |

Mọi lỗi đều do không mở được trình duyệt (`browserType.launch: Executable doesn't exist`):

- 3 file lỗi cả file vì cần trình duyệt ngay từ đầu: `dataKernelV2`, `readingInteractionRegression`, `unifiedReadingReviewRegression`.
- 91 test lẻ cần trình duyệt, nằm rải trong các file về đọc, từ vựng trang đọc, hẹn giờ đọc, sao lưu trên IndexedDB thật và khôi phục bài làm (nhiều nhất là `suiteFinalizationRecovery`, `readingTimingRejections`, `readingVocabSourceResolution`).

Báo cáo Phase 3 chỉ nêu tên 5 file lỗi nặng nhất. Thực tế các test lẻ cần trình duyệt trong những file trên cũng lỗi cùng nguyên nhân ở Phase 3, nên số lỗi hai lần chạy bằng nhau.

Mọi test không cần trình duyệt đều đạt, kể cả các test chống mất dữ liệu: `dataLossBaseline`, `appDataV2`, `legacyMigrationBrickRegression`, `practiceRecordPersistence`, `externalBackupServiceV2`.

## Test mới trong Phase 4

| File | Kiểm tra |
| --- | --- |
| `grammarProgressStore.test.js` (4 test) | Chuyển kết quả cũ từ localStorage vào AppData một lần rồi xoá khoá cũ; giữ điểm cao nhất và lần làm mới nhất; lưu thất bại thì giữ bài làm trên máy cho lần mở sau; vẫn chạy khi không có AppData |
| `storagePersistence.test.js` (5 test) | Không làm gì khi trình duyệt không hỗ trợ; chỉ xin một lần và nhớ kết quả; bỏ qua khi đã được giữ; chạy sau khi AppData sẵn sàng; lỗi từ trình duyệt không làm hỏng app |
| `offlineSupport.test.js` (6 test) | Chỉ đăng ký service worker trên https và localhost, không trên `file://`, http thường hay Capacitor; cài đặt lưu khung app và xoá cache cũ; có mạng thì lấy bản mới và cập nhật cache; mất mạng thì dùng bản trong cache; bỏ qua POST, tên miền khác, âm thanh và yêu cầu theo đoạn |
| `grammarLessons.test.js`, `dailyPlanCard.test.js` (đã có) | Cập nhật để đọc kết quả ngữ pháp qua kho mới |

## Kiểm tra build

`node scripts/build-bundles.mjs --check` cho kết quả "Bundle check passed: 19 outputs are current."

## Chưa kiểm được

- **Service worker trên trình duyệt thật:** `sw.js` mới được kiểm bằng môi trường giả lập. Cần mở app qua `http://localhost`, tải vài trang, tắt mạng rồi tải lại để xác nhận.
- **Lời xin giữ dữ liệu trên Firefox:** cần thử trên trình duyệt thật để xem lời hỏi hiện một lần.
- **Chuyển kết quả ngữ pháp từ bản Phase 3:** đã kiểm bằng test đơn vị, chưa thử trên một hồ sơ trình duyệt thật đã dùng bản Phase 3.
- **Test dùng Playwright:** cần máy có Chromium, chạy như hướng dẫn trong `TEST_REPORT_PHASE2.md`.
