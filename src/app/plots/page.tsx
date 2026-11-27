"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  MapPin,
  Pencil,
  Phone,
  Plus,
  SearchX,
  X,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { PlotCard, PlotCardSkeleton } from "@/components/PlotCard";
import { PlotFiltersBar } from "@/components/PlotFiltersBar";
import {
  computeDerivedPlotMetrics,
  formatPKRCompact,
  formatPKRFull,
  formatShortDate,
} from "@/lib/format";
import { useAppStore } from "@/lib/store";
import type { PlotFilterState, PlotListing, SortOption } from "@/lib/types";

const PAGE_SIZE = 12;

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

  const { hydrated, plots, cities, areas, blocks, currentUser, canEditPlot } =
    useAppStore();

  const filters = useMemo(
    () => parseFiltersFromSearchParams(searchParams),
    [searchParams]
  );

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
    if (!selectedPlot) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [selectedPlot]);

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
        label: `"${searchDraft.trim()}"`,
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
        label: name,
        onRemove: () =>
          updateFilters({ cityId: null, areaId: null, blockId: null }),
      });
    }
    if (filters.areaId) {
      const name = areas.find((a) => a.id === filters.areaId)?.name ?? "Society";
      chips.push({
        key: "area",
        label: name,
        onRemove: () => updateFilters({ areaId: null, blockId: null }),
      });
    }
    if (filters.blockId) {
      const name = blocks.find((b) => b.id === filters.blockId)?.name ?? "Block";
      chips.push({
        key: "block",
        label: name,
        onRemove: () => updateFilters({ blockId: null }),
      });
    }
    if (filters.size) {
      chips.push({
        key: "size",
        label: filters.size,
        onRemove: () => updateFilters({ size: null }),
      });
    }
    if (filters.status !== "all") {
      chips.push({
        key: "status",
        label: filters.status === "available" ? "Available" : "Sold",
        onRemove: () => updateFilters({ status: "all" }),
      });
    }
    if (filters.minPriceLac || filters.maxPriceLac) {
      chips.push({
        key: "price",
        label: `${filters.minPriceLac ?? 0}–${filters.maxPriceLac ?? "∞"} Lac`,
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

  return (
    <div className="space-y-6">
      {/* Page Heading */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-baseline gap-3">
          <h1 className="text-[24px] font-semibold leading-tight tracking-tight text-[var(--text-primary)]">
            Plot Listings
          </h1>
          <span className="text-[13px] tabular-nums text-[var(--text-secondary)]">
            {filteredPlots.length} {filteredPlots.length === 1 ? "plot" : "plots"}
          </span>
        </div>

        <Link
          href="/plots/new"
          className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-[var(--radius-control)] bg-[var(--accent)] px-4 text-[14px] font-medium text-white transition hover:bg-[var(--accent-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/20"
        >
          <Plus className="h-4 w-4 text-white" strokeWidth={1.5} />
          <span>Add Plot</span>
        </Link>
      </div>

      {/* Filter Bar (directly on page bg, no bordered container) */}
      <PlotFiltersBar
        filters={filters}
        searchDraft={searchDraft}
        onSearchDraftChange={setSearchDraft}
        onUpdateFilters={updateFilters}
        onClearAll={clearAllFilters}
        cities={cities}
        areaOptions={areaOptions}
        blockOptions={blockOptions}
        activeChips={activeChips}
        resultCount={filteredPlots.length}
      />

      {/* Loading / Empty / Grid States */}
      {!hydrated ? (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <PlotCardSkeleton key={i} />
          ))}
        </div>
      ) : paginatedPlots.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--bg-subtle)]">
            <SearchX
              className="h-4 w-4 text-[var(--text-secondary)]"
              strokeWidth={1.5}
            />
          </div>
          <p className="mt-3 text-[14px] font-medium text-[var(--text-primary)]">
            No plots match your filters
          </p>
          <button
            type="button"
            onClick={clearAllFilters}
            className="mt-4 inline-flex h-10 items-center rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--bg-surface)] px-4 text-[14px] font-medium text-[var(--text-primary)] transition hover:border-[var(--border-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/20"
          >
            Clear filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {paginatedPlots.map((plot, idx) => (
            <PlotCard
              key={plot.id}
              plot={plot}
              city={cities.find((c) => c.id === plot.cityId)}
              area={areas.find((a) => a.id === plot.areaId)}
              block={blocks.find((b) => b.id === plot.blockId)}
              editable={canEditPlot(plot)}
              priority={idx < 6}
              onSelect={setSelectedPlot}
            />
          ))}
        </div>
      )}

      {/* Minimal Text Pagination (no bordered container) */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between pt-2 text-[13px] text-[var(--text-secondary)]">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => updateFilters({ page: safePage - 1 })}
            className="inline-flex h-10 items-center gap-1 rounded-[var(--radius-control)] px-2 font-medium text-[var(--text-primary)] transition hover:bg-[var(--bg-subtle)] disabled:pointer-events-none disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/20"
          >
            <ChevronLeft className="h-4 w-4 text-[var(--text-secondary)]" strokeWidth={1.5} />
            <span>Prev</span>
          </button>

          <span className="tabular-nums">
            Page {safePage} of {totalPages}
          </span>

          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => updateFilters({ page: safePage + 1 })}
            className="inline-flex h-10 items-center gap-1 rounded-[var(--radius-control)] px-2 font-medium text-[var(--text-primary)] transition hover:bg-[var(--bg-subtle)] disabled:pointer-events-none disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/20"
          >
            <span>Next</span>
            <ChevronRight className="h-4 w-4 text-[var(--text-secondary)]" strokeWidth={1.5} />
          </button>
        </div>
      )}

      {/* Detail Modal */}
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

  const featureLabels = [
    plot.features.corner ? "Corner" : null,
    plot.features.parkFacing ? "Park-facing" : null,
    plot.features.mainRoad ? "Main Road" : null,
  ].filter(Boolean) as string[];

  return (
    <div className="animate-backdrop-in fixed inset-0 z-[70] flex items-end justify-center bg-neutral-950/40 p-0 sm:items-center sm:p-4">
      <div className="animate-sheet-up max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-t-[var(--radius-card)] bg-[var(--bg-surface)] p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-sm sm:rounded-[var(--radius-card)] sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`rounded-md px-2 py-0.5 text-[12px] font-medium capitalize ${
                  plot.status === "sold"
                    ? "bg-[var(--status-sold-bg)] text-[var(--status-sold-fg)]"
                    : "bg-[var(--status-available-bg)] text-[var(--status-available-fg)]"
                }`}
              >
                {plot.status}
              </span>
              <span className="flex items-center gap-1 text-[12px] text-[var(--text-secondary)]">
                <MapPin className="h-4 w-4 text-[var(--text-secondary)]" strokeWidth={1.5} />
                {area?.name} · {block?.name}, {city?.name}
              </span>
            </div>
            <h2 className="mt-1.5 text-[18px] font-semibold text-[var(--text-primary)]">
              Plot {plot.plotNumber}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close details"
            className="rounded-[var(--radius-control)] p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>

        {plot.photos.length > 0 && (
          <div className="mt-4 space-y-2">
            <div className="overflow-hidden rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--bg-subtle)]">
              <img
                src={plot.photos[activePhotoIdx] ?? plot.photos[0]}
                alt={`Plot ${plot.plotNumber}`}
                className="aspect-[4/3] w-full object-cover"
              />
            </div>
            {plot.photos.length > 1 && (
              <div className="flex gap-2">
                {plot.photos.map((src, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActivePhotoIdx(idx)}
                    className={`h-12 w-16 overflow-hidden rounded-[var(--radius-control)] border transition ${
                      activePhotoIdx === idx
                        ? "border-[var(--text-primary)]"
                        : "border-[var(--border-default)] opacity-70 hover:opacity-100"
                    }`}
                  >
                    <img src={src} alt="" className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="mt-4 grid grid-cols-2 divide-x divide-[var(--border-default)] rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--bg-page)] p-3">
          <div className="pr-3">
            <div className="text-[12px] text-[var(--text-secondary)]">
              Recorded Price
            </div>
            <div className="text-[18px] font-semibold tabular-nums text-[var(--text-primary)]">
              {formatPKRCompact(plot.price)}
            </div>
            {plot.askingPrice && (
              <div className="text-[12px] tabular-nums text-[var(--text-secondary)]">
                Asking: {formatPKRCompact(plot.askingPrice)}
              </div>
            )}
          </div>
          <div className="pl-3">
            <div className="text-[12px] text-[var(--text-secondary)]">
              Derived Rate ({area?.sqftPerMarla} sq ft/marla)
            </div>
            <div className="text-[14px] font-medium tabular-nums text-[var(--text-primary)]">
              {formatPKRCompact(metrics.pricePerMarla)} / marla
            </div>
            <div className="text-[12px] tabular-nums text-[var(--text-secondary)]">
              {formatPKRFull(metrics.pricePerSqFt)} / sq ft
            </div>
          </div>
        </div>

        <div className="mt-4 space-y-2 text-[14px] text-[var(--text-primary)]">
          <div>
            <span className="font-medium">{plot.marlaLabel}</span> ·{" "}
            <span className="tabular-nums">
              {plot.widthFt}×{plot.lengthFt} ft ({plot.sqFt.toLocaleString()} sq ft)
            </span>
          </div>
          {featureLabels.length > 0 && (
            <div className="text-[13px] text-[var(--text-secondary)]">
              Features: {featureLabels.join(" · ")}
            </div>
          )}
          <div className="text-[12px] text-[var(--text-secondary)]">
            {plot.priceHistory.length} price points · Listed by {plot.createdByName}
          </div>
          {plot.contact && (
            <div className="flex items-center gap-1.5 text-[13px] text-[var(--text-secondary)]">
              <Phone className="h-4 w-4 text-[var(--text-secondary)]" strokeWidth={1.5} />
              <span>{plot.contact}</span>
            </div>
          )}
          {plot.notes && (
            <p className="rounded-[var(--radius-control)] bg-[var(--bg-page)] p-3 text-[13px] text-[var(--text-secondary)]">
              {plot.notes}
            </p>
          )}
        </div>

        <div className="mt-4">
          <h3 className="flex items-center gap-1.5 text-[12px] font-medium text-[var(--text-secondary)]">
            <Clock className="h-4 w-4 text-[var(--text-secondary)]" strokeWidth={1.5} />
            Price History (Append-Only)
          </h3>
          <div className="mt-2 space-y-2 border-l border-[var(--border-default)] pl-3">
            {[...plot.priceHistory].reverse().map((entry) => (
              <div
                key={entry.id}
                className="flex items-center justify-between text-[13px]"
              >
                <div>
                  <span className="font-medium tabular-nums text-[var(--text-primary)]">
                    {formatPKRCompact(entry.price)}
                  </span>
                  {entry.note && (
                    <span className="ml-2 text-[var(--text-secondary)]">
                      · {entry.note}
                    </span>
                  )}
                </div>
                <span className="text-[12px] tabular-nums text-[var(--text-secondary)]">
                  {formatShortDate(entry.recordedAt)}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-5 flex justify-end gap-2 border-t border-[var(--border-default)] pt-3">
          {canEditPlot(plot) && (
            <Link
              href={`/plots/${plot.id}/edit`}
              className="inline-flex h-10 items-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--bg-surface)] px-4 text-[14px] font-medium text-[var(--text-primary)] hover:border-[var(--border-hover)]"
            >
              <Pencil className="h-4 w-4 text-[var(--text-secondary)]" strokeWidth={1.5} />
              <span>Edit / Update Price</span>
            </Link>
          )}
          <button
            type="button"
            onClick={onClose}
            className="h-10 rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--bg-surface)] px-4 text-[14px] font-medium text-[var(--text-primary)] hover:border-[var(--border-hover)]"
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
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <PlotCardSkeleton key={i} />
            ))}
          </div>
        }
      >
        <PlotsContent />
      </Suspense>
    </AppShell>
  );
}
