"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/auth-provider";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { role, loading } = useAuth();
  const router = useRouter();
  useEffect(() => {
    if (!loading && role !== "admin") router.replace("/login?role=admin");
  }, [loading, role, router]);
  if (loading || role !== "admin") return <div className="empty-state">Checking admin access…</div>;
  return <>{children}</>;
}
