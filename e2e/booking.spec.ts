import { expect, test } from "@playwright/test";
import { ADMIN, CUSTOMER, latestEmailSubject, login } from "./helpers";

test("khách đặt tour, dùng voucher, thanh toán, nhận vé QR, huỷ và được hoàn tiền", async ({ page, browser }) => {
  await login(page, CUSTOMER, "/tours/phu-quoc-4n3d");

  // Chọn ngày khởi hành thứ 2 (ngày đầu chỉ có 4 chỗ)
  await page.getByRole("link", { name: "Đặt ngay" }).nth(1).click();
  await page.locator("#contactPhone").fill("0905123456");
  for (let i = 0; i < 5; i++) await page.getByRole("button", { name: "Thêm khách" }).click();
  await expect(page.getByText("Ưu đãi nhóm −10%")).toBeVisible();
  await page.locator("#voucherCode").fill("chaomung10");
  await page.getByRole("button", { name: /Giữ chỗ/ }).click();

  await page.waitForURL(/\/bookings\/YDV[A-Z0-9]{8}$/);
  // 5.990.000 × 6 = 35.940.000 → −10% nhóm → −500.000 voucher (chạm trần)
  await expect(page.locator("aside").getByText("31.846.000")).toBeVisible();
  await expect(page.getByText("Chờ thanh toán")).toBeVisible();

  await page.getByRole("button", { name: "Thanh toán" }).click();
  await page.waitForURL(/\/pay\/mock\//);
  await page.getByRole("button", { name: /Thành công/ }).click();
  await page.waitForURL(/payment=confirmed/);
  await expect(page.getByText("Thanh toán thành công")).toBeVisible();
  await expect(page.getByAltText(/QR vé TK-/)).toBeVisible();
  const ticket = (await page.getByText(/^TK-[A-Z0-9]{10}$/).innerText()).trim();

  // Admin thấy email vé đã gửi
  const adminPage = await (await browser.newContext()).newPage();
  await login(adminPage, ADMIN, "/admin");
  expect(await latestEmailSubject(adminPage, "Vé điện tử")).toContain("[YadodVIVU]");
  const qr = await adminPage.request.get(`/api/tickets/${ticket}/qr`);
  expect(qr.headers()["content-type"]).toBe("image/png");

  // Khách huỷ (còn > 7 ngày) → yêu cầu hoàn 100%
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: /Huỷ tour & yêu cầu hoàn tiền/ }).click();
  await expect(page.getByText("Chờ hoàn tiền").first()).toBeVisible();

  // Admin xác nhận đã hoàn đúng đơn này
  const code = page.url().split("/bookings/")[1].split("?")[0];
  await adminPage.goto("/admin");
  const row = adminPage.locator("li").filter({ hasText: code });
  await row.getByRole("button", { name: "Đã hoàn tiền xong" }).click();
  await expect(adminPage.locator("li").filter({ hasText: code }).getByRole("button", { name: "Đã hoàn tiền xong" })).toHaveCount(0);
  await page.reload();
  await expect(page.getByText("Đã hoàn tiền").first()).toBeVisible();
});

test("người khác không xem được đơn của khách", async ({ page, browser }) => {
  await login(page, CUSTOMER, "/tours/sa-pa-fansipan-3n2d");
  await page.getByRole("link", { name: "Đặt ngay" }).nth(1).click();
  await page.locator("#contactPhone").fill("0905123456");
  await page.getByRole("button", { name: /Giữ chỗ/ }).click();
  await page.waitForURL(/\/bookings\/YDV/);
  const url = page.url();

  // Admin (người khác) mở link đơn của khách → không thấy
  const other = await (await browser.newContext()).newPage();
  await login(other, ADMIN, "/");
  const res = await other.goto(url);
  expect(res?.status()).toBe(404);
});

test("lưu tour yêu thích", async ({ page }) => {
  await login(page, CUSTOMER, "/tours");
  const card = page.locator("div.group").filter({ hasText: "Hạ Long" }).first();
  await card.getByRole("button", { name: "Thêm vào yêu thích" }).click();
  await expect(card.getByRole("button", { name: "Bỏ khỏi yêu thích" })).toBeVisible();
  await page.goto("/wishlist");
  await expect(page.getByText("Hạ Long – Ngủ đêm trên du thuyền")).toBeVisible();
});
