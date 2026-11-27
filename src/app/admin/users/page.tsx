"use client";

import React, { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  CheckCircle2,
  Copy,
  KeyRound,
  Plus,
  Search,
  Trash2,
  UserCheck,
  UserX,
  X,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { formatShortDate } from "@/lib/format";
import { useAppStore } from "@/lib/store";
import type { UserRole } from "@/lib/types";
import { createUserSchema } from "@/lib/validation";

export default function AdminUsersPage() {
  const {
    currentUser,
    users,
    auditLogs,
    createUser,
    toggleUserActive,
    resetUserPassword,
    deleteUser,
  } = useAppStore();

  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<"all" | UserRole>("all");
  const [createOpen, setCreateOpen] = useState(false);
  const [resetTargetId, setResetTargetId] = useState<string | null>(null);
  const [tempResetPw, setTempResetPw] = useState("Reset@2026");

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<UserRole>("member");
  const [temporaryPassword, setTemporaryPassword] = useState("Welcome@2026");
  const [formError, setFormError] = useState<string | null>(null);
  const [createdNotice, setCreatedNotice] = useState<string | null>(null);

  const filteredUsers = useMemo(() => {
    const q = query.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== "all" && u.role !== roleFilter) return false;
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q)
      );
    });
  }, [users, query, roleFilter]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const parsed = createUserSchema.safeParse({
      name,
      email,
      role,
      temporaryPassword,
    });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? "Invalid user details");
      return;
    }

    const res = await createUser(parsed.data);
    if (!res.ok) {
      setFormError(res.error ?? "Failed to create user");
      return;
    }

    setCreatedNotice(
      `Created ${parsed.data.email} with temporary password "${parsed.data.temporaryPassword}". First login will force a password change.`
    );
    setName("");
    setEmail("");
    setRole("member");
    setTemporaryPassword("Welcome@2026");
    setCreateOpen(false);
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTargetId || tempResetPw.length < 8) return;
    await resetUserPassword(resetTargetId, tempResetPw);
    setResetTargetId(null);
    setTempResetPw("Reset@2026");
  };

  return (
    <AppShell requireAdmin>
      <div className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-lg font-semibold tracking-tight text-zinc-900">
              Admin → Users
            </h1>
            <p className="text-xs text-zinc-500">
              Manage team accounts, roles, temporary passwords, and active
              status. Public signups remain disabled.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setFormError(null);
              setCreateOpen(true);
            }}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-zinc-900 px-3.5 text-xs font-medium text-white hover:bg-zinc-800"
          >
            <Plus className="h-3.5 w-3.5" />
            Create User
          </button>
        </div>

        {createdNotice && (
          <div className="animate-pop-in flex items-start justify-between gap-3 rounded-lg border border-zinc-200 bg-white px-3.5 py-2.5 text-xs text-zinc-800">
            <div className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <span>{createdNotice}</span>
            </div>
            <button
              type="button"
              onClick={() => setCreatedNotice(null)}
              className="text-zinc-400 hover:text-zinc-700"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-zinc-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search users by name or email…"
              className="h-9 w-full rounded-lg border border-zinc-200 bg-white pl-9 pr-3 text-sm outline-none focus:border-zinc-900"
            />
          </div>
          <div className="flex gap-1.5">
            {(["all", "admin", "member"] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRoleFilter(r)}
                className={`h-9 rounded-lg border px-3 text-xs font-medium capitalize transition ${
                  roleFilter === r
                    ? "border-zinc-900 bg-zinc-900 text-white"
                    : "border-zinc-200 bg-white text-zinc-600 hover:border-zinc-300"
                }`}
              >
                {r}
              </button>
            ))}
          </div>
        </div>

        {/* Mobile Cards & Desktop Table */}
        <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white">
          <div className="divide-y divide-zinc-100 md:hidden">
            {filteredUsers.map((u) => {
              const isSelf = u.id === currentUser?.id;
              return (
                <div key={u.id} className="space-y-2.5 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-semibold text-zinc-900">
                        {u.name}
                      </div>
                      <div className="truncate text-xs text-zinc-500">{u.email}</div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2 text-[11px]">
                      <span className="rounded bg-zinc-100 px-1.5 py-0.5 font-medium capitalize text-zinc-700">
                        {u.role}
                      </span>
                      <span className="inline-flex items-center gap-1 text-zinc-600">
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            u.isActive ? "bg-emerald-500" : "bg-rose-500"
                          }`}
                        />
                        {u.isActive ? "Active" : "Inactive"}
                      </span>
                    </div>
                  </div>
                  {u.mustChangePassword && (
                    <div className="rounded-md bg-zinc-100 px-2.5 py-1 text-[11px] text-zinc-700">
                      Must change password on next login
                      {u.tempPasswordHint
                        ? ` · Temp: ${u.tempPasswordHint}`
                        : ""}
                    </div>
                  )}
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => setResetTargetId(u.id)}
                      className="inline-flex h-7 items-center gap-1 rounded-md border border-zinc-200 px-2.5 text-xs font-medium text-zinc-700"
                    >
                      <KeyRound className="h-3 w-3" /> Reset PW
                    </button>
                    {!isSelf && (
                      <>
                        <button
                          type="button"
                          onClick={() => toggleUserActive(u.id)}
                          className="inline-flex h-7 items-center gap-1 rounded-md border border-zinc-200 px-2.5 text-xs font-medium text-zinc-700"
                        >
                          {u.isActive ? (
                            <>
                              <UserX className="h-3 w-3 text-amber-600" />{" "}
                              Deactivate
                            </>
                          ) : (
                            <>
                              <UserCheck className="h-3 w-3 text-emerald-600" />{" "}
                              Activate
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteUser(u.id)}
                          className="inline-flex h-7 items-center gap-1 rounded-md border border-rose-200 px-2.5 text-xs font-medium text-rose-700"
                        >
                          <Trash2 className="h-3 w-3" /> Delete
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-zinc-200 bg-zinc-50 text-[11px] font-medium uppercase tracking-wider text-zinc-500">
                <tr>
                  <th className="px-4 py-2.5">User</th>
                  <th className="px-4 py-2.5">Role</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5">Password Policy</th>
                  <th className="px-4 py-2.5">Created</th>
                  <th className="px-4 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {filteredUsers.map((u) => {
                  const isSelf = u.id === currentUser?.id;
                  return (
                    <tr key={u.id} className="hover:bg-zinc-50/70">
                      <td className="px-4 py-3">
                        <div className="font-medium text-zinc-900">
                          {u.name}
                        </div>
                        <div className="text-[11px] text-zinc-500">
                          {u.email}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className="rounded bg-zinc-100 px-2 py-0.5 font-medium capitalize text-zinc-700">
                          {u.role}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center gap-1.5 text-zinc-700">
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              u.isActive ? "bg-emerald-500" : "bg-rose-500"
                            }`}
                          />
                          {u.isActive ? "Active" : "Deactivated"}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        {u.mustChangePassword ? (
                          <span className="rounded bg-zinc-100 px-2 py-0.5 text-zinc-700">
                            Must change{" "}
                            {u.tempPasswordHint
                              ? `(${u.tempPasswordHint})`
                              : ""}
                          </span>
                        ) : (
                          <span className="text-zinc-500">
                            User password set
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-zinc-500">
                        {formatShortDate(u.createdAt)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setResetTargetId(u.id)}
                            className="h-7 rounded-md border border-zinc-200 px-2.5 font-medium text-zinc-700 hover:bg-zinc-50"
                          >
                            Reset PW
                          </button>
                          {!isSelf && (
                            <>
                              <button
                                type="button"
                                onClick={() => toggleUserActive(u.id)}
                                className="h-7 rounded-md border border-zinc-200 px-2.5 font-medium text-zinc-700 hover:bg-zinc-50"
                              >
                                {u.isActive ? "Deactivate" : "Activate"}
                              </button>
                              <button
                                type="button"
                                onClick={() => deleteUser(u.id)}
                                className="h-7 rounded-md border border-rose-200 px-2.5 font-medium text-rose-700 hover:bg-rose-50"
                              >
                                Delete
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Audit Log */}
        <div className="rounded-xl border border-zinc-200 bg-white p-4">
          <h2 className="text-sm font-semibold text-zinc-900">
            Admin Audit Log
          </h2>
          <p className="text-xs text-zinc-500">
            Every account creation, password reset, and deactivation is logged.
          </p>
          <div className="mt-3 divide-y divide-zinc-100">
            {auditLogs.slice(0, 8).map((log) => (
              <div
                key={log.id}
                className="flex flex-col justify-between gap-1 py-2 text-xs sm:flex-row sm:items-center"
              >
                <div>
                  <span className="font-medium text-zinc-900">
                    {log.actorName}
                  </span>{" "}
                  <span className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-[11px] text-zinc-700">
                    {log.action}
                  </span>{" "}
                  <span className="text-zinc-600">{log.targetLabel}</span>
                </div>
                <span className="text-[11px] text-zinc-400">
                  {formatShortDate(log.timestamp)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Create User Modal */}
      {createOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div className="animate-backdrop-in fixed inset-0 z-[70] flex items-end justify-center bg-zinc-950/45 p-0 sm:items-center sm:p-4">
            <div className="animate-sheet-up max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-2xl bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-xl sm:rounded-xl sm:p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-zinc-900">
                Create Team Account
              </h2>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="rounded p-1 text-zinc-400 hover:bg-zinc-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1 text-xs text-zinc-500">
              Calls server-only <code>/api/admin/users</code> (service role key
              in Supabase mode). User is forced to change password on first
              login.
            </p>

            <form onSubmit={handleCreate} className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-700">
                  Full Name
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Tariq Mahmood"
                  className="h-9 w-full rounded-lg border border-zinc-200 px-3 text-sm outline-none focus:border-zinc-900"
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-700">
                  Email Address
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="tariq@plotpulse.pk"
                  className="h-9 w-full rounded-lg border border-zinc-200 px-3 text-sm outline-none focus:border-zinc-900"
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-700">
                    Role
                  </label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as UserRole)}
                    className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm outline-none focus:border-zinc-900"
                  >
                    <option value="member">Member</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-700">
                    Temporary Password
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      value={temporaryPassword}
                      onChange={(e) => setTemporaryPassword(e.target.value)}
                      className="h-9 w-full rounded-lg border border-zinc-200 px-3 pr-8 text-sm outline-none focus:border-zinc-900"
                      required
                    />
                    <button
                      type="button"
                      onClick={() =>
                        navigator.clipboard?.writeText(temporaryPassword)
                      }
                      title="Copy temporary password"
                      className="absolute right-2 top-2.5 text-zinc-400 hover:text-zinc-700"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              {formError && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  {formError}
                </div>
              )}

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="h-9 flex-1 rounded-lg border border-zinc-200 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-9 flex-1 rounded-lg bg-zinc-900 text-xs font-medium text-white hover:bg-zinc-800"
                >
                  Create Account
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* Reset Password Modal */}
      {resetTargetId &&
        typeof document !== "undefined" &&
        createPortal(
          <div className="animate-backdrop-in fixed inset-0 z-[70] flex items-end justify-center bg-zinc-950/45 p-0 sm:items-center sm:p-4">
            <div className="animate-sheet-up w-full max-w-sm rounded-t-2xl bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-xl sm:rounded-xl sm:p-6">
            <h2 className="text-sm font-semibold text-zinc-900">
              Reset Temporary Password
            </h2>
            <p className="mt-1 text-xs text-zinc-500">
              Sets <code>must_change_password = true</code> so the user must
              pick a new password at next sign-in.
            </p>
            <form onSubmit={handleResetPassword} className="mt-4 space-y-3">
              <input
                type="text"
                value={tempResetPw}
                onChange={(e) => setTempResetPw(e.target.value)}
                minLength={8}
                className="h-9 w-full rounded-lg border border-zinc-200 px-3 text-sm outline-none focus:border-zinc-900"
                required
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setResetTargetId(null)}
                  className="h-9 flex-1 rounded-lg border border-zinc-200 text-xs font-medium text-zinc-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-9 flex-1 rounded-lg bg-zinc-900 text-xs font-medium text-white"
                >
                  Reset Password
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}
    </AppShell>
  );
}
