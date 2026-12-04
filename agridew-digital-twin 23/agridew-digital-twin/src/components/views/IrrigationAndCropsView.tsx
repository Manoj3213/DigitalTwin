import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Droplet,
  Play,
  ShieldAlert,
  Square,
} from 'lucide-react';
import { CROP_PROFILES, SOIL_PROFILES } from '../../../shared/domainData';
import { recommendCrops } from '../../../shared/physicsEngine';
import type { CropId, DigitalTwinState, IrrigationMode } from '../../../shared/types';
import { TRANSLATIONS } from '../../i18n/translations';
import { CropIllustration } from '../shared/CropIllustration';
import { StatusIndicator } from '../shared/StatusBadge';
import { WaterQuantityMeter } from '../shared/WaterQuantityMeter';

interface SmartIrrigationProps {
  state: DigitalTwinState;
  onIrrigationControl: (payload: {
    action: 'start' | 'stop' | 'set_mode' | 'set_schedule';
    mode?: IrrigationMode;
    scheduleTime?: string;
    scheduleDurationMin?: number;
    targetMoistureMin?: number;
    targetMoistureMax?: number;
  }) => void;
}

export const SmartIrrigationView: React.FC<SmartIrrigationProps> = ({
  state,
  onIrrigationControl,
}) => {
  const t = TRANSLATIONS[state.language];
  const crop = CROP_PROFILES[state.selectedCrop];
  const soil = SOIL_PROFILES[state.soil.soilType];

  const [schedTime, setSchedTime] = useState(state.irrigation.scheduleTime);
  const [schedDur, setSchedDur] = useState(state.irrigation.scheduleDurationMin);
  const [minM, setMinM] = useState(state.irrigation.targetMoistureMin);
  const [maxM, setMaxM] = useState(state.irrigation.targetMoistureMax);

  const irr = state.irrigation;
  const needsWater = state.soil.moisturePct < irr.targetMoistureMin;

  return (
    <div className="space-y-6">
      {/* Header & Pump Control */}
      <div className="bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <p className="text-xs text-stone-500 dark:text-slate-400">
            Crop Target: {crop.name} ({irr.targetMoistureMin}%–{irr.targetMoistureMax}%) ·{' '}
            {soil.name}
          </p>
          <h2 className="font-display text-xl font-semibold text-stone-900 dark:text-white mt-0.5">
            Smart Irrigation Controller
          </h2>
          <p className="text-xs text-stone-600 dark:text-slate-300 mt-1">
            {soil.suggestedIrrigationMethod}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {irr.pumpConfirmed ? (
            <button
              type="button"
              onClick={() => onIrrigationControl({ action: 'stop' })}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-red-700 hover:bg-red-800 text-white text-sm font-medium whitespace-nowrap"
            >
              <Square className="w-4 h-4" />
              <span>{t.actions.stopIrrigation}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onIrrigationControl({ action: 'start' })}
              disabled={Boolean(irr.safetyInterlockReason)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-900 hover:bg-emerald-800 disabled:bg-stone-300 dark:disabled:bg-slate-700 text-white text-sm font-medium whitespace-nowrap"
            >
              <Play className="w-4 h-4" />
              <span>{t.actions.startIrrigation}</span>
            </button>
          )}
        </div>
      </div>

      {/* Safety Interlock Banner */}
      {irr.safetyInterlockReason && (
        <div className="bg-orange-50 dark:bg-orange-950/40 border border-orange-200 dark:border-orange-800 rounded-xl p-4 flex items-center gap-3 text-sm text-orange-900 dark:text-orange-200">
          <ShieldAlert className="w-5 h-5 shrink-0" />
          <div>
            <strong>Backend Safety Interlock Active:</strong> {irr.safetyInterlockReason}
          </div>
        </div>
      )}

      {/* Key Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs text-stone-500 dark:text-slate-400">Water in Soil</div>
          <div className="font-mono text-2xl font-semibold text-stone-900 dark:text-white mt-1 tabular-nums">
            {state.soil.moisturePct.toFixed(1)}%
          </div>
          <div className="mt-1">
            <StatusIndicator
              severity={needsWater ? 'warning' : 'good'}
              label={needsWater ? 'Below target' : 'In range'}
            />
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs text-stone-500 dark:text-slate-400">Water Needed</div>
          <div className="font-mono text-2xl font-semibold text-sky-700 dark:text-sky-300 mt-1 tabular-nums">
            {irr.waterNeededL} L
          </div>
          <div className="text-xs text-stone-500 dark:text-slate-400 mt-1 tabular-nums">
            Est. runtime: {irr.estimatedRuntimeMin} min
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs text-stone-500 dark:text-slate-400">Tank Available</div>
          <div className="font-mono text-2xl font-semibold text-stone-900 dark:text-white mt-1 tabular-nums">
            {state.water.tankVolumeL.toFixed(1)} L
          </div>
          <div className="text-xs text-stone-500 dark:text-slate-400 mt-1 tabular-nums">
            Min safety reserve: 5.0 L
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs text-stone-500 dark:text-slate-400">Requested vs Confirmed</div>
          <div className="font-mono text-sm font-semibold text-stone-900 dark:text-white mt-1.5">
            Req: {irr.pumpRequested ? 'ON' : 'OFF'} · Conf:{' '}
            {irr.pumpConfirmed ? 'RUNNING' : 'IDLE'}
          </div>
          <div className="text-xs text-stone-500 dark:text-slate-400 mt-1 tabular-nums">
            Flow: {irr.pumpConfirmed ? irr.pumpFlowRateLpm : 0} L/min
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs text-stone-500 dark:text-slate-400">6h Forecast</div>
          <div className="font-mono text-2xl font-semibold text-stone-900 dark:text-white mt-1 tabular-nums">
            {state.predictions.soilMoisture6hPct}%
          </div>
          <div className="text-xs text-stone-500 dark:text-slate-400 mt-1 tabular-nums">
            {state.predictions.hoursUntilIrrigationNeeded !== null
              ? `Due in ~${state.predictions.hoursUntilIrrigationNeeded}h`
              : 'Stable moisture'}
          </div>
        </div>
      </div>

      <WaterQuantityMeter state={state} compact />

      {/* Mode Selection & Schedule Configuration */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Droplet className="w-4 h-4 text-sky-700 dark:text-sky-300" />
            <h3 className="font-display text-base font-semibold text-stone-900 dark:text-white">
              Control Mode & Moisture Thresholds
            </h3>
          </div>

          <div className="flex items-center gap-1 p-1 bg-stone-100 dark:bg-slate-800 rounded-lg">
            {(['automatic', 'manual', 'scheduled'] as IrrigationMode[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => onIrrigationControl({ action: 'set_mode', mode: m })}
                className={`flex-1 py-2 text-xs font-medium rounded-md capitalize transition-colors whitespace-nowrap ${
                  irr.mode === m
                    ? 'bg-white dark:bg-slate-700 text-stone-900 dark:text-white shadow-xs'
                    : 'text-stone-600 dark:text-slate-300 hover:text-stone-900'
                }`}
              >
                {m}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-4 pt-2">
            <div>
              <label className="block text-xs text-stone-600 dark:text-slate-300 mb-1">
                Start watering below (%)
              </label>
              <input
                type="number"
                min={10}
                max={75}
                value={minM}
                onChange={(e) => setMinM(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-stone-200 dark:border-slate-700 bg-stone-50 dark:bg-slate-800 tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs text-stone-600 dark:text-slate-300 mb-1">
                Stop watering at (%)
              </label>
              <input
                type="number"
                min={20}
                max={90}
                value={maxM}
                onChange={(e) => setMaxM(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-stone-200 dark:border-slate-700 bg-stone-50 dark:bg-slate-800 tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-stone-600 dark:text-slate-300 mb-1">
                Daily schedule time
              </label>
              <input
                type="time"
                value={schedTime}
                onChange={(e) => setSchedTime(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-stone-200 dark:border-slate-700 bg-stone-50 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block text-xs text-stone-600 dark:text-slate-300 mb-1">
                Duration (minutes)
              </label>
              <input
                type="number"
                min={2}
                max={120}
                value={schedDur}
                onChange={(e) => setSchedDur(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-stone-200 dark:border-slate-700 bg-stone-50 dark:bg-slate-800 tabular-nums"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              onIrrigationControl({
                action: 'set_schedule',
                scheduleTime: schedTime,
                scheduleDurationMin: schedDur,
                targetMoistureMin: minM,
                targetMoistureMax: maxM,
              })
            }
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-900 hover:bg-emerald-800 text-white text-xs font-medium whitespace-nowrap"
          >
            <CalendarClock className="w-4 h-4" />
            <span>{t.actions.setSchedule}</span>
          </button>
        </div>

        {/* Irrigation History Table */}
        <div className="bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-xl p-5">
          <h3 className="font-display text-base font-semibold text-stone-900 dark:text-white mb-4">
            Recent Irrigation Events
          </h3>
          {irr.history.length === 0 ? (
            <p className="text-xs text-stone-500 dark:text-slate-400">
              No irrigation cycles recorded yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-stone-200 dark:border-slate-800 text-stone-500 dark:text-slate-400">
                    <th className="text-left py-2 font-medium">Time</th>
                    <th className="text-left py-2 font-medium">Mode</th>
                    <th className="text-right py-2 font-medium">Water Used</th>
                    <th className="text-right py-2 font-medium">Moisture</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 dark:divide-slate-800">
                  {irr.history.slice(0, 8).map((ev) => (
                    <tr key={ev.id} className="h-10">
                      <td className="py-2 text-stone-700 dark:text-slate-300 font-mono tabular-nums">
                        {new Date(ev.timestamp).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </td>
                      <td className="py-2 capitalize text-stone-700 dark:text-slate-300">
                        {ev.mode}
                      </td>
                      <td className="py-2 text-right font-mono tabular-nums text-stone-900 dark:text-white">
                        {ev.waterUsedL.toFixed(1)} L
                      </td>
                      <td className="py-2 text-right font-mono tabular-nums text-stone-600 dark:text-slate-300">
                        {ev.moistureBeforePct.toFixed(0)}% → {ev.moistureAfterPct.toFixed(0)}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

interface CropRecommendationsProps {
  state: DigitalTwinState;
  onSelectCrop: (cropId: CropId) => void;
}

const REGIONAL_CONTEXTS = [
  {
    id: 'coastal',
    label: 'Coastal Andhra',
    avgTempC: 29.5,
    rain30dMm: 145,
    humidityPct: 82,
    surfaceMoisturePct: 54,
  },
  {
    id: 'rayalaseema',
    label: 'Rayalaseema Dryland',
    avgTempC: 35.5,
    rain30dMm: 28,
    humidityPct: 44,
    surfaceMoisturePct: 31,
  },
  {
    id: 'deccan',
    label: 'Deccan Plateau',
    avgTempC: 27.0,
    rain30dMm: 86,
    humidityPct: 68,
    surfaceMoisturePct: 48,
  },
  {
    id: 'telangana',
    label: 'Telangana Red Soil',
    avgTempC: 30.5,
    rain30dMm: 74,
    humidityPct: 61,
    surfaceMoisturePct: 43,
  },
] as const;

export const CropRecommendationsView: React.FC<CropRecommendationsProps> = ({
  state,
  onSelectCrop,
}) => {
  const [regionId, setRegionId] = useState<'live' | 'coastal' | 'rayalaseema' | 'deccan' | 'telangana'>('live');
  const [nitrogenKgHa, setNitrogenKgHa] = useState(110);
  const [phosphorusKgHa, setPhosphorusKgHa] = useState(48);
  const [potassiumKgHa, setPotassiumKgHa] = useState(95);
  const [soilPhInput, setSoilPhInput] = useState<number>(
    state.soil.measuredPh ?? 6.8
  );
  const [useChemistryOverride, setUseChemistryOverride] = useState(false);

  const selectedRegion = REGIONAL_CONTEXTS.find((r) => r.id === regionId) ?? null;

  const recommendations = useMemo(() => {
    const soilEval = useChemistryOverride
      ? { ...state.soil, measuredPh: soilPhInput }
      : state.soil;
    const envEval = selectedRegion
      ? {
          ...state.environment,
          temperatureC: selectedRegion.avgTempC,
          humidityPct: selectedRegion.humidityPct,
          rainfallMmHr: selectedRegion.rain30dMm / 30,
        }
      : state.environment;

    const base = recommendCrops(
      soilEval,
      envEval,
      state.water.tankVolumeL,
      state.water.tankCapacityL
    );

    if (!useChemistryOverride) return base;
    return base.map((rec) => {
      const reasons = [...rec.reasons];
      const warnings = [...rec.warnings];
      let bonus = 0;
      if (nitrogenKgHa < 60 && rec.crop.id === 'pulses') {
        bonus += 6;
        reasons.unshift('Nitrogen-fixing legumes thrive in lower N soil');
      } else if (nitrogenKgHa < 65 && (rec.crop.id === 'maize' || rec.crop.id === 'paddy')) {
        bonus -= 5;
        warnings.unshift(`Low Nitrogen (${nitrogenKgHa} kg/ha) requires basal urea split`);
      }
      if (phosphorusKgHa >= 40 && potassiumKgHa >= 80) {
        bonus += 3;
      }
      const nextScore = Math.max(5, Math.min(99, rec.suitabilityScore + bonus));
      return {
        ...rec,
        suitabilityScore: nextScore,
        tier: (nextScore >= 75 ? 'Optimal' : nextScore >= 52 ? 'Moderate' : 'Low Suitability') as typeof rec.tier,
        reasons,
        warnings,
      };
    }).sort((a, b) => b.suitabilityScore - a.suitabilityScore);
  }, [
    state.soil,
    state.environment,
    state.water.tankVolumeL,
    state.water.tankCapacityL,
    useChemistryOverride,
    soilPhInput,
    nitrogenKgHa,
    phosphorusKgHa,
    potassiumKgHa,
    selectedRegion,
  ]);

  const soil = SOIL_PROFILES[state.soil.soilType];

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs text-stone-500 dark:text-slate-400">
              Evaluated for {soil.name} · {selectedRegion ? selectedRegion.avgTempC : state.environment.temperatureC}°C ·{' '}
              {state.environment.season.toUpperCase()} season · Tank {state.water.tankVolumeL.toFixed(1)} L
            </p>
            <h2 className="font-display text-xl font-semibold text-stone-900 dark:text-white mt-0.5">
              AI-Powered Crop Recommendations
            </h2>
          </div>
          <span className="text-xs text-stone-500 dark:text-slate-400">
            Advisory guidance · Not a guaranteed yield prediction
          </span>
        </div>

        {/* Regional 30-Day Weather Context + Soil Chemistry (N, P, K, pH) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-3 border-t border-stone-100 dark:border-slate-800">
          <div className="lg:col-span-6 space-y-2">
            <div className="text-xs font-semibold text-stone-800 dark:text-slate-200">
              Regional 30-Day Weather Context
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setRegionId('live')}
                className={`px-2.5 py-1.5 rounded-md text-xs font-medium border whitespace-nowrap ${
                  regionId === 'live'
                    ? 'bg-emerald-900 text-white border-emerald-900'
                    : 'bg-stone-50 dark:bg-slate-800 text-stone-700 dark:text-slate-300 border-stone-200 dark:border-slate-700'
                }`}
              >
                Live Twin Weather
              </button>
              {REGIONAL_CONTEXTS.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setRegionId(r.id)}
                  className={`px-2.5 py-1.5 rounded-md text-xs font-medium border whitespace-nowrap ${
                    regionId === r.id
                      ? 'bg-emerald-900 text-white border-emerald-900'
                      : 'bg-stone-50 dark:bg-slate-800 text-stone-700 dark:text-slate-300 border-stone-200 dark:border-slate-700'
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>
            {selectedRegion && (
              <p className="text-[11px] font-mono text-stone-500 dark:text-slate-400 tabular-nums">
                30d Avg: {selectedRegion.avgTempC}°C · {selectedRegion.rain30dMm} mm rain · {selectedRegion.humidityPct}% RH · {selectedRegion.surfaceMoisturePct}% surface moisture
              </p>
            )}
          </div>

          <div className="lg:col-span-6 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-stone-800 dark:text-slate-200">
                Soil Chemistry (N-P-K & pH)
              </span>
              <button
                type="button"
                onClick={() => setUseChemistryOverride((v) => !v)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-medium border whitespace-nowrap ${
                  useChemistryOverride
                    ? 'bg-sky-700 text-white border-sky-700'
                    : 'bg-stone-50 dark:bg-slate-800 text-stone-700 dark:text-slate-300 border-stone-200 dark:border-slate-700'
                }`}
              >
                {useChemistryOverride ? 'NPK Scoring Active' : 'Enable NPK & pH Scoring'}
              </button>
            </div>
            <div className="grid grid-cols-4 gap-2 text-xs">
              <div>
                <label className="block text-[11px] text-stone-500 dark:text-slate-400">N (kg/ha)</label>
                <input
                  type="number"
                  min={10}
                  max={300}
                  value={nitrogenKgHa}
                  onChange={(e) => {
                    setNitrogenKgHa(Number(e.target.value));
                    setUseChemistryOverride(true);
                  }}
                  className="w-full px-2 py-1 font-mono rounded border border-stone-200 dark:border-slate-700 bg-stone-50 dark:bg-slate-800 tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[11px] text-stone-500 dark:text-slate-400">P (kg/ha)</label>
                <input
                  type="number"
                  min={5}
                  max={150}
                  value={phosphorusKgHa}
                  onChange={(e) => {
                    setPhosphorusKgHa(Number(e.target.value));
                    setUseChemistryOverride(true);
                  }}
                  className="w-full px-2 py-1 font-mono rounded border border-stone-200 dark:border-slate-700 bg-stone-50 dark:bg-slate-800 tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[11px] text-stone-500 dark:text-slate-400">K (kg/ha)</label>
                <input
                  type="number"
                  min={10}
                  max={300}
                  value={potassiumKgHa}
                  onChange={(e) => {
                    setPotassiumKgHa(Number(e.target.value));
                    setUseChemistryOverride(true);
                  }}
                  className="w-full px-2 py-1 font-mono rounded border border-stone-200 dark:border-slate-700 bg-stone-50 dark:bg-slate-800 tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[11px] text-stone-500 dark:text-slate-400">Soil pH</label>
                <input
                  type="number"
                  min={4.0}
                  max={9.0}
                  step={0.1}
                  value={soilPhInput}
                  onChange={(e) => {
                    setSoilPhInput(Number(e.target.value));
                    setUseChemistryOverride(true);
                  }}
                  className="w-full px-2 py-1 font-mono rounded border border-stone-200 dark:border-slate-700 bg-stone-50 dark:bg-slate-800 tabular-nums"
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {recommendations.map((rec) => {
          const isSelected = state.selectedCrop === rec.crop.id;
          return (
            <div
              key={rec.crop.id}
              className={`bg-white dark:bg-slate-900 border rounded-xl p-5 flex flex-col justify-between gap-4 ${
                isSelected
                  ? 'border-emerald-800 dark:border-emerald-500'
                  : 'border-stone-200 dark:border-slate-800'
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <CropIllustration cropId={rec.crop.id} className="w-12 h-12" />
                    <div>
                      <h3 className="font-display text-base font-semibold text-stone-900 dark:text-white">
                        {state.language === 'te' ? rec.crop.nameTe : rec.crop.name}
                      </h3>
                      <p className="text-xs text-stone-500 dark:text-slate-400 font-mono tabular-nums">
                        Suitability: {rec.suitabilityScore}% · {rec.tier}
                      </p>
                    </div>
                  </div>
                </div>

                <p className="text-xs text-stone-600 dark:text-slate-300 leading-relaxed">
                  {rec.crop.advisorySummary}
                </p>

                <div className="grid grid-cols-2 gap-2 text-[11px] pt-2 border-t border-stone-100 dark:border-slate-800">
                  <div>
                    <span className="text-stone-500 dark:text-slate-400">Water Need</span>
                    <div className="font-mono font-medium text-stone-800 dark:text-slate-200 tabular-nums">
                      {rec.crop.waterRequirementLevel} ({rec.crop.waterRequirementMmSeason} mm)
                    </div>
                  </div>
                  <div>
                    <span className="text-stone-500 dark:text-slate-400">Target Moisture</span>
                    <div className="font-mono font-medium text-stone-800 dark:text-slate-200 tabular-nums">
                      {rec.crop.optimalMoistureMin}%–{rec.crop.optimalMoistureMax}%
                    </div>
                  </div>
                  <div>
                    <span className="text-stone-500 dark:text-slate-400">Duration</span>
                    <div className="font-mono font-medium text-stone-800 dark:text-slate-200 tabular-nums">
                      {rec.crop.growthDurationDays} days
                    </div>
                  </div>
                  <div>
                    <span className="text-stone-500 dark:text-slate-400">Stress Tolerance</span>
                    <div className="font-medium text-stone-800 dark:text-slate-200">
                      {rec.crop.stressSensitivity}
                    </div>
                  </div>
                </div>

                <div className="space-y-1 text-xs">
                  {rec.reasons.slice(0, 2).map((r) => (
                    <div
                      key={r}
                      className="flex items-start gap-1.5 text-emerald-800 dark:text-emerald-300"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      <span>{r}</span>
                    </div>
                  ))}
                  {rec.warnings.slice(0, 1).map((w) => (
                    <div
                      key={w}
                      className="flex items-start gap-1.5 text-orange-800 dark:text-orange-300"
                    >
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      <span>{w}</span>
                    </div>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={() => onSelectCrop(rec.crop.id)}
                className={`w-full py-2 px-4 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  isSelected
                    ? 'bg-stone-100 dark:bg-slate-800 text-stone-700 dark:text-slate-300'
                    : 'bg-emerald-900 hover:bg-emerald-800 text-white'
                }`}
              >
                {isSelected ? 'Currently Active on Field' : `Select ${rec.crop.name}`}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};
