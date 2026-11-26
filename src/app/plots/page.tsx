"use client";

import React, { Suspense, useMemo, useState } from "react";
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

const DEFAULT_FILTERS: PlotFilterState = {
  q: "",
  cityId: null,
  areaId: null,
  blockId: null,
  size: null,
  status: "all",
  minPriceLac: null,
  maxPriceLac: null,
  corner: false,
  parkFacing: false,
  mainRoad: false,
  mineOnly: false,
  sort: "newest",
  page: 1,
};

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

  const updateFilters = (patch: Partial<PlotFilterState>) => {
    const next: PlotFilterState = {
      ...filters,
      ...patch,
      page: "page" in patch ? (patch.page ?? 1) : 1,
    };
    const qs = buildSearchParams(next);
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  const clearAllFilters = () => {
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
    const q = filters.q.trim().toLowerCase();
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
        const areaName =
          areas.find((a) => a.id === p.areaId)?.name.toLowerCase() ?? "";
        const blockName =
          blocks.find((b) => b.id === p.blockId)?.name.toLowerCase() ?? "";
        const haystack = `${p.plotNumber} ${areaName} ${blockName} ${p.notes} ${p.contact}`.toLowerCase();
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
  }, [plots, filters, areas, blocks, currentUser?.id]);

  const totalPages = Math.max(1, Math.ceil(filteredPlots.length / PAGE_SIZE));
  const safePage = Math.min(filters.page, totalPages);
  const paginatedPlots = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredPlots.slice(start, start + PAGE_SIZE);
  }, [filteredPlots, safePage]);

  // Highlighted removable filter chips
  const activeChips = useMemo(() => {
    const chips: { key: string; label: string; onRemove: () => void }[] = [];
    if (filters.q.trim()) {
      chips.push({
        key: "q",
        label: `Search: "${filters.q.trim()}"`,
        onRemove: () => updateFilters({ q: "" }),
      });
    }
    if (filters.cityId) {
      const name = cities.find((c) => c.id === filters.cityId)?.name ?? "City";
      chips.push({
        key: "city",
        label: `City: ${name}`,
        onRemove: () => updateFilters({ cityId: null, areaId: null, blockId: null }),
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
  }, [filters, cities, areas, blocks]);

  const FilterControls = (
    <div className="space-y-3.5">
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
        <select
          value={filters.cityId ?? ""}
          onChange={(e) =>
            updateFilters({
              cityId: e.target.value ? Number(e.target.value) : null,
              areaId: null,
              blockId: null,
            })
          }
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 outline-none focus:border-emerald-600"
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
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 outline-none focus:border-emerald-600"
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
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 outline-none focus:border-emerald-600 disabled:bg-slate-50 disabled:text-slate-400"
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
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 outline-none focus:border-emerald-600"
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
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 outline-none focus:border-emerald-600"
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
            className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs tabular-nums outline-none focus:border-emerald-600"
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
            className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs tabular-nums outline-none focus:border-emerald-600"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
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
              className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                item.active
                  ? "border-emerald-600 bg-emerald-50 text-emerald-800"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <select
          value={filters.sort}
          onChange={(e) =>
            updateFilters({ sort: e.target.value as SortOption })
          }
          className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 outline-none"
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
      {/* Header + Primary Action */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Plot Listings
          </h1>
          <p className="text-xs text-slate-500">
            {filteredPlots.length} matching plots · URL-synced filters for easy
            sharing
          </p>
        </div>

        <Link
          href="/plots/new"
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-emerald-800"
        >
          <Plus className="h-4 w-4" />
          Add Plot
        </Link>
      </div>

      {/* Search + Mobile Filter Trigger */}
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={filters.q}
            onChange={(e) => updateFilters({ q: e.target.value })}
            placeholder="Search plot #, society, block, or notes…"
            className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm outline-none focus:border-emerald-600"
          />
        </div>
        <button
          type="button"
          onClick={() => setMobileSheetOpen(true)}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 shadow-xs md:hidden"
        >
          <SlidersHorizontal className="h-4 w-4 text-emerald-700" />
          Filters
          {activeChips.length > 0 && (
            <span className="rounded-full bg-emerald-700 px-1.5 py-0.5 text-[10px] text-white">
              {activeChips.length}
            </span>
          )}
        </button>
      </div>

      {/* Desktop Inline Filters */}
      <div className="hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-xs md:block">
        {FilterControls}
      </div>

      {/* Highlighted Removable Filter Chips */}
      {activeChips.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2.5">
          <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-800">
            Active Filters:
          </span>
          {activeChips.map((chip) => (
            <button
              key={chip.key}
              type="button"
              onClick={chip.onRemove}
              className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300 bg-white px-2.5 py-1 text-xs font-semibold text-emerald-900 shadow-2xs transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-800"
            >
              <span>{chip.label}</span>
              <X className="h-3.5 w-3.5" />
            </button>
          ))}
          <button
            type="button"
            onClick={clearAllFilters}
            className="ml-auto text-xs font-bold text-emerald-800 underline underline-offset-2 hover:text-emerald-950"
          >
            Clear all
          </button>
        </div>
      )}

      {/* Results Grid */}
      {paginatedPlots.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <p className="text-sm font-semibold text-slate-800">
            No plots match these filters
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Try widening your price range or clearing active filter chips.
          </p>
          <button
            type="button"
            onClick={clearAllFilters}
            className="mt-4 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white"
          >
            Clear all filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2">
          {paginatedPlots.map((plot) => {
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
                className="group cursor-pointer overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs transition hover:border-emerald-300 hover:shadow-md"
              >
                {plot.photos.length > 0 && (
                  <div className="relative h-44 w-full overflow-hidden bg-slate-100">
                    <img
                      src={plot.photos[0]}
                      alt={`Plot ${plot.plotNumber} in ${area?.name ?? ""}`}
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.02]"
                    />
                    <div className="absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-slate-950/55 to-transparent" />
                    <div className="absolute left-3 top-3 flex items-center gap-1.5">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase shadow-xs ${
                          plot.status === "available"
                            ? "bg-emerald-600 text-white"
                            : "bg-slate-900 text-white"
                        }`}
                      >
                        {plot.status}
                      </span>
                      <span className="rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-semibold text-slate-800 backdrop-blur">
                        {plot.marlaLabel}
                      </span>
                    </div>
                    {plot.photos.length > 1 && (
                      <span className="absolute bottom-2.5 right-3 rounded-full bg-slate-950/75 px-2 py-0.5 text-[10px] font-medium text-white">
                        {plot.photos.length} photos
                      </span>
                    )}
                  </div>
                )}

                <div className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-base font-bold text-slate-900">
                        Plot {plot.plotNumber}
                      </span>
                      {plot.photos.length === 0 && (
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                            plot.status === "available"
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-slate-200 text-slate-700"
                          }`}
                        >
                          {plot.status}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 flex items-start gap-1 text-xs font-medium text-slate-600">
                      <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-700" />
                      <span className="truncate">
                        {area?.name} · {block?.name} ({city?.name})
                      </span>
                    </p>
                  </div>

                  <div className="shrink-0 text-right">
                    <div className="text-base font-extrabold tabular-nums text-emerald-800">
                      {formatPKRCompact(plot.price)}
                    </div>
                    <div className="text-[11px] tabular-nums text-slate-500">
                      {formatPKRCompact(metrics.pricePerMarla)} / marla
                    </div>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px]">
                  <span className="rounded-lg bg-slate-100 px-2 py-1 font-semibold text-slate-800">
                    {plot.marlaLabel} ({plot.widthFt}×{plot.lengthFt} ft ·{" "}
                    {plot.sqFt.toLocaleString()} sq ft)
                  </span>
                  <span className="rounded-lg bg-slate-100 px-2 py-1 tabular-nums text-slate-600">
                    {formatPKRFull(metrics.pricePerSqFt)} / sq ft
                  </span>
                  {plot.features.corner && (
                    <span className="rounded-lg bg-amber-50 px-2 py-1 font-semibold text-amber-800">
                      Corner
                    </span>
                  )}
                  {plot.features.parkFacing && (
                    <span className="rounded-lg bg-emerald-50 px-2 py-1 font-semibold text-emerald-800">
                      Park-facing
                    </span>
                  )}
                  {plot.features.mainRoad && (
                    <span className="rounded-lg bg-sky-50 px-2 py-1 font-semibold text-sky-800">
                      Main Road
                    </span>
                  )}
                </div>

                {plot.notes && (
                  <p className="mt-2.5 line-clamp-2 text-xs text-slate-600">
                    {plot.notes}
                  </p>
                )}

                <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-[11px] text-slate-500">
                  <div className="flex items-center gap-3">
                    <span className="inline-flex items-center gap-1">
                      <History className="h-3.5 w-3.5" />
                      {plot.priceHistory.length} price points
                    </span>
                    <span>By {plot.createdByName}</span>
                  </div>

                  <div className="flex items-center gap-2">
                    {editable && (
                      <Link
                        href={`/plots/${plot.id}/edit`}
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Edit3 className="h-3 w-3" /> Edit
                      </Link>
                    )}
                  </div>
                </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs">
          <span className="text-slate-500">
            Page <strong className="text-slate-900">{safePage}</strong> of{" "}
            <strong className="text-slate-900">{totalPages}</strong> (
            {filteredPlots.length} total)
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => updateFilters({ page: safePage - 1 })}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 font-semibold text-slate-700 disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" /> Prev
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => updateFilters({ page: safePage + 1 })}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 font-semibold text-slate-700 disabled:opacity-40"
            >
              Next <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Mobile Bottom Sheet Filters */}
      {mobileSheetOpen && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end bg-slate-900/50 md:hidden">
          <div
            className="flex-1"
            onClick={() => setMobileSheetOpen(false)}
          />
          <div className="max-h-[85vh] overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                Filter & Sort Plots
              </h2>
              <button
                type="button"
                onClick={() => setMobileSheetOpen(false)}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {FilterControls}
            <div className="mt-5 flex gap-2">
              <button
                type="button"
                onClick={() => {
                  clearAllFilters();
                  setMobileSheetOpen(false);
                }}
                className="flex-1 rounded-xl border border-slate-200 py-2.5 text-sm font-semibold text-slate-700"
              >
                Clear All
              </button>
              <button
                type="button"
                onClick={() => setMobileSheetOpen(false)}
                className="flex-1 rounded-xl bg-emerald-700 py-2.5 text-sm font-semibold text-white"
              >
                Show {filteredPlots.length} Plots
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Plot Detail & Price History Drawer/Modal */}
      {selectedPlot && (
        <PlotDetailModal
          plot={selectedPlot}
          onClose={() => setSelectedPlot(null)}
        />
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
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 sm:items-center sm:p-4">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-2xl sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
              {city?.name} · {area?.name}
            </span>
            <h2 className="mt-1.5 text-lg font-bold text-slate-900">
              Plot {plot.plotNumber} — {block?.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {plot.photos.length > 0 && (
          <div className="mt-3 space-y-2">
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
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
                    className={`h-12 w-16 overflow-hidden rounded-lg border-2 transition ${
                      activePhotoIdx === idx
                        ? "border-emerald-600"
                        : "border-transparent opacity-70 hover:opacity-100"
                    }`}
                  >
                    <img src={src} alt="" className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="mt-4 grid grid-cols-2 gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
          <div>
            <div className="text-[11px] text-slate-500">Recorded Price</div>
            <div className="text-base font-extrabold tabular-nums text-emerald-800">
              {formatPKRCompact(plot.price)}
            </div>
            {plot.askingPrice && (
              <div className="text-[11px] text-slate-500">
                Asking: {formatPKRCompact(plot.askingPrice)}
              </div>
            )}
          </div>
          <div>
            <div className="text-[11px] text-slate-500">
              Derived Rate ({area?.sqftPerMarla} sq ft/marla)
            </div>
            <div className="text-sm font-bold tabular-nums text-slate-900">
              {formatPKRCompact(metrics.pricePerMarla)} / marla
            </div>
            <div className="text-[11px] tabular-nums text-slate-500">
              {formatPKRFull(metrics.pricePerSqFt)} / sq ft
            </div>
          </div>
        </div>

        <div className="mt-3 space-y-2 text-xs text-slate-700">
          <div>
            <span className="font-semibold text-slate-900">Dimensions:</span>{" "}
            {plot.widthFt} × {plot.lengthFt} ft ={" "}
            <strong>{plot.sqFt.toLocaleString()} sq ft</strong> ({plot.marlaLabel})
          </div>
          {plot.contact && (
            <div className="flex items-center gap-1.5">
              <Phone className="h-3.5 w-3.5 text-slate-400" />
              <span>{plot.contact}</span>
            </div>
          )}
          {plot.notes && (
            <p className="rounded-xl bg-slate-50 p-3 text-slate-600">
              {plot.notes}
            </p>
          )}
        </div>

        {/* Append-only Price History */}
        <div className="mt-5">
          <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
            <Clock className="h-3.5 w-3.5" />
            Price History (Append-Only)
          </h3>
          <div className="mt-2.5 space-y-2 border-l-2 border-emerald-200 pl-3.5">
            {[...plot.priceHistory].reverse().map((entry) => (
              <div
                key={entry.id}
                className="flex items-center justify-between text-xs"
              >
                <div>
                  <span className="font-bold tabular-nums text-slate-900">
                    {formatPKRCompact(entry.price)}
                  </span>
                  {entry.note && (
                    <span className="ml-2 text-slate-500">· {entry.note}</span>
                  )}
                </div>
                <span className="text-[11px] text-slate-400">
                  {formatShortDate(entry.recordedAt)}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-5 flex justify-end gap-2 border-t border-slate-100 pt-3">
          {canEditPlot(plot) && (
            <Link
              href={`/plots/${plot.id}/edit`}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
            >
              <Edit3 className="h-3.5 w-3.5" /> Edit / Update Price
            </Link>
          )}
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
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
          <div className="py-12 text-center text-sm text-slate-500">
            Loading listings…
          </div>
        }
      >
        <PlotsContent />
      </Suspense>
    </AppShell>
  );
}
