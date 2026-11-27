"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  Camera,
  Check,
  Info,
  Ruler,
  Trash2,
} from "lucide-react";
import {
  computeDerivedPlotMetrics,
  formatPKRCompact,
  formatPKRFull,
} from "@/lib/format";
import { useAppStore, type UpsertPlotInput } from "@/lib/store";
import type { PlotListing, PlotStatus } from "@/lib/types";
import { getPriceSanityAlerts, plotFormSchema } from "@/lib/validation";

interface PlotFormProps {
  existingPlot?: PlotListing;
}

export function PlotForm({ existingPlot }: PlotFormProps) {
  const router = useRouter();
  const {
    cities,
    areas,
    blocks,
    sizePresets,
    addPlot,
    updatePlot,
    deletePlot,
    findDuplicatePlot,
  } = useAppStore();

  const defaultCityId = existingPlot?.cityId ?? cities[0]?.id ?? 1;
  const firstAreaForCity =
    areas.find((a) => a.cityId === defaultCityId) ?? areas[0];
  const defaultAreaId = existingPlot?.areaId ?? firstAreaForCity?.id ?? 1;
  const firstBlockForArea =
    blocks.find((b) => b.areaId === defaultAreaId) ?? blocks[0];
  const defaultBlockId = existingPlot?.blockId ?? firstBlockForArea?.id ?? 1;

  const [cityId, setCityId] = useState<number>(defaultCityId);
  const [areaId, setAreaId] = useState<number>(defaultAreaId);
  const [blockId, setBlockId] = useState<number>(defaultBlockId);
  const [plotNumber, setPlotNumber] = useState(existingPlot?.plotNumber ?? "");

  const [lengthFt, setLengthFt] = useState<string>(
    String(existingPlot?.lengthFt ?? 50)
  );
  const [widthFt, setWidthFt] = useState<string>(
    String(existingPlot?.widthFt ?? 25)
  );
  const [priceStr, setPriceStr] = useState<string>(
    existingPlot ? String(existingPlot.price) : "7800000"
  );
  const [askingPriceStr, setAskingPriceStr] = useState<string>(
    existingPlot?.askingPrice ? String(existingPlot.askingPrice) : ""
  );
  const [status, setStatus] = useState<PlotStatus>(
    existingPlot?.status ?? "available"
  );
  const [corner, setCorner] = useState(existingPlot?.features.corner ?? false);
  const [parkFacing, setParkFacing] = useState(
    existingPlot?.features.parkFacing ?? false
  );
  const [mainRoad, setMainRoad] = useState(
    existingPlot?.features.mainRoad ?? false
  );
  const [contact, setContact] = useState(existingPlot?.contact ?? "");
  const [notes, setNotes] = useState(existingPlot?.notes ?? "");
  const [photos, setPhotos] = useState<string[]>(existingPlot?.photos ?? []);
  const [priceChangeNote, setPriceChangeNote] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const filteredAreas = useMemo(
    () => areas.filter((a) => a.cityId === cityId),
    [areas, cityId]
  );

  const filteredBlocks = useMemo(
    () => blocks.filter((b) => b.areaId === areaId),
    [blocks, areaId]
  );

  const selectedArea = useMemo(
    () => areas.find((a) => a.id === areaId),
    [areas, areaId]
  );

  const parsedLength = Number(lengthFt) || 0;
  const parsedWidth = Number(widthFt) || 0;
  const parsedPrice = Number(priceStr) || 0;
  const parsedAsking = askingPriceStr.trim() ? Number(askingPriceStr) : undefined;

  const metrics = useMemo(
    () =>
      computeDerivedPlotMetrics({
        lengthFt: parsedLength,
        widthFt: parsedWidth,
        price: parsedPrice,
        sqftPerMarla: selectedArea?.sqftPerMarla ?? 225,
      }),
    [parsedLength, parsedWidth, parsedPrice, selectedArea]
  );

  const sanityAlerts = useMemo(
    () =>
      getPriceSanityAlerts({
        price: parsedPrice,
        askingPrice: parsedAsking,
        sqFt: metrics.sqFt,
      }),
    [parsedPrice, parsedAsking, metrics.sqFt]
  );

  const duplicatePlot = useMemo(
    () => findDuplicatePlot(areaId, blockId, plotNumber, existingPlot?.id),
    [findDuplicatePlot, areaId, blockId, plotNumber, existingPlot?.id]
  );

  const handleCityChange = (nextCityId: number) => {
    setCityId(nextCityId);
    const nextArea = areas.find((a) => a.cityId === nextCityId);
    if (nextArea) {
      setAreaId(nextArea.id);
      const nextBlock = blocks.find((b) => b.areaId === nextArea.id);
      if (nextBlock) setBlockId(nextBlock.id);
    }
  };

  const handleAreaChange = (nextAreaId: number) => {
    setAreaId(nextAreaId);
    const nextBlock = blocks.find((b) => b.areaId === nextAreaId);
    if (nextBlock) setBlockId(nextBlock.id);
  };

  const applyPreset = (len: number, wid: number) => {
    setLengthFt(String(len));
    setWidthFt(String(wid));
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    Array.from(files)
      .slice(0, 4 - photos.length)
      .forEach((file) => {
        const reader = new FileReader();
        reader.onload = () => {
          if (typeof reader.result === "string") {
            setPhotos((prev) => [...prev.slice(0, 3), reader.result as string]);
          }
        };
        reader.readAsDataURL(file);
      });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const payload: UpsertPlotInput = {
      cityId,
      areaId,
      blockId,
      plotNumber,
      lengthFt: parsedLength,
      widthFt: parsedWidth,
      price: parsedPrice,
      askingPrice: parsedAsking,
      status,
      features: { corner, parkFacing, mainRoad },
      contact,
      notes,
      photos,
      priceChangeNote,
    };

    const validated = plotFormSchema.safeParse(payload);
    if (!validated.success) {
      setFormError(
        validated.error.issues[0]?.message ?? "Please review form inputs"
      );
      return;
    }

    if (existingPlot) {
      const res = await updatePlot(existingPlot.id, payload);
      if (!res.ok) {
        setFormError(res.error ?? "Failed to update plot");
        return;
      }
    } else {
      const res = await addPlot(payload);
      if (!res.ok) {
        setFormError(res.error ?? "Failed to save plot");
        return;
      }
    }

    router.push("/plots");
  };

  const handleDelete = async () => {
    if (!existingPlot) return;
    const res = await deletePlot(existingPlot.id);
    if (!res.ok) {
      setFormError(res.error ?? "Failed to delete plot");
      return;
    }
    router.push("/plots");
  };

  const fieldCls =
    "h-10 sm:h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-900 outline-none transition focus:border-zinc-900";

  return (
    <form onSubmit={handleSubmit} className="mx-auto max-w-2xl space-y-4">
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={() => router.back()}
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-zinc-900">
            {existingPlot
              ? `Edit Plot ${existingPlot.plotNumber}`
              : "Record Plot Listing"}
          </h1>
          <p className="text-xs text-zinc-500">
            Dimensions & sq ft are stored as source of truth; marla adapts per
            society.
          </p>
        </div>
      </div>

      {/* Section 1: Cascading Location */}
      <section className="rounded-xl border border-zinc-200 bg-white p-4 sm:p-5">
        <h2 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
          1. Location (Cascading Lookup)
        </h2>
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-700">
              City
            </label>
            <select
              value={cityId}
              onChange={(e) => handleCityChange(Number(e.target.value))}
              className={fieldCls}
            >
              {cities.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-700">
              Area / Society
            </label>
            <select
              value={areaId}
              onChange={(e) => handleAreaChange(Number(e.target.value))}
              className={fieldCls}
            >
              {filteredAreas.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
            {selectedArea && (
              <p className="mt-1 text-[11px] text-zinc-500">
                Standard:{" "}
                <span className="font-medium text-zinc-700">
                  {selectedArea.sqftPerMarla} sq ft
                </span>{" "}
                / marla
              </p>
            )}
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-700">
              Phase / Block / Sector
            </label>
            <select
              value={blockId}
              onChange={(e) => setBlockId(Number(e.target.value))}
              className={fieldCls}
            >
              {filteredBlocks.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-3">
          <label className="mb-1 block text-xs font-medium text-zinc-700">
            Plot Number
          </label>
          <input
            type="text"
            value={plotNumber}
            onChange={(e) => setPlotNumber(e.target.value)}
            placeholder="e.g. EX-142, A-88, 214"
            className={fieldCls}
            required
          />
        </div>

        {duplicatePlot && (
          <div className="mt-3 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <div>
              <span className="font-semibold">Duplicate warning:</span> Plot{" "}
              <span className="font-semibold">{duplicatePlot.plotNumber}</span>{" "}
              already exists in this block (recorded at{" "}
              {formatPKRCompact(duplicatePlot.price)}, {duplicatePlot.status}).
              You can still proceed if this is a separate update, or edit the
              existing record instead.
            </div>
          </div>
        )}
      </section>

      {/* Section 2: Size Presets & Dimensions */}
      <section className="rounded-xl border border-zinc-200 bg-white p-4 sm:p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
            2. Plot Size & Dimensions
          </h2>
          <span className="inline-flex items-center gap-1 text-[11px] text-zinc-400">
            <Ruler className="h-3.5 w-3.5" />
            Length × Width (ft)
          </span>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {sizePresets.map((preset) => {
            const isSelected =
              parsedLength === preset.lengthFt && parsedWidth === preset.widthFt;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyPreset(preset.lengthFt, preset.widthFt)}
                className={`rounded-lg border px-3 py-2 text-left transition duration-150 active:scale-[0.98] ${
                  isSelected
                    ? "border-zinc-900 bg-zinc-900 text-white"
                    : "border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300"
                }`}
              >
                <div className="text-xs font-semibold">{preset.label}</div>
                <div
                  className={`text-[11px] ${
                    isSelected ? "text-zinc-300" : "text-zinc-500"
                  }`}
                >
                  {preset.dimensionLabel} ft
                </div>
              </button>
            );
          })}
        </div>

        <div className="mt-3 grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-700">
              Width (ft)
            </label>
            <input
              type="number"
              step="0.01"
              min="1"
              value={widthFt}
              onChange={(e) => setWidthFt(e.target.value)}
              className={`${fieldCls} tabular-nums`}
              required
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-700">
              Length (ft)
            </label>
            <input
              type="number"
              step="0.01"
              min="1"
              value={lengthFt}
              onChange={(e) => setLengthFt(e.target.value)}
              className={`${fieldCls} tabular-nums`}
              required
            />
          </div>
        </div>
      </section>

      {/* Section 3: Pricing & Live Auto-Calculation */}
      <section className="rounded-xl border border-zinc-200 bg-white p-4 sm:p-5">
        <h2 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
          3. Pricing & Auto-Calculations
        </h2>

        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-700">
              Recorded / Deal Price (PKR)
            </label>
            <input
              type="number"
              min="1"
              step="10000"
              value={priceStr}
              onChange={(e) => setPriceStr(e.target.value)}
              className={`${fieldCls} tabular-nums`}
              required
            />
            <div className="mt-1.5 flex items-center justify-between text-[11px] text-zinc-500">
              <span>{formatPKRCompact(parsedPrice)}</span>
              <div className="flex gap-1">
                {[50, 80, 120, 250].map((lac) => (
                  <button
                    key={lac}
                    type="button"
                    onClick={() => setPriceStr(String(lac * 100000))}
                    className="rounded border border-zinc-200 px-1.5 py-0.5 text-[10px] font-medium text-zinc-600 hover:bg-zinc-100"
                  >
                    {lac >= 100 ? `${lac / 100}Cr` : `${lac}L`}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-700">
              Asking Price (PKR, optional)
            </label>
            <input
              type="number"
              min="1"
              step="10000"
              value={askingPriceStr}
              onChange={(e) => setAskingPriceStr(e.target.value)}
              placeholder="e.g. 8200000"
              className={`${fieldCls} tabular-nums`}
            />
            {parsedAsking ? (
              <p className="mt-1 text-[11px] text-zinc-500">
                {formatPKRCompact(parsedAsking)}
              </p>
            ) : null}
          </div>
        </div>

        {existingPlot && existingPlot.price !== parsedPrice && (
          <div className="mt-3">
            <label className="mb-1 block text-xs font-medium text-zinc-800">
              Price History Note (price changed from{" "}
              {formatPKRCompact(existingPlot.price)})
            </label>
            <input
              type="text"
              value={priceChangeNote}
              onChange={(e) => setPriceChangeNote(e.target.value)}
              placeholder="e.g. Revised dealer demand / Final closed deal"
              className={fieldCls}
            />
          </div>
        )}

        {/* Calm Live Calculated Banner */}
        <div className="mt-4 grid grid-cols-2 divide-x divide-y divide-zinc-200 rounded-lg border border-zinc-200 bg-zinc-50 sm:grid-cols-4 sm:divide-y-0">
          <div className="p-3">
            <div className="text-[10px] font-medium uppercase tracking-wider text-zinc-400">
              Total Sq Ft
            </div>
            <div className="mt-0.5 text-sm font-semibold tabular-nums text-zinc-900">
              {metrics.sqFt.toLocaleString()} sq ft
            </div>
          </div>
          <div className="p-3">
            <div className="text-[10px] font-medium uppercase tracking-wider text-zinc-400">
              Derived Marla
            </div>
            <div className="mt-0.5 text-sm font-semibold tabular-nums text-zinc-900">
              {metrics.marlaLabel} ({metrics.marlas.toFixed(2)})
            </div>
          </div>
          <div className="p-3">
            <div className="text-[10px] font-medium uppercase tracking-wider text-zinc-400">
              Price / Marla
            </div>
            <div className="mt-0.5 text-sm font-semibold tabular-nums text-zinc-900">
              {formatPKRCompact(metrics.pricePerMarla)}
            </div>
          </div>
          <div className="p-3">
            <div className="text-[10px] font-medium uppercase tracking-wider text-zinc-400">
              Price / Sq Ft
            </div>
            <div className="mt-0.5 text-sm font-semibold tabular-nums text-zinc-900">
              {formatPKRFull(metrics.pricePerSqFt)}
            </div>
          </div>
        </div>

        {sanityAlerts.length > 0 && (
          <div className="mt-3 space-y-2">
            {sanityAlerts.map((alert, i) => (
              <div
                key={i}
                className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-xs ${
                  alert.type === "warning"
                    ? "border-amber-200 bg-amber-50 text-amber-900"
                    : "border-zinc-200 bg-zinc-50 text-zinc-700"
                }`}
              >
                {alert.type === "warning" ? (
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                ) : (
                  <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-zinc-500" />
                )}
                <div>
                  <span className="font-semibold">{alert.title}:</span>{" "}
                  {alert.message}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Section 4: Status, Features, Contact, Notes & Optional Photos */}
      <section className="rounded-xl border border-zinc-200 bg-white p-4 sm:p-5">
        <h2 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
          4. Status, Features & Notes
        </h2>

        <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-700">
              Listing Status
            </label>
            <div className="grid grid-cols-2 gap-2">
              {(["available", "sold"] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatus(st)}
                  className={`h-9 rounded-lg border text-xs font-medium capitalize transition ${
                    status === st
                      ? "border-zinc-900 bg-zinc-900 text-white"
                      : "border-zinc-200 bg-white text-zinc-600 hover:border-zinc-300"
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-700">
              Plot Features
            </label>
            <div className="flex flex-wrap gap-1.5">
              {[
                { key: "corner", label: "Corner", val: corner, set: setCorner },
                {
                  key: "parkFacing",
                  label: "Park-facing",
                  val: parkFacing,
                  set: setParkFacing,
                },
                {
                  key: "mainRoad",
                  label: "Main Road",
                  val: mainRoad,
                  set: setMainRoad,
                },
              ].map((feat) => (
                <button
                  key={feat.key}
                  type="button"
                  onClick={() => feat.set(!feat.val)}
                  className={`h-9 rounded-lg border px-3 text-xs font-medium transition ${
                    feat.val
                      ? "border-zinc-900 bg-zinc-900 text-white"
                      : "border-zinc-200 bg-white text-zinc-600 hover:border-zinc-300"
                  }`}
                >
                  {feat.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-4 space-y-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-700">
              Dealer / Owner Contact
            </label>
            <input
              type="text"
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              placeholder="e.g. 0300-5123490 (Tariq Estate)"
              className={fieldCls}
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-700">
              Notes
            </label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Level, possession status, street width, approach, NDC notes…"
              className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-700">
              Optional Photos (client preview; compressed before Storage upload)
            </label>
            <div className="flex flex-wrap items-center gap-2">
              {photos.map((src, idx) => (
                <div
                  key={idx}
                  className="relative h-16 w-16 overflow-hidden rounded-lg border border-zinc-200"
                >
                  <img
                    src={src}
                    alt={`Plot photo ${idx + 1}`}
                    className="h-full w-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setPhotos((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="absolute right-0.5 top-0.5 rounded bg-zinc-900/75 px-1 text-[10px] text-white"
                  >
                    ×
                  </button>
                </div>
              ))}
              {photos.length < 4 && (
                <label className="flex h-16 cursor-pointer items-center gap-1.5 rounded-lg border border-dashed border-zinc-300 bg-zinc-50 px-3 text-xs font-medium text-zinc-600 hover:border-zinc-500 hover:text-zinc-900">
                  <Camera className="h-3.5 w-3.5" />
                  Add Photo
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handlePhotoUpload}
                    className="hidden"
                  />
                </label>
              )}
            </div>
          </div>
        </div>
      </section>

      {formError && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
          {formError}
        </div>
      )}

      <div className="flex items-center justify-between gap-3 pt-1">
        {existingPlot ? (
          <button
            type="button"
            onClick={handleDelete}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3.5 text-xs font-medium text-rose-700 hover:bg-rose-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete
          </button>
        ) : (
          <div />
        )}

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => router.back()}
            className="h-9 rounded-lg border border-zinc-200 bg-white px-4 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-zinc-900 px-4 text-xs font-medium text-white hover:bg-zinc-800"
          >
            <Check className="h-3.5 w-3.5" />
            {existingPlot ? "Save Changes" : "Save Plot Listing"}
          </button>
        </div>
      </div>
    </form>
  );
}
