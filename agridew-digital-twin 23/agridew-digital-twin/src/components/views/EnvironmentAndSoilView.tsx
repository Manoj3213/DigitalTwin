import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CloudRain,
  Droplet,
  Gauge,
  Pause,
  Play,
  RotateCcw,
  Scan,
  Sun,
  Thermometer,
  Upload,
  VideoOff,
  Wind,
} from 'lucide-react';
import { ENVIRONMENT_PRESETS, SOIL_PROFILES } from '../../../shared/domainData';
import type {
  DigitalTwinState,
  EnvironmentPresetId,
  SoilClassificationResult,
  SoilType,
} from '../../../shared/types';
import { extractSoilFeaturesFromUrl } from '../../utils/imageFeatures';
import { StatusIndicator } from '../shared/StatusBadge';

interface EnvironmentSimulatorProps {
  state: DigitalTwinState;
  onUpdateEnv: (patch: Record<string, number | string>) => void;
  onApplyScenario: (presetId: EnvironmentPresetId) => void;
  onRestorePrevious: () => void;
  onResetEnv: () => void;
  onControlTwin: (patch: { simulationRunning?: boolean; simulationSpeed?: number }) => void;
}

export const EnvironmentSimulatorView: React.FC<EnvironmentSimulatorProps> = ({
  state,
  onUpdateEnv,
  onApplyScenario,
  onRestorePrevious,
  onResetEnv,
  onControlTwin,
}) => {
  const env = state.environment;

  const controls = [
    {
      key: 'temperatureC',
      label: 'Ambient Temperature',
      value: env.temperatureC,
      min: 8,
      max: 48,
      step: 0.5,
      unit: '°C',
      icon: Thermometer,
    },
    {
      key: 'humidityPct',
      label: 'Air Moisture (Relative Humidity)',
      value: env.humidityPct,
      min: 10,
      max: 100,
      step: 1,
      unit: '%',
      icon: Droplet,
    },
    {
      key: 'solarIrradianceWm2',
      label: 'Solar Irradiance',
      value: env.solarIrradianceWm2,
      min: 0,
      max: 1100,
      step: 10,
      unit: 'W/m²',
      icon: Sun,
    },
    {
      key: 'windSpeedMs',
      label: 'Wind Speed',
      value: env.windSpeedMs,
      min: 0,
      max: 15,
      step: 0.2,
      unit: 'm/s',
      icon: Wind,
    },
    {
      key: 'rainfallMmHr',
      label: 'Rainfall Intensity',
      value: env.rainfallMmHr,
      min: 0,
      max: 40,
      step: 0.5,
      unit: 'mm/h',
      icon: CloudRain,
    },
    {
      key: 'pressureHpa',
      label: 'Atmospheric Pressure',
      value: env.pressureHpa,
      min: 980,
      max: 1035,
      step: 1,
      unit: 'hPa',
      icon: Gauge,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header & Simulation Playback Controls */}
      <div className="bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs text-stone-500 dark:text-slate-400">
            Isolated Virtual Simulator · Never overwrites real ESP32 hardware packets
          </p>
          <h2 className="font-display text-xl font-semibold text-stone-900 dark:text-white mt-0.5">
            Environmental Condition Simulator
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onControlTwin({ simulationRunning: !state.simulationRunning })}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-900 text-white text-xs font-medium hover:bg-emerald-800 whitespace-nowrap"
          >
            {state.simulationRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{state.simulationRunning ? 'Pause' : 'Resume'}</span>
          </button>
          <button
            type="button"
            onClick={onRestorePrevious}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-stone-200 dark:border-slate-700 text-xs font-medium text-stone-700 dark:text-slate-200 hover:bg-stone-50 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <span>Restore Previous</span>
          </button>
          <button
            type="button"
            onClick={onResetEnv}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-stone-200 dark:border-slate-700 text-xs font-medium text-stone-700 dark:text-slate-200 hover:bg-stone-50 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {/* Live Physical Response Strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs text-stone-500 dark:text-slate-400">Dew Point</div>
          <div className="font-mono text-xl font-semibold text-stone-900 dark:text-white mt-1 tabular-nums">
            {state.water.dewPointC}°C
          </div>
          <div className="text-[11px] text-stone-500 dark:text-slate-400 mt-1 tabular-nums">
            Condenser: {state.water.condenserSurfaceTempC}°C
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs text-stone-500 dark:text-slate-400">Water Collection Rate</div>
          <div className="font-mono text-xl font-semibold text-sky-700 dark:text-sky-300 mt-1 tabular-nums">
            {state.water.condensationRateLph.toFixed(2)} L/h
          </div>
          <div className="mt-1">
            <StatusIndicator
              severity={state.water.condensationActive ? 'good' : 'attention'}
              label={state.water.condensationActive ? 'Condensing' : 'No condensation'}
            />
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs text-stone-500 dark:text-slate-400">Solar Generation</div>
          <div className="font-mono text-xl font-semibold text-amber-700 dark:text-amber-300 mt-1 tabular-nums">
            {state.energy.solarPowerW.toFixed(0)} W
          </div>
          <div className="text-[11px] text-stone-500 dark:text-slate-400 mt-1 tabular-nums">
            Battery: {state.energy.batterySocPct.toFixed(0)}%
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs text-stone-500 dark:text-slate-400">Soil Moisture</div>
          <div className="font-mono text-xl font-semibold text-emerald-800 dark:text-emerald-300 mt-1 tabular-nums">
            {state.soil.moisturePct.toFixed(1)}%
          </div>
          <div className="text-[11px] text-stone-500 dark:text-slate-400 mt-1 tabular-nums">
            Needed: {state.irrigation.waterNeededL} L
          </div>
        </div>
      </div>

      {/* Interactive Sliders + Scenario Presets */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-xl p-5 space-y-5">
          <h3 className="font-display text-base font-semibold text-stone-900 dark:text-white">
            Manual Parameter Controls
          </h3>
          {controls.map((c) => {
            const Icon = c.icon;
            return (
              <div key={c.key} className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor={`env-${c.key}`}
                    className="inline-flex items-center gap-2 text-xs font-medium text-stone-700 dark:text-slate-200"
                  >
                    <Icon className="w-4 h-4 text-emerald-800 dark:text-emerald-400 shrink-0" />
                    <span>{c.label}</span>
                  </label>
                  <div className="flex items-center gap-1">
                    <input
                      type="number"
                      min={c.min}
                      max={c.max}
                      step={c.step}
                      value={c.value}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        if (!Number.isNaN(v)) onUpdateEnv({ [c.key]: v });
                      }}
                      className="w-20 px-2 py-1 text-right text-xs font-mono rounded border border-stone-200 dark:border-slate-700 bg-stone-50 dark:bg-slate-800 text-stone-900 dark:text-white tabular-nums"
                    />
                    <span className="text-xs text-stone-500 dark:text-slate-400 w-9">
                      {c.unit}
                    </span>
                  </div>
                </div>
                <input
                  id={`env-${c.key}`}
                  type="range"
                  min={c.min}
                  max={c.max}
                  step={c.step}
                  value={c.value}
                  onChange={(e) => onUpdateEnv({ [c.key]: Number(e.target.value) })}
                  className="w-full agri-slider bg-stone-200 dark:bg-slate-700"
                />
              </div>
            );
          })}
        </div>

        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display text-base font-semibold text-stone-900 dark:text-white">
              Environmental Scenario Presets
            </h3>
            <span className="text-xs text-stone-500 dark:text-slate-400">
              Active: {env.presetId === 'custom' ? 'Custom Environment' : ENVIRONMENT_PRESETS.find((p) => p.id === env.presetId)?.name}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
            {ENVIRONMENT_PRESETS.map((preset) => {
              const active = env.presetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onApplyScenario(preset.id)}
                  className={`text-left p-3.5 rounded-lg border transition-colors flex flex-col justify-between gap-2 ${
                    active
                      ? 'bg-emerald-900 text-white border-emerald-900 dark:bg-emerald-700 dark:border-emerald-700'
                      : 'bg-stone-50 dark:bg-slate-800/60 text-stone-800 dark:text-slate-200 border-stone-200 dark:border-slate-700 hover:bg-stone-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <div>
                    <div className="font-display text-sm font-semibold">
                      {state.language === 'te' ? preset.nameTe : preset.name}
                    </div>
                    <p
                      className={`text-xs mt-1 leading-relaxed ${
                        active ? 'text-emerald-100' : 'text-stone-500 dark:text-slate-400'
                      }`}
                    >
                      {state.language === 'te' ? preset.descriptionTe : preset.description}
                    </p>
                  </div>
                  <div
                    className={`text-[11px] font-mono tabular-nums pt-2 border-t ${
                      active
                        ? 'border-emerald-800 text-emerald-100'
                        : 'border-stone-200 dark:border-slate-700 text-stone-500 dark:text-slate-400'
                    }`}
                  >
                    {preset.values.temperatureC}°C · {preset.values.humidityPct}% RH ·{' '}
                    {preset.values.solarIrradianceWm2} W/m²
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

export interface SavedSoilAnalysisItem {
  id: string;
  timestamp: string;
  soilType: SoilType;
  confidence: number;
  moistureLevel: string;
  estimatedMoisturePct: number;
}

interface SoilIntelligenceProps {
  state: DigitalTwinState;
  onUpdateSoilSim: (patch: Record<string, number | string | null>) => void;
  onResetSoilSim: () => void;
  onClassificationSaved?: (res: SoilClassificationResult) => void;
  lastClassification: SoilClassificationResult | null;
  analysisHistory?: SavedSoilAnalysisItem[];
}

export const SoilIntelligenceView: React.FC<SoilIntelligenceProps> = ({
  state,
  onUpdateSoilSim,
  onResetSoilSim,
  onClassificationSaved,
  lastClassification,
  analysisHistory = [],
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [modelInfo, setModelInfo] = useState<{
    activeRuntimeModel: string;
    transferLearningArchitecture: string;
    mobilenetWeightsStatus: string;
    reportedMetrics: { note: string };
  } | null>(null);

  useEffect(() => {
    fetch('/api/soil/model-info')
      .then((r) => r.json())
      .then((d) => setModelInfo(d))
      .catch(() => {});
  }, []);

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((tr) => tr.stop());
      }
    };
  }, []);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((tr) => tr.stop());
      streamRef.current = null;
    }
    setCameraOpen(false);
  };

  const openCamera = async () => {
    setErrorMsg(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setErrorMsg('Camera access is not supported in this browser environment.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      setCameraOpen(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      }, 60);
    } catch {
      setErrorMsg('Unable to access camera. Check browser permissions or upload a photo.');
    }
  };

  const captureCameraPhoto = () => {
    const vid = videoRef.current;
    if (!vid) return;
    const canvas = document.createElement('canvas');
    canvas.width = vid.videoWidth || 480;
    canvas.height = vid.videoHeight || 360;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(vid, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
    stopCamera();
    analyzeImageSource(dataUrl);
  };

  const analyzeImageSource = async (src: string) => {
    setAnalyzing(true);
    setErrorMsg(null);
    setPreviewUrl(src);
    try {
      const features = await extractSoilFeaturesFromUrl(src);
      const resp = await fetch('/api/soil/classify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ features }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Classification failed');
      onClassificationSaved?.(data as SoilClassificationResult);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to classify image');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleFile = (file: File | undefined) => {
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setErrorMsg('Unsupported file format. Please upload a JPEG, PNG, or WebP photograph.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setErrorMsg('Image exceeds 5 MB limit.');
      return;
    }
    const url = URL.createObjectURL(file);
    analyzeImageSource(url);
  };

  const activeSoilProfile = SOIL_PROFILES[state.soil.soilType];
  const predictedProfile = lastClassification
    ? SOIL_PROFILES[lastClassification.predictedClass]
    : null;

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs text-stone-500 dark:text-slate-400">
            Computer Vision Soil Analysis & Digital Twin Hydraulic Simulator
          </p>
          <h2 className="font-display text-xl font-semibold text-stone-900 dark:text-white mt-0.5">
            AI Soil Intelligence & Soil Condition Simulator
          </h2>
        </div>
        <button
          type="button"
          onClick={onResetSoilSim}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-stone-200 dark:border-slate-700 text-xs font-medium text-stone-700 dark:text-slate-200 hover:bg-stone-50 dark:hover:bg-slate-800 whitespace-nowrap"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Reset Soil to Loamy Baseline</span>
        </button>
      </div>

      {/* ML Classification & Sample Tester */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Upload / Sample Picker */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-base font-semibold text-stone-900 dark:text-white">
              1. Capture or Upload Soil Photo
            </h3>
            <div className="flex items-center gap-2">
              {!cameraOpen ? (
                <button
                  type="button"
                  onClick={openCamera}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-900 hover:bg-emerald-800 text-white text-xs font-medium whitespace-nowrap"
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>Open Camera</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopCamera}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-stone-200 dark:bg-slate-700 text-stone-800 dark:text-slate-100 text-xs font-medium whitespace-nowrap"
                >
                  <VideoOff className="w-3.5 h-3.5" />
                  <span>Close</span>
                </button>
              )}
              {previewUrl && (
                <button
                  type="button"
                  onClick={() => {
                    setPreviewUrl(null);
                    setErrorMsg(null);
                  }}
                  className="text-xs text-stone-500 hover:text-stone-900 dark:hover:text-white"
                >
                  Remove
                </button>
              )}
            </div>
          </div>

          {cameraOpen ? (
            <div className="space-y-2">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="w-full h-48 rounded-xl object-cover bg-slate-950 border border-stone-200 dark:border-slate-700"
              />
              <button
                type="button"
                onClick={captureCameraPhoto}
                className="w-full py-2 rounded-lg bg-emerald-900 hover:bg-emerald-800 text-white text-xs font-semibold"
              >
                Capture Photo & Classify Soil
              </button>
            </div>
          ) : (
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                handleFile(e.dataTransfer.files[0]);
              }}
              onClick={() => fileInputRef.current?.click()}
              className="border-2 border-dashed border-stone-300 dark:border-slate-700 rounded-xl p-6 text-center cursor-pointer hover:border-emerald-700 transition-colors"
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => handleFile(e.target.files?.[0])}
              />
              {previewUrl ? (
                <img
                  src={previewUrl}
                  alt="Uploaded soil sample preview"
                  referrerPolicy="no-referrer"
                  className="w-44 h-44 mx-auto rounded-lg object-cover border border-stone-200 dark:border-slate-700"
                />
              ) : (
                <div className="space-y-2 py-4">
                  <Upload className="w-8 h-8 mx-auto text-stone-400" />
                  <p className="text-sm font-medium text-stone-800 dark:text-slate-200">
                    Drop soil photo here or click to upload
                  </p>
                  <p className="text-xs text-stone-500 dark:text-slate-400">
                    Supports JPEG, PNG, WebP up to 5 MB
                  </p>
                </div>
              )}
            </div>
          )}

          {analyzing && (
            <p className="text-xs text-emerald-800 dark:text-emerald-300 font-medium">
              Extracting color, redness, and texture granularity features...
            </p>
          )}
          {errorMsg && (
            <p className="text-xs text-red-700 dark:text-red-400 font-medium">
              {errorMsg}
            </p>
          )}

          {/* Reference Sample Photos */}
          <div className="pt-2">
            <p className="text-xs font-medium text-stone-600 dark:text-slate-300 mb-2">
              Or test with field reference samples:
            </p>
            <div className="grid grid-cols-3 gap-2">
              {(Object.keys(SOIL_PROFILES) as SoilType[]).map((st) => {
                const sp = SOIL_PROFILES[st];
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => analyzeImageSource(sp.imageUrl)}
                    className="group text-left rounded-lg border border-stone-200 dark:border-slate-700 p-1.5 hover:border-emerald-700 transition-colors"
                  >
                    <img
                      src={sp.imageUrl}
                      alt={sp.name}
                      referrerPolicy="no-referrer"
                      className="w-full aspect-square object-cover rounded"
                    />
                    <div className="text-[11px] font-medium text-stone-700 dark:text-slate-200 mt-1 truncate">
                      {sp.name.replace(' Soil', '')}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Classification Output */}
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-semibold text-stone-900 dark:text-white">
              2. ML Soil Prediction & Suitability
            </h3>
            <Scan className="w-4 h-4 text-emerald-800 dark:text-emerald-400" />
          </div>

          {lastClassification && predictedProfile ? (
            <div className="space-y-4">
              {lastClassification.uncertain && lastClassification.uncertaintyReason && (
                <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{lastClassification.uncertaintyReason}</span>
                </div>
              )}

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-stone-100 dark:border-slate-800">
                <div>
                  <p className="text-xs text-stone-500 dark:text-slate-400">
                    Predicted Soil Category
                  </p>
                  <div className="font-display text-2xl font-semibold text-stone-900 dark:text-white mt-0.5">
                    {predictedProfile.name}{' '}
                    <span className="font-mono text-lg text-emerald-800 dark:text-emerald-300 tabular-nums">
                      ({Math.round(lastClassification.confidence * 100)}%)
                    </span>
                  </div>
                  <p className="text-xs text-stone-600 dark:text-slate-300 mt-1">
                    {predictedProfile.simpleExplanation}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSoilSim({ soilType: lastClassification.predictedClass })
                  }
                  className="px-4 py-2 rounded-lg bg-emerald-900 hover:bg-emerald-800 text-white text-xs font-medium whitespace-nowrap shrink-0"
                >
                  Apply to 3D Twin
                </button>
              </div>

              {/* Semicircular Visual Moisture Gauge + Top-3 Probabilities */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                <div className="sm:col-span-5 p-3 rounded-lg bg-stone-50 dark:bg-slate-800/60 border border-stone-200 dark:border-slate-700 flex flex-col items-center">
                  {(() => {
                    const estMoisture = Math.round(predictedProfile.waterRetentionScore * 78);
                    const moistureLabel =
                      estMoisture < 25
                        ? 'Dry Soil'
                        : estMoisture < 45
                        ? 'Moderate'
                        : estMoisture < 65
                        ? 'Moist'
                        : 'Very Wet';
                    const dashLen = 176;
                    const dashOffset = dashLen - (dashLen * estMoisture) / 100;
                    const arcColor =
                      estMoisture < 25 ? '#d97706' : estMoisture < 65 ? '#0284c7' : '#16a34a';
                    return (
                      <>
                        <svg viewBox="0 0 140 82" className="w-36 h-20">
                          <path
                            d="M 14 70 A 56 56 0 0 1 126 70"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="12"
                            strokeLinecap="round"
                            className="text-stone-200 dark:text-slate-700"
                          />
                          <path
                            d="M 14 70 A 56 56 0 0 1 126 70"
                            fill="none"
                            stroke={arcColor}
                            strokeWidth="12"
                            strokeLinecap="round"
                            strokeDasharray={dashLen}
                            strokeDashoffset={dashOffset}
                          />
                          <text
                            x="70"
                            y="58"
                            textAnchor="middle"
                            className="fill-stone-900 dark:fill-white font-mono text-sm font-bold"
                          >
                            {estMoisture}%
                          </text>
                          <text
                            x="70"
                            y="74"
                            textAnchor="middle"
                            className="fill-stone-500 dark:fill-slate-400 text-[10px]"
                          >
                            {moistureLabel}
                          </text>
                        </svg>
                        <div className="text-[11px] text-stone-500 dark:text-slate-400 text-center mt-1">
                          Estimated Moisture Band
                        </div>
                      </>
                    );
                  })()}
                </div>

                <div className="sm:col-span-7 space-y-2">
                  <p className="text-xs font-medium text-stone-600 dark:text-slate-300">
                    Top-3 Class Probabilities
                  </p>
                  {lastClassification.topThree.map((item) => (
                    <div key={item.soilType} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="font-medium text-stone-800 dark:text-slate-200">
                          {SOIL_PROFILES[item.soilType].name}
                        </span>
                        <span className="font-mono tabular-nums text-stone-600 dark:text-slate-400">
                          {(item.confidence * 100).toFixed(1)}%
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-stone-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full bg-emerald-800 dark:bg-emerald-500 rounded-full"
                          style={{ width: `${Math.round(item.confidence * 100)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Soil Guidance & Honest Limitations */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-xs">
                <div>
                  <span className="text-stone-500 dark:text-slate-400">Retention & Drainage</span>
                  <p className="font-medium text-stone-900 dark:text-white mt-0.5">
                    {predictedProfile.waterRetentionLabel} retention · {predictedProfile.drainageLabel} drainage
                  </p>
                </div>
                <div>
                  <span className="text-stone-500 dark:text-slate-400">Suggested Irrigation</span>
                  <p className="font-medium text-stone-900 dark:text-white mt-0.5">
                    {predictedProfile.suggestedIrrigationMethod}
                  </p>
                </div>
              </div>

              <p className="text-[11px] text-stone-500 dark:text-slate-400 pt-2 border-t border-stone-100 dark:border-slate-800">
                {lastClassification.limitationsNote}
              </p>
            </div>
          ) : (
            <div className="py-10 text-center space-y-2">
              <p className="text-sm font-medium text-stone-700 dark:text-slate-200">
                Upload a soil photograph or click one of the 6 field reference samples
              </p>
              <p className="text-xs text-stone-500 dark:text-slate-400 max-w-md mx-auto">
                The classifier inspects RGB/luminance, iron-oxide redness, saturation, and Sobel texture granularity to estimate soil category and irrigation traits.
              </p>
            </div>
          )}

          {/* Honest Model Information */}
          {modelInfo && (
            <div className="pt-3 border-t border-stone-100 dark:border-slate-800 text-[11px] text-stone-500 dark:text-slate-400 space-y-1">
              <div>
                <strong>Active Classifier:</strong> {modelInfo.activeRuntimeModel}
              </div>
              <div>
                <strong>Deep Learning Pipeline:</strong> {modelInfo.transferLearningArchitecture} —{' '}
                {modelInfo.mobilenetWeightsStatus}
              </div>
              <div>{modelInfo.reportedMetrics.note}</div>
            </div>
          )}
        </div>
      </div>

      {/* Soil Condition Digital Twin Simulator */}
      <div className="bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-xl p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-semibold text-stone-900 dark:text-white">
              3. Soil Condition Digital Twin Simulator (Interactive Hydraulic Controls)
            </h3>
            <p className="text-xs text-stone-500 dark:text-slate-400">
              Change soil type or override parameters to inspect infiltration, water retention, and 3D cross-section behaviour.
            </p>
          </div>
          <span className="text-xs font-mono text-stone-500 dark:text-slate-400">
            {state.soil.isSimulatedOverride ? 'Simulated Override Active' : 'Baseline Profile'}
          </span>
        </div>

        {/* Manual Soil Category Selector */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {(Object.keys(SOIL_PROFILES) as SoilType[]).map((st) => {
            const prof = SOIL_PROFILES[st];
            const active = state.soil.soilType === st;
            return (
              <button
                key={st}
                type="button"
                onClick={() => onUpdateSoilSim({ soilType: st })}
                className={`p-3 rounded-lg border text-left transition-colors ${
                  active
                    ? 'bg-emerald-900 text-white border-emerald-900 dark:bg-emerald-700 dark:border-emerald-700'
                    : 'bg-stone-50 dark:bg-slate-800 text-stone-800 dark:text-slate-200 border-stone-200 dark:border-slate-700 hover:bg-stone-100'
                }`}
              >
                <div className="flex items-center gap-2">
                  <span
                    className="w-3.5 h-3.5 rounded-sm border border-black/20 shrink-0"
                    style={{ backgroundColor: prof.colorHex }}
                  />
                  <span className="text-xs font-semibold truncate">{prof.name.replace(' Soil', '')}</span>
                </div>
                <div
                  className={`text-[11px] mt-1 font-mono tabular-nums ${
                    active ? 'text-emerald-100' : 'text-stone-500 dark:text-slate-400'
                  }`}
                >
                  {prof.infiltrationRateMmHr} mm/h · {prof.waterRetentionLabel}
                </div>
              </button>
            );
          })}
        </div>

        {/* Soil Physics Sliders + Layer Cross-Section */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-2">
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[
              {
                key: 'moisturePct',
                label: 'Simulated Soil Moisture',
                val: state.soil.moisturePct,
                min: 5,
                max: 90,
                step: 0.5,
                unit: '%',
              },
              {
                key: 'temperatureC',
                label: 'Soil Temperature',
                val: state.soil.temperatureC,
                min: 10,
                max: 42,
                step: 0.5,
                unit: '°C',
              },
              {
                key: 'compaction',
                label: 'Soil Compaction',
                val: Number((state.soil.compaction * 100).toFixed(0)),
                min: 10,
                max: 95,
                step: 1,
                unit: '%',
                scale: 0.01,
              },
              {
                key: 'infiltrationRateMmHr',
                label: 'Infiltration Rate',
                val: state.soil.infiltrationRateMmHr,
                min: 2,
                max: 65,
                step: 1,
                unit: 'mm/h',
              },
              {
                key: 'waterRetention',
                label: 'Water Retention Capacity',
                val: Number((state.soil.waterRetention * 100).toFixed(0)),
                min: 15,
                max: 95,
                step: 1,
                unit: '%',
                scale: 0.01,
              },
              {
                key: 'drainageFactor',
                label: 'Drainage Rate Factor',
                val: state.soil.drainageFactor,
                min: 0.2,
                max: 2.4,
                step: 0.05,
                unit: '×',
              },
            ].map((s) => (
              <div key={s.key} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-stone-700 dark:text-slate-300 font-medium">
                    {s.label}
                  </span>
                  <span className="font-mono text-stone-900 dark:text-white tabular-nums">
                    {s.val} {s.unit}
                  </span>
                </div>
                <input
                  type="range"
                  min={s.min}
                  max={s.max}
                  step={s.step}
                  value={s.val}
                  onChange={(e) => {
                    const num = Number(e.target.value);
                    onUpdateSoilSim({ [s.key]: s.scale ? Number((num * s.scale).toFixed(2)) : num });
                  }}
                  className="w-full agri-slider bg-stone-200 dark:bg-slate-700"
                />
              </div>
            ))}
          </div>

          {/* Live Soil Stratigraphy Cross-Section Diagram */}
          <div className="lg:col-span-5 border border-stone-200 dark:border-slate-700 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-stone-800 dark:text-slate-100">
                Soil Stratigraphy & Root-Zone Profile
              </span>
              <span className="font-mono text-stone-500 dark:text-slate-400 tabular-nums">
                pH est. {activeSoilProfile.typicalPhRange[0]}–{activeSoilProfile.typicalPhRange[1]}
              </span>
            </div>

            <div className="rounded-lg overflow-hidden border border-stone-300 dark:border-slate-700">
              <div
                className="h-14 px-3 py-2 flex items-center justify-between text-xs text-white font-medium"
                style={{ backgroundColor: activeSoilProfile.colorHex }}
              >
                <span>Topsoil · {activeSoilProfile.name}</span>
                <span className="font-mono tabular-nums">{state.soil.moisturePct.toFixed(1)}% water</span>
              </div>
              <div
                className="h-14 px-3 py-2 flex items-center justify-between text-xs text-white/90"
                style={{ backgroundColor: activeSoilProfile.subsurfaceHex }}
              >
                <span>Root Zone ({Math.round(state.soil.waterRetention * 100)}% retention)</span>
                <span className="font-mono tabular-nums">Infil. {state.soil.infiltrationRateMmHr} mm/h</span>
              </div>
              <div className="h-10 px-3 py-2 bg-stone-500 text-white/90 flex items-center justify-between text-xs">
                <span>Drainage Horizon</span>
                <span className="font-mono tabular-nums">Drain {state.soil.drainageFactor.toFixed(2)}×</span>
              </div>
            </div>

            <p className="text-xs text-stone-600 dark:text-slate-300">
              {activeSoilProfile.suggestedIrrigationMethod}
            </p>
          </div>
        </div>
      </div>

      {/* Saved Soil Analyses History Table */}
      <div className="bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-xl p-5">
        <h3 className="font-display text-base font-semibold text-stone-900 dark:text-white mb-3">
          4. Saved Soil Analyses History
        </h3>
        {analysisHistory.length === 0 ? (
          <p className="text-xs text-stone-500 dark:text-slate-400">
            Analyze a soil sample above using upload, live camera, or reference photos to log history here.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-stone-200 dark:border-slate-800 text-stone-500 dark:text-slate-400">
                  <th className="text-left py-2 font-medium">Time</th>
                  <th className="text-left py-2 font-medium">Predicted Soil</th>
                  <th className="text-left py-2 font-medium">Moisture Band</th>
                  <th className="text-right py-2 font-medium">Confidence</th>
                  <th className="text-right py-2 font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 dark:divide-slate-800">
                {analysisHistory.map((item) => (
                  <tr key={item.id} className="h-10">
                    <td className="py-2 font-mono text-stone-600 dark:text-slate-300 tabular-nums">
                      {new Date(item.timestamp).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit',
                      })}
                    </td>
                    <td className="py-2 font-medium text-stone-900 dark:text-white">
                      {SOIL_PROFILES[item.soilType].name}
                    </td>
                    <td className="py-2 text-stone-700 dark:text-slate-300 tabular-nums">
                      {item.moistureLevel} (~{item.estimatedMoisturePct}%)
                    </td>
                    <td className="py-2 text-right font-mono tabular-nums text-emerald-800 dark:text-emerald-300">
                      {Math.round(item.confidence * 100)}%
                    </td>
                    <td className="py-2 text-right">
                      <button
                        type="button"
                        onClick={() => onUpdateSoilSim({ soilType: item.soilType })}
                        className="text-emerald-900 dark:text-emerald-300 font-medium hover:underline whitespace-nowrap"
                      >
                        Apply to Twin
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
