import { useRef, useState } from 'react';
import type { DisplayBranding } from '../domain/types';
import {
  BRANDING_LOGO_EDGE,
  BRANDING_SPONSOR_MAX,
  BRANDING_TEXT_MAX,
  isValidLogoDataUrl,
} from '../domain/branding';
import { useTranslation } from '../i18n';

interface Props {
  branding: DisplayBranding | undefined;
  onChange: (branding: DisplayBranding | undefined) => void;
}

const INPUT_CLASS =
  'w-full px-3 py-2 min-h-11 text-sm bg-white dark:bg-gray-800/80 border border-gray-300 dark:border-gray-700/60 rounded-lg text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/25 transition-colors';

/** Scale an uploaded image down to a small data URL (WebP, PNG or JPEG fallback). */
async function fileToLogoDataUrl(file: File): Promise<string | null> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('image load failed'));
      img.src = url;
    });
    const w = img.naturalWidth || BRANDING_LOGO_EDGE;
    const h = img.naturalHeight || BRANDING_LOGO_EDGE;
    const scale = Math.min(1, BRANDING_LOGO_EDGE / Math.max(w, h));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(w * scale));
    canvas.height = Math.max(1, Math.round(h * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    for (const [type, quality] of [['image/webp', 0.85], ['image/png', undefined], ['image/jpeg', 0.8]] as const) {
      const data = canvas.toDataURL(type, quality);
      if (isValidLogoDataUrl(data)) return data;
    }
    return null;
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Club branding for the TV display: name, tagline, logo, sponsor slide, burn-in protection. */
export function BrandingEditor({ branding, onChange }: Props) {
  const { t } = useTranslation();
  const fileRef = useRef<HTMLInputElement>(null);
  const [logoError, setLogoError] = useState(false);
  const current = branding ?? {};

  const update = (patch: Partial<DisplayBranding>) => {
    const next: DisplayBranding = { ...current, ...patch };
    for (const key of Object.keys(next) as (keyof DisplayBranding)[]) {
      if (next[key] === undefined || next[key] === '') delete next[key];
    }
    onChange(Object.keys(next).length > 0 ? next : undefined);
  };

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setLogoError(false);
    const data = await fileToLogoDataUrl(file);
    if (data) update({ logoDataUrl: data });
    else setLogoError(true);
    if (fileRef.current) fileRef.current.value = '';
  };

  return (
    <div className="space-y-3" data-testid="branding-editor">
      <span className="block text-sm font-medium text-gray-700 dark:text-gray-300">{t('branding.title')}</span>
      <p className="text-xs text-gray-500 dark:text-gray-400">{t('branding.hint')}</p>

      <label className="block space-y-1">
        <span className="text-xs text-gray-600 dark:text-gray-400">{t('branding.clubName')}</span>
        <input
          type="text"
          className={INPUT_CLASS}
          value={current.clubName ?? ''}
          maxLength={BRANDING_TEXT_MAX}
          onChange={(e) => update({ clubName: e.target.value })}
          placeholder={t('branding.clubNamePlaceholder')}
          data-testid="branding-club"
        />
      </label>

      <label className="block space-y-1">
        <span className="text-xs text-gray-600 dark:text-gray-400">{t('branding.tagline')}</span>
        <input
          type="text"
          className={INPUT_CLASS}
          value={current.tagline ?? ''}
          maxLength={BRANDING_TEXT_MAX}
          onChange={(e) => update({ tagline: e.target.value })}
          placeholder={t('branding.taglinePlaceholder')}
        />
      </label>

      <label className="block space-y-1">
        <span className="text-xs text-gray-600 dark:text-gray-400">{t('branding.sponsorText')}</span>
        <textarea
          className={`${INPUT_CLASS} min-h-16 resize-y`}
          value={current.sponsorText ?? ''}
          maxLength={BRANDING_SPONSOR_MAX}
          rows={2}
          onChange={(e) => update({ sponsorText: e.target.value })}
          placeholder={t('branding.sponsorPlaceholder')}
          data-testid="branding-sponsor"
        />
      </label>

      <div className="space-y-1">
        <span className="block text-xs text-gray-600 dark:text-gray-400">{t('branding.logo')}</span>
        <div className="flex flex-wrap items-center gap-3">
          {current.logoDataUrl ? (
            <img src={current.logoDataUrl} alt={t('branding.logoPreview')} className="h-12 w-12 object-contain rounded-md bg-gray-900/80 p-1" />
          ) : (
            <div className="h-12 w-12 rounded-md border border-dashed border-gray-300 dark:border-gray-700 flex items-center justify-center text-gray-400 text-lg" aria-hidden="true">🃏</div>
          )}
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="min-h-11 px-3 rounded-lg text-sm font-medium border border-gray-300 dark:border-gray-700/60 text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 active:scale-[0.97] transition"
          >
            {current.logoDataUrl ? t('branding.logoReplace') : t('branding.logoUpload')}
          </button>
          {current.logoDataUrl && (
            <button
              type="button"
              onClick={() => update({ logoDataUrl: undefined })}
              className="min-h-11 px-3 rounded-lg text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 transition"
            >
              {t('branding.logoRemove')}
            </button>
          )}
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/svg+xml"
            className="hidden"
            onChange={(e) => { void handleFile(e.target.files?.[0]); }}
            data-testid="branding-logo-input"
          />
        </div>
        {logoError && <p role="alert" className="text-xs text-red-600 dark:text-red-400">{t('branding.logoError')}</p>}
      </div>

      <label className="flex items-start justify-between gap-3 cursor-pointer">
        <span className="text-sm text-gray-700 dark:text-gray-300">
          {t('branding.burnIn')}
          <span className="block text-xs text-gray-500 dark:text-gray-400">{t('branding.burnInHint')}</span>
        </span>
        <input
          type="checkbox"
          className="mt-1 h-5 w-5 shrink-0 accent-[var(--accent-600)]"
          checked={current.burnInShift !== false}
          onChange={(e) => update({ burnInShift: e.target.checked ? undefined : false })}
          data-testid="branding-burnin"
        />
      </label>
    </div>
  );
}
