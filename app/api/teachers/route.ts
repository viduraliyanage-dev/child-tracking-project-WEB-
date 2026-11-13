import { AccessError, apiError, requireStaff } from "@/lib/staff-auth";
import type { Teacher } from "@/lib/types";
export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const { adminDb } = await requireStaff(request, true);
    const records = (await adminDb.ref("teachers").get()).val() || {};
    const teachers: Teacher[] = Object.entries(records).map(([uid, value]) => {
      const row = value as Teacher;
      return { uid, name: String(row.name || ""), email: String(row.email || ""), phone: String(row.phone || ""), active: row.active === true };
    });
    return Response.json({ teachers });
  } catch (error) { return apiError(error); }
}

export async function POST(request: Request) {
  try {
    const { adminAuth, adminDb, uid: callerUid } = await requireStaff(request, true);
    const body = await request.json();
    const name = String(body.name || "").trim(), email = String(body.email || "").trim().toLowerCase(), phone = String(body.phone || "").trim();
    if (!name || name.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || phone.length > 40) throw new AccessError("Enter a name, valid email and phone number.", 400);
    let teacher;
    if (body.uid) {
      if (!/^[A-Za-z0-9_-]{1,128}$/.test(body.uid)) throw new AccessError("Invalid teacher account.", 400);
      teacher = await adminAuth.getUser(body.uid);
      if (teacher.email?.toLowerCase() !== email) throw new AccessError("Teacher email cannot be changed.", 400);
    } else {
      try { teacher = await adminAuth.getUserByEmail(email); }
      catch (error) { if ((error as { code?: string }).code !== "auth/user-not-found") throw error; }
    }
    if (teacher) {
      const role = (await adminDb.ref(`users/${teacher.uid}/role`).get()).val();
      const existingTeacher = (await adminDb.ref(`teachers/${teacher.uid}`).get()).exists();
      if (role !== "teacher" && !(role === null && existingTeacher && teacher.customClaims?.role === "teacher")) throw new AccessError("This email already belongs to another account. Use a separate teacher email.", 409);
    }
    if (!teacher) {
      const password = typeof body.password === "string" ? body.password : "";
      if (password.length < 6 || password.length > 128) throw new AccessError("An initial password of 6–128 characters is required.", 400);
      teacher = await adminAuth.createUser({ email, password, displayName: name });
    }
    const active = body.active !== false;
    await adminAuth.updateUser(teacher.uid, { displayName: name, disabled: !active });
    if (!active) await adminAuth.revokeRefreshTokens(teacher.uid);
    await adminAuth.setCustomUserClaims(teacher.uid, { ...teacher.customClaims, role: "teacher" });
    await adminDb.ref().update({
      [`teachers/${teacher.uid}`]: { name, email, phone, active, updatedAt: Date.now(), updatedBy: callerUid },
      [`users/${teacher.uid}/role`]: active ? "teacher" : null,
      [`users/${teacher.uid}/email`]: email,
      [`users/${teacher.uid}/name`]: name,
    });
    return Response.json({ ok: true });
  } catch (error) { return apiError(error); }
}
