import { useState, useEffect, useCallback, useRef } from 'react';
import { useDialogA11y } from '../hooks/useDialogA11y';
import { useTranslation, type TranslationKey } from '../i18n';
import { markTourCompleted } from '../domain/configPersistence';

interface TourStep {
  target: string; // data-tour attribute value
  titleKey: TranslationKey;
  descriptionKey: TranslationKey;
}

// Every target must be visible on the setup start screen (tab "Basis" + header).
// Steps whose target is not rendered are skipped instead of pointing into nothing.
const TOUR_STEPS: TourStep[] = [
  { target: 'presets', titleKey: 'tour.step1.title', descriptionKey: 'tour.step1.desc' },
  { target: 'setup-tabs', titleKey: 'tour.step2.title', descriptionKey: 'tour.step2.desc' },
  { target: 'templates', titleKey: 'tour.step3.title', descriptionKey: 'tour.step3.desc' },
  { target: 'leagues', titleKey: 'tour.step4.title', descriptionKey: 'tour.step4.desc' },
  { target: 'backup', titleKey: 'tour.step5.title', descriptionKey: 'tour.step5.desc' },
];

interface Props {
  onComplete: () => void;
}

// Compact headers move the last three actions into the More menu.
function tourTarget(target: string) {
  const element = document.querySelector(`[data-tour="${target}"]`) ??
    (['templates', 'leagues', 'backup'].includes(target) ? document.querySelector('[data-header-menu]') : null);
  if (!element) return null;
  const rect = element.getBoundingClientRect();
  return rect.width && rect.height && getComputedStyle(element).visibility === 'visible' ? element : null;
}

interface LayoutResult {
  rect: { top: number; left: number; width: number; height: number };
  tooltip: { top: number; left: number; arrowSide: 'top' | 'bottom' };
  arrowLeft: number;
}

/** Measure a target element and compute spotlight + tooltip positions. Pure function, no side effects. */
function computeLayout(target: string, tooltipH: number): LayoutResult | null {
  const el = tourTarget(target);
  if (!el) return null;

  const r = el.getBoundingClientRect();
  const padding = 16;
  const spaceBelow = window.innerHeight - r.bottom;

  const below = spaceBelow > tooltipH + padding || spaceBelow > r.top;
  const preferred = below ? r.bottom + padding : r.top - tooltipH - padding;
  const tooltipTop = Math.max(padding, Math.min(preferred, window.innerHeight - tooltipH - padding));
  const tooltipWidth = Math.min(320, window.innerWidth - padding * 2);
  const tooltipLeft = Math.max(padding, Math.min(r.left + (r.width - tooltipWidth) / 2, window.innerWidth - tooltipWidth - padding));

  return {
    rect: { top: r.top, left: r.left, width: r.width, height: r.height },
    tooltip: { top: tooltipTop, left: tooltipLeft, arrowSide: below ? 'top' as const : 'bottom' as const },
    arrowLeft: Math.min(Math.max(r.left + r.width / 2 - tooltipLeft, 24), tooltipWidth - 24),
  };
}

export function OnboardingTour({ onComplete }: Props) {
  const { t } = useTranslation();
  const [step, setStep] = useState(0);
  const [layout, setLayout] = useState<LayoutResult | null>(null);
  const rafRef = useRef(0);

  const [steps] = useState(() =>
    TOUR_STEPS.filter((s) => typeof document === 'undefined' || tourTarget(s.target) !== null),
  );
  const currentStep = steps[step];

  const handleSkip = useCallback(() => {
    markTourCompleted();
    onComplete();
  }, [onComplete]);
  const dialogRef = useDialogA11y(handleSkip, { step: currentStep?.target });

  // Recompute layout using requestAnimationFrame for accurate positioning
  const updateLayout = useCallback(() => {
    if (!currentStep) return;
    const result = computeLayout(currentStep.target, dialogRef.current?.offsetHeight ?? 160);
    setLayout(result);
  }, [currentStep, dialogRef]);

  // Scroll target into view on step change, then recompute layout after scroll settles
  useEffect(() => {
    if (!currentStep) return;

    const el = tourTarget(currentStep.target);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }

    // Recompute layout repeatedly until scroll settles (smooth scroll takes ~300-500ms)
    let frameCount = 0;
    const maxFrames = 30; // ~500ms at 60fps
    const pollLayout = () => {
      updateLayout();
      frameCount++;
      if (frameCount < maxFrames) {
        rafRef.current = requestAnimationFrame(pollLayout);
      }
    };
    // Start polling after a small delay to let scroll begin
    const timeoutId = setTimeout(() => {
      rafRef.current = requestAnimationFrame(pollLayout);
    }, 50);

    return () => {
      clearTimeout(timeoutId);
      cancelAnimationFrame(rafRef.current);
    };
  }, [currentStep, updateLayout]);

  // Also re-measure on resize and scroll
  useEffect(() => {
    const handleReposition = () => updateLayout();
    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true); // capture phase for nested scrolls
    return () => {
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
    };
  }, [updateLayout]);

  const handleNext = useCallback(() => {
    if (step < steps.length - 1) {
      setStep(s => s + 1);
    } else {
      markTourCompleted();
      onComplete();
    }
  }, [step, steps.length, onComplete]);

  // Keyboard: Escape to skip, Enter/Right for next, Left for prev
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || (e.key === 'Enter' && e.target instanceof HTMLButtonElement)) return;
      if (e.key === 'ArrowRight' || e.key === 'Enter') { handleNext(); return; }
      if (e.key === 'ArrowLeft' && step > 0) { setStep(s => s - 1); }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [handleNext, step]);

  if (!currentStep) {
    if (steps.length === 0) queueMicrotask(onComplete);
    return null;
  }

  // Spotlight cutout using box-shadow
  const spotlightStyle: React.CSSProperties = layout ? {
    position: 'fixed',
    top: layout.rect.top - 8,
    left: layout.rect.left - 8,
    width: layout.rect.width + 16,
    height: layout.rect.height + 16,
    borderRadius: '12px',
    boxShadow: '0 0 0 9999px rgba(0,0,0,0.65)',
    zIndex: 9998,
    pointerEvents: 'none',
    transition: 'all 0.3s ease',
  } : {
    position: 'fixed',
    top: '50%',
    left: '50%',
    width: 0,
    height: 0,
    boxShadow: '0 0 0 9999px rgba(0,0,0,0.65)',
    zIndex: 9998,
    pointerEvents: 'none',
  };

  return (
    <>
      {/* Overlay that blocks interaction except on the spotlight area */}
      <div
        className="fixed inset-0 z-[9997]"
        onClick={handleNext}
        aria-hidden="true"
      />

      {/* Spotlight cutout */}
      <div style={spotlightStyle} />

      {/* Tooltip */}
      <div
        ref={dialogRef}
        className="fixed z-[9999] w-80 max-w-[calc(100%-2rem)] max-h-[calc(100dvh-2rem)] overflow-y-auto bg-white dark:bg-gray-800 rounded-xl shadow-2xl border border-gray-200 dark:border-gray-700/60 p-5 animate-fade-in"
        style={{ top: layout?.tooltip.top ?? (window.innerHeight / 2 - 80), left: layout?.tooltip.left ?? Math.max(16, window.innerWidth / 2 - 160) }}
        role="dialog"
        aria-modal="true"
        aria-label={t(currentStep.titleKey)}
      >
        {/* Arrow — only show when layout is computed */}
        {layout && (
          <div
            className={`absolute w-3 h-3 bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700/60 rotate-45 ${
              layout.tooltip.arrowSide === 'top'
                ? 'top-0 border-l border-t'
                : 'bottom-0 border-r border-b'
            }`}
            style={{ left: layout.arrowLeft }}
          />
        )}

        {/* Step indicator */}
        <div className="flex items-center gap-1.5 mb-3">
          {steps.map((_, i) => (
            <div
              key={i}
              className={`h-1.5 rounded-full transition-all duration-300 ${
                i === step
                  ? 'w-6'
                  : i < step ? 'w-1.5 bg-gray-400 dark:bg-gray-500' : 'w-1.5 bg-gray-300 dark:bg-gray-600'
              }`}
              style={i === step ? { backgroundColor: 'var(--accent-500)' } : undefined}
            />
          ))}
          <span className="ml-auto text-xs text-gray-500 dark:text-gray-400">
            {step + 1}/{steps.length}
          </span>
        </div>

        {/* Content */}
        <h3 data-dialog-focus tabIndex={-1} className="text-sm font-bold text-gray-900 dark:text-white mb-1.5">
          {t(currentStep.titleKey)}
        </h3>
        <p className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed mb-4">
          {t(currentStep.descriptionKey)}
        </p>

        {/* Actions */}
        <div className="flex flex-wrap gap-1 items-center justify-between">
          <button
            onClick={handleSkip}
            className="min-h-11 text-xs text-gray-500 dark:text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
          >
            {t('tour.skip')}
          </button>
          <div className="flex gap-2">
            {step > 0 && (
              <button
                onClick={() => setStep(s => s - 1)}
                className="min-h-11 px-3 py-1.5 text-xs bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-600 dark:text-gray-300 rounded-lg transition-colors"
              >
                {t('tour.prev')}
              </button>
            )}
            <button
              onClick={handleNext}
              className="min-h-11 px-4 py-1.5 text-xs text-white rounded-lg font-medium transition-colors"
              style={{ backgroundColor: 'var(--accent-700)' }}
            >
              {step < steps.length - 1 ? t('tour.next') : t('tour.finish')}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
