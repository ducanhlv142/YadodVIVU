import { z } from "zod";

const providerList = z
  .string()
  .default("mock")
  .transform((s) =>
    s
      .split(",")
      .map((p) => p.trim())
      .filter(Boolean),
  )
  .pipe(z.array(z.enum(["mock", "vnpay", "sepay"])).min(1));

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATABASE_URL: z.string().min(1),
  APP_URL: z.string().url().default("http://localhost:3000"),
  AUTH_SECRET: z.string().min(1),
  CRON_SECRET: z.string().optional(),

  PAYMENT_MODE: z.enum(["mock", "sandbox", "production"]).default("mock"),
  PAYMENT_PROVIDERS: providerList,
  BOOKING_HOLD_MINUTES: z.coerce.number().int().min(1).max(120).default(15),

  VNPAY_TMN_CODE: z.string().optional(),
  VNPAY_HASH_SECRET: z.string().optional(),
  VNPAY_PAYMENT_URL: z.string().url().default("https://sandbox.vnpayment.vn/paymentv2/vpcpay.html"),

  SEPAY_WEBHOOK_API_KEY: z.string().optional(),
  SEPAY_BANK_CODE: z.string().optional(),
  SEPAY_ACCOUNT_NUMBER: z.string().optional(),
  SEPAY_ACCOUNT_NAME: z.string().optional(),
  SEPAY_PAYMENT_PREFIX: z.string().default("YDV"),

  STORAGE_DRIVER: z.enum(["local", "cloudinary"]).default("local"),
  UPLOAD_DIR: z.string().default("./uploads"),
  CLOUDINARY_CLOUD_NAME: z.string().optional(),
  CLOUDINARY_API_KEY: z.string().optional(),
  CLOUDINARY_API_SECRET: z.string().optional(),
  CLOUDINARY_FOLDER: z.string().default("yadodvivu"),

  EMAIL_DRIVER: z.enum(["console", "resend"]).default("console"),
  EMAIL_FROM: z.string().default("YadodVIVU <onboarding@resend.dev>"),
  RESEND_API_KEY: z.string().optional(),

  AUTH_GOOGLE_ID: z.string().optional(),
  AUTH_GOOGLE_SECRET: z.string().optional(),
});

export type Env = z.infer<typeof schema>;

/**
 * Chặn cấu hình nguy hiểm trước khi app chạy:
 * - production phải có key thật, không được bật cổng mock
 * - không trỏ cổng sandbox khi đang ở chế độ production và ngược lại
 */
export function assertSafePaymentConfig(env: Env) {
  const errors: string[] = [];
  const mode = env.PAYMENT_MODE;
  const providers = env.PAYMENT_PROVIDERS;

  if (mode === "mock" && providers.some((p) => p !== "mock")) {
    errors.push("PAYMENT_MODE=mock chỉ được bật PAYMENT_PROVIDERS=mock");
  }
  if (mode !== "mock" && providers.includes("mock")) {
    errors.push(`PAYMENT_MODE=${mode} không được bật cổng mock`);
  }
  if (mode === "production" && env.NODE_ENV !== "production") {
    errors.push("PAYMENT_MODE=production chỉ được dùng khi NODE_ENV=production (server deploy)");
  }
  if (providers.includes("vnpay")) {
    if (!env.VNPAY_TMN_CODE || !env.VNPAY_HASH_SECRET) errors.push("Thiếu VNPAY_TMN_CODE / VNPAY_HASH_SECRET");
    const isSandboxUrl = env.VNPAY_PAYMENT_URL.includes("sandbox");
    if (mode === "production" && isSandboxUrl) errors.push("Đang production nhưng VNPAY_PAYMENT_URL là sandbox");
    if (mode === "sandbox" && !isSandboxUrl) errors.push("Đang sandbox nhưng VNPAY_PAYMENT_URL là cổng thật");
  }
  if (providers.includes("sepay")) {
    for (const k of ["SEPAY_WEBHOOK_API_KEY", "SEPAY_BANK_CODE", "SEPAY_ACCOUNT_NUMBER"] as const) {
      if (!env[k]) errors.push(`Thiếu ${k}`);
    }
  }
  if (mode === "production" && (env.AUTH_SECRET === "change-me" || env.AUTH_SECRET.length < 32)) {
    errors.push("AUTH_SECRET quá yếu cho production");
  }

  if (env.STORAGE_DRIVER === "cloudinary") {
    for (const k of ["CLOUDINARY_CLOUD_NAME", "CLOUDINARY_API_KEY", "CLOUDINARY_API_SECRET"] as const) {
      if (!env[k]) errors.push(`Thiếu ${k}`);
    }
  }
  if (env.EMAIL_DRIVER === "resend" && !env.RESEND_API_KEY) errors.push("Thiếu RESEND_API_KEY");
  if (mode === "production" && env.EMAIL_DRIVER === "console") {
    errors.push("Production phải gửi email thật — đặt EMAIL_DRIVER=resend");
  }
  if (Boolean(env.AUTH_GOOGLE_ID) !== Boolean(env.AUTH_GOOGLE_SECRET)) {
    errors.push("Cần cả AUTH_GOOGLE_ID và AUTH_GOOGLE_SECRET để bật đăng nhập Google");
  }
  if (env.STORAGE_DRIVER === "local" && process.env.VERCEL) {
    errors.push("Vercel không lưu file lâu dài — đặt STORAGE_DRIVER=cloudinary");
  }

  if (errors.length) {
    throw new Error(`Cấu hình không hợp lệ:\n- ${errors.join("\n- ")}`);
  }
}

let cached: Env | undefined;

export function env(): Env {
  if (cached) return cached;
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    throw new Error(`Biến môi trường không hợp lệ:\n${z.prettifyError(parsed.error)}`);
  }
  assertSafePaymentConfig(parsed.data);
  cached = parsed.data;
  return cached;
}

/** Chỉ dùng trong test. */
export function resetEnvCache() {
  cached = undefined;
}
