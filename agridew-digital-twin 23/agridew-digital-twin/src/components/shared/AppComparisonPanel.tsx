import React from 'react';
import { Check, Sparkles } from 'lucide-react';

export const AppComparisonPanel: React.FC = () => {
  const rows: Array<{
    feature: string;
    referenceApp: string;
    agriDewTwin: string;
  }> = [
    {
      feature: '3D Digital Twin & Camera Views',
      referenceApp: 'Solar, AWG, Tank, Pump & Field views + Labels, Flow Arrows, Wireframe',
      agriDewTwin: 'Full 360° rotatable farmstead, tool shed, weather mast, 72 instanced crops + Labels, Flow Particles, Wireframe',
    },
    {
      feature: 'Solar-to-Water Condensation Animation',
      referenceApp: 'Flowing arrows & pipeline stage tracker',
      agriDewTwin: 'Animated sunbeams hitting PV panels -> DC pulses -> air intake swirl -> chilled Peltier mist -> droplets filling tank',
    },
    {
      feature: 'Seasonal & Day/Night 3D Effects',
      referenceApp: 'Static lighting & weather inputs',
      agriDewTwin: 'Live Rainy (clouds + monsoon rain + wet ground), Winter (morning mist + frost), Summer (sunbeams + heat shimmer) & Night floodlights',
    },
    {
      feature: 'Field Rainwater Recovery & Drone',
      referenceApp: 'Single tank-to-field pipe flow',
      agriDewTwin: 'Bidirectional: Field drainage sump + pump returning rainwater to tank + figure-8 scanning agricultural drone',
    },
    {
      feature: 'Seep Water Quantity & Analytics',
      referenceApp: 'AWH Yield & Soil/Tank charts + CSV export',
      agriDewTwin: 'Live 1s Seep Water Meter (Water Produced vs Used vs Soil Seepage) + 24h What-If Simulator + gradient area charts',
    },
    {
      feature: 'AI Soil Vision & Crop Suitability',
      referenceApp: 'Camera/Photo soil upload + arc moisture gauge + N-P-K/pH & region',
      agriDewTwin: 'Live Camera + Upload + 6 Soil Refs + Arc Moisture Gauge + Saved History + N-P-K/pH & 9-crop ranking + PyTorch pipeline',
    },
    {
      feature: 'Farmer Experience & Voice UI',
      referenceApp: 'Farmer Mode + English/Telugu + Web Speech Voice Status',
      agriDewTwin: 'Farmer portrait hero interface + English/Telugu + Speak Status & Voice Commands + 8-step Guided Demo',
    },
  ];

  return (
    <section className="bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-emerald-800 dark:text-emerald-400" />
          <div>
            <h3 className="font-display text-base font-semibold text-stone-900 dark:text-white">
              Feature Parity & Digital Twin Comparison
            </h3>
            <p className="text-xs text-stone-500 dark:text-slate-400">
              All capabilities from the reference smart irrigation portal integrated alongside advanced 3D & seepage physics
            </p>
          </div>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-stone-200 dark:border-slate-800 text-stone-500 dark:text-slate-400">
              <th className="text-left py-2.5 pr-4 font-medium">Capability</th>
              <th className="text-left py-2.5 pr-4 font-medium">Reference Portal</th>
              <th className="text-left py-2.5 font-medium text-emerald-900 dark:text-emerald-300">
                AgriDew Twin (Unified)
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100 dark:divide-slate-800">
            {rows.map((r) => (
              <tr key={r.feature} className="align-top">
                <td className="py-2.5 pr-4 font-medium text-stone-900 dark:text-white whitespace-nowrap">
                  {r.feature}
                </td>
                <td className="py-2.5 pr-4 text-stone-600 dark:text-slate-300">
                  {r.referenceApp}
                </td>
                <td className="py-2.5 text-emerald-900 dark:text-emerald-200 font-medium">
                  <span className="inline-flex items-start gap-1.5">
                    <Check className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
                    <span>{r.agriDewTwin}</span>
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
};
