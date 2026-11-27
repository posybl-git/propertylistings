"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  AREAS,
  BLOCKS,
  CITIES,
  INITIAL_AUDIT_LOGS,
  INITIAL_PLOTS,
  INITIAL_USERS,
  SIZE_PRESETS,
} from "./mock-data";
import { computeDerivedPlotMetrics } from "./format";
import { createSupabaseBrowserClient } from "./supabase/client";
import type {
  Area,
  AuditLogEntry,
  Block,
  City,
  PlotFeatures,
  PlotListing,
  PlotStatus,
  UserProfile,
  UserRole,
} from "./types";

interface CreateUserInput {
  name: string;
  email: string;
  role: UserRole;
  temporaryPassword: string;
}

export interface UpsertPlotInput {
  cityId: number;
  areaId: number;
  blockId: number;
  plotNumber: string;
  lengthFt: number;
  widthFt: number;
  price: number;
  askingPrice?: number;
  status: PlotStatus;
  features: PlotFeatures;
  contact: string;
  notes: string;
  photos?: string[];
  priceChangeNote?: string;
}

type ActionResult = {
  ok: boolean;
  error?: string;
  mustChangePassword?: boolean;
};

interface AppStoreContextValue {
  hydrated: boolean;
  dataMode: "mock" | "supabase";
  currentUser: UserProfile | null;
  users: UserProfile[];
  plots: PlotListing[];
  cities: City[];
  areas: Area[];
  blocks: Block[];
  sizePresets: typeof SIZE_PRESETS;
  auditLogs: AuditLogEntry[];

  // Auth actions
  signIn: (email: string, password: string) => Promise<ActionResult>;
  switchDemoUser: (userId: string) => ActionResult;
  signOut: () => Promise<void>;
  completeForcedPasswordChange: (newPassword: string) => Promise<ActionResult>;

  // Admin user management
  createUser: (input: CreateUserInput) => Promise<ActionResult>;
  toggleUserActive: (userId: string) => Promise<void>;
  resetUserPassword: (userId: string, tempPassword: string) => Promise<void>;
  deleteUser: (userId: string) => Promise<void>;

  // Plots CRUD
  addPlot: (input: UpsertPlotInput) => Promise<ActionResult>;
  updatePlot: (plotId: number, input: UpsertPlotInput) => Promise<ActionResult>;
  deletePlot: (plotId: number) => Promise<ActionResult>;
  canEditPlot: (plot: PlotListing) => boolean;
  findDuplicatePlot: (
    areaId: number,
    blockId: number,
    plotNumber: string,
    excludeId?: number
  ) => PlotListing | undefined;
  resetMockData: () => void;
}

const STORAGE_KEY = "plotpulse_mock_state_v3";

interface PersistedState {
  currentUserId: string | null;
  users: UserProfile[];
  plots: PlotListing[];
  auditLogs: AuditLogEntry[];
}

const AppStoreContext = createContext<AppStoreContextValue | null>(null);

export function AppStoreProvider({ children }: { children: React.ReactNode }) {
  const dataMode: "mock" | "supabase" =
    process.env.NEXT_PUBLIC_DATA_MODE === "supabase" ? "supabase" : "mock";

  const [hydrated, setHydrated] = useState(false);
  const [currentUserId, setCurrentUserId] = useState<string | null>(
    dataMode === "mock" ? "usr-admin-1" : null
  );
  const [users, setUsers] = useState<UserProfile[]>(
    dataMode === "mock" ? INITIAL_USERS : []
  );
  const [plots, setPlots] = useState<PlotListing[]>(
    dataMode === "mock" ? INITIAL_PLOTS : []
  );
  const [cities, setCities] = useState<City[]>(CITIES);
  const [areas, setAreas] = useState<Area[]>(AREAS);
  const [blocks, setBlocks] = useState<Block[]>(BLOCKS);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>(
    dataMode === "mock" ? INITIAL_AUDIT_LOGS : []
  );

  const loadSupabaseData = useCallback(async () => {
    const supabase = createSupabaseBrowserClient();
    const {
      data: { user: authUser },
    } = await supabase.auth.getUser();

    if (!authUser) {
      setCurrentUserId(null);
      setUsers([]);
      setPlots([]);
      setAuditLogs([]);
      setHydrated(true);
      return;
    }

    // Fetch current user's profile
    const { data: myProfile } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", authUser.id)
      .single();

    if (!myProfile || !myProfile.is_active) {
      await supabase.auth.signOut();
      setCurrentUserId(null);
      setHydrated(true);
      return;
    }

    const mappedSelf: UserProfile = {
      id: myProfile.id,
      name: myProfile.name,
      email: myProfile.email,
      role: myProfile.role,
      isActive: myProfile.is_active,
      mustChangePassword: myProfile.must_change_password,
      createdAt: myProfile.created_at,
    };

    setCurrentUserId(myProfile.id);

    // Fetch lookups, plots, price_history, and (if admin) profiles & audit_log
    const [citiesRes, areasRes, blocksRes, plotsRes, historyRes] =
      await Promise.all([
        supabase.from("cities").select("*").order("sort_order"),
        supabase.from("areas").select("*").order("sort_order"),
        supabase.from("blocks").select("*").order("sort_order"),
        supabase.from("plots").select("*").order("created_at", { ascending: false }),
        supabase
          .from("price_history")
          .select("*")
          .order("recorded_at", { ascending: true }),
      ]);

    if (citiesRes.data && citiesRes.data.length > 0) {
      setCities(citiesRes.data.map((c) => ({ id: c.id, name: c.name, slug: c.slug })));
    }
    if (areasRes.data && areasRes.data.length > 0) {
      setAreas(
        areasRes.data.map((a) => ({
          id: a.id,
          cityId: a.city_id,
          name: a.name,
          slug: a.slug,
          sqftPerMarla: Number(a.sqft_per_marla),
        }))
      );
    }
    if (blocksRes.data && blocksRes.data.length > 0) {
      setBlocks(
        blocksRes.data.map((b) => ({
          id: b.id,
          areaId: b.area_id,
          name: b.name,
          slug: b.slug,
        }))
      );
    }

    let profileList: UserProfile[] = [mappedSelf];
    if (myProfile.role === "admin") {
      const [allProfilesRes, auditRes] = await Promise.all([
        supabase.from("profiles").select("*").order("created_at", { ascending: false }),
        supabase
          .from("audit_log")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(30),
      ]);

      if (allProfilesRes.data) {
        profileList = allProfilesRes.data.map((p) => ({
          id: p.id,
          name: p.name,
          email: p.email,
          role: p.role,
          isActive: p.is_active,
          mustChangePassword: p.must_change_password,
          createdAt: p.created_at,
        }));
      }

      if (auditRes.data) {
        const nameById = new Map(profileList.map((u) => [u.id, u.name]));
        setAuditLogs(
          auditRes.data.map((a) => ({
            id: String(a.id),
            actorName: nameById.get(a.actor_id) ?? "Admin",
            action: a.action,
            targetLabel: a.target_id ?? "",
            timestamp: a.created_at,
          }))
        );
      }
    }
    setUsers(profileList);

    const nameById = new Map(profileList.map((u) => [u.id, u.name]));
    const historyByPlot = new Map<
      number,
      { id: string; price: number; recordedAt: string }[]
    >();
    if (historyRes.data) {
      for (const h of historyRes.data) {
        const list = historyByPlot.get(h.plot_id) ?? [];
        list.push({
          id: String(h.id),
          price: Number(h.price),
          recordedAt: h.recorded_at,
        });
        historyByPlot.set(h.plot_id, list);
      }
    }

    if (plotsRes.data) {
      setPlots(
        plotsRes.data.map((p) => ({
          id: p.id,
          cityId: p.city_id,
          areaId: p.area_id,
          blockId: p.block_id,
          plotNumber: p.plot_number,
          lengthFt: Number(p.length_ft),
          widthFt: Number(p.width_ft),
          sqFt: Number(p.sq_ft),
          marlaLabel: p.marla_label,
          price: Number(p.price),
          askingPrice: p.asking_price ? Number(p.asking_price) : undefined,
          status: p.status,
          features: p.features ?? { corner: false, parkFacing: false, mainRoad: false },
          contact: p.contact ?? "",
          notes: p.notes ?? "",
          photos: p.photos ?? [],
          createdBy: p.created_by,
          createdByName: nameById.get(p.created_by) ?? "Team Member",
          createdAt: p.created_at,
          updatedAt: p.updated_at,
          priceHistory: historyByPlot.get(p.id) ?? [
            { id: `init-${p.id}`, price: Number(p.price), recordedAt: p.created_at },
          ],
        }))
      );
    }

    setHydrated(true);
  }, []);

  useEffect(() => {
    if (dataMode === "supabase") {
      loadSupabaseData();
      const supabase = createSupabaseBrowserClient();
      const {
        data: { subscription },
      } = supabase.auth.onAuthStateChange(() => {
        loadSupabaseData();
      });
      return () => subscription.unsubscribe();
    }

    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<PersistedState>;
        if (Array.isArray(parsed.users) && parsed.users.length > 0) {
          setUsers(parsed.users);
        }
        if (Array.isArray(parsed.plots) && parsed.plots.length > 0) {
          setPlots(parsed.plots);
        }
        if (Array.isArray(parsed.auditLogs)) {
          setAuditLogs(parsed.auditLogs);
        }
        if ("currentUserId" in parsed) {
          setCurrentUserId(parsed.currentUserId ?? null);
        }
      }
    } catch {
      // Ignore malformed localStorage state
    } finally {
      setHydrated(true);
    }
  }, [dataMode, loadSupabaseData]);

  useEffect(() => {
    if (!hydrated || dataMode !== "mock") return;
    try {
      const state: PersistedState = {
        currentUserId,
        users,
        plots,
        auditLogs,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors
    }
  }, [hydrated, dataMode, currentUserId, users, plots, auditLogs]);

  const currentUser = useMemo(
    () => users.find((u) => u.id === currentUserId) ?? null,
    [users, currentUserId]
  );

  const appendAudit = (action: string, targetLabel: string) => {
    const actorName = currentUser?.name ?? "System";
    setAuditLogs((prev) => [
      {
        id: `aud-${Date.now()}`,
        actorName,
        action,
        targetLabel,
        timestamp: new Date().toISOString(),
      },
      ...prev,
    ]);
  };

  const signIn = async (email: string, password: string): Promise<ActionResult> => {
    if (dataMode === "supabase") {
      const supabase = createSupabaseBrowserClient();
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });
      if (error || !data.user) {
        return { ok: false, error: error?.message ?? "Invalid email or password" };
      }

      const { data: profile, error: profileErr } = await supabase
        .from("profiles")
        .select("is_active, must_change_password")
        .eq("id", data.user.id)
        .single();

      if (profileErr) {
        await supabase.auth.signOut();
        return {
          ok: false,
          error: `Profile lookup failed: ${profileErr.message}`,
        };
      }

      if (!profile || !profile.is_active) {
        await supabase.auth.signOut();
        return {
          ok: false,
          error: "This account has been deactivated by an administrator.",
        };
      }

      await loadSupabaseData();
      return { ok: true, mustChangePassword: profile.must_change_password };
    }

    const normalized = email.trim().toLowerCase();
    const matched = users.find((u) => u.email.toLowerCase() === normalized);
    if (!matched) {
      return {
        ok: false,
        error: "No account found for this email. Contact your admin to create access.",
      };
    }
    if (!matched.isActive) {
      return {
        ok: false,
        error: "This account has been deactivated by an administrator.",
      };
    }
    if (
      matched.tempPasswordHint &&
      matched.mustChangePassword &&
      password !== matched.tempPasswordHint
    ) {
      return {
        ok: false,
        error: `Invalid temporary password (demo hint: ${matched.tempPasswordHint}).`,
      };
    }

    setCurrentUserId(matched.id);
    setUsers((prev) =>
      prev.map((u) =>
        u.id === matched.id ? { ...u, lastActiveAt: new Date().toISOString() } : u
      )
    );
    return { ok: true, mustChangePassword: matched.mustChangePassword };
  };

  const switchDemoUser = (userId: string): ActionResult => {
    if (dataMode !== "mock") {
      return { ok: false, error: "Demo switching is disabled in Supabase mode." };
    }
    const target = users.find((u) => u.id === userId);
    if (!target) {
      return { ok: false, error: "Demo user not found." };
    }
    if (!target.isActive) {
      return {
        ok: false,
        error: `${target.name}'s account is deactivated (is_active = false) and blocked from access.`,
      };
    }
    setCurrentUserId(target.id);
    return { ok: true, mustChangePassword: target.mustChangePassword };
  };

  const signOut = async () => {
    if (dataMode === "supabase") {
      const supabase = createSupabaseBrowserClient();
      await supabase.auth.signOut();
    }
    setCurrentUserId(null);
  };

  const completeForcedPasswordChange = async (
    newPassword: string
  ): Promise<ActionResult> => {
    if (!currentUser) return { ok: false, error: "Not signed in" };

    if (dataMode === "supabase") {
      const supabase = createSupabaseBrowserClient();
      const { error: pwErr } = await supabase.auth.updateUser({
        password: newPassword,
      });
      if (pwErr) return { ok: false, error: pwErr.message };

      const { error: profErr } = await supabase
        .from("profiles")
        .update({ must_change_password: false, updated_at: new Date().toISOString() })
        .eq("id", currentUser.id);
      if (profErr) return { ok: false, error: profErr.message };

      await supabase.auth.refreshSession();
      await loadSupabaseData();
      return { ok: true };
    }

    setUsers((prev) =>
      prev.map((u) =>
        u.id === currentUser.id
          ? {
              ...u,
              mustChangePassword: false,
              tempPasswordHint: undefined,
              lastActiveAt: new Date().toISOString(),
            }
          : u
      )
    );
    appendAudit("user.password_changed", currentUser.email);
    return { ok: true };
  };

  const createUser = async (input: CreateUserInput): Promise<ActionResult> => {
    if (currentUser?.role !== "admin") {
      return { ok: false, error: "Only admins can create accounts." };
    }

    if (dataMode === "supabase") {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        return { ok: false, error: json.error ?? "Failed to create user" };
      }
      await loadSupabaseData();
      return { ok: true };
    }

    const exists = users.some(
      (u) => u.email.toLowerCase() === input.email.trim().toLowerCase()
    );
    if (exists) {
      return { ok: false, error: "An account with this email already exists." };
    }

    const newUser: UserProfile = {
      id: `usr-${Date.now()}`,
      name: input.name.trim(),
      email: input.email.trim().toLowerCase(),
      role: input.role,
      isActive: true,
      mustChangePassword: true,
      tempPasswordHint: input.temporaryPassword,
      createdAt: new Date().toISOString(),
    };

    setUsers((prev) => [newUser, ...prev]);
    appendAudit("user.create", `${newUser.email} (${newUser.role})`);
    return { ok: true };
  };

  const toggleUserActive = async (userId: string) => {
    if (currentUser?.role !== "admin" || userId === currentUser.id) return;
    const target = users.find((u) => u.id === userId);
    if (!target) return;
    const nextActive = !target.isActive;

    if (dataMode === "supabase") {
      await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "toggle_active",
          userId,
          isActive: nextActive,
        }),
      });
      await loadSupabaseData();
      return;
    }

    setUsers((prev) =>
      prev.map((u) => (u.id === userId ? { ...u, isActive: nextActive } : u))
    );
    appendAudit(nextActive ? "user.activate" : "user.deactivate", target.email);
  };

  const resetUserPassword = async (userId: string, tempPassword: string) => {
    if (currentUser?.role !== "admin") return;
    const target = users.find((u) => u.id === userId);
    if (!target) return;

    if (dataMode === "supabase") {
      await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "reset_password",
          userId,
          temporaryPassword: tempPassword,
        }),
      });
      await loadSupabaseData();
      return;
    }

    setUsers((prev) =>
      prev.map((u) =>
        u.id === userId
          ? {
              ...u,
              mustChangePassword: true,
              tempPasswordHint: tempPassword,
            }
          : u
      )
    );
    appendAudit("user.reset_password", target.email);
  };

  const deleteUser = async (userId: string) => {
    if (currentUser?.role !== "admin" || userId === currentUser.id) return;
    const target = users.find((u) => u.id === userId);
    if (!target) return;

    if (dataMode === "supabase") {
      await fetch(`/api/admin/users?userId=${encodeURIComponent(userId)}`, {
        method: "DELETE",
      });
      await loadSupabaseData();
      return;
    }

    setUsers((prev) => prev.filter((u) => u.id !== userId));
    appendAudit("user.delete", target.email);
  };

  const canEditPlot = (plot: PlotListing) => {
    if (!currentUser || !currentUser.isActive) return false;
    return currentUser.role === "admin" || plot.createdBy === currentUser.id;
  };

  const findDuplicatePlot = (
    areaId: number,
    blockId: number,
    plotNumber: string,
    excludeId?: number
  ) => {
    const targetNum = plotNumber.trim().toLowerCase();
    if (!targetNum) return undefined;
    return plots.find(
      (p) =>
        p.id !== excludeId &&
        p.areaId === areaId &&
        p.blockId === blockId &&
        p.plotNumber.trim().toLowerCase() === targetNum
    );
  };

  const addPlot = async (input: UpsertPlotInput): Promise<ActionResult> => {
    if (!currentUser) return { ok: false, error: "Not signed in" };
    const area = areas.find((a) => a.id === input.areaId);
    const metrics = computeDerivedPlotMetrics({
      lengthFt: input.lengthFt,
      widthFt: input.widthFt,
      price: input.price,
      sqftPerMarla: area?.sqftPerMarla ?? 225,
    });

    if (dataMode === "supabase") {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.from("plots").insert({
        city_id: input.cityId,
        area_id: input.areaId,
        block_id: input.blockId,
        plot_number: input.plotNumber.trim(),
        length_ft: input.lengthFt,
        width_ft: input.widthFt,
        marla_label: metrics.marlaLabel,
        price: input.price,
        asking_price: input.askingPrice ?? null,
        status: input.status,
        features: input.features,
        contact: input.contact.trim() || null,
        notes: input.notes.trim() || null,
        photos: input.photos ?? [],
        created_by: currentUser.id,
      });
      if (error) return { ok: false, error: error.message };
      await loadSupabaseData();
      return { ok: true };
    }

    const now = new Date().toISOString();
    const nextId = plots.reduce((max, p) => Math.max(max, p.id), 100) + 1;

    const newPlot: PlotListing = {
      id: nextId,
      cityId: input.cityId,
      areaId: input.areaId,
      blockId: input.blockId,
      plotNumber: input.plotNumber.trim(),
      lengthFt: input.lengthFt,
      widthFt: input.widthFt,
      sqFt: metrics.sqFt,
      marlaLabel: metrics.marlaLabel,
      price: input.price,
      askingPrice: input.askingPrice,
      status: input.status,
      features: input.features,
      contact: input.contact.trim(),
      notes: input.notes.trim(),
      photos: input.photos ?? [],
      createdBy: currentUser.id,
      createdByName: currentUser.name,
      createdAt: now,
      updatedAt: now,
      priceHistory: [
        {
          id: `ph-${nextId}-${Date.now()}`,
          price: input.price,
          recordedAt: now,
          note: "Initial listing",
        },
      ],
    };

    setPlots((prev) => [newPlot, ...prev]);
    return { ok: true };
  };

  const updatePlot = async (
    plotId: number,
    input: UpsertPlotInput
  ): Promise<ActionResult> => {
    const existing = plots.find((p) => p.id === plotId);
    if (!existing) return { ok: false, error: "Plot not found." };
    if (!canEditPlot(existing)) {
      return {
        ok: false,
        error: "Permission denied: members can only edit plots they created.",
      };
    }

    const area = areas.find((a) => a.id === input.areaId);
    const metrics = computeDerivedPlotMetrics({
      lengthFt: input.lengthFt,
      widthFt: input.widthFt,
      price: input.price,
      sqftPerMarla: area?.sqftPerMarla ?? 225,
    });

    if (dataMode === "supabase") {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase
        .from("plots")
        .update({
          city_id: input.cityId,
          area_id: input.areaId,
          block_id: input.blockId,
          plot_number: input.plotNumber.trim(),
          length_ft: input.lengthFt,
          width_ft: input.widthFt,
          marla_label: metrics.marlaLabel,
          price: input.price,
          asking_price: input.askingPrice ?? null,
          status: input.status,
          features: input.features,
          contact: input.contact.trim() || null,
          notes: input.notes.trim() || null,
          photos: input.photos ?? existing.photos,
          updated_at: new Date().toISOString(),
        })
        .eq("id", plotId);
      if (error) return { ok: false, error: error.message };
      await loadSupabaseData();
      return { ok: true };
    }

    const now = new Date().toISOString();
    const priceChanged = existing.price !== input.price;
    const nextHistory = priceChanged
      ? [
          ...existing.priceHistory,
          {
            id: `ph-${plotId}-${Date.now()}`,
            price: input.price,
            recordedAt: now,
            note: input.priceChangeNote?.trim() || "Price updated",
          },
        ]
      : existing.priceHistory;

    setPlots((prev) =>
      prev.map((p) =>
        p.id === plotId
          ? {
              ...p,
              cityId: input.cityId,
              areaId: input.areaId,
              blockId: input.blockId,
              plotNumber: input.plotNumber.trim(),
              lengthFt: input.lengthFt,
              widthFt: input.widthFt,
              sqFt: metrics.sqFt,
              marlaLabel: metrics.marlaLabel,
              price: input.price,
              askingPrice: input.askingPrice,
              status: input.status,
              features: input.features,
              contact: input.contact.trim(),
              notes: input.notes.trim(),
              photos: input.photos ?? p.photos,
              updatedAt: now,
              priceHistory: nextHistory,
            }
          : p
      )
    );

    return { ok: true };
  };

  const deletePlot = async (plotId: number): Promise<ActionResult> => {
    const existing = plots.find((p) => p.id === plotId);
    if (!existing) return { ok: false, error: "Plot not found." };
    if (!canEditPlot(existing)) {
      return {
        ok: false,
        error: "Permission denied: members can only delete plots they created.",
      };
    }

    if (dataMode === "supabase") {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.from("plots").delete().eq("id", plotId);
      if (error) return { ok: false, error: error.message };
      await loadSupabaseData();
      return { ok: true };
    }

    setPlots((prev) => prev.filter((p) => p.id !== plotId));
    return { ok: true };
  };

  const resetMockData = () => {
    if (dataMode !== "mock") return;
    localStorage.removeItem(STORAGE_KEY);
    setUsers(INITIAL_USERS);
    setPlots(INITIAL_PLOTS);
    setAuditLogs(INITIAL_AUDIT_LOGS);
    setCurrentUserId("usr-admin-1");
  };

  return (
    <AppStoreContext.Provider
      value={{
        hydrated,
        dataMode,
        currentUser,
        users,
        plots,
        cities,
        areas,
        blocks,
        sizePresets: SIZE_PRESETS,
        auditLogs,
        signIn,
        switchDemoUser,
        signOut,
        completeForcedPasswordChange,
        createUser,
        toggleUserActive,
        resetUserPassword,
        deleteUser,
        addPlot,
        updatePlot,
        deletePlot,
        canEditPlot,
        findDuplicatePlot,
        resetMockData,
      }}
    >
      {children}
    </AppStoreContext.Provider>
  );
}

export function useAppStore() {
  const ctx = useContext(AppStoreContext);
  if (!ctx) {
    throw new Error("useAppStore must be used inside AppStoreProvider");
  }
  return ctx;
}
