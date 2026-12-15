# Implementation Plan — Bản tiếng Việt của IELTS Atlas

Kế hoạch này dựa trên `REPOSITORY_AUDIT.md`, `FEATURE_MAP.md` và `LICENSE_AND_CONTENT_AUDIT.md`. Mỗi phase kết thúc bằng một lần duyệt.

## 0. Nguyên tắc chung

- Code nằm ở fork công khai `Sidv1405/IELTS-practice`, mỗi phase một nhánh `vi/...`, không đẩy thẳng lên nhánh mặc định. Không thêm đề, lời giải, audio bên thứ ba.
- Commit nhỏ, mỗi commit build lại bundle bằng `node scripts/build-bundles.mjs` và qua `--check`.
- Không sửa bundle bằng tay, không xoá tính năng gốc.
- Không tăng số lỗi static suite so với baseline (130/139, 3 lỗi có sẵn).
- Trước Phase 2: cài Playwright để có baseline E2E đầy đủ (cần chủ dự án đồng ý).

## Phase 2 — Hệ thống i18n và giao diện tiếng Việt

### Thiết kế và lý do

| Quyết định | Lý do |
| --- | --- |
| Module `js/i18n/i18n.js` dạng IIFE gắn `globalThis.AppI18n` | Toàn bộ code hiện tại là IIFE + global; ES module sẽ phá chạy qua `file://` |
| Từ điển dịch là file JS (`js/i18n/locales/vi-VN.js`, `en-US.js`, `zh-CN.js`) thay vì JSON | `fetch()` JSON bị chặn khi mở qua `file://`; file JS nạp bằng `<script>` luôn chạy |
| Giữ `zh-CN` làm locale thứ ba (ẩn hoặc tuỳ chọn) | Chuỗi gốc tiếng Trung trở thành bản dịch zh-CN, không mất chức năng gốc, dễ đối chiếu khi upstream cập nhật |
| Key theo không gian tên: `nav.library`, `settings.backup.create`, `vocab.session.rate.good` | Dễ tìm, tránh trùng |
| API: `t(key, params)`, `setLocale()`, `getLocale()`, sự kiện `locale-changed` | Đủ cho JS; `params` để nội suy số/tên |
| HTML tĩnh dùng `data-i18n="key"`, `data-i18n-attr="title:key;placeholder:key"` | Không cần inline script (guard của upstream cấm inline) |
| Định dạng ngày/số qua `Intl` với locale hiện tại | Hiển thị đúng kiểu vi-VN (dd/MM/yyyy, dấu phẩy thập phân) |
| Thiếu key → rơi về en-US, rồi key; ghi cảnh báo trong chế độ dev | Không bao giờ hiện chuỗi rỗng |
| Lưu lựa chọn ngôn ngữ qua data kernel v2 (setting), không dùng `localStorage` trực tiếp | Tuân theo guard kiến trúc v2 và được backup/sync cùng cài đặt |
| Nạp `i18n` trong bundle `runtime-entry` và ở 2 trang unified đọc/nghe | Trang luyện tập là cửa sổ riêng, cần i18n riêng |
| `<html lang>` đổi theo locale | Trình đọc màn hình và font hiển thị tiếng Việt đúng |
| Không dịch đoạn văn/câu hỏi tiếng Anh | Theo yêu cầu; nội dung học giữ nguyên |

`console.*` log và comment không dịch trong Phase 2 (khoảng 760 dòng log, 2.200 dòng comment).

### Thứ tự commit dự kiến

1. Thêm `js/i18n/` (core + 3 locale rỗng) và test unit cho `t()`, fallback, nội suy.
2. Đưa i18n vào `runtime-entry` bundle; `<html lang>` theo locale; build lại bundle.
3. Bộ chọn ngôn ngữ trong Settings (vi-VN mặc định, en-US, zh-CN).
4. Điều hướng + `index.html` (213 chuỗi).
5. Hộp thoại giấy phép (dịch, giữ nghĩa GPL) và `boot-fallbacks.js`.
6. Từng nhóm theo file nhiều chuỗi nhất: `main.js`, `legacyViewBundle.js`, `examSessionMixin.js`, `practice-page-enhancer.js`, `suitePracticeMixin.js`, `examActions.js`…
7. Settings, backup, sync, diagnostics.
8. Vocab, vocab reader, notebook, achievements, mini game, onboarding.
9. Trang unified đọc/nghe, Listening Review Studio, Markdown export.
10. Test "độ phủ dịch": quét chữ Hán trong chuỗi hiển thị ngoài `zh-CN.js`; so key giữa 3 locale.

Ước tính: **8–12 ngày làm việc** (khoảng 2.000 chuỗi + tách logic).

## Phase 3 — Tính năng học

| # | Tính năng | Hướng làm | Ước tính |
| --- | --- | --- | --- |
| 1 | Từ điển Anh–Việt | Chọn nguồn có giấy phép, script build sang bundle giống ECDICT, nối vào `dictionaryService` | 3–5 ngày |
| 2 | IPA + phát âm | IPA từ ECDICT; phát âm qua Web Speech, Android dùng plugin TTS | 1–2 ngày |
| 3 | Giải thích + ví dụ | Mở rộng mục từ; ví dụ từ nguồn có giấy phép | 2 ngày |
| 4 | Dịch câu | Quyết định cần chủ dự án chọn: dịch thủ công theo bài, hoặc mô hình chạy cục bộ (nặng), hoặc API tuỳ chọn (cần mạng, không bắt buộc) | 2–6 ngày |
| 5 | Ngữ pháp tiếng Việt | Bộ bài ngữ pháp tự viết (Markdown → bundle) | 4–6 ngày nội dung |
| 6 | Tự lưu từ chưa biết | Từ tra trong bài đọc tự vào danh sách "từ mới" | 1–2 ngày |
| 7 | Ôn tập ngắt quãng | Dùng lại SM-2 trong `vocabScheduler.js` | 1 ngày |
| 8 | Giải thích câu sai | Schema lời giải tiếng Việt mới, tách khỏi lời giải tiếng Trung | 2–3 ngày (chưa tính viết nội dung) |
| 9 | Kế hoạch học hằng ngày | Dựa trên `practiceReviewScheduler` + overview | 2 ngày |
| 10 | Dashboard tiến độ | Mở rộng overview | 2 ngày |

Nội dung bài đọc/nghe hợp pháp là việc riêng, phụ thuộc nguồn được chọn.

Ước tính: **20–30 ngày** code, chưa tính biên soạn nội dung.

## Phase 4 — Local-first

- Giữ IndexedDB `IELTSAtlasDataV2`; mọi dữ liệu mới (từ mới, kế hoạch học, ngôn ngữ) đi qua data kernel v2.
- Test migration: dữ liệu v0.6.4 gốc → bản VI không mất bản ghi, từ vựng, cài đặt.
- Backup/restore: thêm trường `appVariant`/`schemaVersion` vào file export; khôi phục được file của upstream.
- Offline: thêm service worker khi chạy qua http(s) để cache asset (không áp dụng cho `file://`).
- Android: thiết kế lớp adapter storage; nếu IndexedDB trong WebView đủ ổn định thì giữ nguyên, chỉ chuyển SQLite (`@capacitor-community/sqlite`) khi test cho thấy mất dữ liệu.

Ước tính: **5–8 ngày**.

## Phase 5 — Android với Capacitor

Rủi ro đã thấy từ code:

| Rủi ro | Chi tiết | Hướng xử lý |
| --- | --- | --- |
| Cửa sổ popup | Luyện tập mở bằng `window.open` + `postMessage` (10 file dùng `window.open`). WebView Android không hỗ trợ đa cửa sổ như desktop | Chế độ "cùng cửa sổ" (iframe hoặc điều hướng trong app) bật khi chạy trong Capacitor |
| Phát âm | `speechSynthesis` không có trong Android WebView | Plugin TTS của Capacitor sau một lớp adapter trong `wordPronunciation.js` |
| Đồng bộ OneDrive | Dùng `showDirectoryPicker` (File System Access), không có trên Android | Ẩn tính năng trên Android; backup qua chia sẻ file |
| Nạp ngân hàng đề từ thư mục | `webkitdirectory` hạn chế trên Android | Nạp từ file zip qua Filesystem plugin |
| PDF | Mở PDF trong cửa sổ mới | Mở bằng app ngoài hoặc viewer trong app |
| Origin | Capacitor chạy ở `https://localhost`, khác `file://` | Dữ liệu không tự chuyển giữa web và app; dùng export/import |
| Three.js nền động | Tốn pin/GPU | Tắt mặc định trên mobile |

Ước tính: **6–10 ngày** đến bản APK debug chạy được + báo cáo khả thi.

## Phase 6 — QA

- Chạy toàn bộ test gốc (cần Playwright).
- Test mới: độ phủ dịch, luồng đọc/nghe, lưu và ôn từ, thống kê, migration, offline, Android (Playwright mobile viewport + test thủ công trên thiết bị/emulator).
- Test "gói công khai không chứa nội dung bản quyền".

Ước tính: **5–7 ngày**.

## Tổng ước tính

Khoảng **45–70 ngày làm việc** cho code, chưa tính biên soạn nội dung học tiếng Việt và nguồn bài đọc/nghe hợp pháp.

## Quyết định cần chủ dự án chọn trước Phase 2

1. ~~Tên repo private~~ Đã chốt 14/12/2026: dùng fork công khai `Sidv1405/IELTS-practice`.
2. Đã duyệt cài Playwright. Package cài được, nhưng môi trường làm việc chặn tải Chromium nên E2E cần chạy trên máy có Chromium hoặc GitHub Actions.
3. Giữ `zh-CN` làm ngôn ngữ thứ ba trong bộ chọn, hay chỉ giữ nội bộ.
