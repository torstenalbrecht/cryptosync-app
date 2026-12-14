import { BRIDGE_KEY, BridgeMessageType } from './mv3-bridge';

const realBrowserMock = { bookmarks: { real: true }, runtime: {} as any };
jest.mock('webextension-polyfill/dist/browser-polyfill', () => ({ __esModule: true, default: realBrowserMock }));

const packagedFiles: Record<string, unknown> = {
  'chrome-extension://xbs/_locales/de/messages.json': { Only_German: { message: 'Nur Deutsch' } },
  'chrome-extension://xbs/_locales/en/messages.json': {
    Greeting: { message: 'Hello $1' },
    Only_German: { message: 'English fallback' },
    Only_English: { message: 'Only English' }
  },
  'chrome-extension://xbs/manifest.json': { default_locale: 'en', manifest_version: 3, version: '1.8.0' }
};

class FakeXhr {
  responseText = '';
  status = 0;
  url = '';
  open(method: string, url: string) {
    this.url = url;
  }
  send() {
    const file = packagedFiles[this.url];
    this.status = file ? 200 : 404;
    this.responseText = file ? JSON.stringify(file) : '';
  }
}

const loadShim = (chrome: any) => {
  (global as any).chrome = chrome;
  (global as any).XMLHttpRequest = FakeXhr;
  Object.defineProperty(navigator, 'language', { configurable: true, value: 'de-DE' });
  let shim: any;
  jest.isolateModules(() => {
    shim = require('./browser-shim').default;
  });
  return shim;
};

const createOffscreenChrome = () => {
  const messageListeners: ((...args: any[]) => any)[] = [];
  realBrowserMock.runtime = {
    onMessage: {
      addListener: (fn) => messageListeners.push(fn),
      hasListener: (fn) => messageListeners.includes(fn),
      removeListener: (fn) => messageListeners.splice(messageListeners.indexOf(fn), 1)
    },
    sendMessage: jest.fn()
  };
  const chrome = {
    runtime: {
      getURL: (path: string) => `chrome-extension://xbs/${path}`,
      onMessage: { addListener: (fn) => messageListeners.push(fn) },
      sendMessage: jest.fn().mockResolvedValue({ result: 'ok' })
    }
  };
  const dispatch = (message: unknown) => messageListeners.map((fn) => fn(message, {}, jest.fn()));
  return { chrome, dispatch };
};

describe('Chromium MV3 browser shim', () => {
  afterEach(() => {
    delete (global as any).chrome;
  });

  test('uses the real polyfill in pages with full API access (popup)', () => {
    const shim = loadShim({ bookmarks: {}, runtime: { getURL: () => '' } });
    expect(shim).toBe(realBrowserMock);
  });

  test('offscreen: forwards API calls to the service worker', async () => {
    const { chrome } = createOffscreenChrome();
    const shim = loadShim(chrome);
    await expect(shim.bookmarks.getTree()).resolves.toBe('ok');
    expect(chrome.runtime.sendMessage).toHaveBeenCalledWith({
      [BRIDGE_KEY]: BridgeMessageType.Call,
      args: [],
      path: 'bookmarks.getTree'
    });

    chrome.runtime.sendMessage.mockResolvedValueOnce({ error: 'boom' });
    await expect(shim.alarms.clear('x')).rejects.toThrow('boom');
  });

  test('offscreen: delivers forwarded events and keeps bridge traffic away from app listeners', () => {
    const { chrome, dispatch } = createOffscreenChrome();
    const shim = loadShim(chrome);
    const onCreated = jest.fn();
    const onInstalled = jest.fn();
    const appMessages = jest.fn();
    shim.bookmarks.onCreated.addListener(onCreated);
    shim.runtime.onInstalled.addListener(onInstalled);
    shim.runtime.onMessage.addListener(appMessages);

    dispatch({ [BRIDGE_KEY]: BridgeMessageType.Event, args: ['42', { title: 'x' }], event: 'bookmarks.onCreated' });
    dispatch({ [BRIDGE_KEY]: BridgeMessageType.Event, args: [{ reason: 'install' }], event: 'runtime.onInstalled' });
    dispatch({ command: 'GET_CURRENT_SYNC' });

    expect(onCreated).toHaveBeenCalledWith('42', { title: 'x' });
    expect(onInstalled).toHaveBeenCalledWith({ reason: 'install' });
    expect(appMessages).toHaveBeenCalledTimes(1);
    expect(appMessages.mock.calls[0][0]).toEqual({ command: 'GET_CURRENT_SYNC' });

    shim.bookmarks.onCreated.removeListener(onCreated);
    dispatch({ [BRIDGE_KEY]: BridgeMessageType.Event, args: ['43'], event: 'bookmarks.onCreated' });
    expect(onCreated).toHaveBeenCalledTimes(1);
  });

  test('offscreen: provides synchronous getManifest and i18n from packaged files', () => {
    const { chrome } = createOffscreenChrome();
    const shim = loadShim(chrome);
    expect(shim.runtime.getManifest().version).toBe('1.8.0');
    expect(shim.i18n.getUILanguage()).toBe('de-DE');
    expect(shim.i18n.getMessage('Only_German')).toBe('Nur Deutsch');
    expect(shim.i18n.getMessage('Only_English')).toBe('Only English');
    expect(shim.i18n.getMessage('Greeting', 'T')).toBe('Hello T');
    expect(shim.i18n.getMessage('Missing')).toBe('');
  });
});
