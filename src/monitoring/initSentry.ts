interface InitSentryOptions {
  dsn: string;
  environment: string;
}

export async function initSentry({ dsn, environment }: InitSentryOptions): Promise<void> {
  const Sentry = await import('@sentry/react');
  Sentry.init({
    dsn,
    environment,
    release: import.meta.env.VITE_RELEASE ?? undefined,
    tracesSampleRate: 0,
    integrations: defaults => defaults.filter(integration => integration.name !== 'BrowserSession'),
    beforeSend(event) {
      // Allow only build coordinates and source positions. Never forward messages,
      // URL fragments, user state, local variables, breadcrumbs or attachments.
      const frames = event.exception?.values?.[0]?.stacktrace?.frames ?? [];
      return {
        type: event.type,
        ...(event.event_id && { event_id: event.event_id }),
        ...(event.timestamp && { timestamp: event.timestamp }),
        ...(event.release && { release: event.release }),
        environment,
        level: 'error',
        exception: { values: [{
          type: 'ClientError',
          value: 'Application error',
          stacktrace: { frames: frames.map(frame => ({
            filename: frame.filename?.match(/\/assets\/[a-zA-Z0-9._-]+\.js/)?.[0] ?? 'app',
            ...(frame.lineno && { lineno: frame.lineno }),
            ...(frame.colno && { colno: frame.colno }),
          })) },
        }] },
      };
    },
  });
}
