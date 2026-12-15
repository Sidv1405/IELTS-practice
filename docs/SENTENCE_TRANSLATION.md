# Dịch câu trong bài đọc

Khi người học tô sáng một cụm từ hoặc một câu (từ 3 từ tiếng Anh trở lên) rồi bấm vào, popup tra từ có thêm mục **Dịch câu**. Từ đơn và cụm hai từ vẫn chỉ tra trong từ điển.

Mã nguồn: `js/utils/sentenceTranslator.js` (nằm trong `reading-page.bundle.js`) và phần popup trong `js/runtime/reviewHighlightDictionary.js`.

## Cách dịch

1. **Trình dịch có sẵn trong trình duyệt.** Chrome trên máy tính có trình dịch chạy ngay trên thiết bị (Translator API). Khi có, popup hiện nút "Dịch câu này". Câu chỉ được dịch khi người học bấm nút, và văn bản không rời khỏi máy. Lần đầu dùng, Chrome có thể phải tải gói ngôn ngữ.
2. **Không có trình dịch trên thiết bị** (Safari, Firefox, Chrome trên Android, WebView của app Android): popup hiện liên kết "Mở bằng Google Dịch". Văn bản chỉ được gửi tới Google khi người học tự mở liên kết đó.

Nếu trình dịch trên thiết bị báo lỗi, popup chuyển sang liên kết Google Dịch.

## Giới hạn

- App không tự dịch đoạn văn hay câu hỏi của đề. Chỉ phần người học tự chọn mới được dịch, và chỉ khi họ yêu cầu.
- Bản dịch máy chỉ để tham khảo. Popup ghi rõ điều này dưới bản dịch.
- Mỗi lần dịch tối đa 1.000 ký tự.
- Ngôn ngữ đích theo giao diện: giao diện tiếng Trung thì dịch sang tiếng Trung, mọi giao diện khác dịch sang tiếng Việt.
- Bản dịch không được lưu lại.
