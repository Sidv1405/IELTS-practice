# Báo cáo test Phase 3 (tính năng học)

- **Ngày:** 15/12/2026
- **Nhánh:** `vi/phase-3-dictionary`, commit `d2d09b13`
- **Môi trường:** Node.js trên Linux, không có Chromium, như khi chạy Phase 2.

## Lệnh chạy

```
node --test --test-concurrency=4 --test-timeout=60000 developer/tests/js/*.test.js
```

Đã chạy 152 file. Như Phase 2, hai file `folderSyncPersistence.test.js` và `folderSyncRelease.test.js` được bỏ ra, vì khi không có trình duyệt chúng treo thay vì báo lỗi.

## Kết quả

| Mục | Phase 2 | Phase 3 |
| --- | --- | --- |
| Tổng số test | 866 | 908 |
| Đạt | 770 | 812 |
| Lỗi | 96 | 94 |
| Huỷ do quá thời gian | 2 | 2 |

Mọi lỗi đều do không mở được trình duyệt (`browserType.launch: Executable doesn't exist`), và nằm trong đúng 5 file đã lỗi ở Phase 2:

- `dataKernelV2`
- `diagnosticStore`
- `readingInteractionRegression`
- `readingViewCachePersistence`
- `unifiedReadingReviewRegression`

42 test mới của Phase 3 đều đạt. Mọi test không cần trình duyệt đều đạt.

## Test mới trong Phase 3

| File | Kiểm tra |
| --- | --- |
| `buildViDictionary.test.js` | Đọc từ điển Hồ Ngọc Đức và Wiktionary; bỏ nghĩa trùng; chọn IPA đúng; bỏ mục chỉ là dạng biến thể |
| `dictionaryVietnamese.test.js` | Gộp nghĩa tiếng Việt từ hai nguồn, ưu tiên IPA có trọng âm, ghi nguồn |
| `dictionaryLoader.test.js` | Thứ tự nạp từ điển; app vẫn chạy khi thiếu từ điển tiếng Việt |
| `reviewHighlightDictionaryVi.test.js` | Popup hiện nghĩa tiếng Việt và nguồn; nút phát âm; tự lưu từ đã tra; mục dịch câu chỉ có ở cụm từ 3 từ trở lên |
| `sentenceTranslator.test.js` | Ngôn ngữ đích; liên kết Google Dịch; dịch trên thiết bị; không gửi văn bản đi khi không có trình dịch |
| `grammarLessons.test.js` | Nội dung 10 bài; chấm bài tập; lưu tiến độ |
| `dailyPlanCard.test.js` | Các dòng kế hoạch; tóm tắt từ vựng; bảng tiến độ; dải 7 ngày qua ranh giới tháng; bỏ qua nguồn lỗi |
| `questionTypeTips.test.js` | Gom câu sai theo dạng; không hiện ở giao diện tiếng Trung; mọi dạng câu hỏi đều có mẹo và giấy phép |
| `i18nCore.test.js`, `i18nCompleteness.test.js` | Mọi khoá mới có đủ ba ngôn ngữ |

## Kiểm tra build

`node scripts/build-bundles.mjs --check` cho kết quả "Bundle check passed: 19 outputs are current."

## Chưa kiểm được

- **Giao diện thật trên trình duyệt:** popup dịch câu, mục mẹo dưới bảng kết quả, thẻ kế hoạch và bảng tiến độ mới được kiểm bằng test đơn vị, chưa được mở trên trình duyệt thật.
- **Trình dịch trên thiết bị của Chrome:** chỉ kiểm bằng bản giả lập trong test.
- **Test end-to-end và test dùng Playwright:** cần máy có Chromium, chạy như hướng dẫn trong `TEST_REPORT_PHASE2.md`.
