"use client";
import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { DashboardShell } from "./dashboard-shell";
import { staffRequest } from "@/lib/staff-client";
import type { AttendanceRecord, ClassroomStudent, FeeRecord } from "@/lib/types";

type Classroom = { students: ClassroomStudent[]; fees: Record<string, FeeRecord>; attendance: Record<string, AttendanceRecord> };
const money = (amount: number) => new Intl.NumberFormat("en-LK", { style: "currency", currency: "LKR" }).format(amount);
function localDate() {
  const parts = new Intl.DateTimeFormat("en", { timeZone: "Asia/Colombo", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const part = (name: string) => parts.find(p => p.type === name)?.value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}
export function ClassroomDashboard() {
  const [today] = useState(localDate), [date, setDate] = useState(today), [month, setMonth] = useState(today.slice(0, 7));
  const [tab, setTab] = useState<"parents" | "fees" | "attendance">("parents"), [search, setSearch] = useState(""), [className, setClassName] = useState("");
  const [data, setData] = useState<Classroom>({ students: [], fees: {}, attendance: {} }), [loading, setLoading] = useState(true), [error, setError] = useState(""), [notice, setNotice] = useState(""), [busy, setBusy] = useState("");
  const [feeStudent, setFeeStudent] = useState<ClassroomStudent | null>(null);
  const requestId = useRef(0);
  const load = useCallback(async () => {
    const id = ++requestId.current; setLoading(true); setError("");
    try {
      const result = await staffRequest(`/api/classroom?date=${encodeURIComponent(date)}&month=${encodeURIComponent(month)}`);
      if (id === requestId.current) setData(result);
    } catch (e) { if (id === requestId.current) setError(e instanceof Error ? e.message : "Could not load classroom."); }
    finally { if (id === requestId.current) setLoading(false); }
  }, [date, month]);
  useEffect(() => { void load(); return () => { requestId.current++; }; }, [load]);
  async function mark(student: ClassroomStudent, status: AttendanceRecord["status"]) {
    setBusy(student.key); setError(""); setNotice("");
    try {
      await staffRequest("/api/classroom", { action: "attendance", studentKey: student.key, date, month, status });
      setNotice(`${student.name}: ${status} saved for ${date}.`); await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Could not save attendance."); }
    finally { setBusy(""); }
  }
  async function saveFee(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!feeStudent) return;
    const fields = new FormData(event.currentTarget); setBusy(feeStudent.key); setError(""); setNotice("");
    try {
      await staffRequest("/api/classroom", { action: "fee", studentKey: feeStudent.key, date, month, due: Number(fields.get("due")), paid: Number(fields.get("paid")), note: fields.get("note") });
      setFeeStudent(null); setNotice(`Fees saved for ${month}.`); await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Could not save fees."); }
    finally { setBusy(""); }
  }
  const students = data.students.filter(s => (!className || s.className === className) && `${s.name} ${s.id} ${s.parentName} ${s.parentEmail} ${s.phone}`.toLowerCase().includes(search.toLowerCase()));
  const classes = Array.from(new Set(data.students.map(s => s.className).filter(Boolean))).sort();
  const parentCount = new Set(students.map(s => s.parentEmail || s.parentName).filter(Boolean)).size;
  const present = students.filter(s => ["present", "late"].includes(data.attendance[s.key]?.status)).length;
  const balance = students.reduce((sum, s) => sum + (data.fees[s.key]?.due || 0) - (data.fees[s.key]?.paid || 0), 0);
  const fee = feeStudent ? data.fees[feeStudent.key] : undefined;
  return <DashboardShell admin={false} teacher><header className="dash-head"><div><span>Teacher portal</span><h1>Your classroom</h1><p>Stay in touch with parents, manage fees and mark daily attendance.</p></div><button className="btn ghost" disabled={loading || Boolean(busy)} onClick={() => void load()}>Refresh</button></header>
    <div className="stats"><article><div><small>Students / parents</small><b>{loading ? "—" : `${students.length} / ${parentCount}`}</b><em>Nursery community</em></div></article><article><div><small>Present or late · {date}</small><b>{loading ? "—" : present}</b><em>Of {students.length} students</em></div></article><article><div><small>Outstanding · {month}</small><b className="fee-total">{loading ? "—" : money(balance)}</b><em>Monthly fee balance</em></div></article></div>
    <div className="classroom-tabs" role="tablist" aria-label="Classroom sections">{([['parents', 'Students & parents'], ['fees', 'Fees'], ['attendance', 'Attendance']] as const).map(([value, label]) => <button key={value} id={`tab-${value}`} role="tab" aria-controls="classroom-content" aria-selected={tab === value} className={tab === value ? "on" : ""} onClick={() => setTab(value)}>{label}</button>)}</div>
    <section className="panel classroom-panel" id="classroom-content" role="tabpanel" aria-labelledby={`tab-${tab}`}>
      <div className="classroom-filters"><label>Search<input placeholder="Student, parent, email or phone…" value={search} onChange={e => setSearch(e.target.value)} /></label><label>Class<select value={className} onChange={e => setClassName(e.target.value)}><option value="">All classes</option>{classes.map(c => <option key={c}>{c}</option>)}</select></label>
        {tab === "attendance" && <label>Attendance date<input type="date" value={date} max={today} disabled={Boolean(busy)} onChange={e => { if (e.target.value) { setDate(e.target.value); setNotice(""); } }} /></label>}
        {tab === "fees" && <label>Fee month<input type="month" value={month} disabled={Boolean(busy)} onChange={e => { if (e.target.value) { setMonth(e.target.value); setNotice(""); } }} /></label>}
      </div>
      {error && <div className="error" role="alert">{error}</div>}{notice && <div className="notice" role="status">{notice}</div>}
      {loading ? <p role="status">Loading classroom…</p> : error ? <button className="btn ghost" onClick={() => void load()}>Retry loading</button> : students.length === 0 ? <div className="empty-list">No students found. Ask the admin to add students or adjust your filters.</div> : <div className="classroom-table"><table><thead><tr><th>Student</th><th>Parent</th>{tab === "parents" ? <><th>Email</th><th>Phone</th></> : tab === "fees" ? <><th>Due</th><th>Paid</th><th>Balance</th><th>Monthly fee</th></> : <><th>Status</th><th>Mark attendance</th></>}</tr></thead><tbody>{students.map(s => {
        const record = data.fees[s.key], attendance = data.attendance[s.key];
        return <tr key={s.key}><td><b>{s.name}</b><small>{s.id} · {s.className || "No class"}</small></td><td data-label="Parent">{s.parentName || "—"}{tab !== "parents" && <small>{s.parentEmail}</small>}</td>
          {tab === "parents" ? <><td data-label="Email">{s.parentEmail ? <a href={`mailto:${s.parentEmail}`}>{s.parentEmail}</a> : "—"}</td><td data-label="Phone">{s.phone ? <a href={`tel:${s.phone}`}>{s.phone}</a> : "—"}</td></> : tab === "fees" ? <><td data-label="Amount due">{record ? money(record.due) : "—"}</td><td data-label="Paid">{record ? money(record.paid) : "—"}</td><td data-label="Balance">{record ? money(record.due - record.paid) : "Not set"}</td><td><button className="edit-btn" disabled={Boolean(busy)} onClick={() => { setError(""); setFeeStudent(s); }}>{record ? "Update fees" : "Set fees"}</button>{record?.note && <small>{record.note}</small>}</td></> : <><td data-label="Attendance"><span className={`pill ${attendance?.status === "present" ? "green" : ""}`}>{attendance?.status || "Not marked"}</span></td><td><div className="attendance-actions">{(["present", "absent", "late"] as const).map(status => <button key={status} aria-label={`Mark ${s.name} ${status}`} aria-pressed={attendance?.status === status} disabled={Boolean(busy)} className={attendance?.status === status ? "on" : ""} onClick={() => void mark(s, status)}>{busy === s.key ? "Saving…" : status}</button>)}</div></td></>}
        </tr>;
      })}</tbody></table></div>}
    </section>
    {feeStudent && <div className="modal"><form onSubmit={saveFee}><button className="modal-close" type="button" aria-label="Close fee form" disabled={Boolean(busy)} onClick={() => setFeeStudent(null)}>×</button><h2>Monthly student fees</h2><p>{feeStudent.name} · {month} · LKR</p><div className="form-row"><label>Amount due<input name="due" type="number" min="0" max="10000000" step="0.01" defaultValue={fee?.due ?? ""} required /></label><label>Total paid this month<input name="paid" type="number" min="0" step="0.01" defaultValue={fee?.paid ?? 0} required /></label></div><label>Note<textarea name="note" maxLength={500} defaultValue={fee?.note || ""} /></label><p>Enter the total paid for this month, including previous payments.</p>{error && <div className="error" role="alert">{error}</div>}<button className="btn primary full" disabled={Boolean(busy)}>{busy ? "Saving…" : "Save monthly fees"}</button></form></div>}
  </DashboardShell>;
}
