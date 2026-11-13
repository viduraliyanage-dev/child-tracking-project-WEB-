"use client";
import { FormEvent, Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { sendPasswordResetEmail } from "firebase/auth";
import Link from "next/link";
import { Bus, ShieldCheck, MapPinned, GraduationCap } from "@/components/icons";
import { useAuth, firebaseReady } from "@/components/auth-provider";
import { auth } from "@/lib/firebase";
import type { Role } from "@/lib/types";

function LoginForm({ role }: { role: Role | null }) {
  const router = useRouter(), { login } = useAuth();
  const [email, setEmail] = useState(firebaseReady ? "" : `${role || "parent"}@littleroutes.lk`), [password, setPassword] = useState(firebaseReady ? "" : "demo123"), [error, setError] = useState(""), [notice, setNotice] = useState(""), [busy, setBusy] = useState(false), [firstTime, setFirstTime] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault(); if (!role) return;
    setBusy(true); setError(""); setNotice("");
    try {
      if (firstTime && role === "parent" && firebaseReady) {
        const response = await fetch("/api/parent-register", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password }) });
        const result = await response.json(); if (!response.ok) throw new Error(result.error || "Could not create password.");
      }
      await login(email, password, role); router.push(`/${role}`);
    } catch (e) { setError(e instanceof Error ? e.message : "Login failed."); }
    finally { setBusy(false); }
  }
  async function resetPassword() {
    setError(""); setNotice("");
    if (!auth) { setError("Password reset requires Firebase setup."); return; }
    if (!email.trim()) { setError("Enter your email address first."); return; }
    setBusy(true);
    try { await sendPasswordResetEmail(auth, email.trim().toLowerCase()); setNotice("If this email has an account, a password reset email will be sent."); }
    catch { setError("Could not request a password reset. Check your email and try again."); }
    finally { setBusy(false); }
  }
  return <div className="auth-page"><section className="auth-art"><Link href="/" className="brand"><span className="brand-mark"><Bus /></span><span>Ilama <b>Preschool</b><small>Nursery & Childcare</small></span></Link><div><span className="eyebrow light">A safer little journey</span><h1>Stay close,<br /><em>every mile.</em></h1><p>Simple, secure access to the moments and journeys that matter most.</p></div><div className="auth-bus"><Bus /></div></section><section className="auth-form">
    {!role ? <div className="login-choices"><span className="auth-icon"><GraduationCap /></span><h2>Welcome to Ilama</h2><p>Choose your account to sign in.</p><Link className="login-choice" href="/login?role=parent"><MapPinned /><span><b>Parent login</b><small>Your children, journeys and nursery updates</small></span></Link><Link className="login-choice" href="/login?role=teacher"><GraduationCap /><span><b>Teacher login</b><small>Parents, student fees and daily attendance</small></span></Link><Link className="back" href="/">← Back to nursery home</Link></div> : <form onSubmit={submit}>
      <span className="auth-icon">{role === "admin" ? <ShieldCheck /> : role === "teacher" ? <GraduationCap /> : <MapPinned />}</span><h2>{firstTime ? "Create your password" : role === "admin" ? "Welcome back, admin" : role === "teacher" ? "Welcome, teachers" : "Welcome, parents"}</h2><p>{role === "teacher" ? "Sign in with the account created by your nursery admin." : role === "admin" ? "Manage your nursery community and transport." : "Use the email approved by your nursery."}</p>
      <label>Email address<input type="email" autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} required /></label><label>{firstTime ? "Create your password" : "Password"}<input type="password" autoComplete={firstTime ? "new-password" : "current-password"} value={password} onChange={e => setPassword(e.target.value)} minLength={firstTime || role === "teacher" ? 6 : 4} required /></label>
      {role === "parent" && <button className="first-time" type="button" disabled={busy} onClick={() => { setFirstTime(!firstTime); setPassword(""); setError(""); setNotice(""); }}>{firstTime ? "Already created a password? Sign in" : "First time here? Create your password"}</button>}
      {!firstTime && <button className="first-time" type="button" disabled={busy} onClick={() => void resetPassword()}>Forgot password?</button>}
      {error && <div className="error" role="alert">{error}</div>}{notice && <div className="notice" role="status">{notice}</div>}
      <button className="btn primary full" disabled={busy}>{busy ? "Please wait…" : firstTime ? "Create password & sign in" : "Sign in securely"}</button>
      {!firebaseReady && <div className="demo-note"><b>Demo mode</b> — {role === "admin" ? "use admin@littleroutes.lk and a password of four or more characters." : role === "teacher" ? "Teacher management, fees and attendance require Firebase setup." : "use any email and a password of four or more characters."}</div>}
      {role !== "admin" && <Link className="back" href="/login">← Choose Parent / Teacher login</Link>}<Link className="back" href="/">← Back to nursery home</Link>
    </form>}
  </section></div>;
}
function LoginView() {
  const value = useSearchParams().get("role");
  const role: Role | null = value === "admin" || value === "parent" || value === "teacher" ? value : null;
  return <LoginForm key={role || "choose"} role={role} />;
}
export default function Login() { return <Suspense><LoginView /></Suspense>; }
