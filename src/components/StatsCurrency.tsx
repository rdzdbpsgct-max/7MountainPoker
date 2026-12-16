import { CURRENCY_SYMBOLS, parseCurrency, type Currency } from '../domain/types';
import { useTranslation } from '../i18n';

interface Props {
  options: Currency[];
  currency: Currency;
  onChange: (value: Currency) => void;
}

export function StatsCurrency({ options, currency, onChange }: Props) {
  const { t } = useTranslation();
  if (options.length < 2) return null;
  return (
    <label className="flex items-center justify-between gap-3 text-sm text-gray-800 dark:text-gray-100">
      {t('quality.currency')}
      <select value={currency} onChange={event => onChange(parseCurrency(event.target.value))}
        data-testid="stats-currency" className="min-h-11 rounded-lg border px-3 text-base bg-white dark:bg-gray-800 border-gray-300 dark:border-gray-600">
        {options.map(code => <option key={code} value={code}>{code} · {CURRENCY_SYMBOLS[code]}</option>)}
      </select>
    </label>
  );
}
