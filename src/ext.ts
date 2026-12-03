/**
 * The few WebExtension calls HEY Check makes, typed by hand so the build needs no browser type package. Firefox's
 * `browser.*` and Chrome's `chrome.*` both answer these with promises in Manifest V3.
 */

export type MessageSender = { tab?: { id?: number } };

export type ExtensionApi = {
  runtime: {
    sendMessage: (message: unknown) => Promise<unknown>;
    onMessage: {
      addListener: (listener: (message: unknown, sender: MessageSender, sendResponse: (response: unknown) => void) => boolean | undefined) => void;
    };
  };
  storage?: {
    local?: {
      get: (keys: string | string[] | null) => Promise<Record<string, unknown>>;
      set: (items: Record<string, unknown>) => Promise<void>;
    };
    session?: {
      get: (keys: string | string[] | null) => Promise<Record<string, unknown>>;
      set: (items: Record<string, unknown>) => Promise<void>;
      remove: (keys: string | string[]) => Promise<void>;
    };
  };
  tabs?: { sendMessage: (tabId: number, message: unknown) => Promise<unknown> };
  action?: { onClicked: { addListener: (listener: (tab: { id?: number }) => void) => void } };
};

export function extensionApi(): ExtensionApi {
  const scope = globalThis as unknown as { browser?: ExtensionApi; chrome?: ExtensionApi };
  const api = scope.browser ?? scope.chrome;
  if (!api) throw new Error('HEY Check runs as a browser extension.');
  return api;
}
