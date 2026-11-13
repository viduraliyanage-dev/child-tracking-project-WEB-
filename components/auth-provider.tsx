"use client";
import { createContext, useContext, useEffect, useState } from "react";
import { onAuthStateChanged, signInWithEmailAndPassword, signOut as fbSignOut, User } from "firebase/auth";
import { get, onValue, ref } from "firebase/database";
import { auth, database, firebaseReady } from "@/lib/firebase";
import type { Role } from "@/lib/types";

type Session = { user: User | null; role: Role | null; email: string | null; loading: boolean; login: (email: string, password: string, role: Role) => Promise<void>; logout: () => Promise<void> };
const C = createContext<Session | null>(null);
const demoAdminEmail = "admin@littleroutes.lk";
const validRole = (value: unknown): Role | null => value === "admin" || value === "parent" || value === "teacher" ? value : null;

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null), [role, setRole] = useState<Role | null>(null), [email, setEmail] = useState<string | null>(null), [loading, setLoading] = useState(true);
  useEffect(() => {
    if (!auth) {
      const raw = localStorage.getItem("little-routes-session");
      if (raw) {
        try {
          const session = JSON.parse(raw);
          if (typeof session?.email === "string" && validRole(session.role) && (session.role !== "admin" || session.email === demoAdminEmail)) {
            setRole(session.role); setEmail(session.email);
          }
        } catch { /* Ignore invalid saved demo sessions. */ }
      }
      setLoading(false);
      return;
    }
    let stopRole: (() => void) | undefined;
    const stopAuth = onAuthStateChanged(auth, currentUser => {
      stopRole?.();
      setUser(currentUser); setEmail(currentUser?.email || null); setRole(null);
      setLoading(Boolean(currentUser));
      if (!currentUser || !database) { setLoading(false); return; }
      // Restore and monitor the trusted role, including changes during a session.
      stopRole = onValue(ref(database, `users/${currentUser.uid}/role`), snapshot => {
        setRole(validRole(snapshot.val())); setLoading(false);
      }, () => { setRole(null); setLoading(false); });
    });
    return () => { stopAuth(); stopRole?.(); };
  }, []);
  const login = async (e: string, p: string, requestedRole: Role) => {
    const normalizedEmail = e.trim().toLowerCase();
    if (auth) {
      const credential = await signInWithEmailAndPassword(auth, normalizedEmail, p);
      try {
        if (!database) throw new Error("Account access could not be verified.");
        const actualRole = validRole((await get(ref(database, `users/${credential.user.uid}/role`))).val());
        if (actualRole !== requestedRole) {
          throw new Error(`This account does not have ${requestedRole} access. Please use the correct login.`);
        }
        setRole(actualRole); setEmail(credential.user.email); setUser(credential.user);
      } catch (error) {
        setRole(null); setUser(null); setEmail(null);
        await fbSignOut(auth);
        throw error;
      }
    } else {
      if (!normalizedEmail || p.length < 4) throw new Error("Enter a valid email and password (4+ characters).");
      if (requestedRole === "admin" && normalizedEmail !== demoAdminEmail) throw new Error(`Demo admin login requires ${demoAdminEmail}.`);
      localStorage.setItem("little-routes-session", JSON.stringify({ email: normalizedEmail, role: requestedRole }));
      setEmail(normalizedEmail); setRole(requestedRole);
    }
  };
  const logout = async () => {
    if (auth) await fbSignOut(auth);
    localStorage.removeItem("little-routes-session");
    setUser(null); setEmail(null); setRole(null);
  };
  return <C.Provider value={{ user, role, email, loading, login, logout }}>{children}</C.Provider>;
}
export const useAuth = () => { const value = useContext(C); if (!value) throw Error("AuthProvider missing"); return value; };
export { firebaseReady };
