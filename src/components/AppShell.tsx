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
  Plus,
  RotateCcw,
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
      <div className="flex min-h-screen items-center justify-center bg-zinc-50">
        <div className="flex items-center gap-2.5 text-xs font-medium text-zinc-500">
          <div className="h-4 w-4 animate-spin rounded-full border-2 border-zinc-900 border-t-transparent" />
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
    { href: "/plots/new", label: "Add Plot", icon: Plus },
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
    <div className="min-h-screen bg-zinc-50 pb-20 md:pb-10">
      {/* Minimal Top Bar */}
      <header className="sticky top-0 z-30 border-b border-zinc-200/80 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-8">
            <Link href="/plots" className="group flex items-center gap-2.5">
              <div className="flex h-7 w-7 items-center justify-center rounded-md bg-zinc-900 text-white transition-transform duration-200 group-hover:scale-105 group-active:scale-95">
                <Building2 className="h-3.5 w-3.5" />
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-sm font-semibold tracking-tight text-zinc-900">
                  PlotPulse PK
                </span>
                <span className="hidden text-[11px] text-zinc-400 sm:inline">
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
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`rounded-md px-2.5 py-1.5 text-[13px] font-medium transition ${
                      active
                        ? "bg-zinc-100 text-zinc-900"
                        : "text-zinc-500 hover:bg-zinc-50 hover:text-zinc-900"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden items-center gap-1.5 text-[11px] font-medium text-zinc-500 sm:inline-flex">
              <span className="relative flex h-2 w-2">
                <span
                  className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-60 ${
                    dataMode === "mock" ? "bg-amber-400" : "bg-emerald-400"
                  }`}
                />
                <span
                  className={`relative inline-flex h-2 w-2 rounded-full ${
                    dataMode === "mock" ? "bg-amber-500" : "bg-emerald-500"
                  }`}
                />
              </span>
              {dataMode === "mock" ? "Mock Data Mode" : "Supabase Live"}
            </span>

            <div className="relative">
              <button
                type="button"
                onClick={() => setSwitcherOpen((o) => !o)}
                className="flex items-center gap-2 rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-left text-xs transition duration-150 hover:border-zinc-300 active:scale-[0.98]"
              >
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-zinc-900 text-[10px] font-semibold text-white">
                  {currentUser.name
                    .split(" ")
                    .map((n) => n[0])
                    .join("")
                    .slice(0, 2)}
                </span>
                <span className="hidden font-medium text-zinc-800 sm:inline">
                  {currentUser.name}
                </span>
                <span className="hidden text-[11px] text-zinc-400 sm:inline">
                  · {currentUser.role}
                </span>
                <ChevronDown
                  className={`h-3.5 w-3.5 text-zinc-400 transition-transform duration-200 ${
                    switcherOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              {switcherOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setSwitcherOpen(false)}
                  />
                  <div className="animate-pop-in absolute right-0 z-50 mt-1.5 w-68 origin-top-right rounded-xl border border-zinc-200 bg-white p-1.5 shadow-lg">
                    <div className="border-b border-zinc-100 px-2.5 py-2">
                      <p className="text-xs font-semibold text-zinc-900">
                        {currentUser.name}
                      </p>
                      <p className="text-[11px] text-zinc-500">
                        {currentUser.email} · {currentUser.role.toUpperCase()}
                      </p>
                    </div>

                    {dataMode === "mock" && (
                      <div className="py-1">
                        <p className="px-2.5 py-1 text-[10px] font-medium uppercase tracking-wider text-zinc-400">
                          Switch Demo Persona
                        </p>
                        {users.map((u) => (
                          <button
                            key={u.id}
                            type="button"
                            onClick={() => handleSwitchUser(u.id)}
                            className={`flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left text-xs transition ${
                              u.id === currentUser.id
                                ? "bg-zinc-100 text-zinc-900"
                                : "text-zinc-600 hover:bg-zinc-50"
                            }`}
                          >
                            <div>
                              <div className="flex items-center gap-1.5 font-medium">
                                {u.name}
                                {!u.isActive && (
                                  <span className="text-[10px] text-rose-600">
                                    Inactive
                                  </span>
                                )}
                                {u.mustChangePassword && u.isActive && (
                                  <span className="text-[10px] text-amber-600">
                                    Temp PW
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-zinc-400">
                                {u.role} · {u.email}
                              </div>
                            </div>
                            {u.id === currentUser.id && (
                              <UserCheck className="h-3.5 w-3.5 text-zinc-900" />
                            )}
                          </button>
                        ))}
                      </div>
                    )}

                    <div className="flex flex-col gap-0.5 border-t border-zinc-100 pt-1">
                      {dataMode === "mock" && (
                        <button
                          type="button"
                          onClick={() => {
                            resetMockData();
                            setSwitcherOpen(false);
                          }}
                          className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-xs text-zinc-600 hover:bg-zinc-50"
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
                        className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-xs text-rose-600 hover:bg-rose-50"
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
        <div className="mx-auto mt-3 max-w-6xl px-4 sm:px-6">
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs text-rose-800">
            {switchBanner}
          </div>
        </div>
      )}

      {/* Main Content */}
      <main
        key={pathname}
        className="animate-fade-up mx-auto max-w-6xl px-4 py-4 sm:px-6 sm:py-6"
      >
        {children}
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-zinc-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
        <div
          className={`grid h-15 ${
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
                className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition ${
                  active ? "text-zinc-900" : "text-zinc-400"
                }`}
              >
                <Icon
                  className={`h-4.5 w-4.5 ${
                    active ? "stroke-[2.2]" : "stroke-[1.75]"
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
