# YadodVIVU

Nền tảng đặt tour du lịch, viết lại hoàn toàn từ dự án môn học *VivuTour* (Java Servlet/JSP) sang stack hiện đại.
Có thanh toán online thật, và **cùng một codebase** chạy được ở 3 chế độ: giả lập, sandbox và tiền thật.

## Stack

| Phần | Công nghệ |
|---|---|
| Framework | Next.js 16 (App Router, Server Actions) + TypeScript |
| Database | PostgreSQL + Drizzle ORM (migration là file SQL trong `drizzle/`) |
| Auth | Auth.js v5: email/mật khẩu (bcrypt), JWT session, phân quyền admin |
| UI | Tailwind CSS v4 |
| Validate | Zod (chung cho form & server) |
| Test | Vitest (unit + integration với Postgres thật) |
| Thanh toán | Mock · VNPay · SePay (VietQR) qua interface `PaymentGateway` chung |

## Chạy nhanh

```bash
npm install
cp .env.example .env          # sửa AUTH_SECRET: npx auth secret
npm run db:up                 # Postgres qua Docker (hoặc dùng Postgres có sẵn)
npm run db:migrate
npm run db:seed
npm run dev                   # http://localhost:3000
```

Tài khoản mẫu:
- Admin: `admin@yadodvivu.local` / `Admin@123`
- Khách: `customer@yadodvivu.local` / `Customer@123`

Voucher mẫu: `CHAOMUNG10` (−10%, tối đa 500k, đơn từ 2tr), `GIAM200K`.

## Chạy test

```bash
createdb yadodvivu_test       # hoặc tạo DB rỗng tên yadodvivu_test
npm test                      # đổi DB bằng TEST_DATABASE_URL nếu cần
```

Test integration chạy trên Postgres thật. Các case được cover gồm: 2 người tranh chỗ cuối cùng, callback gửi lặp lại, sai số tiền, tiền về sau khi đơn hết hạn, voucher hết lượt, huỷ đơn & hoàn tiền.

## Thanh toán: 3 chế độ

Đặt bằng `PAYMENT_MODE` + `PAYMENT_PROVIDERS` trong `.env`. Code nghiệp vụ không phân biệt chế độ.

| `PAYMENT_MODE` | Dùng khi | Cổng |
|---|---|---|
| `mock` | Dev hằng ngày, chạy test, demo offline | `mock`: trang giả lập có nút Thành công/Thất bại |
| `sandbox` | Kiểm tra tích hợp với cổng thật, không mất tiền | `vnpay`, `sepay` với key test |
| `production` | Server deploy, thu tiền thật | `vnpay`, `sepay` với key thật |

App **từ chối khởi động** nếu cấu hình nguy hiểm, ví dụ: production chạy trên máy dev, production trỏ URL sandbox, bật cổng mock ngoài chế độ mock, thiếu key, hoặc `AUTH_SECRET` yếu. Ngoài production, web hiện banner vàng "CHẾ ĐỘ TEST".

### Luồng chung

```
Khách đặt tour → giữ chỗ 15 phút (PENDING_PAYMENT)
  → chọn cổng → tạo payment (ref riêng) → cổng / QR
  → cổng gọi IPN/webhook → xác thực chữ ký → so khớp số tiền
  → PAID + xuất vé    (idempotent: callback lặp lại không xử lý lần 2)
Quá 15 phút chưa trả → EXPIRED, nhả chỗ + trả lượt voucher
Tiền về muộn → còn chỗ thì giữ lại và xác nhận, hết chỗ thì tạo yêu cầu hoàn tiền
```

Trang `return` của cổng **chỉ để hiển thị**. Đơn chỉ được xác nhận qua IPN/webhook có chữ ký hợp lệ.

### VNPay (sandbox)

1. Đăng ký key test: https://sandbox.vnpayment.vn/devreg/
2. `.env`: `PAYMENT_MODE=sandbox`, `PAYMENT_PROVIDERS=vnpay`, `VNPAY_TMN_CODE`, `VNPAY_HASH_SECRET`
3. Khai báo IPN URL trên trang merchant: `<APP_URL>/api/payments/vnpay/ipn`
4. Dùng thẻ test NCB trong tài liệu VNPay gửi kèm khi đăng ký.

### SePay (QR chuyển khoản)

1. Liên kết tài khoản ngân hàng trên my.sepay.vn (dùng được tài khoản cá nhân).
2. Tạo webhook: URL `<APP_URL>/api/payments/sepay/webhook`, sự kiện **Có tiền vào**, chứng thực **API Key**.
3. Cấu hình *mã thanh toán* có tiền tố trùng `SEPAY_PAYMENT_PREFIX` (mặc định `YDV`). Mã đơn có dạng `YDVXXXXXXXX` và cũng là nội dung chuyển khoản.
4. `.env`: `SEPAY_WEBHOOK_API_KEY`, `SEPAY_BANK_CODE`, `SEPAY_ACCOUNT_NUMBER`, `SEPAY_ACCOUNT_NAME`
5. Test không mất tiền: vào tài khoản Demo → *Giao dịch → Giả lập giao dịch*.

> ⚠️ Định dạng webhook và header xác thực của SePay được viết theo tài liệu công khai. Lần đầu tích hợp hãy dùng *Gửi thử* trên dashboard để đối chiếu payload.

### Nhận webhook khi chạy local

Cổng thanh toán cần gọi được vào máy của bạn:

```bash
cloudflared tunnel --url http://localhost:3000    # hoặc: ngrok http 3000
```

Đặt `APP_URL` bằng URL tunnel, rồi khai báo URL đó cho IPN/webhook.

### Checklist lên production

- [ ] `PAYMENT_MODE=production`, `NODE_ENV=production`, key thật nằm trong biến môi trường của server (**không commit**)
- [ ] `VNPAY_PAYMENT_URL` là URL cổng thật do VNPay cấp
- [ ] `AUTH_SECRET` ≥ 32 ký tự ngẫu nhiên, đặt `CRON_SECRET`
- [ ] DB production riêng, chạy `npm run db:migrate` khi deploy
- [ ] Test 1 giao dịch nhỏ rồi tự hoàn tiền
- [ ] VNPay/MoMo bản chính thức thường yêu cầu hợp đồng merchant (doanh nghiệp / hộ kinh doanh). Kinh doanh lữ hành thật cần giấy phép riêng.

## Cron

`vercel.json` gọi `/api/cron/expire-bookings` để huỷ đơn quá hạn. Nếu gói hosting giới hạn tần suất cron cũng không sao, vì mỗi lần có đơn mới app tự nhả các chỗ đang bị giữ quá hạn.

## Cấu trúc

```
src/
  app/                    # routes (App Router)
    actions.ts            # Server Actions: đăng ký, đặt tour, thanh toán, huỷ, admin
    api/payments/         # IPN VNPay, webhook SePay, return URL
    api/cron/             # job huỷ đơn quá hạn
    pay/mock/             # trang cổng giả lập
  db/schema.ts            # toàn bộ schema DB
  lib/payments/           # PaymentGateway + mock / vnpay / sepay
  lib/env.ts              # đọc & chặn cấu hình nguy hiểm
  lib/pricing.ts          # tính giá (giảm nhóm, voucher)
  server/bookings.ts      # giữ chỗ, hết hạn, huỷ, hoàn tiền
  server/payments.ts      # xử lý callback idempotent
drizzle/                  # migration SQL
scripts/                  # migrate, seed
tests/                    # vitest
```

Đổi schema: sửa `src/db/schema.ts` → `npm run db:generate` → `npm run db:migrate`.

## Roadmap

- [x] Nền móng: DB, auth, phân quyền, layout
- [x] Catalog: trang chủ, lọc tour, chi tiết, lịch khởi hành
- [x] Đặt tour: giữ chỗ, voucher, giảm giá nhóm
- [x] Thanh toán: Mock, VNPay, SePay, idempotency, hết hạn, tiền về muộn
- [x] Vé điện tử, đơn của tôi, huỷ & hoàn tiền theo chính sách
- [ ] Admin CRUD: tour, lịch khởi hành, khách sạn, voucher, người dùng
- [ ] Email xác nhận + vé có QR (Resend + React Email)
- [ ] Upload ảnh (Cloudinary / R2)
- [ ] Review sau chuyến đi, wishlist
- [ ] Đăng nhập Google, quên mật khẩu qua OTP email
- [ ] Biểu đồ doanh thu, xuất báo cáo
- [ ] E2E test (Playwright), CI GitHub Actions
