import React from 'react';
import {
  ArrowUpFromLine,
  CloudRain,
  Container,
  Droplet,
  Droplets,
  Gauge,
  Sprout,
  Waves,
} from 'lucide-react';
import type { DigitalTwinState } from '../../../shared/types';

interface WaterQuantityMeterProps {
  state: DigitalTwinState;
  compact?: boolean;
  onToggleFieldRecovery?: (enabled: boolean) => void;
}

export const WaterQuantityMeter: React.FC<WaterQuantityMeterProps> = ({
  state,
  compact = false,
  onToggleFieldRecovery,
}) => {
  const { water, irrigation, soil } = state;

  const totalProducedL =
    water.waterCollectedTodayL +
    water.rainwaterCollectedTodayL +
    water.fieldRecoveryTodayL;

  const totalUsedL = water.irrigationConsumedTodayL;
  const netBalanceL = totalProducedL - totalUsedL;
  const productionRateLph =
    water.condensationRateLph +
    (water.fieldRecoveryPumpRunning ? water.fieldRecoveryFlowLpm * 60 : 0);

  const maxComparison = Math.max(10, totalProducedL, totalUsedL, water.seepageTodayL);
  const producedBarPct = Math.min(100, (totalProducedL / maxComparison) * 100);
  const usedBarPct = Math.min(100, (totalUsedL / maxComparison) * 100);
  const seepageBarPct = Math.min(100, (water.seepageTodayL / maxComparison) * 100);
  const sumpPct = Math.min(100, Math.round((water.fieldSumpWaterL / 45) * 100));

  if (compact) {
    return (
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-xl p-3">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-lg bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 shrink-0">
            <Droplets className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] text-stone-500 dark:text-slate-400 truncate">
              Water Produced
            </div>
            <div className="font-mono text-sm font-semibold text-stone-900 dark:text-white tabular-nums">
              {totalProducedL.toFixed(2)} L
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 shrink-0">
            <Droplet className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] text-stone-500 dark:text-slate-400 truncate">
              Water Used
            </div>
            <div className="font-mono text-sm font-semibold text-stone-900 dark:text-white tabular-nums">
              {totalUsedL.toFixed(2)} L
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-lg bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 shrink-0">
            <Waves className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] text-stone-500 dark:text-slate-400 truncate">
              Soil Seepage
            </div>
            <div className="font-mono text-sm font-semibold text-stone-900 dark:text-white tabular-nums">
              {water.seepageTodayL.toFixed(2)} L
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-lg bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-300 shrink-0">
            <Container className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] text-stone-500 dark:text-slate-400 truncate">
              Tank / Sump
            </div>
            <div className="font-mono text-sm font-semibold text-stone-900 dark:text-white tabular-nums">
              {water.tankVolumeL.toFixed(1)}L / {water.fieldSumpWaterL.toFixed(1)}L
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <section
      aria-label="Seep Water Quantity Meter"
      className="bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-xl p-5 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-lg bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300">
            <Gauge className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-display text-base font-semibold text-stone-900 dark:text-white">
              Seep Water Quantity & Flow Meter
            </h3>
            <p className="text-xs text-stone-500 dark:text-slate-400">
              Live produced vs. irrigated & soil seepage quantities
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs font-mono tabular-nums">
          <div className="flex items-center gap-1.5 text-stone-700 dark:text-slate-200">
            <Container className="w-3.5 h-3.5 text-sky-600" />
            <span>
              Tank: {water.tankVolumeL.toFixed(1)} / {water.tankCapacityL} L ({water.tankPercentage}%)
            </span>
          </div>
          <div className="flex items-center gap-1.5 text-stone-700 dark:text-slate-200">
            <Sprout className="w-3.5 h-3.5 text-emerald-700" />
            <span>
              Net Balance: {netBalanceL >= 0 ? '+' : ''}
              {netBalanceL.toFixed(2)} L
            </span>
          </div>
        </div>
      </div>

      {/* Primary Three Live Meters: Water Produced, Water Used, Soil Seepage */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* 1. Water Produced */}
        <div className="p-4 rounded-lg bg-stone-50 dark:bg-slate-800/60 border border-stone-200 dark:border-slate-700 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-600 dark:text-slate-300">
              <Droplets className="w-4 h-4 text-sky-600" />
              Water Produced
            </span>
            <span className="font-mono text-[11px] text-sky-700 dark:text-sky-300 tabular-nums">
              +{productionRateLph.toFixed(2)} L/h
            </span>
          </div>
          <div className="font-mono text-2xl font-bold text-stone-900 dark:text-white tabular-nums">
            {totalProducedL.toFixed(2)} L
          </div>
          <div className="h-2 rounded-full bg-stone-200 dark:bg-slate-700 overflow-hidden">
            <div
              className="h-full bg-sky-600 rounded-full transition-all duration-300"
              style={{ width: `${producedBarPct}%` }}
            />
          </div>
          <div className="grid grid-cols-3 gap-1 text-[11px] text-stone-500 dark:text-slate-400 font-mono tabular-nums pt-0.5">
            <span>Air: {water.waterCollectedTodayL.toFixed(1)}L</span>
            <span>Rain: {water.rainwaterCollectedTodayL.toFixed(1)}L</span>
            <span>Sump: {water.fieldRecoveryTodayL.toFixed(1)}L</span>
          </div>
        </div>

        {/* 2. Water Used */}
        <div className="p-4 rounded-lg bg-stone-50 dark:bg-slate-800/60 border border-stone-200 dark:border-slate-700 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-600 dark:text-slate-300">
              <Droplet className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
              Water Used (Irrigated)
            </span>
            <span className="font-mono text-[11px] text-emerald-800 dark:text-emerald-300 tabular-nums">
              {irrigation.pumpConfirmed
                ? `${irrigation.pumpFlowRateLpm.toFixed(1)} L/min`
                : '0.0 L/min'}
            </span>
          </div>
          <div className="font-mono text-2xl font-bold text-stone-900 dark:text-white tabular-nums">
            {totalUsedL.toFixed(2)} L
          </div>
          <div className="h-2 rounded-full bg-stone-200 dark:bg-slate-700 overflow-hidden">
            <div
              className="h-full bg-emerald-700 dark:bg-emerald-500 rounded-full transition-all duration-300"
              style={{ width: `${usedBarPct}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[11px] text-stone-500 dark:text-slate-400 font-mono tabular-nums pt-0.5">
            <span>Pump: {irrigation.pumpConfirmed ? 'ACTIVE' : 'IDLE'}</span>
            <span>Root Moisture: {soil.moisturePct.toFixed(1)}%</span>
          </div>
        </div>

        {/* 3. Soil Seepage & Percolation */}
        <div className="p-4 rounded-lg bg-stone-50 dark:bg-slate-800/60 border border-stone-200 dark:border-slate-700 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-600 dark:text-slate-300">
              <Waves className="w-4 h-4 text-amber-600" />
              Field Seepage & Percolation
            </span>
            <span className="font-mono text-[11px] text-amber-700 dark:text-amber-300 tabular-nums">
              {water.seepageRateLph.toFixed(2)} L/h
            </span>
          </div>
          <div className="font-mono text-2xl font-bold text-stone-900 dark:text-white tabular-nums">
            {water.seepageTodayL.toFixed(2)} L
          </div>
          <div className="h-2 rounded-full bg-stone-200 dark:bg-slate-700 overflow-hidden">
            <div
              className="h-full bg-amber-600 rounded-full transition-all duration-300"
              style={{ width: `${seepageBarPct}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[11px] text-stone-500 dark:text-slate-400 font-mono tabular-nums pt-0.5">
            <span>Soil: {soil.soilType.toUpperCase()}</span>
            <span>Infiltration: {soil.infiltrationRateMmHr} mm/h</span>
          </div>
        </div>
      </div>

      {/* Tank Level vs Field Rainwater Sump Meter */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 font-medium text-stone-700 dark:text-slate-200">
              <Container className="w-3.5 h-3.5 text-sky-600" />
              Main Storage Tank Reserve
            </span>
            <span className="font-mono tabular-nums text-stone-700 dark:text-slate-300">
              {water.tankVolumeL.toFixed(1)} L ({water.tankPercentage}%)
            </span>
          </div>
          <div className="h-2.5 rounded-full bg-stone-100 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-sky-600 rounded-full transition-all duration-300"
              style={{ width: `${water.tankPercentage}%` }}
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs gap-2">
            <span className="inline-flex items-center gap-1.5 font-medium text-stone-700 dark:text-slate-200">
              <CloudRain className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
              Field Rain Sump ({water.fieldRecoveryPumpRunning ? 'Pumping to Tank' : 'Standby'})
            </span>
            <div className="flex items-center gap-2">
              <span className="font-mono tabular-nums text-stone-700 dark:text-slate-300">
                {water.fieldSumpWaterL.toFixed(1)} / 45.0 L
              </span>
              {onToggleFieldRecovery && (
                <button
                  type="button"
                  onClick={() => onToggleFieldRecovery(!water.fieldRecoveryPumpEnabled)}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium whitespace-nowrap ${
                    water.fieldRecoveryPumpEnabled
                      ? 'bg-sky-700 text-white'
                      : 'bg-stone-200 dark:bg-slate-700 text-stone-700 dark:text-slate-200'
                  }`}
                >
                  <ArrowUpFromLine className="w-3 h-3" />
                  <span>{water.fieldRecoveryPumpEnabled ? 'Auto Return ON' : 'Return OFF'}</span>
                </button>
              )}
            </div>
          </div>
          <div className="h-2.5 rounded-full bg-stone-100 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-indigo-600 dark:bg-indigo-500 rounded-full transition-all duration-300"
              style={{ width: `${sumpPct}%` }}
            />
          </div>
        </div>
      </div>
    </section>
  );
};
