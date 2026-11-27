"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit3,
  History,
  MapPin,
  Phone,
  Plus,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import {
  computeDerivedPlotMetrics,
  formatPKRCompact,
  formatPKRFull,
  formatShortDate,
} from "@/lib/format";
import { useAppStore } from "@/lib/store";
import type { PlotFilterState, PlotListing, SortOption } from "@/lib/types";

const PAGE_SIZE = 8;

function parseFiltersFromSearchParams(sp: URLSearchParams): PlotFilterState {
  const num = (k: string) => {
    const v = sp.get(k);
    if (!v) return null;
    const n = Number(v);
    return Number.isFinite(n) && n > 0 ? n : null;
  };

  const statusParam = sp.get("status");
  const status =
    statusParam === "available" || statusParam === "sold" ? statusParam : "all";

  const sortParam = sp.get("sort") as SortOption | null;
  const validSorts: SortOption[] = [
    "newest",
    "price_asc",
    "price_desc",
    "size_asc",
    "size_desc",
  ];
  const sort = sortParam && validSorts.includes(sortParam) ? sortParam : "newest";

  return {
    q: sp.get("q") ?? "",
    cityId: num("city"),
    areaId: num("area"),
    blockId: num("block"),
    size: sp.get("size") || null,
    status,
    minPriceLac: num("minLac"),
    maxPriceLac: num("maxLac"),
    corner: sp.get("corner") === "1",
    parkFacing: sp.get("park") === "1",
    mainRoad: sp.get("road") === "1",
    mineOnly: sp.get("mine") === "1",
    sort,
    page: Math.max(1, Number(sp.get("page")) || 1),
  };
}

function buildSearchParams(f: PlotFilterState): string {
  const sp = new URLSearchParams();
  if (f.q.trim()) sp.set("q", f.q.trim());
  if (f.cityId) sp.set("city", String(f.cityId));
  if (f.areaId) sp.set("area", String(f.areaId));
  if (f.blockId) sp.set("block", String(f.blockId));
  if (f.size) sp.set("size", f.size);
  if (f.status !== "all") sp.set("status", f.status);
  if (f.minPriceLac) sp.set("minLac", String(f.minPriceLac));
  if (f.maxPriceLac) sp.set("maxLac", String(f.maxPriceLac));
  if (f.corner) sp.set("corner", "1");
  if (f.parkFacing) sp.set("park", "1");
  if (f.mainRoad) sp.set("road", "1");
  if (f.mineOnly) sp.set("mine", "1");
  if (f.sort !== "newest") sp.set("sort", f.sort);
  if (f.page > 1) sp.set("page", String(f.page));
  return sp.toString();
}

function PlotsContent() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const { plots, cities, areas, blocks, currentUser, canEditPlot } =
    useAppStore();

  const filters = useMemo(
    () => parseFiltersFromSearchParams(searchParams),
    [searchParams]
  );

  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [selectedPlot, setSelectedPlot] = useState<PlotListing | null>(null);
  const [searchDraft, setSearchDraft] = useState(filters.q);

  useEffect(() => {
    setSearchDraft(filters.q);
  }, [filters.q]);

  useEffect(() => {
    const trimmedDraft = searchDraft.trim();
    const trimmedUrl = filters.q.trim();
    if (trimmedDraft === trimmedUrl) return;

    const timer = window.setTimeout(() => {
      const next: PlotFilterState = {
        ...filters,
        q: trimmedDraft,
        page: 1,
      };
      const qs = buildSearchParams(next);
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    }, 250);

    return () => window.clearTimeout(timer);
  }, [searchDraft, filters, pathname, router]);

  useEffect(() => {
    if (!mobileSheetOpen && !selectedPlot) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [mobileSheetOpen, selectedPlot]);

  const updateFilters = (patch: Partial<PlotFilterState>) => {
    const next: PlotFilterState = {
      ...filters,
      q: searchDraft.trim(),
      ...patch,
      page: "page" in patch ? (patch.page ?? 1) : 1,
    };
    const qs = buildSearchParams(next);
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  const clearAllFilters = () => {
    setSearchDraft("");
    router.replace(pathname, { scroll: false });
  };

  const areaOptions = useMemo(
    () =>
      filters.cityId
        ? areas.filter((a) => a.cityId === filters.cityId)
        : areas,
    [areas, filters.cityId]
  );

  const blockOptions = useMemo(
    () =>
      filters.areaId
        ? blocks.filter((b) => b.areaId === filters.areaId)
        : [],
    [blocks, filters.areaId]
  );

  const filteredPlots = useMemo(() => {
    const q = searchDraft.trim().toLowerCase();
    const list = plots.filter((p) => {
      if (filters.cityId && p.cityId !== filters.cityId) return false;
      if (filters.areaId && p.areaId !== filters.areaId) return false;
      if (filters.blockId && p.blockId !== filters.blockId) return false;
      if (filters.size && p.marlaLabel !== filters.size) return false;
      if (filters.status !== "all" && p.status !== filters.status) return false;
      if (filters.minPriceLac && p.price < filters.minPriceLac * 100000)
        return false;
      if (filters.maxPriceLac && p.price > filters.maxPriceLac * 100000)
        return false;
      if (filters.corner && !p.features.corner) return false;
      if (filters.parkFacing && !p.features.parkFacing) return false;
      if (filters.mainRoad && !p.features.mainRoad) return false;
      if (filters.mineOnly && p.createdBy !== currentUser?.id) return false;

      if (q) {
        const cityName =
          cities.find((c) => c.id === p.cityId)?.name.toLowerCase() ?? "";
        const areaName =
          areas.find((a) => a.id === p.areaId)?.name.toLowerCase() ?? "";
        const blockName =
          blocks.find((b) => b.id === p.blockId)?.name.toLowerCase() ?? "";
        const haystack =
          `${cityName} ${areaName} ${blockName} ${p.plotNumber} ${p.marlaLabel} ${p.notes} ${p.contact}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      return true;
    });

    const sorted = [...list];
    switch (filters.sort) {
      case "price_asc":
        sorted.sort((a, b) => a.price - b.price);
        break;
      case "price_desc":
        sorted.sort((a, b) => b.price - a.price);
        break;
      case "size_asc":
        sorted.sort((a, b) => a.sqFt - b.sqFt);
        break;
      case "size_desc":
        sorted.sort((a, b) => b.sqFt - a.sqFt);
        break;
      default:
        sorted.sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
    }
    return sorted;
  }, [plots, filters, searchDraft, cities, areas, blocks, currentUser?.id]);

  const totalPages = Math.max(1, Math.ceil(filteredPlots.length / PAGE_SIZE));
  const isTypingSearch = searchDraft.trim() !== filters.q.trim();
  const safePage = isTypingSearch ? 1 : Math.min(filters.page, totalPages);
  const paginatedPlots = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredPlots.slice(start, start + PAGE_SIZE);
  }, [filteredPlots, safePage]);

  const activeChips = useMemo(() => {
    const chips: { key: string; label: string; onRemove: () => void }[] = [];
    if (searchDraft.trim()) {
      chips.push({
        key: "q",
        label: `Search: "${searchDraft.trim()}"`,
        onRemove: () => {
          setSearchDraft("");
          updateFilters({ q: "" });
        },
      });
    }
    if (filters.cityId) {
      const name = cities.find((c) => c.id === filters.cityId)?.name ?? "City";
      chips.push({
        key: "city",
        label: `City: ${name}`,
        onRemove: () =>
          updateFilters({ cityId: null, areaId: null, blockId: null }),
      });
    }
    if (filters.areaId) {
      const name = areas.find((a) => a.id === filters.areaId)?.name ?? "Area";
      chips.push({
        key: "area",
        label: `Area: ${name}`,
        onRemove: () => updateFilters({ areaId: null, blockId: null }),
      });
    }
    if (filters.blockId) {
      const name = blocks.find((b) => b.id === filters.blockId)?.name ?? "Block";
      chips.push({
        key: "block",
        label: `Block: ${name}`,
        onRemove: () => updateFilters({ blockId: null }),
      });
    }
    if (filters.size) {
      chips.push({
        key: "size",
        label: `Size: ${filters.size}`,
        onRemove: () => updateFilters({ size: null }),
      });
    }
    if (filters.status !== "all") {
      chips.push({
        key: "status",
        label: `Status: ${filters.status}`,
        onRemove: () => updateFilters({ status: "all" }),
      });
    }
    if (filters.minPriceLac || filters.maxPriceLac) {
      chips.push({
        key: "price",
        label: `Price: ${filters.minPriceLac ?? 0}–${filters.maxPriceLac ?? "∞"} Lac`,
        onRemove: () => updateFilters({ minPriceLac: null, maxPriceLac: null }),
      });
    }
    if (filters.corner) {
      chips.push({
        key: "corner",
        label: "Corner",
        onRemove: () => updateFilters({ corner: false }),
      });
    }
    if (filters.parkFacing) {
      chips.push({
        key: "park",
        label: "Park-facing",
        onRemove: () => updateFilters({ parkFacing: false }),
      });
    }
    if (filters.mainRoad) {
      chips.push({
        key: "road",
        label: "Main Road",
        onRemove: () => updateFilters({ mainRoad: false }),
      });
    }
    if (filters.mineOnly) {
      chips.push({
        key: "mine",
        label: "My Plots Only",
        onRemove: () => updateFilters({ mineOnly: false }),
      });
    }
    return chips;
  }, [filters, searchDraft, cities, areas, blocks]);

  const inputCls =
    "h-10 sm:h-9 w-full rounded-lg border border-zinc-200 bg-white px-2.5 text-base sm:text-xs font-medium text-zinc-700 outline-none transition focus:border-zinc-900";

  const FilterControls = (
    <div className="space-y-2.5">
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        <select
          value={filters.cityId ?? ""}
          onChange={(e) =>
            updateFilters({
              cityId: e.target.value ? Number(e.target.value) : null,
              areaId: null,
              blockId: null,
            })
          }
          className={inputCls}
        >
          <option value="">All Cities</option>
          {cities.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>

        <select
          value={filters.areaId ?? ""}
          onChange={(e) =>
            updateFilters({
              areaId: e.target.value ? Number(e.target.value) : null,
              blockId: null,
            })
          }
          className={inputCls}
        >
          <option value="">All Areas / Societies</option>
          {areaOptions.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>

        <select
          value={filters.blockId ?? ""}
          disabled={!filters.areaId}
          onChange={(e) =>
            updateFilters({
              blockId: e.target.value ? Number(e.target.value) : null,
            })
          }
          className={`${inputCls} disabled:bg-zinc-50 disabled:text-zinc-400`}
        >
          <option value="">
            {filters.areaId ? "All Blocks" : "Select Area first"}
          </option>
          {blockOptions.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>

        <select
          value={filters.size ?? ""}
          onChange={(e) => updateFilters({ size: e.target.value || null })}
          className={inputCls}
        >
          <option value="">All Sizes</option>
          <option value="5 Marla">5 Marla</option>
          <option value="7 Marla">7 Marla</option>
          <option value="10 Marla">10 Marla</option>
          <option value="1 Kanal">1 Kanal</option>
        </select>

        <select
          value={filters.status}
          onChange={(e) =>
            updateFilters({
              status: e.target.value as PlotFilterState["status"],
            })
          }
          className={inputCls}
        >
          <option value="all">Status: All</option>
          <option value="available">Available</option>
          <option value="sold">Sold</option>
        </select>

        <div className="grid grid-cols-2 gap-1.5">
          <input
            type="number"
            min="0"
            placeholder="Min Lac"
            value={filters.minPriceLac ?? ""}
            onChange={(e) =>
              updateFilters({
                minPriceLac: e.target.value ? Number(e.target.value) : null,
              })
            }
            className={`${inputCls} w-full tabular-nums`}
          />
          <input
            type="number"
            min="0"
            placeholder="Max Lac"
            value={filters.maxPriceLac ?? ""}
            onChange={(e) =>
              updateFilters({
                maxPriceLac: e.target.value ? Number(e.target.value) : null,
              })
            }
            className={`${inputCls} w-full tabular-nums`}
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            {
              label: "Corner",
              active: filters.corner,
              toggle: () => updateFilters({ corner: !filters.corner }),
            },
            {
              label: "Park-facing",
              active: filters.parkFacing,
              toggle: () => updateFilters({ parkFacing: !filters.parkFacing }),
            },
            {
              label: "Main Road",
              active: filters.mainRoad,
              toggle: () => updateFilters({ mainRoad: !filters.mainRoad }),
            },
            {
              label: "My Plots Only",
              active: filters.mineOnly,
              toggle: () => updateFilters({ mineOnly: !filters.mineOnly }),
            },
          ].map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={item.toggle}
              className={`h-8 sm:h-7 rounded-md border px-2.5 text-xs sm:text-[11px] font-medium transition ${
                item.active
                  ? "border-zinc-900 bg-zinc-900 text-white"
                  : "border-zinc-200 bg-white text-zinc-600 hover:border-zinc-300 hover:text-zinc-900"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <select
          value={filters.sort}
          onChange={(e) => updateFilters({ sort: e.target.value as SortOption })}
          className="h-9 sm:h-7 w-full sm:w-auto rounded-md border border-zinc-200 bg-white px-2.5 text-xs sm:text-[11px] font-medium text-zinc-700 outline-none focus:border-zinc-900"
        >
          <option value="newest">Sort: Newest</option>
          <option value="price_asc">Price: Low to High</option>
          <option value="price_desc">Price: High to Low</option>
          <option value="size_asc">Size: Small to Large</option>
          <option value="size_desc">Size: Large to Small</option>
        </select>
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      {/* Minimal Header */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-zinc-900">
            Plot Listings
          </h1>
          <p className="text-xs text-zinc-500">
            {filteredPlots.length} matching plots
          </p>
        </div>

        <Link
          href="/plots/new"
          className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-zinc-900 px-3.5 text-xs font-medium text-white transition duration-150 hover:bg-zinc-800 active:scale-[0.97]"
        >
          <Plus className="h-3.5 w-3.5" />
          Add Plot
        </Link>
      </div>

      {/* Unified Search + Filter Surface */}
      <div className="space-y-2.5 rounded-xl border border-zinc-200 bg-white p-3">
        <div className="flex gap-2">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-3 top-3 sm:top-2.5 h-4 w-4 text-zinc-400" />
            <input
              type="search"
              enterKeyHint="search"
              autoComplete="off"
              autoCorrect="off"
              value={searchDraft}
              onChange={(e) => setSearchDraft(e.target.value)}
              placeholder="Search plot #, society, block, or notes…"
              className="h-10 sm:h-9 w-full rounded-lg border border-zinc-200 bg-zinc-50/50 pl-9 pr-8 text-base sm:text-sm text-zinc-900 outline-none transition focus:border-zinc-900 focus:bg-white [&::-webkit-search-cancel-button]:hidden"
            />
            {searchDraft && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => {
                  setSearchDraft("");
                  updateFilters({ q: "" });
                }}
                className="absolute right-2 top-2 sm:top-1.5 rounded p-1 text-zinc-400 hover:bg-zinc-200/60 hover:text-zinc-700"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={() => setMobileSheetOpen(true)}
            className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 md:hidden"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Filters
            {activeChips.length > 0 && (
              <span className="rounded bg-zinc-900 px-1.5 py-0.5 text-[10px] text-white">
                {activeChips.length}
              </span>
            )}
          </button>
        </div>

        <div className="hidden border-t border-zinc-100 pt-2.5 md:block">
          {FilterControls}
        </div>
      </div>

      {/* Removable Filter Chips */}
      {activeChips.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-medium text-zinc-400">
            Active Filters:
          </span>
          {activeChips.map((chip) => (
            <button
              key={chip.key}
              type="button"
              onClick={chip.onRemove}
              className="animate-pop-in inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-white px-2 py-1 text-[11px] font-medium text-zinc-700 transition duration-150 hover:border-zinc-400 hover:text-zinc-900 active:scale-95"
            >
              <span>{chip.label}</span>
              <X className="h-3 w-3 text-zinc-400" />
            </button>
          ))}
          <button
            type="button"
            onClick={clearAllFilters}
            className="ml-1 text-[11px] font-medium text-zinc-500 underline underline-offset-2 hover:text-zinc-900"
          >
            Clear all
          </button>
        </div>
      )}

      {/* Results Grid */}
      {paginatedPlots.length === 0 ? (
        <div className="rounded-xl border border-dashed border-zinc-300 bg-white p-10 text-center">
          <p className="text-sm font-medium text-zinc-900">
            No plots match these filters
          </p>
          <p className="mt-1 text-xs text-zinc-500">
            Try widening your price range or clearing active filter chips.
          </p>
          <button
            type="button"
            onClick={clearAllFilters}
            className="mt-4 h-8 rounded-lg bg-zinc-900 px-3.5 text-xs font-medium text-white"
          >
            Clear all filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {paginatedPlots.map((plot, idx) => {
            const area = areas.find((a) => a.id === plot.areaId);
            const block = blocks.find((b) => b.id === plot.blockId);
            const city = cities.find((c) => c.id === plot.cityId);
            const metrics = computeDerivedPlotMetrics({
              lengthFt: plot.lengthFt,
              widthFt: plot.widthFt,
              price: plot.price,
              sqftPerMarla: area?.sqftPerMarla ?? 225,
            });
            const editable = canEditPlot(plot);

            return (
              <article
                key={plot.id}
                onClick={() => setSelectedPlot(plot)}
                style={{ animationDelay: `${Math.min(idx, 7) * 40}ms` }}
                className="animate-fade-up group cursor-pointer overflow-hidden rounded-xl border border-zinc-200 bg-white transition duration-200 hover:-translate-y-0.5 hover:border-zinc-300 hover:shadow-[0_10px_28px_-10px_rgba(24,24,27,0.12)] active:scale-[0.99]"
              >
                {plot.photos.length > 0 && (
                  <div className="relative aspect-[16/9] w-full overflow-hidden bg-zinc-100">
                    <img
                      src={plot.photos[0]}
                      alt={`Plot ${plot.plotNumber} in ${area?.name ?? ""}`}
                      loading={idx < 4 ? "eager" : "lazy"}
                      decoding="async"
                      className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                    />
                    <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-zinc-950/25 opacity-0 transition-opacity duration-200 group-hover:opacity-100">
                      <span className="rounded-md bg-zinc-950/80 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-xs">
                        Click to see details
                      </span>
                    </div>
                    {plot.photos.length > 1 && (
                      <span className="absolute bottom-2 right-2 rounded bg-zinc-950/70 px-1.5 py-0.5 text-[10px] font-medium text-white backdrop-blur-xs">
                        {plot.photos.length} photos
                      </span>
                    )}
                  </div>
                )}

                <div className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-zinc-900">
                          Plot {plot.plotNumber}
                        </span>
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium capitalize text-zinc-500">
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              plot.status === "available"
                                ? "bg-emerald-500"
                                : "bg-zinc-400"
                            }`}
                          />
                          {plot.status}
                        </span>
                      </div>
                      <p className="mt-0.5 flex items-center gap-1 text-xs text-zinc-500">
                        <MapPin className="h-3 w-3 shrink-0 text-zinc-400" />
                        <span className="truncate">
                          {area?.name} · {block?.name} ({city?.name})
                        </span>
                      </p>
                    </div>

                    <div className="shrink-0 text-right">
                      <div className="text-sm font-semibold tabular-nums text-zinc-900">
                        {formatPKRCompact(plot.price)}
                      </div>
                      <div className="text-[11px] tabular-nums text-zinc-500">
                        {formatPKRCompact(metrics.pricePerMarla)} / marla
                      </div>
                    </div>
                  </div>

                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className="rounded bg-zinc-100 px-1.5 py-0.5 font-medium text-zinc-800">
                      {plot.marlaLabel} ({plot.widthFt}×{plot.lengthFt} ft ·{" "}
                      {plot.sqFt.toLocaleString()} sq ft)
                    </span>
                    <span className="rounded bg-zinc-100 px-1.5 py-0.5 tabular-nums text-zinc-600">
                      {formatPKRFull(metrics.pricePerSqFt)} / sq ft
                    </span>
                    {plot.features.corner && (
                      <span className="rounded border border-zinc-200 px-1.5 py-0.5 text-zinc-600">
                        Corner
                      </span>
                    )}
                    {plot.features.parkFacing && (
                      <span className="rounded border border-zinc-200 px-1.5 py-0.5 text-zinc-600">
                        Park-facing
                      </span>
                    )}
                    {plot.features.mainRoad && (
                      <span className="rounded border border-zinc-200 px-1.5 py-0.5 text-zinc-600">
                        Main Road
                      </span>
                    )}
                  </div>

                  {plot.notes && (
                    <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-zinc-500">
                      {plot.notes}
                    </p>
                  )}

                  <div className="mt-3 flex items-center justify-between border-t border-zinc-100 pt-2.5 text-[11px] text-zinc-400">
                    <div className="flex items-center gap-3">
                      <span className="inline-flex items-center gap-1">
                        <History className="h-3 w-3" />
                        {plot.priceHistory.length} price points
                      </span>
                      <span>By {plot.createdByName}</span>
                    </div>

                    {editable && (
                      <Link
                        href={`/plots/${plot.id}/edit`}
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-medium text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900"
                      >
                        <Edit3 className="h-3 w-3" /> Edit
                      </Link>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between rounded-xl border border-zinc-200 bg-white px-4 py-2.5 text-xs">
          <span className="text-zinc-500">
            Page <strong className="font-medium text-zinc-900">{safePage}</strong>{" "}
            of <strong className="font-medium text-zinc-900">{totalPages}</strong>{" "}
            ({filteredPlots.length} total)
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => updateFilters({ page: safePage - 1 })}
              className="inline-flex h-9 sm:h-7 items-center gap-1 rounded-md border border-zinc-200 px-3 sm:px-2.5 font-medium text-zinc-700 disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" /> Prev
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => updateFilters({ page: safePage + 1 })}
              className="inline-flex h-9 sm:h-7 items-center gap-1 rounded-md border border-zinc-200 px-3 sm:px-2.5 font-medium text-zinc-700 disabled:opacity-40"
            >
              Next <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Mobile Bottom Sheet Filters (portaled to body so fixed inset-0 always covers viewport) */}
      {mobileSheetOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div className="animate-backdrop-in fixed inset-0 z-[70] flex flex-col justify-end bg-zinc-950/45 md:hidden">
            <div
              className="flex-1"
              onClick={() => setMobileSheetOpen(false)}
            />
            <div className="animate-sheet-up flex max-h-[85dvh] flex-col rounded-t-2xl bg-white shadow-2xl">
              <div className="flex items-center justify-between border-b border-zinc-100 px-5 py-3.5">
                <div className="flex items-center gap-2">
                  <SlidersHorizontal className="h-4 w-4 text-zinc-500" />
                  <h2 className="text-sm font-semibold text-zinc-900">
                    Filter & Sort Plots
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileSheetOpen(false)}
                  aria-label="Close filters"
                  className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto px-5 py-4">
                {FilterControls}
              </div>

              <div className="flex gap-2 border-t border-zinc-100 bg-white px-5 py-3.5 pb-[calc(0.875rem+env(safe-area-inset-bottom))]">
                <button
                  type="button"
                  onClick={() => {
                    clearAllFilters();
                    setMobileSheetOpen(false);
                  }}
                  className="h-10 flex-1 rounded-lg border border-zinc-200 text-xs font-medium text-zinc-700 active:scale-[0.98]"
                >
                  Clear All
                </button>
                <button
                  type="button"
                  onClick={() => setMobileSheetOpen(false)}
                  className="h-10 flex-1 rounded-lg bg-zinc-900 text-xs font-medium text-white active:scale-[0.98]"
                >
                  Show {filteredPlots.length} Plots
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {selectedPlot &&
        typeof document !== "undefined" &&
        createPortal(
          <PlotDetailModal
            plot={selectedPlot}
            onClose={() => setSelectedPlot(null)}
          />,
          document.body
        )}
    </div>
  );
}

function PlotDetailModal({
  plot,
  onClose,
}: {
  plot: PlotListing;
  onClose: () => void;
}) {
  const { areas, blocks, cities, canEditPlot } = useAppStore();
  const [activePhotoIdx, setActivePhotoIdx] = useState(0);
  const area = areas.find((a) => a.id === plot.areaId);
  const block = blocks.find((b) => b.id === plot.blockId);
  const city = cities.find((c) => c.id === plot.cityId);
  const metrics = computeDerivedPlotMetrics({
    lengthFt: plot.lengthFt,
    widthFt: plot.widthFt,
    price: plot.price,
    sqftPerMarla: area?.sqftPerMarla ?? 225,
  });

  return (
    <div className="animate-backdrop-in fixed inset-0 z-[70] flex items-end justify-center bg-zinc-950/45 p-0 sm:items-center sm:p-4">
      <div className="animate-sheet-up max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-xl sm:rounded-xl sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="text-[11px] font-medium text-zinc-500">
              {city?.name} · {area?.name}
            </span>
            <h2 className="mt-0.5 text-base font-semibold text-zinc-900">
              Plot {plot.plotNumber} — {block?.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-zinc-400 hover:bg-zinc-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {plot.photos.length > 0 && (
          <div className="mt-3 space-y-2">
            <div className="overflow-hidden rounded-lg border border-zinc-200 bg-zinc-100">
              <img
                src={plot.photos[activePhotoIdx] ?? plot.photos[0]}
                alt={`Plot ${plot.plotNumber}`}
                className="h-48 w-full object-cover"
              />
            </div>
            {plot.photos.length > 1 && (
              <div className="flex gap-2">
                {plot.photos.map((src, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActivePhotoIdx(idx)}
                    className={`h-11 w-16 overflow-hidden rounded-md border transition ${
                      activePhotoIdx === idx
                        ? "border-zinc-900"
                        : "border-zinc-200 opacity-65 hover:opacity-100"
                    }`}
                  >
                    <img src={src} alt="" className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="mt-3.5 grid grid-cols-2 divide-x divide-zinc-200 rounded-lg border border-zinc-200 bg-zinc-50 p-3">
          <div className="pr-3">
            <div className="text-[11px] text-zinc-500">Recorded Price</div>
            <div className="text-sm font-semibold tabular-nums text-zinc-900">
              {formatPKRCompact(plot.price)}
            </div>
            {plot.askingPrice && (
              <div className="text-[11px] text-zinc-500">
                Asking: {formatPKRCompact(plot.askingPrice)}
              </div>
            )}
          </div>
          <div className="pl-3">
            <div className="text-[11px] text-zinc-500">
              Derived Rate ({area?.sqftPerMarla} sq ft/marla)
            </div>
            <div className="text-sm font-semibold tabular-nums text-zinc-900">
              {formatPKRCompact(metrics.pricePerMarla)} / marla
            </div>
            <div className="text-[11px] tabular-nums text-zinc-500">
              {formatPKRFull(metrics.pricePerSqFt)} / sq ft
            </div>
          </div>
        </div>

        <div className="mt-3 space-y-2 text-xs text-zinc-700">
          <div>
            <span className="font-medium text-zinc-900">Dimensions:</span>{" "}
            {plot.widthFt} × {plot.lengthFt} ft ={" "}
            <strong>{plot.sqFt.toLocaleString()} sq ft</strong> ({plot.marlaLabel})
          </div>
          {plot.contact && (
            <div className="flex items-center gap-1.5 text-zinc-600">
              <Phone className="h-3.5 w-3.5 text-zinc-400" />
              <span>{plot.contact}</span>
            </div>
          )}
          {plot.notes && (
            <p className="rounded-lg bg-zinc-50 p-3 text-zinc-600">
              {plot.notes}
            </p>
          )}
        </div>

        <div className="mt-4">
          <h3 className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-zinc-400">
            <Clock className="h-3.5 w-3.5" />
            Price History (Append-Only)
          </h3>
          <div className="mt-2 space-y-2 border-l border-zinc-200 pl-3">
            {[...plot.priceHistory].reverse().map((entry) => (
              <div
                key={entry.id}
                className="flex items-center justify-between text-xs"
              >
                <div>
                  <span className="font-semibold tabular-nums text-zinc-900">
                    {formatPKRCompact(entry.price)}
                  </span>
                  {entry.note && (
                    <span className="ml-2 text-zinc-500">· {entry.note}</span>
                  )}
                </div>
                <span className="text-[11px] text-zinc-400">
                  {formatShortDate(entry.recordedAt)}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-5 flex justify-end gap-2 border-t border-zinc-100 pt-3">
          {canEditPlot(plot) && (
            <Link
              href={`/plots/${plot.id}/edit`}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-zinc-900 px-3.5 text-xs font-medium text-white hover:bg-zinc-800"
            >
              <Edit3 className="h-3.5 w-3.5" /> Edit / Update Price
            </Link>
          )}
          <button
            type="button"
            onClick={onClose}
            className="h-8 rounded-lg border border-zinc-200 px-3.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

export default function PlotsPage() {
  return (
    <AppShell>
      <Suspense
        fallback={
          <div className="py-12 text-center text-xs text-zinc-500">
            Loading listings…
          </div>
        }
      >
        <PlotsContent />
      </Suspense>
    </AppShell>
  );
}
