"use client";

import React, { useMemo, useState } from "react";
import {
  CheckCircle2,
  Copy,
  KeyRound,
  Plus,
  Search,
  Shield,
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

  // Create form state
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
      <div className="space-y-5">
        {/* Header */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900">
              Admin → Users
            </h1>
            <p className="text-xs text-slate-500">
              Manage team accounts, roles, temporary passwords, and active status.
              Public signups remain disabled.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setFormError(null);
              setCreateOpen(true);
            }}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-emerald-800"
          >
            <Plus className="h-4 w-4" />
            Create User
          </button>
        </div>

        {createdNotice && (
          <div className="flex items-start justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900">
            <div className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
              <span>{createdNotice}</span>
            </div>
            <button
              type="button"
              onClick={() => setCreatedNotice(null)}
              className="text-emerald-700 hover:text-emerald-900"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Search & Role Filter */}
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search users by name or email…"
              className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-emerald-600"
            />
          </div>
          <div className="flex gap-1.5">
            {(["all", "admin", "member"] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRoleFilter(r)}
                className={`rounded-xl border px-3 py-2 text-xs font-semibold capitalize transition ${
                  roleFilter === r
                    ? "border-emerald-600 bg-emerald-50 text-emerald-800"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                {r}
              </button>
            ))}
          </div>
        </div>

        {/* User Cards (Mobile) & Table (Desktop) */}
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <div className="divide-y divide-slate-100 md:hidden">
            {filteredUsers.map((u) => {
              const isSelf = u.id === currentUser?.id;
              return (
                <div key={u.id} className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-semibold text-slate-900">{u.name}</div>
                      <div className="text-xs text-slate-500">{u.email}</div>
                    </div>
                    <div className="flex flex-wrap justify-end gap-1">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                          u.role === "admin"
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {u.role}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          u.isActive
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-rose-100 text-rose-700"
                        }`}
                      >
                        {u.isActive ? "Active" : "Inactive"}
                      </span>
                    </div>
                  </div>
                  {u.mustChangePassword && (
                    <div className="rounded-lg bg-amber-50 px-2.5 py-1.5 text-[11px] font-medium text-amber-800">
                      Must change password on next login
                      {u.tempPasswordHint ? ` · Temp: ${u.tempPasswordHint}` : ""}
                    </div>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setResetTargetId(u.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700"
                    >
                      <KeyRound className="h-3.5 w-3.5" /> Reset PW
                    </button>
                    {!isSelf && (
                      <>
                        <button
                          type="button"
                          onClick={() => toggleUserActive(u.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700"
                        >
                          {u.isActive ? (
                            <>
                              <UserX className="h-3.5 w-3.5 text-amber-600" /> Deactivate
                            </>
                          ) : (
                            <>
                              <UserCheck className="h-3.5 w-3.5 text-emerald-600" /> Activate
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteUser(u.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1.5 text-xs font-medium text-rose-700"
                        >
                          <Trash2 className="h-3.5 w-3.5" /> Delete
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Password Policy</th>
                  <th className="px-4 py-3">Created</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredUsers.map((u) => {
                  const isSelf = u.id === currentUser?.id;
                  return (
                    <tr key={u.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">{u.name}</div>
                        <div className="text-xs text-slate-500">{u.email}</div>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
                            u.role === "admin"
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-slate-100 text-slate-700"
                          }`}
                        >
                          {u.role === "admin" && <Shield className="h-3 w-3" />}
                          {u.role}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            u.isActive
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-rose-100 text-rose-700"
                          }`}
                        >
                          {u.isActive ? "Active" : "Deactivated"}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {u.mustChangePassword ? (
                          <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-0.5 font-medium text-amber-800">
                            Must change{" "}
                            {u.tempPasswordHint ? `(${u.tempPasswordHint})` : ""}
                          </span>
                        ) : (
                          <span className="text-slate-500">User password set</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500">
                        {formatShortDate(u.createdAt)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setResetTargetId(u.id)}
                            title="Reset temporary password"
                            className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                          >
                            Reset PW
                          </button>
                          {!isSelf && (
                            <>
                              <button
                                type="button"
                                onClick={() => toggleUserActive(u.id)}
                                className={`rounded-lg border px-2.5 py-1 text-xs font-medium ${
                                  u.isActive
                                    ? "border-amber-200 text-amber-800 hover:bg-amber-50"
                                    : "border-emerald-200 text-emerald-800 hover:bg-emerald-50"
                                }`}
                              >
                                {u.isActive ? "Deactivate" : "Activate"}
                              </button>
                              <button
                                type="button"
                                onClick={() => deleteUser(u.id)}
                                className="rounded-lg border border-rose-200 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50"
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
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <h2 className="text-sm font-bold text-slate-900">
            Admin Audit Log
          </h2>
          <p className="text-xs text-slate-500">
            Every account creation, password reset, and deactivation is logged.
          </p>
          <div className="mt-3 divide-y divide-slate-100">
            {auditLogs.slice(0, 8).map((log) => (
              <div
                key={log.id}
                className="flex flex-col justify-between gap-1 py-2 text-xs sm:flex-row sm:items-center"
              >
                <div>
                  <span className="font-semibold text-slate-900">
                    {log.actorName}
                  </span>{" "}
                  <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-700">
                    {log.action}
                  </span>{" "}
                  <span className="text-slate-600">{log.targetLabel}</span>
                </div>
                <span className="text-[11px] text-slate-400">
                  {formatShortDate(log.timestamp)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Create User Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 sm:items-center sm:p-4">
          <div className="w-full max-w-md rounded-t-2xl bg-white p-6 shadow-xl sm:rounded-2xl">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                Create Team Account
              </h2>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Calls server-only <code>/api/admin/users</code> (service role key in
              Supabase mode). User is forced to change password on first login.
            </p>

            <form onSubmit={handleCreate} className="mt-4 space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Full Name
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Tariq Mahmood"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-600"
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Email Address
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="tariq@plotpulse.pk"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-600"
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Role
                  </label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as UserRole)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-600"
                  >
                    <option value="member">Member</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Temporary Password
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      value={temporaryPassword}
                      onChange={(e) => setTemporaryPassword(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 pr-8 text-sm outline-none focus:border-emerald-600"
                      required
                    />
                    <button
                      type="button"
                      onClick={() =>
                        navigator.clipboard?.writeText(temporaryPassword)
                      }
                      title="Copy temporary password"
                      className="absolute right-2 top-2.5 text-slate-400 hover:text-slate-700"
                    >
                      <Copy className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>

              {formError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800">
                  {formError}
                </div>
              )}

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="flex-1 rounded-xl border border-slate-200 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 rounded-xl bg-emerald-700 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800"
                >
                  Create Account
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reset Password Modal */}
      {resetTargetId && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 sm:items-center sm:p-4">
          <div className="w-full max-w-sm rounded-t-2xl bg-white p-6 shadow-xl sm:rounded-2xl">
            <h2 className="text-base font-bold text-slate-900">
              Reset Temporary Password
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Sets <code>must_change_password = true</code> so the user must pick a
              new password at next sign-in.
            </p>
            <form onSubmit={handleResetPassword} className="mt-4 space-y-3">
              <input
                type="text"
                value={tempResetPw}
                onChange={(e) => setTempResetPw(e.target.value)}
                minLength={8}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-600"
                required
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setResetTargetId(null)}
                  className="flex-1 rounded-xl border border-slate-200 py-2 text-sm font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 rounded-xl bg-emerald-700 py-2 text-sm font-semibold text-white"
                >
                  Reset Password
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
