import { AccessError } from "./staff-auth";
export function classroomPeriod(date: string, month: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw new AccessError("Choose a valid date and month.", 400);
  const parsed = new Date(`${date}T00:00:00Z`);
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) throw new AccessError("Choose a valid date.", 400);
  return { date, month };
}
export function feeValues(body: Record<string, unknown>) {
  const { due, paid } = body;
  if (typeof due !== "number" || typeof paid !== "number" || !Number.isFinite(due) || !Number.isFinite(paid) || due < 0 || paid < 0 || paid > due || due > 10000000 || Math.abs(due * 100 - Math.round(due * 100)) > 0.00001 || Math.abs(paid * 100 - Math.round(paid * 100)) > 0.00001) throw new AccessError("Enter valid fee amounts. Paid cannot exceed the amount due.", 400);
  return { due, paid, note: String(body.note || "").trim().slice(0, 500) };
}
