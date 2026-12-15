# Kế hoạch hôm nay

Trang **Tổng quan** có thẻ "Kế hoạch hôm nay" (`js/components/dailyPlanCard.js`, nằm trong `ui-shell.bundle.js`).

## Nguyên tắc

- Thẻ chỉ đọc dữ liệu đã có và không tự lên lịch gì. Mọi con số lấy từ module đang giữ dữ liệu đó, nên thẻ không thể lệch với các trang khác.
- Nếu một nguồn không đọc được, thẻ bỏ dòng đó đi thay vì báo lỗi cả thẻ.
- Thẻ được làm mới mỗi khi mở trang Tổng quan.

## Các dòng trong kế hoạch

| Dòng | Lấy dữ liệu từ | Khi nào hiện là đã xong |
| --- | --- | --- |
| Từ vựng: ôn từ đến hạn, hoặc học từ mới | `VocabStore` nếu module từ vựng đã tải; nếu chưa thì đọc thẳng `AppData.vocab.listWords()` để không phải tải cả module | Không còn từ đến hạn và hôm nay đã ôn ít nhất một từ |
| Bài đọc đến hạn ôn | `AppData.practice.listReviewQueue()` (lịch ôn SM-2 có sẵn từ upstream) | Không còn bài đến hạn và hôm nay đã ôn ít nhất một bài. Không có bài nào trong hàng đợi thì dòng này ẩn |
| Luyện một bài đọc hoặc nghe | `AppData.practice.list({ projection: 'light' })`, đếm bài làm trong ngày | Hôm nay đã làm ít nhất một bài |
| Bài ngữ pháp | Tiến độ trong `ielts-vi.grammar.progress` | Hôm nay đã làm bài tập của một bài ngữ pháp |

- **Gợi ý bài ngữ pháp:** chọn bài đầu tiên chưa học. Khi đã học hết, chọn bài có tỉ lệ đúng thấp nhất để ôn lại.
- **Số từ mới:** lấy theo cài đặt "số từ mới mỗi ngày" của module từ vựng (mặc định 20).
- **"Hôm nay":** tính theo giờ trên máy của người dùng.

## Nút trên mỗi dòng

- **Từ vựng:** mở trang học từ.
- **Bài đọc đến hạn:** mở trang luyện tập và bật chế độ ôn.
- **Luyện tập:** mở trang chọn đề.
- **Ngữ pháp:** mở thẳng bài được gợi ý.

## Tiến độ học

Dưới danh sách kế hoạch, thẻ có phần "Tiến độ học". Phần này chỉ tóm tắt những gì trang **Thống kê bài làm** chưa có, để hai nơi không lặp số liệu. Điểm số, thời gian học và chuỗi ngày luyện đề vẫn nằm ở trang thống kê, và phần tiến độ có nút "Xem thống kê bài làm" để mở trang đó.

| Ô | Cách tính |
| --- | --- |
| Từ đã thuộc | Số từ đã trả lời đúng đủ số lần trong cài đặt "số lần để thuộc" (mặc định 4), trên tổng số từ trong sổ. Dòng phụ là số từ đang học: đã ôn ít nhất một lần nhưng chưa thuộc. Cùng cách tính với danh sách từ trong module từ vựng. Ô này ẩn khi sổ từ còn trống |
| Bài ngữ pháp đã làm | Số bài đã làm bài tập ít nhất một lần, trên tổng số bài. Dòng phụ là điểm cao nhất trung bình của các bài đã làm |
| Bài luyện 7 ngày qua | Số bài đọc hoặc nghe làm trong 7 ngày gần nhất, tính cả hôm nay. Dòng phụ là số bài của 7 ngày trước đó để so sánh |

**Dải 7 ngày:** một chấm cho mỗi ngày trong 7 ngày gần nhất. Chấm được tô khi ngày đó có hoạt động: làm một bài luyện, ôn một từ, hoặc làm bài tập ngữ pháp.

- Với từ vựng và ngữ pháp, dữ liệu chỉ lưu lần học gần nhất của mỗi từ hoặc mỗi bài. Vì vậy một ngày chỉ ôn lại những từ về sau lại được ôn tiếp có thể không hiện chấm.
- Phần tiến độ ẩn khi chưa có ô nào để hiện.
