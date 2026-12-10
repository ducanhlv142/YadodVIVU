import Link from "next/link";
import { changePasswordAction, updateProfileAction } from "@/app/actions";
import { ActionForm, Field, Submit } from "@/components/form";
import { Badge, Card } from "@/components/ui";
import { requireUser } from "@/lib/session";

export const metadata = { title: "Tài khoản" };

export default async function AccountPage() {
  const user = await requireUser("/account");

  return (
    <div className="container-page max-w-2xl py-10">
      <h1 className="text-3xl font-extrabold">Tài khoản</h1>
      <p className="mt-1 text-sm text-ink/60">
        {user.email} {user.role === "admin" && <Badge tone="blue">Admin</Badge>}
      </p>

      <Card className="mt-6">
        <h2 className="mb-4 font-bold">Thông tin cá nhân</h2>
        <ActionForm action={updateProfileAction} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Họ tên" name="name" defaultValue={user.name} autoComplete="name" required />
            <Field label="Số điện thoại" name="phone" defaultValue={user.phone ?? ""} autoComplete="tel" placeholder="0905..." />
          </div>
          <p className="text-xs text-ink/50">Email đăng nhập không đổi được.</p>
          <Submit>Lưu thông tin</Submit>
        </ActionForm>
      </Card>

      <Card className="mt-6">
        <h2 className="font-bold">{user.hasPassword ? "Đổi mật khẩu" : "Đặt mật khẩu"}</h2>
        <p className="mb-4 text-sm text-ink/60">
          {user.hasPassword
            ? "Sau khi đổi, mọi thiết bị đang đăng nhập sẽ bị đăng xuất."
            : "Tài khoản đang đăng nhập bằng Google. Đặt mật khẩu để đăng nhập được bằng email."}
        </p>
        <ActionForm action={changePasswordAction} className="space-y-4">
          {user.hasPassword && <Field label="Mật khẩu hiện tại" name="currentPassword" type="password" autoComplete="current-password" required />}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Mật khẩu mới" name="password" type="password" autoComplete="new-password" required />
            <Field label="Nhập lại mật khẩu mới" name="confirmPassword" type="password" autoComplete="new-password" required />
          </div>
          <Submit>{user.hasPassword ? "Đổi mật khẩu" : "Đặt mật khẩu"}</Submit>
        </ActionForm>
      </Card>

      <p className="mt-6 text-sm">
        <Link href="/bookings" className="font-semibold text-brand-700">Xem đơn của tôi →</Link>
      </p>
    </div>
  );
}
