"use client";

import { useParams } from "next/navigation";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { PlotForm } from "@/components/PlotForm";
import { useAppStore } from "@/lib/store";

export default function EditPlotPage() {
  const params = useParams<{ id: string }>();
  const { plots, canEditPlot } = useAppStore();
  const plotId = Number(params.id);
  const plot = plots.find((p) => p.id === plotId);

  return (
    <AppShell>
      {!plot ? (
        <div className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center">
          <h1 className="text-base font-bold text-slate-900">Plot not found</h1>
          <Link
            href="/plots"
            className="mt-4 inline-block rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white"
          >
            Back to Listings
          </Link>
        </div>
      ) : !canEditPlot(plot) ? (
        <div className="mx-auto max-w-md rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center">
          <h1 className="text-base font-bold text-rose-900">Permission Denied</h1>
          <p className="mt-1 text-xs text-rose-800">
            RLS rule: Members can only edit plots they created ({plot.createdByName}
            ). Switch to an Admin account or edit your own listings.
          </p>
          <Link
            href="/plots"
            className="mt-4 inline-block rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white"
          >
            Back to Listings
          </Link>
        </div>
      ) : (
        <PlotForm existingPlot={plot} />
      )}
    </AppShell>
  );
}
