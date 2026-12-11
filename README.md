# Frontend Plugin SDK

TypeScript SDK для Plugin UI, загруженного внутри iframe. SDK получает контекст запуска из Host Frontend через `window.postMessage` и не выполняет backend-запрос при открытии плагина.

`LaunchParams` — это UI-контекст и не является доказательством личности или авторизации. SDK принимает ответ только от родительского окна, но не проверяет `event.origin` и отправляет запрос с `targetOrigin: '*'`. Параметры нельзя использовать как подтверждение прав пользователя

## API

```ts
import { init, type LaunchParams } from '@dwspurpleteam/plugin-frontend-sdk';

const sdk = init({ timeoutMs: 5_000 });
try {
  const params: LaunchParams = await sdk.getLaunchParams();
  console.log(params.call.id, params.user.displayName);
} finally {
  sdk.destroy();
}
```

`init({ window })` позволяет передать тестовый объект Window. `getLaunchParams()` должен вызываться внутри iframe. `destroy()` удаляет обработчик сообщений и отклоняет незавершённые запросы.

Полный минимальный пример Plugin UI находится в [examples/basic-usage.ts](examples/basic-usage.ts). Пример вывода информации о текущем пользователе — в [examples/user-info.ts](examples/user-info.ts).

```ts
interface LaunchParams {
  call: { id: string; name: string };
  user: { id: string; displayName: string; photoUrl?: string; isGuest: boolean };
  session: { id: string };
}
```

Объект `room` намеренно отсутствует: `call.id` — SID комнаты LiveKit, идентифицирующий конкретный звонок. Имя комнаты LiveKit может отличаться от SID.

## Протокол postMessage

Каждый вызов `getLaunchParams()` создаёт requestId и отправляет в `window.parent` следующее сообщение с `targetOrigin: '*'`:

```ts
{ type: 'PluginGetLaunchParams', requestId }
```

Host отвечает с тем же requestId:

```ts
{ type: 'PluginGetLaunchParamsResult', requestId, data: launchParams }
// или
{ type: 'PluginGetLaunchParamsError', requestId,
  error: { code: 'LAUNCH_CONTEXT_NOT_READY' | 'INVALID_REQUEST', message: string } }
```

Неизвестные, некорректные сообщения и сообщения с чужим requestId игнорируются. Успешный payload проверяется во время выполнения: обязательные идентификаторы и имена — непустые строки, `isGuest` — boolean, а переданный `photoUrl` — непустая строка.

## Ошибки

`PluginSdkError` содержит `code`: `INVALID_OPTIONS`, `HOST_RESPONSE_TIMEOUT`, `HOST_ERROR`, `INVALID_RESPONSE` или `SDK_DESTROYED`. Для ошибки Host также сохраняются `hostCode` и `hostMessage`. Тайм-аут по умолчанию — 5000 мс; `timeoutMs` должен быть конечным положительным числом.

## Требования к Host Frontend и платформе

Этот пакет реализует только сторону Plugin UI. Host Frontend должен хранить контекст текущего звонка, отвечать на каждый запрос с тем же requestId, возвращать `LAUNCH_CONTEXT_NOT_READY`, если контекст ещё недоступен, и очищать его при выходе из звонка. В MVP ответы должны отправляться с `targetOrigin: '*'`.

Host получает `call.id` как SID комнаты после подключения к LiveKit; `session.id` соответствует `participant.identity`. Интеграция Host/Backend/LiveKit является внешней зависимостью SDK и здесь не реализуется. Сейчас identity может повторяться при повторном подключении одного участника, поэтому не следует считать `session.id` уникальным идентификатором каждого подключения.

## Разработка

```sh
npm install
npm run build -- --sdk-version=0.1.0
npm test
```

Аргумент `--sdk-version` обязателен для сборки. При публикации CI формирует имя пакета из имени ветки и версии SDK, а к версии добавляет номер запуска и попытки, например `0.1.0-build.42.1`
# Secure launch context

Configure `init({ hostOrigin: 'https://trusted-host.example', activationId, pluginId: 'my-plugin' })`, then call
`getLaunchContext()` for a fresh grant on each launch/refresh. No grant is cached by the SDK.
An instance retains its first plugin/activation/room/call/session/subject/API-destination binding and rejects changed or expired contexts.
The host origin must come from deployment configuration, never an iframe message. Requests
transfer a new MessagePort only to parent with exact HTTPS targetOrigin. Window replies are
ignored; ports/timers/pending calls are disposed after success, error, timeout or destroy.
Unsupported/silent hosts fail closed, without falling back to the legacy credential path.

Pure runtime parsers and message/payload types remain public exports. They check structure,
version and correlation, not grant authenticity or current permissions (Meet verifies those).
Legacy `getLaunchParams()` keeps its existing behavior. Secure transport requires MessageChannel
and Web Crypto; pending requests are capped at 32. Errors never include credentials.

Secure context uses schemaVersion 2 and platform identity/role/permissions, with no business permissions.
The approved canonical HTTPS API destination comes exclusively from the authenticated host.
Plugin backends must verify the opaque grant and compute their own business permissions.
Secure v1 has no consumers and is not supported; legacy LaunchParams is unchanged.
