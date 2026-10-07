import type { Driver, Route, Student } from "./types";

type Kind = "students" | "drivers" | "routes";
export type DisplayRecord = Record<string, unknown> & { firebaseKey: string; id: string; name: string };
const object = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === "object" && !Array.isArray(value);
const text = (value: unknown, fallback = ""): string => typeof value === "string" ? value : typeof value === "number" && Number.isFinite(value) ? String(value) : fallback;
const labels = { students: "Unnamed student", drivers: "Unnamed driver", routes: "Unnamed route" };

// Database snapshots are untrusted runtime data, even when a TS model is declared.
// Preserve the actual Firebase key and extra metadata, but never render objects as text.
export function displayRecords(value: unknown, kind: Kind): DisplayRecord[] {
  if (!object(value) && !Array.isArray(value)) return [];
  return Object.entries(value).flatMap(([firebaseKey, raw]) => {
    if (!object(raw)) return [];
    const result: DisplayRecord = { ...raw, firebaseKey, id: text(raw.id), name: text(raw.name).trim() || labels[kind] };
    for (const field of ["className", "parentName", "parentEmail", "parentUid", "phone", "address", "driverId", "routeId", "email", "license", "vehicle", "start", "destination"]) result[field] = text(raw[field]);
    result.accessStatus = typeof raw.accessStatus === "string" && ["active", "pending", "revoked"].includes(raw.accessStatus) ? raw.accessStatus : "pending";
    if (kind === "students") {
      const age = typeof raw.age === "number" || typeof raw.age === "string" ? Number(raw.age) : NaN;
      result.age = Number.isFinite(age) && age >= 0 ? age : 0;
      result.status = raw.status === "boarded" ? "boarded" : "waiting";
    }
    if (kind === "drivers") result.status = raw.status === "active" ? "active" : "off-duty";
    if (kind === "routes") {
      // Show the current nursery brand for destinations saved before the rename.
      if (/^little\s+routes(?:\s+nursery)?$/i.test(String(result.destination).trim())) result.destination = "Ilama Preschool";
      result.stops = typeof raw.stops === "string" ? raw.stops.split(",").map(stop => stop.trim()).filter(Boolean) : Array.isArray(raw.stops) ? raw.stops.filter((stop): stop is string => typeof stop === "string" && Boolean(stop.trim())) : [];
    }
    return [result];
  });
}

export const studentRecords = (value: unknown): Student[] => displayRecords(value, "students") as unknown as Student[];
export const driverRecords = (value: unknown): Driver[] => displayRecords(value, "drivers") as unknown as Driver[];
export const routeRecords = (value: unknown): Route[] => displayRecords(value, "routes") as unknown as Route[];

export function savedRecords(json: string | null, kind: Kind): DisplayRecord[] {
  if (!json) return [];
  try { return displayRecords(JSON.parse(json), kind); } catch { return []; }
}
