import {
  parseGetLaunchContextMessage,
  parseLaunchContextResponseMessage,
  SECURE_LAUNCH_MESSAGE_TYPES
} from './secure-launch.js';
import { PluginSdkError, type LaunchParams } from './types.js';

/** Only a credential-free basic request may use a wildcard target. */
export class Bridge {
  private readonly pending = new Set<(error: PluginSdkError) => void>();
  private destroyed = false;
  private binding?: string;

  constructor(
    private readonly window: Window,
    private readonly timeoutMs: number,
    private readonly hostOrigin?: string,
    private readonly activationId?: string,
    private readonly pluginId?: string
  ) { }

  request(): Promise<LaunchParams> {
    if (this.destroyed)
      return Promise.reject(new PluginSdkError('SDK_DESTROYED', 'SDK has been destroyed'));
    try {
      if (this.hostOrigin) {
        const origin = new URL(this.hostOrigin);
        if (
          origin.protocol !== 'https:' ||
          origin.origin !== this.hostOrigin ||
          origin.username ||
          origin.password
        )
          throw new Error();
      }
      if (typeof globalThis.MessageChannel !== 'function' || !globalThis.crypto?.getRandomValues) {
        throw new PluginSdkError('UNSUPPORTED_HOST',
          'Secure launch requires MessageChannel and Web Crypto');
      }
    } catch (error) {
      return Promise.reject(
        error instanceof PluginSdkError
          ? error
          : new PluginSdkError('INVALID_OPTIONS', 'Exact trusted HTTPS hostOrigin required')
      );
    }
    if (this.pending.size >= 32)
      return Promise.reject(
        new PluginSdkError('INVALID_OPTIONS', 'Too many pending launch requests')
      );
    const random = () => {
      const bytes = globalThis.crypto.getRandomValues(new Uint8Array(32));
      return btoa(String.fromCharCode(...bytes))
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/, '');
    };
    let request;
    try {
      const proof = this.activationId && this.window.document
        ?.querySelector('meta[name=plugin-document-nonce]')?.getAttribute('content');
      request = parseGetLaunchContextMessage({
        type: SECURE_LAUNCH_MESSAGE_TYPES.request,
        schemaVersion: 2,
        requestId: random(),
        nonce: random(),
        ...(this.activationId ? { activationId: this.activationId } : {}),
        ...(proof ? { documentNonce: proof } : {})
      });
    } catch {
      return Promise.reject(
        new PluginSdkError('INVALID_OPTIONS', 'Invalid secure launch configuration')
      );
    }
    const expected = request;
    return new Promise((resolve, reject) => {
      const channel = new MessageChannel();
      let settled = false;
      const finish = (error?: PluginSdkError, data?: LaunchParams) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        this.pending.delete(cancel);
        channel.port1.onmessage = null;
        channel.port1.onmessageerror = null;
        channel.port1.close();
        channel.port2.close();
        if (error) reject(error);
        else resolve(data!);
      };
      const cancel = (error: PluginSdkError) => finish(error);
      const timer = setTimeout(
        () =>
          finish(
            new PluginSdkError('HOST_RESPONSE_TIMEOUT',
              'Secure host unsupported or response timed out')
          ),
        this.timeoutMs
      );
      this.pending.add(cancel);
      channel.port1.onmessageerror = () =>
        finish(new PluginSdkError('INVALID_RESPONSE', 'Invalid secure launch response'));
      channel.port1.onmessage = event => {
        try {
          const response = parseLaunchContextResponseMessage(event.data, expected);
          if (response.type === SECURE_LAUNCH_MESSAGE_TYPES.error) {
            return finish(
              new PluginSdkError('HOST_ERROR', 'Secure host rejected launch request', {
                code: response.error.code,
                message: 'Secure launch denied'
              })
            );
          }
          const data = response.data;
          if (!('accessToken' in data)) return finish(undefined, data);
          const binding = JSON.stringify([
            data.pluginId,
            data.activationId,
            data.roomId,
            data.runtimeCallId,
            data.session.id,
            data.subjectId,
            data.apiBaseUrl
          ]);
          if (
            data.pluginId !== this.pluginId ||
            Date.parse(data.expiresAt) <= Date.now() ||
            (this.binding !== undefined && binding !== this.binding)
          ) {
            return finish(
              new PluginSdkError('INVALID_RESPONSE', 'Stale or changed secure launch binding')
            );
          }
          this.binding = binding;
          finish(undefined, data);
        } catch {
          finish(new PluginSdkError('INVALID_RESPONSE', 'Invalid secure launch response'));
        }
      };
      try {
        // MessagePort has no origin/source. Trust comes from transferring this capability to the
        // parent WindowProxy (exact targetOrigin for grants); unsolicited window replies are never consumed.
        this.window.parent.postMessage(expected, this.hostOrigin ?? '*', [channel.port2]);
      } catch {
        finish(new PluginSdkError('INVALID_OPTIONS', 'Unable to contact secure host'));
      }
    });
  }

  destroy(): void {
    this.destroyed = true;
    for (const cancel of this.pending)
      cancel(new PluginSdkError('SDK_DESTROYED', 'SDK has been destroyed'));
    this.binding = undefined;
  }
}
