import { useContext } from 'react';
import { useTranslation } from '../i18n';
import { getCached } from '../domain/storage';
import { NightLaunch } from '../hooks/nightLaunch';
import { AppIcon } from './AppIcon';

export function NightLaunchButtons() {
  const { t } = useTranslation();
  const open = useContext(NightLaunch);
  const saved = getCached('night');
  if (!open) return null;
  return <div className="grid grid-cols-2 gap-2 text-sm sm:text-base">
    <button className="desk-btn inline-flex gap-2 items-center justify-center" type="button" onClick={() => open('instant')} data-testid="night-instant">
      <AppIcon name="clock" size={18}/>{t(saved?.game || saved?.clock?.timer?.status === 'running' ? 'night.continue' : 'night.instant')}
    </button>
    <button className="btn-primary min-h-11 rounded-xl py-1 px-2 inline-flex flex-wrap items-center justify-center gap-x-2" type="button" onClick={() => open('open')} data-testid="night-open">
      <AppIcon name="trophy" size={18}/><span>{t(saved?.game ? 'night.resume' : 'night.entry')}<small className="block font-medium">{t('night.free')}</small></span>
    </button>
  </div>;
}
