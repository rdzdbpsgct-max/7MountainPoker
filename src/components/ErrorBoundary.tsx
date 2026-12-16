import { translations, type TranslationKey } from '../i18n/translations';
import { sentryDsn } from '../monitoring/policy';
import { Component } from 'react';
import type { ReactNode, ErrorInfo } from 'react';

// The outer boundary also handles failures before the language provider mounts.
function fallbackTranslator() {
  let language: 'de' | 'en' = 'de';
  try {
    if (localStorage.getItem('poker-timer-language') === 'en') language = 'en';
  } catch { /* Storage can be unavailable during recovery. */ }
  return (key: TranslationKey) => translations[language][key];
}

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

/** Full-screen error boundary — wraps the entire app in main.tsx */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('ErrorBoundary caught:', error, info.componentStack);
    // Report to Sentry if available (dynamic import — no bundle impact when DSN not set)
    if (sentryDsn) {
      void import('@sentry/react').then((Sentry) => {
        Sentry.captureException(error, { extra: { componentStack: info.componentStack } });
      }).catch(() => { /* Sentry not available */ });
    }
  }

  render() {
    if (this.state.hasError) {
      const t = fallbackTranslator();
      return (
        <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900 p-6">
          <div className="text-center space-y-4 max-w-md">
            <p className="text-4xl">♠</p>
            <h1 className="text-xl font-bold text-gray-900 dark:text-white">
              {t('errorBoundary.title')}
            </h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              {t('errorBoundary.failed')}
            </p>
            <button
              onClick={() => window.location.reload()}
              className="min-h-11 px-6 py-2 text-white rounded-lg font-medium transition-colors"
              style={{ backgroundColor: 'var(--accent-600, #059669)' }}
            >
              {t('errorBoundary.reload')}
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

interface SectionState {
  hasError: boolean;
  retryCount: number;
}

/** Compact inline error boundary — wraps lazy-loaded sections within a page */
export class SectionErrorBoundary extends Component<Props, SectionState> {
  state: SectionState = { hasError: false, retryCount: 0 };

  static getDerivedStateFromError(): Partial<SectionState> {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('SectionErrorBoundary caught:', error, info.componentStack);
    if (sentryDsn) {
      void import('@sentry/react').then((Sentry) => {
        Sentry.captureException(error, { extra: { componentStack: info.componentStack } });
      }).catch(() => { /* Sentry not available */ });
    }
  }

  render() {
    if (this.state.hasError) {
      const t = fallbackTranslator();
      if (this.state.retryCount >= 3) {
        return (
          <div className="flex items-center justify-center p-8 text-center">
            <p className="text-sm text-gray-500 dark:text-gray-400">
              {t('errorBoundary.sectionFailed')}
            </p>
          </div>
        );
      }
      return (
        <div className="flex items-center justify-center p-8 text-center">
          <div className="space-y-2">
            <p className="text-sm text-gray-500 dark:text-gray-400">
              {t('errorBoundary.section')}
            </p>
            <button
              onClick={() => this.setState((prev) => ({ hasError: false, retryCount: prev.retryCount + 1 }))}
              className="min-h-11 px-4 py-1.5 bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-300 rounded-lg text-sm transition-colors"
            >
              {t('errorBoundary.retry')}
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
