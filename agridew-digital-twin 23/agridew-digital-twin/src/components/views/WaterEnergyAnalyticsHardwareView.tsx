import React, { useState } from 'react';
import {
  ArrowUpFromLine,
  BatteryCharging,
  CloudRain,
  Cpu,
  Download,
  Droplets,
  ShieldCheck,
  Sprout,
  Sun,
  Thermometer,
  Wrench,
} from 'lucide-react';
import {
  calculateDewPointC,
  computeAwhPerformance,
  computeSolarPowerW,
  computeTwinPredictions,
  verifyWaterBalanceReconciliation,
} from '../../../shared/physicsEngine';
import type {
  DataSourceContext,
  DigitalTwinState,
  LanguageCode,
  OperatingMode,
} from '../../../shared/types';
import { SUPPORTED_LANGUAGES, TRANSLATIONS } from '../../i18n/translations';
import { TelemetryChart } from '../charts/TelemetryChart';
import { StatusIndicator } from '../shared/StatusBadge';
import { WaterQuantityMeter } from '../shared/WaterQuantityMeter';

interface WaterEnergyProps {
  state: DigitalTwinState;
  onUpdateWaterSettings: (patch: {
    rainwaterHarvestingEnabled?: boolean;
    fieldRecoveryPumpEnabled?: boolean;
    leakSimulationEnabled?: boolean;
    tankCapacityL?: number;
  }) => void;
  onUpdateEnergySettings: (patch: { solarPanelTiltDeg?: number }) => void;
}

export const WaterEnergyView: React.FC<WaterEnergyProps> = ({
  state,
  onUpdateWaterSettings,
  onUpdateEnergySettings,
}) => {
  const { water, energy, sustainability } = state;
  const recon = verifyWaterBalanceReconciliation(water);

  return (
    <div className="space-y-6">
      <WaterQuantityMeter
        state={state}
        onToggleFieldRecovery={(enabled) =>
          onUpdateWaterSettings({ fieldRecoveryPumpEnabled: enabled })
        }
      />

      {/* Reconciled Water Balance Ledger */}
      <div className="bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs text-stone-500 dark:text-slate-400">
              Mass Conservation · Ending = Starting + Air + Rain + Sump Recovery − Irrigation − Overflow − Losses
            </p>
            <h2 className="font-display text-xl font-semibold text-stone-900 dark:text-white mt-0.5">
              Water Balance & Sustainability Ledger
            </h2>
          </div>
          <StatusIndicator
            severity={recon.reconciled ? 'good' : 'warning'}
            label={
              recon.reconciled
                ? `Reconciled (Δ ${recon.discrepancyL} L)`
                : `Discrepancy ${recon.discrepancyL} L`
            }
          />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3 pt-2">
          {[
            { label: 'Starting Storage', val: `${water.startingStorageL.toFixed(2)} L` },
            { label: '+ Air Collected', val: `${water.waterCollectedTodayL.toFixed(2)} L` },
            { label: '+ Rainwater', val: `${water.rainwaterCollectedTodayL.toFixed(2)} L` },
            { label: '+ Field Sump', val: `${water.fieldRecoveryTodayL.toFixed(2)} L` },
            { label: '− Irrigation Used', val: `${water.irrigationConsumedTodayL.toFixed(2)} L` },
            { label: '− Overflow & Loss', val: `${(water.overflowTodayL + water.otherLossesTodayL).toFixed(2)} L` },
            { label: '= Ending Storage', val: `${water.tankVolumeL.toFixed(2)} L` },
          ].map((item) => (
            <div
              key={item.label}
              className="p-3 rounded-lg bg-stone-50 dark:bg-slate-800/60 border border-stone-200 dark:border-slate-700"
            >
              <div className="text-[11px] text-stone-500 dark:text-slate-400">
                {item.label}
              </div>
              <div className="font-mono text-sm font-semibold text-stone-900 dark:text-white mt-1 tabular-nums">
                {item.val}
              </div>
            </div>
          ))}
        </div>

        {/* Sustainable Water Features */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 pt-2">
          <div className="p-4 rounded-lg border border-stone-200 dark:border-slate-700 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <CloudRain className="w-4 h-4 text-sky-700 dark:text-sky-300 shrink-0" />
              <div>
                <div className="text-xs font-semibold text-stone-900 dark:text-white">
                  Rainwater Catchment
                </div>
                <div className="text-[11px] text-stone-500 dark:text-slate-400">
                  Harvest roof rainfall
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                onUpdateWaterSettings({
                  rainwaterHarvestingEnabled: !water.rainwaterHarvestingEnabled,
                })
              }
              className={`px-3 py-1 rounded-md text-xs font-medium whitespace-nowrap ${
                water.rainwaterHarvestingEnabled
                  ? 'bg-emerald-900 text-white'
                  : 'bg-stone-200 dark:bg-slate-700 text-stone-700 dark:text-slate-200'
              }`}
            >
              {water.rainwaterHarvestingEnabled ? 'Enabled' : 'Disabled'}
            </button>
          </div>

          <div className="p-4 rounded-lg border border-stone-200 dark:border-slate-700 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <ArrowUpFromLine className="w-4 h-4 text-indigo-700 dark:text-indigo-300 shrink-0" />
              <div>
                <div className="text-xs font-semibold text-stone-900 dark:text-white">
                  Field → Tank Pump
                </div>
                <div className="text-[11px] text-stone-500 dark:text-slate-400">
                  Pump rain sump back to tank
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                onUpdateWaterSettings({
                  fieldRecoveryPumpEnabled: !water.fieldRecoveryPumpEnabled,
                })
              }
              className={`px-3 py-1 rounded-md text-xs font-medium whitespace-nowrap ${
                water.fieldRecoveryPumpEnabled
                  ? 'bg-sky-700 text-white'
                  : 'bg-stone-200 dark:bg-slate-700 text-stone-700 dark:text-slate-200'
              }`}
            >
              {water.fieldRecoveryPumpEnabled ? 'Auto ON' : 'OFF'}
            </button>
          </div>

          <div className="p-4 rounded-lg border border-stone-200 dark:border-slate-700 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Wrench className="w-4 h-4 text-orange-700 dark:text-orange-300 shrink-0" />
              <div>
                <div className="text-xs font-semibold text-stone-900 dark:text-white">
                  Simulated Leak Test
                </div>
                <div className="text-[11px] text-stone-500 dark:text-slate-400">
                  Flow mismatch alert
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                onUpdateWaterSettings({
                  leakSimulationEnabled: !water.leakSimulationEnabled,
                })
              }
              className={`px-3 py-1 rounded-md text-xs font-medium whitespace-nowrap ${
                water.leakSimulationEnabled
                  ? 'bg-red-700 text-white'
                  : 'bg-stone-200 dark:bg-slate-700 text-stone-700 dark:text-slate-200'
              }`}
            >
              {water.leakSimulationEnabled ? 'Leak Active' : 'No Leak'}
            </button>
          </div>

          <div className="p-4 rounded-lg border border-stone-200 dark:border-slate-700 space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className="font-semibold text-stone-900 dark:text-white">
                Tank Capacity
              </span>
              <span className="font-mono tabular-nums text-stone-700 dark:text-slate-300">
                {water.tankCapacityL} L
              </span>
            </div>
            <input
              type="range"
              min={60}
              max={500}
              step={10}
              value={water.tankCapacityL}
              onChange={(e) =>
                onUpdateWaterSettings({ tankCapacityL: Number(e.target.value) })
              }
              className="w-full agri-slider bg-stone-200 dark:bg-slate-700"
            />
          </div>
        </div>
      </div>

      {/* Renewable Energy Management & Sustainability Scorecard */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sun className="w-4 h-4 text-amber-600" />
              <h3 className="font-display text-base font-semibold text-stone-900 dark:text-white">
                Renewable Energy Management
              </h3>
            </div>
            <span className="text-xs font-mono text-stone-500 dark:text-slate-400 capitalize">
              {energy.powerAllocationMode.replace('_', ' ')}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
            <div className="p-3 rounded-lg bg-stone-50 dark:bg-slate-800/60">
              <span className="text-stone-500 dark:text-slate-400">Solar Power</span>
              <div className="font-mono text-lg font-semibold text-stone-900 dark:text-white mt-0.5 tabular-nums">
                {energy.solarPowerW} W
              </div>
            </div>
            <div className="p-3 rounded-lg bg-stone-50 dark:bg-slate-800/60">
              <span className="text-stone-500 dark:text-slate-400">Battery Reserve</span>
              <div className="font-mono text-lg font-semibold text-stone-900 dark:text-white mt-0.5 tabular-nums">
                {energy.batterySocPct}% ({energy.batteryVoltageV}V)
              </div>
            </div>
            <div className="p-3 rounded-lg bg-stone-50 dark:bg-slate-800/60">
              <span className="text-stone-500 dark:text-slate-400">Energy / Litre</span>
              <div className="font-mono text-lg font-semibold text-stone-900 dark:text-white mt-0.5 tabular-nums">
                {energy.energyPerLitreWh !== null ? `${energy.energyPerLitreWh} Wh/L` : 'N/A'}
              </div>
            </div>
          </div>

          <div className="space-y-2 text-xs pt-2 border-t border-stone-100 dark:border-slate-800">
            <div className="flex justify-between">
              <span className="text-stone-600 dark:text-slate-300">Condenser Load</span>
              <span className="font-mono tabular-nums">{energy.condenserPowerW} W</span>
            </div>
            <div className="flex justify-between">
              <span className="text-stone-600 dark:text-slate-300">Irrigation Pump Load</span>
              <span className="font-mono tabular-nums">{energy.pumpPowerW} W</span>
            </div>
            <div className="flex justify-between">
              <span className="text-stone-600 dark:text-slate-300">ESP32 & Sensors</span>
              <span className="font-mono tabular-nums">{energy.controllerPowerW} W</span>
            </div>
            <div className="flex justify-between font-semibold pt-1">
              <span>Generated / Consumed Today</span>
              <span className="font-mono tabular-nums">
                {energy.energyGeneratedTodayWh} Wh / {energy.energyConsumedTodayWh} Wh
              </span>
            </div>
          </div>

          <div className="pt-2 space-y-1">
            <div className="flex justify-between text-xs">
              <span className="font-medium text-stone-700 dark:text-slate-200">
                Solar Panel Tilt Angle (3D Synced)
              </span>
              <span className="font-mono tabular-nums">{energy.solarPanelTiltDeg}°</span>
            </div>
            <input
              type="range"
              min={0}
              max={60}
              step={1}
              value={energy.solarPanelTiltDeg}
              onChange={(e) =>
                onUpdateEnergySettings({ solarPanelTiltDeg: Number(e.target.value) })
              }
              className="w-full agri-slider bg-stone-200 dark:bg-slate-700"
            />
          </div>
        </div>

        {/* Sustainability Scorecard */}
        <div className="lg:col-span-6 bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-800 dark:text-emerald-400" />
              <h3 className="font-display text-base font-semibold text-stone-900 dark:text-white">
                Operational Sustainability Scorecard
              </h3>
            </div>
            <span className="font-mono text-lg font-semibold text-emerald-800 dark:text-emerald-300 tabular-nums">
              {sustainability.overallIndex} / 100
            </span>
          </div>

          <div className="space-y-3">
            {[
              { label: 'Water Availability', val: sustainability.waterAvailabilityScore },
              { label: 'Water Conservation Efficiency', val: sustainability.waterEfficiencyScore },
              { label: 'Renewable Energy Efficiency', val: sustainability.energyEfficiencyScore },
              { label: 'Drip Irrigation Efficiency', val: sustainability.irrigationEfficiencyScore },
              { label: 'Crop Moisture Condition', val: sustainability.cropConditionScore },
            ].map((row) => (
              <div key={row.label} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-stone-700 dark:text-slate-300">{row.label}</span>
                  <span className="font-mono font-semibold tabular-nums">{row.val}%</span>
                </div>
                <div className="h-2 rounded-full bg-stone-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-emerald-800 dark:bg-emerald-500 rounded-full"
                    style={{ width: `${row.val}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          <p className="text-[11px] text-stone-500 dark:text-slate-400 pt-2 border-t border-stone-100 dark:border-slate-800">
            {sustainability.formulaNote}
          </p>
        </div>
      </div>

      {/* Conservation & Agronomic Tips */}
      <div className="bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-xl p-5">
        <h3 className="font-display text-base font-semibold text-stone-900 dark:text-white mb-3">
          Sustainable Farming Practices
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs text-stone-600 dark:text-slate-300">
          <div>
            <strong className="text-stone-900 dark:text-white block mb-1">
              Organic Mulching
            </strong>
            Straw or crop-residue mulching around root zones reduces topsoil evaporation by 25–35% in hot summer conditions.
          </div>
          <div>
            <strong className="text-stone-900 dark:text-white block mb-1">
              Crop Rotation
            </strong>
            Alternating cereals (Maize/Millets) with nitrogen-fixing Pulses or Groundnut improves soil organic structure and water retention.
          </div>
          <div>
            <strong className="text-stone-900 dark:text-white block mb-1">
              Pre-Dawn Drip Scheduling
            </strong>
            Scheduling drip pulses between 05:30 and 07:30 minimizes wind drift and evaporation loss compared to midday watering.
          </div>
        </div>
      </div>
    </div>
  );
};

interface AnalyticsViewProps {
  state: DigitalTwinState;
  onToggleFieldRecovery?: (enabled: boolean) => void;
}

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({
  state,
  onToggleFieldRecovery,
}) => {
  const t = TRANSLATIONS[state.language];
  const [range, setRange] = useState<'today' | '7d' | '30d'>('today');
  const [whatIfTemp, setWhatIfTemp] = useState(state.environment.temperatureC);
  const [whatIfHumidity, setWhatIfHumidity] = useState(state.environment.humidityPct);
  const [whatIfSolar, setWhatIfSolar] = useState(state.environment.solarIrradianceWm2);
  const [whatIfTankL, setWhatIfTankL] = useState(Math.round(state.water.tankVolumeL));

  const points = state.history;
  const labels = points.map((p) => p.label);

  // 24h AI Soil Trajectory: With vs. Without Recommended Irrigation
  const predHours = ['Now', '+4h', '+8h', '+12h', '+16h', '+20h', '+24h'];
  const baseSoilM = state.soil.moisturePct;
  const targetMid = (state.irrigation.targetMoistureMin + state.irrigation.targetMoistureMax) / 2;
  const withoutIrrValues = predHours.map((_, i) =>
    Number(Math.max(8, baseSoilM - i * 2.1).toFixed(1))
  );
  const withIrrValues = predHours.map((_, i) => {
    if (i === 0) return Number(baseSoilM.toFixed(1));
    const step = i === 1 ? Math.max(baseSoilM + 6, targetMid) : targetMid - ((i - 1) % 2) * 2.4;
    return Number(Math.min(82, step).toFixed(1));
  });

  // Live What-If Climate Calculator
  const whatIfEnv = {
    ...state.environment,
    temperatureC: whatIfTemp,
    humidityPct: whatIfHumidity,
    solarIrradianceWm2: whatIfSolar,
  };
  const whatIfDew = calculateDewPointC(whatIfTemp, whatIfHumidity);
  const whatIfSolarOut = computeSolarPowerW(whatIfEnv, state.energy.solarPanelTiltDeg);
  const whatIfAwh = computeAwhPerformance(
    whatIfEnv,
    whatIfSolarOut.powerW,
    state.energy.batterySocPct,
    whatIfTankL,
    state.water.tankCapacityL
  );
  const whatIfPred = computeTwinPredictions({
    ...state,
    environment: whatIfEnv,
    water: { ...state.water, dewPointC: whatIfDew, condensationRateLph: whatIfAwh.condensationRateLph },
  });
  const autonomyHours = Number(
    (
      ((state.energy.batterySocPct / 100) * state.energy.batteryCapacityWh) /
      Math.max(12, whatIfAwh.condenserPowerW + 6.5 - whatIfSolarOut.powerW * 0.4)
    ).toFixed(1)
  );

  const exportCsv = () => {
    const header =
      'timestamp,source,temperature_c,humidity_pct,dew_point_c,water_harvested_l,water_produced_total_l,tank_volume_l,soil_moisture_pct,solar_power_w,battery_soc_pct,irrigation_used_l,seepage_l\n';
    const rows = points
      .map(
        (p) =>
          `${p.timestamp},${p.source},${p.temperatureC},${p.humidityPct},${p.dewPointC},${p.waterHarvestedL},${p.waterProducedTotalL},${p.tankVolumeL},${p.soilMoisturePct},${p.solarPowerW},${p.batterySocPct},${p.irrigationUsedL},${p.seepageL}`
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `agridew_telemetry_${range}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs text-stone-500 dark:text-slate-400">
            Real-Time Stream · Source: {state.dataSource.replace('_', ' ')}
          </p>
          <h2 className="font-display text-xl font-semibold text-stone-900 dark:text-white mt-0.5">
            Analytics & Seep Water Flow Monitoring
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-stone-100 dark:bg-slate-800 rounded-lg">
            {(
              [
                { id: 'today', label: 'Live Today' },
                { id: '7d', label: '7 Days' },
                { id: '30d', label: '30 Days' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setRange(f.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
                  range === f.id
                    ? 'bg-white dark:bg-slate-700 text-stone-900 dark:text-white shadow-xs'
                    : 'text-stone-600 dark:text-slate-300'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-900 hover:bg-emerald-800 text-white text-xs font-medium whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{t.actions.exportCsv}</span>
          </button>
        </div>
      </div>

      {/* Real-Time Seep Water Quantity Meter */}
      <WaterQuantityMeter
        state={state}
        onToggleFieldRecovery={onToggleFieldRecovery}
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <TelemetryChart
          title="Water Produced vs. Water Used & Soil Seepage"
          subtitle="Updates immediately as irrigation, condensation, or rain recovery runs"
          icon={<Droplets className="w-4 h-4 text-sky-600" />}
          labels={labels}
          series={[
            {
              key: 'produced',
              label: 'Produced',
              unit: 'L',
              color: '#0284c7',
              values: points.map((p) => p.waterProducedTotalL),
            },
            {
              key: 'irr',
              label: 'Used',
              unit: 'L',
              color: '#15803d',
              values: points.map((p) => p.irrigationUsedL),
            },
            {
              key: 'seep',
              label: 'Seepage',
              unit: 'L',
              color: '#d97706',
              values: points.map((p) => p.seepageL),
            },
          ]}
        />

        <TelemetryChart
          title="Tank Storage & Root-Zone Soil Moisture"
          subtitle="Synchronized water tank reserve and field soil moisture response"
          icon={<Sprout className="w-4 h-4 text-emerald-700" />}
          labels={labels}
          series={[
            {
              key: 'tank',
              label: 'Tank Volume',
              unit: 'L',
              color: '#0284c7',
              values: points.map((p) => p.tankVolumeL),
            },
            {
              key: 'soil',
              label: 'Soil Water',
              unit: '%',
              color: '#16a34a',
              values: points.map((p) => p.soilMoisturePct),
            },
          ]}
        />

        <TelemetryChart
          title="Temperature, Humidity & Dew Point History"
          subtitle="Atmospheric condensation potential across diurnal cycles"
          icon={<Thermometer className="w-4 h-4 text-red-600" />}
          labels={labels}
          series={[
            {
              key: 'temp',
              label: 'Temp',
              unit: '°C',
              color: '#dc2626',
              values: points.map((p) => p.temperatureC),
            },
            {
              key: 'rh',
              label: 'Humidity',
              unit: '%',
              color: '#0369a1',
              values: points.map((p) => p.humidityPct),
            },
            {
              key: 'dew',
              label: 'Dew Pt',
              unit: '°C',
              color: '#0d9488',
              values: points.map((p) => p.dewPointC),
            },
          ]}
        />

        <TelemetryChart
          title="Solar Generation & Battery State of Charge"
          subtitle="Off-grid photovoltaic harvest and LiFePO4 battery stability"
          icon={<BatteryCharging className="w-4 h-4 text-amber-600" />}
          labels={labels}
          series={[
            {
              key: 'solar',
              label: 'Solar',
              unit: 'W',
              color: '#d97706',
              values: points.map((p) => p.solarPowerW),
            },
            {
              key: 'batt',
              label: 'Battery',
              unit: '%',
              color: '#16a34a',
              values: points.map((p) => p.batterySocPct),
            },
          ]}
        />
      </div>

      {/* 24-Hour AI Predictions & Interactive What-If Climate Simulator */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7">
          <TelemetryChart
            title="24-Hour AI Soil Trajectory: With vs. Without Recommended Irrigation"
            subtitle="Compares baseline moisture depletion against automated solar AWH drip pulses"
            icon={<Sprout className="w-4 h-4 text-emerald-700" />}
            labels={predHours}
            series={[
              {
                key: 'with_irr',
                label: 'With Smart Irrigation',
                unit: '%',
                color: '#16a34a',
                values: withIrrValues,
              },
              {
                key: 'without_irr',
                label: 'Without Irrigation',
                unit: '%',
                color: '#dc2626',
                values: withoutIrrValues,
              },
            ]}
          />
        </div>

        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div>
            <h3 className="font-display text-base font-semibold text-stone-900 dark:text-white">
              Interactive What-If Climate & Tank Simulator
            </h3>
            <p className="text-xs text-stone-500 dark:text-slate-400 mt-0.5">
              Test hypothetical weather without altering the live farm twin
            </p>
          </div>

          <div className="space-y-3 text-xs">
            <div>
              <div className="flex justify-between mb-1">
                <span className="text-stone-700 dark:text-slate-300">Temperature</span>
                <span className="font-mono tabular-nums">{whatIfTemp}°C</span>
              </div>
              <input
                type="range"
                min={10}
                max={46}
                step={0.5}
                value={whatIfTemp}
                onChange={(e) => setWhatIfTemp(Number(e.target.value))}
                className="w-full agri-slider bg-stone-200 dark:bg-slate-700"
              />
            </div>
            <div>
              <div className="flex justify-between mb-1">
                <span className="text-stone-700 dark:text-slate-300">Relative Humidity</span>
                <span className="font-mono tabular-nums">{whatIfHumidity}%</span>
              </div>
              <input
                type="range"
                min={15}
                max={100}
                step={1}
                value={whatIfHumidity}
                onChange={(e) => setWhatIfHumidity(Number(e.target.value))}
                className="w-full agri-slider bg-stone-200 dark:bg-slate-700"
              />
            </div>
            <div>
              <div className="flex justify-between mb-1">
                <span className="text-stone-700 dark:text-slate-300">Solar Irradiance</span>
                <span className="font-mono tabular-nums">{whatIfSolar} W/m²</span>
              </div>
              <input
                type="range"
                min={0}
                max={1050}
                step={10}
                value={whatIfSolar}
                onChange={(e) => setWhatIfSolar(Number(e.target.value))}
                className="w-full agri-slider bg-stone-200 dark:bg-slate-700"
              />
            </div>
            <div>
              <div className="flex justify-between mb-1">
                <span className="text-stone-700 dark:text-slate-300">Starting Tank Volume</span>
                <span className="font-mono tabular-nums">{whatIfTankL} L</span>
              </div>
              <input
                type="range"
                min={2}
                max={state.water.tankCapacityL}
                step={1}
                value={whatIfTankL}
                onChange={(e) => setWhatIfTankL(Number(e.target.value))}
                className="w-full agri-slider bg-stone-200 dark:bg-slate-700"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-stone-100 dark:border-slate-800 text-xs">
            <div className="p-2.5 rounded-lg bg-stone-50 dark:bg-slate-800/60">
              <div className="text-stone-500 dark:text-slate-400">Dew Pt / Yield Rate</div>
              <div className="font-mono font-semibold text-sky-700 dark:text-sky-300 mt-0.5 tabular-nums">
                {whatIfDew}°C · {whatIfAwh.condensationRateLph.toFixed(2)} L/h
              </div>
            </div>
            <div className="p-2.5 rounded-lg bg-stone-50 dark:bg-slate-800/60">
              <div className="text-stone-500 dark:text-slate-400">24h Predicted AWH</div>
              <div className="font-mono font-semibold text-emerald-800 dark:text-emerald-300 mt-0.5 tabular-nums">
                {whatIfPred.awhYield24hL} L / day
              </div>
            </div>
            <div className="p-2.5 rounded-lg bg-stone-50 dark:bg-slate-800/60">
              <div className="text-stone-500 dark:text-slate-400">Solar PV Output</div>
              <div className="font-mono font-semibold text-amber-700 dark:text-amber-300 mt-0.5 tabular-nums">
                {whatIfSolarOut.powerW} W
              </div>
            </div>
            <div className="p-2.5 rounded-lg bg-stone-50 dark:bg-slate-800/60">
              <div className="text-stone-500 dark:text-slate-400">Battery Autonomy</div>
              <div className="font-mono font-semibold text-stone-900 dark:text-white mt-0.5 tabular-nums">
                ~{autonomyHours} hrs
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

interface HardwareSettingsProps {
  state: DigitalTwinState;
  darkMode: boolean;
  onToggleDarkMode: (dark: boolean) => void;
  onControlTwin: (patch: {
    mode?: OperatingMode;
    language?: LanguageCode;
    dataSource?: DataSourceContext;
    reset?: boolean;
  }) => void;
  onRefreshState: () => void;
}

export const HardwareSettingsView: React.FC<HardwareSettingsProps> = ({
  state,
  darkMode,
  onToggleDarkMode,
  onControlTwin,
  onRefreshState,
}) => {
  const [firmwareSketch, setFirmwareSketch] = useState<string | null>(null);
  const [espTestStatus, setEspTestStatus] = useState<string | null>(null);

  const loadFirmware = async () => {
    const res = await fetch('/api/esp32/firmware');
    const data = await res.json();
    setFirmwareSketch(data.sketch);
  };

  const sendEsp32TestPacket = async () => {
    setEspTestStatus('Sending HTTP telemetry packet to /api/esp32/telemetry...');
    const res = await fetch('/api/esp32/telemetry', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        deviceId: state.hardware.deviceId,
        dht22TempC: 26.8,
        dht22HumidityPct: 74.2,
        soilMoistureRaw: 2150,
        soilMoisturePct: 52.5,
        ultrasonicDistanceCm: 54.0,
        tankLevelPct: 66.0,
        solarVoltageV: 20.6,
        batteryVoltageV: 13.1,
        flowPulseLpm: 0.0,
        pumpRelayConfirmed: false,
        peltierRelayConfirmed: true,
      }),
    });
    if (res.ok) {
      setEspTestStatus('ESP32 telemetry packet accepted and timestamped.');
      onRefreshState();
    } else {
      setEspTestStatus('Failed to ingest ESP32 packet.');
    }
  };

  const hw = state.hardware;

  return (
    <div className="space-y-6">
      {/* Operating Context & Localization */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <h3 className="font-display text-base font-semibold text-stone-900 dark:text-white">
            Application Mode, Language & Theme
          </h3>

          <div className="space-y-3 text-xs">
            <div>
              <span className="block text-stone-500 dark:text-slate-400 mb-1.5">
                Interface Mode
              </span>
              <div className="flex gap-2">
                {(['farmer', 'expert'] as OperatingMode[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => onControlTwin({ mode: m })}
                    className={`flex-1 py-2 px-3 rounded-lg border font-medium capitalize whitespace-nowrap ${
                      state.mode === m
                        ? 'bg-emerald-900 text-white border-emerald-900'
                        : 'bg-stone-50 dark:bg-slate-800 border-stone-200 dark:border-slate-700 text-stone-700 dark:text-slate-200'
                    }`}
                  >
                    {m} Mode
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="block text-stone-500 dark:text-slate-400 mb-1.5">
                Language / భాష / भाषा / மொழி / ಭಾಷೆ
              </span>
              <div className="flex flex-wrap gap-2">
                {SUPPORTED_LANGUAGES.map((lang) => (
                  <button
                    key={lang.code}
                    type="button"
                    onClick={() => onControlTwin({ language: lang.code })}
                    className={`px-3 py-2 rounded-lg border text-xs font-medium whitespace-nowrap ${
                      state.language === lang.code
                        ? 'bg-emerald-900 text-white border-emerald-900'
                        : 'bg-stone-50 dark:bg-slate-800 border-stone-200 dark:border-slate-700 text-stone-700 dark:text-slate-200'
                    }`}
                  >
                    {lang.nativeLabel}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <div>
                <span className="font-medium text-stone-800 dark:text-slate-200">
                  Dark Console Theme (Optional for Expert Mode)
                </span>
                <p className="text-stone-500 dark:text-slate-400">
                  Keep light mode for bright outdoor farm readability.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onToggleDarkMode(!darkMode)}
                className="px-3.5 py-2 rounded-lg border border-stone-200 dark:border-slate-700 bg-stone-50 dark:bg-slate-800 font-medium whitespace-nowrap"
              >
                {darkMode ? 'Dark Active' : 'Light Active'}
              </button>
            </div>
          </div>
        </div>

        {/* Data Source Context Separation */}
        <div className="bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <h3 className="font-display text-base font-semibold text-stone-900 dark:text-white">
            Data Source Context (Strict Hardware Separation)
          </h3>
          <p className="text-xs text-stone-600 dark:text-slate-300">
            Virtual simulation inputs never overwrite real ESP32 telemetry. When Hardware Mode is active and disconnected, unavailable sensors show Offline rather than fabricated numbers.
          </p>
          <div className="grid grid-cols-1 gap-2">
            {(
              [
                {
                  id: 'virtual_simulation',
                  label: 'Virtual Simulation Mode',
                  desc: 'Physics-driven digital twin simulation',
                },
                {
                  id: 'hardware_esp32',
                  label: 'Hardware Mode (ESP32 Live Telemetry)',
                  desc: 'Reads actual HTTP / MQTT packets from ESP32 controller',
                },
                {
                  id: 'expert_demonstration',
                  label: 'Expert Demonstration Mode',
                  desc: 'Scenario testing and comparative project evaluation',
                },
              ] as const
            ).map((ctx) => (
              <button
                key={ctx.id}
                type="button"
                onClick={() => onControlTwin({ dataSource: ctx.id })}
                className={`text-left p-3 rounded-lg border transition-colors ${
                  state.dataSource === ctx.id
                    ? 'bg-emerald-900 text-white border-emerald-900'
                    : 'bg-stone-50 dark:bg-slate-800 border-stone-200 dark:border-slate-700 text-stone-800 dark:text-slate-200'
                }`}
              >
                <div className="text-xs font-semibold">{ctx.label}</div>
                <div
                  className={`text-[11px] mt-0.5 ${
                    state.dataSource === ctx.id
                      ? 'text-emerald-100'
                      : 'text-stone-500 dark:text-slate-400'
                  }`}
                >
                  {ctx.desc}
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ESP32 Hardware Telemetry & Integration */}
      <div className="bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Cpu className="w-5 h-5 text-emerald-800 dark:text-emerald-400" />
            <div>
              <h3 className="font-display text-base font-semibold text-stone-900 dark:text-white">
                ESP32 Controller & Physical Sensor Bridge ({hw.deviceId})
              </h3>
              <p className="text-xs text-stone-500 dark:text-slate-400 font-mono">
                HTTP Ingest: POST {hw.httpIngestEndpoint} · MQTT: {hw.mqttBrokerUrl} ({hw.mqttTopic})
              </p>
            </div>
          </div>
          <StatusIndicator
            severity={hw.connected ? 'good' : 'offline'}
            label={
              hw.connected
                ? `Connected (${new Date(hw.lastSeenAt!).toLocaleTimeString()})`
                : 'Hardware Offline (No packet received)'
            }
          />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 text-xs">
          {[
            { label: 'DHT22 Temp', val: hw.sensors.dht22TempC !== null ? `${hw.sensors.dht22TempC}°C` : 'Unavailable' },
            { label: 'DHT22 Humidity', val: hw.sensors.dht22HumidityPct !== null ? `${hw.sensors.dht22HumidityPct}%` : 'Unavailable' },
            { label: 'Capacitive Soil', val: hw.sensors.soilMoisturePct !== null ? `${hw.sensors.soilMoisturePct}%` : 'Unavailable' },
            { label: 'HC-SR04 Tank', val: hw.sensors.tankLevelPct !== null ? `${hw.sensors.tankLevelPct}%` : 'Unavailable' },
            { label: 'Solar / Battery V', val: hw.sensors.solarVoltageV !== null ? `${hw.sensors.solarVoltageV}V / ${hw.sensors.batteryVoltageV}V` : 'Unavailable' },
          ].map((s) => (
            <div
              key={s.label}
              className="p-3 rounded-lg bg-stone-50 dark:bg-slate-800/60 border border-stone-200 dark:border-slate-700"
            >
              <div className="text-stone-500 dark:text-slate-400">{s.label}</div>
              <div className="font-mono font-semibold text-stone-900 dark:text-white mt-1 tabular-nums">
                {s.val}
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            type="button"
            onClick={sendEsp32TestPacket}
            className="px-3.5 py-2 rounded-lg bg-emerald-900 hover:bg-emerald-800 text-white text-xs font-medium whitespace-nowrap"
          >
            Test ESP32 HTTP Ingest Endpoint
          </button>
          <button
            type="button"
            onClick={loadFirmware}
            className="px-3.5 py-2 rounded-lg border border-stone-200 dark:border-slate-700 text-stone-700 dark:text-slate-200 text-xs font-medium hover:bg-stone-50 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            View ESP32 Arduino Sketch
          </button>
          <button
            type="button"
            onClick={() => onControlTwin({ reset: true })}
            className="px-3.5 py-2 rounded-lg border border-stone-200 dark:border-slate-700 text-stone-700 dark:text-slate-200 text-xs font-medium hover:bg-stone-50 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            Reset Full Simulation State
          </button>
          {espTestStatus && (
            <span className="text-xs text-stone-600 dark:text-slate-300">{espTestStatus}</span>
          )}
        </div>

        {firmwareSketch && (
          <pre className="mt-3 p-4 rounded-lg bg-slate-950 text-slate-100 text-[11px] font-mono overflow-x-auto max-h-72">
            {firmwareSketch}
          </pre>
        )}
      </div>
    </div>
  );
};
