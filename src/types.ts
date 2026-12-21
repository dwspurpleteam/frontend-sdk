export interface LaunchParams {
  call: { id: string; name: string };
  user: {
    id: string;
    displayName: string;
    photoUrl?: string;
    isGuest: boolean;
  };
  session: { id: string };
}

export type PlatformIdentityKind = 'account' | 'personal-member' | 'session';

export interface PlatformFacts {
  pluginId: string;
  activationId: string;
  roomId: string;
  runtimeCallId: string;
  session: { id: string };
  subjectId: string;
  identity: { kind: PlatformIdentityKind; identified: boolean };
  platformRole: string;
  platformPermissions: Readonly<Record<string, boolean>>;
}

/** Delegated platform facts; business authorization belongs to the plugin backend. */
export interface SecureLaunchContext extends PlatformFacts {
  schemaVersion: 2;
  apiBaseUrl: string;
  /** Opaque credential. Never log or put in URLs. */
  accessToken: string;
  expiresAt: string;
}

export interface PluginSdkOptions {
  /** Exact trusted HTTPS parent origin from deployment configuration, never from iframe messages. */
  hostOrigin?: string;
  /** Extended launch requires all three options. */
  activationId?: string;
  /** Expected plugin identity from trusted application configuration. */
  pluginId?: string;
  /** Максимальное время ожидания ответа Host Frontend. По умолчанию 5000 мс. */
  timeoutMs?: number;
  /** Подменяемый объект Window для тестов. */
  window?: Window;
}

export type SecureLaunchParams = LaunchParams & SecureLaunchContext;
export type SecureOptions = PluginSdkOptions & Required<Pick<PluginSdkOptions, 'activationId' | 'pluginId' | 'hostOrigin'>>;

export interface PluginSdk<T extends LaunchParams = LaunchParams> {
  /** Each call requests a fresh grant; no positive authorization cache. */
  getLaunchParams(): Promise<T>;
  destroy(): void;
}

export type PluginSdkErrorCode =
  | 'INVALID_OPTIONS'
  | 'UNSUPPORTED_HOST'
  | 'HOST_RESPONSE_TIMEOUT'
  | 'HOST_ERROR'
  | 'INVALID_RESPONSE'
  | 'SDK_DESTROYED';

export class PluginSdkError extends Error {
  public readonly hostCode?: string;
  public readonly hostMessage?: string;

  public constructor(
    public readonly code: PluginSdkErrorCode,
    message: string,
    hostError?: { code: string; message: string },
  ) {
    super(message);
    this.name = 'PluginSdkError';
    this.hostCode = hostError?.code;
    this.hostMessage = hostError?.message;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}
