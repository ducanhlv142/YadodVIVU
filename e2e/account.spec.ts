import { expect, test } from "@playwright/test";
import { ADMIN, latestEmailSubject, login } from "./helpers";

// User riêng cho file này để không đổi mật khẩu của tài khoản mẫu mà các test khác dùng
const USER = { name: "Lê Thử Nghiệm", email: `e2e-${Date.now()}@example.com`, password: "First@Pass1" };

test.describe.configure({ mode: "serial" });

test("đăng ký tài khoản mới", async ({ page }) => {
  await page.goto("/register");
  await page.locator("input[name=name]").fill(USER.name);
  await page.locator("input[name=email]").fill(USER.email);
  await page.locator("input[name=password]").fill(USER.password);
  await page.locator("input[name=confirmPassword]").fill(USER.password);
  await page.getByRole("button", { name: "Tạo tài khoản" }).click();
  await page.waitForURL("/");
  await expect(page.getByRole("link", { name: "Tài khoản" })).toBeVisible();
});

test("quên mật khẩu bằng mã OTP qua email", async ({ page, browser }) => {
  await page.goto("/login");
  await page.getByRole("link", { name: "Quên mật khẩu?" }).click();
  await page.waitForURL("**/forgot-password");
  await page.locator("input[name=email]").fill(USER.email);
  await page.getByRole("button", { name: "Gửi mã" }).click();
  await page.waitForURL((u) => u.pathname === "/reset-password" && u.searchParams.get("sent") === "1");

  const admin = await (await browser.newContext()).newPage();
  await login(admin, ADMIN, "/admin");
  const code = (await latestEmailSubject(admin, "Mã khôi phục")).match(/(\d{6})$/)![1];

  const submit = async (c: string) => {
    await page.locator("input[name=code]").fill(c);
    await page.locator("input[name=password]").fill("Second@Pass2");
    await page.locator("input[name=confirmPassword]").fill("Second@Pass2");
    await page.getByRole("button", { name: "Đặt lại mật khẩu" }).click();
  };
  await submit(code === "000000" ? "111111" : "000000");
  await expect(page.getByText("còn 4 lần thử")).toBeVisible();
  await submit(code);
  await page.waitForURL((u) => u.searchParams.get("reset") === "1");
  USER.password = "Second@Pass2";
  await login(page, USER, "/account");
  await expect(page.getByRole("heading", { name: "Tài khoản" })).toBeVisible();
});

test("đổi mật khẩu → mọi thiết bị khác bị đăng xuất", async ({ page, browser }) => {
  const other = await (await browser.newContext()).newPage();
  await login(other, USER, "/bookings");

  await login(page, USER, "/account");
  await page.locator("input[name=currentPassword]").fill(USER.password);
  await page.locator("input[name=password]").fill("Third@Pass3");
  await page.locator("input[name=confirmPassword]").fill("Third@Pass3");
  await page.getByRole("button", { name: "Đổi mật khẩu" }).click();
  await page.waitForURL((u) => u.searchParams.get("changed") === "1");

  await other.goto("/bookings");
  await expect(other).toHaveURL(/\/login/);
});
