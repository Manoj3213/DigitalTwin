import React, { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  Box,
  Brain,
  CloudSun,
  Compass,
  Droplet,
  Globe,
  Home,
  Layers,
  LogOut,
  Menu,
  Settings,
  Sprout,
  Sun,
  X,
} from 'lucide-react';
import { SOIL_PROFILES } from '../shared/domainData';
import { createInitialDigitalTwinState } from '../shared/physicsEngine';
import type {
  CropId,
  DataSourceContext,
  DigitalTwinState,
  EnvironmentPresetId,
  FarmerProfile,
  GrowthStage,
  LanguageCode,
  NavigationSection,
  OperatingMode,
  SoilClassificationResult,
} from '../shared/types';
import { WaterQuantityMeter } from './components/shared/WaterQuantityMeter';
import { DigitalTwin3D } from './components/twin/DigitalTwin3D';
import {
  MyFarmView,
  OverviewDashboardView,
} from './components/views/DashboardAndFarmView';
import {
  EnvironmentSimulatorView,
  type SavedSoilAnalysisItem,
  SoilIntelligenceView,
} from './components/views/EnvironmentAndSoilView';
import { GuidedDemoBar } from './components/views/GuidedDemoBar';
import {
  CropRecommendationsView,
  SmartIrrigationView,
} from './components/views/IrrigationAndCropsView';
import {
  AnalyticsView,
  HardwareSettingsView,
  WaterEnergyView,
} from './components/views/WaterEnergyAnalyticsHardwareView';
import { FarmerLoginView } from './components/views/FarmerLoginView';
import { SUPPORTED_LANGUAGES, TRANSLATIONS } from './i18n/translations';
import { extractSoilFeaturesFromUrl } from './utils/imageFeatures';

const NAV_ITEMS: Array<{
  id: NavigationSection;
  icon: React.ComponentType<{ className?: string }>;
  expertOnly?: boolean;
}> = [
  { id: 'dashboard', icon: Home },
  { id: 'my_farm', icon: Sprout },
  { id: 'digital_twin', icon: Box },
  { id: 'environment', icon: CloudSun },
  { id: 'soil_ai', icon: Layers },
  { id: 'irrigation', icon: Droplet },
  { id: 'crops', icon: Brain },
  { id: 'water_energy', icon: Sun },
  { id: 'analytics', icon: BarChart3 },
  { id: 'hardware_settings', icon: Settings },
];

export default function App() {
  const [state, setState] = useState<DigitalTwinState>(() =>
    createInitialDigitalTwinState()
  );
  const [farmer, setFarmer] = useState<FarmerProfile | null>(null);
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [preferredLanguage, setPreferredLanguage] = useState<LanguageCode>('en');
  const [section, setSection] = useState<NavigationSection>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  const [guidedDemoOpen, setGuidedDemoOpen] = useState(false);
  const [demoStepIndex, setDemoStepIndex] = useState(0);
  const [lastSoilClassification, setLastSoilClassification] =
    useState<SoilClassificationResult | null>(null);
  const [soilHistory, setSoilHistory] = useState<SavedSoilAnalysisItem[]>([]);
  const [apiError, setApiError] = useState<string | null>(null);

  const handleSaveClassification = (res: SoilClassificationResult) => {
    setLastSoilClassification(res);
    const prof = SOIL_PROFILES[res.predictedClass];
    const estPct = Math.round(prof.waterRetentionScore * 78);
    const band =
      estPct < 25 ? 'Dry Soil' : estPct < 45 ? 'Moderate' : estPct < 65 ? 'Moist' : 'Very Wet';
    setSoilHistory((prev) => [
      {
        id: `soil_${Date.now()}`,
        timestamp: new Date().toISOString(),
        soilType: res.predictedClass,
        confidence: res.confidence,
        moistureLevel: band,
        estimatedMoisturePct: estPct,
      },
      ...prev.slice(0, 9),
    ]);
  };

  const activeLanguage = farmer ? state.language : preferredLanguage;
  const t = TRANSLATIONS[activeLanguage];

  // Sync dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
  }, [darkMode]);

  const fetchTwinState = useCallback(async () => {
    try {
      const res = await fetch('/api/twin/state');
      if (!res.ok) return;
      const text = await res.text();
      if (!text) return;
      const data = JSON.parse(text) as DigitalTwinState;
      setState(data);
      setApiError(null);
    } catch {
      setApiError('Unable to reach backend simulation server');
    }
  }, []);

  useEffect(() => {
    if (!farmer) return;
    fetchTwinState();
    const id = setInterval(fetchTwinState, 1000);
    return () => clearInterval(id);
  }, [farmer, fetchTwinState]);

  const postAndSync = async (url: string, body: unknown) => {
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (authToken) {
        headers.Authorization = `Bearer ${authToken}`;
      }
      const res = await fetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
      });
      const text = await res.text();
      const data = text ? JSON.parse(text) : {};
      if (!res.ok) {
        setApiError(data.error || 'Action blocked by safety check');
        if (data.state) setState(data.state);
        return null;
      }
      setApiError(null);
      setState(data as DigitalTwinState);
      return data as DigitalTwinState;
    } catch {
      setApiError('Network error communicating with backend');
      return null;
    }
  };

  const handleControlTwin = (patch: {
    simulationRunning?: boolean;
    simulationSpeed?: number;
    cutawayMode?: boolean;
    dayNightMode?: 'day' | 'night' | 'auto';
    simTimeHours?: number;
    dronePatrolEnabled?: boolean;
    season?: 'kharif' | 'rabi' | 'zaid';
    applySeasonalWeather?: boolean;
    mode?: OperatingMode;
    language?: LanguageCode;
    dataSource?: DataSourceContext;
    growthStage?: GrowthStage;
    reset?: boolean;
  }) => {
    postAndSync('/api/twin/simulation/control', patch);
  };

  const handleVoiceCommand = (
    cmd: 'start_irrigation' | 'stop_irrigation' | 'rainy' | 'summer' | 'winter' | 'night' | 'day'
  ) => {
    if (cmd === 'start_irrigation') postAndSync('/api/irrigation/control', { action: 'start' });
    else if (cmd === 'stop_irrigation') postAndSync('/api/irrigation/control', { action: 'stop' });
    else if (cmd === 'rainy') handleControlTwin({ season: 'kharif', applySeasonalWeather: true });
    else if (cmd === 'winter') handleControlTwin({ season: 'rabi', applySeasonalWeather: true });
    else if (cmd === 'summer') handleControlTwin({ season: 'zaid', applySeasonalWeather: true });
    else if (cmd === 'night') handleControlTwin({ dayNightMode: 'night', simTimeHours: 22 });
    else if (cmd === 'day') handleControlTwin({ dayNightMode: 'day', simTimeHours: 13 });
  };

  const handleGuidedStepAction = async (
    stepId: number,
    targetSection: NavigationSection
  ) => {
    setSection(targetSection);
    switch (stepId) {
      case 1:
        await postAndSync('/api/twin/simulation/control', {
          dataSource: 'expert_demonstration',
          mode: 'expert',
          cutawayMode: false,
        });
        await postAndSync('/api/environment/scenario', { presetId: 'normal_day' });
        break;
      case 2:
        await postAndSync('/api/twin/simulation/control', { cutawayMode: true });
        await postAndSync('/api/environment/scenario', {
          presetId: 'high_humidity_morning',
        });
        break;
      case 3:
        await postAndSync('/api/environment/scenario', { presetId: 'hot_dry_summer' });
        break;
      case 4: {
        const sampleUrl = SOIL_PROFILES.sandy.imageUrl;
        const features = await extractSoilFeaturesFromUrl(sampleUrl);
        const res = await fetch('/api/soil/classify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ features }),
        });
        if (res.ok) {
          const classified = (await res.json()) as SoilClassificationResult;
          setLastSoilClassification(classified);
        }
        break;
      }
      case 5:
        await postAndSync('/api/soil/simulation/update', {
          soilType: 'sandy',
          moisturePct: 26,
        });
        break;
      case 6:
        await postAndSync('/api/crops/select', {
          cropId: 'millets',
          growthStage: 'vegetative',
        });
        break;
      case 7:
        await postAndSync('/api/irrigation/control', { action: 'start' });
        break;
      case 8:
        await postAndSync('/api/irrigation/control', { action: 'stop' });
        break;
      default:
        break;
    }
  };

  const handleLanguageChange = (lang: LanguageCode) => {
    setPreferredLanguage(lang);
    setState((prev) => ({ ...prev, language: lang }));
    if (farmer) {
      handleControlTwin({ language: lang });
    }
  };

  const handleLogout = async () => {
    try {
      if (authToken) {
        await fetch('/api/auth/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${authToken}` },
        });
      }
    } catch {
      // ignore network error during logout
    }
    setFarmer(null);
    setAuthToken(null);
    setSection('dashboard');
  };

  if (!farmer) {
    return (
      <FarmerLoginView
        language={preferredLanguage}
        onChangeLanguage={handleLanguageChange}
        onAuthenticated={(loggedInFarmer, token) => {
          setFarmer(loggedInFarmer);
          setAuthToken(token);
          handleControlTwin({ language: preferredLanguage });
        }}
      />
    );
  }

  const dataSourceLabel =
    state.dataSource === 'hardware_esp32'
      ? state.hardware.connected
        ? 'ESP32 Hardware (Live)'
        : 'ESP32 Hardware (Offline)'
      : state.dataSource === 'expert_demonstration'
      ? 'Expert Demonstration (Simulated)'
      : 'Virtual Simulation';

  return (
    <div className="min-h-screen flex bg-[#F7F8F5] dark:bg-slate-950 text-stone-900 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 border-r border-stone-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="h-16 px-5 flex items-center border-b border-stone-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setSection('dashboard')}
            className="font-display text-lg font-bold tracking-tight text-emerald-950 dark:text-emerald-300 whitespace-nowrap"
          >
            {t.appName}
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto" aria-label="Primary Navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors text-left whitespace-nowrap ${
                  active
                    ? 'bg-emerald-900 text-white dark:bg-emerald-700'
                    : 'text-stone-700 dark:text-slate-300 hover:bg-stone-100 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{t.nav[item.id]}</span>
              </button>
            );
          })}
        </nav>

        {/* Sidebar Data Source & Guided Demo Trigger */}
        <div className="p-4 border-t border-stone-200 dark:border-slate-800 space-y-3">
          <div className="text-[11px] text-stone-500 dark:text-slate-400">
            <div>Source: {dataSourceLabel}</div>
            <div className="font-mono tabular-nums mt-0.5">
              Tank {state.water.tankVolumeL.toFixed(1)}L · Soil {state.soil.moisturePct.toFixed(0)}%
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setGuidedDemoOpen(true);
              setDemoStepIndex(0);
              handleGuidedStepAction(1, 'digital_twin');
            }}
            className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-lg border border-emerald-800 dark:border-emerald-600 text-emerald-900 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-xs font-semibold whitespace-nowrap"
          >
            <Compass className="w-4 h-4 shrink-0" />
            <span>{t.guidedDemo}</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer Navigation */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-72 max-w-[82vw] bg-white dark:bg-slate-900 h-full flex flex-col border-r border-stone-200 dark:border-slate-800 z-10">
            <div className="h-14 px-4 flex items-center justify-between border-b border-stone-200 dark:border-slate-800">
              <span className="font-display font-bold text-emerald-950 dark:text-emerald-300">
                {t.appName}
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 rounded-lg text-stone-600 dark:text-slate-300"
                aria-label="Close navigation menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setSection(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-3 rounded-lg text-sm font-medium ${
                      active
                        ? 'bg-emerald-900 text-white'
                        : 'text-stone-700 dark:text-slate-300 hover:bg-stone-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{t.nav[item.id]}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Workspace */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Clean Top Header Bar */}
        <header className="h-16 px-4 lg:px-8 bg-white dark:bg-slate-900 border-b border-stone-200 dark:border-slate-800 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-lg text-stone-700 dark:text-slate-200"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="font-display font-semibold text-stone-900 dark:text-white truncate">
                {t.nav[section]}
              </span>
              <span className="hidden sm:inline text-stone-400" aria-hidden="true">
                /
              </span>
              <span className="hidden sm:inline text-xs text-stone-500 dark:text-slate-400 truncate">
                {dataSourceLabel}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Mode Switcher */}
            <div className="flex items-center p-0.5 bg-stone-100 dark:bg-slate-800 rounded-lg">
              <button
                type="button"
                onClick={() => handleControlTwin({ mode: 'farmer' })}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  state.mode === 'farmer'
                    ? 'bg-white dark:bg-slate-700 text-stone-900 dark:text-white shadow-xs'
                    : 'text-stone-600 dark:text-slate-300'
                }`}
              >
                {t.modeFarmer}
              </button>
              <button
                type="button"
                onClick={() => handleControlTwin({ mode: 'expert' })}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  state.mode === 'expert'
                    ? 'bg-white dark:bg-slate-700 text-stone-900 dark:text-white shadow-xs'
                    : 'text-stone-600 dark:text-slate-300'
                }`}
              >
                {t.modeExpert}
              </button>
            </div>

            <div className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg border border-stone-200 dark:border-slate-700 bg-white dark:bg-slate-800">
              <Globe className="w-3.5 h-3.5 text-stone-500 dark:text-slate-400 shrink-0" />
              <select
                aria-label="Select Interface Language"
                value={state.language}
                onChange={(e) => handleLanguageChange(e.target.value as LanguageCode)}
                className="bg-transparent text-xs font-medium text-stone-800 dark:text-slate-100 focus:outline-none cursor-pointer"
              >
                {SUPPORTED_LANGUAGES.map((lang) => (
                  <option key={lang.code} value={lang.code} className="text-stone-900 bg-white">
                    {lang.nativeLabel}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              title={t.logout}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-stone-200 dark:border-slate-700 text-stone-700 dark:text-slate-200 hover:bg-stone-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden md:inline">{t.logout}</span>
            </button>
          </div>
        </header>

        {/* Main Scroll Viewport */}
        <main className="flex-1 p-4 lg:p-8 max-w-[1280px] w-full mx-auto">
          {apiError && (
            <div className="mb-4 p-3 rounded-lg bg-orange-50 dark:bg-orange-950/40 border border-orange-200 dark:border-orange-800 text-xs text-orange-900 dark:text-orange-200 flex items-center justify-between">
              <span>{apiError}</span>
              <button
                type="button"
                onClick={() => setApiError(null)}
                className="font-semibold underline ml-3"
              >
                Dismiss
              </button>
            </div>
          )}

          {guidedDemoOpen && (
            <GuidedDemoBar
              stepIndex={demoStepIndex}
              onChangeStep={(idx) => {
                setDemoStepIndex(idx);
              }}
              onExecuteStepAction={handleGuidedStepAction}
              onRestart={() => {
                setDemoStepIndex(0);
                handleGuidedStepAction(1, 'digital_twin');
              }}
              onExit={() => setGuidedDemoOpen(false)}
            />
          )}

          {section === 'dashboard' && (
            <OverviewDashboardView
              state={state}
              farmer={farmer}
              onNavigate={setSection}
              onIrrigationAction={(action, mode) =>
                postAndSync('/api/irrigation/control', { action, mode })
              }
              onAcknowledgeAlert={(alertId) =>
                postAndSync('/api/alerts/acknowledge', { alertId })
              }
              onToggleFieldRecovery={(fieldRecoveryPumpEnabled) =>
                postAndSync('/api/water/settings', { fieldRecoveryPumpEnabled })
              }
              onVoiceCommand={handleVoiceCommand}
            />
          )}

          {section === 'my_farm' && (
            <MyFarmView
              state={state}
              onChangeGrowthStage={(growthStage) =>
                handleControlTwin({ growthStage })
              }
              onNavigate={setSection}
            />
          )}

          {section === 'digital_twin' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-xl font-semibold text-stone-900 dark:text-white">
                    Interactive 3D Farmstead & Irrigation Digital Twin
                  </h2>
                  <p className="text-xs text-stone-500 dark:text-slate-400">
                    Drag to rotate 360°, scroll to zoom, or click equipment to inspect live physics.
                  </p>
                </div>
                {state.mode === 'expert' && (
                  <div className="flex items-center gap-3 text-xs font-mono tabular-nums text-stone-600 dark:text-slate-300">
                    <span>Dew Pt: {state.water.dewPointC}°C</span>
                    <span aria-hidden="true">·</span>
                    <span>Condenser: {state.water.condenserSurfaceTempC}°C</span>
                    <span aria-hidden="true">·</span>
                    <span>Yield: {state.water.condensationRateLph.toFixed(2)} L/h</span>
                  </div>
                )}
              </div>

              <DigitalTwin3D
                state={state}
                onToggleSimulation={(simulationRunning) =>
                  handleControlTwin({ simulationRunning })
                }
                onChangeSpeed={(simulationSpeed) =>
                  handleControlTwin({ simulationSpeed })
                }
                onToggleCutaway={(cutawayMode) =>
                  handleControlTwin({ cutawayMode })
                }
                onChangeDayNight={(dayNightMode, simTimeHours) =>
                  handleControlTwin({
                    dayNightMode,
                    ...(simTimeHours !== undefined ? { simTimeHours } : {}),
                  })
                }
                onChangeSeason={(season) =>
                  handleControlTwin({ season, applySeasonalWeather: true })
                }
                onToggleDrone={(dronePatrolEnabled) =>
                  handleControlTwin({ dronePatrolEnabled })
                }
                onIrrigationAction={(action) =>
                  postAndSync('/api/irrigation/control', { action })
                }
                onToggleFieldRecovery={(fieldRecoveryPumpEnabled) =>
                  postAndSync('/api/water/settings', { fieldRecoveryPumpEnabled })
                }
                onTestTank={(action) => postAndSync('/api/water/test-tank', { action })}
                compactHeightClass="h-[620px]"
              />

              <WaterQuantityMeter
                state={state}
                onToggleFieldRecovery={(fieldRecoveryPumpEnabled) =>
                  postAndSync('/api/water/settings', { fieldRecoveryPumpEnabled })
                }
              />
            </div>
          )}

          {section === 'environment' && (
            <EnvironmentSimulatorView
              state={state}
              onUpdateEnv={(patch) => postAndSync('/api/environment/update', patch)}
              onApplyScenario={(presetId: EnvironmentPresetId) =>
                postAndSync('/api/environment/scenario', { presetId })
              }
              onRestorePrevious={() =>
                postAndSync('/api/environment/scenario', { restorePrevious: true })
              }
              onResetEnv={() => postAndSync('/api/environment/reset', {})}
              onControlTwin={handleControlTwin}
            />
          )}

          {section === 'soil_ai' && (
            <SoilIntelligenceView
              state={state}
              onUpdateSoilSim={(patch) =>
                postAndSync('/api/soil/simulation/update', patch)
              }
              onResetSoilSim={() => postAndSync('/api/soil/simulation/reset', {})}
              lastClassification={lastSoilClassification}
              onClassificationSaved={handleSaveClassification}
              analysisHistory={soilHistory}
            />
          )}

          {section === 'irrigation' && (
            <SmartIrrigationView
              state={state}
              onIrrigationControl={(payload) =>
                postAndSync('/api/irrigation/control', payload)
              }
            />
          )}

          {section === 'crops' && (
            <CropRecommendationsView
              state={state}
              onSelectCrop={(cropId: CropId) =>
                postAndSync('/api/crops/select', { cropId })
              }
            />
          )}

          {section === 'water_energy' && (
            <WaterEnergyView
              state={state}
              onUpdateWaterSettings={(patch) =>
                postAndSync('/api/water/settings', patch)
              }
              onUpdateEnergySettings={(patch) =>
                postAndSync('/api/energy/settings', patch)
              }
            />
          )}

          {section === 'analytics' && (
            <AnalyticsView
              state={state}
              onToggleFieldRecovery={(fieldRecoveryPumpEnabled) =>
                postAndSync('/api/water/settings', { fieldRecoveryPumpEnabled })
              }
            />
          )}

          {section === 'hardware_settings' && (
            <HardwareSettingsView
              state={state}
              darkMode={darkMode}
              onToggleDarkMode={setDarkMode}
              onControlTwin={handleControlTwin}
              onRefreshState={fetchTwinState}
            />
          )}
        </main>
      </div>
    </div>
  );
}
