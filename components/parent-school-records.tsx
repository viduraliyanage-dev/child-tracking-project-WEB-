"use client";
import { useEffect, useState } from "react";
import { onValue, ref } from "firebase/database";
import { database } from "@/lib/firebase";
import { useAuth } from "./auth-provider";
import type { AttendanceRecord, FeeRecord, Student } from "@/lib/types";

function todayInColombo() {
  const parts = new Intl.DateTimeFormat("en", { timeZone: "Asia/Colombo", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  return ["year", "month", "day"].map(type => parts.find(p => p.type === type)?.value).join("-");
}
const money = (value: number) => new Intl.NumberFormat("en-LK", { style: "currency", currency: "LKR" }).format(value);
type Records = { scope: string; fee: FeeRecord | null; attendance: AttendanceRecord | null; feeReady: boolean; attendanceReady: boolean; error: string };

export function ParentSchoolRecords({ students, tab }: { students: Student[]; tab: "fees" | "attendance" }) {
  const { user, role } = useAuth();
  const [today] = useState(todayInColombo), [month, setMonth] = useState(today.slice(0, 7)), [date, setDate] = useState(today), [selectedKey, setSelectedKey] = useState("");
  const children = students.filter(s => s.firebaseKey && s.parentUid === user?.uid && s.accessStatus === "active");
  const child = children.find(s => s.firebaseKey === selectedKey) || children[0];
  const key = child?.firebaseKey;
  const scope = `${user?.uid || ""}:${key || ""}:${month}:${date}`;
  const [records, setRecords] = useState<Records | null>(null);
  useEffect(() => {
    if (!database || !user || role !== "parent" || !key) return;
    let active = true;
    setRecords({ scope, fee: null, attendance: null, feeReady: false, attendanceReady: false, error: "" });
    const fail = () => { if (active) setRecords({ scope, fee: null, attendance: null, feeReady: true, attendanceReady: true, error: "Could not load your child's records. Check your access or try again later." }); };
    const off = [
      onValue(ref(database, `studentFees/${month}/${key}`), snapshot => { if (active) setRecords(current => current?.scope === scope ? { ...current, fee: snapshot.val(), feeReady: true } : current); }, fail),
      onValue(ref(database, `studentAttendance/${date}/${key}`), snapshot => { if (active) setRecords(current => current?.scope === scope ? { ...current, attendance: snapshot.val(), attendanceReady: true } : current); }, fail),
    ];
    return () => { active = false; off.forEach(stop => stop()); };
  }, [user, role, key, month, date, scope]);
  const current = records?.scope === scope ? records : null;
  const fee = current?.fee, attendance = current?.attendance;
  const loading = !current || (tab === "fees" ? !current.feeReady : !current.attendanceReady);
  if (!user || role !== "parent") return <section className="empty-state"><h2>Sign in as a parent</h2><p>School records are available to approved parent accounts.</p></section>;
  if (!child) return <section className="empty-state"><h2>No active student access</h2><p>Ask the nursery to link your children and grant access.</p></section>;
  return <section className="panel parent-school-records"><div className="classroom-filters"><label>Your child<select value={key} onChange={e => setSelectedKey(e.target.value)}>{children.map(s => <option key={s.firebaseKey} value={s.firebaseKey}>{s.name} · {s.className}</option>)}</select></label>
    {tab === "fees" ? <label>Fee month<input type="month" value={month} onChange={e => { if (e.target.value) setMonth(e.target.value); }} /></label> : <label>Attendance date<input type="date" max={today} value={date} onChange={e => { if (e.target.value) setDate(e.target.value); }} /></label>}
    </div><h2>{child.name}&apos;s {tab === "fees" ? "monthly fees" : "attendance"}</h2><p className="school-record-hint">Recorded by your nursery teacher.</p>
    {current?.error ? <div className="error" role="alert">{current.error}</div> : loading ? <p role="status">Loading school records…</p> : tab === "fees" ? fee ? <><div className="stats"><article><div><small>Amount due · {month}</small><b className="fee-total">{money(fee.due)}</b></div></article><article><div><small>Total paid</small><b className="fee-total">{money(fee.paid)}</b></div></article><article><div><small>Outstanding balance</small><b className="fee-total">{money(fee.due - fee.paid)}</b></div></article></div>{fee.note && <p><b>Teacher note:</b> {fee.note}</p>}<p className="school-record-hint">Updated {new Date(fee.updatedAt).toLocaleString("en-LK", { timeZone: "Asia/Colombo" })}</p></> : <div className="empty-list">No fee details recorded for {month} yet.</div> : attendance ? <div className="school-attendance"><span className={`pill ${attendance.status === "present" ? "green" : ""}`}>{attendance.status}</span><p>{date}</p><p className="school-record-hint">Updated {new Date(attendance.updatedAt).toLocaleString("en-LK", { timeZone: "Asia/Colombo" })}</p></div> : <div className="empty-list">Attendance has not been marked for {date} yet.</div>}
  </section>;
}
