export type AppErrorCode =
  | "NOT_FOUND"
  | "FORBIDDEN"
  | "UNAUTHENTICATED"
  | "VALIDATION"
  | "SOLD_OUT"
  | "DEPARTURE_UNAVAILABLE"
  | "VOUCHER_INVALID"
  | "BOOKING_NOT_PAYABLE"
  | "PROVIDER_DISABLED"
  | "INVALID_SIGNATURE"
  | "AMOUNT_MISMATCH"
  | "EMAIL_UNVERIFIED";

/** Lỗi nghiệp vụ — message an toàn để hiển thị cho người dùng. */
export class AppError extends Error {
  constructor(
    public code: AppErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "AppError";
  }
}

export function isAppError(e: unknown): e is AppError {
  return e instanceof AppError;
}
