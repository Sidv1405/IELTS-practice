# Nguồn dữ liệu từ điển

Popup tra từ trên trang đọc dùng các bộ dữ liệu sau. Mỗi bộ dữ liệu nằm trong một file riêng, đi kèm giấy phép của nó. Khi người dùng tra một từ, app hiển thị tên nguồn và giấy phép của nghĩa đó.

| Mã nguồn | Nội dung | File dữ liệu | Giấy phép | Ghi chú giấy phép |
| --- | --- | --- | --- | --- |
| `ecdict` | Anh–Trung, Anh–Anh, IPA | `assets/wordlists/ecdict_reading.bundle.js` | MIT | `assets/wordlists/ECDICT_LICENSE.txt` |
| `ielts_core` | Danh sách từ cốt lõi IELTS (có sẵn từ upstream) | `assets/wordlists/ielts_core.bundle.js` | theo repo upstream | — |
| `hnd_anhviet` | Anh–Việt, IPA | `assets/wordlists/hnd_anhviet_reading.bundle.js` | GNU GPL | `assets/wordlists/HND_ANHVIET_LICENSE.txt` |
| `wiktionary_vi` | Anh–Việt bổ sung (chưa thêm) | `assets/wordlists/wiktionary_vi_reading.bundle.js` | CC BY-SA 4.0 | sẽ thêm cùng dữ liệu |

## Từ điển Anh–Việt Hồ Ngọc Đức

- **Nguồn:** cơ sở dữ liệu Anh–Việt của Free Vietnamese Dictionary Project, do Hồ Ngọc Đức và các thành viên dự án biên soạn. Trong đó có khoảng 5.000 thuật ngữ kỹ thuật lấy từ VACETS Dictionary Project.
- **Bản đã dùng:** file StarDict `stardict_en_vi` trong `AnhViet.zip` của Open Vietnamese Dictionary Project trên SourceForge. Mục `00-database-info` trong file xác nhận đây là cơ sở dữ liệu của Free Vietnamese Dictionary Project.
  - Trang gốc của dự án ở Đại học Leipzig không mở được từ môi trường build, nên em dùng bản trên SourceForge.
- **Giấy phép:** dữ liệu cấp phép theo GNU GPL nhưng không ghi phiên bản. Theo điều khoản của chính GPL, khi không ghi phiên bản thì được dùng bất kỳ phiên bản nào đã công bố. Vì vậy dữ liệu được phân phối ở đây theo GPL-3.0, giống giấy phép của repo.
- **Phạm vi:** chỉ giữ các từ mà từ điển đọc đã có (danh sách chọn lọc của ECDICT và danh sách từ cốt lõi IELTS).
  - Mỗi từ giữ tối đa 6 nghĩa.
  - Bỏ câu ví dụ và thành ngữ.
  - Nghĩa dài hơn 160 ký tự được cắt ngắn.
  - Kết quả: 13.272 từ, 53.138 nghĩa.

## Build lại dữ liệu

Không sửa tay các file `*_reading.bundle.js`. Để build lại:

```
# Đặt en_vi.ifo, en_vi.idx, en_vi.dict.dz vào developer/tmp/ (thư mục này không được commit)
node scripts/build-vi-dictionary.mjs --hnd developer/tmp/en_vi.ifo
# Khi có dữ liệu Wiktionary (JSON lines của wiktextract):
node scripts/build-vi-dictionary.mjs --wiktionary developer/tmp/wiktionary.jsonl
```

## Cách hiển thị trong app

- **Giao diện tiếng Việt hoặc tiếng Anh:** hiện nghĩa tiếng Việt trước, kèm dòng "Nguồn" ghi tên và giấy phép của từng bộ dữ liệu. Nghĩa tiếng Trung chỉ hiện khi từ đó chưa có nghĩa tiếng Việt.
- **Giao diện tiếng Trung:** giữ cách hiển thị gốc. Nghĩa tiếng Việt, nếu có, hiện sau nghĩa tiếng Trung.
- **Từ dạng biến đổi:** nếu từ (ví dụ "governments") không có mục tiếng Việt riêng, app dùng nghĩa của từ gốc ("government").
- **Lưu từ vào sổ:** nghĩa được lưu là nghĩa tiếng Việt khi giao diện không phải tiếng Trung.
- **Khi file dữ liệu tiếng Việt không tải được:** từ điển vẫn mở bình thường với các nguồn còn lại.
