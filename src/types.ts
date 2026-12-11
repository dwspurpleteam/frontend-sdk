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

/** Host v1 secure payload. Separate from legacy LaunchParams (call.name is optional). */
export interface SecureLaunchContext {
  schemaVersion: 1;
  launchParams: {
    call: { id: string; name?: string };
    user: { id: string; displayName: string; isGuest: boolean };
    session: { id: string };
  };
  activationId: string;
  roomId: string;
  runtimeCallId: string;
  subjectId: string;
  permissions: QuizPermission[];
  apiBaseUrl: string;
  /** Opaque credential. Never log or put in URLs. */
  accessToken: string;
  expiresAt: string;
}

export type QuizPermission = 'quiz:read' | 'quiz:answer' | 'quiz:manage';

export interface PluginSdkOptions {
  /** Exact trusted HTTPS parent origin from deployment configuration, never from iframe messages. */
  hostOrigin?: string;
  /** Expected activation for getLaunchContext. Legacy API needs neither secure option. */
  activationId?: string;
  /** Максимальное время ожидания ответа Host Frontend. По умолчанию 5000 мс. */
  timeoutMs?: number;
  /** Подменяемый объект Window для тестов. */
  window?: Window;
}

export interface PluginSdk {
  /** Each call requests a fresh grant; no positive authorization cache. */
  getLaunchContext(): Promise<SecureLaunchContext>;
  getLaunchParams(): Promise<LaunchParams>;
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
