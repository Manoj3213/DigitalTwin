import React from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  WifiOff,
} from 'lucide-react';
import type { AlertSeverity } from '../../../shared/types';

interface StatusBadgeProps {
  severity: AlertSeverity;
  label: string;
}

const STYLES: Record<
  AlertSeverity,
  { text: string; icon: React.ComponentType<{ className?: string }> }
> = {
  good: {
    text: 'text-emerald-800 dark:text-emerald-300',
    icon: CheckCircle2,
  },
  attention: {
    text: 'text-amber-800 dark:text-amber-300',
    icon: AlertCircle,
  },
  warning: {
    text: 'text-orange-800 dark:text-orange-300',
    icon: AlertTriangle,
  },
  critical: {
    text: 'text-red-800 dark:text-red-300',
    icon: AlertTriangle,
  },
  offline: {
    text: 'text-stone-600 dark:text-slate-400',
    icon: WifiOff,
  },
};

export const StatusIndicator: React.FC<StatusBadgeProps> = ({ severity, label }) => {
  const cfg = STYLES[severity];
  const Icon = cfg.icon;
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${cfg.text}`}>
      <Icon className="w-3.5 h-3.5 shrink-0" />
      <span>{label}</span>
    </span>
  );
};
