"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Building2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { useAppStore } from "@/lib/store";
import { signInSchema } from "@/lib/validation";

export default function LoginPage() {
  const router = useRouter();
  const { dataMode, users, signIn, switchDemoUser } = useAppStore();

  const [email, setEmail] = useState(
    dataMode === "mock" ? "admin@plotpulse.pk" : ""
  );
  const [password, setPassword] = useState(
    dataMode === "mock" ? "Admin@2026" : ""
  );
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsed = signInSchema.safeParse({ email, password });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Invalid credentials");
      return;
    }

    setSubmitting(true);
    const res = await signIn(parsed.data.email, parsed.data.password);
    setSubmitting(false);

    if (!res.ok) {
      setError(res.error ?? "Sign in failed");
      return;
    }

    if (res.mustChangePassword) {
      router.push("/change-password");
    } else {
      router.push("/plots");
    }
  };

  const handleQuickLogin = (userId: string) => {
    setError(null);
    const res = switchDemoUser(userId);
    if (!res.ok) {
      setError(res.error ?? "Account blocked");
      return;
    }
    if (res.mustChangePassword) {
      router.push("/change-password");
    } else {
      router.push("/plots");
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-center bg-zinc-50 px-4 py-10">
      <div className="animate-fade-up mx-auto w-full max-w-sm space-y-5">
        <div className="space-y-1.5 text-center">
          <div className="mx-auto flex h-9 w-9 items-center justify-center rounded-lg bg-zinc-900 text-white">
            <Building2 className="h-4 w-4" />
          </div>
          <h1 className="text-lg font-semibold tracking-tight text-zinc-900">
            PlotPulse PK
          </h1>
          <p className="text-xs text-zinc-500">
            Private Plot Registry & Market Intelligence (ISB / RWP)
          </p>
        </div>

        <div className="rounded-xl border border-zinc-200 bg-white p-5">
          <div className="mb-4 flex items-start gap-2 rounded-lg border border-zinc-200/80 bg-zinc-50 px-3 py-2 text-[11px] text-zinc-600">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-zinc-500" />
            <span>
              Public signup is disabled. Accounts are provisioned exclusively by an
              administrator.
            </span>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-700">
                Email Address
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-zinc-400" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="h-9 w-full rounded-lg border border-zinc-200 bg-white pl-9 pr-3 text-sm text-zinc-900 outline-none transition focus:border-zinc-900"
                  required
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-700">
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-zinc-400" />
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="h-9 w-full rounded-lg border border-zinc-200 bg-white pl-9 pr-9 text-sm text-zinc-900 outline-none transition focus:border-zinc-900"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-2 top-1.5 rounded p-1 text-zinc-400 hover:text-zinc-700"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            {error && (
              <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="h-9 w-full rounded-lg bg-zinc-900 text-xs font-medium text-white transition duration-150 hover:bg-zinc-800 active:scale-[0.98] disabled:opacity-60"
            >
              {submitting ? "Signing in…" : "Sign in"}
            </button>
          </form>
        </div>

        {dataMode === "mock" && (
          <div className="rounded-xl border border-zinc-200 bg-white p-3.5">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-[11px] font-medium uppercase tracking-wider text-zinc-400">
                Mock Mode — Quick Demo Accounts
              </h2>
              <span className="text-[10px] font-medium text-zinc-400">
                Frontend Preview
              </span>
            </div>
            <div className="divide-y divide-zinc-100">
              {users.map((u) => (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => handleQuickLogin(u.id)}
                  className="flex w-full items-center justify-between py-2 text-left text-xs transition hover:bg-zinc-50"
                >
                  <div>
                    <div className="font-medium text-zinc-900">{u.name}</div>
                    <div className="text-[11px] text-zinc-500">
                      {u.email} · {u.role}
                      {u.mustChangePassword && u.tempPasswordHint
                        ? ` · Temp PW: ${u.tempPasswordHint}`
                        : ""}
                    </div>
                  </div>
                  {!u.isActive ? (
                    <span className="text-[10px] font-medium text-rose-600">
                      Inactive
                    </span>
                  ) : u.mustChangePassword ? (
                    <span className="text-[10px] font-medium text-amber-600">
                      1st Login
                    </span>
                  ) : (
                    <UserCheck className="h-3.5 w-3.5 text-zinc-400" />
                  )}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
