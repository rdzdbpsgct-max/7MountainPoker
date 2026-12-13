import { buildDisplayUrl } from './remoteProtocol';

/**
 * Presentation API — progressive enhancement for second-screen display.
 *
 * The Presentation API allows a web app to open a URL on a connected external
 * display (Chromecast, HDMI, wireless display) directly from the browser.
 * Supported in Chrome/Edge on desktop and Android. Not supported in Safari/Firefox.
 *
 * We use this as an optional enhancement — never the only path.
 */

// Presentation API types (not in all TS lib targets)
declare class PresentationRequest {
  constructor(urls: string[]);
  start(): Promise<{ id: string }>;
}

export function isPresentationApiAvailable(): boolean {
  try {
    return typeof navigator !== 'undefined' && 'presentation' in navigator && typeof PresentationRequest !== 'undefined';
  } catch {
    return false;
  }
}

export const buildPresentationUrl = buildDisplayUrl;

/**
 * Start a Presentation API session — opens the display URL on an external screen.
 * Returns the PresentationConnection or null if cancelled/failed.
 */
export async function startPresentation(peerId: string, secret: string): Promise<unknown> {
  if (!isPresentationApiAvailable()) return null;

  const url = buildPresentationUrl(peerId, secret);
  try {
    const request = new PresentationRequest([url]);
    const connection = await request.start();
    return connection;
  } catch (err: unknown) {
    // User cancelled or no displays available — this is expected
    if (err instanceof DOMException && err.name === 'NotAllowedError') {
      return null;
    }
    console.warn('[PresentationAPI] Failed to start');
    return null;
  }
}
