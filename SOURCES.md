# Nguồn dữ liệu

## Giáo trình New HSK (HSK 3.0)

- Mỗi quyển giáo trình là một file JSON do người dùng cung cấp trong `src/data/vocabulary/` (`hsk1.json` … `hsk4b.json`, sau này thêm `hsk5a.json`…), dùng chung với app iOS (`App/Resources/Data`). Mỗi bài có tên tiếng Trung và tiếng Việt; mỗi từ có chữ Hán, pinyin, từ loại, nghĩa tiếng Việt và emoji. Một cấp chia hai quyển (4A, 4B) được ghép thành một cấp, số bài đánh tiếp. Xem thêm [`src/data/LICENSES.md`](src/data/LICENSES.md).
- Ngữ pháp từng bài nằm trong `src/data/grammar/`, mỗi quyển một file cùng tên và cùng cấu trúc với file từ vựng. Danh sách điểm ngữ pháp theo mục lục của [Tinh Tiệm Xán](https://www.tinhtiemxan.com/grammar?standard=3.0); lời giải thích, ví dụ và bản dịch được viết riêng cho app bằng AI, chưa có giáo viên kiểm tra.
- Giáo trình HSK 2.0 và tiến độ của nó đã được gỡ khỏi ứng dụng.

## Cách viết chữ và giao diện

- [Hanzi Writer](https://hanziwriter.org/docs.html): hoạt ảnh và luyện thứ tự nét; dữ liệu nét chữ được tải qua jsDelivr.
- Font: [LXGW WenKai GB](https://github.com/lxgw/LxgwWenkaiGB) cho chữ Hán và [Nunito](https://fonts.google.com/specimen/Nunito) (SIL OFL).

## Phát âm và bảng tra cứu

- Trình tự phát âm, khẩu hình và quy ước pinyin được đối chiếu với [Open University — Pronunciation Guide](https://www.open.edu/openlearn/mod/oucontent/view.php?id=106435) và [MIT OCW — Sounds and symbols: An overview of pinyin, Julian K. Wheatley](https://ocw.mit.edu/courses/res-21g-003-learning-chinese-a-foundation-course-in-mandarin-spring-2011/01af9a25b804b7d58a26fa580691df4f_MITRES_21G_003S11_pinyin.pdf).
- Cột gợi âm tiếng Việt là mẹo ghi nhớ do website biên soạn, không phải phiên âm IPA hay bản dịch chính thức; luôn đi kèm khẩu hình và chú ý khác biệt. Không đồng nhất thanh điệu với dấu tiếng Việt.
- `src/data/pronunciationGuide.ts` là dữ liệu hướng dẫn dùng chung cho trang Phát âm và bảng tra. Âm mẫu dùng giọng zh-CN trên thiết bị đọc chữ/từ tiếng Trung; chất lượng phụ thuộc giọng được cài. Âm đầu được minh họa trong âm tiết, thanh nhẹ được nghe trong từ.
- Các hoạt động nền tảng trên `/pronunciation` dùng định danh `foundation-01`–`foundation-07`. Lộ trình giáo trình chỉ đếm các bài HSK.
