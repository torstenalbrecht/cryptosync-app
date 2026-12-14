import { BRIDGE_KEY, BridgeMessageType } from './mv3-bridge';

type Listener = (...args: any[]) => any;

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

const createChromeMock = ({ offscreenExists = false } = {}) => {
  const listeners: Record<string, Listener[]> = {};
  const event = (name: string) => ({
    addListener: (fn: Listener) => {
      (listeners[name] = listeners[name] ?? []).push(fn);
    }
  });
  const state = { offscreenExists };
  const chrome: any = {
    alarms: { onAlarm: event('alarms.onAlarm') },
    bookmarks: {
      create: jest.fn().mockResolvedValue({ id: '42' }),
      onChanged: event('bookmarks.onChanged'),
      onCreated: event('bookmarks.onCreated'),
      onMoved: event('bookmarks.onMoved'),
      onRemoved: event('bookmarks.onRemoved')
    },
    cookies: { getAll: jest.fn() },
    downloads: { onChanged: event('downloads.onChanged') },
    notifications: { onClicked: event('notifications.onClicked'), onClosed: event('notifications.onClosed') },
    offscreen: {
      createDocument: jest.fn().mockImplementation(() => {
        state.offscreenExists = true;
        return Promise.resolve();
      })
    },
    runtime: {
      getContexts: jest.fn().mockImplementation(() => Promise.resolve(state.offscreenExists ? [{}] : [])),
      getURL: (path: string) => `chrome-extension://xbs/${path}`,
      id: 'xbs',
      onInstalled: event('runtime.onInstalled'),
      onMessage: event('runtime.onMessage'),
      onStartup: event('runtime.onStartup'),
      sendMessage: jest.fn().mockResolvedValue(undefined)
    }
  };
  const fire = (name: string, ...args: any[]) => listeners[name].map((fn) => fn(...args));
  const sentEvents = () =>
    chrome.runtime.sendMessage.mock.calls
      .map(([msg]) => msg)
      .filter((msg) => msg?.[BRIDGE_KEY] === BridgeMessageType.Event)
      .map((msg) => msg.event);
  return { chrome, fire, sentEvents, state };
};

const loadWorker = (chrome: any) => {
  (global as any).chrome = chrome;
  jest.isolateModules(() => {
    require('./chromium-service-worker');
  });
};

const ready = { [BRIDGE_KEY]: BridgeMessageType.Ready };
const self = { id: 'xbs' };

describe('Chromium MV3 service worker', () => {
  afterEach(() => {
    delete (global as any).chrome;
  });

  test('install: creates offscreen document and forwards install event once it is ready', async () => {
    const { chrome, fire, sentEvents } = createChromeMock();
    loadWorker(chrome);

    fire('runtime.onInstalled', { reason: 'install' });
    await flush();
    expect(chrome.offscreen.createDocument).toHaveBeenCalledTimes(1);
    expect(sentEvents()).toEqual([]); // queued until offscreen reports ready

    fire('runtime.onMessage', ready, self, jest.fn());
    await flush();
    expect(sentEvents()).toEqual(['runtime.onInstalled']);
  });

  test('event without offscreen document: creates it and starts the app before forwarding', async () => {
    const { chrome, fire, sentEvents } = createChromeMock();
    loadWorker(chrome);

    fire('bookmarks.onCreated', '42', { title: 'x' });
    await flush();
    fire('runtime.onMessage', ready, self, jest.fn());
    await flush();
    expect(sentEvents()).toEqual(['runtime.onStartup', 'bookmarks.onCreated']);
  });

  test('restarted worker with running offscreen document: forwards events directly, no second startup', async () => {
    const { chrome, fire, sentEvents } = createChromeMock({ offscreenExists: true });
    loadWorker(chrome); // fresh module state, as after Chrome terminated the idle worker

    fire('bookmarks.onCreated', '42', { title: 'x' });
    await flush();
    expect(chrome.offscreen.createDocument).not.toHaveBeenCalled();
    expect(sentEvents()).toEqual(['bookmarks.onCreated']);
  });

  test('browser startup only starts the app once per offscreen document', async () => {
    const { chrome, fire, sentEvents } = createChromeMock({ offscreenExists: true });
    loadWorker(chrome);

    fire('runtime.onStartup');
    await flush();
    expect(sentEvents()).toEqual([]);
  });

  test('call: executes allowed API methods and maps browserAction to action', async () => {
    const { chrome, fire } = createChromeMock({ offscreenExists: true });
    chrome.action = { setTitle: jest.fn().mockResolvedValue(undefined) };
    loadWorker(chrome);

    const respond = jest.fn();
    const keepOpen = fire(
      'runtime.onMessage',
      { [BRIDGE_KEY]: BridgeMessageType.Call, args: [{ title: 't', url: 'u' }], path: 'bookmarks.create' },
      self,
      respond
    );
    expect(keepOpen).toEqual([true]);
    await flush();
    expect(chrome.bookmarks.create).toHaveBeenCalledWith({ title: 't', url: 'u' });
    expect(respond).toHaveBeenCalledWith({ result: { id: '42' } });

    fire(
      'runtime.onMessage',
      { [BRIDGE_KEY]: BridgeMessageType.Call, args: [{ title: 'x' }], path: 'browserAction.setTitle' },
      self,
      respond
    );
    await flush();
    expect(chrome.action.setTitle).toHaveBeenCalledWith({ title: 'x' });
  });

  test('call: rejects namespaces outside the allowlist and messages from other extensions', async () => {
    const { chrome, fire } = createChromeMock({ offscreenExists: true });
    loadWorker(chrome);

    const respond = jest.fn();
    fire(
      'runtime.onMessage',
      { [BRIDGE_KEY]: BridgeMessageType.Call, args: [], path: 'cookies.getAll' },
      self,
      respond
    );
    await flush();
    expect(chrome.cookies.getAll).not.toHaveBeenCalled();
    expect(respond).toHaveBeenCalledWith({ error: expect.stringContaining('cookies') });

    const foreign = fire(
      'runtime.onMessage',
      { [BRIDGE_KEY]: BridgeMessageType.Call, args: [], path: 'bookmarks.create' },
      { id: 'evil' },
      jest.fn()
    );
    expect(foreign).toEqual([undefined]);
    expect(chrome.bookmarks.create).not.toHaveBeenCalled();
  });

  test('app message while offscreen is ready: left for the offscreen document to answer', async () => {
    const { chrome, fire } = createChromeMock({ offscreenExists: true });
    loadWorker(chrome);
    fire('runtime.onMessage', ready, self, jest.fn());

    const respond = jest.fn();
    expect(fire('runtime.onMessage', { command: 'GET_CURRENT_SYNC' }, self, respond)).toEqual([undefined]);
    await flush();
    expect(respond).not.toHaveBeenCalled();
  });

  test('app message without offscreen document: starts it and relays the answer', async () => {
    const { chrome, fire } = createChromeMock();
    chrome.runtime.sendMessage.mockImplementation((msg: any) =>
      Promise.resolve(msg.command ? { answer: 'from offscreen' } : undefined)
    );
    loadWorker(chrome);

    const respond = jest.fn();
    expect(fire('runtime.onMessage', { command: 'GET_CURRENT_SYNC' }, self, respond)).toEqual([true]);
    await flush();
    await flush();
    fire('runtime.onMessage', ready, self, jest.fn());
    await new Promise((resolve) => setTimeout(resolve, 120));
    expect(respond).toHaveBeenCalledWith({ answer: 'from offscreen' });
  });
});
