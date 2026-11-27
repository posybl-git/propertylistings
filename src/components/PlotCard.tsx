"use client";

import React from "react";
import Link from "next/link";
import { Images, Pencil } from "lucide-react";
import { computeDerivedPlotMetrics, formatPKRCompact } from "@/lib/format";
import type { Area, Block, City, PlotListing } from "@/lib/types";

interface PlotCardProps {
  plot: PlotListing;
  city?: City;
  area?: Area;
  block?: Block;
  editable: boolean;
  priority?: boolean;
  onSelect: (plot: PlotListing) => void;
}

export function PlotCard({
  plot,
  city,
  area,
  block,
  editable,
  priority = false,
  onSelect,
}: PlotCardProps) {
  const metrics = computeDerivedPlotMetrics({
    lengthFt: plot.lengthFt,
    widthFt: plot.widthFt,
    price: plot.price,
    sqftPerMarla: area?.sqftPerMarla ?? 225,
  });

  const isSold = plot.status === "sold";
  const featureLabels = [
    plot.features.corner ? "Corner" : null,
    plot.features.parkFacing ? "Park-facing" : null,
    plot.features.mainRoad ? "Main Road" : null,
  ].filter(Boolean) as string[];

  const locationLine = [
    area?.name,
    [block?.name, city?.name].filter(Boolean).join(", "),
  ]
    .filter(Boolean)
    .join(" · ");

  const handleKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onSelect(plot);
    }
  };

  return (
    <article
      role="button"
      tabIndex={0}
      onClick={() => onSelect(plot)}
      onKeyDown={handleKeyDown}
      className="group cursor-pointer rounded-[var(--radius-card)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 text-left transition duration-150 hover:border-[var(--border-hover)] hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/20"
    >
      {/* Image */}
      <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[var(--radius-control)] bg-[var(--bg-subtle)]">
        {plot.photos.length > 0 ? (
          <img
            src={plot.photos[0]}
            alt={`Plot ${plot.plotNumber} in ${area?.name ?? ""}`}
            loading={priority ? "eager" : "lazy"}
            decoding="async"
            className={`h-full w-full object-cover transition duration-300 ${
              isSold ? "grayscale-[60%] opacity-80" : ""
            }`}
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-[12px] text-[var(--text-secondary)]">
            No photo
          </div>
        )}

        {/* Status badge overlaid top-left */}
        <span
          className={`absolute left-2.5 top-2.5 rounded-md px-2 py-0.5 text-[12px] font-medium capitalize ${
            isSold
              ? "bg-[var(--status-sold-bg)] text-[var(--status-sold-fg)]"
              : "bg-[var(--status-available-bg)] text-[var(--status-available-fg)]"
          }`}
        >
          {plot.status}
        </span>

        {/* Photo count bottom-right (small icon + number, no heavy dark pill) */}
        {plot.photos.length > 0 && (
          <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-md bg-white/90 px-1.5 py-0.5 text-[12px] font-medium tabular-nums text-[var(--text-primary)]">
            <Images
              className="h-4 w-4 text-[var(--text-secondary)]"
              strokeWidth={1.5}
            />
            {plot.photos.length}
          </span>
        )}
      </div>

      {/* Body: strictly 4 lines */}
      <div className="mt-3 space-y-1">
        {/* Line 1: Price left, Plot ID right */}
        <div className="flex items-baseline justify-between gap-3">
          <span
            className={`text-[18px] font-semibold leading-snug tabular-nums ${
              isSold
                ? "text-[var(--text-secondary)]"
                : "text-[var(--text-primary)]"
            }`}
          >
            {formatPKRCompact(plot.price)}
          </span>
          <span className="shrink-0 text-[12px] tabular-nums text-[var(--text-secondary)]">
            {plot.plotNumber}
          </span>
        </div>

        {/* Line 2: Size + dimensions */}
        <div className="text-[14px] font-medium text-[var(--text-primary)]">
          {plot.marlaLabel} · {plot.widthFt}×{plot.lengthFt} ft
        </div>

        {/* Line 3: Society · Block, City */}
        <p className="truncate text-[13px] text-[var(--text-secondary)]">
          {locationLine}
        </p>

        {/* Line 4: Rate/marla + plain muted features */}
        <div className="flex items-center justify-between gap-2 text-[12px] text-[var(--text-secondary)]">
          <span className="shrink-0 tabular-nums">
            {formatPKRCompact(metrics.pricePerMarla)} / marla
          </span>
          {featureLabels.length > 0 && (
            <span className="truncate text-right">
              {featureLabels.join(" · ")}
            </span>
          )}
        </div>
      </div>

      {/* Footer: no divider line */}
      <div className="mt-3 flex items-center justify-between gap-2">
        <span className="truncate text-[12px] text-[var(--text-secondary)]">
          {plot.priceHistory.length} price points · {plot.createdByName}
        </span>

        {editable && (
          <Link
            href={`/plots/${plot.id}/edit`}
            aria-label="Edit plot"
            onClick={(e) => e.stopPropagation()}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-control)] text-[var(--text-secondary)] opacity-100 transition duration-150 hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/20 md:opacity-0 md:group-hover:opacity-100"
          >
            <Pencil className="h-4 w-4" strokeWidth={1.5} />
          </Link>
        )}
      </div>
    </article>
  );
}

export function PlotCardSkeleton() {
  return (
    <div className="rounded-[var(--radius-card)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-4">
      <div className="aspect-[4/3] w-full animate-pulse rounded-[var(--radius-control)] bg-[var(--bg-subtle)]" />
      <div className="mt-3 space-y-2">
        <div className="flex items-center justify-between">
          <div className="h-5 w-28 animate-pulse rounded bg-[var(--bg-subtle)]" />
          <div className="h-3.5 w-14 animate-pulse rounded bg-[var(--bg-subtle)]" />
        </div>
        <div className="h-4 w-36 animate-pulse rounded bg-[var(--bg-subtle)]" />
        <div className="h-3.5 w-48 animate-pulse rounded bg-[var(--bg-subtle)]" />
        <div className="h-3.5 w-40 animate-pulse rounded bg-[var(--bg-subtle)]" />
      </div>
      <div className="mt-3 h-3.5 w-32 animate-pulse rounded bg-[var(--bg-subtle)]" />
    </div>
  );
}
