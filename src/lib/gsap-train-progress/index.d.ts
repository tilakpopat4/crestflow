export interface GsapTrainProgressOptions {
  totalSteps?: number;
  startAtFirstStation?: boolean;
  enterFromLeft?: boolean;
  container?: HTMLElement;
  dashboardElement?: HTMLElement | null;
  onStepChange?: (step: number, totalSteps: number) => void;
  onFinished?: () => Promise<void> | void;
  onDashboardReady?: () => void;
}

export declare class GsapTrainProgress {
  constructor(options?: GsapTrainProgressOptions);
  completeStep(): number;
  goToStep(completedSteps: number): void;
  reset(): void;
  destroy(): void;
}

export declare function createGsapTrainProgress(
  options?: GsapTrainProgressOptions,
): GsapTrainProgress;
