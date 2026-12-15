# Lưu dữ liệu trên máy, dùng offline và sao lưu (Phase 4)

Tài liệu này mô tả dữ liệu học của IELTS Atlas (bản tiếng Việt) nằm ở đâu, được sao lưu ra sao, vì sao nâng cấp không làm mất dữ liệu, app chạy offline thế nào, và đường chuyển sang SQLite nếu bản Android cần.

Tóm tắt:

- Mọi dữ liệu học nằm trên máy người dùng, trong IndexedDB của trình duyệt. App không cần máy chủ hay tài khoản.
- Một tệp sao lưu JSON (định dạng `ielts-atlas-data-v2`, có checksum) chứa toàn bộ dữ liệu cần giữ và nhập lại được ở máy khác.
- Mở `index.html` từ ổ đĩa thì app chạy hoàn toàn offline. Khi đặt app trên web (https), `sw.js` giữ bản sao các tệp đã mở để dùng lúc mất mạng.
- SQLite không bắt buộc. Lớp lưu trữ đã tách thành một "driver", nên có thể thêm driver SQLite sau mà không đổi định dạng sao lưu.

## 1. Dữ liệu nằm ở đâu

### 1.1 IndexedDB `IELTSAtlasDataV2` (phiên bản schema 2)

Toàn bộ dữ liệu học đi qua `AppData` (`js/data/v2/appData.js`) và `DataKernel` (`js/data/v2/dataKernel.js`). Cơ sở dữ liệu có 5 object store:

| Store | Khoá | Chứa |
|---|---|---|
| `documents` | `logicalKey` | Các "tài liệu" theo khoá logic (bảng 1.2) |
| `system` | `logicalKey` | Dữ liệu hệ thống: lịch sử migration, nhật ký thao tác, số revision |
| `practiceSummaries` | `recordId` | Tóm tắt mỗi lần luyện đề |
| `practiceDetails` | `recordId` | Chi tiết câu trả lời của mỗi lần luyện |
| `practiceAnnotations` | `recordId` | Ghi chú, đánh dấu trên bài làm |

Mỗi bản ghi trong `documents` và `system` là một "envelope": `{ schemaVersion, revision, operationId, updatedAt, state, data }`. Mỗi lần ghi kiểm tra `revision` (so sánh rồi mới ghi), nên hai tab cùng mở không ghi đè dữ liệu của nhau.

### 1.2 Khoá logic và việc sao lưu

Danh mục đầy đủ ở `js/data/v2/dataCatalog.js`. Cột "Sao lưu" cho biết khoá có nằm trong tệp sao lưu hay không.

| Nhóm | Khoá | Sao lưu | Khi nhập lại |
|---|---|---|---|
| Luyện đề | `practice.reviewPlans` và 3 entity store ở trên | Có | Gộp theo id |
| Cài đặt | `settings.values` | Có | Ghép từng trường |
| Thư viện đề | `library.configurations`, `library.importedIndexes`, `library.activeConfigurationId` | Có | Gộp hoặc thay |
| Khôi phục phiên làm dở | `recovery.activeSessions`, `recovery.drafts`, `recovery.readingTiming`, `recovery.interrupted`, `recovery.rejectedCompletions` | Có | Gộp theo id |
| Từ vựng | `vocab.words`, `vocab.userConfig`, `vocab.lists`, `vocab.studySessions`, `vocab.readingState`, `vocab.readingVocabWords`, `vocab.readingBookshelfExams` | Có | Gộp hoặc ghép |
| Tuỳ chọn | `preferences.values` | Có | Ghép từng trường |
| Mục tiêu, thành tích | `goals.items`, `achievements.manual`, `achievements.progress` | Có | Gộp hoặc ghép |
| Cấu hình sao lưu | `backups.settings` | Có | Ghép từng trường |
| Bản sao lưu nội bộ | `backups.entries` | Không | (chính là các bản sao lưu) |
| Lịch sử xuất, nhập | `backups.exportHistory`, `backups.importHistory` | Không | Bỏ qua |
| Phiên cửa sổ | `recovery.windowSession` | Không | Bỏ qua |
| Hệ thống | `system.migrations`, `system.operationJournal`, `system.entityRevisions`, `system.readingViewToken`, `system.folderSyncStatic` | Không | Bỏ qua |

`preferences.values` chứa các trường như giao diện, ngôn ngữ, hẹn giờ, và từ Phase 4 thêm hai trường:

- `grammarProgress`: kết quả bài ngữ pháp theo id bài (`bestScore`, `total`, `lastScore`, `completedAt`).
- `storagePersistence`: kết quả lần xin trình duyệt giữ dữ liệu (`askedAt`, `persisted`).

### 1.3 Những thứ còn ở localStorage

| Khoá | Vì sao ở đây |
|---|---|
| `ielts-vi.dict.autoSaveLookups` | Công tắc tự lưu từ đã tra ở trang đọc. Trang đọc chạy riêng, đây chỉ là tuỳ chọn giao diện của thiết bị, mất cũng không mất dữ liệu học. |
| `ielts_reading_vocab_words_v1`, `ielts_reading_bookshelf_exams_v1` | Bản chép (mirror) của từ vựng trang đọc để tương thích với bản cũ. Bản gốc nằm trong IndexedDB và được ghi lại vào đây sau mỗi lần đổi. |
| Khoá điều phối của công cụ chẩn đoán | Chỉ dùng khi chạy chẩn đoán, không chứa dữ liệu học. |
| `ielts-vi.grammar.progress` | Chỉ có ở máy từng chạy bản Phase 3. Lần mở đầu tiên sau nâng cấp, `GrammarProgressStore` chuyển dữ liệu này vào `preferences.values.grammarProgress` rồi xoá khoá cũ. |

### 1.4 Thư mục sao lưu ngoài

`js/core/externalBackupService.js` có thể ghi bản sao lưu ra một thư mục người dùng chọn (File System Access API, trên trình duyệt hỗ trợ). Quyền truy cập thư mục được nhớ trong IndexedDB `IELTSAtlasExternalBackupV2`. Thư mục này không phải nơi lưu chính: app luôn ghi vào IndexedDB trước, rồi mới chép ra thư mục.

## 2. Sao lưu và khôi phục

- **Bản sao lưu nội bộ:** `AppData.backups.create()` chụp toàn bộ dữ liệu cần giữ, kèm checksum, và giữ 20 bản mới nhất trong `backups.entries`.
- **Xuất tệp:** `AppData.backups.export()` trả về tệp `ielts-atlas-data-v2` có checksum. Có thể xuất từng nhóm (ví dụ chỉ từ vựng).
- **Nhập tệp:** chạy hai bước. `previewImport()` cho biết sẽ đổi những gì và có xoá gì không. `commitImport()` chỉ ghi khi bản xem trước vẫn khớp với dữ liệu hiện tại. Lần nhập có xoá dữ liệu phải được xác nhận riêng.
- **Khôi phục bản nội bộ:** `restore()` tự tạo một bản sao lưu "trước khi khôi phục", nên luôn quay lại được.

Lưu ý quan trọng: bản sao lưu nội bộ nằm cùng IndexedDB với dữ liệu. Nếu trình duyệt xoá dữ liệu trang (người dùng xoá lịch sử, hoặc máy đầy bộ nhớ), bản sao lưu nội bộ cũng mất. Vì vậy:

1. Từ Phase 4, app xin trình duyệt giữ dữ liệu lâu dài (mục 5).
2. Nên xuất tệp sao lưu định kỳ, hoặc bật thư mục sao lưu ngoài.

## 3. Nâng cấp không làm mất dữ liệu

- **Từ bản rất cũ:** lần đầu chạy, `DataKernel` đọc dữ liệu của bản trước AppData v2 (IndexedDB `ExamSystemDB`, các khoá localStorage cũ và tệp sao lưu ngoài `practice-backup-latest.json`) rồi nhập vào `IELTSAtlasDataV2`. Kết quả được ghi vào `system.migrations`, nên mỗi bước chỉ chạy một lần.
- **Từ vựng trang đọc:** chuyển từ localStorage vào IndexedDB một lần (`system.migrations.readingVocabularyV1`). Bản gốc được giữ trong mục `recoverable` để có thể cứu lại nếu cần.
- **Kết quả ngữ pháp (Phase 4):** chuyển từ localStorage vào AppData. Nếu cả hai nơi đều có dữ liệu, app giữ điểm cao nhất và lần làm mới nhất của từng bài.
- **Khi thêm dữ liệu mới:** thêm trường vào `preferences.values` hoặc thêm khoá logic mới trong `dataCatalog.js`. Không đổi `DATABASE_VERSION` khi không cần, vì mỗi lần đổi schema IndexedDB là một lần nâng cấp phải kiểm thử kỹ.

Các bài kiểm thử bảo vệ phần này: `dataLossBaseline`, `legacyMigrationBrickRegression`, `practiceRecordPersistence`, `readingVocabularyPersistence`, `readingDataBackupAuthority`, `readingVocabularyBackupMembership`, `externalBackupServiceV2`, `appDataV2`, `grammarProgressStore`.

## 4. Dùng offline

| Cách mở app | Offline |
|---|---|
| Mở `index.html` từ ổ đĩa (`file://`) | Có, toàn bộ. App không tải script nào từ mạng. Các đường dẫn ra ngoài (trang tác giả gốc, GitHub) chỉ là liên kết. |
| Đặt trên web qua https, hoặc `http://localhost` | Có, cho những gì đã mở khi còn mạng, nhờ `sw.js` |
| Trong vỏ Capacitor (Android) | Có, vì các tệp đi kèm app. `sw.js` không được đăng ký ở đây. |

`sw.js`:

- Được `js/core/offlineSupport.js` đăng ký khi trang đã tải xong, chỉ trên https hoặc localhost.
- Mọi yêu cầu GET cùng tên miền đi mạng trước. Khi mạng trả về thành công, bản sao được lưu vào cache `ielts-atlas-offline-v1`. Khi mất mạng, app dùng bản trong cache. Cách này đảm bảo người đang có mạng luôn nhận đúng phiên bản mới, không bị trộn tệp cũ và mới.
- Khi cài, lưu sẵn phần khung app: `index.html`, `css/main.css` và 4 bundle bắt buộc.
- Không chạm tới âm thanh, video, yêu cầu theo đoạn (range), yêu cầu POST và tệp ở tên miền khác.
- Không chứa dữ liệu học. Dữ liệu học vẫn ở IndexedDB.
- `OfflineSupport.unregister()` gỡ worker và xoá cache khi cần xử lý sự cố.

Giới hạn: bài đọc hay bài nghe chưa từng mở khi có mạng thì chưa có trong cache. Bài nghe cần tệp âm thanh, mà repo không chứa tệp âm thanh nào.

## 5. Xin trình duyệt giữ dữ liệu

`js/core/storagePersistence.js` gọi `navigator.storage.persist()` một lần sau khi AppData sẵn sàng:

- Chrome và Android WebView tự quyết định, không hỏi người dùng.
- Firefox có thể hỏi. Vì vậy app chỉ hỏi một lần và nhớ kết quả trong `preferences.values.storagePersistence`.
- Nếu trình duyệt từ chối, app vẫn chạy bình thường. Chỉ là dữ liệu có thể bị xoá khi máy thiếu bộ nhớ, nên càng cần xuất tệp sao lưu.
- `StoragePersistence.status()` trả về `{ supported, persisted, usage, quota }` để hiển thị trong cài đặt hoặc chẩn đoán sau này.

## 6. Đường chuyển sang SQLite

### 6.1 Có cần không

Trong vỏ Capacitor trên Android, IndexedDB của WebView nằm trong thư mục dữ liệu của app. Dữ liệu chỉ mất khi gỡ app hoặc người dùng bấm "Xoá dữ liệu". Vì vậy bản Android đầu tiên có thể giữ nguyên IndexedDB.

SQLite chỉ đáng làm khi có một trong các nhu cầu sau:

- Mã native (widget, thông báo nhắc ôn từ) cần đọc dữ liệu học.
- Dữ liệu lớn tới mức IndexedDB trong WebView chậm rõ rệt.
- Cần sao lưu bằng cơ chế của Android (Auto Backup) với một tệp cơ sở dữ liệu thật.

### 6.2 Cách làm

`DataKernel` chỉ làm việc với driver qua một giao diện nhỏ. `IndexedDBDriver` hiện có các hàm:

`initialize`, `atomic`, `readEnvelope`, `readEnvelopes`, `readEntity`, `listEntities`, `readEntityRevisionInputs`, `readPracticeCommit`, `readPracticeSnapshot`, `exportSnapshot`, `close`

Một `SQLiteDriver` (dùng plugin Capacitor SQLite) cần làm đúng các hàm này, với bảng:

```sql
CREATE TABLE documents (
  logical_key    TEXT PRIMARY KEY,
  schema_version INTEGER NOT NULL,
  revision       INTEGER NOT NULL,
  operation_id   TEXT NOT NULL,
  updated_at     TEXT NOT NULL,
  state          TEXT NOT NULL,
  data           TEXT NOT NULL          -- JSON
);
CREATE TABLE system (                  -- cùng cột với documents
  logical_key    TEXT PRIMARY KEY,
  schema_version INTEGER NOT NULL,
  revision       INTEGER NOT NULL,
  operation_id   TEXT NOT NULL,
  updated_at     TEXT NOT NULL,
  state          TEXT NOT NULL,
  data           TEXT NOT NULL
);
CREATE TABLE practice_summaries  (record_id TEXT PRIMARY KEY, row TEXT NOT NULL);
CREATE TABLE practice_details    (record_id TEXT PRIMARY KEY, row TEXT NOT NULL);
CREATE TABLE practice_annotations(record_id TEXT PRIMARY KEY, row TEXT NOT NULL);
```

Hàm `atomic` ứng với một giao dịch SQLite (`BEGIN IMMEDIATE ... COMMIT`), giữ nguyên quy tắc kiểm tra `revision` trước khi ghi.

### 6.3 Chuyển dữ liệu

1. Khởi động với IndexedDB như hiện nay, gọi `kernel.exportSnapshot({ includeSystem: true })`.
2. Mở `SQLiteDriver`, cài snapshot vào (cùng logic với `installSnapshot`), rồi ghi `system.migrations.sqliteV1 = { completed: true }`.
3. Từ lần sau, chọn driver SQLite khi có cờ này. Giữ IndexedDB cũ thêm vài phiên bản làm bản dự phòng rồi mới xoá.

Định dạng tệp sao lưu `ielts-atlas-data-v2` giữ nguyên, nên tệp xuất từ bản web vẫn nhập được vào bản Android và ngược lại.

## 7. Không cần máy chủ

App không gọi API nào để lưu hay đọc dữ liệu học. Các tính năng có dùng mạng đều là tuỳ chọn và có phương án khi mất mạng:

- Phát âm dùng giọng đọc có sẵn trên máy.
- Dịch câu dùng bộ dịch có sẵn trong trình duyệt khi có. Nếu không có, app chỉ đưa liên kết mở Google Dịch.
- Từ điển tiếng Việt và từ điển Anh đi kèm app.

## 8. Việc còn lại

- Hiện trạng thái "dữ liệu được giữ lâu dài" và dung lượng đã dùng trong màn hình cài đặt.
- Nhắc người dùng xuất tệp sao lưu khi lâu chưa xuất.
- Kiểm thử `sw.js` trên trình duyệt thật (môi trường hiện tại không có Chromium, các bài kiểm thử chạy trên môi trường giả lập).
- Viết `SQLiteDriver` chỉ khi Phase 5 kết luận là cần.
