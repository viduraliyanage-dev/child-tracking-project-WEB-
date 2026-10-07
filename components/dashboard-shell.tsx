"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "./auth-provider";
import { LayoutDashboard, Users, Bus, Route, MapPinned, LogOut, ShieldCheck } from "./icons";

export function DashboardShell({ children, admin = true }: { children: React.ReactNode; admin?: boolean }) {
  const path = usePathname(), router = useRouter(), { logout, email } = useAuth();
  const links = admin
    ? [{ href: "/admin", icon: LayoutDashboard, label: "Overview" }, { href: "/admin/students", icon: Users, label: "Students" }, { href: "/admin/drivers", icon: Bus, label: "Drivers" }, { href: "/admin/routes", icon: Route, label: "Routes" }, { href: "/track-system", icon: MapPinned, label: "Tracking" }]
    : [{ href: "/parent", icon: Users, label: "My children" }, { href: "/track-system", icon: MapPinned, label: "Track bus" }];
  return <div className="dash">
    <aside aria-label={admin ? "Admin navigation" : "Parent navigation"}>
      <Link href="/" className="brand"><span className="brand-mark"><Bus /></span><span>Ilama <b>Preschool</b><small>{admin ? "ADMIN CONSOLE" : "PARENT PORTAL"}</small></span></Link>
      <p className="side-caption">{admin ? "YOUR NURSERY" : "YOUR LITTLE JOURNEYS"}</p>
      <nav>{links.map(({ href, icon: Icon, label }) => <Link key={href} href={href} aria-current={path === href ? "page" : undefined} className={path === href ? "active" : ""}><Icon /><span>{label}</span></Link>)}</nav>
      <div className="sidebar-note"><ShieldCheck /><b>A little peace of mind.</b><p>{admin ? "Your community, routes and riders, together in one place." : "All your little journeys, together in one place."}</p></div>
      <div className="side-user"><div>{(email || "U")[0].toUpperCase()}</div><span><b>{admin ? "Nursery Admin" : "Parent account"}</b><small>{email}</small></span><button onClick={async () => { await logout(); router.push("/"); }} aria-label="Log out" title="Log out"><LogOut /></button></div>
    </aside>
    <main>{children}<div className="mobile-session"><Link href="/" className="btn ghost"><Bus /> Nursery home</Link><button className="btn ghost" onClick={async () => { await logout(); router.push("/"); }}><LogOut /> Log out</button></div></main>
  </div>;
}
