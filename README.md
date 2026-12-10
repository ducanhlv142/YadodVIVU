<div align="center">

# 🌏 YadodVIVU

**Nền tảng đặt tour du lịch trong nước: giữ chỗ tức thì, giá minh bạch, thanh toán online thật.**

![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=nextdotjs)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white)
![Drizzle](https://img.shields.io/badge/Drizzle_ORM-C5F74F?logo=drizzle&logoColor=black)
![Tailwind](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)
![Tests](https://img.shields.io/badge/tests-108_unit_%2B_11_e2e-success-success)

[Tính năng](#-tính-năng) · [Cài đặt](#-cài-đặt-từng-bước-windows) · [Thanh toán](#-thanh-toán-3-chế-độ) · [Kiến trúc](#-kiến-trúc) · [Roadmap](#-roadmap)

</div>

---

Dự án được viết lại hoàn toàn từ bài tập môn học *VivuTour* (Java Servlet/JSP) sang stack hiện đại. Mục tiêu là **chạy thật được**: cùng một codebase vừa test thoải mái bằng cổng giả lập, vừa thu tiền thật khi deploy, chỉ khác nhau ở file cấu hình.

## 📸 Giao diện

| Đặt tour | Cổng thanh toán giả lập | Vé điện tử |
|:---:|:---:|:---:|
| ![Đặt tour](docs/screenshots/dat-tour.png) | ![MockPay](docs/screenshots/mockpay.png) | ![Vé](docs/screenshots/ve-dien-tu.png) |

<p align="center"><img src="docs/screenshots/admin-doanh-thu.png" alt="Dashboard doanh thu" width="85%"></p>

| Quản trị đơn | Email vé điện tử | Check-in trên điện thoại |
|:---:|:---:|:---:|
| ![Quản trị đơn](docs/screenshots/admin-don.png) | ![Email vé](docs/screenshots/email-ve.png) | ![Check-in](docs/screenshots/checkin-mobile.png) |

## ✨ Tính năng

**Khách hàng**
- Tìm và lọc tour theo điểm đến, loại tour, ngày khởi hành và mức giá
- Mỗi tour có nhiều ngày khởi hành, mỗi ngày có **giá và số chỗ riêng**
- Đặt tour **giữ chỗ 15 phút**, có đồng hồ đếm ngược
- Ưu đãi nhóm tự động (từ 3 khách −5%, từ 6 khách −10%, từ 10 khách −15%) và mã giảm giá
- Thanh toán qua **VNPay** (thẻ/QR) hoặc **chuyển khoản VietQR** (SePay), trang tự cập nhật khi tiền về
- **Vé điện tử có mã QR**, gửi kèm email ngay khi thanh toán xong
- Lịch sử đơn, **huỷ tour và hoàn tiền theo chính sách** (≥7 ngày trước khởi hành hoàn 100%, 3–6 ngày hoàn 50%, dưới 3 ngày không được huỷ). Có email báo khi gửi yêu cầu và khi đã hoàn
- **Đánh giá sau chuyến đi:** tour kết thúc thì đơn tự chuyển "Đã hoàn thành" và khách nhận email mời đánh giá. Chỉ người đã đi mới được đánh giá, mỗi đơn một lần
- **Tour yêu thích:** bấm ♡ trên thẻ tour hoặc trang chi tiết, xem lại ở trang Yêu thích
- **Tài khoản:** đăng ký (xác minh email trước khi đặt tour), đăng nhập bằng email hoặc Google, **quên mật khẩu qua mã OTP gửi email**, trang hồ sơ, đổi mật khẩu

**Quản trị** (`/admin`)
- **Tổng quan:** biểu đồ doanh thu thuần 12 tháng (thu trừ hoàn), top tour 90 ngày, đơn chờ, yêu cầu hoàn tiền, nhật ký thao tác
- **Tour:** tạo/sửa, lịch trình từng ngày (kéo lên xuống), ảnh bìa + gallery, đăng/ẩn, xoá mềm. Có checklist nhắc việc còn thiếu trước khi đăng
- **Lịch khởi hành:** thêm ngày đi (ngày về tự tính), sửa giá, sức chứa, ngừng bán. **Huỷ cả ngày khởi hành** (bão, thiếu khách...): đơn chưa trả tự huỷ, đơn đã trả được tạo yêu cầu hoàn 100%, mọi khách nhận email kèm lý do
- **Điểm đến & khách sạn**, **mã giảm giá** (theo % có trần hoặc số tiền cố định, giới hạn lượt, thời hạn)
- **Đơn đặt tour:** lọc theo trạng thái, tìm theo mã/tên/SĐT, phân trang, đánh dấu đã đi xong, **xuất Excel (CSV)** theo bộ lọc đang xem
- **Đánh giá:** xem và ẩn đánh giá spam/xúc phạm (đánh giá ẩn không tính điểm)
- **Check-in vé:** hướng dẫn viên quét QR trên vé bằng camera điện thoại → mở thẳng trang xác nhận, mỗi vé chỉ check-in được một lần
- **Người dùng:** khoá/mở khoá (bị đăng xuất ngay), cấp/thu hồi quyền admin
- **Nhật ký email:** xem lại mọi email hệ thống đã gửi
- **Upload ảnh** lên máy chủ hoặc Cloudinary. File được kiểm tra theo nội dung thật, không chỉ theo đuôi
- Các quy tắc an toàn: không đăng tour chưa có lịch trình, không giảm sức chứa dưới số chỗ đã bán, không xoá/huỷ lịch còn đơn, đổi giá không ảnh hưởng đơn cũ, mọi thao tác đều ghi nhật ký

**Độ tin cậy** *(chỗ yếu nhất của bản cũ)*
- 🔒 **Không bán vượt chỗ.** Hai người tranh chỗ cuối cùng thì chỉ một người được
- 🔁 **Callback idempotent.** Cổng thanh toán gọi lại bao nhiêu lần cũng chỉ xử lý một lần
- 💰 **Server tự tính giá** và so khớp số tiền cổng báo về. Không tin giá client gửi lên
- ⏰ **Tiền về muộn vẫn xử lý đúng.** Còn chỗ thì xác nhận, hết chỗ thì tự tạo yêu cầu hoàn tiền
- 🛡️ Mật khẩu hash bằng bcrypt, quyền admin kiểm tra lại trong DB, chống open-redirect, key bí mật chỉ nằm trong `.env`
- 🚦 **Chống dò mật khẩu:** sai 5 lần / 15 phút thì tạm khoá email đó (kể cả nhập đúng cũng bị từ chối cho tới hết thời gian khoá). Một IP sai 30 lần cũng bị khoá. Có giới hạn số lần đăng ký và xin mã khôi phục theo IP
- ✉️ **Xác minh email:** tài khoản mới phải bấm link trong email mới đặt được tour. Link có chữ ký, hạn 24 giờ, đổi email là link cũ mất hiệu lực
- 🔑 **Đổi hoặc khôi phục mật khẩu là mọi thiết bị bị đăng xuất.** Mã OTP chỉ lưu dạng hash, dùng một lần, hết hạn sau 15 phút, khoá sau 5 lần nhập sai, tối đa 3 lần xin mã mỗi 15 phút. Không ai dò được email nào đã đăng ký
- 🚫 **App từ chối khởi động** nếu cấu hình thanh toán nguy hiểm, ví dụ bật production trên máy dev

## 🧱 Công nghệ

| Phần | Công nghệ |
|---|---|
| Framework | Next.js 16 (App Router, Server Components, Server Actions) + TypeScript |
| Database | PostgreSQL 16 + Drizzle ORM. Migration là file SQL thuần trong `drizzle/` |
| Đăng nhập | Auth.js v5 (email/mật khẩu, JWT session) |
| Giao diện | Tailwind CSS v4 |
| Lưu ảnh | Ổ đĩa máy chủ (dev) hoặc Cloudinary (deploy) |
| Email | Hộp thư nội bộ (dev) hoặc Resend (deploy) |
| Kiểm tra dữ liệu | Zod, dùng chung cho form và server |
| Test | Vitest (unit + integration với Postgres thật) · Playwright (E2E) · GitHub Actions CI |
| Thanh toán | Interface `PaymentGateway` chung cho Mock, VNPay, SePay |

---

## 🚀 Cài đặt từng bước (Windows)

> Các lệnh dưới đây chạy trong **PowerShell**. Trên macOS/Linux dùng y hệt, chỉ khác lệnh copy file (`cp` thay cho `Copy-Item`).

### Bước 0: Cài công cụ (chỉ làm một lần)

| Công cụ | Tải ở đâu | Ghi chú |
|---|---|---|
| **Node.js 22 LTS** | [nodejs.org](https://nodejs.org) | Next.js 16 cần Node ≥ 20.9 |
| **Git** | [git-scm.com](https://git-scm.com) | |
| **Docker Desktop** | [docker.com](https://www.docker.com/products/docker-desktop/) | Dùng để chạy PostgreSQL. Khi cài sẽ yêu cầu bật WSL2, đồng ý rồi khởi động lại máy |

Kiểm tra lại sau khi cài:

```powershell
node -v      # v22.x
npm -v
git --version
docker -v
```

<details>
<summary>⚠️ <code>npm</code> báo lỗi "running scripts is disabled on this system"?</summary>

Chạy lệnh dưới **một lần**, sau đó mở lại PowerShell:

```powershell
Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
```
</details>

### Bước 1: Lấy code về máy

```powershell
git clone https://github.com/ducanhlv142/YadodVIVU.git
cd YadodVIVU
npm install
```

### Bước 2: Tạo file cấu hình `.env`

```powershell
Copy-Item .env.example .env
```

Tạo chuỗi bí mật bằng lệnh dưới. Chạy **hai lần** để có hai chuỗi khác nhau:

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

Mở `.env` (ví dụ `code .env`) và dán vào:

```env
AUTH_SECRET="<chuỗi thứ nhất>"
CRON_SECRET="<chuỗi thứ hai>"
```

Các dòng còn lại để nguyên. `DATABASE_URL` mặc định đã khớp với Postgres chạy bằng Docker. `PAYMENT_MODE="mock"` nghĩa là dùng cổng giả lập, không cần key thanh toán.

### Bước 3: Bật database

Mở **Docker Desktop**, đợi đến khi thấy *Engine running*, rồi chạy:

```powershell
npm run db:up
docker ps            # thấy container postgres:16-alpine ở trạng thái "Up" là được
```

### Bước 4: Tạo bảng và nạp dữ liệu mẫu

```powershell
npm run db:migrate   # → ✓ Migration xong
npm run db:seed      # → ✓ Seed xong: 2 user, 5 điểm đến, 4 tour, 16 lịch khởi hành, 2 voucher
```

> ⚠️ `db:seed` **xoá sạch dữ liệu hiện có** rồi tạo lại từ đầu. Chỉ chạy khi muốn reset.

### Bước 5: Chạy web 🎉

```powershell
npm run dev
```

Mở **http://localhost:3000**.

| Vai trò | Email | Mật khẩu |
|---|---|---|
| Khách hàng | `customer@yadodvivu.local` | `Customer@123` |
| Quản trị | `admin@yadodvivu.local` | `Admin@123` |

| Mã giảm giá | Ưu đãi |
|---|---|
| `CHAOMUNG10` | −10%, tối đa 500.000 ₫, áp cho đơn từ 2 triệu |
| `GIAM200K` | −200.000 ₫ (giới hạn 5 lượt) |

**Thêm một tour mới (tài khoản admin):**
1. Vào **Quản trị → Điểm đến & khách sạn**, thêm điểm đến (và khách sạn nếu có).
2. Vào **Tour → + Tạo tour**, điền thông tin, tải ảnh bìa lên rồi bấm **Tạo tour**. Tour được lưu ở dạng nháp.
3. Ở trang sửa tour: nhập **lịch trình** từng ngày, thêm **ngày khởi hành** với giá và số chỗ, thêm ảnh gallery nếu muốn.
4. Tích **Đăng tour** rồi bấm **Lưu thay đổi**. Tour sẽ hiện ngay ở trang khách.

**Thử nguyên luồng đặt tour:**
1. Đăng nhập bằng tài khoản khách, chọn một tour rồi bấm **Đặt ngay**.
2. Tăng lên 6 khách, nhập mã `CHAOMUNG10`, bấm **Giữ chỗ & tiếp tục**.
3. Bấm **Thanh toán**. Ở trang MockPay bấm **✓ Thành công** để nhận vé điện tử.
4. Bấm **Huỷ tour & yêu cầu hoàn tiền**.
5. Đăng nhập bằng tài khoản admin, vào **Quản trị** rồi bấm **Đã hoàn tiền xong**.

> Những lần sau chỉ cần mở Docker Desktop, rồi chạy `npm run db:up` và `npm run dev`.
>
> **Sau mỗi lần `git pull`**, chạy thêm `npm install` và `npm run db:migrate` để cập nhật thư viện và bảng mới (lệnh này không xoá dữ liệu).

**Xem email khi chạy trên máy:** mặc định email không được gửi đi thật mà lưu vào hộp thư nội bộ. Mở **http://localhost:3000/dev/mailbox** để xem email vé, mã khôi phục mật khẩu...

### Bước 6 (tuỳ chọn): Chạy test

```powershell
docker compose exec db createdb -U postgres yadodvivu_test   # chỉ cần làm lần đầu
npm test                                                     # unit + integration → 108 passed

npx playwright install chromium                              # chỉ cần làm lần đầu
npm run build
npm run test:e2e                                             # E2E trên trình duyệt thật → 11 passed
```

> ⚠️ `test:e2e` **reset dữ liệu mẫu** của database trong `DATABASE_URL` trước khi chạy. Đừng chạy trên DB có dữ liệu thật.
> Xem lại từng bước test bằng giao diện: `npm run test:e2e:ui`.

**CI:** mỗi lần push hoặc mở pull request, GitHub Actions (`.github/workflows/ci.yml`) tự chạy typecheck, unit/integration test, build và E2E. Xem kết quả ở tab **Actions** của repo. Nếu E2E lỗi, báo cáo kèm ảnh chụp được lưu thành artifact.

Integration test chạy trên Postgres thật và cover các tình huống: 2 người tranh chỗ cuối, callback gửi lặp, sai số tiền, tiền về sau khi đơn hết hạn, voucher hết lượt, huỷ đơn và hoàn tiền, các quy tắc của trang quản trị, chặn file giả mạo ảnh và path traversal.

### 🩺 Lỗi hay gặp

| Triệu chứng | Cách sửa |
|---|---|
| `ECONNREFUSED 127.0.0.1:5432` | Docker chưa chạy, hoặc chưa chạy `npm run db:up` |
| `port 5432 is already allocated` | Máy đang có PostgreSQL cài sẵn chiếm cổng. Tắt service `postgresql-x64-…` trong *Services*, **hoặc** sửa `docker-compose.yml` thành `"5433:5432"` và đổi `DATABASE_URL` sang `localhost:5433` |
| `Biến môi trường không hợp lệ` | Chưa tạo `.env`, hoặc `.env` không nằm ở thư mục gốc (cùng chỗ với `package.json`) |
| `Cấu hình thanh toán không hợp lệ` | Đã đổi `PAYMENT_MODE`/`PAYMENT_PROVIDERS` nhưng thiếu key. Đổi về `mock` để chạy local |
| Cổng 3000 đang bị dùng | Chạy `npm run dev -- -p 3001` và đổi `APP_URL` thành `http://localhost:3001` |
| Đăng nhập xong vẫn bị đẩy ra ngoài | `AUTH_SECRET` vừa bị đổi. Tắt `npm run dev`, chạy lại rồi đăng nhập lại |
| Ảnh tour không hiện | Mạng đang chặn `images.unsplash.com`. Web vẫn chạy bình thường |
| Không nhận được email (mã quên mật khẩu, vé) | Khi dev, email nằm ở `/dev/mailbox`. Khi đã cấu hình Resend, xem **Quản trị → Nhật ký email** để biết lỗi gửi |
| Lỗi `column "..." does not exist` | Chưa chạy `npm run db:migrate` sau khi pull code mới |
| Bị báo "Sai mật khẩu quá nhiều lần" khi đang dev | Chờ 15 phút, dùng "Quên mật khẩu", hoặc chạy `npm run db:seed` (reset luôn bộ đếm) |
| Tài khoản mới không đặt được tour | Chưa xác minh email. Khi dev, mở `/dev/mailbox` và bấm link trong email "Xác minh email" |
| Upload ảnh báo lỗi trên Vercel | Ổ đĩa Vercel không lưu lâu dài. Đặt `STORAGE_DRIVER=cloudinary` (xem mục Lưu ảnh) |

---

## 💳 Thanh toán: 3 chế độ

Chế độ được chọn bằng `PAYMENT_MODE` và `PAYMENT_PROVIDERS` trong `.env`. **Code nghiệp vụ không phân biệt chế độ.**

| `PAYMENT_MODE` | Dùng khi | Cổng | Tiền thật? |
|---|---|---|:---:|
| `mock` | Dev hằng ngày, chạy test, demo offline | `mock` (trang giả lập có nút Thành công / Thất bại) | ❌ |
| `sandbox` | Kiểm tra tích hợp với cổng thật | `vnpay`, `sepay` dùng key test | ❌ |
| `production` | Server đã deploy | `vnpay`, `sepay` dùng key thật | ✅ |

Ở mọi chế độ trừ production, web hiện **banner vàng "CHẾ ĐỘ TEST"**. App sẽ **không chịu khởi động** trong các trường hợp sau:
- bật production trên máy dev
- production nhưng trỏ tới URL sandbox
- bật cổng mock ngoài chế độ mock
- thiếu key thanh toán
- `AUTH_SECRET` yếu

### Luồng thanh toán

```mermaid
sequenceDiagram
    autonumber
    actor K as Khách
    participant W as YadodVIVU
    participant DB as PostgreSQL
    participant G as Cổng thanh toán

    K->>W: Đặt tour (ngày, số khách, voucher)
    W->>DB: Giữ chỗ atomic + tính giá ở server
    W-->>K: Đơn PENDING_PAYMENT, giữ 15 phút
    K->>W: Chọn phương thức, bấm Thanh toán
    W->>DB: Tạo payment (ref riêng)
    W-->>K: Chuyển tới cổng / hiện VietQR
    K->>G: Thanh toán
    G->>W: IPN / webhook (có chữ ký)
    W->>W: Xác thực chữ ký, so khớp số tiền
    W->>DB: PAID + xuất vé (idempotent)
    W-->>G: OK
    Note over W,DB: Quá 15 phút chưa trả thì EXPIRED, nhả chỗ và trả lượt voucher
```

> Trang *return* mà cổng trả khách về **chỉ dùng để hiển thị**. Đơn chỉ được xác nhận qua IPN/webhook có chữ ký hợp lệ.

### Trạng thái đơn

```mermaid
stateDiagram-v2
    [*] --> PENDING_PAYMENT: Đặt tour
    PENDING_PAYMENT --> PAID: Thanh toán thành công
    PENDING_PAYMENT --> EXPIRED: Quá hạn giữ chỗ
    PENDING_PAYMENT --> CANCELLED: Khách huỷ
    EXPIRED --> PAID: Tiền về muộn, còn chỗ
    EXPIRED --> REFUND_REQUESTED: Tiền về muộn, hết chỗ
    PAID --> REFUND_REQUESTED: Khách huỷ (≥ 3 ngày trước khởi hành)
    REFUND_REQUESTED --> REFUNDED: Admin xác nhận đã hoàn
    PAID --> COMPLETED: Đã đi tour
```

### VNPay sandbox

1. Đăng ký key test tại https://sandbox.vnpayment.vn/devreg/
2. Điền vào `.env`:
   ```env
   PAYMENT_MODE="sandbox"
   PAYMENT_PROVIDERS="vnpay"
   VNPAY_TMN_CODE="..."
   VNPAY_HASH_SECRET="..."
   ```
3. Khai báo **IPN URL** trên trang merchant: `<APP_URL>/api/payments/vnpay/ipn`
4. Thanh toán bằng thẻ test NCB có trong tài liệu VNPay gửi kèm.

### SePay (chuyển khoản VietQR)

1. Liên kết tài khoản ngân hàng trên [my.sepay.vn](https://my.sepay.vn). Tài khoản cá nhân cũng dùng được.
2. Tạo webhook với URL `<APP_URL>/api/payments/sepay/webhook`, sự kiện **Có tiền vào**, chứng thực **API Key**.
3. Cấu hình *mã thanh toán* với tiền tố trùng `SEPAY_PAYMENT_PREFIX` (mặc định `YDV`). Mã đơn có dạng `YDVXXXXXXXX` và cũng chính là nội dung chuyển khoản.
4. Điền `SEPAY_WEBHOOK_API_KEY`, `SEPAY_BANK_CODE`, `SEPAY_ACCOUNT_NUMBER`, `SEPAY_ACCOUNT_NAME` vào `.env`.
5. Test không mất tiền: trong tài khoản Demo, vào **Giao dịch → Giả lập giao dịch**.

> ⚠️ Payload webhook và header xác thực của SePay được viết theo tài liệu công khai. Lần đầu tích hợp, dùng nút *Gửi thử* trên dashboard SePay để đối chiếu.

### Nhận webhook khi chạy trên máy local

Cổng thanh toán phải gọi được vào máy của bạn, nên cần mở một tunnel:

```powershell
cloudflared tunnel --url http://localhost:3000     # hoặc: ngrok http 3000
```

Đặt `APP_URL` bằng URL mà tunnel cấp, rồi khai báo URL đó cho IPN/webhook.

### ✅ Checklist trước khi lên production

- [ ] `PAYMENT_MODE=production` và `NODE_ENV=production`. Key thật nằm trong biến môi trường của server, **không commit lên git**
- [ ] `VNPAY_PAYMENT_URL` là URL cổng thật do VNPay cấp
- [ ] `AUTH_SECRET` dài ≥ 32 ký tự ngẫu nhiên, đã đặt `CRON_SECRET`
- [ ] Dùng database production riêng, chạy `npm run db:migrate` mỗi lần deploy
- [ ] Thử một giao dịch nhỏ rồi tự hoàn tiền
- [ ] VNPay/MoMo bản chính thức thường yêu cầu hợp đồng merchant (doanh nghiệp hoặc hộ kinh doanh). Kinh doanh lữ hành thật cần có giấy phép riêng

---

## 🖼 Lưu ảnh upload

| `STORAGE_DRIVER` | Ảnh nằm ở | Dùng khi |
|---|---|---|
| `local` (mặc định) | Thư mục `UPLOAD_DIR` (mặc định `./uploads`), phục vụ qua `/api/uploads/...` | Chạy trên máy, hoặc VPS có ổ đĩa |
| `cloudinary` | Cloudinary | Deploy lên Vercel hoặc host không có ổ đĩa lâu dài |

Dùng Cloudinary: đăng ký miễn phí tại [cloudinary.com](https://cloudinary.com), lấy *Cloud name*, *API key*, *API secret* trong Dashboard, rồi điền:

```env
STORAGE_DRIVER="cloudinary"
CLOUDINARY_CLOUD_NAME="..."
CLOUDINARY_API_KEY="..."
CLOUDINARY_API_SECRET="..."
```

Ảnh tối đa 5MB, nhận JPG, PNG, WEBP và AVIF. Định dạng được xác định theo nội dung file, nên file `.jpg` giả (ví dụ code PHP đổi đuôi) sẽ bị từ chối.

## 📜 Trang chính sách & thông tin doanh nghiệp

Website có sẵn 3 trang ở chân trang: **Điều khoản** (`/dieu-khoan`), **Huỷ & hoàn tiền** (`/chinh-sach-huy`), **Bảo mật** (`/bao-mat`). Khi đăng ký, khách phải tích đồng ý điều khoản.

- Mức hoàn tiền trên trang chính sách lấy thẳng từ `src/lib/policy.ts`, cùng hằng số mà code dùng để tính tiền hoàn. Sửa một chỗ là cả hai cùng đổi.
- ⚠️ **Điền thông tin doanh nghiệp thật** (tên công ty, mã số thuế, giấy phép lữ hành, địa chỉ, hotline, email hỗ trợ) trong `src/lib/site.ts`. Cổng thanh toán thường kiểm tra mấy thông tin này khi duyệt hợp đồng.
- Nội dung các trang là bản mẫu hợp lý cho dịch vụ đặt tour. Nên nhờ người có chuyên môn pháp lý rà lại trước khi kinh doanh thật.

## ✉️ Email

| `EMAIL_DRIVER` | Hành vi |
|---|---|
| `console` (mặc định) | Không gửi đi thật. Lưu vào DB, xem tại `/dev/mailbox` (khi chạy `npm run dev`; ở bản build chỉ admin xem được) |
| `resend` | Gửi thật qua [Resend](https://resend.com) (gói free 3.000 email/tháng) |

Bật gửi thật:
1. Đăng ký Resend, tạo API key.
2. Muốn gửi tới mọi địa chỉ thì cần **xác minh domain** của bạn trong Resend. Nếu chưa có domain, Resend chỉ cho gửi tới chính email đăng ký tài khoản, đủ để thử.
3. Điền vào `.env`:
   ```env
   EMAIL_DRIVER="resend"
   RESEND_API_KEY="re_..."
   EMAIL_FROM="YadodVIVU <no-reply@domain-cua-ban.com>"
   ```

Hệ thống gửi email khi: thanh toán thành công (kèm vé QR), gửi yêu cầu hoàn tiền, đã hoàn tiền, và khi xin mã khôi phục mật khẩu. Gửi email lỗi không làm hỏng thanh toán. Mọi email đều được ghi nhật ký.

> Chế độ `production` bắt buộc dùng `resend`. App sẽ không chạy nếu còn để `console`.

## 🔐 Đăng nhập Google (tuỳ chọn)

Để trống hai biến bên dưới thì nút Google tự ẩn.

1. Vào [Google Cloud Console](https://console.cloud.google.com) → **APIs & Services → Credentials → Create credentials → OAuth client ID** (loại *Web application*).
2. **Authorized redirect URI:** `http://localhost:3000/api/auth/callback/google` (khi deploy, thêm `<APP_URL>/api/auth/callback/google`).
3. Điền vào `.env`:
   ```env
   AUTH_GOOGLE_ID="....apps.googleusercontent.com"
   AUTH_GOOGLE_SECRET="..."
   ```

Chỉ nhận email Google đã xác minh. Nếu email đó đã có tài khoản thì hai cách đăng nhập dùng chung một tài khoản. Tài khoản tạo bằng Google có thể đặt thêm mật khẩu trong trang **Tài khoản**.

## 🎫 Vé QR & check-in

- Mã QR trên vé (hiện ở trang đơn và trong email) chứa link `<APP_URL>/admin/checkin/<mã vé>`.
- Hướng dẫn viên đăng nhập tài khoản admin trên điện thoại, rồi mở camera quét QR của khách. Link mở thẳng trang check-in, chỉ cần bấm **Xác nhận khách đã có mặt**.
- Mỗi vé chỉ check-in được một lần. Vé của đơn đã huỷ hoặc đang hoàn tiền thì bị từ chối. Quét nhầm ngày cũng có cảnh báo.
- Không quét được thì vào **Quản trị → Check-in vé** để nhập mã tay.

> Để quét được từ điện thoại, `APP_URL` phải là địa chỉ điện thoại truy cập được: URL sau khi deploy, hoặc URL tunnel khi chạy trên máy.

## 🏗 Kiến trúc

```mermaid
flowchart LR
    subgraph C["Client"]
        UI[Trang web<br/>Server & Client Components]
    end
    subgraph N["Next.js"]
        SA[Server Actions<br/>app/actions.ts]
        API[API routes<br/>IPN · webhook · cron · uploads]
        SV[Nghiệp vụ<br/>server/bookings.ts<br/>server/payments.ts<br/>server/admin.ts]
        PG[PaymentGateway<br/>mock · vnpay · sepay]
    end
    DB[(PostgreSQL)]
    GW[VNPay / SePay]

    UI --> SA --> SV
    API --> SV
    SV --> PG
    SV --> DB
    PG <--> GW
    GW -- callback --> API
```

```
src/
├── app/                      # Routes (App Router)
│   ├── actions.ts            # Server Actions: đăng ký, đặt tour, thanh toán, huỷ
│   ├── api/payments/         # IPN VNPay, webhook SePay, return URL
│   ├── api/cron/             # Job huỷ đơn quá hạn
│   ├── pay/mock/             # Trang cổng giả lập
│   ├── admin/                # Trang quản trị + admin/actions.ts
│   ├── api/uploads/          # Phục vụ ảnh upload (local)
│   ├── tours/ · book/ · bookings/
├── db/schema.ts              # Toàn bộ schema DB
├── lib/
│   ├── payments/             # PaymentGateway + mock / vnpay / sepay
│   ├── storage.ts            # Lưu ảnh: local / Cloudinary, kiểm tra file
│   ├── email.ts              # Gửi email: console / Resend + nhật ký
│   ├── email-templates.ts    # Mẫu email HTML
│   ├── policy.ts             # Chính sách hoàn tiền (dùng chung code + trang chính sách)
│   ├── site.ts               # Thông tin doanh nghiệp — cần điền
│   ├── env.ts                # Đọc và chặn cấu hình nguy hiểm
│   └── pricing.ts            # Tính giá: giảm nhóm, voucher
└── server/
    ├── account.ts            # Hồ sơ, đổi/khôi phục mật khẩu, Google
    ├── analytics.ts          # Doanh thu theo tháng, top tour, xuất CSV
    ├── admin.ts              # Nghiệp vụ quản trị + nhật ký thao tác
    ├── notifications.ts      # Email theo sự kiện của đơn
    ├── rate-limit.ts         # Giới hạn tần suất (đăng nhập, đăng ký, gửi mã)
    ├── reviews.ts            # Đánh giá, kiểm duyệt, tự hoàn thành đơn
    ├── tickets.ts            # Mã QR, check-in
    ├── verification.ts       # Xác minh email bằng link có chữ ký
    ├── wishlist.ts           # Tour yêu thích
    ├── bookings.ts           # Giữ chỗ, hết hạn, huỷ, hoàn tiền
    ├── payments.ts           # Xử lý callback idempotent
    └── queries.ts            # Truy vấn cho các trang
drizzle/                      # Migration SQL
scripts/                      # migrate, seed
tests/                        # Vitest (unit + integration)
e2e/                          # Playwright (E2E)
.github/workflows/ci.yml      # CI
```

### Database

Thay đổi lớn nhất so với bản cũ: **tách tour khỏi lịch khởi hành**.

| Bảng | Vai trò |
|---|---|
| `tours`, `tour_images`, `tour_itinerary_days` | Thông tin chung, ảnh, lịch trình |
| `tour_departures` | Từng ngày khởi hành: giá, sức chứa, số chỗ đang giữ (có ràng buộc CHECK chống vượt) |
| `bookings`, `booking_travelers` | Đơn đặt tour và người đi |
| `payments` | Mỗi lần thanh toán. `(provider, provider_txn_id)` là UNIQUE để chống xử lý trùng |
| `refunds` | Yêu cầu hoàn tiền |
| `vouchers`, `voucher_redemptions` | Mã giảm giá và lượt đã dùng |
| `tickets` | Vé + thời điểm check-in |
| `email_logs`, `password_reset_tokens` | Nhật ký email, mã OTP khôi phục (chỉ lưu hash) |
| `rate_limits` | Bộ đếm chống dò mật khẩu / spam (lưu trong DB, đúng cả khi chạy nhiều instance) |
| `reviews`, `wishlists`, `audit_logs` | Đánh giá, yêu thích, nhật ký thao tác |

Tiền lưu dạng **số nguyên VND**, không dùng float.

Muốn đổi schema thì sửa `src/db/schema.ts`, sau đó chạy `npm run db:generate` và `npm run db:migrate`.

## 📜 Lệnh

| Lệnh | Tác dụng |
|---|---|
| `npm run dev` | Chạy web ở chế độ phát triển |
| `npm run build` / `npm start` | Build và chạy bản production |
| `npm test` | Chạy toàn bộ test |
| `npm run typecheck` | Kiểm tra kiểu TypeScript |
| `npm run db:up` | Bật PostgreSQL bằng Docker |
| `npm run db:generate` | Sinh migration từ schema |
| `npm run db:migrate` | Áp migration vào database |
| `npm run db:seed` | Reset và nạp dữ liệu mẫu |
| `npm run db:studio` | Mở giao diện xem database |

## ⏱ Cron

`vercel.json` gọi `/api/cron/expire-bookings` để huỷ các đơn quá hạn giữ chỗ, và chuyển đơn đã đi xong sang "Đã hoàn thành" kèm gửi email mời đánh giá. Nếu gói hosting giới hạn tần suất cron thì cũng không sao, vì mỗi lần có đơn mới app tự nhả các chỗ đang bị giữ quá hạn.

## 🗺 Roadmap

- [x] Nền móng: database, đăng nhập, phân quyền, layout
- [x] Catalog: trang chủ, lọc tour, trang chi tiết, gallery, lịch khởi hành
- [x] Đặt tour: giữ chỗ, voucher, giảm giá nhóm
- [x] Thanh toán: Mock, VNPay, SePay; idempotency, hết hạn, tiền về muộn
- [x] Vé điện tử, trang đơn của tôi, huỷ và hoàn tiền theo chính sách
- [x] Quản trị: tour, lịch trình, lịch khởi hành, điểm đến, khách sạn, voucher, người dùng, đơn, nhật ký
- [x] Upload ảnh (máy chủ / Cloudinary)
- [x] Email xác nhận kèm vé QR, email hoàn tiền, hộp thư dev
- [x] Check-in vé bằng QR trên điện thoại
- [x] Quên mật khẩu qua OTP, trang hồ sơ, đổi mật khẩu, đăng nhập Google
- [x] Đánh giá sau chuyến đi (kiểm duyệt), tour yêu thích
- [x] Biểu đồ doanh thu, top tour, xuất Excel
- [x] E2E test (Playwright), CI với GitHub Actions
- [x] Chống dò mật khẩu, xác minh email, trang chính sách, huỷ ngày khởi hành + hoàn tiền hàng loạt
- [ ] Hoàn tiền tự động qua API cổng thanh toán (hiện admin chuyển khoản tay rồi bấm xác nhận)

**Ý tưởng tiếp theo:** đa ngôn ngữ (vi/en), tìm kiếm toàn văn có gợi ý, chat hỗ trợ, thông báo Zalo/SMS, chương trình điểm thưởng, sitemap + dữ liệu có cấu trúc cho SEO, deploy mẫu lên Vercel + Neon.

## 🙏 Ghi công

Ảnh tour lấy từ [Unsplash](https://unsplash.com), dùng theo giấy phép Unsplash.
