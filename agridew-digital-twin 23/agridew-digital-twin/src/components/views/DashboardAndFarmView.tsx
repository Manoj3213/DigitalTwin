import React, { useState } from 'react';
import {
  BatteryCharging,
  Bell,
  Box,
  Check,
  ChevronDown,
  ChevronUp,
  CloudSun,
  Container,
  Droplet,
  Play,
  Snowflake,
  Sprout,
  Square,
  Sun,
  User,
} from 'lucide-react';
import { CROP_PROFILES, SOIL_PROFILES } from '../../../shared/domainData';
import type {
  DigitalTwinState,
  FarmerProfile,
  GrowthStage,
  NavigationSection,
} from '../../../shared/types';
import { TRANSLATIONS } from '../../i18n/translations';
import { AppComparisonPanel } from '../shared/AppComparisonPanel';
import { CropIllustration } from '../shared/CropIllustration';
import { StatusIndicator } from '../shared/StatusBadge';
import { VoiceFarmAssistant } from '../shared/VoiceFarmAssistant';
import { WaterQuantityMeter } from '../shared/WaterQuantityMeter';

interface DashboardProps {
  state: DigitalTwinState;
  farmer?: FarmerProfile | null;
  onNavigate: (sec: NavigationSection) => void;
  onIrrigationAction: (action: 'start' | 'stop' | 'set_mode', mode?: 'automatic' | 'manual') => void;
  onAcknowledgeAlert: (id: string) => void;
  onToggleFieldRecovery?: (enabled: boolean) => void;
  onVoiceCommand?: (cmd: 'start_irrigation' | 'stop_irrigation' | 'rainy' | 'summer' | 'winter' | 'night' | 'day') => void;
}

export const OverviewDashboardView: React.FC<DashboardProps> = ({
  state,
  farmer,
  onNavigate,
  onIrrigationAction,
  onAcknowledgeAlert,
  onToggleFieldRecovery,
  onVoiceCommand,
}) => {
  const t = TRANSLATIONS[state.language];
  const [showTechDetails, setShowTechDetails] = useState(state.mode === 'expert');
  const [farmerImgError, setFarmerImgError] = useState(false);
  const crop = CROP_PROFILES[state.selectedCrop];
  const soil = SOIL_PROFILES[state.soil.soilType];

  const needsWater = state.soil.moisturePct < crop.optimalMoistureMin;
  const criticalSoil = state.soil.moisturePct < crop.optimalMoistureMin - 8;

  const tankSeverity =
    state.water.tankPercentage <= 15
      ? 'critical'
      : state.water.tankPercentage <= 30
      ? 'warning'
      : 'good';

  const soilSeverity = criticalSoil ? 'critical' : needsWater ? 'warning' : 'good';

  const recommendedStep = state.irrigation.safetyInterlockReason
    ? state.irrigation.safetyInterlockReason
    : needsWater
    ? `Soil water (${state.soil.moisturePct.toFixed(1)}%) is below ${crop.name} target (${crop.optimalMoistureMin}%). Start irrigation for ~${state.irrigation.estimatedRuntimeMin} min.`
    : state.water.condensationActive
    ? `System is collecting ${state.water.condensationRateLph.toFixed(2)} L/h from air. ${crop.name} moisture is healthy.`
    : `Conditions are dry for air collection (${state.water.condenserStatusReason}). Keep drip schedule active.`;

  const seasonDisplay =
    state.environment.season === 'kharif'
      ? 'Rainy (Kharif)'
      : state.environment.season === 'rabi'
      ? 'Winter (Rabi)'
      : 'Summer (Zaid)';

  return (
    <div className="space-y-6">
      {/* Farmer Portrait Hero & Voice Assistant */}
      <section className="bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4 max-w-2xl">
            <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl overflow-hidden border-2 border-emerald-800/20 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-950/40 shrink-0 flex items-center justify-center shadow-sm">
              {!farmerImgError ? (
                <img
                  src="/src/assets/images/farmer_portrait_1796412945451.jpg"
                  alt="Smart Farm Operator — Ramesh Reddy"
                  referrerPolicy="no-referrer"
                  onError={() => setFarmerImgError(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <User className="w-10 h-10 text-emerald-800 dark:text-emerald-300" />
              )}
            </div>

            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500 dark:text-slate-400">
                <span className="font-semibold text-emerald-900 dark:text-emerald-300">
                  {farmer?.name || 'Ramesh Reddy'}
                  {farmer?.village ? ` · ${farmer.village}` : ''}
                </span>
                <span aria-hidden="true">·</span>
                <span>{crop.name}</span>
                <span aria-hidden="true">·</span>
                <span>{soil.name}</span>
                <span aria-hidden="true">·</span>
                <span>{seasonDisplay}</span>
              </div>
              <h2 className="font-display text-xl lg:text-2xl font-semibold text-stone-900 dark:text-slate-100">
                {needsWater
                  ? 'Your crops need water soon'
                  : 'Farm water & solar systems are healthy'}
              </h2>
              <p className="text-sm text-stone-600 dark:text-slate-300 leading-relaxed">
                {recommendedStep}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {state.irrigation.pumpConfirmed ? (
              <button
                type="button"
                onClick={() => onIrrigationAction('stop')}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-red-700 hover:bg-red-800 text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0"
              >
                <Square className="w-4 h-4" />
                <span>{t.actions.stopIrrigation}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onIrrigationAction('start')}
                disabled={Boolean(state.irrigation.safetyInterlockReason)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-900 hover:bg-emerald-800 disabled:bg-stone-300 dark:disabled:bg-slate-700 text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0"
              >
                <Play className="w-4 h-4" />
                <span>{t.actions.startIrrigation}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => onNavigate('digital_twin')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-stone-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-stone-50 dark:hover:bg-slate-700 text-stone-800 dark:text-slate-100 text-sm font-medium transition-colors whitespace-nowrap shrink-0"
            >
              <Box className="w-4 h-4" />
              <span>{t.actions.open3dTwin}</span>
            </button>
          </div>
        </div>

        <VoiceFarmAssistant
          state={state}
          onCommandAction={(cmd) => {
            if (onVoiceCommand) onVoiceCommand(cmd);
          }}
        />
      </section>

      {/* Live Seep Water Quantity & Flow Meter */}
      <WaterQuantityMeter
        state={state}
        onToggleFieldRecovery={onToggleFieldRecovery}
      />

      {/* Core 6 Farmer Question Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {/* 1. Tank Available Water */}
        <div className="bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs text-stone-500 dark:text-slate-400">
                {t.farmerTerms.tankAvailable}
              </p>
              <div className="text-3xl font-display font-semibold text-stone-900 dark:text-white mt-1 tabular-nums">
                {state.water.tankVolumeL.toFixed(1)} L
              </div>
              <p className="text-xs text-stone-500 dark:text-slate-400 mt-1 tabular-nums">
                {state.water.tankPercentage}% of {state.water.tankCapacityL} L tank
              </p>
            </div>
            <div className="p-2.5 rounded-lg bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300">
              <Container className="w-6 h-6" />
            </div>
          </div>
          <div className="pt-3 border-t border-stone-100 dark:border-slate-800 flex items-center justify-between">
            <StatusIndicator
              severity={tankSeverity}
              label={
                tankSeverity === 'good'
                  ? t.status.good
                  : tankSeverity === 'warning'
                  ? t.status.warning
                  : t.status.critical
              }
            />
            <button
              type="button"
              onClick={() => onNavigate('water_energy')}
              className="text-xs font-medium text-emerald-900 dark:text-emerald-300 hover:underline whitespace-nowrap"
            >
              Water balance →
            </button>
          </div>
        </div>

        {/* 2. Water Collected from Air */}
        <div className="bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs text-stone-500 dark:text-slate-400">
                {t.farmerTerms.waterFromAir}
              </p>
              <div className="text-3xl font-display font-semibold text-stone-900 dark:text-white mt-1 tabular-nums">
                {state.water.waterCollectedTodayL.toFixed(2)} L
              </div>
              <p className="text-xs text-stone-500 dark:text-slate-400 mt-1 tabular-nums">
                {t.farmerTerms.waterPerHour}: {state.water.condensationRateLph.toFixed(2)} L/h
              </p>
            </div>
            <div className="p-2.5 rounded-lg bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300">
              <Snowflake className="w-6 h-6" />
            </div>
          </div>
          <div className="pt-3 border-t border-stone-100 dark:border-slate-800 flex items-center justify-between">
            <StatusIndicator
              severity={state.water.condensationActive ? 'good' : 'attention'}
              label={state.water.condensationActive ? 'Collecting now' : 'Standby'}
            />
            <span className="text-xs font-mono text-stone-500 dark:text-slate-400 tabular-nums">
              24h est: {state.predictions.awhYield24hL} L
            </span>
          </div>
        </div>

        {/* 3. Crop Soil Moisture */}
        <div className="bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs text-stone-500 dark:text-slate-400">
                {t.farmerTerms.waterInSoil} ({crop.name})
              </p>
              <div className="text-3xl font-display font-semibold text-stone-900 dark:text-white mt-1 tabular-nums">
                {state.soil.moisturePct.toFixed(1)}%
              </div>
              <p className="text-xs text-stone-500 dark:text-slate-400 mt-1 tabular-nums">
                Target range: {crop.optimalMoistureMin}%–{crop.optimalMoistureMax}%
              </p>
            </div>
            <div className="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300">
              <Sprout className="w-6 h-6" />
            </div>
          </div>
          <div className="pt-3 border-t border-stone-100 dark:border-slate-800 flex items-center justify-between">
            <StatusIndicator
              severity={soilSeverity}
              label={needsWater ? 'Needs irrigation' : t.status.good}
            />
            <button
              type="button"
              onClick={() => onNavigate('irrigation')}
              className="text-xs font-medium text-emerald-900 dark:text-emerald-300 hover:underline whitespace-nowrap"
            >
              Manage →
            </button>
          </div>
        </div>

        {/* 4. Solar Power & Battery */}
        <div className="bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs text-stone-500 dark:text-slate-400">
                {t.farmerTerms.solarPower} · {t.farmerTerms.batteryLevel}
              </p>
              <div className="text-3xl font-display font-semibold text-stone-900 dark:text-white mt-1 tabular-nums">
                {state.energy.solarPowerW.toFixed(0)} W
              </div>
              <p className="text-xs text-stone-500 dark:text-slate-400 mt-1 tabular-nums">
                Battery: {state.energy.batterySocPct.toFixed(0)}% ({state.energy.batteryVoltageV} V)
              </p>
            </div>
            <div className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300">
              <Sun className="w-6 h-6" />
            </div>
          </div>
          <div className="pt-3 border-t border-stone-100 dark:border-slate-800 flex items-center justify-between">
            <StatusIndicator
              severity={state.energy.lowBatteryWarning ? 'warning' : 'good'}
              label={
                state.energy.lowBatteryWarning ? 'Low battery reserve' : 'Solar charging'
              }
            />
            <span className="inline-flex items-center gap-1 text-xs font-mono text-stone-500 dark:text-slate-400 tabular-nums">
              <BatteryCharging className="w-3.5 h-3.5" />
              {state.energy.netPowerW >= 0 ? '+' : ''}
              {state.energy.netPowerW} W
            </span>
          </div>
        </div>

        {/* 5. Environmental Conditions */}
        <div className="bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs text-stone-500 dark:text-slate-400">
                {t.farmerTerms.environmentNow}
              </p>
              <div className="text-3xl font-display font-semibold text-stone-900 dark:text-white mt-1 tabular-nums">
                {state.environment.temperatureC}°C · {state.environment.humidityPct}%
              </div>
              <p className="text-xs text-stone-500 dark:text-slate-400 mt-1 tabular-nums">
                {t.farmerTerms.airMoisture} · Wind {state.environment.windSpeedMs} m/s
              </p>
            </div>
            <div className="p-2.5 rounded-lg bg-stone-100 dark:bg-slate-800 text-stone-700 dark:text-slate-300">
              <CloudSun className="w-6 h-6" />
            </div>
          </div>
          <div className="pt-3 border-t border-stone-100 dark:border-slate-800 flex items-center justify-between">
            <span className="text-xs text-stone-600 dark:text-slate-300 tabular-nums">
              Dew point: {state.water.dewPointC}°C
            </span>
            <button
              type="button"
              onClick={() => onNavigate('environment')}
              className="text-xs font-medium text-emerald-900 dark:text-emerald-300 hover:underline whitespace-nowrap"
            >
              Simulate weather →
            </button>
          </div>
        </div>

        {/* 6. Irrigation Pump Status */}
        <div className="bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs text-stone-500 dark:text-slate-400">
                {t.farmerTerms.pumpStatus}
              </p>
              <div className="text-3xl font-display font-semibold text-stone-900 dark:text-white mt-1">
                {state.irrigation.pumpConfirmed ? 'Running' : 'Standby'}
              </div>
              <p className="text-xs text-stone-500 dark:text-slate-400 mt-1 tabular-nums">
                Mode: {state.irrigation.mode} · {t.farmerTerms.waterNeeded}:{' '}
                {state.irrigation.waterNeededL} L
              </p>
            </div>
            <div className="p-2.5 rounded-lg bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300">
              <Droplet className="w-6 h-6" />
            </div>
          </div>
          <div className="pt-3 border-t border-stone-100 dark:border-slate-800 flex items-center justify-between">
            <StatusIndicator
              severity={
                state.irrigation.safetyInterlockReason
                  ? 'warning'
                  : state.irrigation.pumpConfirmed
                  ? 'good'
                  : 'attention'
              }
              label={
                state.irrigation.safetyInterlockReason
                  ? 'Safety locked'
                  : state.irrigation.pumpConfirmed
                  ? 'Watering crops'
                  : 'Ready'
              }
            />
            <button
              type="button"
              onClick={() =>
                onIrrigationAction(
                  'set_mode',
                  state.irrigation.mode === 'automatic' ? 'manual' : 'automatic'
                )
              }
              className="text-xs font-medium text-emerald-900 dark:text-emerald-300 hover:underline whitespace-nowrap"
            >
              Switch to {state.irrigation.mode === 'automatic' ? 'Manual' : 'Auto'}
            </button>
          </div>
        </div>
      </section>

      {/* Alerts & Expandable Engineering Summary */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-stone-600 dark:text-slate-300" />
              <h3 className="font-display text-base font-semibold text-stone-900 dark:text-slate-100">
                System Alerts & Advisories
              </h3>
            </div>
            <span className="text-xs text-stone-500 dark:text-slate-400 tabular-nums">
              {state.alerts.filter((a) => !a.acknowledged).length} active
            </span>
          </div>

          <div className="divide-y divide-stone-100 dark:divide-slate-800">
            {state.alerts.map((alert) => (
              <div key={alert.id} className="py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusIndicator severity={alert.severity} label={alert.title} />
                  </div>
                  <p className="text-xs text-stone-600 dark:text-slate-300">
                    {alert.message}
                  </p>
                  <p className="text-xs text-stone-500 dark:text-slate-400">
                    Action: {alert.suggestedAction}
                  </p>
                </div>
                {!alert.acknowledged && alert.code !== 'SYSTEM_NOMINAL' && (
                  <button
                    type="button"
                    onClick={() => onAcknowledgeAlert(alert.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md border border-stone-200 dark:border-slate-700 text-stone-700 dark:text-slate-200 hover:bg-stone-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                  >
                    <Check className="w-3 h-3" />
                    <span>Acknowledge</span>
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Expandable Technical Details */}
        <div className="bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-xl p-5">
          <button
            type="button"
            onClick={() => setShowTechDetails((v) => !v)}
            className="w-full flex items-center justify-between text-left"
          >
            <div>
              <h3 className="font-display text-base font-semibold text-stone-900 dark:text-slate-100">
                AI Forecast & Engineering Snapshot
              </h3>
              <p className="text-xs text-stone-500 dark:text-slate-400 mt-0.5">
                {showTechDetails
                  ? 'Condenser delta, soil moisture trajectory & sustainability index'
                  : 'Click to expand technical telemetry and predictions'}
              </p>
            </div>
            {showTechDetails ? (
              <ChevronUp className="w-4 h-4 text-stone-500" />
            ) : (
              <ChevronDown className="w-4 h-4 text-stone-500" />
            )}
          </button>

          {showTechDetails && (
            <div className="mt-4 pt-4 border-t border-stone-100 dark:divide-slate-800 grid grid-cols-2 gap-4 text-xs">
              <div>
                <div className="text-stone-500 dark:text-slate-400">Condenser Surface</div>
                <div className="font-mono font-semibold text-stone-900 dark:text-white mt-0.5 tabular-nums">
                  {state.water.condenserSurfaceTempC}°C (Dew: {state.water.dewPointC}°C)
                </div>
              </div>
              <div>
                <div className="text-stone-500 dark:text-slate-400">24h AWH Yield Forecast</div>
                <div className="font-mono font-semibold text-stone-900 dark:text-white mt-0.5 tabular-nums">
                  {state.predictions.awhYield24hL} L (Random Forest)
                </div>
              </div>
              <div>
                <div className="text-stone-500 dark:text-slate-400">6h / 24h Soil Forecast</div>
                <div className="font-mono font-semibold text-stone-900 dark:text-white mt-0.5 tabular-nums">
                  {state.predictions.soilMoisture6hPct}% → {state.predictions.soilMoisture24hPct}%
                </div>
              </div>
              <div>
                <div className="text-stone-500 dark:text-slate-400">Sustainability Index</div>
                <div className="font-mono font-semibold text-stone-900 dark:text-white mt-0.5 tabular-nums">
                  {state.sustainability.overallIndex} / 100
                </div>
              </div>
              <div>
                <div className="text-stone-500 dark:text-slate-400">Soil Retention / Drain</div>
                <div className="font-mono font-semibold text-stone-900 dark:text-white mt-0.5 tabular-nums">
                  {soil.waterRetentionLabel} ({state.soil.infiltrationRateMmHr} mm/h)
                </div>
              </div>
              <div>
                <div className="text-stone-500 dark:text-slate-400">Energy per Litre</div>
                <div className="font-mono font-semibold text-stone-900 dark:text-white mt-0.5 tabular-nums">
                  {state.energy.energyPerLitreWh !== null
                    ? `${state.energy.energyPerLitreWh} Wh/L`
                    : 'Awaiting collection'}
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Reference Portal Comparison & Feature Parity Matrix */}
      <AppComparisonPanel />
    </div>
  );
};

interface MyFarmViewProps {
  state: DigitalTwinState;
  onChangeGrowthStage: (stage: GrowthStage) => void;
  onNavigate: (sec: NavigationSection) => void;
}

const GROWTH_STAGES: Array<{ id: GrowthStage; label: string; desc: string }> = [
  { id: 'seedling', label: '1. Seedling', desc: 'Shallow roots · gentle light irrigation' },
  { id: 'vegetative', label: '2. Vegetative', desc: 'Leaf & stem expansion · steady moisture' },
  { id: 'flowering', label: '3. Flowering', desc: 'High stress sensitivity · avoid dry spells' },
  { id: 'fruiting', label: '4. Fruiting / Grain Fill', desc: 'Peak water demand for yield quality' },
  { id: 'maturity', label: '5. Maturity', desc: 'Reduced watering prior to harvest' },
];

export const MyFarmView: React.FC<MyFarmViewProps> = ({
  state,
  onChangeGrowthStage,
  onNavigate,
}) => {
  const crop = CROP_PROFILES[state.selectedCrop];
  const soil = SOIL_PROFILES[state.soil.soilType];

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <CropIllustration cropId={crop.id} className="w-16 h-16" />
          <div>
            <p className="text-xs text-stone-500 dark:text-slate-400">
              Active Cultivated Crop · {soil.name}
            </p>
            <h2 className="font-display text-2xl font-semibold text-stone-900 dark:text-white">
              {state.language === 'te' ? `${crop.nameTe} (${crop.name})` : crop.name}
            </h2>
            <p className="text-sm text-stone-600 dark:text-slate-300 mt-1">
              {crop.advisorySummary}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('crops')}
            className="px-4 py-2 rounded-lg bg-emerald-900 hover:bg-emerald-800 text-white text-sm font-medium whitespace-nowrap"
          >
            Change Crop
          </button>
          <button
            type="button"
            onClick={() => onNavigate('soil_ai')}
            className="px-4 py-2 rounded-lg border border-stone-200 dark:border-slate-700 text-stone-800 dark:text-slate-100 text-sm font-medium hover:bg-stone-50 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            Soil Analysis
          </button>
        </div>
      </div>

      {/* Growth Stage Interactive Selector (synced with 3D Twin) */}
      <div className="bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h3 className="font-display text-base font-semibold text-stone-900 dark:text-white">
              Crop Growth Stage (Synced with 3D Field)
            </h3>
            <p className="text-xs text-stone-500 dark:text-slate-400">
              Illustrative stage selector showing how crop canopy & root water sensitivity shift over the season.
            </p>
          </div>
          <span className="text-xs font-mono text-stone-500 dark:text-slate-400 tabular-nums">
            Duration: ~{crop.growthDurationDays} days
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {GROWTH_STAGES.map((st) => {
            const active = state.growthStage === st.id;
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => onChangeGrowthStage(st.id)}
                className={`text-left p-3.5 rounded-lg border transition-colors ${
                  active
                    ? 'bg-emerald-900 text-white border-emerald-900 dark:bg-emerald-700 dark:border-emerald-700'
                    : 'bg-stone-50 dark:bg-slate-800/70 text-stone-800 dark:text-slate-200 border-stone-200 dark:border-slate-700 hover:bg-stone-100 dark:hover:bg-slate-800'
                }`}
              >
                <div className="font-display text-sm font-semibold">{st.label}</div>
                <div
                  className={`text-xs mt-1 ${
                    active ? 'text-emerald-100' : 'text-stone-500 dark:text-slate-400'
                  }`}
                >
                  {st.desc}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Soil & Field Characteristics */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-xl p-5 flex gap-4">
          <img
            src={soil.imageUrl}
            alt={soil.name}
            referrerPolicy="no-referrer"
            className="w-24 h-24 rounded-lg object-cover border border-stone-200 dark:border-slate-700 shrink-0"
          />
          <div className="space-y-1.5">
            <p className="text-xs text-stone-500 dark:text-slate-400">Active Field Soil</p>
            <h3 className="font-display text-base font-semibold text-stone-900 dark:text-white">
              {soil.name}
            </h3>
            <p className="text-xs text-stone-600 dark:text-slate-300 leading-relaxed">
              {state.language === 'te' ? soil.simpleExplanationTe : soil.simpleExplanation}
            </p>
            <p className="text-xs font-mono text-stone-500 dark:text-slate-400 tabular-nums pt-1">
              Moisture: {state.soil.moisturePct.toFixed(1)}% · Retention: {soil.waterRetentionLabel}
            </p>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
          <h3 className="font-display text-base font-semibold text-stone-900 dark:text-white">
            Crop Water & Irrigation Profile
          </h3>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <span className="text-stone-500 dark:text-slate-400">Optimal Soil Water</span>
              <p className="font-mono font-semibold text-stone-900 dark:text-white mt-0.5 tabular-nums">
                {crop.optimalMoistureMin}% – {crop.optimalMoistureMax}%
              </p>
            </div>
            <div>
              <span className="text-stone-500 dark:text-slate-400">Water Requirement</span>
              <p className="font-mono font-semibold text-stone-900 dark:text-white mt-0.5 tabular-nums">
                {crop.waterRequirementLevel} ({crop.waterRequirementMmSeason} mm)
              </p>
            </div>
            <div>
              <span className="text-stone-500 dark:text-slate-400">Stress Sensitivity</span>
              <p className="font-semibold text-stone-900 dark:text-white mt-0.5">
                {crop.stressSensitivity}
              </p>
            </div>
            <div>
              <span className="text-stone-500 dark:text-slate-400">Recommended Method</span>
              <p className="font-medium text-stone-900 dark:text-white mt-0.5">
                {crop.irrigationMethod}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
