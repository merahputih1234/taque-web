import { getAppDayRange, getAppMonthRange, getAppWeekRange } from "@/lib/datetime";

export function formatRupiah(value: number | string): string {
  const number = typeof value === "string" ? Number.parseInt(value.replace(/\D/g, ""), 10) : value;
  if (!Number.isFinite(number)) return "Rp 0";
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(number);
}

export function parseRupiah(value: string): number {
  if (!value) return 0;
  const normalized = value.replace(/[^0-9,-]/g, "").replace(/\./g, "").replace(",", ".");
  const number = Number.parseFloat(normalized);
  return Number.isFinite(number) ? number : 0;
}

export type Period = "today" | "week" | "month" | "all";

export function getPeriodRange(period: Period, now = new Date()) {
  if (period === "all") return undefined;
  if (period === "today") {
    const { start, end } = getAppDayRange(now);
    return { gte: start, lt: end };
  }
  if (period === "week") {
    const { start, end } = getAppWeekRange(now);
    return { gte: start, lt: end };
  }
  if (period === "month") {
    const { start, end } = getAppMonthRange(now);
    return { gte: start, lt: end };
  }
  const { start, end } = getAppDayRange(now);
  return { gte: start, lt: end };
}
