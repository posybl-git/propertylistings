"use client";

import React from "react";
import Link from "next/link";
import { Images, Pencil } from "lucide-react";
import { formatPKRCompact } from "@/lib/format";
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
  area,
  editable,
  priority = false,
  onSelect,
}: PlotCardProps) {
  const isSold = plot.status === "sold";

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
              isSold ? "grayscale-[25%] opacity-95" : ""
            }`}
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-[12px] text-[var(--text-secondary)]">
            No photo
          </div>
        )}

        {/* Hover overlay */}
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-neutral-950/25 opacity-0 transition-opacity duration-150 group-hover:opacity-100">
          <span className="rounded-md bg-white/95 px-2.5 py-1 text-[12px] font-medium text-[var(--text-primary)]">
            Click to see details
          </span>
        </div>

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

        {/* Photo count bottom-right */}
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

      {/* Minimal Footer Row: Price on left, Plot ID + Edit on right */}
      <div className="mt-3 flex items-center justify-between gap-2">
        <span
          className={`text-[18px] font-semibold leading-snug tabular-nums ${
            isSold
              ? "text-[var(--text-secondary)]"
              : "text-[var(--text-primary)]"
          }`}
        >
          {formatPKRCompact(plot.price)}
        </span>

        <div className="flex items-center gap-1.5">
          <span className="text-[12px] tabular-nums text-[var(--text-secondary)]">
            {plot.plotNumber}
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
      </div>
    </article>
  );
}

export function PlotCardSkeleton() {
  return (
    <div className="rounded-[var(--radius-card)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-4">
      <div className="aspect-[4/3] w-full animate-pulse rounded-[var(--radius-control)] bg-[var(--bg-subtle)]" />
      <div className="mt-3 flex items-center justify-between">
        <div className="h-5 w-28 animate-pulse rounded bg-[var(--bg-subtle)]" />
        <div className="h-4 w-14 animate-pulse rounded bg-[var(--bg-subtle)]" />
      </div>
    </div>
  );
}
