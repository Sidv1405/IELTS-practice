# License & Content Audit

> Đây là đánh giá kỹ thuật để lập kế hoạch, **không phải tư vấn pháp lý**. Những điểm có rủi ro cao nên được kiểm tra lại trước khi phát hành công khai.

Commit được audit: `b4037f2` (nhánh `main`, v0.6.4).

## 1. Kết luận nhanh

| Thành phần | Giấy phép / chủ sở hữu | Được phép phát hành công khai trong bản fork? |
| --- | --- | --- |
| Code (HTML/CSS/JS, script, test) | GPL-3.0, tác giả upstream | **Có**, nếu tuân thủ GPL-3.0 (giữ license, công bố source, ghi rõ đã sửa) |
| Đề đọc (245 đoạn văn + câu hỏi) | Bên thứ ba, không rõ chủ sở hữu | **Không** |
| Lời giải đề đọc (tiếng Trung) | Bên thứ ba / sinh từ ghi chú của nhóm học | **Không** |
| Hình minh hoạ trong đề (`reading-exams/media`, 5 file) | Đi kèm đề, không rõ nguồn | **Không** |
| Audio/đề nghe | Không có trong repo | Không áp dụng; nguồn mới phải có giấy phép |
| Từ điển ECDICT | MIT (`assets/wordlists/ECDICT_LICENSE.txt`) | **Có**, giữ thông báo MIT |
| Word list `ielts_core.json`, `cet4.json`, `assets/data/vocabulary.json` | Không ghi nguồn | **Chưa rõ** — coi là không được phép cho đến khi xác minh |
| Three.js (`assets/vendor/three.min.js`) | MIT, có header license | **Có** |
| Ảnh Giáng sinh, logo, favicon | Tác giả upstream (do repo GPL nên coi là thuộc tác phẩm) | Có theo GPL, nhưng **logo là nhận diện của IELTS Atlas** — nên thay logo riêng để không gây nhầm lẫn sản phẩm |
| Tên "IELTS" | Nhãn hiệu của British Council, IDP và Cambridge | Không dùng làm tên sản phẩm chính; chỉ dùng mô tả ("luyện thi IELTS") |

## 2. Code: nghĩa vụ GPL-3.0

`LICENSE` là văn bản GPL-3.0 chuẩn, không có điều khoản bổ sung (Section 7). Các file source không có header license riêng.

Nghĩa vụ khi phát hành bản fork (web hoặc APK):

1. Giữ nguyên file `LICENSE` và ghi công upstream (`sallowayma-git/IELTS-practice`).
2. Ghi rõ đã sửa đổi, kèm ngày (GPL-3.0 §5a). Đề xuất thêm `NOTICE.md` và dòng trong README.
3. Toàn bộ bản fork tiếp tục dùng GPL-3.0 (§5c). Code mới viết cũng là GPL-3.0 khi gộp vào.
4. Phát hành bản build (web zip, APK) phải kèm hoặc chỉ đường đến **source tương ứng đầy đủ** (§6), gồm cả cấu hình Capacitor/Gradle.
5. Giữ thông báo pháp lý trong giao diện (§5d): `index.html` có hộp thoại `license-modal` lần đầu mở app — **phải giữ và dịch sang tiếng Việt**, không xoá.
6. Không thêm hạn chế ngoài GPL đối với code.

Về lời kêu gọi "không thương mại / không phân phối lại" trong README và hộp thoại: với **code**, GPL-3.0 không cấm thương mại, nên lời kêu gọi đó không ràng buộc pháp lý với code. Tuy nhiên với **nội dung đề**, đó là yêu cầu trực tiếp của upstream và trùng với rủi ro bản quyền thật. Đề xuất tôn trọng cả hai: phát hành code mở, không phát hành nội dung đề, không thương mại hoá dưới tên IELTS Atlas.

## 3. Nội dung đề đọc — rủi ro cao

Bằng chứng từ chính repo:

- README: *"Do not publicly redistribute websites, mirror sites, or archives that contain question sources, audio, PDFs, explanations… The question sources and some materials carry third-party copyright risk."*
- `manifest.js`: 191/245 đề có đường dẫn gốc `睡着过项目组/2. 所有文章(11.20)[192篇]/` — bộ sưu tập "tất cả bài viết, 192 bài" của một nhóm học tiếng Trung, kiểu "机经" (đề nhớ lại từ kỳ thi thật). 19 đề từ thư mục `三月/`, 17 từ `ReadingPractice/`.
- Mỗi đề có `pdfFilename` trỏ đến PDF gốc không có trong repo.
- Lời giải có `sourceDoc` như `P1 1-32之_副本.md` (bản sao ghi chú của nhóm), và repo có script `generate_reading_explanations_with_agent.py` (lời giải được sinh tự động từ ghi chú này).

Đánh giá: đoạn văn đọc IELTS thường lấy từ sách/báo có bản quyền và từ đề thi thật thuộc Cambridge University Press & Assessment. Nguồn gốc ở đây không có giấy phép rõ ràng. **Coi toàn bộ 245 đề, 245 lời giải và 5 hình minh hoạ là nội dung bên thứ ba không được cấp quyền.**

Hệ quả cho dự án:

- **Nơi làm việc:** chủ dự án đã chọn fork công khai `Sidv1405/IELTS-practice` (14/12/2026). Fork này chứa đúng những đề mà repo gốc vốn đã công khai, nên không làm lộ thêm nội dung. Nguyên tắc từ đây: không thêm đề, lời giải hay audio của bên thứ ba vào fork; chỉ thêm code, bản dịch giao diện và nội dung có giấy phép rõ ràng. Nếu sau này cần gỡ đề khỏi lịch sử công khai, phải làm riêng và có duyệt.
- Bản phát hành công khai (web, APK trên Play Store) **không được chứa** `assets/generated/reading-exams/*` (trừ khung trang unified), `reading-explanations/*`, `media/*`.
- Kiến trúc cần tách "app" và "content pack": app chạy được khi không có đề, người dùng tự nạp ngân hàng đề của mình (tính năng *Load question bank* đã có sẵn).
- Dùng cá nhân, tự host, không phân phối: phù hợp với hướng dẫn của upstream.
- Không dịch máy đề/lời giải để phát hành: bản dịch là tác phẩm phái sinh, vẫn vướng bản quyền gốc.

## 4. Nghe

Repo không chứa audio, đề nghe hay index nghe; chỉ có khung `listening-practice-unified.html`. Mọi nguồn nghe mới phải có giấy phép rõ ràng. Ứng viên cần xác minh: nội dung public domain (LibriVox, tài liệu chính phủ Mỹ), giấy phép Creative Commons (ví dụ một số podcast giáo dục), hoặc audio tự thu/TTS cho đoạn văn tự viết.

## 5. Nội dung mới cho Phase 3 — yêu cầu nguồn

Mọi nội dung mới phải có mục trong `docs/CONTENT_SOURCES.md` (sẽ tạo ở Phase 3): tên nguồn, URL, giấy phép, ngày lấy, cách xử lý, nghĩa vụ ghi công.

Ứng viên cần kiểm tra giấy phép trước khi dùng (chưa xác minh trong Phase 1):

| Nhu cầu | Ứng viên | Ghi chú |
| --- | --- | --- |
| Từ điển Anh–Việt | Wiktionary (CC BY-SA), các dự án từ điển Anh–Việt mở (ví dụ OVDP/FVDP) | CC BY-SA yêu cầu ghi công và chia sẻ cùng giấy phép cho dữ liệu; phải xác minh từng dự án |
| IPA | ECDICT (MIT, đã có trường `phonetic`), CMUdict (BSD-style) | CMUdict là ARPAbet, cần chuyển sang IPA |
| Audio phát âm | TTS trên máy (Web Speech / Android TTS) | Không phát hành file audio; không cần giấy phép nội dung |
| Bài đọc thay thế | Tự viết, public domain (Project Gutenberg, văn bản chính phủ Mỹ), CC BY | Viết theo định dạng IELTS nhưng không sao chép đề thật |
| Ngữ pháp | Tự biên soạn bằng tiếng Việt | Không sao chép sách ngữ pháp có bản quyền |
| Dịch câu | Dịch thủ công, hoặc mô hình dịch chạy cục bộ | Dịch vụ dịch online có điều khoản riêng; không bắt buộc backend |

## 6. Việc cần làm

1. Làm việc trên fork công khai `Sidv1405/IELTS-practice`, mỗi phase một nhánh `vi/...`; không thêm nội dung bên thứ ba.
2. Thêm `NOTICE.md` (ghi công upstream, ghi rõ thay đổi, liệt kê giấy phép bên thứ ba: ECDICT MIT, Three.js MIT).
3. Dịch hộp thoại giấy phép sang tiếng Việt, giữ ý nghĩa gốc.
4. Thêm script build "public package" loại bỏ đề/lời giải/hình đề, và test kiểm tra gói công khai không chứa các file đó.
5. Xác minh nguồn của `ielts_core.json`, `cet4.json`, `vocabulary.json` (hỏi upstream hoặc thay bằng nguồn có giấy phép).
6. Chọn tên và logo riêng cho bản tiếng Việt.

## 7. Nội dung đã thêm ở Phase 3

| Nội dung | File | Nguồn | Giấy phép |
| --- | --- | --- | --- |
| Từ điển Anh–Việt Hồ Ngọc Đức | `assets/wordlists/hnd_anhviet_reading.bundle.js` | Free Vietnamese Dictionary Project, xem `docs/DICTIONARY_SOURCES.md` | GPL (phát hành theo GPL-3.0) |
| Từ điển Wiktionary tiếng Việt | `assets/wordlists/wiktionary_vi_reading.bundle.js` | vi.wiktionary.org, trích bằng wiktextract | CC BY-SA 4.0 (`WIKTIONARY_VI_LICENSE.txt`) |
| 10 bài ngữ pháp | `assets/lessons/grammar_vi.lessons.js` | Tự biên soạn | GPL-3.0 |
| Mẹo theo dạng câu hỏi | `assets/lessons/question_tips_vi.lessons.js` | Tự biên soạn, không dịch từ lời giải của đề | GPL-3.0 |
| Dịch câu | Không lưu nội dung | Trình dịch trên thiết bị của trình duyệt, hoặc Google Dịch do người học tự mở | Không phát hành bản dịch nào |
| Phát âm | Không có file audio | Giọng đọc máy của thiết bị | Không cần giấy phép nội dung |

Ứng dụng hiện nguồn ngay cạnh nội dung: popup tra từ ghi tên từ điển, bài ngữ pháp và mẹo câu hỏi ghi "tự biên soạn · GPL-3.0".
