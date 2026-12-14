# Nguồn dữ liệu từ điển

Popup tra từ trên trang đọc dùng các bộ dữ liệu sau. Mỗi bộ dữ liệu nằm trong một file riêng, đi kèm giấy phép của nó. Khi người dùng tra một từ, app hiển thị tên nguồn và giấy phép của nghĩa đó.

| Mã nguồn | Nội dung | File dữ liệu | Giấy phép | Ghi chú giấy phép |
| --- | --- | --- | --- | --- |
| `ecdict` | Anh–Trung, Anh–Anh, IPA | `assets/wordlists/ecdict_reading.bundle.js` | MIT | `assets/wordlists/ECDICT_LICENSE.txt` |
| `ielts_core` | Danh sách từ cốt lõi IELTS (có sẵn từ upstream) | `assets/wordlists/ielts_core.bundle.js` | theo repo upstream | — |
| `hnd_anhviet` | Anh–Việt, IPA | `assets/wordlists/hnd_anhviet_reading.bundle.js` | GNU GPL | `assets/wordlists/HND_ANHVIET_LICENSE.txt` |
| `wiktionary_vi` | Anh–Việt bổ sung, IPA | `assets/wordlists/wiktionary_vi_reading.bundle.js` | CC BY-SA 4.0 | `assets/wordlists/WIKTIONARY_VI_LICENSE.txt` |

## Từ điển Anh–Việt Hồ Ngọc Đức

- **Nguồn:** cơ sở dữ liệu Anh–Việt của Free Vietnamese Dictionary Project, do Hồ Ngọc Đức và các thành viên dự án biên soạn. Trong đó có khoảng 5.000 thuật ngữ kỹ thuật lấy từ VACETS Dictionary Project.
- **Bản đã dùng:** file StarDict `stardict_en_vi` trong `AnhViet.zip` của Open Vietnamese Dictionary Project trên SourceForge. Mục `00-database-info` trong file xác nhận đây là cơ sở dữ liệu của Free Vietnamese Dictionary Project.
  - Trang gốc của dự án ở Đại học Leipzig không mở được từ môi trường build, nên bản trên SourceForge được dùng thay thế.
- **Giấy phép:** dữ liệu cấp phép theo GNU GPL nhưng không ghi phiên bản. Theo điều khoản của chính GPL, khi không ghi phiên bản thì được dùng bất kỳ phiên bản nào đã công bố. Vì vậy dữ liệu được phân phối ở đây theo GPL-3.0, giống giấy phép của repo.
- **Phạm vi:** chỉ giữ các từ mà từ điển đọc đã có (danh sách chọn lọc của ECDICT và danh sách từ cốt lõi IELTS).
  - Mỗi từ giữ tối đa 6 nghĩa.
  - Bỏ câu ví dụ và thành ngữ.
  - Nghĩa dài hơn 160 ký tự được cắt ngắn.
  - Kết quả: 13.272 từ, 53.138 nghĩa.

## Wiktionary tiếng Việt

- **Nguồn:** các mục từ tiếng Anh trên Wiktionary tiếng Việt (vi.wiktionary.org), do cộng đồng Wiktionary đóng góp.
- **Bản đã dùng:** file `vi-extract.jsonl.gz` do wiktextract trích xuất, tải từ kaikki.org ngày 2026-12-15.
- **Giấy phép:** CC BY-SA 4.0. File dữ liệu rút gọn cũng được phân phối theo CC BY-SA 4.0, ghi rõ nguồn và các thay đổi trong `WIKTIONARY_VI_LICENSE.txt`.
- **Phạm vi:**
  - Chỉ giữ các từ mà từ điển đọc đã có, tối đa 6 nghĩa mỗi từ.
  - Bỏ các nghĩa chỉ trỏ sang dạng khác của từ (ví dụ "số nhiều của …").
  - Bỏ các nghĩa trùng nguyên văn với từ điển Hồ Ngọc Đức, vì phần lớn mục tiếng Anh trên Wiktionary tiếng Việt được nhập từ chính bộ dữ liệu đó.
  - Giữ một phiên âm IPA cho mỗi từ. App ưu tiên IPA có dấu trọng âm (ˈ ˌ), vì IPA trong dữ liệu Hồ Ngọc Đức thường viết theo kiểu cũ.
  - Không lấy file âm thanh.
  - Kết quả: 11.863 từ, 18.151 nghĩa, 6.028 từ có IPA.
- **Độ phủ khi gộp hai nguồn:** 15.712 trên 20.229 từ của danh sách đọc có nghĩa tiếng Việt (trước đây là 13.272).

## Build lại dữ liệu

Không sửa tay các file `*_reading.bundle.js`. Để build lại:

```
# Đặt en_vi.ifo, en_vi.idx, en_vi.dict.dz vào developer/tmp/ (thư mục này không được commit)
node scripts/build-vi-dictionary.mjs --hnd developer/tmp/en_vi.ifo
# Wiktionary: đặt vi-extract.jsonl.gz (tải từ kaikki.org) vào developer/tmp/.
# Build sau bộ Hồ Ngọc Đức, vì script bỏ các nghĩa đã có trong bộ đó.
node scripts/build-vi-dictionary.mjs --wiktionary developer/tmp/vi-extract.jsonl.gz
```

## Cách hiển thị trong app

- **Giao diện tiếng Việt hoặc tiếng Anh:** hiện nghĩa tiếng Việt trước, kèm dòng "Nguồn" ghi tên và giấy phép của từng bộ dữ liệu. Nghĩa tiếng Trung chỉ hiện khi từ đó chưa có nghĩa tiếng Việt.
- **Giao diện tiếng Trung:** giữ cách hiển thị gốc. Nghĩa tiếng Việt, nếu có, hiện sau nghĩa tiếng Trung.
- **Từ dạng biến đổi:** nếu từ (ví dụ "governments") không có mục tiếng Việt riêng, app dùng nghĩa của từ gốc ("government").
- **Lưu từ vào sổ:** nghĩa được lưu là nghĩa tiếng Việt khi giao diện không phải tiếng Trung.
- **Gộp nguồn:** nghĩa của Hồ Ngọc Đức đứng trước, sau đó là nghĩa của Wiktionary. Nghĩa trùng nhau (không phân biệt hoa thường và dấu chấm cuối) chỉ hiện một lần.
- **Khi file dữ liệu tiếng Việt không tải được:** từ điển vẫn mở bình thường với các nguồn còn lại.
