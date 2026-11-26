"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  Building2,
  ChevronDown,
  LogOut,
  MapPin,
  PlusCircle,
  RotateCcw,
  ShieldCheck,
  UserCheck,
  Users,
} from "lucide-react";
import { useAppStore } from "@/lib/store";

export function AppShell({
  children,
  requireAdmin = false,
}: {
  children: React.ReactNode;
  requireAdmin?: boolean;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    hydrated,
    dataMode,
    currentUser,
    users,
    switchDemoUser,
    signOut,
    resetMockData,
  } = useAppStore();

  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [switchBanner, setSwitchBanner] = useState<string | null>(null);

  useEffect(() => {
    if (!hydrated) return;
    if (!currentUser) {
      router.replace("/login");
      return;
    }
    if (!currentUser.isActive) {
      signOut();
      router.replace("/login");
      return;
    }
    if (currentUser.mustChangePassword && pathname !== "/change-password") {
      router.replace("/change-password");
      return;
    }
    if (requireAdmin && currentUser.role !== "admin") {
      router.replace("/plots");
    }
  }, [hydrated, currentUser, pathname, requireAdmin, router, signOut]);

  if (!hydrated || !currentUser) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="flex items-center gap-3 text-sm font-medium text-slate-600">
          <div className="h-5 w-5 animate-spin rounded-full border-2 border-emerald-600 border-t-transparent" />
          Loading workspace…
        </div>
      </div>
    );
  }

  if (requireAdmin && currentUser.role !== "admin") {
    return null;
  }

  const navItems = [
    { href: "/plots", label: "Listings", icon: MapPin },
    { href: "/plots/new", label: "Add Plot", icon: PlusCircle },
    { href: "/analytics", label: "Market", icon: BarChart3 },
    ...(currentUser.role === "admin"
      ? [{ href: "/admin/users", label: "Users", icon: Users }]
      : []),
  ];

  const handleSwitchUser = (userId: string) => {
    const res = switchDemoUser(userId);
    setSwitcherOpen(false);
    if (!res.ok) {
      setSwitchBanner(res.error ?? "Cannot switch user");
      setTimeout(() => setSwitchBanner(null), 4000);
      return;
    }
    setSwitchBanner(null);
    if (res.mustChangePassword) {
      router.push("/change-password");
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 pb-20 md:pb-8">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-6">
            <Link href="/plots" className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-700 text-white shadow-sm">
                <Building2 className="h-4 w-4" />
              </div>
              <div className="leading-tight">
                <span className="block text-sm font-bold tracking-tight text-slate-900">
                  PlotPulse PK
                </span>
                <span className="hidden text-[10px] font-medium uppercase tracking-wider text-slate-500 sm:block">
                  Islamabad · Rawalpindi
                </span>
              </div>
            </Link>

            {/* Desktop Nav */}
            <nav className="hidden items-center gap-1 md:flex">
              {navItems.map((item) => {
                const active =
                  item.href === "/plots"
                    ? pathname === "/plots"
                    : pathname.startsWith(item.href);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                      active
                        ? "bg-emerald-50 text-emerald-800"
                        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-2">
            <span
              className={`hidden rounded-full border px-2.5 py-0.5 text-[11px] font-medium sm:inline-flex ${
                dataMode === "mock"
                  ? "border-amber-200 bg-amber-50 text-amber-800"
                  : "border-emerald-200 bg-emerald-50 text-emerald-800"
              }`}
            >
              {dataMode === "mock" ? "Mock Data Mode" : "Supabase Live"}
            </span>

            {/* Demo User Switcher */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setSwitcherOpen((o) => !o)}
                className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-left text-xs shadow-xs transition hover:border-slate-300 hover:bg-slate-50"
              >
                <div className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-100 text-[11px] font-bold text-emerald-800">
                  {currentUser.name
                    .split(" ")
                    .map((n) => n[0])
                    .join("")
                    .slice(0, 2)}
                </div>
                <div className="hidden sm:block">
                  <div className="font-semibold text-slate-900 leading-none">
                    {currentUser.name}
                  </div>
                  <div className="mt-0.5 flex items-center gap-1 text-[10px] uppercase tracking-wider text-slate-500">
                    {currentUser.role === "admin" && (
                      <ShieldCheck className="h-3 w-3 text-emerald-700" />
                    )}
                    {currentUser.role}
                  </div>
                </div>
                <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
              </button>

              {switcherOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setSwitcherOpen(false)}
                  />
                  <div className="absolute right-0 z-50 mt-2 w-72 rounded-xl border border-slate-200 bg-white p-2 shadow-lg">
                    <div className="border-b border-slate-100 px-2.5 py-2">
                      <p className="text-xs font-semibold text-slate-900">
                        Signed in as {currentUser.name}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {currentUser.email} · {currentUser.role.toUpperCase()}
                      </p>
                    </div>

                    {dataMode === "mock" && (
                      <div className="py-1.5">
                        <p className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                          Switch Demo Persona
                        </p>
                        {users.map((u) => (
                          <button
                            key={u.id}
                            type="button"
                            onClick={() => handleSwitchUser(u.id)}
                            className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs transition ${
                              u.id === currentUser.id
                                ? "bg-emerald-50 text-emerald-900"
                                : "hover:bg-slate-50 text-slate-700"
                            }`}
                          >
                            <div>
                              <div className="font-medium flex items-center gap-1.5">
                                {u.name}
                                {!u.isActive && (
                                  <span className="rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700">
                                    Inactive
                                  </span>
                                )}
                                {u.mustChangePassword && u.isActive && (
                                  <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                                    Temp PW
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                {u.role} · {u.email}
                              </div>
                            </div>
                            {u.id === currentUser.id && (
                              <UserCheck className="h-4 w-4 text-emerald-700" />
                            )}
                          </button>
                        ))}
                      </div>
                    )}

                    <div className="border-t border-slate-100 pt-1.5 flex flex-col gap-1">
                      {dataMode === "mock" && (
                        <button
                          type="button"
                          onClick={() => {
                            resetMockData();
                            setSwitcherOpen(false);
                          }}
                          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          Reset mock dataset
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={async () => {
                          setSwitcherOpen(false);
                          await signOut();
                          router.push("/login");
                        }}
                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50"
                      >
                        <LogOut className="h-3.5 w-3.5" />
                        Sign out
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </header>

      {switchBanner && (
        <div className="mx-auto mt-3 max-w-7xl px-4 sm:px-6">
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-800">
            {switchBanner}
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-4 py-5 sm:px-6">{children}</main>

      {/* Mobile Bottom Navigation */}
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur md:hidden">
        <div
          className={`grid h-16 ${
            navItems.length === 4 ? "grid-cols-4" : "grid-cols-3"
          }`}
        >
          {navItems.map((item) => {
            const active =
              item.href === "/plots"
                ? pathname === "/plots"
                : pathname.startsWith(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition ${
                  active ? "text-emerald-700" : "text-slate-500"
                }`}
              >
                <Icon
                  className={`h-5 w-5 ${
                    active ? "stroke-[2.25]" : "stroke-[1.75]"
                  }`}
                />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
