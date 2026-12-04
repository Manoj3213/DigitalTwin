import express from 'express';
import multer from 'multer';
import {
  CROP_PROFILES,
  ENVIRONMENT_PRESETS,
  SOIL_PROFILES,
} from '../shared/domainData.ts';
import {
  createInitialDigitalTwinState,
  evaluatePumpSafety,
  generateSmartAlerts,
  recommendCrops,
  stepDigitalTwinSimulation,
  verifyWaterBalanceReconciliation,
} from '../shared/physicsEngine.ts';
import {
  classifySoilFromFeatures,
  getSoilModelInfo,
} from '../shared/soilClassifier.ts';
import type {
  CropId,
  DataSourceContext,
  DigitalTwinState,
  EnvironmentState,
  GrowthStage,
  LanguageCode,
  OperatingMode,
  SoilImageFeatures,
  SoilType,
} from '../shared/types.ts';
import { FarmerAuthService } from './authService.ts';
import { generateEsp32Sketch } from './esp32Firmware.ts';

const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_IMAGE_MIMES.has(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Unsupported file type. Please upload JPEG, PNG, or WebP.'));
    }
  },
});

export class TwinStateStore {
  private state: DigitalTwinState;
  private previousEnvironment: EnvironmentState = {
    ...ENVIRONMENT_PRESETS[0].values,
    presetId: 'normal_day',
  };
  private timer: ReturnType<typeof setInterval> | null = null;
  private loopActive = false;
  private lastTickAtMs = Date.now();

  constructor() {
    this.state = createInitialDigitalTwinState();
  }

  getState(): DigitalTwinState {
    this.refreshHardwareTimeout();
    if (!this.loopActive && this.state.simulationRunning) {
      const elapsedSec = (Date.now() - this.lastTickAtMs) / 1000;
      if (elapsedSec >= 1.2) {
        const boundedSec = Math.min(elapsedSec, 20);
        const dtHours = boundedSec * 0.03 * this.state.simulationSpeed;
        this.state = stepDigitalTwinSimulation(this.state, dtHours);
        this.lastTickAtMs = Date.now();
        this.tickCount++;
        const activeFlow =
          this.state.irrigation.pumpConfirmed || this.state.water.fieldRecoveryPumpRunning;
        if (activeFlow || this.tickCount % 2 === 0) {
          this.appendHistorySnapshot();
        }
      }
    }
    return this.state;
  }

  setState(next: DigitalTwinState) {
    this.state = next;
    this.lastTickAtMs = Date.now();
  }

  private tickCount = 0;

  startLoop() {
    if (this.timer) return;
    this.loopActive = true;
    this.lastTickAtMs = Date.now();
    this.timer = setInterval(() => {
      this.refreshHardwareTimeout();
      if (this.state.simulationRunning) {
        const dtHours = 0.03 * this.state.simulationSpeed;
        this.state = stepDigitalTwinSimulation(this.state, dtHours);
        this.lastTickAtMs = Date.now();
        this.tickCount++;
        const activeFlow =
          this.state.irrigation.pumpConfirmed || this.state.water.fieldRecoveryPumpRunning;
        if (activeFlow || this.tickCount % 3 === 0) {
          this.appendHistorySnapshot();
        }
      }
    }, 1000);
  }

  stopLoop() {
    this.loopActive = false;
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  private refreshHardwareTimeout() {
    if (this.state.hardware.connected && this.state.hardware.lastSeenAt) {
      const elapsedSec =
        (Date.now() - new Date(this.state.hardware.lastSeenAt).getTime()) / 1000;
      if (elapsedSec > this.state.hardware.timeoutSeconds) {
        this.state = {
          ...this.state,
          hardware: { ...this.state.hardware, connected: false },
        };
        this.state.alerts = generateSmartAlerts(this.state, this.state.alerts);
      }
    }
  }

  savePreviousEnvironment() {
    this.previousEnvironment = { ...this.state.environment };
  }

  getPreviousEnvironment() {
    return this.previousEnvironment;
  }

  appendHistorySnapshot() {
    const s = this.state;
    const h = Math.floor(s.simTimeHours);
    const m = Math.round((s.simTimeHours - h) * 60) % 60;
    const producedTotal = Number(
      (
        s.water.waterCollectedTodayL +
        s.water.rainwaterCollectedTodayL +
        s.water.fieldRecoveryTodayL
      ).toFixed(3)
    );
    const point = {
      timestamp: new Date().toISOString(),
      label: `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`,
      source: s.dataSource,
      temperatureC: s.environment.temperatureC,
      humidityPct: s.environment.humidityPct,
      dewPointC: s.water.dewPointC,
      waterHarvestedL: s.water.waterCollectedTodayL,
      waterProducedTotalL: producedTotal,
      tankVolumeL: s.water.tankVolumeL,
      soilMoisturePct: s.soil.moisturePct,
      solarPowerW: s.energy.solarPowerW,
      batterySocPct: s.energy.batterySocPct,
      irrigationUsedL: s.water.irrigationConsumedTodayL,
      seepageL: s.water.seepageTodayL,
    };
    this.state = {
      ...s,
      history: [...s.history.slice(-119), point],
    };
  }
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function createApiRouter(store = new TwinStateStore()) {
  const router = express.Router();
  const authService = new FarmerAuthService();

  router.get('/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'AgriDew Digital Twin API',
      timestamp: new Date().toISOString(),
    });
  });

  // Farmer Authentication endpoints (Mobile + OTP & Mobile + Password)
  router.post('/auth/request-otp', async (req, res) => {
    const body = req.body ?? {};
    const result = await authService.requestOtp({
      mobile: body.mobile,
      name: body.name,
      village: body.village,
    });
    if (!result.ok) {
      return res.status(result.status).json({ error: result.error });
    }
    return res.json(result);
  });

  router.post('/auth/verify-otp', (req, res) => {
    const body = req.body ?? {};
    const result = authService.verifyOtp({
      mobile: body.mobile,
      otp: body.otp,
      name: body.name,
      village: body.village,
      challengeToken: body.challengeToken,
    });
    if (!result.ok) {
      return res.status(result.status).json({ error: result.error });
    }
    return res.json(result);
  });

  router.post('/auth/register', (req, res) => {
    const body = req.body ?? {};
    const result = authService.registerWithPassword({
      mobile: body.mobile,
      password: body.password,
      name: body.name,
      village: body.village,
    });
    if (!result.ok) {
      return res.status(result.status).json({ error: result.error });
    }
    return res.status(201).json(result);
  });

  router.post('/auth/login', (req, res) => {
    const body = req.body ?? {};
    const result = authService.loginWithPassword({
      mobile: body.mobile,
      password: body.password,
    });
    if (!result.ok) {
      return res.status(result.status).json({ error: result.error });
    }
    return res.json(result);
  });

  router.get('/auth/me', (req, res) => {
    const farmer = authService.verifyBearerHeader(req.headers.authorization);
    if (!farmer) {
      return res.status(401).json({ error: 'Invalid or expired session token.' });
    }
    return res.json({ ok: true, farmer });
  });

  router.post('/auth/logout', (req, res) => {
    authService.revokeToken(req.headers.authorization);
    return res.json({ ok: true });
  });

  // Digital Twin state & controls
  router.get('/twin/state', (_req, res) => {
    res.json(store.getState());
  });

  router.post('/twin/simulation/control', (req, res) => {
    const body = req.body ?? {};
    const current = store.getState();

    if (body.reset === true) {
      const fresh = createInitialDigitalTwinState();
      fresh.mode = current.mode;
      fresh.language = current.language;
      store.setState(fresh);
      return res.json(store.getState());
    }

    const next: DigitalTwinState = {
      ...current,
      simulationRunning:
        typeof body.simulationRunning === 'boolean'
          ? body.simulationRunning
          : current.simulationRunning,
      simulationSpeed:
        typeof body.simulationSpeed === 'number'
          ? clamp(body.simulationSpeed, 0.25, 10)
          : current.simulationSpeed,
      cutawayMode:
        typeof body.cutawayMode === 'boolean'
          ? body.cutawayMode
          : current.cutawayMode,
      dayNightMode:
        body.dayNightMode === 'day' ||
        body.dayNightMode === 'night' ||
        body.dayNightMode === 'auto'
          ? body.dayNightMode
          : current.dayNightMode,
      simTimeHours:
        typeof body.simTimeHours === 'number'
          ? clamp(body.simTimeHours, 0, 23.95)
          : current.simTimeHours,
      dronePatrolEnabled:
        typeof body.dronePatrolEnabled === 'boolean'
          ? body.dronePatrolEnabled
          : current.dronePatrolEnabled,
      mode:
        body.mode === 'farmer' || body.mode === 'expert'
          ? (body.mode as OperatingMode)
          : current.mode,
      language:
        body.language === 'en' ||
        body.language === 'te' ||
        body.language === 'hi' ||
        body.language === 'ta' ||
        body.language === 'kn'
          ? (body.language as LanguageCode)
          : current.language,
      dataSource:
        body.dataSource === 'virtual_simulation' ||
        body.dataSource === 'hardware_esp32' ||
        body.dataSource === 'expert_demonstration'
          ? (body.dataSource as DataSourceContext)
          : current.dataSource,
      growthStage:
        body.growthStage &&
        ['seedling', 'vegetative', 'flowering', 'fruiting', 'maturity'].includes(
          body.growthStage
        )
          ? (body.growthStage as GrowthStage)
          : current.growthStage,
      environment:
        body.season && ['kharif', 'rabi', 'zaid'].includes(body.season)
          ? body.applySeasonalWeather === true
            ? body.season === 'kharif'
              ? {
                  ...current.environment,
                  presetId: 'heavy_rainfall',
                  temperatureC: 25.5,
                  humidityPct: 88,
                  solarIrradianceWm2: 340,
                  windSpeedMs: 4.5,
                  rainfallMmHr: 14.5,
                  pressureHpa: 1004,
                  season: 'kharif',
                }
              : body.season === 'rabi'
              ? {
                  ...current.environment,
                  presetId: 'high_humidity_morning',
                  temperatureC: 16.5,
                  humidityPct: 79,
                  solarIrradianceWm2: 520,
                  windSpeedMs: 1.8,
                  rainfallMmHr: 0,
                  pressureHpa: 1019,
                  season: 'rabi',
                }
              : {
                  ...current.environment,
                  presetId: 'hot_dry_summer',
                  temperatureC: 39.0,
                  humidityPct: 30,
                  solarIrradianceWm2: 960,
                  windSpeedMs: 3.4,
                  rainfallMmHr: 0,
                  pressureHpa: 1008,
                  season: 'zaid',
                }
            : { ...current.environment, season: body.season }
          : current.environment,
    };

    next.alerts = generateSmartAlerts(next, current.alerts);
    store.setState(stepDigitalTwinSimulation(next, 0.01));
    res.json(store.getState());
  });

  // Environment endpoints
  router.get('/environment', (_req, res) => {
    const s = store.getState();
    res.json({
      environment: s.environment,
      presets: ENVIRONMENT_PRESETS,
      dataSource: s.dataSource,
    });
  });

  router.post('/environment/update', (req, res) => {
    const body = req.body ?? {};
    const current = store.getState();
    store.savePreviousEnvironment();

    const env = current.environment;
    const updatedEnv = {
      ...env,
      presetId: 'custom' as const,
      temperatureC:
        typeof body.temperatureC === 'number'
          ? clamp(body.temperatureC, 5, 52)
          : env.temperatureC,
      humidityPct:
        typeof body.humidityPct === 'number'
          ? clamp(body.humidityPct, 5, 100)
          : env.humidityPct,
      solarIrradianceWm2:
        typeof body.solarIrradianceWm2 === 'number'
          ? clamp(body.solarIrradianceWm2, 0, 1200)
          : env.solarIrradianceWm2,
      windSpeedMs:
        typeof body.windSpeedMs === 'number'
          ? clamp(body.windSpeedMs, 0, 20)
          : env.windSpeedMs,
      rainfallMmHr:
        typeof body.rainfallMmHr === 'number'
          ? clamp(body.rainfallMmHr, 0, 60)
          : env.rainfallMmHr,
      pressureHpa:
        typeof body.pressureHpa === 'number'
          ? clamp(body.pressureHpa, 960, 1045)
          : env.pressureHpa,
      season:
        body.season === 'kharif' || body.season === 'rabi' || body.season === 'zaid'
          ? body.season
          : env.season,
    };

    const next = stepDigitalTwinSimulation(
      { ...current, environment: updatedEnv },
      0.02
    );
    store.setState(next);
    store.appendHistorySnapshot();
    res.json(store.getState());
  });

  router.post('/environment/scenario', (req, res) => {
    const { presetId, restorePrevious } = req.body ?? {};
    const current = store.getState();

    if (restorePrevious === true) {
      const prevEnv = store.getPreviousEnvironment();
      const next = stepDigitalTwinSimulation(
        { ...current, environment: prevEnv },
        0.02
      );
      store.setState(next);
      store.appendHistorySnapshot();
      return res.json(store.getState());
    }

    const preset = ENVIRONMENT_PRESETS.find((p) => p.id === presetId);
    if (!preset) {
      return res.status(400).json({ error: 'Unknown environmental scenario presetId' });
    }

    store.savePreviousEnvironment();
    const next = stepDigitalTwinSimulation(
      {
        ...current,
        environment: {
          presetId: preset.id,
          ...preset.values,
        },
      },
      0.02
    );
    store.setState(next);
    store.appendHistorySnapshot();
    res.json(store.getState());
  });

  router.post('/environment/reset', (_req, res) => {
    const current = store.getState();
    const normal = ENVIRONMENT_PRESETS[0];
    const next = stepDigitalTwinSimulation(
      {
        ...current,
        environment: {
          presetId: normal.id,
          ...normal.values,
        },
      },
      0.02
    );
    store.setState(next);
    store.appendHistorySnapshot();
    res.json(store.getState());
  });

  // Soil Intelligence ML endpoints
  router.get('/soil/classes', (_req, res) => {
    res.json({ classes: Object.values(SOIL_PROFILES) });
  });

  router.get('/soil/model-info', (_req, res) => {
    res.json(getSoilModelInfo());
  });

  router.post('/soil/classify', upload.single('image'), (req, res) => {
    let features: SoilImageFeatures | null = null;

    if (req.body?.features) {
      try {
        const parsed =
          typeof req.body.features === 'string'
            ? JSON.parse(req.body.features)
            : req.body.features;
        if (
          typeof parsed.meanR === 'number' &&
          typeof parsed.meanG === 'number' &&
          typeof parsed.meanB === 'number'
        ) {
          features = {
            meanR: clamp(parsed.meanR, 0, 255),
            meanG: clamp(parsed.meanG, 0, 255),
            meanB: clamp(parsed.meanB, 0, 255),
            brightness: clamp(Number(parsed.brightness ?? 0.4), 0, 1),
            rednessIndex: Number(parsed.rednessIndex ?? 20),
            saturation: clamp(Number(parsed.saturation ?? 0.3), 0, 1),
            textureContrast: clamp(Number(parsed.textureContrast ?? 0.4), 0, 1),
            edgeGranularity: clamp(Number(parsed.edgeGranularity ?? 0.4), 0, 1),
          };
        }
      } catch {
        return res.status(400).json({ error: 'Invalid soil feature JSON payload' });
      }
    }

    if (!features && req.file) {
      // Deterministic fallback statistical scan if raw bytes uploaded directly via API without canvas extraction
      const bytes = req.file.buffer;
      let sum = 0;
      const step = Math.max(1, Math.floor(bytes.length / 512));
      let count = 0;
      for (let i = 0; i < bytes.length; i += step) {
        sum += bytes[i];
        count++;
      }
      const avgByte = sum / Math.max(1, count);
      const norm = avgByte / 255;
      features = {
        meanR: Math.round(avgByte * 0.95),
        meanG: Math.round(avgByte * 0.8),
        meanB: Math.round(avgByte * 0.65),
        brightness: Number(norm.toFixed(3)),
        rednessIndex: 25,
        saturation: 0.32,
        textureContrast: 0.45,
        edgeGranularity: 0.45,
      };
    }

    if (!features) {
      return res.status(400).json({
        error: 'Provide either an uploaded soil image or extracted pixel feature vector.',
      });
    }

    const result = classifySoilFromFeatures(features);
    res.json(result);
  });

  // Soil Simulation endpoints
  router.get('/soil/simulation', (_req, res) => {
    const s = store.getState();
    res.json({
      soil: s.soil,
      profile: SOIL_PROFILES[s.soil.soilType],
    });
  });

  router.post('/soil/simulation/update', (req, res) => {
    const body = req.body ?? {};
    const current = store.getState();

    const nextSoilType: SoilType =
      body.soilType && SOIL_PROFILES[body.soilType as SoilType]
        ? (body.soilType as SoilType)
        : current.soil.soilType;

    const soilChanged = nextSoilType !== current.soil.soilType;
    const profile = SOIL_PROFILES[nextSoilType];

    const updatedSoil = {
      ...current.soil,
      soilType: nextSoilType,
      moisturePct:
        typeof body.moisturePct === 'number'
          ? clamp(body.moisturePct, 4, 95)
          : current.soil.moisturePct,
      temperatureC:
        typeof body.temperatureC === 'number'
          ? clamp(body.temperatureC, 5, 48)
          : current.soil.temperatureC,
      compaction:
        typeof body.compaction === 'number'
          ? clamp(body.compaction, 0.1, 0.95)
          : soilChanged
          ? profile.defaultCompaction
          : current.soil.compaction,
      waterRetention:
        typeof body.waterRetention === 'number'
          ? clamp(body.waterRetention, 0.15, 0.95)
          : soilChanged
          ? profile.waterRetentionScore
          : current.soil.waterRetention,
      infiltrationRateMmHr:
        typeof body.infiltrationRateMmHr === 'number'
          ? clamp(body.infiltrationRateMmHr, 2, 70)
          : soilChanged
          ? profile.infiltrationRateMmHr
          : current.soil.infiltrationRateMmHr,
      drainageFactor:
        typeof body.drainageFactor === 'number'
          ? clamp(body.drainageFactor, 0.2, 2.5)
          : soilChanged
          ? profile.drainageRateFactor
          : current.soil.drainageFactor,
      measuredPh:
        body.measuredPh === null
          ? null
          : typeof body.measuredPh === 'number'
          ? clamp(body.measuredPh, 3.5, 9.5)
          : current.soil.measuredPh,
      isSimulatedOverride: true,
    };

    const next = stepDigitalTwinSimulation({ ...current, soil: updatedSoil }, 0.01);
    store.setState(next);
    res.json(store.getState());
  });

  router.post('/soil/simulation/reset', (_req, res) => {
    const current = store.getState();
    const loamy = SOIL_PROFILES.loamy;
    const next = stepDigitalTwinSimulation(
      {
        ...current,
        soil: {
          soilType: 'loamy',
          moisturePct: 48.5,
          temperatureC: 24.2,
          compaction: loamy.defaultCompaction,
          waterRetention: loamy.waterRetentionScore,
          infiltrationRateMmHr: loamy.infiltrationRateMmHr,
          drainageFactor: loamy.drainageRateFactor,
          measuredPh: null,
          isSimulatedOverride: false,
        },
      },
      0.01
    );
    store.setState(next);
    res.json(store.getState());
  });

  // Crop Intelligence endpoints
  router.get('/crops', (_req, res) => {
    res.json({ crops: Object.values(CROP_PROFILES) });
  });

  router.post('/crops/recommend', (req, res) => {
    const current = store.getState();
    const soil = req.body?.soil ?? current.soil;
    const env = req.body?.environment ?? current.environment;
    const recommendations = recommendCrops(
      soil,
      env,
      current.water.tankVolumeL,
      current.water.tankCapacityL
    );
    res.json({
      advisoryDisclaimer:
        'Advisory recommendations based on soil profile, climate inputs, and current tank storage. Not a guaranteed yield prediction.',
      recommendations,
    });
  });

  router.post('/crops/select', (req, res) => {
    const { cropId, growthStage } = req.body ?? {};
    const current = store.getState();
    if (!cropId || !CROP_PROFILES[cropId as CropId]) {
      return res.status(400).json({ error: 'Invalid cropId' });
    }
    const crop = CROP_PROFILES[cropId as CropId];
    const next = stepDigitalTwinSimulation(
      {
        ...current,
        selectedCrop: crop.id,
        growthStage:
          growthStage &&
          ['seedling', 'vegetative', 'flowering', 'fruiting', 'maturity'].includes(
            growthStage
          )
            ? growthStage
            : current.growthStage,
        irrigation: {
          ...current.irrigation,
          targetMoistureMin: crop.optimalMoistureMin,
          targetMoistureMax: crop.optimalMoistureMax,
        },
      },
      0.01
    );
    store.setState(next);
    res.json(store.getState());
  });

  // Water & Energy Management endpoints
  router.get('/water/balance', (_req, res) => {
    const s = store.getState();
    res.json({
      water: s.water,
      reconciliation: verifyWaterBalanceReconciliation(s.water),
    });
  });

  router.get('/water/history', (_req, res) => {
    const s = store.getState();
    res.json({ history: s.history });
  });

  router.post('/water/settings', (req, res) => {
    const body = req.body ?? {};
    const current = store.getState();
    const nextTankCapacity =
      typeof body.tankCapacityL === 'number'
        ? clamp(body.tankCapacityL, 40, 1000)
        : current.water.tankCapacityL;

    const next = stepDigitalTwinSimulation(
      {
        ...current,
        water: {
          ...current.water,
          tankCapacityL: nextTankCapacity,
          tankVolumeL: Math.min(current.water.tankVolumeL, nextTankCapacity),
          rainwaterHarvestingEnabled:
            typeof body.rainwaterHarvestingEnabled === 'boolean'
              ? body.rainwaterHarvestingEnabled
              : current.water.rainwaterHarvestingEnabled,
          fieldRecoveryPumpEnabled:
            typeof body.fieldRecoveryPumpEnabled === 'boolean'
              ? body.fieldRecoveryPumpEnabled
              : current.water.fieldRecoveryPumpEnabled,
          leakSimulationEnabled:
            typeof body.leakSimulationEnabled === 'boolean'
              ? body.leakSimulationEnabled
              : current.water.leakSimulationEnabled,
        },
      },
      0.01
    );
    store.setState(next);
    res.json(store.getState());
  });

  router.post('/water/test-tank', (req, res) => {
    const action = req.body?.action;
    const current = store.getState();
    const targetVolumeL =
      action === 'low' ? 3.5 : Math.min(current.water.tankCapacityL, 72.0);
    const tankPercentage = Number(
      ((targetVolumeL / Math.max(1, current.water.tankCapacityL)) * 100).toFixed(1)
    );
    const updated = {
      ...current,
      water: {
        ...current.water,
        startingStorageL:
          current.water.startingStorageL + (targetVolumeL - current.water.tankVolumeL),
        tankVolumeL: targetVolumeL,
        tankPercentage,
      },
      irrigation:
        action === 'low'
          ? { ...current.irrigation, pumpRequested: false }
          : current.irrigation,
    };
    const next = stepDigitalTwinSimulation(updated, 0.01);
    store.setState(next);
    store.appendHistorySnapshot();
    res.json(store.getState());
  });

  router.get('/energy/summary', (_req, res) => {
    const s = store.getState();
    res.json({ energy: s.energy, sustainability: s.sustainability });
  });

  router.get('/energy/history', (_req, res) => {
    const s = store.getState();
    res.json({ history: s.history });
  });

  router.post('/energy/settings', (req, res) => {
    const body = req.body ?? {};
    const current = store.getState();
    const next = stepDigitalTwinSimulation(
      {
        ...current,
        energy: {
          ...current.energy,
          solarPanelTiltDeg:
            typeof body.solarPanelTiltDeg === 'number'
              ? clamp(body.solarPanelTiltDeg, 0, 60)
              : current.energy.solarPanelTiltDeg,
        },
      },
      0.01
    );
    store.setState(next);
    res.json(store.getState());
  });

  // Smart Irrigation & Safety Interlock endpoint
  router.post('/irrigation/control', (req, res) => {
    const body = req.body ?? {};
    const current = store.getState();
    const safetyReason = evaluatePumpSafety(
      current.water.tankVolumeL,
      current.energy.batterySocPct,
      current.soil.moisturePct,
      current.selectedCrop
    );

    let nextIrrigation = { ...current.irrigation };

    if (body.action === 'start') {
      if (safetyReason) {
        return res.status(409).json({
          error: safetyReason,
          state: current,
        });
      }
      nextIrrigation.mode = 'manual';
      nextIrrigation.pumpRequested = true;
      nextIrrigation.lastIrrigationAt = new Date().toISOString();
      nextIrrigation.history = [
        {
          id: `irr_${Date.now()}`,
          timestamp: new Date().toISOString(),
          mode: 'manual',
          durationMin: 10,
          waterUsedL: Number((nextIrrigation.pumpFlowRateLpm * 2).toFixed(1)),
          moistureBeforePct: current.soil.moisturePct,
          moistureAfterPct: Math.min(90, Number((current.soil.moisturePct + 2.5).toFixed(1))),
          source: current.dataSource,
        },
        ...nextIrrigation.history.slice(0, 24),
      ];
    } else if (body.action === 'stop') {
      nextIrrigation.pumpRequested = false;
    } else if (body.action === 'set_mode') {
      if (
        body.mode === 'automatic' ||
        body.mode === 'manual' ||
        body.mode === 'scheduled'
      ) {
        nextIrrigation.mode = body.mode;
        if (body.mode === 'manual') nextIrrigation.pumpRequested = false;
      }
    } else if (body.action === 'set_schedule') {
      if (typeof body.scheduleTime === 'string') {
        nextIrrigation.scheduleTime = body.scheduleTime;
      }
      if (typeof body.scheduleDurationMin === 'number') {
        nextIrrigation.scheduleDurationMin = clamp(body.scheduleDurationMin, 2, 120);
      }
      if (typeof body.targetMoistureMin === 'number') {
        nextIrrigation.targetMoistureMin = clamp(body.targetMoistureMin, 10, 80);
      }
      if (typeof body.targetMoistureMax === 'number') {
        nextIrrigation.targetMoistureMax = clamp(
          body.targetMoistureMax,
          nextIrrigation.targetMoistureMin + 5,
          90
        );
      }
    }

    const next = stepDigitalTwinSimulation(
      { ...current, irrigation: nextIrrigation },
      0.02
    );
    store.setState(next);
    res.json(store.getState());
  });

  // Alerts acknowledgment
  router.post('/alerts/acknowledge', (req, res) => {
    const { alertId } = req.body ?? {};
    const current = store.getState();
    const updatedAlerts = current.alerts.map((a) =>
      a.id === alertId ? { ...a, acknowledged: true } : a
    );
    store.setState({ ...current, alerts: updatedAlerts });
    res.json(store.getState());
  });

  // ESP32 Hardware Ingestion & Firmware
  router.post('/esp32/telemetry', (req, res) => {
    const body = req.body ?? {};
    const current = store.getState();
    const nowIso = new Date().toISOString();

    const sensors = {
      dht22TempC:
        typeof body.dht22TempC === 'number' ? body.dht22TempC : current.hardware.sensors.dht22TempC,
      dht22HumidityPct:
        typeof body.dht22HumidityPct === 'number'
          ? body.dht22HumidityPct
          : current.hardware.sensors.dht22HumidityPct,
      soilMoistureRaw:
        typeof body.soilMoistureRaw === 'number'
          ? body.soilMoistureRaw
          : current.hardware.sensors.soilMoistureRaw,
      soilMoisturePct:
        typeof body.soilMoisturePct === 'number'
          ? clamp(body.soilMoisturePct, 0, 100)
          : current.hardware.sensors.soilMoisturePct,
      ultrasonicDistanceCm:
        typeof body.ultrasonicDistanceCm === 'number'
          ? body.ultrasonicDistanceCm
          : current.hardware.sensors.ultrasonicDistanceCm,
      tankLevelPct:
        typeof body.tankLevelPct === 'number'
          ? clamp(body.tankLevelPct, 0, 100)
          : current.hardware.sensors.tankLevelPct,
      solarVoltageV:
        typeof body.solarVoltageV === 'number'
          ? body.solarVoltageV
          : current.hardware.sensors.solarVoltageV,
      batteryVoltageV:
        typeof body.batteryVoltageV === 'number'
          ? body.batteryVoltageV
          : current.hardware.sensors.batteryVoltageV,
      flowPulseLpm:
        typeof body.flowPulseLpm === 'number'
          ? body.flowPulseLpm
          : current.hardware.sensors.flowPulseLpm,
      pumpRelayConfirmed:
        typeof body.pumpRelayConfirmed === 'boolean'
          ? body.pumpRelayConfirmed
          : current.hardware.sensors.pumpRelayConfirmed,
      peltierRelayConfirmed:
        typeof body.peltierRelayConfirmed === 'boolean'
          ? body.peltierRelayConfirmed
          : current.hardware.sensors.peltierRelayConfirmed,
    };

    const next: DigitalTwinState = {
      ...current,
      hardware: {
        ...current.hardware,
        connected: true,
        lastSeenAt: nowIso,
        deviceId: typeof body.deviceId === 'string' ? body.deviceId : current.hardware.deviceId,
        sensors,
      },
    };
    next.alerts = generateSmartAlerts(next, current.alerts);
    store.setState(next);
    res.json({ ok: true, receivedAt: nowIso, hardware: next.hardware });
  });

  router.get('/esp32/firmware', (_req, res) => {
    const hw = store.getState().hardware;
    const sketch = generateEsp32Sketch({
      deviceId: hw.deviceId,
      httpEndpoint: hw.httpIngestEndpoint,
      mqttBroker: hw.mqttBrokerUrl,
      mqttTopic: hw.mqttTopic,
    });
    res.json({ filename: 'agridew_esp32_node.ino', sketch });
  });

  router.post('/hardware/settings', (req, res) => {
    const body = req.body ?? {};
    const current = store.getState();
    const next: DigitalTwinState = {
      ...current,
      hardware: {
        ...current.hardware,
        deviceId: typeof body.deviceId === 'string' ? body.deviceId : current.hardware.deviceId,
        mqttBrokerUrl:
          typeof body.mqttBrokerUrl === 'string'
            ? body.mqttBrokerUrl
            : current.hardware.mqttBrokerUrl,
        mqttTopic:
          typeof body.mqttTopic === 'string' ? body.mqttTopic : current.hardware.mqttTopic,
        timeoutSeconds:
          typeof body.timeoutSeconds === 'number'
            ? clamp(body.timeoutSeconds, 5, 300)
            : current.hardware.timeoutSeconds,
      },
    };
    store.setState(next);
    res.json(store.getState());
  });

  // Error handler for multer / malformed payloads
  router.use(
    (
      err: Error,
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction
    ) => {
      res.status(400).json({ error: err.message || 'Bad request' });
    }
  );

  return { router, store };
}
