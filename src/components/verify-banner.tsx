import { resendVerificationAction } from "@/app/actions";
import { currentUser } from "@/lib/session";
import { ActionForm, Submit } from "./form";

/** Nhắc người dùng chưa xác minh email (chưa đặt tour được). */
export async function VerifyBanner() {
  const user = await currentUser();
  if (!user || user.emailVerified) return null;
  return (
    <div className="border-b border-sky-200 bg-sky-50">
      <ActionForm action={resendVerificationAction} className="container-page flex flex-wrap items-center justify-between gap-2 py-2 text-sm text-sky-900">
        <span>
          📧 Kiểm tra hộp thư <b>{user.email}</b> và bấm link xác minh để có thể đặt tour.
        </span>
        <Submit variant="secondary" className="px-3 py-1 text-xs">Gửi lại email xác minh</Submit>
      </ActionForm>
    </div>
  );
}
