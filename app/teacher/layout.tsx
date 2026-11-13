"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/auth-provider";
export default function TeacherLayout({ children }: { children: React.ReactNode }) {
  const { role, loading } = useAuth(), router = useRouter();
  useEffect(() => { if (!loading && role !== "teacher") router.replace("/login?role=teacher"); }, [role, loading, router]);
  if (loading || role !== "teacher") return <div className="empty-state">Checking teacher access…</div>;
  return <>{children}</>;
}
