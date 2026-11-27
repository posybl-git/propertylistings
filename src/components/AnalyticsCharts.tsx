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
  "#18181b", // zinc-900
  "#059669", // emerald-600
  "#0284c7", // sky-600
  "#d97706", // amber-600
  "#71717a", // zinc-500
  "#dc2626", // red-600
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
          <CartesianGrid strokeDasharray="3 3" stroke="#f4f4f5" />
          <XAxis
            dataKey="areaName"
            tickFormatter={formatAreaTick}
            tick={{ fontSize: 11, fill: "#71717a" }}
            interval={0}
            angle={-15}
            textAnchor="end"
            height={52}
          />
          <YAxis
            tick={{ fontSize: 11, fill: "#71717a" }}
            tickFormatter={(v) => `${v}L`}
          />
          <Tooltip
            formatter={(value) => [`Rs ${value} Lac / marla`, ""]}
            contentStyle={{
              borderRadius: "8px",
              borderColor: "#e4e4e7",
              fontSize: "12px",
            }}
          />
          <Legend wrapperStyle={{ fontSize: "11px" }} />
          <Bar
            dataKey="avgPricePerMarlaLac"
            name="Avg / Marla (Lac)"
            fill="#18181b"
            radius={[4, 4, 0, 0]}
            isAnimationActive
            animationDuration={550}
            animationEasing="ease-out"
          />
          <Bar
            dataKey="medianPricePerMarlaLac"
            name="Median / Marla (Lac)"
            fill="#a1a1aa"
            radius={[4, 4, 0, 0]}
            isAnimationActive
            animationDuration={650}
            animationEasing="ease-out"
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
          <CartesianGrid strokeDasharray="3 3" stroke="#f4f4f5" />
          <XAxis dataKey="month" tick={{ fontSize: 11, fill: "#71717a" }} />
          <YAxis
            tick={{ fontSize: 11, fill: "#71717a" }}
            tickFormatter={(v) => `${v}L`}
          />
          <Tooltip
            formatter={(value) => [`Rs ${value} Lac / marla`, ""]}
            contentStyle={{
              borderRadius: "8px",
              borderColor: "#e4e4e7",
              fontSize: "12px",
            }}
          />
          <Legend wrapperStyle={{ fontSize: "11px" }} />
          {areaNames.map((name, idx) => (
            <Line
              key={name}
              type="monotone"
              dataKey={name}
              stroke={LINE_COLORS[idx % LINE_COLORS.length]}
              strokeWidth={2}
              dot={{ r: 2.5 }}
              activeDot={{ r: 4.5 }}
              connectNulls
              isAnimationActive
              animationDuration={650}
              animationEasing="ease-out"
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
          <CartesianGrid strokeDasharray="3 3" stroke="#f4f4f5" />
          <XAxis
            dataKey="areaName"
            tickFormatter={formatAreaTick}
            tick={{ fontSize: 11, fill: "#71717a" }}
            interval={0}
            angle={-15}
            textAnchor="end"
            height={52}
          />
          <YAxis
            allowDecimals={false}
            tick={{ fontSize: 11, fill: "#71717a" }}
          />
          <Tooltip
            contentStyle={{
              borderRadius: "8px",
              borderColor: "#e4e4e7",
              fontSize: "12px",
            }}
          />
          <Legend wrapperStyle={{ fontSize: "11px" }} />
          <Bar
            dataKey="availableCount"
            name="Available"
            stackId="supply"
            fill="#10b981"
            isAnimationActive
            animationDuration={550}
            animationEasing="ease-out"
          />
          <Bar
            dataKey="soldCount"
            name="Sold"
            stackId="supply"
            fill="#27272a"
            radius={[4, 4, 0, 0]}
            isAnimationActive
            animationDuration={650}
            animationEasing="ease-out"
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
