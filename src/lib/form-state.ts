import { z } from "zod";
import { isAppError } from "./errors";

/** Kết quả trả về cho form dùng useActionState. */
export type FormState = { error?: string; ok?: string; fieldErrors?: Record<string, string[] | undefined> } | undefined;

/** Đổi lỗi thành thông báo an toàn cho người dùng; lỗi lạ chỉ log ở server. */
export function toFormState(e: unknown): FormState {
  if (e instanceof z.ZodError) return { error: "Vui lòng kiểm tra lại thông tin", fieldErrors: z.flattenError(e).fieldErrors };
  if (isAppError(e)) return { error: e.message };
  console.error(e);
  return { error: "Có lỗi xảy ra, vui lòng thử lại" };
}
