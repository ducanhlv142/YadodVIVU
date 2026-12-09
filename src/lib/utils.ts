import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const dateFmt = new Intl.DateTimeFormat("vi-VN", { weekday: "short", day: "2-digit", month: "2-digit", year: "numeric" });
const dateTimeFmt = new Intl.DateTimeFormat("vi-VN", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Ho_Chi_Minh",
});

/** "2026-12-24" → "Th 5, 24/12/2026" */
export function formatDate(isoDate: string) {
  return dateFmt.format(new Date(`${isoDate}T00:00:00`));
}

export function formatDateTime(d: Date) {
  return dateTimeFmt.format(d);
}
