"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, Lock, ShieldCheck } from "lucide-react";
import { useAppStore } from "@/lib/store";
import { changePasswordSchema } from "@/lib/validation";

export default function ChangePasswordPage() {
  const router = useRouter();
  const { hydrated, currentUser, completeForcedPasswordChange, signOut } =
    useAppStore();

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!hydrated) return;
    if (!currentUser) {
      router.replace("/login");
    } else if (!currentUser.mustChangePassword) {
      router.replace("/plots");
    }
  }, [hydrated, currentUser, router]);

  if (!hydrated || !currentUser) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsed = changePasswordSchema.safeParse({
      newPassword,
      confirmPassword,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Check password fields");
      return;
    }

    const res = await completeForcedPasswordChange(parsed.data.newPassword);
    if (!res.ok) {
      setError(res.error ?? "Failed to update password");
      return;
    }
    router.replace("/plots");
  };

  return (
    <div className="flex min-h-screen flex-col justify-center bg-zinc-50 px-4 py-10">
      <div className="mx-auto w-full max-w-sm rounded-xl border border-zinc-200 bg-white p-5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-100 text-zinc-900">
            <KeyRound className="h-4 w-4" />
          </div>
          <div>
            <h1 className="text-sm font-semibold text-zinc-900">
              Password Change Required
            </h1>
            <p className="text-[11px] text-zinc-500">
              First-login security gate for {currentUser.email}
            </p>
          </div>
        </div>

        <p className="mt-3.5 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-[11px] text-zinc-600">
          Your account was created with an administrator temporary password (
          <code>must_change_password = true</code>). Set a personal password to
          unlock listings and analytics.
        </p>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-700">
              New Password (min 8 chars, letters + numbers)
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-zinc-400" />
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Enter new password"
                className="h-9 w-full rounded-lg border border-zinc-200 pl-9 pr-3 text-sm outline-none focus:border-zinc-900"
                required
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-700">
              Confirm New Password
            </label>
            <div className="relative">
              <ShieldCheck className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-zinc-400" />
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
                className="h-9 w-full rounded-lg border border-zinc-200 pl-9 pr-3 text-sm outline-none focus:border-zinc-900"
                required
              />
            </div>
          </div>

          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {error}
            </div>
          )}

          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={async () => {
                await signOut();
                router.push("/login");
              }}
              className="h-9 rounded-lg border border-zinc-200 px-3.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
            >
              Sign out
            </button>
            <button
              type="submit"
              className="h-9 flex-1 rounded-lg bg-zinc-900 px-4 text-xs font-medium text-white hover:bg-zinc-800"
            >
              Save Password & Continue
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
