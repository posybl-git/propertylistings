"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAppStore } from "@/lib/store";

export default function HomePage() {
  const router = useRouter();
  const { hydrated, currentUser } = useAppStore();

  useEffect(() => {
    if (!hydrated) return;
    if (!currentUser) {
      router.replace("/login");
    } else if (currentUser.mustChangePassword) {
      router.replace("/change-password");
    } else {
      router.replace("/plots");
    }
  }, [hydrated, currentUser, router]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50">
      <div className="h-6 w-6 animate-spin rounded-full border-2 border-emerald-700 border-t-transparent" />
    </div>
  );
}
