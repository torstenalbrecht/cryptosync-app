/**
 * Manifest V3 bridge protocol (Chromium only).
 *
 * In MV3 the extension background is a service worker without a DOM, but the xBrowserSync
 * background is an AngularJS app that needs one. It therefore runs in an offscreen document
 * (background.html). Offscreen documents only have access to chrome.runtime, so every other
 * extension API call is forwarded to the service worker ("call"), and extension events the
 * background listens to are forwarded from the service worker to the offscreen document ("event").
 */

export const BRIDGE_KEY = '__xbsMv3Bridge';

export enum BridgeMessageType {
  Call = 'call',
  Event = 'event',
  Ready = 'ready'
}

export interface BridgeCallMessage {
  [BRIDGE_KEY]: BridgeMessageType.Call;
  args: unknown[];
  path: string;
}

export interface BridgeEventMessage {
  [BRIDGE_KEY]: BridgeMessageType.Event;
  args: unknown[];
  event: string;
}

export interface BridgeReadyMessage {
  [BRIDGE_KEY]: BridgeMessageType.Ready;
}

export type BridgeMessage = BridgeCallMessage | BridgeEventMessage | BridgeReadyMessage;

export interface BridgeCallResponse {
  error?: string;
  result?: unknown;
}

/** Events forwarded from the service worker to the offscreen document. */
export const FORWARDED_EVENTS = [
  'alarms.onAlarm',
  'bookmarks.onChanged',
  'bookmarks.onCreated',
  'bookmarks.onMoved',
  'bookmarks.onRemoved',
  'downloads.onChanged',
  'notifications.onClicked',
  'notifications.onClosed',
  'runtime.onInstalled',
  'runtime.onStartup'
] as const;

/** API namespaces the offscreen document may call through the bridge. */
export const ALLOWED_NAMESPACES = [
  'action',
  'alarms',
  'bookmarks',
  'downloads',
  'notifications',
  'permissions',
  'storage',
  'tabs'
];

/** MV2 namespaces renamed in MV3. */
export const NAMESPACE_ALIASES: Record<string, string> = {
  browserAction: 'action'
};

export const isBridgeMessage = (message: unknown): message is BridgeMessage =>
  !!message && typeof message === 'object' && BRIDGE_KEY in (message as object);
