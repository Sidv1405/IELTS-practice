# Báo cáo kiểm thử tổng (Phase 6)

- **Ngày:** 15/12/2026
- **Nhánh:** `vi/phase-6-qa`, commit `e389dc93` (chứa toàn bộ thay đổi từ Phase 2 đến Phase 6)
- **Môi trường:** Node.js trên Linux, không có Chromium.

## Lệnh chạy

```
node --test --test-concurrency=4 developer/tests/js/*.test.js
```

Đã chạy 155 file. Bỏ ra 4 file treo khi không có trình duyệt thay vì báo lỗi: `folderSyncPersistence`, `folderSyncRelease`, `diagnosticStore`, `readingViewCachePersistence`.

## Kết quả

| Mục | Phase 3 | Phase 4 | Phase 6 |
| --- | --- | --- | --- |
| Tổng số test | 908 | 921 | 925 |
| Đạt | 812 | 827 | 833 |
| Lỗi | 94 | 94 | 92 |

Phase 6 có ít lỗi hơn vì `diagnosticStore` và `readingViewCachePersistence` được bỏ ra từ đầu, thay vì bị dừng tay giữa chừng như ở Phase 4.

Cả 92 lỗi đều do không mở được trình duyệt (`browserType.launch: Executable doesn't exist`):

- 3 file lỗi cả file: `dataKernelV2`, `readingInteractionRegression`, `unifiedReadingReviewRegression`.
- 89 test lẻ cần trình duyệt, trong 25 file khác. Nhiều nhất là `suiteFinalizationRecovery`, `readingTimingRejections`, `readingVocabSourceResolution` và `readingReviewPlansPersistence`.

Mọi test không cần trình duyệt đều đạt.

## Theo từng mảng

| Mảng | Test chính | Không cần trình duyệt | Cần trình duyệt |
| --- | --- | --- | --- |
| Bản địa hoá | `i18nCore`, `i18nCompleteness`, `i18nNoHardcodedVietnamese` (mới) | Đạt hết | Không có |
| Đọc | `questionTypeTips`, `sentenceTranslator`, `reviewHighlightDictionaryVi`, `readingTiming*` | Đạt hết | Lỗi do thiếu trình duyệt (hẹn giờ, tương tác) |
| Nghe | `listeningDiagnostics`, `listeningRecordBridgeParser`, `listeningRecordBridgeProtocol`, `lazyLoaderOptionalListening` | Đạt hết | Không có |
| Từ vựng | `vocabStore`, `vocabDataIO`, `readingVocabularyModel`, `dictionaryVietnamese`, `dictionaryLoader`, `buildViDictionary` | Đạt hết | Lỗi do thiếu trình duyệt (từ vựng trên trang đọc) |
| Thống kê | `overviewStats`, `overviewPerformance`, `dailyPlanCard` | Đạt hết | Không có |
| Chuyển dữ liệu, sao lưu | `dataLossBaseline`, `appDataV2`, `legacyMigrationBrickRegression`, `grammarProgressStore`, `externalBackupServiceV2` | Đạt hết | Lỗi do thiếu trình duyệt (IndexedDB thật) |
| Offline | `offlineSupport`, `storagePersistence` | Đạt hết | Không có |
| Android | `androidShell` (mới), `offlineSupport` (không đăng ký service worker trong Capacitor) | Đạt hết | Không có |

## Test mới trong Phase 6

| File | Kiểm tra |
| --- | --- |
| `androidShell.test.js` (4 test) | Cấu hình Capacitor hợp lệ; `mobile/` chỉ phụ thuộc Capacitor và không chứa logic học; app đóng gói đủ mọi tệp `index.html` cần cùng `LICENSE`, không kèm `developer/`, `docs/`, `scripts/`; script chép tệp từ chối ghi ra ngoài thư mục cho phép |
| `i18nNoHardcodedVietnamese.test.js` (2 test) | Không có chữ tiếng Việt viết thẳng trong mã `js/` ngoài tệp ngôn ngữ, trừ 3 dòng được liệt kê kèm lý do; danh sách ngoại lệ không còn dòng thừa |

## Kiểm tra build

`node scripts/build-bundles.mjs --check` cho kết quả "Bundle check passed: 19 outputs are current."

## Chưa kiểm được

Các mục này cần trình duyệt thật hoặc máy Android, và có trong `REMAINING_ISSUES.md`:

- 92 test lỗi vì thiếu trình duyệt, 4 file bị bỏ ra, và các test end-to-end.
- Service worker, lời xin giữ dữ liệu và việc chuyển kết quả ngữ pháp trên trình duyệt thật.
- App Android trên điện thoại và máy tính bảng.
