"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Search, SlidersHorizontal, X } from "lucide-react";
import type { Area, Block, City, PlotFilterState, SortOption } from "@/lib/types";

interface ActiveChip {
  key: string;
  label: string;
  onRemove: () => void;
}

interface PlotFiltersBarProps {
  filters: PlotFilterState;
  searchDraft: string;
  onSearchDraftChange: (value: string) => void;
  onUpdateFilters: (patch: Partial<PlotFilterState>) => void;
  onClearAll: () => void;
  cities: City[];
  areaOptions: Area[];
  blockOptions: Block[];
  activeChips: ActiveChip[];
  resultCount: number;
}

export function PlotFiltersBar({
  filters,
  searchDraft,
  onSearchDraftChange,
  onUpdateFilters,
  onClearAll,
  cities,
  areaOptions,
  blockOptions,
  activeChips,
  resultCount,
}: PlotFiltersBarProps) {
  const [popoverOpen, setPopoverOpen] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const popoverWrapRef = useRef<HTMLDivElement | null>(null);

  // Count of secondary filters inside the Filters popover/drawer
  const secondaryFilterCount =
    (filters.blockId ? 1 : 0) +
    (filters.size ? 1 : 0) +
    (filters.minPriceLac || filters.maxPriceLac ? 1 : 0) +
    (filters.corner ? 1 : 0) +
    (filters.parkFacing ? 1 : 0) +
    (filters.mainRoad ? 1 : 0) +
    (filters.mineOnly ? 1 : 0);

  const mobileTotalCount = activeChips.length;

  useEffect(() => {
    if (!popoverOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (
        popoverWrapRef.current &&
        !popoverWrapRef.current.contains(e.target as Node)
      ) {
        setPopoverOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPopoverOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [popoverOpen]);

  useEffect(() => {
    if (!mobileDrawerOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [mobileDrawerOpen]);

  const controlCls =
    "h-10 rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 text-[14px] text-[var(--text-primary)] outline-none transition focus-visible:border-[var(--accent)] focus-visible:ring-2 focus-visible:ring-[var(--accent)]/20";

  const SecondaryFields = (
    <div className="space-y-4">
      {/* Block shown ONLY after a society/area is chosen */}
      {filters.areaId && (
        <div>
          <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">
            Block / Phase / Sector
          </label>
          <select
            value={filters.blockId ?? ""}
            onChange={(e) =>
              onUpdateFilters({
                blockId: e.target.value ? Number(e.target.value) : null,
              })
            }
            className={`${controlCls} w-full`}
          >
            <option value="">All Blocks</option>
            {blockOptions.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </div>
      )}

      <div>
        <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">
          Plot Size
        </label>
        <select
          value={filters.size ?? ""}
          onChange={(e) =>
            onUpdateFilters({ size: e.target.value || null })
          }
          className={`${controlCls} w-full`}
        >
          <option value="">All Sizes</option>
          <option value="5 Marla">5 Marla</option>
          <option value="7 Marla">7 Marla</option>
          <option value="10 Marla">10 Marla</option>
          <option value="1 Kanal">1 Kanal</option>
        </select>
      </div>

      <div>
        <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">
          Price Range (PKR Lac)
        </label>
        <div className="grid grid-cols-2 gap-2">
          <input
            type="number"
            min="0"
            placeholder="Min Lac"
            value={filters.minPriceLac ?? ""}
            onChange={(e) =>
              onUpdateFilters({
                minPriceLac: e.target.value ? Number(e.target.value) : null,
              })
            }
            className={`${controlCls} w-full tabular-nums`}
          />
          <input
            type="number"
            min="0"
            placeholder="Max Lac"
            value={filters.maxPriceLac ?? ""}
            onChange={(e) =>
              onUpdateFilters({
                maxPriceLac: e.target.value ? Number(e.target.value) : null,
              })
            }
            className={`${controlCls} w-full tabular-nums`}
          />
        </div>
      </div>

      <div>
        <span className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">
          Features & Ownership
        </span>
        <div className="grid grid-cols-2 gap-2">
          {[
            {
              label: "Corner",
              checked: filters.corner,
              toggle: () => onUpdateFilters({ corner: !filters.corner }),
            },
            {
              label: "Park-facing",
              checked: filters.parkFacing,
              toggle: () =>
                onUpdateFilters({ parkFacing: !filters.parkFacing }),
            },
            {
              label: "Main Road",
              checked: filters.mainRoad,
              toggle: () => onUpdateFilters({ mainRoad: !filters.mainRoad }),
            },
            {
              label: "My Plots Only",
              checked: filters.mineOnly,
              toggle: () => onUpdateFilters({ mineOnly: !filters.mineOnly }),
            },
          ].map((item) => (
            <label
              key={item.label}
              className="flex h-10 cursor-pointer items-center gap-2 rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 text-[13px] text-[var(--text-primary)] transition hover:border-[var(--border-hover)]"
            >
              <input
                type="checkbox"
                checked={item.checked}
                onChange={item.toggle}
                className="h-4 w-4 rounded border-[var(--border-default)] accent-[var(--accent)]"
              />
              <span>{item.label}</span>
            </label>
          ))}
        </div>
      </div>
    </div>
  );

  return (
    <div className="space-y-3">
      {/* Row 1: sits directly on page background (no bordered box) */}
      <div className="flex flex-wrap items-center gap-2">
        {/* Search Input */}
        <div className="relative min-w-0 flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[var(--text-secondary)]"
            strokeWidth={1.5}
          />
          <input
            type="search"
            enterKeyHint="search"
            autoComplete="off"
            autoCorrect="off"
            value={searchDraft}
            onChange={(e) => onSearchDraftChange(e.target.value)}
            placeholder="Search plot #, society, block…"
            className={`${controlCls} w-full pl-9 pr-8 [&::-webkit-search-cancel-button]:hidden`}
          />
          {searchDraft && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => {
                onSearchDraftChange("");
                onUpdateFilters({ q: "" });
              }}
              className="absolute right-2 top-2 rounded p-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/20"
            >
              <X className="h-4 w-4" strokeWidth={1.5} />
            </button>
          )}
        </div>

        {/* Desktop controls (collapse to Search + Filters on mobile) */}
        <div className="hidden items-center gap-2 md:flex">
          <select
            aria-label="City"
            value={filters.cityId ?? ""}
            onChange={(e) =>
              onUpdateFilters({
                cityId: e.target.value ? Number(e.target.value) : null,
                areaId: null,
                blockId: null,
              })
            }
            className={controlCls}
          >
            <option value="">All Cities</option>
            {cities.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Society"
            value={filters.areaId ?? ""}
            onChange={(e) =>
              onUpdateFilters({
                areaId: e.target.value ? Number(e.target.value) : null,
                blockId: null,
              })
            }
            className={controlCls}
          >
            <option value="">All Societies</option>
            {areaOptions.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>

          {/* Status Segmented Control */}
          <div
            role="group"
            aria-label="Plot status"
            className="inline-flex h-10 items-center rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-1"
          >
            {(
              [
                { value: "all", label: "All" },
                { value: "available", label: "Available" },
                { value: "sold", label: "Sold" },
              ] as const
            ).map((opt) => {
              const active = filters.status === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => onUpdateFilters({ status: opt.value })}
                  className={`h-8 rounded-md px-2.5 text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/20 ${
                    active
                      ? "bg-[var(--bg-subtle)] font-medium text-[var(--text-primary)]"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {/* Desktop Filters Popover Trigger */}
          <div ref={popoverWrapRef} className="relative">
            <button
              type="button"
              onClick={() => setPopoverOpen((o) => !o)}
              aria-expanded={popoverOpen}
              className="inline-flex h-10 items-center gap-2 rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 text-[14px] font-medium text-[var(--text-primary)] transition hover:border-[var(--border-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/20"
            >
              <SlidersHorizontal
                className="h-4 w-4 text-[var(--text-secondary)]"
                strokeWidth={1.5}
              />
              <span>Filters</span>
              {secondaryFilterCount > 0 && (
                <span className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[12px] font-medium tabular-nums text-[var(--text-primary)]">
                  {secondaryFilterCount}
                </span>
              )}
            </button>

            {popoverOpen && (
              <div className="animate-pop-in absolute right-0 z-40 mt-2 w-80 origin-top-right rounded-[var(--radius-card)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 shadow-sm">
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-[14px] font-medium text-[var(--text-primary)]">
                    More Filters
                  </span>
                  {secondaryFilterCount > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateFilters({
                          blockId: null,
                          size: null,
                          minPriceLac: null,
                          maxPriceLac: null,
                          corner: false,
                          parkFacing: false,
                          mainRoad: false,
                          mineOnly: false,
                        })
                      }
                      className="text-[12px] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    >
                      Reset
                    </button>
                  )}
                </div>
                {SecondaryFields}
              </div>
            )}
          </div>

          {/* Sort Select */}
          <select
            aria-label="Sort plots"
            value={filters.sort}
            onChange={(e) =>
              onUpdateFilters({ sort: e.target.value as SortOption })
            }
            className={controlCls}
          >
            <option value="newest">Sort: Newest</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="size_asc">Size: Small to Large</option>
            <option value="size_desc">Size: Large to Small</option>
          </select>
        </div>

        {/* Mobile Filters Button */}
        <button
          type="button"
          onClick={() => setMobileDrawerOpen(true)}
          className="inline-flex h-10 shrink-0 items-center gap-2 rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 text-[14px] font-medium text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/20 md:hidden"
        >
          <SlidersHorizontal
            className="h-4 w-4 text-[var(--text-secondary)]"
            strokeWidth={1.5}
          />
          <span>Filters</span>
          {mobileTotalCount > 0 && (
            <span className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[12px] font-medium tabular-nums text-[var(--text-primary)]">
              {mobileTotalCount}
            </span>
          )}
        </button>
      </div>

      {/* Removable Active Filter Chips (only shown when active; zero borders) */}
      {activeChips.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {activeChips.map((chip) => (
            <button
              key={chip.key}
              type="button"
              onClick={chip.onRemove}
              className="animate-pop-in inline-flex items-center gap-1.5 rounded-md bg-[var(--bg-subtle)] px-2.5 py-1 text-[12px] text-[var(--text-primary)] transition hover:bg-neutral-200/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/20"
            >
              <span>{chip.label}</span>
              <X
                className="h-3.5 w-3.5 text-[var(--text-secondary)]"
                strokeWidth={1.5}
              />
            </button>
          ))}
          <button
            type="button"
            onClick={onClearAll}
            className="px-1 text-[12px] font-medium text-[var(--text-secondary)] underline underline-offset-2 hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/20"
          >
            Clear all
          </button>
        </div>
      )}

      {/* Mobile Bottom Sheet Drawer */}
      {mobileDrawerOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div className="animate-backdrop-in fixed inset-0 z-[70] flex flex-col justify-end bg-neutral-950/40 md:hidden">
            <div
              className="flex-1"
              onClick={() => setMobileDrawerOpen(false)}
            />
            <div className="animate-sheet-up flex max-h-[85dvh] flex-col rounded-t-[var(--radius-card)] bg-[var(--bg-surface)] shadow-sm">
              <div className="flex items-center justify-between border-b border-[var(--border-default)] px-6 py-3.5">
                <h2 className="text-[14px] font-semibold text-[var(--text-primary)]">
                  Filters & Sort
                </h2>
                <button
                  type="button"
                  onClick={() => setMobileDrawerOpen(false)}
                  aria-label="Close filters"
                  className="rounded-md p-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  <X className="h-4 w-4" strokeWidth={1.5} />
                </button>
              </div>

              <div className="flex-1 space-y-4 overflow-y-auto px-6 py-4">
                <div>
                  <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">
                    City
                  </label>
                  <select
                    value={filters.cityId ?? ""}
                    onChange={(e) =>
                      onUpdateFilters({
                        cityId: e.target.value ? Number(e.target.value) : null,
                        areaId: null,
                        blockId: null,
                      })
                    }
                    className={`${controlCls} w-full`}
                  >
                    <option value="">All Cities</option>
                    {cities.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">
                    Society / Area
                  </label>
                  <select
                    value={filters.areaId ?? ""}
                    onChange={(e) =>
                      onUpdateFilters({
                        areaId: e.target.value ? Number(e.target.value) : null,
                        blockId: null,
                      })
                    }
                    className={`${controlCls} w-full`}
                  >
                    <option value="">All Societies</option>
                    {areaOptions.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <span className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">
                    Status
                  </span>
                  <div className="grid h-10 grid-cols-3 rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-1">
                    {(
                      [
                        { value: "all", label: "All" },
                        { value: "available", label: "Available" },
                        { value: "sold", label: "Sold" },
                      ] as const
                    ).map((opt) => {
                      const active = filters.status === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => onUpdateFilters({ status: opt.value })}
                          className={`rounded-md text-[13px] ${
                            active
                              ? "bg-[var(--bg-subtle)] font-medium text-[var(--text-primary)]"
                              : "text-[var(--text-secondary)]"
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {SecondaryFields}

                <div>
                  <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">
                    Sort By
                  </label>
                  <select
                    value={filters.sort}
                    onChange={(e) =>
                      onUpdateFilters({ sort: e.target.value as SortOption })
                    }
                    className={`${controlCls} w-full`}
                  >
                    <option value="newest">Sort: Newest</option>
                    <option value="price_asc">Price: Low to High</option>
                    <option value="price_desc">Price: High to Low</option>
                    <option value="size_asc">Size: Small to Large</option>
                    <option value="size_desc">Size: Large to Small</option>
                  </select>
                </div>
              </div>

              <div className="flex gap-2 border-t border-[var(--border-default)] bg-[var(--bg-surface)] px-6 py-3.5 pb-[calc(0.875rem+env(safe-area-inset-bottom))]">
                <button
                  type="button"
                  onClick={() => {
                    onClearAll();
                    setMobileDrawerOpen(false);
                  }}
                  className="h-10 flex-1 rounded-[var(--radius-control)] border border-[var(--border-default)] text-[14px] font-medium text-[var(--text-primary)]"
                >
                  Clear all
                </button>
                <button
                  type="button"
                  onClick={() => setMobileDrawerOpen(false)}
                  className="h-10 flex-1 rounded-[var(--radius-control)] border border-[var(--text-primary)] bg-[var(--bg-surface)] text-[14px] font-medium text-[var(--text-primary)]"
                >
                  Show {resultCount} plots
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
