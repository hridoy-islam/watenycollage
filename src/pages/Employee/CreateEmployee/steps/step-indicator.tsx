import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';

interface StepIndicatorProps {
  steps: { id: number; label: string }[];
  currentStep: number;
  completedSteps: number[];
  onStepClick: (stepId: number) => void;
}

/** A step can be opened once it, or the step before it, has been completed. */
export function StepIndicator({
  steps,
  currentStep,
  completedSteps,
  onStepClick
}: StepIndicatorProps) {
  return (
    <div className="mb-6 w-full overflow-x-auto">
      <ol className="flex min-w-[560px] items-center">
        {steps.map((step, index) => {
          const isActive = currentStep === step.id;
          const isCompleted = completedSteps.includes(step.id);
          const isReachable =
            isCompleted || step.id === 1 || completedSteps.includes(step.id - 1);

          return (
            <li
              key={step.id}
              className={cn('flex items-center', index < steps.length - 1 && 'flex-1')}
            >
              <button
                type="button"
                disabled={!isReachable}
                onClick={() => onStepClick(step.id)}
                className="flex items-center gap-2 disabled:cursor-not-allowed"
              >
                <span
                  className={cn(
                    'flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-semibold transition-colors',
                    isActive
                      ? 'bg-medicareLink text-white shadow'
                      : isCompleted
                        ? 'bg-medicareLink/80 text-white'
                        : 'border-2 border-gray-300 bg-white text-black'
                  )}
                >
                  {isCompleted && !isActive ? (
                    <Check className="h-4 w-4" />
                  ) : (
                    step.id
                  )}
                </span>
                <span
                  className={cn(
                    'whitespace-nowrap text-sm font-medium',
                    isActive ? 'text-medicareLink' : 'text-black'
                  )}
                >
                  {step.label}
                </span>
              </button>
              {index < steps.length - 1 && (
                <div
                  className={cn(
                    'mx-3 h-0.5 flex-1 rounded-full',
                    isCompleted ? 'bg-medicareLink' : 'bg-gray-200'
                  )}
                />
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
