import React from 'react';
import type { CropId } from '../../../shared/types';

export const CropIllustration: React.FC<{ cropId: CropId; className?: string }> = ({
  cropId,
  className = 'w-12 h-12',
}) => {
  const palettes: Record<CropId, { primary: string; secondary: string; bg: string }> = {
    paddy: { primary: '#15803d', secondary: '#eab308', bg: '#f0fdf4' },
    groundnut: { primary: '#166534', secondary: '#b45309', bg: '#fefce8' },
    maize: { primary: '#15803d', secondary: '#f59e0b', bg: '#f7fee7' },
    millets: { primary: '#3f6212', secondary: '#a16207', bg: '#fefce8' },
    pulses: { primary: '#166534', secondary: '#65a30d', bg: '#f0fdf4' },
    cotton: { primary: '#14532d', secondary: '#e2e8f0', bg: '#f8fafc' },
    tomato: { primary: '#15803d', secondary: '#dc2626', bg: '#fef2f2' },
    chilli: { primary: '#166534', secondary: '#b91c1c', bg: '#fef2f2' },
    sunflower: { primary: '#15803d', secondary: '#eab308', bg: '#fefce8' },
  };
  const p = palettes[cropId];

  return (
    <div
      className={`rounded-lg border border-stone-200 dark:border-slate-700 flex items-center justify-center shrink-0 ${className}`}
      style={{ backgroundColor: p.bg }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 48 48" className="w-8 h-8">
        <path
          d="M10 38 C16 35, 32 35, 38 38"
          stroke="#78350f"
          strokeWidth="2.5"
          strokeLinecap="round"
          fill="none"
        />
        <path
          d="M24 36 L24 14"
          stroke={p.primary}
          strokeWidth="2.6"
          strokeLinecap="round"
        />
        <path
          d="M24 28 C18 27, 14 23, 13 18 C18 18, 22 21, 24 26 Z"
          fill={p.primary}
        />
        <path
          d="M24 24 C30 23, 34 19, 35 14 C30 14, 26 17, 24 22 Z"
          fill={p.primary}
          opacity="0.85"
        />
        {cropId === 'sunflower' || cropId === 'maize' || cropId === 'millets' ? (
          <circle cx="24" cy="13" r="5" fill={p.secondary} />
        ) : (
          <>
            <circle cx="20" cy="19" r="3.2" fill={p.secondary} />
            <circle cx="28" cy="16" r="2.8" fill={p.secondary} />
          </>
        )}
      </svg>
    </div>
  );
};
