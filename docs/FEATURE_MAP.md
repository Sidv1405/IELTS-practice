# Feature Map — IELTS Atlas v0.6.4 → bản tiếng Việt

Bảng này nối từng tính năng hiện có với file chính, trạng thái, và việc cần làm cho bản tiếng Việt. Không tính năng nào bị xoá; mục nào đề xuất ẩn/tắt đều cần chủ dự án duyệt (theo ràng buộc "không xoá chức năng gốc khi chưa được duyệt").

## 1. Tính năng hiện có

| # | Tính năng | Màn hình / file chính | Trạng thái gốc | Việc cho bản VI |
| --- | --- | --- | --- | --- |
| 1 | Tổng quan học tập (số bài, độ chính xác, thời gian, streak) | `overview` · `js/views/overviewView.js`, `js/services/overviewStats.js` | Ổn định | Dịch UI; thêm dashboard tiến độ (Phase 3.10) |
| 2 | Thư viện đề (lọc P1–P3, tìm, sắp xếp, trạng thái) | `browse` · `js/app/browseController.js`, `js/components/bookshelfView.js` | Ổn định | Dịch UI; tiêu đề đề đang dạng "English 中文" → hiển thị phần tiếng Anh + tên tiếng Việt khi có |
| 3 | Luyện đọc unified (làm bài, chấm, highlight, so đáp án) | `assets/generated/reading-exams/reading-practice-unified.html`, `js/runtime/unifiedReadingPage.js` | Ổn định | Dịch khung UI; **giữ nguyên** đoạn văn và câu hỏi tiếng Anh |
| 4 | Lời giải đề đọc | `assets/generated/reading-explanations/*.js` | Tiếng Trung | Không dịch máy; xem `LICENSE_AND_CONTENT_AUDIT.md` |
| 5 | Chế độ học đáp án (背题 / reading review) | `js/app/practiceReviewFlow.js` | Ổn định | Dịch UI |
| 6 | Luyện nghe (mở rộng cục bộ, người dùng tự cung cấp) | `assets/generated/listening-exams/listening-practice-unified.html`, `js/listeningUnifiedWrapper.js`, `js/listeningRecordBridge.js` | Có khung, **không có dữ liệu** | Dịch UI; cần nguồn nghe hợp pháp (Phase 3) |
| 7 | Listening Review Studio | `js/listeningReviewStudio.js` | Ổn định | Dịch UI |
| 8 | Test-set (chuỗi nhiều bài) | `js/app/suitePracticeMixin.js` | Ổn định | Dịch UI; kiểm tra trên Android (popup) |
| 9 | Lịch sử luyện tập, thống kê, heatmap, radar lỗi | `practice` · `js/components/practiceHistoryEnhancer.js`, `js/services/readingAnalytics.js` | Ổn định | Dịch UI, định dạng ngày/số theo vi-VN |
| 10 | Xuất Markdown | `js/utils/markdownExporter.js` | Ổn định | Dịch nhãn trong file xuất |
| 11 | Từ vựng: word list, ôn tập SM-2, phát âm, phím tắt chấm | `vocab` · `js/core/vocabStore.js`, `js/core/vocabScheduler.js`, `js/components/vocabSessionView.js` | Nghĩa tiếng Trung | Thay/thêm nghĩa tiếng Việt (Phase 3.1); giữ SM-2 |
| 12 | Vocab reader: chọn từ trong bài đọc, tra nhanh, lưu | `js/components/readingVocabReader.js`, `js/core/dictionaryService.js`, `assets/wordlists/ecdict_reading.bundle.js` | Từ điển ECDICT Anh–Trung | Thêm từ điển Anh–Việt; tự lưu từ chưa biết (Phase 3.6) |
| 13 | Sổ tay đọc (reading notebook) | `reading-notebook` · `js/components/readingNotebookView.js` | Ổn định | Dịch UI |
| 14 | Thu thập lỗi chính tả | `js/app/spellingErrorCollector.js` | Ổn định | Dịch UI; nền cho phân tích lỗi (Phase 3.8) |
| 15 | Thành tích | `js/services/achievementManager.js` | Ổn định | Dịch tên/mô tả thành tích |
| 16 | Mini game, nền động Three.js, theme | `js/presentation/miniGames.js`, `threeBackground.js`, `js/theme-switcher.js` | Ổn định | Dịch UI |
| 17 | Sự kiện Giáng sinh 2026 | `assets/christmas-2026/`, `js/runtime/seasonalEvent.js` | Theo mùa | Dịch chuỗi; giữ nguyên |
| 18 | Cài đặt: theme, nạp ngân hàng đề, cấu hình đề | `settings` · `js/components/libraryManagerPanel.js`, `practiceSettingsPanel.js` | Ổn định | Dịch UI; thêm bộ chọn ngôn ngữ |
| 19 | Sao lưu / khôi phục / export-import JSON | `js/core/externalBackupService.js`, `js/utils/vocabDataIO.js` | Ổn định | Dịch UI; thêm kiểm tra khi nâng phiên bản (Phase 4) |
| 20 | Đồng bộ thư mục OneDrive | `js/presentation/syncPanel.js`, `js/services/syncService.js`, `syncFolderAdapter.js` | Desktop Chrome/Edge | Dịch UI; **không chạy trên Android WebView** |
| 21 | Xoá toàn bộ dữ liệu | `js/core/siteDataReset.js` | Ổn định | Dịch UI và hộp xác nhận |
| 22 | Chẩn đoán / incident center | `js/diagnostics/`, `js/presentation/incident-center.js`, `js/components/diagnosticSettingsPanel.js` | Ổn định | Dịch UI; báo cáo kỹ thuật có thể giữ tiếng Anh |
| 23 | Onboarding tour | `js/components/onboardingTour.js` | Ổn định | Viết lại nội dung bằng tiếng Việt |
| 24 | Trang fallback khi lỗi khởi động | `js/boot-fallbacks.js` | Ổn định | Dịch (phải có sẵn trước khi i18n kịp nạp) |

## 2. Chuỗi hiển thị cần dịch

Quét bằng script (bỏ qua `js/bundles/`, `assets/generated/`, `developer/`, word list):

| Chỉ số | Giá trị |
| --- | --- |
| File có chữ Hán | 94 |
| Dòng có chữ Hán | 5.701 (trong đó 2.237 dòng là comment) |
| Chuỗi literal / text HTML chứa chữ Hán | 3.397 |
| Chuỗi duy nhất | ~2.800 |
| Trong đó là `console.*` (log dev, không cần dịch) | ~760 dòng |

Ước tính thực tế: **khoảng 2.000 chuỗi người dùng nhìn thấy**, phần còn lại là log/comment.

File nhiều chuỗi nhất (nên làm trước):

| Chuỗi | File |
| --- | --- |
| 226 | `js/main.js` |
| 213 | `index.html` |
| 175 | `js/practice-page-enhancer.js` |
| 175 | `js/views/legacyViewBundle.js` |
| 155 | `js/app/examSessionMixin.js` |
| 141 | `js/boot-fallbacks.js` |
| 127 | `js/components/vocabSessionView.js` |
| 122 | `js/app/suitePracticeMixin.js` |
| 117 | `js/listeningReviewStudio.js` |
| 103 | `js/core/externalBackupService.js` |
| 100 | `js/components/readingVocabReader.js` |
| 94 | `js/app/examActions.js` |
| 80 | `js/components/onboardingTour.js`, `diagnosticSettingsPanel.js` |
| 76 | `js/components/bookshelfView.js` |

Ngoài ra: `reading-practice-unified.html` (34 dòng), `listening-practice-unified.html` (10 dòng), `templates/exam-placeholder.html` (37 chuỗi).

Chuỗi tiếng Anh trong UI (nhãn như "Library", "Settings" lẫn với tiếng Trung) cũng sẽ được đưa vào từ điển dịch cùng đợt.

## 3. Nội dung học (không dịch tự động)

| Loại | Vị trí | Ngôn ngữ | Xử lý |
| --- | --- | --- | --- |
| Đoạn văn + câu hỏi đọc | `assets/generated/reading-exams/*.js` | Tiếng Anh (tiêu đề kèm tên tiếng Trung) | Giữ nguyên tiếng Anh |
| Lời giải | `assets/generated/reading-explanations/*.js` | Tiếng Trung | Không phát hành; xem audit bản quyền |
| Word list `ielts_core`, `cet4`, `vocabulary.json` | `assets/wordlists/`, `assets/data/` | Anh + nghĩa Trung | Cần nghĩa tiếng Việt từ nguồn có giấy phép |
| Từ điển ECDICT | `assets/wordlists/ecdict_reading.bundle.js` | Anh–Trung, MIT | Giữ cho en-US/zh tham khảo; thêm từ điển Anh–Việt |

## 4. Tính năng mới yêu cầu (Phase 3) và điểm nối vào code cũ

| Tính năng | Điểm nối dự kiến |
| --- | --- |
| Từ điển Anh–Việt | `js/core/dictionaryService.js` + nguồn dữ liệu mới cạnh `ecdict_reading.bundle.js` |
| IPA + audio phát âm | `assets/wordlists/ielts_core.json` đã có `phonetic`; audio qua `js/utils/wordPronunciation.js` (Web Speech) |
| Giải thích + ví dụ | Mở rộng mục từ trong vocab store |
| Dịch câu sang tiếng Việt | Popup trong `readingVocabReader.js`; nguồn dịch cần chọn (xem plan) |
| Ngữ pháp tiếng Việt | Nội dung mới, tự biên soạn |
| Tự lưu từ chưa biết | Mở rộng luồng lưu của vocab reader |
| Ôn tập ngắt quãng | Dùng lại `vocabScheduler.js` (SM-2 có sẵn) |
| Giải thích câu sai | Dữ liệu lời giải mới (tiếng Việt), nối vào trang kết quả |
| Kế hoạch học hằng ngày | Dùng `practiceReviewScheduler.js` + overview |
| Dashboard tiến độ | Mở rộng `overviewView.js` |
