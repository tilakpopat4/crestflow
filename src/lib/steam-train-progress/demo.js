import { createSteamTrainProgress } from './index.js';

const STEP_LABELS = [
  'Ready at departure station',
  'Identity configured',
  'First client saved',
  'Payout method linked',
  'All stations cleared — departing',
];

const completeBtn = document.getElementById('complete-btn');
const resetBtn = document.getElementById('reset-btn');
const dashResetBtn = document.getElementById('dash-reset-btn');
const onboardingPanel = document.getElementById('onboarding-panel');
const dashboardEl = document.getElementById('demo-dashboard');
const stepReadout = document.getElementById('step-readout');
const modeReadout = document.getElementById('mode-readout');
const asyncToggle = document.getElementById('async-delay-toggle');
const dashStepsVal = document.getElementById('dash-steps-val');
const underCanvasBtn = document.getElementById('under-canvas-btn');
const underCountEl = document.getElementById('under-count');

let underClicks = 0;

if (modeReadout && typeof window.matchMedia === 'function') {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  modeReadout.textContent = reduced ? 'Reduced Motion Fallback' : 'Three.js Orthographic';
}

function updateStepUi(step, total) {
  if (stepReadout) {
    const label = STEP_LABELS[step] || `Station ${step}`;
    stepReadout.textContent = `Step ${step} of ${total} — ${label}`;
  }
  if (completeBtn) {
    completeBtn.disabled = step >= total;
  }
  if (dashStepsVal) {
    dashStepsVal.textContent = `${step} / ${total}`;
  }
}

const trainProgress = createSteamTrainProgress({
  totalSteps: 4,
  dashboardElement: dashboardEl,
  onStepChange: (step, total) => {
    updateStepUi(step, total);
  },
  onFinished: () => {
    const delayMs = asyncToggle && asyncToggle.checked ? 2200 : 80;
    return new Promise((resolve) => {
      setTimeout(() => {
        if (onboardingPanel) onboardingPanel.hidden = true;
        resolve();
      }, delayMs);
    });
  },
});

if (completeBtn) {
  completeBtn.addEventListener('click', () => {
    trainProgress.completeStep();
  });
}

function handleReset() {
  if (dashboardEl) dashboardEl.hidden = true;
  if (onboardingPanel) onboardingPanel.hidden = false;
  trainProgress.reset();
}

if (resetBtn) resetBtn.addEventListener('click', handleReset);
if (dashResetBtn) dashResetBtn.addEventListener('click', handleReset);

if (underCanvasBtn && underCountEl) {
  underCanvasBtn.addEventListener('click', () => {
    underClicks += 1;
    underCountEl.textContent = String(underClicks);
  });
}

// Allow synchronized side-by-side comparison page to trigger Complete / Reset on same origin.
window.addEventListener('message', (ev) => {
  if (ev.origin !== window.location.origin) return;
  if (ev.data === 'train:complete') trainProgress.completeStep();
  else if (ev.data === 'train:reset') handleReset();
  else if (ev.data === 'train:delay-on' && asyncToggle) asyncToggle.checked = true;
  else if (ev.data === 'train:delay-off' && asyncToggle) asyncToggle.checked = false;
});
