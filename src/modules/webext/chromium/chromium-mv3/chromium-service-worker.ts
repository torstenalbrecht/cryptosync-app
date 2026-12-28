/**
 * Chromium Manifest V3 service worker.
 *
 * Hosts no app logic itself: it keeps the offscreen document (which runs the AngularJS background)
 * alive, executes extension API calls on its behalf and forwards extension events to it.
 * See mv3-bridge.ts for the protocol.
 */
import {
  ALLOWED_NAMESPACES,
  BRIDGE_KEY,
  BridgeCallMessage,
  BridgeCallResponse,
  BridgeEventMessage,
  BridgeMessageType,
  FORWARDED_EVENTS,
  isBridgeMessage,
  NAMESPACE_ALIASES
} from './mv3-bridge';

declare const chrome: any;

const OFFSCREEN_URL = 'background.html';

let offscreenReady = false;
let creatingOffscreen: Promise<boolean> | null = null;
const pendingEvents: BridgeEventMessage[] = [];

const hasOffscreenDocument = async (): Promise<boolean> => {
  const contexts = await chrome.runtime.getContexts({
    contextTypes: ['OFFSCREEN_DOCUMENT'],
    documentUrls: [chrome.runtime.getURL(OFFSCREEN_URL)]
  });
  return contexts.length > 0;
};

/**
 * Ensures the offscreen document exists. Resolves true if it had to be created.
 */
const ensureOffscreenDocument = async (): Promise<boolean> => {
  if (await hasOffscreenDocument()) {
    // Service worker restarted while the offscreen document kept running
    if (!creatingOffscreen) {
      offscreenReady = true;
    }
    return false;
  }

  if (!creatingOffscreen) {
    offscreenReady = false;
    creatingOffscreen = chrome.offscreen
      .createDocument({
        justification: 'Runs the CryptoSync sync engine, which requires a DOM.',
        reasons: ['DOM_PARSER', 'BLOBS', 'LOCAL_STORAGE'],
        url: OFFSCREEN_URL
      })
      .then(() => true)
      .finally(() => {
        creatingOffscreen = null;
      });
  }
  await creatingOffscreen;
  return true;
};

const sendEvent = (message: BridgeEventMessage): void => {
  if (!offscreenReady) {
    pendingEvents.push(message);
    return;
  }
  chrome.runtime.sendMessage(message).catch(() => {
    // Offscreen document not listening (yet); retry once it reports ready
    offscreenReady = false;
    pendingEvents.push(message);
  });
};

const flushPendingEvents = (): void => {
  const events = pendingEvents.splice(0, pendingEvents.length);
  events.forEach(sendEvent);
};

const createEventMessage = (event: string, args: unknown[]): BridgeEventMessage => ({
  [BRIDGE_KEY]: BridgeMessageType.Event,
  args,
  event
});

/**
 * Forwards an event. If the offscreen document had to be created first, the background app
 * also needs to be started, unless this event is the install event (which starts it itself).
 */
const forwardEvent = async (event: string, args: unknown[]): Promise<void> => {
  const created = await ensureOffscreenDocument();
  if (event === 'runtime.onStartup') {
    // The background app must only be started once per offscreen document
    if (created) {
      sendEvent(createEventMessage(event, args));
    }
    return;
  }
  if (created && event !== 'runtime.onInstalled') {
    sendEvent(createEventMessage('runtime.onStartup', []));
  }
  sendEvent(createEventMessage(event, args));
};

const resolveApiMethod = (path: string): { fn: (...args: unknown[]) => unknown; thisArg: unknown } => {
  const segments = path.split('.');
  const namespace = NAMESPACE_ALIASES[segments[0]] ?? segments[0];
  if (!ALLOWED_NAMESPACES.includes(namespace)) {
    throw new Error(`API namespace not available via bridge: ${segments[0]}`);
  }
  let thisArg = chrome[namespace];
  for (const segment of segments.slice(1, -1)) {
    // Only reads from chrome.*; messages are accepted from this extension only
    // nosemgrep: prototype-pollution-loop
    thisArg = thisArg?.[segment];
  }
  const fn = thisArg?.[segments[segments.length - 1]];
  if (typeof fn !== 'function') {
    throw new Error(`Unknown API method: ${path}`);
  }
  return { fn, thisArg };
};

const handleCall = async (message: BridgeCallMessage): Promise<BridgeCallResponse> => {
  try {
    const { fn, thisArg } = resolveApiMethod(message.path);
    const result = await fn.apply(thisArg, message.args ?? []);
    return { result };
  } catch (err) {
    return { error: err?.message ?? String(err) };
  }
};

// Register event listeners synchronously at top level so Chrome wakes the worker for them
FORWARDED_EVENTS.forEach((eventPath) => {
  const [namespace, eventName] = eventPath.split('.');
  chrome[namespace][eventName].addListener((...args: unknown[]) => {
    forwardEvent(eventPath, args);
  });
});

chrome.runtime.onMessage.addListener((message: unknown, sender: any, sendResponse: (response: unknown) => void) => {
  if (sender.id !== chrome.runtime.id) {
    return undefined;
  }

  if (isBridgeMessage(message)) {
    switch (message[BRIDGE_KEY]) {
      case BridgeMessageType.Call:
        handleCall(message as BridgeCallMessage).then(sendResponse);
        return true;
      case BridgeMessageType.Ready:
        offscreenReady = true;
        flushPendingEvents();
        return undefined;
      default:
        return undefined;
    }
  }

  // App message (e.g. from the popup) addressed to the background. The offscreen document answers
  // it directly; only if it doesn't exist yet, start it and relay the message.
  if (offscreenReady) {
    return undefined;
  }
  hasOffscreenDocument().then((exists) => {
    if (exists) {
      offscreenReady = true;
      return;
    }
    forwardEvent('runtime.onStartup', [])
      .then(
        () =>
          new Promise<void>((resolve) => {
            const waitForReady = () => (offscreenReady ? resolve() : setTimeout(waitForReady, 50));
            waitForReady();
          })
      )
      .then(() => chrome.runtime.sendMessage(message))
      .then(sendResponse)
      .catch((err: Error) => sendResponse({ __mozWebExtensionPolyfillReject__: true, message: err.message }));
  });
  return true;
});
