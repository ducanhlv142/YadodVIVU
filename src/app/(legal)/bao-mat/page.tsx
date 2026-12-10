import { SITE } from "@/lib/site";

export const metadata = { title: "Chính sách bảo mật" };

export default function PrivacyPage() {
  return (
    <>
      <h1>Chính sách bảo mật</h1>
      <p>{SITE.company} ({SITE.brand}) tôn trọng và bảo vệ dữ liệu cá nhân của bạn theo pháp luật Việt Nam về bảo vệ dữ liệu cá nhân.</p>

      <h2>1. Dữ liệu chúng tôi thu thập</h2>
      <ul>
        <li><b>Tài khoản:</b> họ tên, email, số điện thoại (nếu có), mật khẩu (chỉ lưu dạng mã hoá một chiều).</li>
        <li><b>Đặt tour:</b> thông tin liên hệ, điểm đón, ghi chú, số khách, lịch sử đơn và đánh giá.</li>
        <li><b>Thanh toán:</b> số tiền, mã giao dịch và trạng thái do cổng thanh toán trả về. Chúng tôi <b>không</b> lưu số thẻ hay thông tin đăng nhập ngân hàng.</li>
        <li><b>Kỹ thuật:</b> địa chỉ IP và thời điểm truy cập, dùng để chống gian lận và chống dò mật khẩu.</li>
      </ul>

      <h2>2. Mục đích sử dụng</h2>
      <ul>
        <li>Xử lý đặt tour, thanh toán, xuất vé, check-in và hoàn tiền.</li>
        <li>Gửi email giao dịch: xác minh tài khoản, vé điện tử, thông báo huỷ/hoàn tiền, mã khôi phục mật khẩu, lời mời đánh giá sau chuyến đi.</li>
        <li>Bảo vệ tài khoản và hệ thống.</li>
      </ul>
      <p>Chúng tôi không bán dữ liệu cá nhân và không gửi email quảng cáo khi chưa có sự đồng ý của bạn.</p>

      <h2>3. Chia sẻ dữ liệu</h2>
      <p>Dữ liệu chỉ được chia sẻ ở mức cần thiết với:</p>
      <ul>
        <li>Đối tác cung cấp dịch vụ trong tour (khách sạn, nhà xe, hướng dẫn viên) — tên và số điện thoại người liên hệ, số khách.</li>
        <li>Cổng thanh toán / ngân hàng — để xử lý giao dịch.</li>
        <li>Nhà cung cấp hạ tầng (máy chủ, gửi email, lưu ảnh) — theo hợp đồng bảo mật.</li>
        <li>Cơ quan nhà nước có thẩm quyền khi pháp luật yêu cầu.</li>
      </ul>

      <h2>4. Lưu trữ và bảo vệ</h2>
      <ul>
        <li>Kết nối được mã hoá (HTTPS); mật khẩu và mã khôi phục chỉ lưu dạng băm.</li>
        <li>Dữ liệu đơn hàng được lưu trong thời gian cần cho kế toán, thuế và giải quyết khiếu nại theo quy định.</li>
        <li>Cookie chỉ dùng để duy trì phiên đăng nhập, không dùng cookie quảng cáo.</li>
      </ul>

      <h2>5. Quyền của bạn</h2>
      <ul>
        <li>Xem và sửa thông tin cá nhân trong trang <b>Tài khoản</b>.</li>
        <li>Yêu cầu cung cấp bản sao, xoá tài khoản hoặc rút lại đồng ý bằng cách liên hệ {SITE.supportEmail}. Dữ liệu đơn hàng bắt buộc lưu theo luật sẽ được giữ lại nhưng không dùng cho mục đích khác.</li>
      </ul>
    </>
  );
}
