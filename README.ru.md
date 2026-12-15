# Frontend Plugin SDK

[English](README.en.md)

Сначала покажите имя участника. Затем опубликуйте страницу вместе с адресами сервера плагина

1. [Установить SDK и показать имя участника](docs/ru/start.md)
2. [Зарегистрировать плагин и подключить его в Meet](docs/ru/register.md)
3. [Проверить поля LaunchParams, сообщения и ошибки](docs/ru/reference.md)

## Примеры и исходный код

* [Java SDK](https://github.com/dwspurpleteam/plugin-sdk-java)
* [PluginSdk](src/types.ts)
* [TypeScript](examples/basic-usage.ts) · [User info](examples/user-info.ts)
* [Attendance](https://github.com/dwspurpleteam/plugins/tree/main/plugin-attendance/frontend)

## Собрать SDK из исходников

```sh
npm ci
npm run build -- --sdk-version=0.1.0
npm test
```

Используйте Node.js 22. Сборка требует `--sdk-version`. При публикации CI добавляет имя ветки в название пакета и номер сборки в версию
