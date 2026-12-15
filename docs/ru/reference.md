# Контекст звонка и ошибки

[Содержание](../../README.ru.md) · [English](../en/reference.md)

`init({ timeoutMs: 5000 })` создает клиент. В тестах можно передать `window`. Каждый вызов `getLaunchParams()` возвращает новый `Promise<LaunchParams>`. Для одного запроса вызовите `destroy()` в `finally`, для нескольких при удалении компонента. Метод снимает обработчик сообщений и отклоняет незавершенные запросы

## LaunchParams

* `call.id` в Meet содержит SID комнаты LiveKit. Сопоставляйте его с `callId` на сервере. `call.name` содержит название для показа
* `user.id` обозначает пользователя. Для гостя Meet может подставить ID участника или сессии. `user.displayName` содержит имя, `user.isGuest` имеет тип boolean. Фото `user.photoUrl` может отсутствовать
* `session.id` соответствует LiveKit participant identity. Все поля кроме `isGuest` должны быть непустыми строками, если они переданы

## PluginSdkError

* `INVALID_OPTIONS` Проверьте запуск в iframe и положительное конечное значение `timeoutMs` в миллисекундах
* `HOST_RESPONSE_TIMEOUT` За 5 секунд по умолчанию не пришел подходящий ответ. Сверьте тип сообщения и `requestId`
* `HOST_ERROR` Изучите `hostCode` и `hostMessage`. Для `LAUNCH_CONTEXT_NOT_READY` дождитесь подключения к звонку и повторите запрос. Для `INVALID_REQUEST` проверьте формат запроса
* `INVALID_RESPONSE` Сверьте поля ответа с [типами](../../src/types.ts)
* `SDK_DESTROYED` Создайте новый клиент через `init()`

## postMessage

SDK отправляет первую строку родителю, который отвечает второй или третьей с тем же `requestId`

```js
{ type: 'PluginGetLaunchParams', requestId }
{ type: 'PluginGetLaunchParamsResult', requestId, data: launchParams }
{ type: 'PluginGetLaunchParamsError', requestId, error: { code, message } }
```

Сборка из инструкции проверяет `event.source === window.parent`, но не проверяет `origin`. Для отправки используется `targetOrigin: '*'`. Чужие запросы и неизвестные сообщения игнорируются. Данные подходят для отображения. Они не подтверждают личность

---

[Быстрый старт](start.md) · [Регистрация](register.md) · **Справочник**
