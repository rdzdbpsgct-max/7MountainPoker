// Evaluate before main.tsx removes invitation secrets from the address bar.
const secondary = typeof window !== 'undefined' && /^#(?:display(?:=|$)|remote=|watch=)/.test(window.location.hash);
const enabled = import.meta.env.VITE_MONITORING === 'true' && import.meta.env.PROD && !secondary;

export const vercelMonitoring = enabled && Boolean(import.meta.env.VITE_VERCEL_HOST);
export const sentryDsn = enabled ? import.meta.env.VITE_SENTRY_DSN : undefined;
