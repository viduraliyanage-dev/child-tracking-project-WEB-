import { AccessError, apiError, requireStaff } from "@/lib/staff-auth";
import { classroomPeriod, feeValues } from "@/lib/classroom";
import { studentRecords } from "@/lib/records";
export const runtime = "nodejs";
export async function GET(request: Request) {
  try {
    const { adminDb } = await requireStaff(request);
    const search = new URL(request.url).searchParams;
    const { date, month } = classroomPeriod(search.get("date") || "", search.get("month") || "");
    const [students, fees, attendance] = await Promise.all([adminDb.ref("students").get(), adminDb.ref(`studentFees/${month}`).get(), adminDb.ref(`studentAttendance/${date}`).get()]);
    // Only the contact and classroom fields needed by teachers leave the server.
    return Response.json({ students: studentRecords(students.val()).map(s => ({ key: s.firebaseKey, id: s.id, name: s.name, className: s.className, parentName: s.parentName, parentEmail: s.parentEmail, phone: s.phone })), fees: fees.val() || {}, attendance: attendance.val() || {} });
  } catch (error) { return apiError(error); }
}
export async function POST(request: Request) {
  try {
    const { adminDb, uid } = await requireStaff(request);
    const body = await request.json();
    const { date, month } = classroomPeriod(String(body.date || ""), String(body.month || ""));
    const key = typeof body.studentKey === "string" ? body.studentKey : "";
    if (!key || key.length > 768 || /[.#$\[\]\/\u0000-\u001f\u007f]/.test(key)) throw new AccessError("Invalid student.", 400);
    if (!(await adminDb.ref(`students/${key}`).get()).exists()) throw new AccessError("Student no longer exists.", 404);
    const audit = { updatedAt: Date.now(), updatedBy: uid };
    if (body.action === "attendance") {
      if (!["present", "absent", "late"].includes(body.status)) throw new AccessError("Choose an attendance status.", 400);
      await adminDb.ref(`studentAttendance/${date}/${key}`).set({ status: body.status, ...audit });
    } else if (body.action === "fee") {
      await adminDb.ref(`studentFees/${month}/${key}`).set({ ...feeValues(body), ...audit });
    } else throw new AccessError("Invalid action.", 400);
    return Response.json({ ok: true });
  } catch (error) { return apiError(error); }
}
