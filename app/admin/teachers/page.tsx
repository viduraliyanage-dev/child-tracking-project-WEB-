"use client";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { DashboardShell } from "@/components/dashboard-shell";
import { staffRequest } from "@/lib/staff-client";
import type { Teacher } from "@/lib/types";

export default function Teachers() {
  const [teachers, setTeachers] = useState<Teacher[]>([]), [loading, setLoading] = useState(true), [error, setError] = useState(""), [notice, setNotice] = useState(""), [busy, setBusy] = useState(false), [editing, setEditing] = useState<Teacher | null | undefined>(undefined), [search, setSearch] = useState("");
  const load = useCallback(async () => {
    try { const result = await staffRequest("/api/teachers"); setTeachers(result.teachers); }
    catch (e) { setError(e instanceof Error ? e.message : "Could not load teachers."); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const fields = new FormData(event.currentTarget);
    setBusy(true); setError(""); setNotice("");
    try {
      await staffRequest("/api/teachers", { uid: editing?.uid, name: fields.get("name"), email: fields.get("email"), phone: fields.get("phone"), password: fields.get("password"), active: fields.get("active") === "on" });
      setEditing(undefined); setNotice("Teacher account saved. Share the initial password privately with the teacher."); await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Could not save teacher."); }
    finally { setBusy(false); }
  }
  const filtered = teachers.filter(t => `${t.name} ${t.email} ${t.phone}`.toLowerCase().includes(search.toLowerCase()));
  return <DashboardShell><header className="dash-head"><div><span>Nursery administration</span><h1>Teacher management</h1><p>Create teacher accounts and manage classroom access.</p></div><button className="btn primary" onClick={() => { setError(""); setEditing(null); }}>+ Add teacher</button></header>
    {error && <div className="error" role="alert">{error}</div>}{notice && <div className="notice" role="status">{notice}</div>}
    <section className="panel management"><div className="search"><input aria-label="Search teachers" placeholder="Search teachers by name, email or phone…" value={search} onChange={e => setSearch(e.target.value)} /><span>{filtered.length} teachers</span></div>
      {loading ? <p>Loading teachers…</p> : <div className="cards-list">{filtered.map(t => <article key={t.uid}><span className="avatar large">{t.name[0] || "T"}</span><div><b>{t.name}</b><small>{t.email}</small></div><div className="list-detail"><small>Phone</small><b>{t.phone || "—"}</b></div><span className={`pill ${t.active ? "green" : ""}`}>{t.active ? "Active" : "Disabled"}</span><button className="edit-btn" onClick={() => { setError(""); setEditing(t); }}>Edit</button></article>)}{!filtered.length && <div className="empty-list">No teachers found. Add a teacher to get started.</div>}</div>}
    </section>
    {editing !== undefined && <div className="modal"><form onSubmit={save}><button type="button" className="modal-close" disabled={busy} aria-label="Close teacher form" onClick={() => setEditing(undefined)}>×</button><h2>{editing ? "Edit teacher" : "Add teacher"}</h2><p>Teachers can view nursery parents, manage monthly student fees and mark daily attendance.</p>
      <label>Teacher name<input name="name" defaultValue={editing?.name || ""} maxLength={120} required /></label><label>Email address<input name="email" type="email" readOnly={Boolean(editing)} defaultValue={editing?.email || ""} required /></label><label>Phone number<input name="phone" type="tel" defaultValue={editing?.phone || ""} maxLength={40} /></label>
      {!editing && <label>Initial password<input name="password" type="password" autoComplete="new-password" minLength={6} maxLength={128} required /><small>Share this password privately. The teacher can change it using password reset on the login page.</small></label>}
      <label className="multiple-check"><input name="active" type="checkbox" defaultChecked={editing?.active ?? true} /> Teacher account active</label>
      {error && <div className="error" role="alert">{error}</div>}<button className="btn primary full" disabled={busy}>{busy ? "Saving…" : "Save teacher"}</button></form></div>}
  </DashboardShell>;
}
