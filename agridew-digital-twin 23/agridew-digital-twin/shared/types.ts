export type OperatingMode = 'farmer' | 'expert';

export type DataSourceContext =
  | 'virtual_simulation'
  | 'hardware_esp32'
  | 'expert_demonstration';

export type LanguageCode = 'en' | 'te' | 'hi' | 'ta' | 'kn';

export interface FarmerProfile {
  id: string;
  name: string;
  mobile: string;
  village?: string;
  authMethod: 'otp' | 'password';
}

export type NavigationSection =
  | 'dashboard'
  | 'my_farm'
  | 'digital_twin'
  | 'environment'
  | 'soil_ai'
  | 'irrigation'
  | 'crops'
  | 'water_energy'
  | 'analytics'
  | 'hardware_settings';

export type EnvironmentPresetId =
  | 'normal_day'
  | 'hot_dry_summer'
  | 'high_humidity_morning'
  | 'cloudy_weather'
  | 'heavy_rainfall'
  | 'drought'
  | 'extreme_heat'
  | 'low_solar'
  | 'high_humidity_low_solar'
  | 'custom';

export interface EnvironmentState {
  presetId: EnvironmentPresetId;
  temperatureC: number;
  humidityPct: number;
  solarIrradianceWm2: number;
  windSpeedMs: number;
  rainfallMmHr: number;
  pressureHpa: number;
  season: 'kharif' | 'rabi' | 'zaid';
}

export interface EnvironmentPreset {
  id: EnvironmentPresetId;
  name: string;
  nameTe: string;
  description: string;
  descriptionTe: string;
  values: Omit<EnvironmentState, 'presetId'>;
}

export type SoilType = 'sandy' | 'clay' | 'loamy' | 'silty' | 'peaty' | 'chalky';

export interface SoilProfile {
  id: SoilType;
  name: string;
  nameTe: string;
  imageUrl: string;
  simpleExplanation: string;
  simpleExplanationTe: string;
  waterRetentionLabel: 'Low' | 'Moderate' | 'High' | 'Very High';
  drainageLabel: 'Very Fast' | 'Fast' | 'Balanced' | 'Slow';
  infiltrationRateMmHr: number;
  fieldCapacityPct: number;
  wiltingPointPct: number;
  waterRetentionScore: number; // 0 to 1
  drainageRateFactor: number; // relative percolation speed
  evaporationMultiplier: number;
  defaultCompaction: number; // 0 to 1
  typicalPhRange: [number, number];
  agriculturalSuitability: string;
  suggestedCrops: CropId[];
  suggestedIrrigationMethod: string;
  colorHex: string;
  subsurfaceHex: string;
}

export interface SoilSimulationState {
  soilType: SoilType;
  moisturePct: number;
  temperatureC: number;
  compaction: number; // 0.1 (loose) to 0.95 (compacted)
  waterRetention: number; // 0.15 to 0.95
  infiltrationRateMmHr: number;
  drainageFactor: number;
  measuredPh: number | null; // null unless sensor/lab input provided
  isSimulatedOverride: boolean;
}

export interface SoilPredictionItem {
  soilType: SoilType;
  confidence: number; // 0 to 1
}

export interface SoilImageFeatures {
  meanR: number;
  meanG: number;
  meanB: number;
  brightness: number;
  rednessIndex: number;
  saturation: number;
  textureContrast: number;
  edgeGranularity: number;
}

export interface SoilClassificationResult {
  predictedClass: SoilType;
  confidence: number;
  topThree: SoilPredictionItem[];
  uncertain: boolean;
  uncertaintyReason: string | null;
  features: SoilImageFeatures;
  modelName: string;
  modelStatus: 'cv_baseline_active_mobilenet_untrained' | 'mobilenet_trained';
  limitationsNote: string;
  timestamp: string;
}

export type CropId =
  | 'paddy'
  | 'groundnut'
  | 'maize'
  | 'millets'
  | 'pulses'
  | 'cotton'
  | 'tomato'
  | 'chilli'
  | 'sunflower';

export type GrowthStage =
  | 'seedling'
  | 'vegetative'
  | 'flowering'
  | 'fruiting'
  | 'maturity';

export interface CropProfile {
  id: CropId;
  name: string;
  nameTe: string;
  suitableSoils: SoilType[];
  optimalMoistureMin: number;
  optimalMoistureMax: number;
  optimalTempMin: number;
  optimalTempMax: number;
  optimalPhRange: [number, number];
  waterRequirementMmSeason: number;
  waterRequirementLevel: 'Low' | 'Moderate' | 'High';
  growthDurationDays: number;
  irrigationMethod: string;
  stressSensitivity: 'Low' | 'Moderate' | 'High';
  recommendedSeasons: Array<'kharif' | 'rabi' | 'zaid'>;
  advisorySummary: string;
}

export interface CropRecommendation {
  crop: CropProfile;
  suitabilityScore: number; // 0 to 100
  tier: 'Optimal' | 'Moderate' | 'Low Suitability';
  reasons: string[];
  warnings: string[];
}

export interface WaterHarvestingState {
  dewPointC: number;
  condenserSurfaceTempC: number;
  condensationActive: boolean;
  condensationRateLph: number;
  waterCollectedTodayL: number;
  rainwaterHarvestingEnabled: boolean;
  rainwaterCollectedTodayL: number;
  fieldRecoveryPumpEnabled: boolean;
  fieldRecoveryPumpRunning: boolean;
  fieldSumpWaterL: number;
  fieldRecoveryTodayL: number;
  fieldRecoveryFlowLpm: number;
  seepageTodayL: number;
  seepageRateLph: number;
  tankCapacityL: number;
  tankVolumeL: number;
  tankPercentage: number;
  startingStorageL: number;
  irrigationConsumedTodayL: number;
  overflowTodayL: number;
  otherLossesTodayL: number;
  condenserStatusReason: string;
  leakSimulationEnabled: boolean;
  leakDetected: boolean;
  flowMismatchLph: number;
}

export interface EnergyState {
  solarPowerW: number;
  solarPanelTiltDeg: number;
  solarPanelEfficiencyPct: number;
  solarVoltageV: number;
  batterySocPct: number;
  batteryVoltageV: number;
  batteryCapacityWh: number;
  condenserPowerW: number;
  pumpPowerW: number;
  controllerPowerW: number;
  netPowerW: number;
  energyGeneratedTodayWh: number;
  energyConsumedTodayWh: number;
  energyPerLitreWh: number | null;
  lowBatteryWarning: boolean;
  powerAllocationMode: 'solar_direct' | 'battery_assist' | 'conservation_standby';
}

export type IrrigationMode = 'automatic' | 'manual' | 'scheduled';

export interface IrrigationEvent {
  id: string;
  timestamp: string;
  mode: IrrigationMode;
  durationMin: number;
  waterUsedL: number;
  moistureBeforePct: number;
  moistureAfterPct: number;
  source: DataSourceContext;
}

export interface IrrigationState {
  mode: IrrigationMode;
  pumpRequested: boolean;
  pumpConfirmed: boolean;
  pumpFlowRateLpm: number;
  targetMoistureMin: number;
  targetMoistureMax: number;
  scheduleTime: string;
  scheduleDurationMin: number;
  safetyInterlockReason: string | null;
  waterNeededL: number;
  estimatedRuntimeMin: number;
  lastIrrigationAt: string | null;
  history: IrrigationEvent[];
}

export interface HardwareTelemetry {
  connected: boolean;
  lastSeenAt: string | null;
  deviceId: string;
  firmwareVersion: string;
  mqttBrokerUrl: string;
  mqttTopic: string;
  httpIngestEndpoint: string;
  timeoutSeconds: number;
  sensors: {
    dht22TempC: number | null;
    dht22HumidityPct: number | null;
    soilMoistureRaw: number | null;
    soilMoisturePct: number | null;
    ultrasonicDistanceCm: number | null;
    tankLevelPct: number | null;
    solarVoltageV: number | null;
    batteryVoltageV: number | null;
    flowPulseLpm: number | null;
    pumpRelayConfirmed: boolean | null;
    peltierRelayConfirmed: boolean | null;
  };
}

export type AlertSeverity = 'good' | 'attention' | 'warning' | 'critical' | 'offline';

export interface AlertItem {
  id: string;
  code: string;
  severity: AlertSeverity;
  title: string;
  message: string;
  suggestedAction: string;
  timestamp: string;
  acknowledged: boolean;
}

export interface HistoryPoint {
  timestamp: string;
  label: string;
  source: DataSourceContext;
  temperatureC: number;
  humidityPct: number;
  dewPointC: number;
  waterHarvestedL: number;
  waterProducedTotalL: number;
  tankVolumeL: number;
  soilMoisturePct: number;
  solarPowerW: number;
  batterySocPct: number;
  irrigationUsedL: number;
  seepageL: number;
}

export interface SustainabilityMetrics {
  waterAvailabilityScore: number;
  waterEfficiencyScore: number;
  energyEfficiencyScore: number;
  irrigationEfficiencyScore: number;
  cropConditionScore: number;
  overallIndex: number;
  harvestedDemandCoveragePct: number;
  renewableContributionPct: number;
  formulaNote: string;
}

export interface TwinPredictions {
  awhYield24hL: number;
  awhModelName: string;
  soilMoisture6hPct: number;
  soilMoisture24hPct: number;
  soilForecastModelName: string;
  hoursUntilIrrigationNeeded: number | null;
}

export type TwinComponentId =
  | 'solar_array'
  | 'battery_unit'
  | 'awh_condenser'
  | 'storage_tank'
  | 'irrigation_pump'
  | 'agricultural_field';

export type TwinCameraPreset =
  | 'overview'
  | 'top'
  | 'side'
  | 'condenser'
  | 'tank'
  | 'pump'
  | 'field';

export interface DigitalTwinState {
  mode: OperatingMode;
  language: LanguageCode;
  dataSource: DataSourceContext;
  simulationRunning: boolean;
  simulationSpeed: number;
  simTimeHours: number;
  dayNightMode: 'day' | 'night' | 'auto';
  dronePatrolEnabled: boolean;
  cutawayMode: boolean;
  selectedCrop: CropId;
  growthStage: GrowthStage;
  environment: EnvironmentState;
  soil: SoilSimulationState;
  water: WaterHarvestingState;
  energy: EnergyState;
  irrigation: IrrigationState;
  hardware: HardwareTelemetry;
  alerts: AlertItem[];
  sustainability: SustainabilityMetrics;
  predictions: TwinPredictions;
  history: HistoryPoint[];
  lastUpdatedAt: string;
}
