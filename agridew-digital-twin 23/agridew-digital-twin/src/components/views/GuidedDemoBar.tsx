import React from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Play,
  RotateCcw,
  X,
} from 'lucide-react';
import { GUIDED_DEMO_STEPS } from '../../../shared/domainData';
import type { NavigationSection } from '../../../shared/types';

interface GuidedDemoBarProps {
  stepIndex: number;
  onChangeStep: (idx: number) => void;
  onExecuteStepAction: (stepId: number, targetSection: NavigationSection) => void;
  onRestart: () => void;
  onExit: () => void;
}

export const GuidedDemoBar: React.FC<GuidedDemoBarProps> = ({
  stepIndex,
  onChangeStep,
  onExecuteStepAction,
  onRestart,
  onExit,
}) => {
  const step = GUIDED_DEMO_STEPS[stepIndex] ?? GUIDED_DEMO_STEPS[0];

  return (
    <div className="bg-emerald-950 text-white border border-emerald-800 rounded-xl p-4 mb-6 shadow-sm">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1 max-w-3xl">
          <div className="flex items-center gap-2 text-xs text-emerald-200 font-mono tabular-nums">
            <span>
              Guided Evaluation Step {step.id} of {GUIDED_DEMO_STEPS.length}
            </span>
            <span aria-hidden="true">·</span>
            <span>{step.subtitle}</span>
          </div>
          <h3 className="font-display text-base font-semibold text-white">
            {step.title}
          </h3>
          <p className="text-xs text-emerald-100 leading-relaxed">
            {step.explanation}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onExecuteStepAction(step.id, step.targetSection)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white text-emerald-950 hover:bg-emerald-50 text-xs font-semibold whitespace-nowrap shrink-0"
          >
            <Play className="w-3.5 h-3.5" />
            <span>{step.recommendedActionLabel}</span>
          </button>

          <button
            type="button"
            onClick={() => onChangeStep(Math.max(0, stepIndex - 1))}
            disabled={stepIndex === 0}
            className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg border border-emerald-700 hover:bg-emerald-900 disabled:opacity-40 text-xs font-medium whitespace-nowrap"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span>Prev</span>
          </button>

          <button
            type="button"
            onClick={() =>
              onChangeStep(Math.min(GUIDED_DEMO_STEPS.length - 1, stepIndex + 1))
            }
            disabled={stepIndex === GUIDED_DEMO_STEPS.length - 1}
            className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg border border-emerald-700 hover:bg-emerald-900 disabled:opacity-40 text-xs font-medium whitespace-nowrap"
          >
            <span>Next</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={onRestart}
            className="p-2 rounded-lg border border-emerald-700 hover:bg-emerald-900 text-emerald-100"
            title="Restart demonstration"
            aria-label="Restart demonstration"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={onExit}
            className="p-2 rounded-lg border border-emerald-700 hover:bg-emerald-900 text-emerald-100"
            title="Exit demonstration"
            aria-label="Exit demonstration"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
