# Bài ngữ pháp

Mục "Bài ngữ pháp" trong trang **Thêm** giải thích ngữ pháp tiếng Anh bằng tiếng Việt.

## Nội dung và bản quyền

- **Nguồn:** toàn bộ bài học và câu ví dụ do dự án tự biên soạn, không sao chép từ sách hay ngân hàng đề có bản quyền.
- **Giấy phép:** GPL-3.0, giống mã nguồn của repo.
- **File dữ liệu:** `assets/lessons/grammar_vi.lessons.js`. Đây là dữ liệu, chỉ tải khi người dùng mở mục này (nhóm `grammar-lessons` trong `js/runtime/lazyLoader.js`).
- **Ngôn ngữ:** hiện chỉ có bản tiếng Việt. Khi giao diện là tiếng Anh hoặc tiếng Trung, app vẫn hiện bài tiếng Việt kèm một dòng ghi chú.

## Có gì trong một bài

Mỗi bài trong mảng `lessons` gồm:

- `id`: mã duy nhất, dùng để lưu tiến độ.
- `level`: trình độ CEFR, ví dụ `B1`.
- `skill`: kỹ năng IELTS liên quan.
- `title`, `summary`.
- `sections`: các phần giải thích, mỗi phần có `heading`, `body` và `examples` (câu tiếng Anh `en` kèm nghĩa tiếng Việt `vi`).
- `mistakes`: lỗi hay gặp, gồm câu sai `wrong`, câu đúng `right` và giải thích `note`.
- `quiz`: câu hỏi trắc nghiệm, gồm `question`, `options`, chỉ số đáp án đúng `answer` (tính từ 0) và giải thích `explain`.

Danh sách bài hiện có (10 bài):

1. Hiện tại đơn và hiện tại tiếp diễn
2. Quá khứ đơn và hiện tại hoàn thành
3. Câu bị động
4. Câu điều kiện loại 0, 1, 2, 3
5. Mệnh đề quan hệ
6. So sánh hơn và so sánh nhất
7. Mạo từ a, an, the
8. Danh từ đếm được và không đếm được
9. Động từ khuyết thiếu
10. Từ nối và cách liên kết ý

## Tiến độ học

- Kết quả bài tập lưu trong `localStorage` với khóa `ielts-vi.grammar.progress`: điểm gần nhất, điểm cao nhất và thời điểm làm.
- Phase 4 sẽ chuyển phần này sang kho dữ liệu cục bộ chung (IndexedDB) cùng với sao lưu và khôi phục.

## Thêm bài mới

1. Thêm một đối tượng vào `lessons` trong `assets/lessons/grammar_vi.lessons.js`, theo đúng cấu trúc ở trên.
2. Chạy `node --test developer/tests/js/grammarLessons.test.js`. Test kiểm tra mã bài không trùng, mỗi ví dụ có nghĩa tiếng Việt và đáp án trỏ đúng một lựa chọn.
3. Chữ trên giao diện (nút, tiêu đề) nằm trong file ngôn ngữ `js/i18n/locales/*.js` với tiền tố `grammar.`. Không viết chữ giao diện trực tiếp trong `grammarLessonsView.js`.
