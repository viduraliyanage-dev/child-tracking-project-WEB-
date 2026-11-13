"use client";
import Link from "next/link";
import { useState } from "react";
import { ParentSchoolRecords } from "@/components/parent-school-records";
import { DashboardShell } from "@/components/dashboard-shell";
import { useParentData } from "@/components/use-firebase-data";
import { MapPinned, Bus, Phone, MapPin, ChevronRight, Users, Route as RouteIcon } from "@/components/icons";

export default function Parent() {
  const { students, drivers, routes, loading, error } = useParentData();
  const [tab, setTab] = useState<"journeys" | "fees" | "attendance">("journeys");
  const boarded = students.filter(student => student.status === "boarded").length;
  return <DashboardShell admin={false}>
    <header className="dash-head"><div><span>Your daily peace of mind</span><h1>Hello, {students[0]?.parentName?.split(" ")[0] || "there"}</h1><p>All your little journeys, together in one place.</p></div><Link className="btn primary" href="/track-system"><MapPinned /> Open bus tracking</Link></header>
    {loading ? <div className="empty-state"><h2>Loading your children…</h2></div> : error || !students.length ? <div className="empty-state"><Users size={44} /><h2>No linked children found</h2><p>{error || "Ask the nursery admin to grant access to this email."}</p></div> : <>
      <nav className="classroom-tabs" aria-label="Parent dashboard sections">{([['journeys', 'Journeys'], ['fees', 'Fees'], ['attendance', 'Attendance']] as const).map(([value, label]) => <button key={value} aria-pressed={tab === value} className={tab === value ? "on" : ""} onClick={() => setTab(value)}>{label}</button>)}</nav>
      {tab !== "journeys" ? <ParentSchoolRecords students={students} tab={tab} /> : <><section className="family-overview"><div><span>YOUR FAMILY&apos;S SCHOOL RUN</span><h2>{students.length} little {students.length === 1 ? "journey" : "journeys"}</h2><p>{boarded} boarded · {students.length - boarded} waiting</p></div><Users aria-hidden="true" /></section>
      <div className="family-section"><h2>Your children & routes</h2><span className="pill green">{students.length} LINKED</span></div>
      <div className="family-grid">{students.map(student => {
        const driver = drivers.find(d => d.id === student.driverId);
        const route = routes.find(r => r.id === student.routeId || !student.routeId && r.id === driver?.routeId);
        return <article className="child-journey" key={student.id}>
          <div className="child-heading"><span className="avatar">{student.name?.[0] || "S"}</span><div><h3>{student.name}</h3><p>{student.className} · {student.id} · Age {student.age}</p></div></div>
          <div className="child-state"><span className={`pill ${student.status === "boarded" ? "green" : "waiting"}`}>{student.status === "boarded" ? "✓ Boarded" : "Waiting for bus"}</span><small>Your child&apos;s journey</small></div>
          <div className="child-route"><span><RouteIcon /> SCHOOL ROUTE</span><h4>{route?.name || "No route assigned"}</h4>{route ? <>
            <div className="stop"><MapPin /><div><b>{route.start || "Start not set"}</b><small>Route start</small></div></div>
            {(route.stops || []).map((stop, i) => <div className="stop" key={`${stop}-${i}`}><span>{i + 1}</span><div><b>{stop}</b><small>Route stop</small></div></div>)}
            <div className="stop destination"><MapPin /><div><b>{route.destination}</b><small>Nursery destination</small></div></div>
          </> : <p>The nursery will add this child&apos;s route here.</p>}</div>
          <div className="driver-profile"><span><Bus /></span><div><h3>{driver?.name || "No driver assigned"}</h3><p>{driver?.vehicle || "Vehicle not assigned"}{driver ? ` · ${driver.id}` : ""}</p>{driver?.phone && <a href={`tel:${driver.phone}`}><Phone /> {driver.phone}</a>}</div></div>
          <Link href={`/track-system?student=${encodeURIComponent(student.id)}`} className="btn"><MapPinned /> Track {student.name}<ChevronRight /></Link>
        </article>;
      })}</div></>}
    </>}
  </DashboardShell>;
}
