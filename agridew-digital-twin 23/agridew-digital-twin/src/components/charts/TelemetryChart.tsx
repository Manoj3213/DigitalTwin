import React, { useId, useState } from 'react';

export interface ChartSeries {
  key: string;
  label: string;
  unit: string;
  color: string;
  values: number[];
}

interface TelemetryChartProps {
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  labels: string[];
  series: ChartSeries[];
  height?: number;
}

export const TelemetryChart: React.FC<TelemetryChartProps> = ({
  title,
  subtitle,
  icon,
  labels,
  series,
  height = 230,
}) => {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const gradPrefix = useId().replace(/:/g, '');

  if (labels.length === 0 || series.length === 0) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-xl p-5">
        <h3 className="font-display text-sm font-semibold text-stone-900 dark:text-slate-100">
          {title}
        </h3>
        <p className="text-xs text-stone-500 dark:text-slate-400 mt-4">
          No telemetry points recorded for this interval yet.
        </p>
      </div>
    );
  }

  const allValues = series.flatMap((s) => s.values);
  const rawMin = Math.min(...allValues);
  const rawMax = Math.max(...allValues);
  const pad = Math.max(2, (rawMax - rawMin) * 0.16);
  const yMin = Math.floor(Math.max(0, rawMin - pad));
  const yMax = Math.ceil(rawMax + pad);
  const ySpan = Math.max(1, yMax - yMin);

  const svgW = 640;
  const svgH = height;
  const padL = 46;
  const padR = 16;
  const padT = 18;
  const padB = 28;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;
  const baseLineY = padT + plotH;

  const getX = (i: number) =>
    labels.length === 1 ? padL + plotW / 2 : padL + (i / (labels.length - 1)) * plotW;
  const getY = (v: number) => padT + plotH - ((v - yMin) / ySpan) * plotH;

  return (
    <div className="bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-xl p-5">
      <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
        <div className="flex items-start gap-2.5">
          {icon && (
            <div className="p-1.5 rounded-lg bg-stone-100 dark:bg-slate-800 text-stone-700 dark:text-slate-200 shrink-0 mt-0.5">
              {icon}
            </div>
          )}
          <div>
            <h3 className="font-display text-sm font-semibold text-stone-900 dark:text-slate-100">
              {title}
            </h3>
            {subtitle && (
              <p className="text-xs text-stone-500 dark:text-slate-400 mt-0.5">
                {subtitle}
              </p>
            )}
          </div>
        </div>

        {/* Live Legend with Latest Values */}
        <div className="flex flex-wrap items-center gap-3 text-xs">
          {series.map((s) => {
            const latestVal = s.values[s.values.length - 1];
            return (
              <span
                key={s.key}
                className="inline-flex items-center gap-1.5 text-stone-700 dark:text-slate-300 font-mono tabular-nums"
              >
                <span
                  className="w-2.5 h-2.5 rounded-xs shrink-0"
                  style={{ backgroundColor: s.color }}
                />
                <span className="font-sans">{s.label}:</span>
                <span className="font-semibold text-stone-900 dark:text-white">
                  {latestVal !== undefined ? latestVal.toFixed(1) : '—'} {s.unit}
                </span>
              </span>
            );
          })}
        </div>
      </div>

      <div className="relative w-full">
        <svg
          viewBox={`0 0 ${svgW} ${svgH}`}
          className="w-full h-auto overflow-visible"
          onMouseLeave={() => setHoverIdx(null)}
        >
          <defs>
            {series.map((s) => (
              <linearGradient
                key={`grad_${s.key}`}
                id={`${gradPrefix}_${s.key}`}
                x1="0"
                y1="0"
                x2="0"
                y2="1"
              >
                <stop offset="0%" stopColor={s.color} stopOpacity="0.22" />
                <stop offset="100%" stopColor={s.color} stopOpacity="0.01" />
              </linearGradient>
            ))}
          </defs>

          {/* Horizontal grid lines */}
          {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
            const val = yMin + frac * ySpan;
            const y = getY(val);
            return (
              <g key={frac}>
                <line
                  x1={padL}
                  y1={y}
                  x2={svgW - padR}
                  y2={y}
                  stroke="currentColor"
                  className="text-stone-200 dark:text-slate-800"
                  strokeDasharray="3 3"
                />
                <text
                  x={padL - 8}
                  y={y + 3}
                  textAnchor="end"
                  className="fill-stone-400 dark:fill-slate-500 text-[10px] font-mono"
                >
                  {Math.round(val)}
                </text>
              </g>
            );
          })}

          {/* X axis labels */}
          {labels.map((lbl, idx) => {
            if (
              labels.length > 8 &&
              idx % Math.ceil(labels.length / 6) !== 0 &&
              idx !== labels.length - 1
            ) {
              return null;
            }
            return (
              <text
                key={`${lbl}_${idx}`}
                x={getX(idx)}
                y={svgH - 6}
                textAnchor="middle"
                className="fill-stone-400 dark:fill-slate-500 text-[10px] font-mono"
              >
                {lbl}
              </text>
            );
          })}

          {/* Area Fills + Polylines + Live Endpoint Markers */}
          {series.map((s) => {
            const coords = s.values.map((v, i) => ({ x: getX(i), y: getY(v) }));
            const pts = coords.map((p) => `${p.x},${p.y}`).join(' ');
            const first = coords[0];
            const last = coords[coords.length - 1];
            const areaPath =
              coords.length > 1
                ? `M ${first.x},${baseLineY} L ${coords
                    .map((p) => `${p.x},${p.y}`)
                    .join(' L ')} L ${last.x},${baseLineY} Z`
                : '';

            return (
              <g key={s.key}>
                {areaPath && (
                  <path d={areaPath} fill={`url(#${gradPrefix}_${s.key})`} />
                )}
                <polyline
                  fill="none"
                  stroke={s.color}
                  strokeWidth="2.4"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  points={pts}
                />
                {/* Live Latest Point Marker */}
                {last && (
                  <circle
                    cx={last.x}
                    cy={last.y}
                    r="3.5"
                    fill={s.color}
                    stroke="#ffffff"
                    strokeWidth="1.5"
                  />
                )}
                {hoverIdx !== null && s.values[hoverIdx] !== undefined && (
                  <circle
                    cx={getX(hoverIdx)}
                    cy={getY(s.values[hoverIdx])}
                    r="4.5"
                    fill={s.color}
                    stroke="#ffffff"
                    strokeWidth="1.8"
                  />
                )}
              </g>
            );
          })}

          {/* Hover vertical guide */}
          {hoverIdx !== null && (
            <line
              x1={getX(hoverIdx)}
              y1={padT}
              x2={getX(hoverIdx)}
              y2={baseLineY}
              stroke="currentColor"
              className="text-stone-400 dark:text-slate-500"
              strokeWidth="1"
              strokeDasharray="2 2"
            />
          )}

          {/* Invisible hit columns */}
          {labels.map((_lbl, idx) => {
            const colW = plotW / Math.max(1, labels.length);
            return (
              <rect
                key={`hit_${idx}`}
                x={getX(idx) - colW / 2}
                y={padT}
                width={colW}
                height={plotH}
                fill="transparent"
                onMouseEnter={() => setHoverIdx(idx)}
              />
            );
          })}
        </svg>

        {/* Readout strip */}
        <div className="mt-2 min-h-[20px] flex flex-wrap items-center gap-4 text-xs text-stone-600 dark:text-slate-300 font-mono tabular-nums">
          {hoverIdx !== null ? (
            <>
              <span className="font-semibold text-stone-900 dark:text-white">
                {labels[hoverIdx]}
              </span>
              {series.map((s) => (
                <span key={s.key}>
                  {s.label}: {s.values[hoverIdx]?.toFixed(2)} {s.unit}
                </span>
              ))}
            </>
          ) : (
            <span className="text-stone-400 dark:text-slate-500 font-sans">
              Streaming live telemetry · Hover points to inspect readings
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
