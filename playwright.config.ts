import { defineConfig, devices } from "@playwright/test";

/**
 * E2E: chạy trên bản build production (`next start`) với cổng thanh toán mock.
 * Trước khi chạy, global-setup sẽ migrate + seed lại DATABASE_URL — đừng trỏ vào DB có dữ liệu thật.
 *
 *   npm run build && npm run test:e2e
 *
 * Dùng Chrome có sẵn trên máy thay vì tải Chromium: đặt PW_CHROME_PATH=/đường/dẫn/chrome
 */
const PORT = Number(process.env.E2E_PORT ?? 3100);
const BASE_URL = `http://localhost:${PORT}`;

export default defineConfig({
  testDir: "./e2e",
  globalSetup: "./e2e/global-setup.ts",
  // Các test dùng chung 1 database → chạy tuần tự
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: BASE_URL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    locale: "vi-VN",
    timezoneId: "Asia/Ho_Chi_Minh",
  },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        launchOptions: process.env.PW_CHROME_PATH ? { executablePath: process.env.PW_CHROME_PATH } : {},
      },
    },
  ],
  webServer: {
    // migrate trước để server khởi động trên schema mới nhất (global-setup chạy SAU khi server sẵn sàng)
    command: `npm run db:migrate && npx next start -p ${PORT}`,
    url: BASE_URL,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
    env: {
      APP_URL: BASE_URL,
      PAYMENT_MODE: "mock",
      PAYMENT_PROVIDERS: "mock",
      EMAIL_DRIVER: "console",
      STORAGE_DRIVER: "local",
      UPLOAD_DIR: "./test-results/uploads",
    },
  },
});
