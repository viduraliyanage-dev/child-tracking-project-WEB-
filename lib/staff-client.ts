import { auth } from "./firebase";
export async function staffRequest(path: string, body?: unknown) {
  if (!auth?.currentUser) throw new Error("Please sign in with a Firebase staff account. This feature requires Firebase setup.");
  const token = await auth.currentUser.getIdToken();
  const response = await fetch(path, { method: body ? "POST" : "GET", headers: { Authorization: `Bearer ${token}`, ...(body ? { "Content-Type": "application/json" } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}), cache: "no-store" });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "Request failed.");
  return result;
}
