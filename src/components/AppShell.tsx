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
  X,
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
  const [devBannerDismissed, setDevBannerDismissed] = useState(false);

  const showMockBanner =
    process.env.NODE_ENV !== "production" &&
    dataMode === "mock" &&
    !devBannerDismissed;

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
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg-page)]">
        <div className="flex items-center gap-2 text-[13px] text-[var(--text-secondary)]">
          <div className="h-4 w-4 animate-spin rounded-full border-2 border-[var(--text-primary)] border-t-transparent" />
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
    <div className="min-h-screen bg-[var(--bg-page)] pb-20 md:pb-12">
      {/* Slim dismissible Mock Data banner only outside production */}
      {showMockBanner && (
        <div className="border-b border-[var(--border-default)] bg-[var(--bg-subtle)]">
          <div className="mx-auto flex h-8 max-w-7xl items-center justify-between px-6 text-[12px] text-[var(--text-secondary)]">
            <span>Mock Data Mode · Local sample dataset</span>
            <button
              type="button"
              onClick={() => setDevBannerDismissed(true)}
              aria-label="Dismiss mock mode banner"
              className="rounded p-0.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/20"
            >
              <X className="h-4 w-4" strokeWidth={1.5} />
            </button>
          </div>
        </div>
      )}

      {/* Minimal 56px Top Header */}
      <header className="sticky top-0 z-30 border-b border-[var(--border-default)] bg-[var(--bg-surface)]">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-6">
          <div className="flex h-full items-center gap-8">
            <Link
              href="/plots"
              className="flex items-center gap-2 text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/20"
            >
              <Building2
                className="h-4 w-4 text-[var(--text-primary)]"
                strokeWidth={1.5}
              />
              <span className="text-[14px] font-semibold tracking-tight">
                PlotPulse PK
              </span>
            </Link>

            {/* Plain-text Desktop Nav with 2px bottom underline */}
            <nav className="hidden h-full items-center gap-6 md:flex">
              {navItems.map((item) => {
                const active =
                  item.href === "/plots"
                    ? pathname === "/plots"
                    : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`inline-flex h-full items-center border-b-2 text-[14px] font-medium transition-colors duration-150 focus-visible:outline-none ${
                      active
                        ? "border-[var(--text-primary)] text-[var(--text-primary)]"
                        : "border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          {/* Right side: Avatar + Name only */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setSwitcherOpen((o) => !o)}
              aria-expanded={switcherOpen}
              className="flex items-center gap-2 rounded-[var(--radius-control)] px-2 py-1.5 text-[14px] text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/20"
            >
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--accent)] text-[12px] font-medium text-white">
                {currentUser.name
                  .split(" ")
                  .map((n) => n[0])
                  .join("")
                  .slice(0, 2)}
              </span>
              <span className="hidden font-medium sm:inline">
                {currentUser.name}
              </span>
              <ChevronDown
                className={`h-4 w-4 text-[var(--text-secondary)] transition-transform duration-150 ${
                  switcherOpen ? "rotate-180" : ""
                }`}
                strokeWidth={1.5}
              />
            </button>

            {switcherOpen && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setSwitcherOpen(false)}
                />
                <div className="animate-pop-in absolute right-0 z-50 mt-1.5 w-68 origin-top-right rounded-[var(--radius-card)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-1.5 shadow-sm">
                  <div className="border-b border-[var(--border-default)] px-2.5 py-2">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[14px] font-medium text-[var(--text-primary)]">
                        {currentUser.name}
                      </p>
                      <span className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[12px] font-medium capitalize text-[var(--text-secondary)]">
                        {currentUser.role}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[12px] text-[var(--text-secondary)]">
                      {currentUser.email}
                    </p>
                  </div>

                  {dataMode === "mock" && (
                    <div className="py-1">
                      <p className="px-2.5 py-1 text-[12px] font-medium text-[var(--text-secondary)]">
                        Switch Demo Persona
                      </p>
                      {users.map((u) => (
                        <button
                          key={u.id}
                          type="button"
                          onClick={() => handleSwitchUser(u.id)}
                          className={`flex w-full items-center justify-between rounded-[var(--radius-control)] px-2.5 py-1.5 text-left text-[13px] transition-colors ${
                            u.id === currentUser.id
                              ? "bg-[var(--bg-subtle)] text-[var(--text-primary)]"
                              : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                          }`}
                        >
                          <div>
                            <div className="flex items-center gap-1.5 font-medium text-[var(--text-primary)]">
                              {u.name}
                              {!u.isActive && (
                                <span className="text-[12px] text-[var(--text-secondary)]">
                                  (Inactive)
                                </span>
                              )}
                              {u.mustChangePassword && u.isActive && (
                                <span className="text-[12px] text-[var(--text-secondary)]">
                                  (Temp PW)
                                </span>
                              )}
                            </div>
                            <div className="text-[12px] text-[var(--text-secondary)]">
                              {u.role} · {u.email}
                            </div>
                          </div>
                          {u.id === currentUser.id && (
                            <UserCheck
                              className="h-4 w-4 text-[var(--text-primary)]"
                              strokeWidth={1.5}
                            />
                          )}
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="flex flex-col gap-0.5 border-t border-[var(--border-default)] pt-1">
                    {dataMode === "mock" && (
                      <button
                        type="button"
                        onClick={() => {
                          resetMockData();
                          setSwitcherOpen(false);
                        }}
                        className="flex w-full items-center gap-2 rounded-[var(--radius-control)] px-2.5 py-1.5 text-[13px] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                      >
                        <RotateCcw className="h-4 w-4" strokeWidth={1.5} />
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
                      className="flex w-full items-center gap-2 rounded-[var(--radius-control)] px-2.5 py-1.5 text-[13px] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                    >
                      <LogOut className="h-4 w-4" strokeWidth={1.5} />
                      Sign out
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </header>

      {switchBanner && (
        <div className="mx-auto mt-3 max-w-7xl px-6">
          <div className="rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3.5 py-2 text-[13px] text-[var(--text-primary)]">
            {switchBanner}
          </div>
        </div>
      )}

      {/* Main Content */}
      <main
        key={pathname}
        className="animate-page-in mx-auto max-w-7xl px-6 py-6"
      >
        {children}
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--border-default)] bg-[var(--bg-surface)] pb-[env(safe-area-inset-bottom)] md:hidden">
        <div
          className={`grid h-14 ${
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
                className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[12px] font-medium transition-colors ${
                  active
                    ? "text-[var(--text-primary)]"
                    : "text-[var(--text-secondary)]"
                }`}
              >
                <Icon className="h-4 w-4" strokeWidth={1.5} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
