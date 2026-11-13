import { adminServices } from "@/lib/firebase-admin";

export class AccessError extends Error {
  constructor(message: string, public status: number) { super(message); }
}
export async function requireStaff(request: Request, adminOnly = false) {
  const token = request.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) throw new AccessError("Please sign in.", 401);
  const { adminAuth, adminDb } = adminServices();
  let caller;
  try { caller = await adminAuth.verifyIdToken(token, true); }
  catch { throw new AccessError("Your session has expired. Please sign in again.", 401); }
  const role = (await adminDb.ref(`users/${caller.uid}/role`).get()).val();
  if (role !== "admin" && (adminOnly || role !== "teacher")) throw new AccessError("Staff access required.", 403);
  if (role === "teacher" && (await adminDb.ref(`teachers/${caller.uid}/active`).get()).val() !== true) throw new AccessError("Teacher access is disabled.", 403);
  return { adminAuth, adminDb, uid: caller.uid, role };
}
export function apiError(error: unknown) {
  if (error instanceof AccessError) return Response.json({ error: error.message }, { status: error.status });
  console.error("Staff request failed", error);
  return Response.json({ error: "Could not complete the request. Please try again." }, { status: 500 });
}
