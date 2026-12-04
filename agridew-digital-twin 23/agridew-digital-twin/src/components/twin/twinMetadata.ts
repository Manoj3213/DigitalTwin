import type { DigitalTwinState, TwinCameraPreset, TwinComponentId } from '../../../shared/types';

export interface ComponentSpecInfo {
  id: TwinComponentId;
  name: string;
  farmerName: string;
  purpose: string;
  specs: string;
  getStatus: (s: DigitalTwinState) => {
    label: string;
    tone: 'good' | 'attention' | 'warning' | 'critical' | 'offline';
    readings: Array<{ label: string; value: string }>;
  };
}

export const TWIN_CAMERA_PRESETS: Record<
  TwinCameraPreset,
  { label: string; pos: [number, number, number]; target: [number, number, number] }
> = {
  overview: { label: 'Full Farm', pos: [17.5, 10.5, 18.5], target: [1.5, 1.4, 1.0] },
  top: { label: 'Aerial Top', pos: [1.5, 25.0, 2.0], target: [1.5, 0.5, 1.0] },
  side: { label: 'Side View', pos: [1.5, 5.2, 20.0], target: [1.5, 1.4, 0.8] },
  condenser: { label: 'AWH Unit', pos: [-1.5, 3.6, 4.6], target: [-3.4, 1.5, -2.8] },
  tank: { label: 'Tank & Sump', pos: [2.8, 4.2, 4.8], target: [-0.2, 1.8, -2.8] },
  pump: { label: 'Pipes & Pumps', pos: [4.2, 3.6, 5.4], target: [1.8, 0.8, 0.4] },
  field: { label: 'Crop Plots', pos: [11.5, 6.2, 11.8], target: [5.4, 0.6, 2.0] },
};

export const TWIN_COMPONENT_SPECS: Record<TwinComponentId, ComponentSpecInfo> = {
  solar_array: {
    id: 'solar_array',
    name: 'Monocrystalline Solar PV Array',
    farmerName: 'Solar Power Panel',
    purpose: 'Converts sunlight into DC electricity to drive the water condenser, pump, and battery charger.',
    specs: '320 Wp · 24V Nominal · Adjustable Tilt 0°–60° · Cell Eff. 21.4%',
    getStatus: (s) => ({
      label: s.energy.solarPowerW > 40 ? 'Generating Power' : 'Low Sunlight',
      tone: s.energy.solarPowerW > 120 ? 'good' : s.energy.solarPowerW > 25 ? 'attention' : 'warning',
      readings: [
        { label: 'Solar Output', value: `${s.energy.solarPowerW} W` },
        { label: 'Panel Voltage', value: `${s.energy.solarVoltageV} V` },
        { label: 'Tilt Angle', value: `${s.energy.solarPanelTiltDeg}°` },
        { label: 'Irradiance', value: `${s.environment.solarIrradianceWm2} W/m²` },
      ],
    }),
  },
  battery_unit: {
    id: 'battery_unit',
    name: 'LiFePO4 Battery & MPPT Controller',
    farmerName: 'Power Storage Battery',
    purpose: 'Stores surplus solar energy for cloudy intervals, evening condensation, and emergency irrigation.',
    specs: '12V 100Ah (1200 Wh) LiFePO4 · Low-SOC Cutoff 15% · ESP32 Telemetry Bus',
    getStatus: (s) => ({
      label: s.energy.lowBatteryWarning ? 'Low Reserve' : s.energy.netPowerW >= 0 ? 'Charging' : 'Discharging',
      tone: s.energy.batterySocPct <= 20 ? 'warning' : 'good',
      readings: [
        { label: 'Battery Level', value: `${s.energy.batterySocPct}%` },
        { label: 'Bus Voltage', value: `${s.energy.batteryVoltageV} V` },
        { label: 'Net Flow', value: `${s.energy.netPowerW > 0 ? '+' : ''}${s.energy.netPowerW} W` },
        { label: 'Allocation', value: s.energy.powerAllocationMode.replace('_', ' ') },
      ],
    }),
  },
  awh_condenser: {
    id: 'awh_condenser',
    name: 'Peltier Atmospheric Water Condenser',
    farmerName: 'Air Water Collector',
    purpose: 'Draws humid ambient air across Peltier-cooled aluminum fins below the dew point to condense liquid water.',
    specs: '160W Thermoelectric Array · 125 m³/h Axial Intake · Food-Grade Drip Tray',
    getStatus: (s) => ({
      label: s.water.condensationActive ? 'Collecting Water' : 'Standby / Dry Air',
      tone: s.water.condensationActive ? 'good' : 'attention',
      readings: [
        { label: 'Collection Rate', value: `${s.water.condensationRateLph.toFixed(2)} L/h` },
        { label: 'Surface Temp', value: `${s.water.condenserSurfaceTempC}°C` },
        { label: 'Dew Point', value: `${s.water.dewPointC}°C` },
        { label: 'Power Draw', value: `${s.energy.condenserPowerW} W` },
      ],
    }),
  },
  storage_tank: {
    id: 'storage_tank',
    name: 'Insulated Water Storage Tanker',
    farmerName: 'Clean Water Tank',
    purpose: 'Buffers harvested atmospheric and rainwater with ultrasonic level monitoring and overflow protection.',
    specs: `Capacity ${120} L · HC-SR04 Ultrasonic Sensor · Inspection Sight Window`,
    getStatus: (s) => ({
      label:
        s.water.tankPercentage <= 15
          ? 'Low Reserve'
          : s.water.tankPercentage >= 96
          ? 'Tank Full'
          : 'Available',
      tone:
        s.water.tankPercentage <= 15
          ? 'critical'
          : s.water.tankPercentage >= 96
          ? 'attention'
          : 'good',
      readings: [
        { label: 'Stored Volume', value: `${s.water.tankVolumeL.toFixed(1)} / ${s.water.tankCapacityL} L` },
        { label: 'Fill Level', value: `${s.water.tankPercentage}%` },
        { label: 'Collected Today', value: `${s.water.waterCollectedTodayL.toFixed(2)} L` },
        { label: 'Used Today', value: `${s.water.irrigationConsumedTodayL.toFixed(2)} L` },
      ],
    }),
  },
  irrigation_pump: {
    id: 'irrigation_pump',
    name: 'DC Irrigation Pump & Drip Manifold',
    farmerName: 'Water Pump & Drip Pipes',
    purpose: 'Delivers measured water through low-loss drip lines directly to crop roots under safety interlocks.',
    specs: '85W Brushless DC Centrifugal Pump · 3.5 L/min Flow · YF-S201 Flow Sensor',
    getStatus: (s) => ({
      label: s.irrigation.safetyInterlockReason
        ? 'Safety Interlock Active'
        : s.irrigation.pumpConfirmed
        ? 'Irrigating Now'
        : 'Pump Off',
      tone: s.irrigation.safetyInterlockReason
        ? 'warning'
        : s.irrigation.pumpConfirmed
        ? 'good'
        : 'attention',
      readings: [
        { label: 'Pump State', value: s.irrigation.pumpConfirmed ? 'RUNNING' : 'IDLE' },
        { label: 'Flow Rate', value: `${s.irrigation.pumpConfirmed ? s.irrigation.pumpFlowRateLpm : 0} L/min` },
        { label: 'Mode', value: s.irrigation.mode.toUpperCase() },
        { label: 'Power Draw', value: `${s.energy.pumpPowerW} W` },
      ],
    }),
  },
  agricultural_field: {
    id: 'agricultural_field',
    name: 'Cultivated Plot & Soil Profile',
    farmerName: 'Crop Field & Soil',
    purpose: 'Demonstrates live soil-water retention, root-zone infiltration, and crop moisture response.',
    specs: 'Multi-Layer Soil Cross-Section · Capacitive Moisture Probe · Drip Emitters',
    getStatus: (s) => ({
      label:
        s.soil.moisturePct < s.irrigation.targetMoistureMin
          ? 'Needs Water'
          : 'Healthy Moisture',
      tone:
        s.soil.moisturePct < s.irrigation.targetMoistureMin - 8
          ? 'critical'
          : s.soil.moisturePct < s.irrigation.targetMoistureMin
          ? 'warning'
          : 'good',
      readings: [
        { label: 'Soil Type', value: s.soil.soilType.toUpperCase() },
        { label: 'Soil Water', value: `${s.soil.moisturePct.toFixed(1)}%` },
        { label: 'Soil Temp', value: `${s.soil.temperatureC}°C` },
        { label: 'Infiltration', value: `${s.soil.infiltrationRateMmHr} mm/h` },
      ],
    }),
  },
};
