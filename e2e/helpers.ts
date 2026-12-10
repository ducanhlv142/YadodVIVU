import { expect, type Page } from "@playwright/test";

export const ADMIN = { email: "admin@yadodvivu.local", password: "Admin@123" };
export const CUSTOMER = { email: "customer@yadodvivu.local", password: "Customer@123" };

export async function login(page: Page, who: { email: string; password: string }, callbackUrl = "/") {
  await page.goto(`/login?callbackUrl=${encodeURIComponent(callbackUrl)}`);
  await page.locator("#email").fill(who.email);
  await page.locator("#password").fill(who.password);
  await page.locator("form").getByRole("button", { name: "Đăng nhập" }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));
}

/** Ngày YYYY-MM-DD theo giờ Việt Nam, cách hôm nay n ngày. */
export function vnDate(daysFromToday: number) {
  return new Date(Date.now() + 7 * 3600e3 + daysFromToday * 86_400_000).toISOString().slice(0, 10);
}

/** Ảnh PNG 1×1 hợp lệ để test upload. */
export const PNG_1PX = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
  "base64",
);

/** Đọc email mới nhất có tiêu đề chứa `subject` từ trang Nhật ký email (cần đăng nhập admin). */
export async function latestEmailSubject(admin: Page, subject: string) {
  await admin.goto("/admin/emails");
  const item = admin.getByRole("link").filter({ hasText: subject }).first();
  await expect(item).toBeVisible();
  return (await item.innerText()).split("\n").find((l) => l.includes(subject))!;
}
