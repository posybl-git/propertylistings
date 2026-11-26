"use client";

import React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { AreaMarketSummary, TrendPoint } from "@/lib/analytics";

const LINE_COLORS = [
  "#047857", // emerald-700
  "#0284c7", // sky-600
  "#d97706", // amber-600
  "#7c3aed", // violet-600
  "#dc2626", // red-600
  "#0f172a", // slate-900
];

const SHORT_AREA_NAMES: Record<string, string> = {
  "B-17 Multi Gardens": "B-17",
  "Faisal Hills": "Faisal Hills",
  "DHA Islamabad": "DHA ISB",
  "Gulberg Greens": "Gulberg",
  "Bahria Town Rawalpindi": "Bahria RWP",
  "Chaklala Scheme III": "Chaklala III",
};

const formatAreaTick = (name: string) => SHORT_AREA_NAMES[name] ?? name;

export function MarketAvgMedianChart({
  summaries,
}: {
  summaries: AreaMarketSummary[];
}) {
  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={summaries}
          margin={{ top: 10, right: 12, left: -12, bottom: 20 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
          <XAxis
            dataKey="areaName"
            tickFormatter={formatAreaTick}
            tick={{ fontSize: 11, fill: "#475569" }}
            interval={0}
            angle={-15}
            textAnchor="end"
            height={52}
          />
          <YAxis
            tick={{ fontSize: 11, fill: "#475569" }}
            tickFormatter={(v) => `${v}L`}
          />
          <Tooltip
            formatter={(value) => [`Rs ${value} Lac / marla`, ""]}
            contentStyle={{
              borderRadius: "12px",
              borderColor: "#e2e8f0",
              fontSize: "12px",
            }}
          />
          <Legend wrapperStyle={{ fontSize: "12px" }} />
          <Bar
            dataKey="avgPricePerMarlaLac"
            name="Avg / Marla (Lac)"
            fill="#047857"
            radius={[6, 6, 0, 0]}
          />
          <Bar
            dataKey="medianPricePerMarlaLac"
            name="Median / Marla (Lac)"
            fill="#0ea5e9"
            radius={[6, 6, 0, 0]}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function MarketTrendLineChart({
  trends,
  areaNames,
}: {
  trends: TrendPoint[];
  areaNames: string[];
}) {
  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart
          data={trends}
          margin={{ top: 10, right: 12, left: -12, bottom: 8 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
          <XAxis dataKey="month" tick={{ fontSize: 11, fill: "#475569" }} />
          <YAxis
            tick={{ fontSize: 11, fill: "#475569" }}
            tickFormatter={(v) => `${v}L`}
          />
          <Tooltip
            formatter={(value) => [`Rs ${value} Lac / marla`, ""]}
            contentStyle={{
              borderRadius: "12px",
              borderColor: "#e2e8f0",
              fontSize: "12px",
            }}
          />
          <Legend wrapperStyle={{ fontSize: "12px" }} />
          {areaNames.map((name, idx) => (
            <Line
              key={name}
              type="monotone"
              dataKey={name}
              stroke={LINE_COLORS[idx % LINE_COLORS.length]}
              strokeWidth={2.5}
              dot={{ r: 3 }}
              connectNulls
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function MarketSupplyChart({
  summaries,
}: {
  summaries: AreaMarketSummary[];
}) {
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={summaries}
          margin={{ top: 10, right: 12, left: -18, bottom: 20 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
          <XAxis
            dataKey="areaName"
            tickFormatter={formatAreaTick}
            tick={{ fontSize: 11, fill: "#475569" }}
            interval={0}
            angle={-15}
            textAnchor="end"
            height={52}
          />
          <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#475569" }} />
          <Tooltip
            contentStyle={{
              borderRadius: "12px",
              borderColor: "#e2e8f0",
              fontSize: "12px",
            }}
          />
          <Legend wrapperStyle={{ fontSize: "12px" }} />
          <Bar
            dataKey="availableCount"
            name="Available"
            stackId="supply"
            fill="#10b981"
          />
          <Bar
            dataKey="soldCount"
            name="Sold"
            stackId="supply"
            fill="#334155"
            radius={[6, 6, 0, 0]}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
