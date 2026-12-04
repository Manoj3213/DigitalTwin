import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import express from 'express';
import { createApiRouter, TwinStateStore } from '../server/apiRouter.ts';

async function startTestApi() {
  const app = express();
  app.use(express.json());
  const store = new TwinStateStore();
  const { router } = createApiRouter(store);
  app.use('/api', router);

  const server = await new Promise<http.Server>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const addr = server.address();
  if (!addr || typeof addr === 'string') throw new Error('Invalid address');
  const baseUrl = `http://127.0.0.1:${addr.port}`;
  return { server, baseUrl, store };
}

test('API end-to-end verification: health, scenarios, soil ML, safety interlock, ESP32', async () => {
  const { server, baseUrl, store } = await startTestApi();
  try {
    const health = await fetch(`${baseUrl}/api/health`).then((r) => r.json());
    assert.equal(health.status, 'ok');

    // Scenario update
    const dryRes = await fetch(`${baseUrl}/api/environment/scenario`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ presetId: 'hot_dry_summer' }),
    }).then((r) => r.json());
    assert.equal(dryRes.environment.presetId, 'hot_dry_summer');
    assert.equal(dryRes.water.condensationActive, false);

    // Soil ML classify
    const mlRes = await fetch(`${baseUrl}/api/soil/classify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        features: {
          meanR: 138,
          meanG: 78,
          meanB: 54,
          brightness: 0.37,
          rednessIndex: 72,
          saturation: 0.61,
          textureContrast: 0.44,
          edgeGranularity: 0.41,
        },
      }),
    }).then((r) => r.json());
    assert.equal(mlRes.predictedClass, 'clay');
    assert.equal(mlRes.topThree.length, 3);

    // ESP32 telemetry ingest
    const espRes = await fetch(`${baseUrl}/api/esp32/telemetry`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        deviceId: 'ESP32-TEST-99',
        dht22TempC: 28.4,
        dht22HumidityPct: 71.0,
        soilMoisturePct: 49.0,
      }),
    }).then((r) => r.json());
    assert.equal(espRes.ok, true);
    assert.equal(espRes.hardware.connected, true);

    // Pump safety interlock check (drain tank below 5L reserve)
    const cur = store.getState();
    store.setState({
      ...cur,
      water: { ...cur.water, tankVolumeL: 3.0, tankPercentage: 2.5 },
    });
    const irrBlocked = await fetch(`${baseUrl}/api/irrigation/control`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'start' }),
    });
    assert.equal(irrBlocked.status, 409);

    // Tank test & restore endpoint
    const restoreRes = await fetch(`${baseUrl}/api/water/test-tank`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'restore' }),
    }).then((r) => r.json());
    assert.ok(restoreRes.water.tankVolumeL >= 70);

    const lowRes = await fetch(`${baseUrl}/api/water/test-tank`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'low' }),
    }).then((r) => r.json());
    assert.ok(lowRes.water.tankVolumeL <= 5.0);
    assert.ok(lowRes.irrigation.safetyInterlockReason);

    // Seasonal weather transition
    const rainyRes = await fetch(`${baseUrl}/api/twin/simulation/control`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ season: 'kharif', applySeasonalWeather: true }),
    }).then((r) => r.json());
    assert.equal(rainyRes.environment.season, 'kharif');
    assert.ok(rainyRes.environment.rainfallMmHr > 10);

    // Multi-language support check (en, te, hi, ta, kn)
    for (const lang of ['te', 'hi', 'ta', 'kn', 'en'] as const) {
      const langRes = await fetch(`${baseUrl}/api/twin/simulation/control`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ language: lang }),
      }).then((r) => r.json());
      assert.equal(langRes.language, lang);
    }

    // Mobile + OTP authentication flow
    const otpReq = await fetch(`${baseUrl}/api/auth/request-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mobile: '9876543210',
        name: 'Suresh Kumar',
        village: 'Guntur',
      }),
    }).then((r) => r.json());
    assert.equal(otpReq.ok, true);
    assert.equal(otpReq.demoOtpPreview.length, 6);
    assert.equal(otpReq.smsDelivered, false);
    assert.ok(otpReq.challengeToken);

    const badOtpRes = await fetch(`${baseUrl}/api/auth/verify-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mobile: '9876543210', otp: '000000' }),
    });
    assert.equal(badOtpRes.status, 401);

    const goodOtpRes = await fetch(`${baseUrl}/api/auth/verify-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mobile: '9876543210',
        otp: otpReq.demoOtpPreview,
        challengeToken: otpReq.challengeToken,
      }),
    }).then((r) => r.json());
    assert.equal(goodOtpRes.ok, true);
    assert.equal(goodOtpRes.farmer.name, 'Suresh Kumar');
    assert.ok(goodOtpRes.token);

    // Mobile + Password registration, login, /me, and logout
    const regRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mobile: '9123456789',
        password: 'fieldPass2026',
        name: 'Lakshmi Devi',
        village: 'Warangal',
      }),
    });
    assert.equal(regRes.status, 201);

    const badPassRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mobile: '9123456789', password: 'wrong' }),
    });
    assert.equal(badPassRes.status, 401);

    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mobile: '9123456789', password: 'fieldPass2026' }),
    }).then((r) => r.json());
    assert.equal(loginRes.ok, true);
    assert.equal(loginRes.farmer.name, 'Lakshmi Devi');

    const meRes = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${loginRes.token}` },
    });
    assert.equal(meRes.status, 200);

    await fetch(`${baseUrl}/api/auth/logout`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${loginRes.token}` },
    });

    const afterLogoutMe = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${loginRes.token}` },
    });
    assert.equal(afterLogoutMe.status, 401);
  } finally {
    server.close();
  }
});
