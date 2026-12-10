import { expect, test } from "@playwright/test";
import { ADMIN, CUSTOMER, login, PNG_1PX, vnDate } from "./helpers";

test("admin tạo tour từ đầu → khách đặt được → hướng dẫn viên check-in bằng QR", async ({ page, browser }) => {
  await login(page, ADMIN, "/admin");

  // Điểm đến + khách sạn
  await page.goto("/admin/destinations");
  const addDest = page.locator("form").filter({ hasText: "+ Thêm điểm đến" });
  await addDest.locator("input[name=name]").fill("Đà Lạt");
  await addDest.locator("input[type=file]").setInputFiles({ name: "x.php.jpg", mimeType: "image/jpeg", buffer: Buffer.from("<?php echo 1;") });
  await expect(page.getByText("Chỉ nhận ảnh JPG")).toBeVisible();
  await addDest.getByRole("button", { name: "+ Thêm điểm đến" }).click();
  await expect(page.locator("summary").filter({ hasText: "Đà Lạt" })).toBeVisible();
  const card = page.locator("div.rounded-2xl").filter({ has: page.locator("summary", { hasText: "Đà Lạt" }) });
  await card.getByPlaceholder("Tên khách sạn").fill("Đồi Thông Retreat");
  await card.getByRole("button", { name: "+ Thêm", exact: true }).click();
  await expect(card.locator("input[value='Đồi Thông Retreat']")).toBeVisible();

  // Tour nháp
  await page.goto("/admin/tours/new");
  await page.locator("input[name=title]").fill("Đà Lạt săn mây 3 ngày 2 đêm");
  await page.locator("input[name=summary]").fill("Săn mây Cầu Đất, đồi chè, hồ Tuyền Lâm");
  await page.locator("textarea[name=description]").fill("Hành trình 3 ngày khám phá Đà Lạt: săn mây, cà phê đồi chè, chợ đêm.");
  await page.locator("select[name=category]").selectOption("mountain");
  await page.locator("select[name=destinationId]").selectOption({ label: "Đà Lạt" });
  await page.locator("select[name=hotelId]").selectOption({ label: "Đồi Thông Retreat" });
  await page.locator("input[type=file]").setInputFiles({ name: "cover.png", mimeType: "image/png", buffer: PNG_1PX });
  await expect(page.locator("img[src^='/api/uploads/']")).toBeVisible();
  await page.getByRole("button", { name: "Tạo tour" }).click();
  await page.waitForURL(/\/admin\/tours\/[0-9a-f-]{36}\?created=1/);

  // Chưa có lịch trình thì không đăng được
  await page.locator("input[name=isPublished]").check();
  await page.getByRole("button", { name: "Lưu thay đổi" }).click();
  await expect(page.getByText("Thêm lịch trình trước khi đăng tour")).toBeVisible();

  // Lịch trình + lịch khởi hành
  await page.getByPlaceholder("Tiêu đề ngày 1").fill("Đón khách – chợ đêm");
  await page.getByPlaceholder("Hoạt động trong ngày...").first().fill("Nhận phòng, dạo hồ Xuân Hương");
  await page.getByRole("button", { name: "Lưu lịch trình" }).click();
  await expect(page.getByText("Đã lưu lịch trình")).toBeVisible();
  const addDep = page.locator("form").filter({ has: page.locator("input[name=startDate]") });
  await addDep.locator("input[name=startDate]").fill(vnDate(0 + 14));
  await addDep.locator("input[name=pricePerPerson]").fill("2.590.000");
  await addDep.locator("input[name=capacity]").fill("12");
  await addDep.getByRole("button", { name: "+ Thêm", exact: true }).click();
  await expect(page.getByText("Đã thêm lịch khởi hành")).toBeVisible();

  // Đăng
  await page.reload();
  await page.locator("input[name=isPublished]").check();
  await page.getByRole("button", { name: "Lưu thay đổi" }).click();
  await expect(page.getByText("Đã lưu").first()).toBeVisible();

  // Khách đặt + trả
  const c = await (await browser.newContext()).newPage();
  await login(c, CUSTOMER, "/tours");
  await c.getByRole("link", { name: /Đà Lạt săn mây/ }).click();
  await c.getByRole("link", { name: "Đặt ngay" }).click();
  await c.locator("#contactPhone").fill("0905123456");
  await c.getByRole("button", { name: /Giữ chỗ/ }).click();
  await c.waitForURL(/\/bookings\/YDV/);
  await c.getByRole("button", { name: "Thanh toán" }).click();
  await c.getByRole("button", { name: /Thành công/ }).click();
  await c.waitForURL(/payment=confirmed/);
  const ticket = (await c.getByText(/^TK-[A-Z0-9]{10}$/).innerText()).trim();

  // Hướng dẫn viên (chưa đăng nhập) quét QR → login → về đúng trang check-in
  const guide = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  await guide.goto(`/admin/checkin/${ticket}`);
  await expect(guide).toHaveURL(/\/login\?callbackUrl=%2Fadmin%2Fcheckin/);
  await guide.locator("#email").fill(ADMIN.email);
  await guide.locator("#password").fill(ADMIN.password);
  await guide.locator("form").getByRole("button", { name: "Đăng nhập" }).click();
  await guide.waitForURL(new RegExp(`/admin/checkin/${ticket}$`));
  await guide.getByRole("button", { name: "Xác nhận khách đã có mặt" }).click();
  await expect(guide.getByText(/Đã check-in lúc/)).toBeVisible();
  await expect(guide.getByRole("button", { name: "Xác nhận khách đã có mặt" })).toHaveCount(0);
  expect(await guide.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);

  // Bão → admin huỷ cả ngày khởi hành, khách đã trả được hoàn 100%
  await page.goto(page.url().split("?")[0]);
  page.once("dialog", (d) => d.accept());
  await page.getByText("Huỷ lịch này & hoàn tiền cho khách…").click();
  await page.locator("input[name=reason]").fill("Bão số 5, đèo Prenn tạm đóng");
  await page.getByRole("button", { name: "Huỷ lịch & hoàn 100%" }).click();
  await expect(page.locator("select[name=status]").first()).toHaveValue("cancelled");
  await c.reload();
  await expect(c.getByText("Chờ hoàn tiền").first()).toBeVisible();
});

test("trang chính sách mở được từ chân trang", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("contentinfo").getByRole("link", { name: "Huỷ & hoàn tiền" }).click();
  await expect(page.getByRole("heading", { name: "Chính sách huỷ & hoàn tiền" })).toBeVisible();
  await expect(page.getByText("100% số tiền đã thanh toán").first()).toBeVisible();
  for (const url of ["/dieu-khoan", "/bao-mat"]) expect((await page.goto(url))?.status()).toBe(200);
});

test("khách thường không vào được trang quản trị", async ({ page }) => {
  await login(page, CUSTOMER, "/");
  await page.goto("/admin");
  await expect(page).toHaveURL("/");
  const res = await page.request.get("/admin/bookings/export");
  expect(res.status()).toBe(403);
});
