# Mẹo cho các câu làm sai

Sau khi nộp bài đọc, nếu có câu sai, dưới bảng kết quả có mục **Mẹo cho các câu làm sai**. Các câu sai được gom theo dạng câu hỏi, ví dụ "True / False / Not Given: câu 1, 2". Mỗi dạng có 3 đến 4 mẹo làm bài bằng tiếng Việt.

## Nguồn nội dung

- Mẹo nằm trong `assets/lessons/question_tips_vi.lessons.js`. Nội dung do dự án tự viết, phát hành theo GPL-3.0, và app ghi nguồn ngay dưới mục mẹo.
- Mẹo không dịch và không chép từ lời giải tiếng Trung đi kèm đề. Lời giải đó là nội dung của bên thứ ba và vẫn hiện như bản gốc.
- Mẹo là hướng dẫn chung theo dạng câu hỏi, không giải thích riêng từng câu của đề.

## Cách hoạt động

- `js/runtime/questionTypeTips.js` lấy các câu sai (`isCorrect === false`) trong kết quả chấm, rồi gom theo dạng câu hỏi mà trang đọc đã nhận diện cho từng nhóm câu. Câu không rõ dạng được xếp vào "Dạng khác".
- Câu chưa chấm được (không có đáp án) không tính là sai.
- Giao diện tiếng Trung giữ nguyên như bản gốc, không hiện mẹo. Giao diện tiếng Anh hiện mẹo kèm dòng ghi chú rằng mẹo viết bằng tiếng Việt.

## Các dạng có mẹo

True / False / Not Given, Yes / No / Not Given, trắc nghiệm, nối tiêu đề đoạn, nối thông tin, nối đặc điểm, nối người với ý kiến, điền tóm tắt, hoàn thành câu, trả lời ngắn, điền bảng, lưu đồ, điền chú thích sơ đồ, và dạng khác.
