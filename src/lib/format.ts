/**
 * Formatting and derived metric helpers for Pakistani real estate (PKR Lac/Crore & Marla/SqFt).
 */

export function formatPKRCompact(amount: number): string {
  if (!Number.isFinite(amount) || amount <= 0) return "Rs 0";
  if (amount >= 10_000_000) {
    const crore = amount / 10_000_000;
    return `Rs ${crore.toFixed(crore >= 10 ? 1 : 2)} Cr`;
  }
  if (amount >= 100_000) {
    const lac = amount / 100_000;
    return `Rs ${lac.toFixed(lac >= 100 ? 0 : 1)} Lac`;
  }
  return `Rs ${Math.round(amount).toLocaleString("en-PK")}`;
}

export function formatPKRFull(amount: number): string {
  if (!Number.isFinite(amount)) return "Rs 0";
  return `Rs ${Math.round(amount).toLocaleString("en-PK")}`;
}

export function computeDerivedPlotMetrics(params: {
  lengthFt: number;
  widthFt: number;
  price: number;
  sqftPerMarla: number;
}) {
  const length = Math.max(0, params.lengthFt);
  const width = Math.max(0, params.widthFt);
  const sqFt = Math.round(length * width * 100) / 100;
  const sqftPerMarla = params.sqftPerMarla > 0 ? params.sqftPerMarla : 225;
  const marlas = sqFt > 0 ? sqFt / sqftPerMarla : 0;
  const pricePerSqFt = sqFt > 0 && params.price > 0 ? params.price / sqFt : 0;
  const pricePerMarla = pricePerSqFt * sqftPerMarla;

  return {
    sqFt,
    marlas,
    pricePerSqFt,
    pricePerMarla,
    marlaLabel: deriveMarlaLabel(sqFt, sqftPerMarla),
  };
}

export function deriveMarlaLabel(sqFt: number, sqftPerMarla: number): string {
  if (sqFt <= 0) return "Custom";
  const marlas = sqFt / (sqftPerMarla || 225);

  const buckets: { target: number; label: string }[] = [
    { target: 5, label: "5 Marla" },
    { target: 7, label: "7 Marla" },
    { target: 10, label: "10 Marla" },
    { target: 20, label: "1 Kanal" },
  ];

  for (const b of buckets) {
    if (Math.abs(marlas - b.target) <= 0.65) {
      return b.label;
    }
  }

  if (marlas >= 20) {
    const kanals = marlas / 20;
    return `${kanals.toFixed(1)} Kanal`;
  }
  return `${marlas.toFixed(1)} Marla`;
}

export function formatShortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function formatMonthYear(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-GB", {
    month: "short",
    year: "2-digit",
  });
}

export function calculateMedian(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 0) {
    return (sorted[mid - 1] + sorted[mid]) / 2;
  }
  return sorted[mid];
}
