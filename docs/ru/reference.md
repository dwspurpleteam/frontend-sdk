# Контекст звонка и ошибки

[Содержание](../../README.ru.md) · [English](../en/reference.md)

`init({ timeoutMs: 5000 })` создает клиент. В тестах можно передать `window`. Каждый вызов `getLaunchParams()` возвращает новый `Promise<LaunchParams>`. Для одного запроса вызовите `destroy()` в `finally`, для нескольких при удалении компонента. Метод закрывает порты и отклоняет незавершенные запросы

## LaunchParams

* `call.id` в Meet содержит SID комнаты LiveKit. Сопоставляйте его с `callId` на сервере. `call.name` содержит название для показа
* `user.id` обозначает пользователя. Для гостя Meet может подставить ID участника или сессии. `user.displayName` содержит имя, `user.isGuest` имеет тип boolean. Фото `user.photoUrl` может отсутствовать
* `session.id` соответствует LiveKit participant identity. Все поля кроме `isGuest` должны быть непустыми строками, если они переданы

## PluginSdkError

* `INVALID_OPTIONS` Проверьте запуск в iframe и положительное конечное значение `timeoutMs` в миллисекундах
* `HOST_RESPONSE_TIMEOUT` За 5 секунд по умолчанию не пришел подходящий ответ. Сверьте тип сообщения и `requestId`
* `HOST_ERROR` Изучите `hostCode` и `hostMessage`. Для `CONTEXT_NOT_READY` дождитесь подключения к звонку и повторите запрос. Для `INVALID_REQUEST` проверьте формат запроса
* `INVALID_RESPONSE` Сверьте поля ответа с [типами](../../src/types.ts)
* `SDK_DESTROYED` Создайте новый клиент через `init()`

## MessageChannel v2

Базовый запуск использует `init()`. Для доступа к API создайте клиент через `init({ hostOrigin, activationId, pluginId })`. Укажите точный доверенный HTTPS origin родителя. Каждый вызов `getLaunchParams()` возвращает базовые поля и в расширенном режиме добавляет SecureLaunchContext с новым accessToken. Храните токен в памяти и передавайте только в заголовке Authorization доверенного API. При отказе доступ не понижается до базового.

SDK передаёт порт родителю через postMessage. Ответ принимается только через порт с совпадающими requestId и nonce. Требуется совместное обновление хоста и плагинов.

[Launch v2](https://github.com/dwspurpleteam/specs/blob/feature/42/secure-launch-spec/specs/plugin-frontend-sdk/launch-v2.md)

---

[Быстрый старт](start.md) · [Регистрация](register.md) · **Справочник**
