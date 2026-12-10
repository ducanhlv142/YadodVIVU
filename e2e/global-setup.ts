import { execSync } from "node:child_process";

/** Đưa database về dữ liệu mẫu trước mỗi lần chạy E2E (migrate đã chạy cùng lệnh khởi động server). */
export default function globalSetup() {
  if (process.env.NODE_ENV === "production") throw new Error("Không chạy E2E trên production");
  const opts = { stdio: "inherit" as const, env: process.env };
  execSync("npm run db:seed", opts);
}
