import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { resetEnvCache } from "@/lib/env";
import { cloudinarySignature, readLocalUpload, saveImage, sniffImage } from "@/lib/storage";

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
const JPG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0x10]);
const WEBP = new TextEncoder().encode("RIFF\0\0\0\0WEBPVP8 ");

let dir: string;
beforeAll(async () => {
  dir = await mkdtemp(path.join(os.tmpdir(), "ydv-upload-"));
  process.env.UPLOAD_DIR = dir;
  process.env.STORAGE_DRIVER = "local";
  resetEnvCache();
});
afterAll(async () => {
  await rm(dir, { recursive: true, force: true });
  delete process.env.UPLOAD_DIR;
  resetEnvCache();
});

describe("nhận diện ảnh theo magic bytes", () => {
  it("nhận đúng JPG/PNG/WEBP", () => {
    expect(sniffImage(JPG)?.ext).toBe("jpg");
    expect(sniffImage(PNG)?.ext).toBe("png");
    expect(sniffImage(WEBP)?.ext).toBe("webp");
  });
  it("từ chối file giả mạo đuôi ảnh", () => {
    expect(sniffImage(new TextEncoder().encode("<svg onload=alert(1)>"))).toBeNull();
    expect(sniffImage(new TextEncoder().encode("<?php system($_GET[c]); ?>"))).toBeNull();
  });
});

describe("lưu local", () => {
  it("lưu file và đọc lại được qua đường dẫn công khai", async () => {
    const url = await saveImage(new File([PNG], "anh.png", { type: "image/png" }));
    expect(url).toMatch(/^\/api\/uploads\/\d{4}\/\d{2}\/[0-9a-f-]{36}\.png$/);
    const file = await readLocalUpload(url.replace("/api/uploads/", "").split("/"));
    expect(file?.mime).toBe("image/png");
  });

  it("từ chối file không phải ảnh dù đặt tên .jpg", async () => {
    await expect(saveImage(new File(["hello"], "x.jpg", { type: "image/jpeg" }))).rejects.toThrow(/Chỉ nhận ảnh/);
  });

  it("chặn path traversal khi đọc", async () => {
    expect(await readLocalUpload(["..", "..", "etc", "passwd"])).toBeNull();
    expect(await readLocalUpload(["2026", "12", "../../.env"])).toBeNull();
  });
});

describe("Cloudinary", () => {
  it("chữ ký = sha1(tham số đã sắp xếp + secret)", () => {
    // Ví dụ trong tài liệu Cloudinary (Authenticated requests → Generating signatures)
    expect(
      cloudinarySignature({ eager: "w_400,h_300,c_pad|w_260,h_200,c_crop", public_id: "sample_image", timestamp: 1315060510 }, "abcd"),
    ).toBe("bfd09f95f331f558cbd1320e67aa8d488770583e");
  });
});
