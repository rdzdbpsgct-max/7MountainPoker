import { useState, useCallback, useMemo } from 'react';
import type { TournamentConfig } from '../domain/types';
import type { TournamentTemplate } from '../domain/logic';
import { starTemplate, saveAtomically, loadTemplates, templateDraft, saveTemplate, deleteTemplate, exportTemplateToJSON, parseTemplateFile, exportConfigJSON, importConfigJSON, encodeTemplate7mpx, to7mpxHash } from '../domain/logic';
import { useTranslation } from '../i18n';
import { showToast } from '../domain/toast';
import { ChevronIcon } from './ChevronIcon';
import { BottomSheet } from './BottomSheet';

// Minimal type for File System Access API (Chromium only)
interface FilePickerHandle {
  createWritable(): Promise<{ write(data: string): Promise<void>; close(): Promise<void> }>;
}

interface WindowWithFilePicker {
  showSaveFilePicker?: (options: {
    suggestedName: string;
    types: { description: string; accept: Record<string, string[]> }[];
  }) => Promise<FilePickerHandle>;
}

interface Props {
  config: TournamentConfig;
  onLoad: (config: TournamentConfig) => void;
  onClose: () => void;
  onOpenBackup: () => void;
}

export function TemplateManager({ config, onLoad, onClose, onOpenBackup }: Props) {
  const { t, language } = useTranslation();
  const [templates, setTemplates] = useState<TournamentTemplate[]>(() => loadTemplates());
  const [newName, setNewName] = useState(config.name || '');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [fileError, setFileError] = useState(false);
  const [showJson, setShowJson] = useState(false);
  const [jsonText, setJsonText] = useState('');
  const [jsonError, setJsonError] = useState('');

  // Detect native save picker support (Chromium only)
  const hasNativeSavePicker = useMemo(() => {
    const w = window as unknown as WindowWithFilePicker;
    return typeof w.showSaveFilePicker === 'function';
  }, []);

  const [busy, setBusy] = useState(false);
  const refresh = () => {
    setTemplates(loadTemplates());
    window.dispatchEvent(new Event('poker-timer-templates'));
  };
  const handleSave = async () => {
    if (!newName.trim()) return;
    if (busy) return;
    setBusy(true);
    try {
      await saveAtomically(() => saveTemplate(newName.trim(), config));
      refresh();
      setNewName('');
      showToast(t('toast.templateSaved'));
    } catch { showToast(t('home.failed')); }
    finally { setBusy(false); }
  };

  const handleDelete = async (id: string) => {
    if (busy) return;
    setBusy(true);
    try {
      await saveAtomically(() => deleteTemplate(id));
      refresh();
      setConfirmDeleteId(null);
      showToast(t('toast.deleted'));
    } catch { showToast(t('home.failed')); }
    finally { setBusy(false); }
  };

  const handleLoad = (template: TournamentTemplate) => {
    const draft = templateDraft(template.config);
    if (!draft) {
      showToast(t('templates.invalidFile'));
      return;
    }
    onLoad(draft);
    onClose();
  };

  const handleSaveToFile = useCallback(async () => {
    const name = newName.trim() || config.name || 'poker-template';
    const json = exportTemplateToJSON(name, config);
    const fileName = `${name.replace(/[^a-zA-Z0-9äöüÄÖÜß\-_ ]/g, '')}.json`;

    // Try File System Access API (Chromium) for native save dialog with directory selection
    const fsWindow = window as unknown as WindowWithFilePicker;
    if (typeof fsWindow.showSaveFilePicker === 'function') {
      try {
        const handle = await fsWindow.showSaveFilePicker({
          suggestedName: fileName,
          types: [{ description: t('templates.fileType'), accept: { 'application/json': ['.json'] } }],
        });
        const writable = await handle.createWritable();
        await writable.write(json);
        await writable.close();
        return;
      } catch (err: unknown) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        // Fall through to download fallback
      }
    }

    // Fallback: trigger download (Safari, Firefox)
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.click();
    URL.revokeObjectURL(url);
  }, [newName, config, t]);

  const handleLoadFromFile = useCallback(() => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return;
      if (file.size > 5 * 1024 * 1024) { setFileError(true); return; }
      try {
        const text = await file.text();
        const result = parseTemplateFile(text);
        if (result) {
          onLoad(result.config);
          onClose();
        } else {
          setFileError(true);
          setTimeout(() => setFileError(false), 3000);
        }
      } catch {
        setFileError(true);
        setTimeout(() => setFileError(false), 3000);
      }
    };
    input.click();
  }, [onLoad, onClose]);

  const handleToggleJson = () => {
    if (!showJson) {
      setJsonText(exportConfigJSON(config));
      setJsonError('');
    }
    setShowJson((v) => !v);
  };

  const handleJsonCopy = async () => {
    try {
      await navigator.clipboard.writeText(exportConfigJSON(config));
    } catch {
      showToast(t('clipboard.copyFailed'));
    }
  };

  const handleCopy7mpxLink = async () => {
    const link = window.location.origin + window.location.pathname + to7mpxHash(encodeTemplate7mpx(config));
    try {
      await navigator.clipboard.writeText(link);
      showToast(t('interchange.linkCopied'));
    } catch {
      showToast(t('clipboard.copyFailed'));
    }
  };

  const handleJsonImport = () => {
    const parsed = importConfigJSON(jsonText);
    if (!parsed?.levels.some(level => level.type === 'level')) {
      setJsonError(t('templates.jsonInvalid'));
      return;
    }
    onLoad(parsed);
    onClose();
  };

  const formatDate = (iso: string) => {
    try {
      return new Date(iso).toLocaleDateString(language);
    } catch {
      return '';
    }
  };

  return (
    <BottomSheet onClose={onClose} ariaLabelledBy="template-title" maxWidth="max-w-md">
      <div className="p-6 space-y-4 overflow-y-auto flex-1">
        <div className="flex items-center justify-between">
          <h3 id="template-title" className="text-lg font-bold text-gray-900 dark:text-white">{t('templates.title')}</h3>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-lg text-gray-500 dark:text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700/60 transition-colors"
            aria-label={t('templates.close')}
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Save current config as template */}
        <div className="space-y-2">
          <label className="text-xs text-gray-500 dark:text-gray-400 uppercase tracking-wider">
            {t('templates.saveCurrent')}
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSave()}
              placeholder={t('templates.namePlaceholder')}
              className="min-w-0 flex-1 px-3 py-2 bg-white dark:bg-gray-800/80 border border-gray-300 dark:border-gray-700/60 rounded-lg text-gray-900 dark:text-white text-sm focus:outline-none focus:border-[var(--accent-500)] focus:ring-2 focus:ring-[var(--accent-ring)] transition-all duration-200"
            />
            <button
              onClick={handleSave}
              disabled={busy || !newName.trim()}
              className="min-h-11 px-4 py-2 bg-accent-700 text-white rounded-lg text-sm font-medium transition-colors disabled:opacity-40"
            >
              {t('templates.save')}
            </button>
          </div>
          <button
            onClick={handleSaveToFile}
            className="w-full px-3 py-2 bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 border border-gray-200 dark:border-gray-700/40 hover:border-gray-300 dark:hover:border-gray-600/50 text-gray-700 dark:text-gray-300 rounded-lg text-sm font-medium transition-colors flex items-center justify-center gap-2"
          >
            <span>↓</span> {t('templates.saveToFile')}
          </button>
          {!hasNativeSavePicker && (
            <p className="text-gray-500 dark:text-gray-400 text-2xs leading-tight">
              {t('templates.saveHint')}
            </p>
          )}
        </div>

        {/* Template list header with file load button */}
        <div className="flex items-center justify-between">
          <label className="text-xs text-gray-500 dark:text-gray-400 uppercase tracking-wider">
            {t('templates.browserTemplates')}
          </label>
          <button
            onClick={handleLoadFromFile}
            className="min-h-11 px-3 py-1.5 bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 border border-gray-200 dark:border-gray-700/40 hover:border-gray-300 dark:hover:border-gray-600/50 text-gray-700 dark:text-gray-300 rounded text-xs font-medium transition-colors flex items-center gap-1"
          >
            <span>↑</span> {t('templates.loadFromFile')}
          </button>
        </div>

        {/* File error message */}
        {fileError && (
          <div className="px-3 py-2 bg-red-50 dark:bg-red-900/40 border border-red-300 dark:border-red-700 rounded-lg text-center">
            <p className="text-red-700 dark:text-red-300 text-xs font-medium">{t('templates.invalidFile')}</p>
          </div>
        )}

        {/* Template list */}
        <div className="flex-1 overflow-y-auto space-y-1 min-h-0">
          {templates.length === 0 ? (
            <p className="text-gray-500 dark:text-gray-400 text-sm py-4 text-center">
              {t('templates.noTemplates')}
            </p>
          ) : (
            templates.map((tmpl) => (
              <div
                key={tmpl.id}
                className="flex flex-wrap items-center gap-2 px-3 py-2.5 bg-gray-100/80 dark:bg-gray-800/40 rounded-lg border border-gray-200 dark:border-gray-700/20 transition-colors hover:bg-gray-100 dark:hover:bg-gray-800/60"
              >
                <div className="w-full sm:flex-1 min-w-0">
                  <p className="text-gray-900 dark:text-white text-sm font-medium truncate">{tmpl.name}</p>
                  <p className="text-gray-500 dark:text-gray-400 text-xs">
                    {formatDate(tmpl.createdAt)}
                    {' · '}
                    {t('templates.players', { n: tmpl.config.players.length })}
                    {' · '}
                    {t('templates.levels', { n: tmpl.config.levels.filter((l) => l.type === 'level').length })}
                  </p>
                </div>
                <button className="desk-btn" aria-label={t('home.favorite') + ' ' + tmpl.name}
                  disabled={busy} aria-pressed={!!tmpl.favorite} onClick={async () => {
                    setBusy(true);
                    try { await starTemplate(tmpl.id); refresh(); }
                    catch { showToast(t('home.failed')); }
                    finally { setBusy(false); }
                  }}>{tmpl.favorite ? '★' : '☆'}</button>
                <button
                  onClick={() => handleLoad(tmpl)}
                  className="min-h-11 px-3 py-1.5 rounded text-xs font-medium transition-colors text-white"
                  style={{ backgroundColor: 'var(--accent-700)' }}
                >
                  {t('templates.load')}
                </button>
                {confirmDeleteId === tmpl.id ? (
                  <button
                    onClick={() => handleDelete(tmpl.id)}
                    className="min-h-11 px-3 py-1.5 bg-red-700 hover:bg-red-600 text-white rounded text-xs font-medium transition-colors"
                  >
                    {t('templates.yes')}
                  </button>
                ) : (
                  <button
                    onClick={() => setConfirmDeleteId(tmpl.id)}
                    className="min-h-11 px-3 py-1.5 bg-red-100 dark:bg-red-900/50 hover:bg-red-200 dark:hover:bg-red-800 text-red-700 dark:text-red-300 rounded text-xs font-medium transition-colors"
                  >
                    {t('templates.delete')}
                  </button>
                )}
              </div>
            ))
          )}
        </div>

        {/* Collapsible JSON Import/Export */}
        <div className="border-t border-gray-200 dark:border-gray-700/40 pt-3">
          <button
            onClick={handleToggleJson}
            aria-expanded={showJson}
            className="w-full flex items-center justify-between text-xs text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300 transition-colors"
          >
            <span className="uppercase tracking-wider">{t('templates.jsonSection')}</span>
            <ChevronIcon open={showJson} className="text-gray-500 dark:text-gray-400" />
          </button>
          {showJson && (
            <div className="mt-2 space-y-2">
              <textarea
                value={jsonText}
                onChange={(e) => { setJsonText(e.target.value); setJsonError(''); }}
                className="w-full h-32 px-3 py-2 bg-gray-100 dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg text-gray-900 dark:text-white text-xs font-mono focus:outline-none focus:border-[var(--accent-500)] resize-none"
                spellCheck={false}
              />
              {jsonError && <p className="text-red-400 text-xs">{jsonError}</p>}
              <div className="flex gap-2">
                <button
                  onClick={handleJsonCopy}
                  className="min-h-11 px-3 py-1.5 bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600 text-gray-900 dark:text-white rounded text-xs font-medium transition-colors"
                >
                  {t('templates.jsonCopy')}
                </button>
                <button
                  onClick={handleJsonImport}
                  className="min-h-11 px-3 py-1.5 bg-accent-700 text-white rounded text-xs font-medium transition-colors"
                >
                  {t('templates.jsonImport')}
                </button>
                <button
                  onClick={handleCopy7mpxLink}
                  className="min-h-11 px-3 py-1.5 bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600 text-gray-900 dark:text-white rounded text-xs font-medium transition-colors"
                  title={t('interchange.linkHint')}
                >
                  {t('interchange.copyLink')}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Full backup lives in the dedicated data-backup dialog */}
        <button
          onClick={() => { onClose(); onOpenBackup(); }}
          className="w-full min-h-11 px-4 py-2 rounded-xl border border-gray-200 dark:border-gray-700/40 text-sm font-medium text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800/60 text-left"
        >
          💾 {t('backup.title')} — <span className="text-gray-500 dark:text-gray-400 font-normal">{t('backup.description')}</span>
        </button>

        {/* Close button */}
        <button
          onClick={onClose}
          className="w-full px-4 py-2 bg-gray-200 dark:bg-gray-700/80 hover:bg-gray-300 dark:hover:bg-gray-600 text-gray-900 dark:text-white rounded-lg text-sm font-medium transition-all duration-200 border border-gray-300 dark:border-gray-600/30"
        >
          {t('templates.close')}
        </button>
      </div>
    </BottomSheet>
  );
}
