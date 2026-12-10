import Link from "next/link";
import { SITE } from "@/lib/site";

export const metadata = { title: "Điều khoản sử dụng" };

export default function TermsPage() {
  return (
    <>
      <h1>Điều khoản sử dụng</h1>
      <p>
        Website {SITE.brand} do <b>{SITE.company}</b> vận hành (mã số thuế {SITE.taxCode}, giấy phép kinh doanh dịch vụ lữ hành {SITE.travelLicense},
        địa chỉ {SITE.address}). Khi tạo tài khoản hoặc đặt tour, bạn đồng ý với các điều khoản dưới đây.
      </p>

      <h2>1. Tài khoản</h2>
      <ul>
        <li>Bạn cần cung cấp thông tin chính xác và xác minh email trước khi đặt tour.</li>
        <li>Bạn chịu trách nhiệm giữ bí mật mật khẩu. Để bảo vệ tài khoản, hệ thống tạm khoá đăng nhập sau nhiều lần nhập sai mật khẩu, và đăng xuất mọi thiết bị khi bạn đổi mật khẩu.</li>
        <li>Chúng tôi có quyền khoá tài khoản có dấu hiệu gian lận, spam hoặc vi phạm pháp luật.</li>
      </ul>

      <h2>2. Đặt tour và giá</h2>
      <ul>
        <li>Giá hiển thị là giá mỗi khách cho từng ngày khởi hành, đã gồm các dịch vụ ghi trong mô tả tour. Giá cuối cùng do hệ thống tính khi tạo đơn.</li>
        <li>Chỗ được giữ trong một khoảng thời gian ngắn (hiển thị trên trang đơn). Quá thời gian này mà chưa thanh toán thì đơn tự huỷ.</li>
        <li>Đơn chỉ được xác nhận khi cổng thanh toán báo thành công. Vé điện tử được gửi qua email và hiển thị trong trang Đơn của tôi.</li>
      </ul>

      <h2>3. Thanh toán</h2>
      <p>
        Thanh toán được xử lý qua đối tác cổng thanh toán / ngân hàng. {SITE.brand} không lưu số thẻ hay thông tin đăng nhập ngân hàng của bạn.
      </p>

      <h2>4. Huỷ và hoàn tiền</h2>
      <p>Theo <Link href="/chinh-sach-huy">Chính sách huỷ & hoàn tiền</Link>.</p>

      <h2>5. Trách nhiệm khi tham gia tour</h2>
      <ul>
        <li>Có mặt đúng giờ, mang giấy tờ tuỳ thân và xuất trình vé (mã QR) cho hướng dẫn viên.</li>
        <li>Tuân thủ hướng dẫn an toàn và quy định tại điểm tham quan.</li>
        <li>Thông báo trước khi đặt về tình trạng sức khoẻ hoặc nhu cầu đặc biệt (ăn chay, dị ứng, hỗ trợ di chuyển...) qua mục ghi chú.</li>
      </ul>

      <h2>6. Đánh giá</h2>
      <p>Chỉ khách đã đi tour mới được đánh giá. Đánh giá chứa nội dung quảng cáo, xúc phạm hoặc sai sự thật có thể bị ẩn.</p>

      <h2>7. Thay đổi điều khoản</h2>
      <p>Điều khoản có thể được cập nhật; phiên bản mới có hiệu lực từ ngày đăng. Đơn đã đặt áp dụng điều khoản tại thời điểm đặt.</p>

      <h2>8. Liên hệ & giải quyết tranh chấp</h2>
      <p>
        Mọi khiếu nại xin gửi về {SITE.supportEmail} hoặc hotline {SITE.hotline}. Tranh chấp được ưu tiên giải quyết bằng thương lượng; nếu không thành,
        sẽ giải quyết theo pháp luật Việt Nam.
      </p>
    </>
  );
}
