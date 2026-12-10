import { REFUND_PROCESS_DAYS, REFUND_TIERS } from "@/lib/policy";
import { GROUP_DISCOUNT_TIERS } from "@/lib/pricing";
import { SITE } from "@/lib/site";

export const metadata = { title: "Chính sách huỷ & hoàn tiền" };

export default function CancellationPolicyPage() {
  const last = REFUND_TIERS[REFUND_TIERS.length - 1].minDaysBefore;
  return (
    <>
      <h1>Chính sách huỷ & hoàn tiền</h1>
      <p>Chính sách này áp dụng cho mọi đơn đặt tour trên {SITE.brand}. Số ngày được tính đến 00:00 ngày khởi hành (giờ Việt Nam).</p>

      <h2>1. Khách huỷ đơn chưa thanh toán</h2>
      <p>Bạn có thể huỷ bất cứ lúc nào, không mất phí. Đơn chưa thanh toán sẽ tự huỷ khi hết thời gian giữ chỗ.</p>

      <h2>2. Khách huỷ đơn đã thanh toán</h2>
      <table>
        <thead>
          <tr><th>Thời điểm huỷ</th><th>Mức hoàn</th></tr>
        </thead>
        <tbody>
          {REFUND_TIERS.map((t, i) => {
            const prev = REFUND_TIERS[i - 1];
            return (
              <tr key={t.minDaysBefore}>
                <td>{prev ? `Từ ${t.minDaysBefore} đến dưới ${prev.minDaysBefore} ngày trước khởi hành` : `Từ ${t.minDaysBefore} ngày trở lên trước khởi hành`}</td>
                <td><b>{t.percent}%</b> số tiền đã thanh toán</td>
              </tr>
            );
          })}
          <tr><td>Dưới {last} ngày trước khởi hành, hoặc không có mặt</td><td>Không hoàn tiền</td></tr>
        </tbody>
      </table>
      <p>Bạn gửi yêu cầu huỷ ngay trong trang <b>Đơn của tôi</b>. Hệ thống tự tính mức hoàn theo bảng trên và gửi email xác nhận.</p>

      <h2>3. {SITE.brand} huỷ lịch khởi hành</h2>
      <p>
        Khi phải huỷ lịch vì lý do khách quan (thời tiết, thiên tai, dịch bệnh, quyết định của cơ quan chức năng) hoặc không đủ số khách tối thiểu,
        bạn được <b>hoàn 100%</b> số tiền đã thanh toán và được thông báo qua email. Bạn cũng có thể chọn chuyển sang ngày hoặc tour khác.
      </p>

      <h2>4. Thời gian và hình thức hoàn tiền</h2>
      <ul>
        <li>Tiền được hoàn trong <b>{REFUND_PROCESS_DAYS}</b> kể từ khi yêu cầu được xác nhận, về đúng tài khoản/phương thức đã thanh toán (hoặc tài khoản ngân hàng bạn cung cấp nếu phương thức gốc không hỗ trợ hoàn).</li>
        <li>Thời gian tiền về tài khoản còn phụ thuộc ngân hàng / ví điện tử của bạn.</li>
        <li>Chúng tôi gửi email khi đã chuyển tiền hoàn.</li>
      </ul>

      <h2>5. Thanh toán trùng hoặc thanh toán sau khi hết hạn giữ chỗ</h2>
      <p>
        Nếu bạn thanh toán sau khi đơn đã hết hạn giữ chỗ mà tour vẫn còn chỗ, đơn vẫn được xác nhận bình thường. Nếu tour đã hết chỗ,
        hoặc bạn thanh toán hai lần cho cùng một đơn, khoản thừa được <b>hoàn 100%</b>.
      </p>

      <h2>6. Ưu đãi</h2>
      <p>
        Ưu đãi nhóm ({GROUP_DISCOUNT_TIERS.slice().reverse().map((t) => `từ ${t.minTravelers} khách −${t.percent}%`).join(", ")}) và mã giảm giá đã áp dụng
        được tính vào số tiền thực trả; mức hoàn được tính trên số tiền thực trả đó. Lượt dùng mã giảm giá của đơn chưa thanh toán bị huỷ sẽ được trả lại.
      </p>
    </>
  );
}
