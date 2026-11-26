import {
  calculateMedian,
  computeDerivedPlotMetrics,
  formatMonthYear,
} from "./format";
import type { Area, City, PlotListing } from "./types";

export interface AreaMarketSummary {
  areaId: number;
  areaName: string;
  cityName: string;
  sqftPerMarla: number;
  listingCount: number;
  availableCount: number;
  soldCount: number;
  avgPricePerMarla: number;
  medianPricePerMarla: number;
  avgPricePerSqFt: number;
  avgPricePerMarlaLac: number;
  medianPricePerMarlaLac: number;
  trendChangePct: number;
}

export interface TrendPoint {
  month: string;
  monthKey: string;
  [areaName: string]: string | number;
}

/**
 * Aggregates area-level metrics (mirroring v_area_size_market_summary / market_stats_daily).
 */
export function computeAreaSummaries(params: {
  plots: PlotListing[];
  areas: Area[];
  cities: City[];
  sizeBucket: string; // "all" | "5 Marla" | "7 Marla" | "10 Marla" | "1 Kanal"
}): AreaMarketSummary[] {
  const { plots, areas, cities, sizeBucket } = params;

  const filtered =
    sizeBucket === "all"
      ? plots
      : plots.filter((p) => p.marlaLabel === sizeBucket);

  const summaries: AreaMarketSummary[] = [];

  for (const area of areas) {
    const areaPlots = filtered.filter((p) => p.areaId === area.id);
    if (areaPlots.length === 0) continue;

    const city = cities.find((c) => c.id === area.cityId);
    const perMarlaValues = areaPlots.map(
      (p) =>
        computeDerivedPlotMetrics({
          lengthFt: p.lengthFt,
          widthFt: p.widthFt,
          price: p.price,
          sqftPerMarla: area.sqftPerMarla,
        }).pricePerMarla
    );
    const perSqFtValues = areaPlots.map((p) => p.price / p.sqFt);

    const avgPerMarla =
      perMarlaValues.reduce((s, v) => s + v, 0) / perMarlaValues.length;
    const medianPerMarla = calculateMedian(perMarlaValues);
    const avgPerSqFt =
      perSqFtValues.reduce((s, v) => s + v, 0) / perSqFtValues.length;

    // Earliest vs latest price-per-marla across priceHistory in this area
    const earliestVals: number[] = [];
    const latestVals: number[] = [];
    for (const p of areaPlots) {
      if (p.priceHistory.length >= 2) {
        const sorted = [...p.priceHistory].sort(
          (a, b) =>
            new Date(a.recordedAt).getTime() - new Date(b.recordedAt).getTime()
        );
        const firstPpm = (sorted[0].price / p.sqFt) * area.sqftPerMarla;
        const lastPpm =
          (sorted[sorted.length - 1].price / p.sqFt) * area.sqftPerMarla;
        earliestVals.push(firstPpm);
        latestVals.push(lastPpm);
      }
    }

    let trendChangePct = 0;
    if (earliestVals.length > 0) {
      const avgEarly =
        earliestVals.reduce((s, v) => s + v, 0) / earliestVals.length;
      const avgLate =
        latestVals.reduce((s, v) => s + v, 0) / latestVals.length;
      if (avgEarly > 0) {
        trendChangePct = ((avgLate - avgEarly) / avgEarly) * 100;
      }
    }

    summaries.push({
      areaId: area.id,
      areaName: area.name,
      cityName: city?.name ?? "",
      sqftPerMarla: area.sqftPerMarla,
      listingCount: areaPlots.length,
      availableCount: areaPlots.filter((p) => p.status === "available").length,
      soldCount: areaPlots.filter((p) => p.status === "sold").length,
      avgPricePerMarla: Math.round(avgPerMarla),
      medianPricePerMarla: Math.round(medianPerMarla),
      avgPricePerSqFt: Math.round(avgPerSqFt),
      avgPricePerMarlaLac: Number((avgPerMarla / 100000).toFixed(2)),
      medianPricePerMarlaLac: Number((medianPerMarla / 100000).toFixed(2)),
      trendChangePct: Number(trendChangePct.toFixed(1)),
    });
  }

  return summaries.sort((a, b) => b.avgPricePerMarla - a.avgPricePerMarla);
}

/**
 * Builds monthly average price-per-marla (in PKR Lac) series per area from priceHistory.
 */
export function computeAreaMonthlyTrends(params: {
  plots: PlotListing[];
  areas: Area[];
  sizeBucket: string;
}): TrendPoint[] {
  const { plots, areas, sizeBucket } = params;
  const filtered =
    sizeBucket === "all"
      ? plots
      : plots.filter((p) => p.marlaLabel === sizeBucket);

  const buckets = new Map<
    string,
    { label: string; byArea: Map<string, number[]> }
  >();

  for (const plot of filtered) {
    const area = areas.find((a) => a.id === plot.areaId);
    if (!area) continue;

    for (const ph of plot.priceHistory) {
      const d = new Date(ph.recordedAt);
      if (Number.isNaN(d.getTime())) continue;
      const monthKey = `${d.getUTCFullYear()}-${String(
        d.getUTCMonth() + 1
      ).padStart(2, "0")}`;
      const label = formatMonthYear(ph.recordedAt);

      if (!buckets.has(monthKey)) {
        buckets.set(monthKey, { label, byArea: new Map() });
      }
      const entry = buckets.get(monthKey)!;
      if (!entry.byArea.has(area.name)) {
        entry.byArea.set(area.name, []);
      }
      const ppmLac = ((ph.price / plot.sqFt) * area.sqftPerMarla) / 100000;
      entry.byArea.get(area.name)!.push(ppmLac);
    }
  }

  const keys = Array.from(buckets.keys()).sort();
  return keys.map((key) => {
    const b = buckets.get(key)!;
    const row: TrendPoint = { month: b.label, monthKey: key };
    for (const [areaName, values] of b.byArea.entries()) {
      const avg = values.reduce((s, v) => s + v, 0) / values.length;
      row[areaName] = Number(avg.toFixed(2));
    }
    return row;
  });
}

export function buildListingsCsv(params: {
  plots: PlotListing[];
  areas: Area[];
  cities: City[];
}): string {
  const headers = [
    "ID",
    "City",
    "Area",
    "Plot Number",
    "Size Label",
    "Width (ft)",
    "Length (ft)",
    "Sq Ft",
    "Price (PKR)",
    "Price Per Marla (PKR)",
    "Price Per SqFt (PKR)",
    "Status",
    "Corner",
    "Park Facing",
    "Main Road",
    "Created At",
  ];

  const rows = params.plots.map((p) => {
    const area = params.areas.find((a) => a.id === p.areaId);
    const city = params.cities.find((c) => c.id === p.cityId);
    const m = computeDerivedPlotMetrics({
      lengthFt: p.lengthFt,
      widthFt: p.widthFt,
      price: p.price,
      sqftPerMarla: area?.sqftPerMarla ?? 225,
    });
    return [
      p.id,
      `"${city?.name ?? ""}"`,
      `"${area?.name ?? ""}"`,
      `"${p.plotNumber}"`,
      `"${p.marlaLabel}"`,
      p.widthFt,
      p.lengthFt,
      p.sqFt,
      p.price,
      Math.round(m.pricePerMarla),
      Math.round(m.pricePerSqFt),
      p.status,
      p.features.corner,
      p.features.parkFacing,
      p.features.mainRoad,
      p.createdAt,
    ].join(",");
  });

  return [headers.join(","), ...rows].join("\n");
}
