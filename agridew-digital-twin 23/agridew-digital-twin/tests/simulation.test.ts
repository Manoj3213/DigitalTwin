import assert from 'node:assert/strict';
import test from 'node:test';
import { ENVIRONMENT_PRESETS } from '../shared/domainData.ts';
import {
  calculateDewPointC,
  computeAwhPerformance,
  createInitialDigitalTwinState,
  evaluatePumpSafety,
  recommendCrops,
  stepDigitalTwinSimulation,
  verifyWaterBalanceReconciliation,
} from '../shared/physicsEngine.ts';
import { classifySoilFromFeatures } from '../shared/soilClassifier.ts';

test('Magnus-Tetens dew point calculation', () => {
  const dp = calculateDewPointC(25, 60);
  assert.ok(dp > 16.2 && dp < 17.2, `Expected ~16.7°C, got ${dp}`);
});

test('Condensation obeys dew point condition (active in humid air, halted in dry heat)', () => {
  const humid = {
    presetId: 'high_humidity_morning' as const,
    ...ENVIRONMENT_PRESETS.find((p) => p.id === 'high_humidity_morning')!.values,
  };
  const dry = {
    presetId: 'hot_dry_summer' as const,
    ...ENVIRONMENT_PRESETS.find((p) => p.id === 'hot_dry_summer')!.values,
  };

  const humidRes = computeAwhPerformance(humid, 200, 80, 50, 120);
  assert.equal(humidRes.condensationActive, true);
  assert.ok(humidRes.condensationRateLph > 0.2);

  const dryRes = computeAwhPerformance(dry, 260, 80, 50, 120);
  assert.equal(dryRes.condensationActive, false);
  assert.equal(dryRes.condensationRateLph, 0);
});

test('Water balance stays bounded [0, capacity] and reconciles across steps', () => {
  let state = createInitialDigitalTwinState();
  state.irrigation.mode = 'manual';
  state.irrigation.pumpRequested = true;

  for (let i = 0; i < 40; i++) {
    state = stepDigitalTwinSimulation(state, 0.25);
    assert.ok(state.water.tankVolumeL >= 0, 'Tank volume must never be negative');
    assert.ok(
      state.water.tankVolumeL <= state.water.tankCapacityL,
      'Tank volume must never exceed capacity'
    );
    const recon = verifyWaterBalanceReconciliation(state.water);
    assert.equal(recon.reconciled, true, `Discrepancy: ${recon.discrepancyL}`);
  }
});

test('Pump safety interlocks block operation at minimum tank reserve or low battery', () => {
  const lowTankMsg = evaluatePumpSafety(4.5, 75, 30, 'maize');
  assert.ok(lowTankMsg && lowTankMsg.includes('reserve'));

  const lowBattMsg = evaluatePumpSafety(60, 14, 30, 'maize');
  assert.ok(lowBattMsg && lowBattMsg.includes('Battery'));

  const safeMsg = evaluatePumpSafety(60, 75, 35, 'maize');
  assert.equal(safeMsg, null);
});

test('Soil ML classifier distinguishes soil features and flags non-soil green imagery', () => {
  const sandyRes = classifySoilFromFeatures({
    meanR: 185,
    meanG: 155,
    meanB: 105,
    brightness: 0.62,
    rednessIndex: 55,
    saturation: 0.43,
    textureContrast: 0.56,
    edgeGranularity: 0.62,
  });
  assert.equal(sandyRes.predictedClass, 'sandy');

  const nonSoilRes = classifySoilFromFeatures({
    meanR: 45,
    meanG: 165,
    meanB: 50,
    brightness: 0.48,
    rednessIndex: -117,
    saturation: 0.72,
    textureContrast: 0.35,
    edgeGranularity: 0.35,
  });
  assert.equal(nonSoilRes.uncertain, true);
});

test('Crop recommender adapts ranking to sandy dry conditions vs loamy normal conditions', () => {
  const base = createInitialDigitalTwinState();
  const dryEnv = {
    presetId: 'drought' as const,
    ...ENVIRONMENT_PRESETS.find((p) => p.id === 'drought')!.values,
  };
  const sandySoil = { ...base.soil, soilType: 'sandy' as const, moisturePct: 24 };

  const recs = recommendCrops(sandySoil, dryEnv, 20, 120);
  const topIds = recs.slice(0, 3).map((r) => r.crop.id);
  assert.ok(
    topIds.includes('millets') || topIds.includes('groundnut') || topIds.includes('sunflower'),
    `Expected dryland crops in top 3, got ${topIds.join(', ')}`
  );
  const paddyRank = recs.findIndex((r) => r.crop.id === 'paddy');
  assert.ok(paddyRank >= 5, 'Paddy should rank low during drought on sandy soil');
});

test('Night mode zeros solar generation and rainfall fills field sump to pump back into tank', () => {
  let state = createInitialDigitalTwinState();
  state.dayNightMode = 'night';
  state = stepDigitalTwinSimulation(state, 0.25);
  assert.equal(state.energy.solarPowerW, 0, 'Solar power must drop to 0 W during night mode');

  // Heavy rainfall fills field sump and fieldRecoveryPumpEnabled returns water to main tank
  let rainState = createInitialDigitalTwinState();
  rainState.dayNightMode = 'day';
  rainState.environment.rainfallMmHr = 12;
  rainState.water.fieldRecoveryPumpEnabled = true;
  const startingRecovery = rainState.water.fieldRecoveryTodayL;

  for (let i = 0; i < 6; i++) {
    rainState = stepDigitalTwinSimulation(rainState, 0.1);
  }
  assert.ok(
    rainState.water.fieldRecoveryTodayL > startingRecovery,
    'Field-to-tank sump pump should recover rainwater into main tank'
  );
  const recon = verifyWaterBalanceReconciliation(rainState.water);
  assert.equal(recon.reconciled, true, `Rain recovery balance discrepancy: ${recon.discrepancyL}`);
});

test('Irrigation increases real-time seepageTodayL and seepageRateLph', () => {
  let state = createInitialDigitalTwinState();
  const initialSeepage = state.water.seepageTodayL;
  state.irrigation.mode = 'manual';
  state.irrigation.pumpRequested = true;

  state = stepDigitalTwinSimulation(state, 0.2);
  assert.equal(state.irrigation.pumpConfirmed, true);
  assert.ok(state.water.seepageTodayL > initialSeepage);
  assert.ok(state.water.irrigationConsumedTodayL > 0);
});

