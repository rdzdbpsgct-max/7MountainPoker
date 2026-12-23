import { useState, useRef, useCallback, useEffect } from 'react';
import { useRefSync } from '../hooks/useRefSync';
import { useTranslation } from '../i18n';

interface Props {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  snap?: (raw: number, prev: number, step: number) => number;
  inputClassName?: string;
  label?: string;
  inputId?: string | undefined;
  errorId?: string | undefined;
}

export function NumberStepper({
  value,
  onChange,
  min = 0,
  max = Infinity,
  step = 1,
  snap,
  inputClassName = 'w-20',
  label,
  inputId,
  errorId,
}: Props) {
  const { t } = useTranslation();
  const [localValue, setLocalValue] = useState(String(value));
  const [prevValue, setPrevValue] = useState(value);
  // Sync local input text when the controlled value changes (render-phase adjustment)
  if (prevValue !== value) {
    setPrevValue(value);
    setLocalValue(String(value));
  }
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clamp = useCallback(
    (v: number) => Math.max(min, Math.min(max, v)),
    [min, max],
  );

  const increment = useCallback(() => {
    const next = clamp(value + step);
    const result = snap ? snap(next, value, step) : next;
    onChange(clamp(result));
  }, [value, step, clamp, snap, onChange]);

  const decrement = useCallback(() => {
    const next = clamp(value - step);
    const result = snap ? snap(next, value, step) : next;
    onChange(clamp(result));
  }, [value, step, clamp, snap, onChange]);

  const stopHold = useCallback(function endRepeat() {
    window.removeEventListener('pointerup', endRepeat);
    window.removeEventListener('blur', endRepeat);
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    if (intervalRef.current) clearInterval(intervalRef.current);
    timeoutRef.current = null;
    intervalRef.current = null;
  }, []);

  // Keep the latest controlled value and callback while the pointer is held.
  const actions = useRefSync({ increment, decrement });
  const startHold = (direction: 'increment' | 'decrement') => {
    stopHold();
    window.addEventListener('pointerup', stopHold);
    window.addEventListener('blur', stopHold);
    const repeat = () => actions.current[direction]();
    repeat();
    timeoutRef.current = setTimeout(() => {
      intervalRef.current = setInterval(repeat, 100);
    }, 400);
  };

  useEffect(() => stopHold, [stopHold]);

  const handleBlur = () => {
    if (localValue === String(value)) return;
    const n = Number(localValue);
    if (Number.isFinite(n)) {
      const next = clamp(n);
      setLocalValue(String(next));
      if (next !== value) onChange(next);
    } else {
      setLocalValue(String(value));
    }
  };

  const btnBase =
    'w-11 h-11 flex items-center justify-center rounded-lg text-sm font-bold transition-all duration-150 select-none shrink-0 touch-manipulation ' +
    'bg-gray-200 dark:bg-gray-700/80 hover:bg-gray-300 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white border border-gray-300 dark:border-gray-600/50 ' +
    'active:scale-[0.93] disabled:opacity-30 disabled:pointer-events-none';

  return (
    <div className="inline-flex items-center gap-1">
      <button
        type="button"
        className={btnBase}
        disabled={value <= min}
        onPointerDown={() => startHold('decrement')}
        onClick={(event) => { if (event.detail === 0) decrement(); }}
        onPointerUp={stopHold}
        onPointerLeave={stopHold}
        onPointerCancel={stopHold}
        onContextMenu={(e) => e.preventDefault()}
        tabIndex={0}
        aria-label={t('accessibility.decrease')}
      >
        −
      </button>
      <input
        type="number"
        inputMode={step < 1 ? 'decimal' : 'numeric'}
        value={localValue}
        onChange={(e) => setLocalValue(e.target.value)}
        onBlur={handleBlur}
        id={inputId}
        aria-label={label}
        aria-invalid={errorId ? true : undefined}
        aria-describedby={errorId}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur();
        }}
        min={min}
        max={max === Infinity ? undefined : max}
        step={step}
        className={`${inputClassName} min-h-11 px-2 py-1.5 bg-white dark:bg-gray-800/80 border border-gray-300 dark:border-gray-700/60 rounded-lg text-gray-900 dark:text-white text-sm text-center focus:outline-none focus:border-[var(--accent-500)] focus:ring-2 focus:ring-[var(--accent-ring)] transition-all duration-200`}
      />
      <button
        type="button"
        className={btnBase}
        disabled={value >= max}
        onPointerDown={() => startHold('increment')}
        onClick={(event) => { if (event.detail === 0) increment(); }}
        onPointerUp={stopHold}
        onPointerLeave={stopHold}
        onPointerCancel={stopHold}
        onContextMenu={(e) => e.preventDefault()}
        tabIndex={0}
        aria-label={t('accessibility.increase')}
      >
        +
      </button>
    </div>
  );
}
