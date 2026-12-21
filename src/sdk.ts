import { Bridge } from './bridge.js';
import { PluginSdkError, type SecureOptions, type SecureLaunchParams, type PluginSdk, type PluginSdkOptions } from './types.js';

const DEFAULT_TIMEOUT_MS = 5_000;

class PluginSdkImpl implements PluginSdk {
  private readonly bridge?: Bridge;
  private readonly invalidOptionsMessage?: string;
  private destroyed = false;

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
    const { hostOrigin, activationId, pluginId } = options;
    if (hostOrigin !== undefined || activationId !== undefined || pluginId !== undefined) {
      if (!hostOrigin || !activationId || !pluginId) {
        this.invalidOptionsMessage = 'Extended launch requires hostOrigin, activationId and pluginId';
        return;
      }
    }
    this.bridge = new Bridge(window, timeoutMs, hostOrigin, activationId, pluginId);
  }

  public async getLaunchParams() {
    if (this.destroyed) throw new PluginSdkError('SDK_DESTROYED', 'SDK has already been destroyed');
    if (!this.bridge) throw new PluginSdkError('INVALID_OPTIONS', this.invalidOptionsMessage ?? 'Invalid SDK options');
    return this.bridge.request();
  }

  public destroy(): void {
    this.destroyed = true;
    this.bridge?.destroy();
  }
}

export function init(options: SecureOptions): PluginSdk<SecureLaunchParams>;
export function init(options?: PluginSdkOptions): PluginSdk;
export function init(options?: PluginSdkOptions): PluginSdk {
  return new PluginSdkImpl(options);
}
