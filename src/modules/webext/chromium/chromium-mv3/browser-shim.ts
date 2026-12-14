/**
 * Replacement for `webextension-polyfill` in the Chromium build (see webpack/chromium.config.js).
 *
 * - In extension pages with full API access (popup) it returns the real polyfill.
 * - In the MV3 offscreen document, which only has chrome.runtime, it returns a proxy that forwards
 *   API calls to the service worker and receives extension events from it (see mv3-bridge.ts).
 */
import realBrowser from 'webextension-polyfill/dist/browser-polyfill';
import {
  BRIDGE_KEY,
  BridgeCallMessage,
  BridgeCallResponse,
  BridgeEventMessage,
  BridgeMessageType,
  isBridgeMessage
} from './mv3-bridge';

declare const chrome: any;

type Listener = (...args: unknown[]) => unknown;

const isOffscreenContext = (): boolean => typeof chrome !== 'undefined' && !chrome.bookmarks;

/** Synchronously loads a JSON file packaged with the extension (offscreen document only). */
const loadPackagedJson = (path: string): any => {
  try {
    const xhr = new XMLHttpRequest();
    xhr.open('GET', chrome.runtime.getURL(path), false);
    xhr.send();
    return xhr.status === 200 || xhr.status === 0 ? JSON.parse(xhr.responseText) : null;
  } catch {
    return null;
  }
};

/**
 * Synchronous extension APIs missing from offscreen documents (they can't be bridged asynchronously):
 * runtime.getManifest and i18n, emulated from the packaged manifest and locale files.
 */
const createOffscreenSyncApis = () => {
  const manifest = loadPackagedJson('manifest.json') ?? {};
  const uiLanguage = navigator.language || manifest.default_locale || 'en';
  const [lang, region] = uiLanguage.split('-');
  const candidates = [region ? `${lang}_${region.toUpperCase()}` : null, lang, manifest.default_locale ?? 'en'];
  const catalogs = [...new Set(candidates.filter(Boolean))]
    .map((locale) => loadPackagedJson(`_locales/${locale}/messages.json`))
    .filter(Boolean);

  const getMessage = (name: string, substitutions?: string | string[]): string => {
    const entry = catalogs.map((catalog) => catalog[name]).find(Boolean);
    if (!entry) {
      return '';
    }
    const subs = substitutions === undefined ? [] : [].concat(substitutions);
    return (entry.message as string).replace(/\$(\d)/g, (match, index) => subs[Number(index) - 1] ?? match);
  };

  return {
    getManifest: () => manifest,
    i18n: {
      getMessage,
      getUILanguage: () => uiLanguage
    }
  };
};

const createBridgeBrowser = (): any => {
  const syncApis = createOffscreenSyncApis();
  const listeners = new Map<string, Set<Listener>>();

  const getListeners = (event: string): Set<Listener> => {
    if (!listeners.has(event)) {
      listeners.set(event, new Set());
    }
    return listeners.get(event);
  };

  const createEvent = (event: string) => ({
    addListener: (listener: Listener) => getListeners(event).add(listener),
    hasListener: (listener: Listener) => getListeners(event).has(listener),
    removeListener: (listener: Listener) => getListeners(event).delete(listener)
  });

  const call = (path: string, args: unknown[]): Promise<unknown> => {
    const message: BridgeCallMessage = { [BRIDGE_KEY]: BridgeMessageType.Call, args, path };
    return chrome.runtime.sendMessage(message).then((response: BridgeCallResponse) => {
      if (!response) {
        throw new Error(`No response from service worker for ${path}`);
      }
      if (response.error) {
        throw new Error(response.error);
      }
      return response.result;
    });
  };

  const isEventName = (name: string) => /^on[A-Z]/.test(name);

  const createNamespaceProxy = (path: string): any =>
    new Proxy(() => {}, {
      apply: (target, thisArg, args) => call(path, args),
      get: (target, prop) => {
        if (typeof prop !== 'string' || prop === 'then') {
          return undefined;
        }
        const childPath = `${path}.${prop}`;
        return isEventName(prop) ? createEvent(childPath) : createNamespaceProxy(childPath);
      }
    });

  // Receive forwarded extension events from the service worker
  chrome.runtime.onMessage.addListener((message: unknown) => {
    if (!isBridgeMessage(message) || message[BRIDGE_KEY] !== BridgeMessageType.Event) {
      return undefined;
    }
    const { event, args } = message as BridgeEventMessage;
    getListeners(event).forEach((listener) => {
      try {
        listener(...args);
      } catch (err) {
        console.error(`Error in ${event} listener`, err);
      }
    });
    return undefined;
  });

  // runtime is natively available in the offscreen document, except for the lifecycle events
  // (which only fire in the service worker) and bridge messages (which aren't for the app)
  const runtime = new Proxy(realBrowser.runtime, {
    get: (target, prop) => {
      if (prop === 'getManifest') {
        return syncApis.getManifest;
      }
      if (prop === 'onInstalled' || prop === 'onStartup') {
        return createEvent(`runtime.${prop}`);
      }
      if (prop === 'onMessage') {
        return {
          addListener: (listener: Listener) => {
            const filtered = (message: unknown, ...rest: unknown[]) =>
              isBridgeMessage(message) ? undefined : listener(message, ...rest);
            (listener as any).__xbsFiltered = filtered;
            target.onMessage.addListener(filtered);
          },
          hasListener: (listener: Listener) => target.onMessage.hasListener((listener as any).__xbsFiltered),
          removeListener: (listener: Listener) => target.onMessage.removeListener((listener as any).__xbsFiltered)
        };
      }
      return target[prop];
    }
  });

  const bridgeBrowser = new Proxy(
    {},
    {
      get: (target, prop) => {
        if (prop === 'runtime') {
          return runtime;
        }
        if (prop === 'i18n') {
          return syncApis.i18n;
        }
        if (typeof prop !== 'string' || prop === 'then') {
          return undefined;
        }
        return createNamespaceProxy(prop);
      }
    }
  );

  // Tell the service worker once the AngularJS background has bootstrapped (on DOMContentLoaded)
  // and can receive events
  const sendReady = () => chrome.runtime.sendMessage({ [BRIDGE_KEY]: BridgeMessageType.Ready }).catch(() => {});
  if (document.readyState === 'complete') {
    setTimeout(sendReady);
  } else {
    window.addEventListener('load', () => setTimeout(sendReady));
  }

  return bridgeBrowser;
};

const browser = isOffscreenContext() ? createBridgeBrowser() : realBrowser;

export default browser;
