interface Props {
  label: string;
  checked: boolean;
  onChange: () => void;
  disabled?: boolean;
}

/** One interactive target for the entire row, including its check mark. */
export function SettingsSwitch({ label, checked, onChange, disabled }: Props) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={onChange}
      disabled={disabled}
      className="w-full min-h-11 flex items-center justify-between gap-2 text-left text-sm text-gray-700 dark:text-gray-300 rounded-md disabled:cursor-not-allowed disabled:opacity-70"
    >
      {label}
      <span
        aria-hidden="true"
        className={`pointer-events-none w-11 h-11 rounded-md flex items-center justify-center shrink-0 transition-colors ${checked
          ? 'bg-[var(--accent-700)] shadow-sm'
          : 'bg-gray-200 dark:bg-gray-700/80 border border-gray-400 dark:border-gray-500'}`}
      >
        {checked && (
          <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
          </svg>
        )}
      </span>
    </button>
  );
}
