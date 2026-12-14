# Frontend SDK плагинов

TypeScript SDK связывает интерфейс плагина в iframe с доверенным host frontend. Он предоставляет legacy launch parameters и secure context v2 с короткоживущим grant для backend плагина. SDK не определяет бизнес-права и не заменяет серверную проверку актуального доступа.

## Использование

```ts
import { init } from '@dwspurpleteam/plugin-frontend-sdk';

const sdk = init({
  hostOrigin: 'https://meet.example.org',
  activationId,
  pluginId: 'my-plugin',
  timeoutMs: 5000,
});
const context = await sdk.getLaunchContext();
// Использовать grant только для context.apiBaseUrl; при refresh запросить новый context.
sdk.destroy();
```

`hostOrigin` и ожидаемый `pluginId` берутся из доверенной конфигурации, а не произвольного iframe message. `activationId` — ожидаемая текущая активация. Для legacy достаточно `init()` и `getLaunchParams()`.

## Публичный API

```ts
type PlatformIdentityKind = 'account' | 'personal-member' | 'session';
interface PlatformFacts {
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
interface SecureLaunchContext extends PlatformFacts {
  schemaVersion: 2;
  apiBaseUrl: string;
  accessToken: string;
  expiresAt: string;
}
interface PluginSdkOptions {
  hostOrigin?: string;
  activationId?: string;
  pluginId?: string;
  timeoutMs?: number;
  window?: Window;
}
interface LaunchParams {
  call: { id: string; name: string };
  user: { id: string; displayName: string; photoUrl?: string; isGuest: boolean };
  session: { id: string };
}
interface PluginSdk {
  getLaunchContext(): Promise<SecureLaunchContext>;
  getLaunchParams(): Promise<LaunchParams>;
  destroy(): void;
}
```

`window` предназначен для тестов. `expiresAt` — ISO timestamp; истёкший контекст отклоняется. `roomId` — имя комнаты, `runtimeCallId` и legacy `call.id` — SID конкретного звонка. `session.id` соответствует LiveKit participant identity и может повторяться при reconnect: это не ID отдельного сетевого подключения. `subjectId` ограничен контекстом plugin/call, а не является глобальным профилем.

Также экспортируются `PluginSdkError`, типы сообщений, `SECURE_LAUNCH_MESSAGE_TYPES`, `parseSecureLaunchContext`, `parsePluginApiBaseUrl`, `parseGetLaunchContextMessage`, `parseLaunchContextResponseMessage`. Parsers проверяют форму, версию и correlation; не удостоверяют grant или права. Канонические типы: [src/types.ts](src/types.ts).

## Secure transport и refresh

Каждый `getLaunchContext()` запрашивает свежий grant; SDK не кеширует токен и не делает backend HTTP-запросов. `apiBaseUrl` поступает от доверенного host и проверяется как канонический HTTPS URL без userinfo/query/fragment. Первый контекст закрепляет plugin/activation/room/call/session/subject/API base; смена binding требует нового экземпляра. Role/permissions могут обновляться. Разные плагины могут использовать разные prefixes одного origin; SDK не содержит каталог API allowlists.

`PluginGetLaunchContext` передаёт `schemaVersion:2`, независимые random 256-bit `requestId`/`nonce`, `activationId` и при наличии host meta — `documentNonce`. На каждый запрос создаётся MessageChannel, порт передаётся только точному parent HTTPS origin. Ответ/error принимается только на порту с совпадающими version/requestId/nonce. Credentials не передаются window reply с wildcard. Требуются Web Crypto и MessageChannel; максимум 32 pending requests, timeout по умолчанию 5 с. Успех, ошибка, timeout и `destroy()` освобождают ports/timers/pending state.

Host устанавливает `plugin-document-nonce` в проверенный зарегистрированный документ. Только `event.source` и `origin:null` не удостоверяют документ после navigation, поскольку WindowProxy сохраняется. Модель загрузки без redirects, document proof, sandbox и серверные contracts описаны в [Meet](https://github.com/dwspurpleteam/openvidu-meet/blob/feature/42/quiz-host-backend/docs/plugin-integration.md). Registered HTML и script dependencies доверены поставке: SDK не защищает от уже вредоносного зарегистрированного кода.

Backend обязан проверить grant через платформу, bindings и текущий доступ, затем применить собственную бизнес-политику. Нельзя логировать grant, помещать его в URL, пересылать на redirect или передавать основной room-member token в iframe. После смены role/permissions потребитель очищает privileged projections и обновляет соединения. Secure v1 не поддерживается, negotiation/fallback на legacy credential path нет.

## Legacy и ошибки

`getLaunchParams()` сохраняет протокол `PluginGetLaunchParams` → `PluginGetLaunchParamsResult`/`PluginGetLaunchParamsError` с тем же requestId, parent source check и runtime validation. Legacy wildcard payload не содержит авторизационного доказательства; `LaunchParams.user` нельзя использовать как доверенный principal бизнес-операций. Новые secure options legacy потребителям не требуются.

`PluginSdkError.code`: `INVALID_OPTIONS`, `UNSUPPORTED_HOST`, `HOST_RESPONSE_TIMEOUT`, `HOST_ERROR`, `INVALID_RESPONSE`, `SDK_DESTROYED`; для host error есть `hostCode`/`hostMessage`. Ошибки не включают credentials. `timeoutMs` — конечное положительное число. Отсутствующий/несовместимый host приводит к отказу, а не непроверенному контексту.

## Сборка и тестирование

```sh
npm ci
npm run check
npm test
npm run build -- --sdk-version=0.1.0
```

Используются TypeScript и Node test runner; CI использует Node 22. `npm test` сначала собирает пакет и выполняет 21 test case: legacy compatibility, payload validation, два pluginId и разные API prefixes, binding mismatch/expiry, origin/source/correlation, timeout/pending limit, refresh/destroy/cleanup. Window/MessageChannel моделируются: это unit tests, а не настоящий browser E2E.

Для source `c05d5f44d7a03be8b3e7bfe707dcab94a580537e` подтверждены успешные [push CI 48840435618](https://github.com/dwspurpleteam/frontend-sdk/actions/runs/48840435618) и [PR CI 48840449608](https://github.com/dwspurpleteam/frontend-sdk/actions/runs/48840449608). Реальный transport/host, navigation и второй pluginId проверены [platform harness Quiz](https://github.com/dwspurpleteam/plugins/blob/feature/42/plugin-quiz-backend/plugin-quiz/docs/testing.md). Line/branch coverage инструментально не измерялись.

`--sdk-version` обязателен для сборки. Publish pipeline задаёт `--package-name` и уникальную версию по branch/run/attempt; опубликованные номера не переиспользуются. Проверенный общий артефакт Meet/Quiz: `@dwspurpleteam/plugin-frontend-sdk-feature-42-secure-launch-contract-0.1.0@0.1.0-build.27.1`, SHA-256 tarball `150affbd831c73328ac09fbecf295d0e26e2b47c283025e6318881d3551e3db9`. Пакет остаётся универсальным, без бизнес-правил отдельных плагинов.
