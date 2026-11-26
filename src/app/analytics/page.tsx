"use client";

import React, { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { Download, TrendingUp } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import {
  buildListingsCsv,
  computeAreaMonthlyTrends,
  computeAreaSummaries,
} from "@/lib/analytics";
import {
  calculateMedian,
  computeDerivedPlotMetrics,
  formatPKRCompact,
  formatPKRFull,
} from "@/lib/format";
import { useAppStore } from "@/lib/store";

const MarketAvgMedianChart = dynamic(
  () =>
    import("@/components/AnalyticsCharts").then(
      (m) => m.MarketAvgMedianChart
    ),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-72 items-center justify-center text-xs text-slate-400">
        Loading chart…
      </div>
    ),
  }
);

const MarketTrendLineChart = dynamic(
  () =>
    import("@/components/AnalyticsCharts").then(
      (m) => m.MarketTrendLineChart
    ),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-72 items-center justify-center text-xs text-slate-400">
        Loading trend chart…
      </div>
    ),
  }
);

const MarketSupplyChart = dynamic(
  () =>
    import("@/components/AnalyticsCharts").then((m) => m.MarketSupplyChart),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-64 items-center justify-center text-xs text-slate-400">
        Loading supply chart…
      </div>
    ),
  }
);

const SIZE_BUCKETS = ["all", "5 Marla", "7 Marla", "10 Marla", "1 Kanal"] as const;

export default function AnalyticsPage() {
  const { plots, areas, cities } = useAppStore();

  const [sizeBucket, setSizeBucket] = useState<string>("all");
  const [compareIds, setCompareIds] = useState<number[]>([1, 2, 3]);

  const summaries = useMemo(
    () => computeAreaSummaries({ plots, areas, cities, sizeBucket }),
    [plots, areas, cities, sizeBucket]
  );

  const trends = useMemo(
    () => computeAreaMonthlyTrends({ plots, areas, sizeBucket }),
    [plots, areas, sizeBucket]
  );

  const visibleAreaNames = useMemo(() => {
    const selectedNames = areas
      .filter((a) => compareIds.includes(a.id))
      .map((a) => a.name);
    if (selectedNames.length > 0) return selectedNames;
    return summaries.map((s) => s.areaName);
  }, [areas, compareIds, summaries]);

  const overallStats = useMemo(() => {
    const filtered =
      sizeBucket === "all"
        ? plots
        : plots.filter((p) => p.marlaLabel === sizeBucket);
    const available = filtered.filter((p) => p.status === "available").length;
    const sold = filtered.filter((p) => p.status === "sold").length;
    const ppmList = filtered.map((p) => {
      const area = areas.find((a) => a.id === p.areaId);
      return computeDerivedPlotMetrics({
        lengthFt: p.lengthFt,
        widthFt: p.widthFt,
        price: p.price,
        sqftPerMarla: area?.sqftPerMarla ?? 225,
      }).pricePerMarla;
    });
    const medianPpm = calculateMedian(ppmList);
    const avgPpm =
      ppmList.length > 0
        ? ppmList.reduce((s, v) => s + v, 0) / ppmList.length
        : 0;
    return {
      total: filtered.length,
      available,
      sold,
      medianPpm,
      avgPpm,
    };
  }, [plots, areas, sizeBucket]);

  const toggleCompareArea = (areaId: number) => {
    setCompareIds((prev) => {
      if (prev.includes(areaId)) {
        return prev.length > 1 ? prev.filter((id) => id !== areaId) : prev;
      }
      if (prev.length >= 3) {
        return [...prev.slice(1), areaId];
      }
      return [...prev, areaId];
    });
  };

  const handleExportCsv = () => {
    const filtered =
      sizeBucket === "all"
        ? plots
        : plots.filter((p) => p.marlaLabel === sizeBucket);
    const csv = buildListingsCsv({ plots: filtered, areas, cities });
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute(
      "download",
      `plotpulse-market-${sizeBucket.replace(/\s+/g, "-").toLowerCase()}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const comparedSummaries = useMemo(
    () => summaries.filter((s) => compareIds.includes(s.areaId)),
    [summaries, compareIds]
  );

  return (
    <AppShell>
      <div className="space-y-5">
        {/* Header & Size Filter */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900">
              Market Analysis
            </h1>
            <p className="text-xs text-slate-500">
              Derived via area-specific marla standards (225 vs 272.25 sq ft).
              Backed by SQL views & <code>market_stats_daily</code> in production.
            </p>
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-xs hover:bg-slate-50"
          >
            <Download className="h-4 w-4 text-emerald-700" />
            Export CSV
          </button>
        </div>

        {/* Size Bucket Filter Pills */}
        <div className="flex flex-wrap gap-1.5">
          {SIZE_BUCKETS.map((bucket) => (
            <button
              key={bucket}
              type="button"
              onClick={() => setSizeBucket(bucket)}
              className={`rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                sizeBucket === bucket
                  ? "border-emerald-600 bg-emerald-700 text-white shadow-xs"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              {bucket === "all" ? "All Plot Sizes" : bucket}
            </button>
          ))}
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Sample Size
            </div>
            <div className="mt-1 text-2xl font-extrabold tabular-nums text-slate-900">
              {overallStats.total}
            </div>
            <div className="mt-0.5 text-xs text-slate-500">
              {summaries.length} active societies
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Median Price / Marla
            </div>
            <div className="mt-1 text-2xl font-extrabold tabular-nums text-emerald-800">
              {formatPKRCompact(overallStats.medianPpm)}
            </div>
            <div className="mt-0.5 text-xs text-slate-500">
              Avg: {formatPKRCompact(overallStats.avgPpm)}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Available Supply
            </div>
            <div className="mt-1 text-2xl font-extrabold tabular-nums text-emerald-700">
              {overallStats.available}
            </div>
            <div className="mt-0.5 text-xs text-slate-500">
              {overallStats.total > 0
                ? Math.round((overallStats.available / overallStats.total) * 100)
                : 0}
              % active inventory
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Closed / Sold
            </div>
            <div className="mt-1 text-2xl font-extrabold tabular-nums text-slate-900">
              {overallStats.sold}
            </div>
            <div className="mt-0.5 text-xs text-slate-500">
              Verified deal records
            </div>
          </div>
        </div>

        {/* Charts Grid */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
            <h2 className="text-sm font-bold text-slate-900">
              Average vs. Median Price / Marla by Area
            </h2>
            <p className="mb-3 text-xs text-slate-500">
              PKR Lac per Marla ({sizeBucket === "all" ? "all sizes" : sizeBucket})
            </p>
            <MarketAvgMedianChart summaries={summaries} />
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
            <h2 className="text-sm font-bold text-slate-900">
              Price Trends Over Time per Area
            </h2>
            <p className="mb-3 text-xs text-slate-500">
              Monthly movement from append-only <code>price_history</code> (selected
              comparison areas)
            </p>
            <MarketTrendLineChart
              trends={trends}
              areaNames={visibleAreaNames}
            />
          </div>
        </div>

        {/* Side-by-Side Area Comparison */}
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Side-by-Side Area Comparison
              </h2>
              <p className="text-xs text-slate-500">
                Select up to 3 societies to compare side-by-side and plot on the
                trend chart.
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {areas.map((a) => {
                const selected = compareIds.includes(a.id);
                return (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => toggleCompareArea(a.id)}
                    className={`rounded-xl border px-2.5 py-1 text-xs font-semibold transition ${
                      selected
                        ? "border-emerald-600 bg-emerald-50 text-emerald-800"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    {a.name}
                  </button>
                );
              })}
            </div>
          </div>

          {comparedSummaries.length === 0 ? (
            <p className="mt-4 text-xs text-slate-500">
              No listings for the selected society + size combination.
            </p>
          ) : (
            <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
              {comparedSummaries.map((item) => (
                <div
                  key={item.areaId}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-4"
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="text-sm font-bold text-slate-900">
                        {item.areaName}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {item.cityName} · {item.sqftPerMarla} sq ft/marla
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                      <TrendingUp className="h-3 w-3" />+{item.trendChangePct}%
                    </span>
                  </div>

                  <dl className="mt-3 space-y-1.5 text-xs">
                    <div className="flex justify-between">
                      <dt className="text-slate-500">Avg / Marla</dt>
                      <dd className="font-bold tabular-nums text-slate-900">
                        {formatPKRCompact(item.avgPricePerMarla)}
                      </dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-slate-500">Median / Marla</dt>
                      <dd className="font-bold tabular-nums text-emerald-800">
                        {formatPKRCompact(item.medianPricePerMarla)}
                      </dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-slate-500">Avg / Sq Ft</dt>
                      <dd className="font-semibold tabular-nums text-slate-800">
                        {formatPKRFull(item.avgPricePerSqFt)}
                      </dd>
                    </div>
                    <div className="flex justify-between border-t border-slate-200 pt-1.5">
                      <dt className="text-slate-500">Supply (Avail / Sold)</dt>
                      <dd className="font-semibold tabular-nums text-slate-900">
                        {item.availableCount} avail · {item.soldCount} sold
                      </dd>
                    </div>
                  </dl>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Supply Counts Chart & Table */}
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
          <h2 className="text-sm font-bold text-slate-900">
            Supply Counts (Available vs. Sold)
          </h2>
          <p className="mb-3 text-xs text-slate-500">
            Active inventory vs. recorded closed transactions across societies.
          </p>
          <MarketSupplyChart summaries={summaries} />
        </section>
      </div>
    </AppShell>
  );
}
