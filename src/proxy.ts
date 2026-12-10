import { NextResponse, type NextRequest } from "next/server";

/**
 * Chưa đăng nhập mà vào trang cần đăng nhập → chuyển sang /login kèm đúng link đang mở
 * (ví dụ hướng dẫn viên quét QR check-in trên điện thoại). Đây chỉ là tiện ích điều hướng:
 * quyền thật vẫn được kiểm tra trong từng trang/action bằng requireUser/requireAdmin.
 */
const SESSION_COOKIES = ["authjs.session-token", "__Secure-authjs.session-token"];

export function proxy(req: NextRequest) {
  const hasSession = SESSION_COOKIES.some((n) => req.cookies.has(n));
  if (hasSession) return NextResponse.next();
  const url = new URL("/login", req.url);
  url.searchParams.set("callbackUrl", req.nextUrl.pathname + req.nextUrl.search);
  return NextResponse.redirect(url);
}

export const config = { matcher: ["/admin/:path*", "/bookings/:path*", "/book/:path*", "/account/:path*", "/wishlist"] };
