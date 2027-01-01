# Baobao · Tự học tiếng Trung

Web app tự học từ vựng tiếng Trung: phát âm, từ vựng theo giáo trình New HSK (HSK 3.0), ôn tập bằng FSRS. Chạy hoàn toàn trên trình duyệt, cài được như PWA.

- Website: https://nguyen-tuan-hiep.github.io/learn-chinese/
- Repository: https://github.com/nguyen-tuan-hiep/learn-chinese
- App iOS: https://github.com/nguyen-tuan-hiep/baobao

## Tính năng

| Đường dẫn | Nội dung |
|---|---|
| `/` | Trang chủ: gợi ý học tiếp theo tiến độ. |
| `/pronunciation` | Luyện âm, thanh điệu và gõ pinyin. Người mới nên bắt đầu ở đây (`/start` chuyển tới phần phù hợp). |
| `/lesson` | Giáo trình New HSK 1, 2, 3, 4A, 4B. Mỗi bài có hai phần: Vocabulary (từ mới kèm nghe, nét chữ) và Grammar (`?tab=grammar`: từng điểm ngữ pháp, hỏi thêm AI). |
| `/review` | Ôn tập ngắt quãng theo thuật toán FSRS. |
| `/practice` | Trò chơi ngắn với từ đã học: ghép cặp, nghe, thanh điệu, từ hay quên. Không lưu điểm. |
| `/radicals` | Bộ thủ và các chữ chứa chúng. |
| `/explore` | Bản đồ Trung Quốc với 459 địa danh, món ăn, nét văn hóa và loài vật vẽ minh họa, như app iOS; zoom vào thì hiện thêm 353 vùng (thành phố, châu, huyện) trong các tỉnh: kéo, zoom, tìm, lọc theo nhóm, nghe phát âm. Tách khỏi phần học: không tính vào phút học, không đồng bộ. |
| `/saved` | Từ đã lưu, xếp theo bộ sưu tập. |
| `/stats` | Thống kê thời gian học, chuỗi ngày, lịch sử ôn. |
| `/achievements` | Huy hiệu đã đạt, dùng chung với app iOS qua đồng bộ. |
| `/settings` | Mục tiêu hằng ngày, tham số lặp lại ngắt quãng, giọng đọc, giao diện, đồng bộ, sao lưu và xoá tiến độ. |

### Cách học từ vựng

- Trong bài, nghe và đọc to từng từ, rồi chạm đúp vào thẻ (hoặc chạm vòng tròn) khi đã nhớ. Từ đã nhớ sẽ vào bộ ôn tập.
- Nút **I learned these words** đánh dấu toàn bộ từ trong bài; **Unmark** bỏ đánh dấu tất cả.
- Bài hoàn thành khi mọi từ đã được đánh dấu. Bỏ đánh dấu một từ thì tiến độ bài giảm theo.
- Ôn tập ngắt quãng theo thuật toán FSRS, dựa trên mức nhớ mong muốn và số thẻ mới mỗi ngày. Custom study mode: chọn thẻ và nhấn **Review** để ôn tập theo từng bài.

### Lặp lại ngắt quãng

Dùng [ts-fsrs](https://github.com/open-spaced-repetition/ts-fsrs). Trong Cài đặt có thể chọn mức nhớ mong muốn, số thẻ mới mỗi ngày, khoảng cách tối đa và giới hạn học trước. Thay đổi chỉ áp dụng cho các lần trả lời sau, lịch đã có không bị đổi. Ngày học bắt đầu lúc 4 giờ sáng theo giờ của máy, như app iOS.

App iOS có thể tính bộ tham số FSRS riêng cho từng người (Settings › Optimize). Bộ này được đồng bộ sang web và web dùng ngay cho các lần trả lời sau; web không tự tính.

## Dữ liệu và quyền riêng tư

- Tiến độ lưu trong IndexedDB của trình duyệt (Dexie), không có tài khoản.
- Đồng bộ (tùy chọn): các thiết bị dùng chung một Sync Key, dữ liệu mã hóa đầu cuối, server không đọc được nội dung. Ai có key đều xem và sửa được tiến độ, nên hãy giữ kín. Bản trên server bị xoá nếu 15 ngày không thiết bị nào đồng bộ.
- Lượt ôn cũ hơn 90 ngày được gộp thành một dòng cho mỗi từ; lịch ôn không đổi.
- Sao lưu: tải file JSON ở Cài đặt. Bản sao gồm tiến độ bài, huy hiệu, thời gian học, lịch sử ôn và cài đặt lặp lại ngắt quãng; không gồm giọng đọc và giao diện.
- Khôi phục có bước xem trước và xác nhận thay thế; mọi thay đổi ghi trong một transaction.

## Chạy tại máy

Yêu cầu Node.js 24 trở lên.

```sh
npm install
npm run dev
```

Bản dev đồng bộ với server tại máy ở `http://localhost:8787`. Chạy server đó (Cloudflare Worker và D1):

```sh
cd worker
npm install
npm run db:local
npm run dev
```

Muốn tự deploy server đồng bộ riêng: xem [worker/README.md](worker/README.md).

Build và kiểm tra kiểu:

```sh
npm run build
```

## Cấu trúc

```
src/app/         các trang (Home, Lesson, Review, Settings, ...)
src/components/  thành phần giao diện dùng chung
src/data/        dữ liệu giáo trình và tiêu đề bài
src/lib/         logic: SRS, sao lưu, di chuyển dữ liệu, mô hình giáo trình
src/store/       trạng thái cài đặt (zustand)
worker/          server đồng bộ (Cloudflare Worker, D1)
scripts/         tạo dữ liệu từ vựng, nét chữ, icon, splash; build-explore.sh lấy bản đồ, địa danh và hình của Explore từ app iOS
```

Nguồn dữ liệu và giấy phép: xem [SOURCES.md](SOURCES.md).

## Stack

| Phần | Công nghệ | Dùng để |
|---|---|---|
| Giao diện | React 18, TypeScript 5.6 | Toàn bộ ứng dụng, chạy phía trình duyệt. |
| Điều hướng | React Router 6 | Mỗi trang một đường dẫn, các trang tải riêng khi cần. |
| Kiểu dáng | Tailwind CSS 4 | Màu, cỡ chữ và khoảng cách đặt trong `src/index.css`, theo app iOS. |
| Chuyển động | Framer Motion 11, Canvas 2D | Chuyển trang và cử chỉ; mascot và cảnh sự kiện vẽ bằng canvas (`src/lib/gfx.ts`). |
| Phông chữ | Nunito (variable), LXGW WenKai GB | Chữ Latin, tiếng Việt và chữ Hán, đóng gói sẵn cùng app. |
| Dữ liệu học | Dexie 4 (IndexedDB) | Tiến độ, thẻ ôn tập, từ đã lưu và thời gian học. |
| Cài đặt | Zustand 5 | Trạng thái cài đặt. |
| Ôn tập | ts-fsrs 5 | Thuật toán FSRS-6. |
| Nét chữ | Hanzi Writer 3 | Vẽ thứ tự nét và luyện viết. |
| Giọng đọc | Web Speech API | Đọc từ và câu bằng giọng có trên thiết bị. |
| AI | Gemini API | Chat, giải thích từ, ngữ pháp và hội thoại. Trình duyệt gọi thẳng tới Google bằng key của người dùng. |
| Offline | vite-plugin-pwa (Workbox) | Cài như ứng dụng và dùng khi không có mạng. |
| Đồng bộ | Cloudflare Workers, D1, Web Crypto | Lưu bản đã mã hóa đầu cuối; cron xoá dữ liệu bỏ không. |
| Build | Vite 6, Node.js 24 | Bản dev và bản production. |
| Deploy | GitHub Actions, GitHub Pages | Tự deploy khi push lên `main`; server đồng bộ deploy riêng bằng Wrangler. |

## Lưu ý

- Giọng đọc dùng Web Speech API và cần có giọng Mandarin trên thiết bị (macOS: Cài đặt hệ thống → Trợ năng → Nội dung được đọc → Giọng nói hệ thống).
- Dữ liệu nét chữ do Hanzi Writer tải qua mạng; chữ hiếm không có dữ liệu sẽ chuyển sang bảng tự viết và tự đánh giá.
- Chưa có chấm phát âm tự động; ghi âm để tự nghe và so sánh.
- Cần kiểm tra thủ công giao diện, âm thanh, micro và nét chữ trên các thiết bị mục tiêu.
