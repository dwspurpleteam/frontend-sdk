import { Bridge } from './bridge.js';
import { SecureBridge } from './secure-bridge.js';
import { MESSAGE_TYPES } from './messages.js';
import { PluginSdkError, type LaunchParams, type PluginSdk, type PluginSdkOptions } from './types.js';
import { parseLaunchParams } from './validation.js';

const DEFAULT_TIMEOUT_MS = 5_000;

class PluginSdkImpl implements PluginSdk {
  private readonly bridge?: Bridge;
  private readonly secureBridge?: SecureBridge;
  private readonly invalidOptionsMessage?: string;
  private destroyed = false;
  private sequence = 0;

  public constructor(options: PluginSdkOptions = {}) {
    const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
      this.invalidOptionsMessage = 'timeoutMs must be a positive finite number';
      return;
    }
    const window = options.window ?? (typeof globalThis.window === 'undefined' ? undefined : globalThis.window);
    if (!window) {
      this.invalidOptionsMessage = 'A browser window is required';
      return;
    }
    if (window.parent === window) {
      this.invalidOptionsMessage = 'Plugin SDK must run inside an iframe';
      return;
    }
    this.bridge = new Bridge(window, timeoutMs);
    if (options.hostOrigin && options.activationId && options.pluginId) {
      this.secureBridge = new SecureBridge(
        window,
        timeoutMs,
        options.hostOrigin,
        options.activationId,
        options.pluginId
      );
    }
  }

  public async getLaunchContext() {
    if (this.destroyed) throw new PluginSdkError('SDK_DESTROYED', 'SDK has already been destroyed');
    if (!this.secureBridge)
      throw new PluginSdkError('INVALID_OPTIONS',
        'hostOrigin, activationId and pluginId are required for secure launch');
    return this.secureBridge.request();
  }

  public async getLaunchParams(): Promise<LaunchParams> {
    if (this.destroyed) throw new PluginSdkError('SDK_DESTROYED', 'SDK has already been destroyed');
    if (!this.bridge) throw new PluginSdkError('INVALID_OPTIONS', this.invalidOptionsMessage ?? 'Invalid SDK options');

    const response = await this.bridge.request(this.nextRequestId());
    if (response.type === MESSAGE_TYPES.launchParamsError) {
      throw new PluginSdkError('HOST_ERROR', response.error.message, response.error);
    }
    return parseLaunchParams(response.data);
  }

  public destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.bridge?.destroy();
    this.secureBridge?.destroy();
  }

  private nextRequestId(): string {
    this.sequence += 1;
    const cryptoApi = globalThis.crypto;
    if (cryptoApi?.randomUUID) return cryptoApi.randomUUID();
    return `plugin-sdk-${Date.now()}-${this.sequence}-${Math.random().toString(36).slice(2)}`;
  }
}

export function init(options?: PluginSdkOptions): PluginSdk {
  return new PluginSdkImpl(options);
}
