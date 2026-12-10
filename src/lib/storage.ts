import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { env } from "@/lib/env";
import { AppError } from "@/lib/errors";

/**
 * Lưu ảnh upload.
 * - local      : ghi vào UPLOAD_DIR, phục vụ qua /api/uploads/... (dev / VPS có ổ đĩa)
 * - cloudinary : upload lên Cloudinary (dùng khi deploy Vercel, vì ổ đĩa ở đó không lưu lâu dài)
 */

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

type ImageKind = { ext: "jpg" | "png" | "webp" | "avif"; mime: string };

/** Nhận diện ảnh theo magic bytes — không tin đuôi file hay MIME do client gửi. */
export function sniffImage(buf: Uint8Array): ImageKind | null {
  const at = (i: number, ...bytes: number[]) => bytes.every((b, k) => buf[i + k] === b);
  const ascii = (i: number, s: string) => at(i, ...[...s].map((c) => c.charCodeAt(0)));
  if (at(0, 0xff, 0xd8, 0xff)) return { ext: "jpg", mime: "image/jpeg" };
  if (at(0, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return { ext: "png", mime: "image/png" };
  if (ascii(0, "RIFF") && ascii(8, "WEBP")) return { ext: "webp", mime: "image/webp" };
  if (ascii(4, "ftyp") && (ascii(8, "avif") || ascii(8, "avis"))) return { ext: "avif", mime: "image/avif" };
  return null;
}

export const MIME_BY_EXT: Record<string, string> = {
  jpg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  avif: "image/avif",
};

export function uploadDir() {
  // turbopackIgnore: thư mục upload nằm ngoài source, không cần trace khi build
  return path.resolve(/*turbopackIgnore: true*/ process.cwd(), env().UPLOAD_DIR);
}

/** Chữ ký Cloudinary: sha1 của các tham số đã sắp xếp + api_secret. */
export function cloudinarySignature(params: Record<string, string | number>, apiSecret: string) {
  const toSign = Object.keys(params)
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join("&");
  return createHash("sha1").update(toSign + apiSecret).digest("hex");
}

async function saveLocal(bytes: Uint8Array, kind: ImageKind): Promise<string> {
  const now = new Date();
  const sub = `${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
  const dir = path.join(/*turbopackIgnore: true*/ uploadDir(), sub);
  await mkdir(dir, { recursive: true });
  const name = `${randomUUID()}.${kind.ext}`;
  await writeFile(path.join(/*turbopackIgnore: true*/ dir, name), bytes);
  return `/api/uploads/${sub}/${name}`;
}

async function saveCloudinary(bytes: Uint8Array, kind: ImageKind): Promise<string> {
  const e = env();
  const timestamp = Math.floor(Date.now() / 1000);
  const params = { folder: e.CLOUDINARY_FOLDER, timestamp };
  const form = new FormData();
  form.set("file", new Blob([bytes as BlobPart], { type: kind.mime }));
  form.set("api_key", e.CLOUDINARY_API_KEY!);
  form.set("timestamp", String(timestamp));
  form.set("folder", e.CLOUDINARY_FOLDER);
  form.set("signature", cloudinarySignature(params, e.CLOUDINARY_API_SECRET!));

  const res = await fetch(`https://api.cloudinary.com/v1_1/${e.CLOUDINARY_CLOUD_NAME}/image/upload`, {
    method: "POST",
    body: form,
  });
  const json = (await res.json()) as { secure_url?: string; error?: { message: string } };
  if (!res.ok || !json.secure_url) {
    throw new AppError("VALIDATION", `Upload Cloudinary thất bại: ${json.error?.message ?? res.status}`);
  }
  return json.secure_url;
}

/** Kiểm tra và lưu một file ảnh, trả về URL công khai. */
export async function saveImage(file: File): Promise<string> {
  if (!file || file.size === 0) throw new AppError("VALIDATION", "Chưa chọn ảnh");
  if (file.size > MAX_IMAGE_BYTES) throw new AppError("VALIDATION", "Ảnh tối đa 5MB");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const kind = sniffImage(bytes);
  if (!kind) throw new AppError("VALIDATION", "Chỉ nhận ảnh JPG, PNG, WEBP hoặc AVIF");
  return env().STORAGE_DRIVER === "cloudinary" ? saveCloudinary(bytes, kind) : saveLocal(bytes, kind);
}

/** Đọc file local cho route /api/uploads — chống path traversal. */
export async function readLocalUpload(segments: string[]) {
  const rel = segments.join("/");
  if (!/^\d{4}\/\d{2}\/[0-9a-f-]{36}\.(jpg|png|webp|avif)$/.test(rel)) return null;
  const base = uploadDir();
  const full = path.resolve(/*turbopackIgnore: true*/ base, rel);
  if (!full.startsWith(base + path.sep)) return null;
  try {
    return { bytes: await readFile(full), mime: MIME_BY_EXT[rel.split(".").pop()!] };
  } catch {
    return null;
  }
}
