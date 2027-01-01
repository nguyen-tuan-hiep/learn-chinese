# Server đồng bộ (Cloudflare Worker + D1)

Server nhỏ giúp web và app iOS có cùng một Sync Key dùng chung tiến độ. Nó có `POST /sync` để gửi và nhận dữ liệu, `GET /live` (WebSocket) để báo cho các máy đang mở Review biết có dữ liệu mới, và một cơ sở dữ liệu D1. Kết nối `/live` do một Durable Object giữ, được tạo tự động khi deploy; tin báo không chứa dữ liệu học. Dữ liệu đã được mã hóa trên thiết bị trước khi gửi, nên server không đọc được nội dung, và không cần đặt mật khẩu hay secret nào khi deploy.

Bạn chỉ cần làm theo hướng dẫn này nếu muốn **tự chạy server riêng**. Web và app mặc định dùng server có sẵn.

## Cần chuẩn bị

- Tài khoản [Cloudflare](https://dash.cloudflare.com/sign-up). Gói miễn phí là đủ để thử và dùng cá nhân; hạn mức hiện tại xem ở [Workers](https://developers.cloudflare.com/workers/platform/pricing/) và [D1](https://developers.cloudflare.com/d1/platform/pricing/).
- Node.js 24 trở lên.

## Deploy lần đầu

Mọi lệnh chạy trong thư mục `worker/`.

**1. Cài công cụ và đăng nhập Cloudflare** (trình duyệt sẽ mở để bạn cho phép):

```sh
cd worker
npm install
npx wrangler login
```

**2. Tạo cơ sở dữ liệu:**

```sh
npx wrangler d1 create hanyu-sync
```

Lệnh in ra một `database_id`. Mở `wrangler.toml` và thay giá trị `database_id` đang có bằng giá trị của bạn. Giữ nguyên `binding = "DB"`.

**3. Tạo các bảng trên cơ sở dữ liệu đó:**

```sh
npm run db:remote
```

**4. Deploy:**

```sh
npm run deploy
```

Lần đầu Cloudflare có thể hỏi bạn chọn tên miền con `workers.dev`. Xong, lệnh in ra địa chỉ server, dạng:

```
https://hanyu-sync.<tên-của-bạn>.workers.dev
```

**5. Kiểm tra** (cần `jq`, `curl` và `node`):

```sh
./test.sh https://hanyu-sync.<tên-của-bạn>.workers.dev
```

Dòng cuối là `all passed` là được. Bài thử dùng key ngẫu nhiên nên không đụng dữ liệu của ai; hơn 1.000 dòng thử nó để lại tự bị xóa sau 15 ngày.

## Trỏ web và app iOS về server của bạn

Cả hai phải dùng **cùng một server** thì mới thấy dữ liệu của nhau.

- **Web:** đặt biến `VITE_SYNC_URL` lúc build (không có dấu `/` ở cuối):

  ```sh
  VITE_SYNC_URL=https://hanyu-sync.<tên-của-bạn>.workers.dev npm run build
  ```

  Nếu deploy bằng GitHub Pages, thêm biến đó vào bước **Build site** trong `.github/workflows/deploy.yml`:

  ```yaml
      - name: Build site
        env:
          VITE_SYNC_URL: https://hanyu-sync.<tên-của-bạn>.workers.dev
        run: |
  ```

- **App iOS:** trong repo [baobao](https://github.com/nguyen-tuan-hiep/baobao), sửa địa chỉ ở `static var server` trong `Baobao/Support/Sync.swift`, rồi build lại. Nếu web của bạn cũng ở địa chỉ khác, sửa luôn `static var web` ngay bên dưới, vì mã QR dẫn tới địa chỉ đó.

**Nếu thiết bị đã từng sync với server cũ:** sau khi đổi, trên từng thiết bị hãy tắt Sync rồi bật lại bằng đúng key cũ (**Reconnect**). Nếu không, thiết bị vẫn nhớ vị trí trên server cũ và có thể bỏ sót dữ liệu. Tiến độ trên máy không bị mất khi tắt Sync.

## Cập nhật server

Sau khi sửa `src/index.ts`:

```sh
npm run deploy
```

Nếu `schema.sql` có thêm bảng hoặc index, chạy `npm run db:remote` **trước** khi deploy. Lệnh này chỉ thêm phần còn thiếu, không xóa dữ liệu.

Push code lên GitHub chỉ deploy trang web, **không** deploy server. Nếu thay đổi cần cả hai, deploy server trước.

## Chạy thử tại máy

```sh
npm run db:local
npm run dev
```

Server chạy ở `http://localhost:8787`, dữ liệu nằm trong `worker/.wrangler/`, tách hẳn server thật. Bản web chạy bằng `npm run dev` ở thư mục gốc tự dùng địa chỉ này. Kiểm tra bằng `./test.sh`.

## Vận hành

- **Xem log:** `npx wrangler tail`
- **Xem số dòng của từng key** (chỉ hiện mã băm, không hiện key):

  ```sh
  npx wrangler d1 execute hanyu-sync --remote --command "SELECT substr(space, 1, 8) AS space, count(*) AS rows FROM records GROUP BY 1"
  ```

- **Sao lưu:** `npx wrangler d1 export hanyu-sync --remote --output backup.sql`. Nội dung vẫn ở dạng mã hóa, cần Sync Key mới đọc được.
- **Dọn dẹp tự động:** mỗi ngày lúc 20:00 UTC (3:00 sáng ở Việt Nam), server xóa dữ liệu của key không có thiết bị nào sync trong 15 ngày. Thiết bị nào còn giữ tiến độ thì lần sync sau sẽ gửi lại toàn bộ. Đổi số ngày ở `IDLE_DAYS` trong `src/index.ts`.

## Khi gặp lỗi

| Dấu hiệu | Cách xử lý |
|---|---|
| `no such table: records` | Chưa chạy `npm run db:remote`. |
| Deploy báo không tìm thấy database | `database_id` trong `wrangler.toml` chưa phải của bạn. |
| Mở địa chỉ server trên trình duyệt thấy `not found` | Bình thường: server chỉ trả lời `POST /sync` và `GET /live`. |
| Web và iOS không thấy dữ liệu của nhau | Kiểm tra hai bên dùng cùng server và cùng key, rồi tắt và bật lại Sync trên từng thiết bị. |
