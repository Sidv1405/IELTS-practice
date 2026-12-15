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
