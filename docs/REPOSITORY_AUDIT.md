# Repository Audit — IELTS-practice (IELTS Atlas)

> Phase 1 của dự án bản địa hoá tiếng Việt. Tài liệu này chỉ mô tả hiện trạng, **chưa sửa** bất kỳ dòng code nào của learning engine.

- Upstream: `https://github.com/sallowayma-git/IELTS-practice`, nhánh `main`
- Commit được audit: `b4037f2` (docs(readme): add multi-device product entry), phiên bản runtime `0.6.4`
- Ngày audit: 2026-12-14
- Môi trường chạy kiểm tra: Linux, Node.js 22.23.5, Python 3.13.18, **không có Playwright/Chromium**

## 1. Tổng quan

IELTS Atlas là một ứng dụng **web tĩnh thuần frontend**: một điểm vào duy nhất `index.html`, chạy được qua `file://` hoặc bất kỳ static server nào. Không có backend, không có framework (vanilla JS, IIFE gắn vào `globalThis`), không có bước build bắt buộc khi chạy — chỉ cần build lại bundle khi sửa source.

Repo còn có hai sản phẩm khác ở nhánh riêng, **không thuộc phạm vi audit này**:

| Nhánh | Sản phẩm | Công nghệ |
| --- | --- | --- |
| `main` (audit) | IELTS Atlas web | HTML/CSS/JS thuần |
| `IELTS-EVO` | Desktop app | Tauri 2 · Vue · Rust |
| `product/multi-device` | Server tự host đồng bộ nhiều thiết bị | Node.js, Docker |

Lưu ý: workflow CI (`.github/workflows/ci.yml`) chạy trên nhánh `opensource`, không phải `main`.

## 2. Quy mô

| Hạng mục | Số liệu |
| --- | --- |
| `index.html` | 2.811 dòng, ~185 KB, `<html lang="zh-CN">` |
| Source JS (trừ bundle) | ~105.000 dòng |
| Bundle JS đã build (`js/bundles/`) | 18 file |
| Tài sản đề đọc (`assets/generated/reading-exams`) | 245 đề + manifest + trang unified, 5,7 MB |
| Lời giải đọc (`assets/generated/reading-explanations`) | 245 file, 4,8 MB (tiếng Trung) |
| Từ điển/word list (`assets/wordlists`) | 6,6 MB |
| Test | 150 file test JS (`node --test`), 70 test Python unittest, 72 script E2E |
| Kích thước repo (clone depth 50) | ~78 MB |

## 3. Kiến trúc

### 3.1 Khởi động

`index.html` nạp 4 bundle lõi theo thứ tự: `runtime-entry` → `core-foundation` → `ui-shell` → `legacy-app`. Sau đó `js/runtime/lazyLoader.js` nạp theo yêu cầu các bundle tính năng (browse, practice, session, vocabulary, settings/more, theme, dictionary…).

### 3.2 Module source

| Thư mục | Vai trò |
| --- | --- |
| `js/app/` | Entry app, state bridge, controller thư viện, session, test-set (suite) |
| `js/core/` | Practice core, recorder, lưu trữ, vocab store, scheduler (SM-2), backup ngoài, reset |
| `js/data/v2/` | Data kernel v2 trên IndexedDB (`IELTSAtlasDataV2`, version 2), catalog, sync model, reading view cache |
| `js/runtime/` | Lazy loader, boot screen, trang đọc unified, registry đề/lời giải, timing |
| `js/services/` | Discovery/quản lý ngân hàng đề, thống kê, thành tích, đồng bộ thư mục OneDrive |
| `js/components/` | Settings, chẩn đoán, modal lịch sử, bookshelf, vocab reader, onboarding |
| `js/presentation/` | Điều hướng, theme, More Tools, mini game, incident center, nền Three.js |
| `js/utils/` | Storage helper, so khớp đáp án, import/export, Markdown export, phát âm |
| `js/diagnostics/` | Hệ thống chẩn đoán/sự cố (có `.d.ts`) |
| `assets/generated/` | Dữ liệu đề đọc và lời giải đã sinh, trang luyện đọc/nghe unified |
| `developer/` | Tài liệu nội bộ, test, script release |
| `scripts/` | Build bundle, build từ điển ECDICT, build phiên âm, build chẩn đoán |

### 3.3 Màn hình chính (`data-view`)

`overview` (tổng quan), `browse` (thư viện đề), `bookshelf`, `practice` (lịch sử luyện tập), `reading-notebook`, `vocab`, `more` (công cụ khác), `settings`.

### 3.4 Luồng luyện tập

Trang chính mở trang luyện tập trong **cửa sổ mới** (`window.open`), trang luyện tập giao tiếp với trang chính qua `postMessage` / `BroadcastChannel`. Trang chính chuẩn hoá điểm và ghi bản ghi. Đây là điểm quan trọng khi đóng gói Android (xem `IMPLEMENTATION_PLAN.md`, Phase 5).

### 3.5 Lưu trữ

| Kho | Dùng cho |
| --- | --- |
| IndexedDB `IELTSAtlasDataV2` (v2, store `documents`, `system`, …) | Toàn bộ dữ liệu lõi: bản ghi, từ vựng, cài đặt, cấu hình ngân hàng đề |
| IndexedDB `IELTSAtlasExternalBackupV2` | Snapshot sao lưu |
| IndexedDB `IELTSAtlasReadingViewCache` | Cache hiển thị trang đọc |
| IndexedDB cũ `ExamSystemDB`, `ExamSystemExternalBackup` | Chỉ để migrate dữ liệu cũ |
| localStorage | Chỉ migrate legacy và vài trạng thái tương thích |
| sessionStorage | Nháp phiên làm bài |

Có sẵn: export/import JSON, danh sách backup, đồng bộ thư mục OneDrive qua File System Access API (`showDirectoryPicker`).

### 3.6 Phụ thuộc bên ngoài

- Runtime: `assets/vendor/three.min.js` (Three.js, MIT, bản build cũ đã deprecated từ r150) — chỉ dùng cho nền động.
- Dev: `developer/package.json` → `playwright@1.62.1`; CI cài thêm Python `playwright==1.56.0`.
- Không dùng CDN cho code runtime. `index.html` có link ra ngoài (Xiaohongshu, Tencent Docs, GitHub) ở phần giới thiệu.
- Phát âm: Web Speech API (`speechSynthesis`), không có file audio.

## 4. Build & release

| Lệnh | Tác dụng |
| --- | --- |
| `node scripts/build-bundles.mjs` | Ghép source thành `js/bundles/*.bundle.js` (không minify, không cần npm) |
| `node scripts/build-bundles.mjs --check` | Kiểm tra bundle có khớp source không |
| `bash developer/release.sh <version>` | Build bundle rồi đóng gói `dist/ielts-practice-<version>.zip` (cần `zip`, `zipinfo`) |
| `node scripts/build-ecdict-reading-dictionary.mjs` | Sinh từ điển đọc từ ECDICT |
| `node scripts/build-ielts-core-phonetics.mjs` | Sinh phiên âm cho word list IELTS core |

Quy tắc của upstream: **không sửa bundle bằng tay**, luôn build lại bằng script.

## 5. Kết quả chạy test (commit `b4037f2`)

| Bộ test | Lệnh | Kết quả |
| --- | --- | --- |
| Bundle drift | `node scripts/build-bundles.mjs --check` | **Đạt** — 19 output khớp source (có cảnh báo trùng ký hiệu `spellingErrorCollector`) |
| JS unit/regression | `npm test --prefix developer` (chạy trực tiếp `node --test`) | 733/765 đạt, **32 file lỗi — tất cả do thiếu package `playwright`** |
| Python unittest | `python -m unittest discover -s developer/tests/py` | **70/70 đạt** |
| Tính toàn vẹn dữ liệu đọc | `python developer/tests/ci/check_reading_data_integrity.py` | **Đạt** — 245 file, không trùng, không lỗi parse |
| Static suite | `python developer/tests/ci/run_static_suite.py` | 130/139 đạt; 6 lỗi do thiếu Playwright; **3 lỗi thật** (dưới đây) |
| E2E trình duyệt | `developer/tests/e2e/*` | **Chưa chạy được** — cần Playwright + Chromium |
| Chạy app | `python -m http.server` rồi tải `index.html` | 12/12 tài nguyên CSS/JS/asset được tham chiếu tải thành công; chưa kiểm tra giao diện bằng trình duyệt thật |

### 3 lỗi static suite có sẵn từ upstream (không do chúng ta gây ra)

1. **CSS convergence guard** — `css/folder-sync.css` chưa nằm trong danh sách CSS cho phép.
2. **v2 data architecture guard** — một số file truy cập trực tiếp `localStorage`/`indexedDB` ngoài data kernel (`appData.js`, `readingViewCache.js`, `syncFolderAdapter.js`, `bookshelfView.js`).
3. **Settings button coverage** — nút `folder-sync-entry-btn` có trong DOM nhưng thiếu trong cấu hình test.

Cả ba liên quan tính năng đồng bộ OneDrive mới thêm ở v0.6.4; nhiều khả năng nhánh `opensource` (nơi CI chạy) đã cập nhật guard. Đề xuất ghi nhận là baseline, không sửa trong Phase 1.

### Cần gì để chạy đủ test

Cài Playwright (`npm ci --prefix developer`, `pip install playwright==1.56.0`, `playwright install chromium`). Đây là package do chính repo khai báo nên cần chủ dự án đồng ý trước khi cài. Sau khi cài, chạy lại toàn bộ để có baseline đầy đủ trước Phase 2.

## 6. Nhận xét kỹ thuật chính

- **Chưa có hệ thống i18n.** Khoảng 2.800 chuỗi tiếng Trung duy nhất nằm rải trong 94 file (chi tiết ở `FEATURE_MAP.md`). Đây là khối việc lớn nhất của Phase 2.
- **Code là IIFE + global**, không module ES. Hệ thống i18n phải tương thích kiểu này và được đưa vào bundle `runtime-entry` để có sẵn sớm nhất.
- **Trang luyện tập là cửa sổ riêng**, nên i18n phải nạp được ở cả `reading-practice-unified.html` và `listening-practice-unified.html`.
- **Bundle được commit vào repo** và CI kiểm tra drift, nên mỗi commit sửa source phải kèm bundle build lại.
- Có nhiều guard tĩnh chặt (cấm inline script/style trong `index.html`, cấm truy cập storage ngoài kernel). Code mới cần tuân theo để không làm tăng lỗi.
